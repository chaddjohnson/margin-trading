// MSD1-SD03 report-only analysis (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md §15). Never a selection, qualification
// or ranking input: every choice is already sealed and committed by the official stages.
//
//   … exports
//       every C24 bank member and diagnostic seed of every symbol replayed ONCE on the authoritative TypeScript engine on
//       its D24 door (2016-01-04 → 2024-12-31; src/d1-pools/evaluate.ts runPoolCandidate → recordOfPool / riskInputsOfPool;
//       the canonical path of src/vg-l0-risk-metrics), RECONCILED to the GPU evidence sealed by the official job (centre
//       net, marked DD and funded lots to the cent; every GPU lot row (entry, exit, reason, net) equal; a mismatch stops
//       the tool, exit 2). Writes per-trade CSVs (analysis/exports/trades/<SYM>__<role>.csv), yearly CSVs
//       (analysis/exports/yearly/<SYM>__<role>.csv: realized net by exit year, marked net by year-end, interest and
//       costs by exit year, lots), phenotype listings (analysis/exports/phenotypes.json) and analysis/c24-metrics.json.
//   … tables
//       the complete ranked table of the eleven names (analysis/rankings.json, analysis/rankings.csv): training rank (the
//       C24 robust leader's R), risk-qualified rank (training rank among names whose leader also passes the $35k flag),
//       chronological rank (strict three-cap support first, then the legacy chained net), the uncertainty (selection P10 /
//       P50 / P90 net) and SD02's consolidated rank (results/scores/rankings.csv of security-discovery02, without retuning).
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types tools/multi-security-d1-pool/sd03/analyze.ts <command>
import fs from 'node:fs';
import path from 'node:path';
import type { PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import { openPinnedPoolDoor } from '../../../src/d1-pools/door.ts';
import { emOfBooks, ledgerDoorOf, rcOfBooks, recordOfPool, riskInputsOfPool, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { bankedDrawdown, markedDrawdown, portfolioPath, realizedDrawdown } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { SYMBOLS, type Sym, armOptions, cutoffs, repoRoot, sd03Dir } from '../../../src/multi-security-d1-pool-sd03/context.ts';
import { doorSpecOf } from '../../../src/multi-security-d1-pool-sd03/doors.ts';
import { candidateOf, poolOptionsOf } from '../../../src/multi-security-d1-pool-sd03/adapter.ts';
import { readSealed, rel, sha256File } from '../../../src/multi-security-d1-pool-sd03/records.ts';
import { lotRowsFile, matchedFile, selectionFile, symSelectionFile } from '../../../src/multi-security-d1-pool-sd03/stages.ts';
import type { Evidence } from '../../../src/multi-security-d1-pool-sd03/qualify.ts';
import type { bankOf } from '../../../src/multi-security-d1-pool-sd03/select.ts';
import { selectionSummary } from '../../../src/multi-security-d1-pool-sd03/select.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const r2 = (x: number) => Math.round(x * 100) / 100;
const outDir = path.join(sd03Dir, 'analysis');
const exportsDir = path.join(outDir, 'exports');
const CUT = 'C24' as const;
const YEARS = [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
const writeJson = (f: string, v: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(v, null, 1)}\n`);
};
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);

  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

type Bank = ReturnType<typeof bankOf>;
type SymSel = { bank: Bank; subjects: Evidence[]; counts: Record<string, number> };
type GpuRow = { entry: string; exit: string | null; reason: string; net: number; days: number; mae: number };

const gpuRowsOf = (sym: Sym, label: string): GpuRow[] => {
  for (const st of ['broad', 'refine'] as const) {
    const f = lotRowsFile(CUT, sym, st);

    if (!fs.existsSync(f)) continue;

    const xs = JSON.parse(fs.readFileSync(f, 'utf8')) as { label: string; rows: GpuRow[] }[];
    const hit = xs.find((x) => x.label === label);

    if (hit) return hit.rows;
  }
  throw new Error(`${sym} ${label}: no cached GPU lot rows (cache/lot-rows)`);
};

const subjectsOfC24 = (sym: Sym) => {
  const s = readSealed<SymSel>(symSelectionFile(CUT, sym));
  const byLabel = new Map(s.subjects.map((e) => [e.label, e]));
  const out: { role: string; e: Evidence }[] = [];

  for (const p of s.bank.picks) out.push({ role: p.role, e: byLabel.get(p.label)! });
  s.bank.diagnostic.forEach((d, i) => out.push({ role: `diagnostic-${i + 1}`, e: byLabel.get(d.label)! }));
  return { sel: s, subjects: out };
};

const exportsCmd = async () => {
  const metricsOut: Record<string, unknown> = {};
  const phenotypes: unknown[] = [];
  let replays = 0;
  let mismatches = 0;

  for (const sym of SYMBOLS) {
    const { sel, subjects } = subjectsOfC24(sym);

    if (sel.bank.abstain && !subjects.length) {
      metricsOut[sym] = { abstain: true, rows: [] };
      continue;
    }

    const door = await openPinnedPoolDoor(doorSpecOf(sym, cutoffs[CUT].door), repoRoot);
    const o: PoolEvalOptions = poolOptionsOf({ ...armOptions.D });
    const sessions = door.dates.length;
    const rows: unknown[] = [];

    for (const { role, e } of subjects) {
      const cand = candidateOf(sym, e.cfg as never);
      const x = runPoolCandidate(door, cand, o, true, false);
      const rec = recordOfPool(door, cand, x as never, o, rcOfBooks(x.books as never), emOfBooks(x.books as never));
      const risk = riskInputsOfPool(door, x as never, rec);
      const gpu = gpuRowsOf(sym, e.label);

      replays++;

      const lotsOk =
        gpu.length === risk.rows.length &&
        gpu.every((g, i) => {
          const c = risk.rows[i]!;

          return g.entry === c.entry && g.exit === c.exit && g.reason === c.reason && r2(g.net) === r2(c.net);
        });
      const ok = {
        net: r2(rec.net) === r2(e.centre.net),
        dd: r2(rec.dd) === r2(e.centre.dd),
        lots: risk.lots === e.centre.lots,
        lotRows: lotsOk
      };
      const reconciled = Object.values(ok).every(Boolean);

      if (!reconciled) {
        mismatches++;
        console.error(`MISMATCH ${sym} ${role} ${e.label}: ${JSON.stringify(ok)} cpu net ${rec.net} gpu ${e.centre.net}`);
      }

      const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: o as never, books: x.books as never, result: x.result as never, rec: null as never });
      const pts = portfolioPath(L);
      const yearEnd = (y: number) => {
        const lim = `${y}-12-31`;
        let last = pts[0]!;

        for (const p of pts) if (p.date <= lim) last = p;
        return last;
      };
      const yearly = YEARS.map((y) => {
        const a = y === 2016 ? pts[0]! : yearEnd(y - 1);
        const b = yearEnd(y);
        const exits = L.lots.filter((l) => !l.open && l.fills.at(-1)!.date.startsWith(`${y}`));

        return {
          year: y,
          realized: r2(b.r - a.r),
          marked: r2(b.m - a.m),
          interest: r2(exits.reduce((s, l) => s + l.interest, 0)),
          costs: r2(exits.reduce((s, l) => s + l.costs, 0)),
          exits: exits.length,
          entries: L.lots.filter((l) => l.entryDate.startsWith(`${y}`)).length
        };
      });
      const closed = L.lots.filter((l) => !l.open);
      const days = risk.rows.map((r) => r.days);
      const nets = risk.rows.map((r) => r.net).sort((a, b) => b - a);
      const net = rec.net;
      const occupiedSessions = Math.round(risk.occupancy * sessions);
      const fileBase = `${sym}__${role}`;
      const tradeLines = ['symbol,role,label,lot,entry,entryRaw,exit,reason,calendarDays,principal,shares,net,interest,costs,mae,maeAt'];

      L.lots.forEach((l, i) => {
        const r = risk.rows[i]!;

        tradeLines.push(
          [sym, role, e.label, i + 1, r.entry, r.entryRaw, r.exit ?? '', r.reason, r.days, r2(l.principal0), l.shares0, r2(r.net), r2(l.interest), r2(l.costs), r2(r.mae), r.maeAt ?? ''].join(',')
        );
      });
      fs.mkdirSync(path.join(exportsDir, 'trades'), { recursive: true });
      fs.mkdirSync(path.join(exportsDir, 'yearly'), { recursive: true });
      fs.writeFileSync(path.join(exportsDir, 'trades', `${fileBase}.csv`), `${tradeLines.join('\n')}\n`);
      fs.writeFileSync(
        path.join(exportsDir, 'yearly', `${fileBase}.csv`),
        `${['year,realized,marked,interest,costs,exits,entries', ...yearly.map((y) => [y.year, y.realized, y.marked, y.interest, y.costs, y.exits, y.entries].join(','))].join('\n')}\n`
      );

      const md = markedDrawdown(pts);
      const rd = realizedDrawdown(pts);
      const bd = bankedDrawdown(pts, 'liquidation');

      rows.push({
        role,
        label: e.label,
        id: e.id,
        reconciled,
        checks: ok,
        qualified: e.qualified,
        laneCell: e.laneCell,
        cell: e.cell,
        plain: e.plainPhenotype,
        cap: e.cap,
        emergency: e.emergency,
        net: r2(net),
        realized: r2(risk.realized),
        unrealized: r2(risk.unrealized),
        interest: r2(rec.interest ?? e.centre.interest),
        costs: r2(rec.costs ?? e.centre.costs),
        markedDd: r2(md.max),
        realizedEquityDd: r2(rd.max),
        bankedDdLiq: r2(bd.max),
        worstPrincipalLossLiq: r2(-Math.min(0, ...closed.map((l) => l.canonicalMae), ...L.lots.filter((l) => l.open).map((l) => l.canonicalMae))),
        maeWorst: r2(risk.mae.worst),
        trades: risk.lots,
        winners: risk.rows.filter((r) => r.net > 0).length,
        losers: risk.losing,
        holdDays: { mean: days.length ? r2(days.reduce((a, b) => a + b, 0) / days.length) : null, median: median(days), max: days.length ? Math.max(...days) : null },
        occupiedSessions,
        netPerOccupiedSession: occupiedSessions ? r2(net / occupiedSessions) : null,
        yearly,
        winningYears: yearly.filter((y) => y.marked > 0).length,
        losingYears: yearly.filter((y) => y.marked < 0).length,
        concentration: {
          topTradeShare: net > 0 && nets.length ? r2(nets[0]! / net) : null,
          top3Share: net > 0 && nets.length ? r2(nets.slice(0, 3).reduce((a, b) => a + b, 0) / net) : null,
          bestYearShare: net > 0 ? r2(Math.max(...yearly.map((y) => y.marked)) / net) : null
        },
        openAtEnd: risk.openLot,
        capExits: risk.rows.filter((r) => /cap|max.?hold|hold.?cap/i.test(r.reason)).length,
        emergencyExits: risk.rows.filter((r) => /emerg/i.test(r.reason)).length,
        exitReasons: risk.rows.reduce<Record<string, number>>((m, r) => ((m[r.reason] = (m[r.reason] ?? 0) + 1), m), {}),
        selection: selectionSummary(e),
        exports: { trades: rel(path.join(exportsDir, 'trades', `${fileBase}.csv`)), yearly: rel(path.join(exportsDir, 'yearly', `${fileBase}.csv`)) }
      });
      phenotypes.push({ symbol: sym, role, label: e.label, id: e.id, cfg: e.cfg, cap: e.cap, emergency: e.emergency, laneCell: e.laneCell, cell: e.cell, activation: e.activation, d1Structure: e.d1Structure, activeInputs: e.activeInputs });
      if (global.gc) global.gc();
    }
    metricsOut[sym] = { abstain: sel.bank.abstain, counts: sel.counts, shortfalls: sel.bank.shortfalls, rows };
    console.log(`${sym}: ${rows.length} replays`);
  }

  writeJson(path.join(exportsDir, 'phenotypes.json'), phenotypes);
  writeJson(path.join(outDir, 'c24-metrics.json'), {
    kind: 'MSD1-SD03 C24 bank metrics (non-official CPU replay on the D24 doors, reconciled to the GPU evidence; report-only)',
    t: new Date().toISOString(),
    selection: { file: rel(selectionFile(CUT)), sha256: sha256File(selectionFile(CUT)) },
    replays,
    mismatches,
    symbols: metricsOut
  });
  console.log(`replays ${replays}, mismatches ${mismatches}`);
  if (mismatches) process.exit(2);
};

const sd02Ranks = () => {
  const f = path.join(repoRoot, 'research/multi-security-d1-pool/security-discovery02/results/scores/rankings.csv');
  const lines = fs.readFileSync(f, 'utf8').trim().split('\n');
  const head = lines[0]!.split(',');
  const iRank = head.indexOf('cons_rank');
  const iSym = head.indexOf('symbol');
  const out: Record<string, number> = {};

  for (const l of lines.slice(1)) {
    const c = l.split(',');

    out[c[iSym]!] = Number(c[iRank]);
  }
  return { file: rel(f), sha256: sha256File(f), ranks: out };
};

const tablesCmd = () => {
  const m = JSON.parse(fs.readFileSync(path.join(outDir, 'c24-metrics.json'), 'utf8')) as {
    symbols: Record<string, { abstain: boolean; rows: Record<string, any>[] }>;
  };
  const chainsF = path.join(sd03Dir, 'results', 'chronology', 'chains.json');
  const chains = fs.existsSync(chainsF) ? (readSealed<{ chains: Record<string, any>[] }>(chainsF).chains ?? []) : [];
  const sd02 = sd02Ranks();
  const rows = SYMBOLS.map((sym) => {
    const s = m.symbols[sym]!;
    const leader = s.rows.find((r) => r.role === 'robust-leader');
    const plain = s.rows.find((r) => r.role === 'plain-d1');
    const ch = chains.find((c) => c.symbol === sym && c.bank === 'fold leader' && c.convention === 'legacy');
    const chFlat = chains.find((c) => c.symbol === sym && c.bank === 'fold leader' && c.convention === 'flat');
    const chPlain = chains.find((c) => c.symbol === sym && c.bank === 'plain-D1' && c.convention === 'legacy');
    const matched = fs.existsSync(matchedFile(CUT, sym)) ? readSealed<Record<string, unknown>>(matchedFile(CUT, sym)) : null;

    return {
      symbol: sym,
      sd02Rank: sd02.ranks[sym] ?? null,
      abstain: s.abstain,
      leader: leader ?? null,
      plain: plain ?? null,
      bankRoles: s.rows.filter((r) => !String(r.role).startsWith('diagnostic')).map((r) => r.role),
      chain: ch ?? null,
      chainFlat: chFlat ?? null,
      chainPlain: chPlain ?? null,
      matched: matched ? { file: rel(matchedFile(CUT, sym)) } : null
    };
  });
  const rankBy = <T>(xs: T[], key: (x: T) => number | null, desc = true) => {
    const ok = xs.filter((x) => key(x) !== null && Number.isFinite(key(x)!));
    const sorted = [...ok].sort((a, b) => (desc ? key(b)! - key(a)! : key(a)! - key(b)!));

    return new Map(sorted.map((x, i) => [x, i + 1] as const));
  };
  const training = rankBy(rows, (r) => (r.leader ? r.leader.selection.selectRobust : null));
  const riskQ = rankBy(
    rows.filter((r) => r.leader && r.leader.selection.secondary35),
    (r) => r.leader!.selection.selectRobust
  );
  const chronoKey = (r: (typeof rows)[number]) =>
    r.chain && r.chain.complete && typeof r.chain.net === 'number' ? (r.chain.threeCap ? 1e9 : 0) + r.chain.net : null;
  const chrono = rankBy(rows, chronoKey);
  const out = rows.map((r) => ({
    symbol: r.symbol,
    trainingRank: training.get(r) ?? null,
    riskQualifiedRank: riskQ.get(r) ?? null,
    chronologicalRank: chrono.get(r) ?? null,
    sd02Rank: r.sd02Rank,
    ...r
  }));

  out.sort((a, b) => (a.trainingRank ?? 99) - (b.trainingRank ?? 99));
  writeJson(path.join(outDir, 'rankings.json'), {
    kind: 'MSD1-SD03 complete ranked table (report-only; conditional, discovery-informed chronological tests)',
    t: new Date().toISOString(),
    sd02: { file: sd02.file, sha256: sd02.sha256 },
    rules: {
      training: 'C24 robust leader R = ½ P50 + ½ P10 of the selection draws (descending); abstention = unranked',
      riskQualified: 'the training rank among names whose C24 leader also passes the $35,000 marked-DD secondary flag',
      chronological: 'strict three-cap support first, then the legacy chained net of the fold leaders C19 → C21 → C23; incomplete = unranked',
      sd02: 'security-discovery02 consolidated rank (cons_rank), unchanged'
    },
    rows: out
  });

  const csv = [
    'trainingRank,riskQualifiedRank,chronologicalRank,sd02Rank,symbol,leaderLabel,cap,emergency,plain,robust,selectP50,selectP10,selectP90Dd,confirmP10,centreNet,markedDd,principalLossLiq,bankedDdLiq,realizedEquityDd,maeWorst,interest,costs,trades,holdMean,holdMedian,holdMax,occupiedSessions,netPerOccupiedSession,winningYears,losingYears,topTradeShare,secondary35,chainNet,chainDd,chainThreeCap,chainFlatNet,chainPlainNet'
  ];

  for (const r of out) {
    const l = r.leader;
    const s = l?.selection;

    csv.push(
      [
        r.trainingRank ?? '', r.riskQualifiedRank ?? '', r.chronologicalRank ?? '', r.sd02Rank ?? '', r.symbol, l?.label ?? 'ABSTAIN', l ? (l.cap ?? 'OFF') : '', l ? (l.emergency ? 'ON' : 'OFF') : '', l ? l.plain : '',
        s ? r2(s.selectRobust) : '', s ? r2(s.selectMedian) : '', s ? r2(s.selectP10) : '', s ? r2(s.selectP90Dd) : '', s ? r2(s.confirmP10) : '',
        l?.net ?? '', l?.markedDd ?? '', l?.worstPrincipalLossLiq ?? '', l?.bankedDdLiq ?? '', l?.realizedEquityDd ?? '', l?.maeWorst ?? '', l?.interest ?? '', l?.costs ?? '', l?.trades ?? '',
        l?.holdDays.mean ?? '', l?.holdDays.median ?? '', l?.holdDays.max ?? '', l?.occupiedSessions ?? '', l?.netPerOccupiedSession ?? '', l?.winningYears ?? '', l?.losingYears ?? '', l?.concentration.topTradeShare ?? '',
        s ? s.secondary35 : '', r.chain?.net ?? '', r.chain?.drawdown ?? '', r.chain?.threeCap ?? '', r.chainFlat?.net ?? '', r.chainPlain?.net ?? ''
      ].join(',')
    );
  }
  fs.writeFileSync(path.join(outDir, 'rankings.csv'), `${csv.join('\n')}\n`);
  console.log(csv.join('\n'));
};

const cmd = args[0];

if (cmd === 'exports') await exportsCmd();
else if (cmd === 'tables') tablesCmd();
else throw new Error('usage: analyze.ts exports | tables');
