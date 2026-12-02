// MSD1-A01 report tables (no evaluation; report-only): reads the study's SEALED records (searches, rounds, qualification,
// selections, slices, sequential, frozen candidates) and the report-only exports, and writes:
//   robustness/convergence.csv / .json      per cutoff and symbol: lanes, replicates, rounds, requested / fresh / hits,
//                                           GPU wall, islands, stop reasons, cells with a feasible fit, cross-seed spread,
//                                           the convergence label
//   robustness/qualification.csv            per cutoff, symbol and stage: members, qualified (study policy), qualified at the
//                                           secondary $35,000 rule, gate failure counts
//   robustness/selections.csv               per cutoff and symbol: the primary (or diagnostic) and the roles with their
//                                           training figures
//   robustness/folds.csv / sequential.csv   the fold slices of the primaries and the per-symbol sequential verdicts
//   robustness/pareto-C24.json              the C24 Pareto sets (qualified members; centre net, centre DD, selection p10,
//                                           selection p90 DD)
//   robustness/candidates-neighbourhood.csv the frozen candidates' selection / confirmation statistics and policy tails
//   standalone_summary.csv                  one row per symbol (brief §8)
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/analyze.ts [--partial]
import fs from 'node:fs';
import path from 'node:path';
import { type CutoffKey, type Sym, SYMBOLS, ceiling, cutoffKeys, cutoffs, foldKeys, researchDir, resultsDir, secondaryCeiling } from '../../src/multi-security-d1-pool/context.ts';
import type { Evidence } from '../../src/multi-security-d1-pool/qualify.ts';
import type { LaneResult } from '../../src/multi-security-d1-pool/search.ts';
import { frozenCandidatesFile, selectionFile, sequentialFile, symSelectionFile, symSliceFile } from '../../src/multi-security-d1-pool/doors.ts';
import { qualificationFile, refinePlanFile, roundFile, roundSearchFile, searchFile } from '../../src/multi-security-d1-pool/stages.ts';
import { isSealed, readSealed } from '../../src/multi-security-d1-pool/records.ts';
import { centreBd, centrePl } from '../../src/multi-security-d1-pool/select.ts';
import { purposeOf, writeJson } from './common.ts';

purposeOf(['diagnostic']);

const partial = process.argv.includes('--partial');
const robDir = path.join(researchDir, 'robustness');
const r2 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? x : Math.round(x * 100) / 100);
const r4 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? x : Math.round(x * 1e4) / 1e4);
const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  const s = String(v);

  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const writeCsv = (file: string, rows: Record<string, unknown>[]) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const cols = rows.length ? [...new Set(rows.flatMap((r) => Object.keys(r)))] : [];

  fs.writeFileSync(file, `${cols.join(',')}\n${rows.map((r) => cols.map((c) => csvCell(r[c])).join(',')).join('\n')}${rows.length ? '\n' : ''}`);
};
const has = (f: string) => fs.existsSync(f) && isSealed(f);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : NaN;
};

interface SearchRec {
  lanes: LaneResult[];
  requested: number;
  compute: { fresh: number; archiveHits: number; wallSeconds: number };
  replicate?: number;
}

// ----- convergence -----

