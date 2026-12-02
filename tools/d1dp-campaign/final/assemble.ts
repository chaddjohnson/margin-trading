// Assignment 4 S7–S8: assemble the report-only outputs of the continuous runs (FINAL_EVALUATION_EXECUTION.md §2–§6).
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/final/assemble.ts tables --runs <runs.jsonl.gz> --out <dir>
//        [--gpu <sealed slice/validation record>]          the subject tables, ablation joins, ledgers, reconciliation
//   GPU_POLICY_PURPOSE=diagnostic node … assemble.ts episode --runs <runs.jsonl.gz> --out <dir> --door vintage|D24 [--reference <json>]
//                                                          the lot-45 episode (the door only to locate the reference high's instant)
// Pure reading of sealed / produced files; no evaluation. Never ranks, selects or promotes.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { benchmarks } from '../../../src/d1-downside-protection/subjects.ts';
import { frozenCatalogFile } from '../../../src/d1dp-campaign/doors.ts';
import { mechPatternOf, setFixedGrowth } from '../../../src/d1dp-campaign/space.ts';
import { readJson, rel, sha256File } from '../../../src/d1dp-campaign/records.ts';
import { resultsDir } from '../../../src/d1dp-campaign/context.ts';
import { openCampaignDoor } from '../../../src/d1dp-campaign/doors.ts';
import type { Door } from '../../../src/vg-d1-growth-joint/data.ts';
import type { RunOut, WindowFig } from './lib.ts';
import type { Declared } from './replay.ts';
import { LOT45, type Match, type ReferenceSpec, classify, factsOf, findReference, matchSubject, mechanismAttribution } from './episode.ts';
import { openVintageDoor } from './door.ts';

export type Run = RunOut & { key: string; declared: Declared[]; ms: number };
const r2 = (x: number) => Math.round(x * 100) / 100;

export const readRuns = (file: string): Run[] =>
  zlib
    .gunzipSync(fs.readFileSync(file))
    .toString('utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Run);

const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);

  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const toCsv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];

  return `${cols.join(',')}\n${rows.map((r) => cols.map((c) => csvCell(r[c])).join(',')).join('\n')}\n`;
};

const W = (r: Run, k: string) => r.windows.find((w) => w.key === k) as WindowFig | undefined;

// ----- the declared subject set: counts and aliases (fail closed) -----
export const accountFor = (runs: Run[], catalog: { members: { id: string }[]; ablations: { rows: { id: string }[] } }) => {
  const decl = runs.flatMap((r) => r.declared.map((d) => ({ ...d, key: r.key })));
  const members = decl.filter((d) => d.kind !== 'ablation');
  const abl = decl.filter((d) => d.kind === 'ablation');
  const problems: string[] = [];

  if (members.length !== catalog.members.length) problems.push(`${members.length} member rows ≠ ${catalog.members.length}`);
  if (abl.length !== catalog.ablations.rows.length) problems.push(`${abl.length} ablation rows ≠ ${catalog.ablations.rows.length}`);
  catalog.members.forEach((m, i) => {
    if (!members.some((d) => d.index === i && d.id === m.id)) problems.push(`member ${i} ${m.id} missing`);
  });
  catalog.ablations.rows.forEach((a, i) => {
    if (!abl.some((d) => d.index === i && d.id === a.id)) problems.push(`ablation ${i} ${a.id} missing`);
  });

  // identity variants (one identity, two serializations): their outcomes must be identical
  const variants = runs.filter((r) => r.key !== r.id);
  const variantChecks = variants.map((v) => {
    const base = runs.find((r) => r.key === v.id);
    const same = !!base && base.signature === v.signature && base.net === v.net && JSON.stringify(base.lots) === JSON.stringify(v.lots) && JSON.stringify(base.windows) === JSON.stringify(v.windows);

    return { id: v.id, variant: v.key, identical: same };
  });

  for (const c of variantChecks) if (!c.identical) problems.push(`identity variant ${c.variant} differs from ${c.id}`);

  return {
    executions: runs.length,
    uniqueIdentities: new Set(runs.map((r) => r.id)).size,
    memberRows: members.length,
    ablationRows: abl.length,
    uniqueAblationIds: new Set(abl.map((d) => d.id)).size,
    ablationsEqualToMembers: abl.filter((d) => members.some((m) => m.id === d.id)).length,
    variantChecks,
    failedSelfChecks: runs.filter((r) => Object.values(r.checks).some((x) => !x)).map((r) => ({ key: r.key, failed: Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k) })),
    problems
  };
};