const convergence = () => {
  const rows: Record<string, unknown>[] = [];

  for (const cut of cutoffKeys)
    for (const sym of SYMBOLS) {
      if (!has(searchFile(cut, sym, 'broad'))) continue;

      const parts: { name: string; rec: SearchRec }[] = [{ name: 'broad', rec: readSealed<SearchRec>(searchFile(cut, sym, 'broad')) }];
      const rounds: { k: number; fired: boolean }[] = [];

      for (let k = 1; k <= 4; k++) {
        if (!has(roundFile(cut, sym, k))) break;

        const d = readSealed<{ fired: boolean }>(roundFile(cut, sym, k));

        rounds.push({ k, fired: d.fired });
        if (d.fired && has(roundSearchFile(cut, sym, k))) parts.push({ name: `rx${k}`, rec: readSealed<SearchRec>(roundSearchFile(cut, sym, k)) });
        if (!d.fired) break;
      }
      if (has(searchFile(cut, sym, 'refine'))) parts.push({ name: 'refine', rec: readSealed<SearchRec>(searchFile(cut, sym, 'refine')) });

      const broadLanes = parts.filter((p) => p.name !== 'refine').flatMap((p) => p.rec.lanes);
      const refineLanes = parts.filter((p) => p.name === 'refine').flatMap((p) => p.rec.lanes);
      const all = [...broadLanes, ...refineLanes];
      const stops: Record<string, number> = {};
      const islands: Record<string, number> = {};

      for (const l of all) {
        stops[l.extension.stop] = (stops[l.extension.stop] ?? 0) + 1;
        islands[l.islands.length] = (islands[l.islands.length] ?? 0) + 1;
      }

      const capped = all.filter((l) => /extension cap reached/.test(l.extension.stop)).length;
      const beyond = all.filter((l) => l.islands.length > (l.stage === 'refine' ? 8 : 6)).length;
      // cross-seed spread: per cell, (max − min) ÷ median of the replicates' best feasible rung-3 centre net (broad lanes)
      const byCell = new Map<string, number[]>();

      for (const l of broadLanes) {
        const best = Math.max(-Infinity, ...l.r3.filter((f) => f.feasible).map((f) => f.net), ...l.shortlist.filter((p) => p.violation === 0).map((p) => p.centre.net));

        if (Number.isFinite(best)) byCell.set(l.structure, [...(byCell.get(l.structure) ?? []), best]);
      }

      const spreads = [...byCell.values()].filter((v) => v.length > 1).map((v) => (Math.max(...v) - Math.min(...v)) / Math.abs(median(v)));
      const roundsCapped = rounds.length === 4 && rounds.at(-1)!.fired;
      const plan = has(refinePlanFile(cut, sym)) ? readSealed<{ cells: { cell: string }[]; eligible: number }>(refinePlanFile(cut, sym)) : null;

      rows.push({
        cutoff: cut,
        symbol: sym,
        door: cutoffs[cut].door,
        lanesBroad: broadLanes.length,
        lanesRefine: refineLanes.length,
        replicates: 8 + rounds.filter((r) => r.fired).length,
        rounds: rounds.map((r) => `${r.k}${r.fired ? '✓' : '✗'}`).join(' '),
        refineCells: plan ? plan.cells.length : null,
        refineEligibleCells: plan ? plan.eligible : null,
        requested: parts.reduce((a, p) => a + p.rec.requested, 0),
        fresh: parts.reduce((a, p) => a + p.rec.compute.fresh, 0),
        archiveHits: parts.reduce((a, p) => a + p.rec.compute.archiveHits, 0),
        gpuWallSeconds: r2(parts.reduce((a, p) => a + p.rec.compute.wallSeconds, 0)),
        distinctCentres: all.reduce((a, l) => a + (l.ledgers?.centres ?? 0), 0),
        islands: Object.entries(islands)
          .sort((a, b) => Number(a[0]) - Number(b[0]))
          .map(([k, v]) => `${k}:${v}`)
          .join(' '),
        lanesBeyondNl0Cap: beyond,
        lanesAt16: capped,
        stopReasons: Object.entries(stops)
          .map(([k, v]) => `${k} ${v}`)
          .join('; '),
        cellsWithFeasibleFit: `${byCell.size}/8`,
        replicateSpreadMedian: spreads.length ? r4(median(spreads)) : null,
        label: capped > 0.1 * all.length || roundsCapped ? 'budget-limited (not converged)' : 'converged by the frozen rules'
      });
    }

  writeCsv(path.join(robDir, 'convergence.csv'), rows);
  return rows;
};

// ----- qualification and selections -----

const qualification = () => {
  const rows: Record<string, unknown>[] = [];

  for (const cut of cutoffKeys)
    for (const sym of SYMBOLS)
      for (const st of ['broad', 'refine'] as const) {
        const f = qualificationFile(cut, sym, st);

        if (!has(f)) continue;

        const q = readSealed<{ members: number; qualified: number; secondary35Qualified?: number; evidence: Evidence[]; requested: number }>(f);
        const fails: Record<string, number> = {};

        for (const e of q.evidence) for (const r of e.reasons) fails[r] = (fails[r] ?? 0) + 1;
        rows.push({
          cutoff: cut,
          symbol: sym,
          stage: st,
          members: q.members,
          qualified: q.qualified,
          qualified35kSecondary: q.secondary35Qualified ?? q.evidence.filter((e) => e.secondary35?.qualified).length,
          requested: q.requested,
          failureReasons: Object.entries(fails)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => `${k}: ${v}`)
            .join('; ')
        });
      }
  writeCsv(path.join(robDir, 'qualification.csv'), rows);
  return rows;
};