// ----- reconciliation of the continuous run through the boundary with a sealed GPU slice / validation record -----
export const reconcile = (runs: Run[], gpu: { rows: { id: string; boundaryEquity: number; sliceNet: number; sliceDd: number; wholeNet: number; wholeDd: number; lots: { book: string; entry: string; exit: string | null; net: number; mae: number; reason: string }[]; years?: Record<string, number> | null }[] }, gpuWindow: { boundary: 'devEnd'; end: 'valEnd' }) => {
  const tol = 0.01;
  const byId = new Map(runs.map((r) => [r.id, r]));

  return gpu.rows.map((g) => {
    const r = byId.get(g.id);

    if (!r) return { id: g.id, present: false };

    const val = W(r, 'validation')!;
    const hist = W(r, 'historical')!;
    const endDate = val.to;
    const cpuLots = r.lots.filter((l) => l.entryDate <= endDate);
    const lotDiffs: unknown[] = [];

    if (cpuLots.length !== g.lots.length) lotDiffs.push({ count: { cpu: cpuLots.length, gpu: g.lots.length } });
    g.lots.forEach((gl, i) => {
      const c = cpuLots[i];

      if (!c) return;

      const openAtEnd = c.open || (c.exitDate !== null && c.exitDate > endDate);
      const cpuNet = openAtEnd ? c.markAt.valEnd! : c.net;
      const ok =
        c.book === gl.book &&
        c.entryDate === gl.entry &&
        (openAtEnd ? gl.exit === null : c.exitDate === gl.exit) &&
        Math.abs(cpuNet - gl.net) <= tol &&
        (openAtEnd || (Math.abs(c.mae.canonical - gl.mae) <= tol && c.reason === gl.reason));

      if (!ok) lotDiffs.push({ i, cpu: { book: c.book, entry: c.entryDate, exit: c.exitDate, net: cpuNet, mae: c.mae.canonical, reason: c.reason, openAtEnd }, gpu: gl });
    });

    const f = {
      boundaryEquity: { cpu: val.startEquity, gpu: g.boundaryEquity },
      validationChange: { cpu: val.change, gpu: r2(g.sliceNet) },
      validationResetDd: { cpu: val.dd.minuteReset, gpu: r2(g.sliceDd) },
      historicalNet: { cpu: hist.endEquity, gpu: r2(g.wholeNet) },
      historicalDd: { cpu: hist.dd.minuteReset, gpu: r2(g.wholeDd) }
    };
    const equal = Object.values(f).every((x) => Math.abs(x.cpu - x.gpu) <= tol + 1e-9);

    return { id: g.id, present: true, equal: equal && lotDiffs.length === 0, figures: f, lots: { gpu: g.lots.length, cpu: cpuLots.length, differences: lotDiffs }, window: gpuWindow };
  });
};

// ----- the subject tables -----
const catalogInfo = () => {
  const c = readJson<{ members: { id: string; label: string; roles: string[]; origins: { cutoff: string; track: string; stratum: string; stage: string; informed: boolean }[]; parameters: { mechanisms: string }; evidence: { cutoff: string; s: Record<string, unknown>; gates: { qualified: boolean } } | null }[]; ablations: { rows: { of: string; which: string; id: string; cfg: unknown; equalsCatalogMember: string | null }[] } }>(frozenCatalogFile);
  const seq = readJson<{ procedures: { track: string; verdict: string; supported: boolean; label: string }[] }>(path.join(resultsDir, 'sequential.json'));

  return { c, seq: Object.fromEntries(seq.procedures.map((p) => [p.track, p])) };
};

const windowCols = (w: WindowFig | undefined, p: string) =>
  w
    ? {
        [`${p}Change`]: w.change,
        [`${p}ResetDd`]: w.dd.minuteReset,
        [`${p}ContinuousDd`]: w.dd.minuteContinuous,
        [`${p}BankedDd`]: w.dd.bankedMarked,
        [`${p}D1WorstLossMarked`]: w.d1Risk.worstPrincipalLossMarked,
        [`${p}D1WorstLossLiq`]: w.d1Risk.worstPrincipalLossLiquidation,
        [`${p}D1WorstRealized`]: w.d1Risk.worstRealized,
        [`${p}Entries`]: w.lots.entries,
        [`${p}Exits`]: w.lots.exits,
        [`${p}WinRate`]: w.lots.closed.winRate === null ? null : r2(w.lots.closed.winRate * 100),
        [`${p}ProfitFactor`]: w.lots.closed.profitFactor,
        [`${p}D1GDX`]: w.byBook['D1:GDX']?.contribution,
        [`${p}D1VGT`]: w.byBook['D1:VGT']?.contribution,
        [`${p}GVGT`]: w.byBook['G:VGT']?.contribution
      }
    : {};