const fig = (e: Evidence | undefined) =>
  e
    ? {
        label: e.label,
        id: e.id,
        cell: e.cell,
        qualified: e.qualified,
        failed: e.failed.join(' '),
        centreNet: r2(e.centre.net),
        centreDd: r2(e.centre.dd),
        centreBdLiq: r2(centreBd(e)),
        centrePlLiq: r2(centrePl(e)),
        lots: e.centre.lots,
        selectRobust: r2(e.select.robust),
        selectP10: r2(e.select.p10),
        selectP90Dd: r2(e.select.p90Dd),
        confirmP10: r2(e.confirm.p10),
        confirmP90Dd: r2(e.confirm.p90Dd),
        confirmP90BdLiq: r2(e.envelope.confirm.bankedDd.liquidation.p90),
        confirmP90PlLiq: r2(e.envelope.confirm.principalLoss.liquidation.p90),
        confirmBreach40: r4(e.policyTail?.confirm.markedDd.share),
        secondary35: e.secondary35?.qualified
      }
    : null;

const selections = () => {
  const rows: Record<string, unknown>[] = [];
  const pareto: Record<string, unknown> = {};

  for (const cut of cutoffKeys)
    for (const sym of SYMBOLS) {
      if (!has(symSelectionFile(cut, sym))) continue;

      const sel = readSealed<{ primaries: Record<string, string | null>; diagnostics: Record<string, string | null>; roles: Record<string, { roles: Record<string, string | null>; pareto: string[]; qualified: number; members: number }>; subjects: Evidence[]; finalists: { key: string; label: string; why: string }[] }>(symSelectionFile(cut, sym));
      const by = new Map(sel.subjects.map((e) => [e.label, e]));
      const prim = sel.primaries.D ? by.get(sel.primaries.D) : undefined;
      const diag = sel.diagnostics.D ? by.get(sel.diagnostics.D) : undefined;
      const row: Record<string, unknown> = {
        cutoff: cut,
        symbol: sym,
        members: sel.roles.D?.members,
        qualified: sel.roles.D?.qualified,
        status: prim ? 'qualified primary' : diag ? 'diagnostic only' : 'none'
      };

      for (const [k, v] of Object.entries(fig(prim ?? diag) ?? {})) row[`primaryOrDiag_${k}`] = v;
      for (const role of ['actual-profit', 'balanced', 'lower-drawdown'] as const) {
        const e = sel.roles.D?.roles[role] ? by.get(sel.roles.D.roles[role]!) : undefined;

        row[`${role}_label`] = e?.label ?? null;
        row[`${role}_centreNet`] = r2(e?.centre.net);
        row[`${role}_selectRobust`] = r2(e?.select.robust);
        row[`${role}_centreDd`] = r2(e?.centre.dd);
      }
      row.finalists = sel.finalists.map((f) => `${f.key}=${f.label}`).join(' | ');
      row.DA_primary = sel.primaries['D-A'] ?? null;
      row.DA_centreNet = sel.primaries['D-A'] ? r2(by.get(sel.primaries['D-A'])?.centre.net) : null;
      row.DA_selectRobust = sel.primaries['D-A'] ? r2(by.get(sel.primaries['D-A'])?.select.robust) : null;
      rows.push(row);
      if (cut === 'C24') pareto[sym] = (sel.roles.D?.pareto ?? []).map((l) => fig(by.get(l)) ?? { label: l, note: 'not among the sealed subjects (see the qualification record)' });
    }
  writeCsv(path.join(robDir, 'selections.csv'), rows);
  if (Object.keys(pareto).length) writeJson(path.join(robDir, 'pareto-C24.json'), { kind: 'C24 Pareto sets per symbol (qualified members; centre net, centre DD, selection p10, selection p90 DD); members outside the sealed selection subjects are listed by label', pareto });
  return rows;
};

// ----- folds and the sequential verdicts -----