export const tables = (runs: Run[], o: { gpu?: { rows: { id: string; validation?: { V1: boolean; V2: boolean; V3: boolean } }[] } | null }) => {
  const { c, seq } = catalogInfo();
  const byKey = new Map(runs.map((r) => [r.key, r]));
  const runOfId = (id: string) => runs.find((r) => r.key === id) ?? runs.find((r) => r.id === id)!;
  const nOrig = runOfId('rc1-f1a8b57cb02455c3');
  const gpuOf = new Map((o.gpu?.rows ?? []).map((g) => [g.id, g]));
  const rows: Record<string, unknown>[] = [];

  for (const r of runs)
    for (const d of r.declared) {
      const m = d.kind === 'ablation' ? null : c.members[d.index]!;
      const a = d.kind === 'ablation' ? c.ablations.rows[d.index]! : null;
      const track = m ? (m.origins[0]?.track ?? 'control') : null;
      const full = W(r, 'full')!;
      const nFull = W(nOrig, 'full')!;
      const v = gpuOf.get(d.id)?.validation ?? null;

      rows.push({
        order: d.kind === 'ablation' ? `A${String(d.index).padStart(3, '0')}` : `M${String(d.index).padStart(3, '0')}`,
        kind: d.kind,
        id: d.id,
        executedAs: r.key,
        label: d.label,
        roles: m ? m.roles.join('; ') : null,
        track,
        informed: m ? m.origins.some((x) => x.informed) : null,
        ablationOf: a?.of ?? null,
        ablationWhich: a?.which ?? null,
        equalsCatalogMember: a?.equalsCatalogMember ?? null,
        mechanisms: mechPatternOf((m ? (m as unknown as { cfg: unknown }).cfg : a!.cfg) as never),
        sequentialVerdict: track && seq[track] ? seq[track]!.verdict : track === 'T0' ? 'T0: matched control (descriptive; no chronological verdict of its own)' : null,
        devSelectRobust: m?.evidence ? r2(Number(m.evidence.s.selectRobust)) : null,
        devConfirmRobust: m?.evidence ? r2(Number(m.evidence.s.confirmRobust)) : null,
        devSelectP90D1: m?.evidence ? r2(Number(m.evidence.s.selectP90D1)) : null,
        devQualifiedQ1Q6: m?.evidence ? m.evidence.gates.qualified : null,
        V1: v ? v.V1 : null,
        V2: v ? v.V2 : null,
        V3: v ? v.V3 : null,
        fullNet: full.change,
        fullDd: full.dd.minuteReset,
        fullNetVsNOriginal: r2(full.change - nFull.change),
        fullRetentionVsNOriginal: nFull.change !== 0 ? r2((100 * full.change) / nFull.change) : null,
        ...windowCols(W(r, 'development'), 'dev'),
        ...windowCols(W(r, 'validation'), 'val'),
        ...windowCols(W(r, 'historical'), 'hist'),
        ...windowCols(W(r, 'postValidation'), 'post'),
        ...windowCols(full, 'full'),
        ...windowCols(W(r, 'episode'), 'episode'),
        lots: r.summary.lots,
        d1Lots: r.lots.filter((l) => l.book.startsWith('D1')).length,
        growthLots: r.lots.filter((l) => l.book === 'G:VGT').length,
        participation: r.summary.participation,
        openAtEnd: W(r, 'full')!.openAtEnd
      });
    }

  // the ablation joins: every member with new mechanisms, each ablation's differences (report-only)
  const joins = c.ablations.rows.map((a, i) => {
    const parent = runOfId(a.of);
    const ab = runs.find((r) => r.declared.some((d) => d.kind === 'ablation' && d.index === i))!;
    const diff = (k: string) => {
      const p = W(parent, k);
      const x = W(ab, k);

      return p && x ? { change: r2(x.change - p.change), resetDd: r2(x.dd.minuteReset - p.dd.minuteReset), d1WorstLossLiq: r2((x.d1Risk.worstPrincipalLossLiquidation ?? 0) - (p.d1Risk.worstPrincipalLossLiquidation ?? 0)) } : null;
    };
    const lotsKey = (r: Run) => r.lots.map((l) => `${l.book}@${l.entryEt}>${l.exitEt}:${l.net}`).join('|');

    return {
      index: i,
      of: a.of,
      which: a.which,
      id: a.id,
      executedAs: ab.key,
      identicalToParent: lotsKey(ab) === lotsKey(parent) && ab.net === parent.net,
      differentEntries: ab.lots.filter((l) => !parent.lots.some((p) => p.book === l.book && p.entryEt === l.entryEt)).length + parent.lots.filter((p) => !ab.lots.some((l) => l.book === p.book && l.entryEt === p.entryEt)).length,
      changedExitsOnSameEntries: ab.lots.filter((l) => parent.lots.some((p) => p.book === l.book && p.entryEt === l.entryEt && (p.exitEt !== l.exitEt || p.net !== l.net))).length,
      development: diff('development'),
      validation: diff('validation'),
      postValidation: diff('postValidation'),
      full: diff('full'),
      episode: diff('episode')
    };
  });

  return { rows, joins, nOriginalKey: nOrig.key, executions: byKey.size };
};

// ----- the episode diagnostic over every declared row -----
export const episodeTable = (runs: Run[], spec: ReferenceSpec, win: { startT: number; endT: number; refHighT: number | null }) => {
  const { c } = catalogInfo();
  const runOfId = (id: string) => runs.find((r) => r.key === id) ?? runs.find((r) => r.id === id)!;
  const n = runOfId(spec.subject);
  const ref = findReference(n, spec);

  if (!ref) return { reference: null, rows: [], counts: null, note: `the reference lot (${spec.book} entry ${spec.entryEt}) does not exist in the run: not identified` };

  const match = new Map<string, Match>(runs.map((r) => [r.key, matchSubject(r, ref, win)]));
  const nW = (k: string) => W(n, k);
  const mOf = (id: string) => match.get(runOfId(id).key)!;
  const ablOf = (memberId: string) =>
    c.ablations.rows
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => a.of === memberId)
      .map(({ a, i }) => ({ which: a.which, m: match.get(runs.find((r) => r.declared.some((d) => d.kind === 'ablation' && d.index === i))!.key)! }));
  const rows = runs.flatMap((r) =>
    r.declared.map((d) => {
      const m = match.get(r.key)!;
      const cls = classify(m, ref);
      const lot = m.lot;
      const diffW = (k: string) => {
        const x = W(r, k);
        const y = nW(k);

        return x && y ? { subject: x.change, nOriginal: y.change, difference: r2(x.change - y.change), subjectResetDd: x.dd.minuteReset, nOriginalResetDd: y.dd.minuteReset } : null;
      };
      const attribution = d.kind === 'ablation' ? null : mechanismAttribution(m, ablOf(d.id));
      const parent = d.kind === 'ablation' && d.of ? mOf(d.of) : null;

      return {
        subject: d.label,
        id: d.id,
        executedAs: r.key,
        kind: d.kind === 'ablation' ? 'ablation' : d.kind === 'control' ? 'control' : 'candidate',
        ablationOf: d.of ?? null,
        ablationWhich: d.which ?? null,
        order: d.kind === 'ablation' ? `A${String(d.index).padStart(3, '0')}` : `M${String(d.index).padStart(3, '0')}`,
        opportunity: {
          state: m.state,
          reason: m.reason,
          matchedBy: m.matchedBy,
          ambiguous: m.ambiguous,
          timeOnly: m.timeOnly,
          virtualState: m.primary ? `virtual trade ${m.primary.trade}: decision ${m.primary.decisionEt}, virtual net ${m.primary.virtualNet}${m.primary.exitReason ? `, virtual exit ${m.primary.exitEt} (${m.primary.exitReason})` : ''}` : 'no corresponding virtual trade',
          decisions: m.candidates,
          earlierSameDecline: m.earlierSameDecline,
          sameSetups: m.sameSetups
        },
        entry: lot ? { t: lot.entryEt, utc: lot.entryUtc, raw: lot.entryRaw, price: lot.entryPrice, shares: lot.shares } : null,
        exit: lot
          ? {
              earliestActionableTrigger: lot.exitEt ? { control: (m.rcTrade?.exitControl as string | undefined) ?? null, reason: lot.reason, t: lot.exitEt, note: 'the engine exits at the first actionable trigger: the executed exit' } : null,
              mechanism: (m.rcTrade?.exitControl as string | undefined) ?? lot.reason,
              coincidentTriggers: [],
              coincidentNote: 'not recorded by the engine (unavailable; never inferred)',
              reason: lot.reason,
              fill: lot.exitEt ? { t: lot.exitEt, raw: lot.exitRaw, price: lot.exitPrice } : null,
              openAtEpisodeEnd: lot.openAt.episodeTo ?? null,
              openAtVintageEnd: lot.open
            }
          : null,
        money: lot
          ? { principal: lot.principal, net: lot.net, maeUsd: lot.mae.canonical, maePct: r2(-lot.mae.pct), maeTime: lot.mae.et, principalLossMarked: lot.principalLossMarked, principalLossLiquidation: lot.principalLossLiquidation, realizedLoss: lot.realizedLoss, interest: lot.interest, friction: lot.costs, protectiveLevel: (m.rcTrade?.protectiveLevel as number | undefined) ?? null, episodeAttribution: lot.markAt.episodeTo !== undefined && lot.markAt.episodeBefore !== undefined ? r2(lot.markAt.episodeTo - lot.markAt.episodeBefore) : null }
          : { principal: null, net: null, maeUsd: null, maePct: null, maeTime: null, principalLossMarked: null, principalLossLiquidation: null, interest: null, friction: null, note: 'no comparable funded trade (never a zero return of the same trade)' },
        restriction: {
          events: m.refusals,
          refusedArmings: m.refusals.length,
          activeAtEpisodeStart: m.restrictionActiveAtStart,
          rc3Events: ((r.rc["D1:GDX"] as { events3?: { t: number }[] } | undefined)?.events3 ?? []).filter((e) => e.t >= win.startT - 30 * 86400 && e.t <= win.endT),
          nextFundedEntries: r.lots.filter((l) => l.book === 'D1:GDX' && l.entryT > win.endT).slice(0, 3).map((l) => ({ t: l.entryEt, net: l.net, reason: l.reason, open: l.open }))
        },
        consequences: {
          reentries: r.lots.filter((l) => l.book === 'D1:GDX' && l.entryT > (lot?.exitT ?? win.startT) && l.entryT <= win.endT).map((l) => ({ t: l.entryEt, net: l.net })),
          otherBooks: Object.fromEntries(['D1:VGT', 'G:VGT'].map((b) => [b, { episodeLots: r.lots.filter((l) => l.book === b && l.entryT <= win.endT && (l.exitT === null || l.exitT > win.startT)).map((l) => ({ entry: l.entryEt, exit: l.exitEt, net: l.net, open: l.open })), postValidationContribution: W(r, 'postValidation')?.byBook[b]?.contribution ?? null }])),
          episodeNet: W(r, 'episode')?.change ?? null,
          episodeDd: W(r, 'episode')?.dd.minuteReset ?? null,
          postValidationNet: W(r, 'postValidation')?.change ?? null,
          postValidationDd: W(r, 'postValidation')?.dd.minuteReset ?? null,
          fullRunNet: W(r, 'full')!.change,
          fullRunDd: W(r, 'full')!.dd.minuteReset
        },
        difference: {
          vsNOriginal: { episode: diffW('episode'), postValidation: diffW('postValidation'), full: diffW('full'), lot: lot ? { net: r2(lot.net - ref.lot.net), principalLossLiquidation: r2(lot.principalLossLiquidation - ref.lot.principalLossLiquidation) } : null },
          vsAblations: d.kind === 'ablation' ? { parent: d.of, parentFacts: parent ? factsOf(parent) : null, thisFacts: factsOf(m), differsFromParent: parent ? JSON.stringify(factsOf(parent)) !== JSON.stringify(factsOf(m)) : null } : Object.fromEntries(ablOf(d.id).map((x) => [x.which, factsOf(x.m)]))
        },
        attribution: { outcome: cls.outcome, cause: cls.cause, comparableFundedTrade: cls.comparableFundedTrade, mechanism: attribution },
        // descriptive context beside the predeclared classification (never changes it): every funded D1·GDX lot whose holding
        // intersects the episode window, the same-decline funded lots before it, the window's marked D1·GDX contribution and
        // which restriction refused armings (the existing RC 1/2 decline gate vs the new RC 3 restriction)
        context: (() => {
          const inWin = r.lots.filter((l) => l.book === 'D1:GDX' && l.entryT <= win.endT && (l.exitT === null || l.exitT > win.startT));
          const before = m.earlierSameDecline.filter((v) => v.lot !== null).map((v) => r.lots.find((l) => l.book === 'D1:GDX' && l.lot === v.lot)!).filter(Boolean);
          const kinds = [...new Set(m.refusals.map((e) => (String(e.type) === 'arming refused (reentry)' ? 'RC 3 restriction (new mechanism)' : 'decline gate (existing RC 1/2 control)')))];

          return {
            fundedGdxLotsInWindow: { n: inWin.length, lifetimeNet: r2(inWin.reduce((a, l) => a + l.net, 0)), windowContribution: r2(inWin.reduce((a, l) => a + ((l.markAt.episodeTo ?? l.net) - (l.markAt.episodeBefore ?? 0)), 0)), lots: inWin.map((l) => ({ lot: l.lot, entry: l.entryEt, exit: l.exitEt, reason: l.reason, net: l.net })) },
            sameDeclineFundedBeforeWindow: { n: before.length, net: r2(before.reduce((a, l) => a + l.net, 0)) },
            episodeGdxContribution: W(r, 'episode')?.byBook['D1:GDX']?.contribution ?? null,
            restrictionKinds: m.restrictionActiveAtStart && !kinds.length ? ['active at the window start'] : kinds
          };
        })()
      };
    })
  );
  const count = (xs: typeof rows) => ({
    n: xs.length,
    outcome: xs.reduce<Record<string, number>>((a, x) => ((a[x.attribution.outcome] = (a[x.attribution.outcome] ?? 0) + 1), a), {}),
    state: xs.reduce<Record<string, number>>((a, x) => ((a[x.opportunity.state] = (a[x.opportunity.state] ?? 0) + 1), a), {}),
    cause: xs.reduce<Record<string, number>>((a, x) => ((a[x.attribution.cause] = (a[x.attribution.cause] ?? 0) + 1), a), {}),
    ambiguous: xs.filter((x) => x.opportunity.ambiguous).length,
    mechanism: xs.reduce<Record<string, number>>((a, x) => {
      const k = x.attribution.mechanism ? x.attribution.mechanism.label.replace(/attributable to .*/, 'attributable to a single mechanism').replace(/each of .* is necessary.*/, 'several mechanisms each necessary') : 'ablation row';

      return (a[k] = (a[k] ?? 0) + 1), a;
    }, {})
  });

  return {
    reference: {
      subject: `N/original ${spec.subject}`,
      book: spec.book,
      lot: ref.lot.lot,
      entry: { t: ref.lot.entryEt, price: ref.lot.entryRaw },
      exit: { t: ref.lot.exitEt, price: ref.lot.exitRaw, reason: ref.lot.reason },
      reportedNet: spec.committed.net,
      reportedMaePct: spec.committed.maePct,
      verified: { ...ref.verification, mae: ref.lot.mae, principalLossMarked: ref.lot.principalLossMarked, principalLossLiquidation: ref.lot.principalLossLiquidation, realizedLoss: ref.lot.realizedLoss, interest: ref.lot.interest, costs: ref.lot.costs, setup: ref.setup, virtualTrade: ref.trade, referenceHighT: win.refHighT }
    },
    rows,
    counts: { members: count(rows.filter((x) => x.kind !== 'ablation')), ablations: count(rows.filter((x) => x.kind === 'ablation')) }
  };
};