const folds = () => {
  const rows: Record<string, unknown>[] = [];

  for (const cut of foldKeys)
    for (const sym of SYMBOLS) {
      if (!has(symSliceFile(cut, sym))) continue;

      const sl = readSealed<{ rows: { label: string; id: string; roles: string[]; sliceNet: number; sliceDd: number; wholeNet: number; wholeDd: number; boundaryEquity: number; openAtBoundary: unknown[]; nextSlice: { lots: number; worstLotMae: number | null; worstRealized: number | null; losing: number }; neighbourhood: { p90SliceDd: number; worstSliceDd: number; breachShare: number; breachShare35: number; trainingBreachShare: number; medianSliceNet: number; p10SliceNet: number } }[] }>(symSliceFile(cut, sym));

      for (const r of sl.rows)
        rows.push({
          cutoff: cut,
          slice: cutoffs[cut].slice!.join(' → '),
          symbol: sym,
          label: r.label,
          roles: r.roles.join(' | '),
          trainingNetAtCutoff: r2(r.boundaryEquity),
          sliceNet: r2(r.sliceNet),
          sliceDd: r2(r.sliceDd),
          sliceDdOver40k: r.sliceDd > ceiling,
          sliceDdOver35k: r.sliceDd > secondaryCeiling,
          openLotsAtBoundary: r.openAtBoundary.length,
          sliceLots: r.nextSlice.lots,
          sliceLosingLots: r.nextSlice.losing,
          sliceWorstRealizedLot: r2(r.nextSlice.worstRealized),
          sliceWorstLotMae: r2(r.nextSlice.worstLotMae),
          nbP90SliceDd: r2(r.neighbourhood.p90SliceDd),
          nbWorstSliceDd: r2(r.neighbourhood.worstSliceDd),
          nbBreachShare40: r4(r.neighbourhood.breachShare),
          nbBreachShare35: r4(r.neighbourhood.breachShare35),
          nbTrainingBreachShare35: r4(r.neighbourhood.trainingBreachShare),
          nbMedianSliceNet: r2(r.neighbourhood.medianSliceNet),
          nbP10SliceNet: r2(r.neighbourhood.p10SliceNet)
        });
    }
  writeCsv(path.join(robDir, 'folds.csv'), rows);

  const seq: Record<string, unknown>[] = [];

  if (has(sequentialFile)) {
    const s = readSealed<{ perSymbol: { symbol: Sym; procedure: { labels: (string | null)[]; net: number; drawdown: number; drawdownAt: string; verdict: string; supported: boolean; within35: boolean; worstSliceLotNet: number | null; charges: number }; secondary: { labels: (string | null)[]; net: number; drawdown: number; verdict: string } }[] }>(sequentialFile);

    for (const p of s.perSymbol)
      seq.push({
        symbol: p.symbol,
        foldPrimaries: p.procedure.labels.map((l) => l ?? '—').join(' | '),
        sequentialNet: r2(p.procedure.net),
        sequentialDd: r2(p.procedure.drawdown),
        drawdownAt: p.procedure.drawdownAt,
        switchCharges: r2(p.procedure.charges),
        within40k: p.procedure.drawdown <= ceiling,
        within35k: p.procedure.within35,
        worstSliceLotNet: r2(p.procedure.worstSliceLotNet),
        verdict: p.procedure.verdict,
        supported: p.procedure.supported,
        DA_verdict: p.secondary.verdict,
        DA_net: r2(p.secondary.net),
        DA_dd: r2(p.secondary.drawdown)
      });
    writeCsv(path.join(robDir, 'sequential.csv'), seq);
  }
  return { rows, seq };
};

// ----- the frozen candidates and the per-symbol summary -----