// the instant of the reference high: the last GDX minute at or before the arming whose high equals it (to the cent)
export const refHighInstant = (door: Door, H: number, armedT: number) => {
  const ds = door.sym.GDX.ds;

  for (let b = ds.bTime.length - 1; b >= 0; b--) {
    if (ds.bTime[b]! > armedT) continue;
    if (Math.abs(ds.bHigh[b]! - H) < 0.005) return ds.bTime[b]!;
  }
  return null;
};

// ----- CLI -----
const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);

if (import.meta.url === `file://${process.argv[1]}`) {
  setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

  const cmd = args[0];
  const runsFile = opt('runs');
  const out = opt('out');

  if (!runsFile || !out) throw new Error('--runs <file> --out <dir>');
  fs.mkdirSync(out, { recursive: true });

  const runs = readRuns(runsFile);
  const write = (name: string, v: unknown) => fs.writeFileSync(path.join(out, name), typeof v === 'string' ? v : `${JSON.stringify(v, null, 1)}\n`);

  if (cmd === 'tables') {
    const catalog = readJson<Parameters<typeof accountFor>[1]>(frozenCatalogFile);
    const acc = accountFor(runs, catalog);
    const gpuFile = opt('gpu');
    const gpu = gpuFile ? readJson<Parameters<typeof reconcile>[1] & { rows: { id: string; validation?: { V1: boolean; V2: boolean; V3: boolean } }[] }>(gpuFile) : null;
    const t = tables(runs, { gpu });
    const rec = gpu ? reconcile(runs, gpu, { boundary: 'devEnd', end: 'valEnd' }) : null;

    write('accounting.json', { runs: rel(runsFile), runsSha256: sha256File(runsFile), catalog: { file: rel(frozenCatalogFile), sha256: sha256File(frozenCatalogFile) }, ...acc });
    write('subjects.json', t.rows);
    write('subjects.csv', toCsv(t.rows));
    write('ablation-joins.json', t.joins);
    write('ablation-joins.csv', toCsv(t.joins.map((j) => ({ ...j, development: j.development?.change, validation: j.validation?.change, postValidation: j.postValidation?.change, full: j.full?.change, episode: j.episode?.change, fullD1WorstLossLiq: j.full?.d1WorstLossLiq }))));
    write(
      'windows.csv',
      toCsv(runs.flatMap((r) => r.windows.map((w) => ({ executedAs: r.key, id: r.id, window: w.key, from: w.from, to: w.to, sessions: w.sessions, startEquity: w.startEquity, endEquity: w.endEquity, change: w.change, realizedChange: w.realizedChange, unrealizedChange: w.unrealizedChange, openAtStart: w.openAtStart, openAtEnd: w.openAtEnd, ...Object.fromEntries(Object.entries(w.dd).map(([k, v]) => [`dd_${k}`, v])), entries: w.lots.entries, exits: w.lots.exits, carriedIn: w.lots.carriedIn, openLotsAtEnd: w.lots.openAtEnd, closedN: w.lots.closed.n, wins: w.lots.closed.wins, losses: w.lots.closed.losses, winRate: w.lots.closed.winRate, profitFactor: w.lots.closed.profitFactor, closedLifetimeNet: w.lots.closed.lifetimeNet, closedGross: w.lots.closed.gross, closedInterest: w.lots.closed.interest, closedCosts: w.lots.closed.costs, meanHoldDays: w.lots.closed.meanHoldDays, exposure: w.exposure, ...Object.fromEntries(Object.entries(w.byBook).map(([b, v]) => [`contribution_${b}`, v.contribution])), d1Lots: w.d1Risk.lots, d1WorstLossMarked: w.d1Risk.worstPrincipalLossMarked, d1WorstLossLiq: w.d1Risk.worstPrincipalLossLiquidation, d1WorstLot: w.d1Risk.worstLot, d1WorstCrossesEdge: w.d1Risk.crossesEdge, d1WorstRealized: w.d1Risk.worstRealized, overallWorstLossLiq: w.overallRisk.worstPrincipalLossLiquidation, overallWorstRealized: w.overallRisk.worstRealized, funding: w.funding }))))
    );
    write('per-year.csv', toCsv(runs.map((r) => ({ executedAs: r.key, id: r.id, ...Object.fromEntries(Object.entries(r.summary.perYear).map(([y, v]) => [`marked_${y}`, v])) }))));
    fs.writeFileSync(
      path.join(out, 'ledgers.csv.gz'),
      zlib.gzipSync(toCsv(runs.flatMap((r) => r.lots.map((l) => ({ executedAs: r.key, id: r.id, lot: l.lot, book: l.book, kind: l.kind, trade: l.trade, decisionEt: l.decisionEt, entryUtc: l.entryUtc, entryEt: l.entryEt, entryRaw: l.entryRaw, entryPrice: l.entryPrice, shares: l.shares, principal: l.principal, exitUtc: l.exitUtc, exitEt: l.exitEt, exitRaw: l.exitRaw, exitPrice: l.exitPrice, reason: l.reason, open: l.open, fills: l.fills.length, partialFills: l.fills.filter((f) => f.partial).length, costs: l.costs, interest: l.interest, net: l.net, holdDays: l.holdDays, maeCanonical: l.mae.canonical, maeAdverse: l.mae.adverse, maePct: l.mae.pct, maeEt: l.mae.et, principalLossMarked: l.principalLossMarked, principalLossLiq: l.principalLossLiquidation, realizedLoss: l.realizedLoss, peakProfit: l.peakProfit, givebackToExit: l.givebackToExit, openAtDevEnd: l.openAt.devEnd, openAtValEnd: l.openAt.valEnd, openAtEpisodeTo: l.openAt.episodeTo ?? null, markAtDevEnd: l.markAt.devEnd, markAtValEnd: l.markAt.valEnd, markAtEpisodeBefore: l.markAt.episodeBefore ?? null, markAtEpisodeTo: l.markAt.episodeTo ?? null })))))
    );
    if (rec) write('reconciliation.json', { gpu: rel(gpuFile!), gpuSha256: sha256File(gpuFile!), subjects: rec.length, equal: rec.filter((x) => (x as { equal?: boolean }).equal).length, rows: rec });
    console.error(`[assemble] ${runs.length} executions; ${t.rows.length} declared rows; problems ${acc.problems.length}; self-check failures ${acc.failedSelfChecks.length}${rec ? `; reconciled ${rec.filter((x) => (x as { equal?: boolean }).equal).length}/${rec.length}` : ''}`);
  } else if (cmd === 'episode') {
    const spec = opt('reference') ? (JSON.parse(fs.readFileSync(opt('reference')!, 'utf8')) as ReferenceSpec) : LOT45;
    const doorName = opt('door');
    const door: Door = doorName === 'vintage' ? await openVintageDoor('Assignment 4 lot-45 episode: the reference high instant') : await openCampaignDoor('D24', 'diagnostic', 'Assignment 4 episode-machinery test (development analogue)');
    const n = runs.find((r) => r.key === spec.subject)!;
    const ref = findReference(n, spec);
    const cal = n.calendar;
    const closeT = (d: string) => door.sym.VGT.ds.sCloseTime[door.dates.indexOf(d)]!;
    const win = { startT: closeT(cal.episodeBefore), endT: closeT(cal.episodeTo), refHighT: ref ? refHighInstant(door, ref.setup.referenceHigh, ref.setup.armedT) : null };
    const ep = episodeTable(runs, spec, win);

    write('episode-lot45.json', { kind: 'd1-downside-protection lot-45 episode diagnostic (report-only, manual post-validation evaluation)', runs: rel(runsFile), runsSha256: sha256File(runsFile), windows: { episode: { from: cal.episodeBefore, to: cal.episodeTo }, cumulative: { fromClose: cal.valEnd, to: cal.end } }, ...ep });
    write('episode-lot45.csv', toCsv(ep.rows.map((x) => ({ order: x.order, kind: x.kind, id: x.id, executedAs: x.executedAs, subject: x.subject, ablationOf: x.ablationOf, ablationWhich: x.ablationWhich, state: x.opportunity.state, matchedBy: x.opportunity.matchedBy, ambiguous: x.opportunity.ambiguous, timeOnly: x.opportunity.timeOnly, reason: x.opportunity.reason, entryEt: x.entry?.t ?? null, entryRaw: x.entry?.raw ?? null, exitEt: x.exit?.fill?.t ?? null, exitRaw: x.exit?.fill?.raw ?? null, exitReason: x.exit?.reason ?? null, exitControl: x.exit?.mechanism ?? null, net: x.money.net, maeUsd: x.money.maeUsd, maePct: x.money.maePct, maeTime: x.money.maeTime, principalLossMarked: x.money.principalLossMarked, principalLossLiq: x.money.principalLossLiquidation, outcome: x.attribution.outcome, cause: x.attribution.cause, mechanism: x.attribution.mechanism?.label ?? null, episodeNet: x.consequences.episodeNet, episodeDd: x.consequences.episodeDd, episodeNetVsN: x.difference.vsNOriginal.episode?.difference ?? null, postValidationNet: x.consequences.postValidationNet, postValidationDd: x.consequences.postValidationDd, postVsN: x.difference.vsNOriginal.postValidation?.difference ?? null, fullNet: x.consequences.fullRunNet, fullDd: x.consequences.fullRunDd, fullVsN: x.difference.vsNOriginal.full?.difference ?? null, restrictionRefusals: x.restriction.refusedArmings, restrictionActiveAtStart: x.restriction.activeAtEpisodeStart, restrictionKinds: x.context.restrictionKinds.join("; "), fundedGdxLotsInWindow: x.context.fundedGdxLotsInWindow.n, fundedGdxLotsInWindowLifetimeNet: x.context.fundedGdxLotsInWindow.lifetimeNet, episodeGdxContribution: x.context.episodeGdxContribution, sameDeclineFundedBeforeWindowN: x.context.sameDeclineFundedBeforeWindow.n, sameDeclineFundedBeforeWindowNet: x.context.sameDeclineFundedBeforeWindow.net }))));
    console.error(`[episode] reference ${ep.reference ? 'identified' : 'NOT identified'}; ${ep.rows.length} rows; ${JSON.stringify(ep.counts?.members.outcome)}`);
  } else throw new Error('tables | episode');
}