const summary = (conv: Record<string, unknown>[], seq: Record<string, unknown>[]) => {
  if (!has(frozenCandidatesFile)) return null;

  const fc = readSealed<{ symbols: { symbol: Sym; status: string; chronological: { verdict: string; supported: boolean; sequentialNet: number; sequentialDrawdown: number }; candidates: { role: string; status: string; label: string; id: string; cell: string; qualified: boolean; failed: string[]; secondary35: { qualified: boolean }; training: { centreNet: number; centreDd: number; centreEnvelope: { bankedDdLiquidation: number; principalLossLiquidation: number }; lots: number; selection: { robust: number; p10: number; p90Dd: number }; confirmation: { robust: number; p10: number; p90Dd: number }; confirmationEnvelopeP90: { principalLossLiq: number; bankedDdLiq: number; markedDd: number } } }[]; counts: Record<string, { members: number; qualified: number; secondary35Qualified: number }> }[] }>(frozenCandidatesFile);
  const exportsFile = path.join(resultsDir, 'diagnostics', 'exports.json');
  const ex = fs.existsSync(exportsFile) ? (JSON.parse(fs.readFileSync(exportsFile, 'utf8')) as { candidates: { symbol: Sym; role: string; pnl: Record<string, number>; activity: Record<string, unknown>; risk: Record<string, Record<string, unknown>>; reconciliation: { ok: boolean } }[] }) : null;
  const neigh: Record<string, unknown>[] = [];
  const rows = fc.symbols.map((s) => {
    const main = s.candidates.find((c) => c.role === 'P') ?? s.candidates.find((c) => c.role === 'DIAG') ?? null;
    const x = main && ex ? ex.candidates.find((c) => c.symbol === s.symbol && c.role === main.role) : null;
    const req = conv.filter((r) => r.symbol === s.symbol).reduce((a, r) => a + (r.requested as number), 0);
    const sq = seq.find((r) => r.symbol === s.symbol);

    for (const c of s.candidates)
      neigh.push({
        symbol: s.symbol,
        role: c.role,
        label: c.label,
        id: c.id,
        qualified: c.qualified,
        selectRobust: r2(c.training.selection.robust),
        selectP10: r2(c.training.selection.p10),
        selectP90Dd: r2(c.training.selection.p90Dd),
        confirmRobust: r2(c.training.confirmation.robust),
        confirmP10: r2(c.training.confirmation.p10),
        confirmP90Dd: r2(c.training.confirmation.p90Dd),
        confirmP90PlLiq: r2(c.training.confirmationEnvelopeP90.principalLossLiq),
        confirmP90BdLiq: r2(c.training.confirmationEnvelopeP90.bankedDdLiq),
        nominalCentreNet: r2(c.training.centreNet),
        robustMinusNominal: r2(c.training.selection.robust - c.training.centreNet)
      });

    return {
      symbol: s.symbol,
      scoringRange: '2016-01-04 → 2024-12-31 (D24; 2,264 sessions)',
      status: s.status,
      candidateRole: main?.role ?? null,
      candidateLabel: main?.label ?? null,
      phenotypeId: main?.id ?? null,
      cell: main?.cell ?? null,
      qualified: main?.qualified ?? null,
      failedGates: main?.failed.join(' ') ?? null,
      alternates: s.candidates.filter((c) => c.role.startsWith('A')).map((c) => c.id).join(' '),
      robustNetSelection: r2(main?.training.selection.robust),
      confirmationP10: r2(main?.training.confirmation.p10),
      nominalNet: r2(main?.training.centreNet),
      markedDd: r2(main?.training.centreDd),
      bankedDdLiq: r2(main?.training.centreEnvelope.bankedDdLiquidation),
      principalLossLiq: r2(main?.training.centreEnvelope.principalLossLiquidation),
      passMarkedDd40k: main ? main.training.centreDd <= 40_000 : null,
      passBd25k: main ? main.training.centreEnvelope.bankedDdLiquidation <= 25_000 : null,
      passPl25k: main ? main.training.centreEnvelope.principalLossLiquidation <= 25_000 : null,
      secondaryPass35k: main?.secondary35.qualified ?? null,
      grossUsd: x?.pnl.grossUsd ?? null,
      costsUsd: x?.pnl.costsUsd ?? null,
      interestUsd: x?.pnl.interestUsd ?? null,
      realizedUsd: x?.pnl.realizedUsd ?? null,
      unrealizedUsd: x?.pnl.unrealizedUsd ?? null,
      trades: x?.activity.trades ?? main?.training.lots ?? null,
      winRate: x?.activity.winRate ?? null,
      profitFactor: x?.activity.profitFactor ?? null,
      timeInvestedShare: x?.activity.timeInvestedShare ?? null,
      yearsWithEntries: x?.activity.yearsWithEntries ?? null,
      exportReconciled: x ? x.reconciliation.ok : null,
      chronologicalVerdict: s.chronological.verdict,
      sequentialNet: r2(s.chronological.sequentialNet),
      sequentialDd: r2(s.chronological.sequentialDrawdown),
      sequentialWithin35k: sq?.within35k ?? null,
      c24Members: s.counts?.D?.members ?? null,
      c24Qualified: s.counts?.D?.qualified ?? null,
      c24Qualified35kSecondary: s.counts?.D?.secondary35Qualified ?? null,
      requestedEvaluationsAllCutoffs: req
    };
  });

  writeCsv(path.join(researchDir, 'standalone_summary.csv'), rows);
  writeCsv(path.join(robDir, 'candidates-neighbourhood.csv'), neigh);
  return rows;
};

const conv = convergence();
const q = qualification();
const sel = selections();
const f = folds();
const sum = partial ? null : summary(conv, f.seq);

writeJson(path.join(robDir, 'tables.json'), { generatedAt: new Date().toISOString(), convergence: conv, qualification: q, selections: sel, folds: f.rows, sequential: f.seq, summary: sum, selectionFiles: cutoffKeys.filter((c) => has(selectionFile(c as CutoffKey))) });
console.log(`convergence ${conv.length} rows, qualification ${q.length}, selections ${sel.length}, folds ${f.rows.length}, sequential ${f.seq.length}, summary ${sum ? sum.length : '—'}`);
