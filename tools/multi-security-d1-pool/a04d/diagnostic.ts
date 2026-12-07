// MSD1-A04D NON-OFFICIAL CPU diagnostic (PROTOCOL.md §7; purpose `diagnostic`, report-only, never selection, ranking or
// qualification). Every replay is ONE run of the authoritative CPU reference (src/d1-pools/evaluate.ts runPoolCandidate →
// recordOfPool / riskInputsOfPool; the canonical risk functions of src/vg-l0-risk-metrics) RECONCILED bit-exactly to the
// official detail-record hash sealed by the GPU job (`figures.detailHash`); a mismatch stops the tool (exit 2). Every run is
// counted in diagnostics/cpu-ledger.jsonl against the 5,000-replay authorization (refused beyond it). COPX is refused by
// the doors' admission before any byte is read; only A04D's doors (D21, D23, D24) are opened.
//   --part traces   (§7(b)) the representative arms of every primary row (OFF, common:5, common:5+cd:1, common:5+cd:3,
//                   common:5+cd:10, common:30, common:30+cd:3) and the S1-SEL arms with their B arms: grants and refusals by
//                   occupant and reason; every post-cap-cooldown refusal with the refused virtual trade's own outcome
//                   (descriptive; never summed as an opportunity cost) and whether the slot was free (binding: capital
//                   idle) or occupied; per funded cap exit of a cooled book: the refused same-book decisions inside the
//                   window; per-trade exports (diagnostics/exports/trades/<row>__<arm>.csv) of the (common:5, common:5+cd:3)
//                   pair of every primary row
//   --part chains   (§7(a)) every chain of results/chronology/chronology.json whose GPU-observable components pass
//                   (complete, every training gate passed, chained net > 0, chained marked DD ≤ $40,000): its three outer
//                   slices replayed (A04C replay.ts `outer`'s definitions: slice principal loss (liq.) = the worst
//                   liquidation-basis principal loss of the lots living in the slice; reset banked DD (liq.) = the
//                   banked-capital drawdown from the cutoff close; plus the continuous banked DD (liq.) across the
//                   boundaries: the slices' paths after each cutoff close concatenated, each offset by the chain's level at
//                   the previous slice's end less A03's switch charge, the banked high-water mark carried across), in the
//                   canonical order (pool, bank, convention, arm) until 3,500 replays; the stronger criterion's verdict
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     tools/multi-security-d1-pool/a04d/diagnostic.ts --part traces|chains [--only <pool>]
// Outputs (sealed in A04D's seal log; labelled non-official): diagnostics/traces/<job>.json, diagnostics/chains/chains.json.
import fs from 'node:fs';
import path from 'node:path';
import { type PoolCandidate, type PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { emOfBooks, ledgerDoorOf, rcOfBooks, recordOfPool, riskInputsOfPool, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import type { VBookN, PoolResultN } from '../../../src/d1-pools/pool.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { bankedDrawdown, portfolioPath, tradeRisk } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { CAP_REASON } from '../../../src/d1-hold-cap/config.ts';
import { COOLDOWN_REASON } from '../../../src/d1-cap-cooldown/config.ts';
import { detailHashA04C } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { poolA04D, poolsA04D, rowsOfPoolA04D, armsOfRowD, chronoArms, commonChronoArms } from '../../../src/multi-security-d1-pool-a04d/population.ts';
import { openA04DPoolDoor, releaseSymDoorsA04D } from '../../../src/multi-security-d1-pool-a04d/doors.ts';
import { recordFileA04D } from '../../../src/multi-security-d1-pool-a04d/stages.ts';
import { foldConfigsOf } from '../../../src/multi-security-d1-pool-a04d/plan.ts';
import { jobNameOfA04D } from '../../../src/multi-security-d1-pool-a04d/jobs.ts';
import { poolCandidateOf } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import {
  CPU_DIAGNOSTIC_CEILING,
  a04dDir,
  a04dResults,
  bankedDdLimit,
  baseOptions,
  folds,
  principalLossLimit
} from '../../../src/multi-security-d1-pool-a04d/context.ts';
import { readSealedA04D, sealA04D } from '../../../src/multi-security-d1-pool-a04d/records.ts';
import type { CutoffKey } from '../../../src/multi-security-d1-pool/context.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const part = opt('part') ?? '';
const only = opt('only');
const diagDir = path.join(a04dDir, 'diagnostics');
const exportDir = path.join(diagDir, 'exports', 'trades');
const cpuLedger = path.join(diagDir, 'cpu-ledger.jsonl');

export const TRACE_ARMS = ['OFF', 'common:5', 'common:5+cd:1', 'common:5+cd:3', 'common:5+cd:10', 'common:30', 'common:30+cd:3'];
export const CHAIN_REPLAY_LIMIT = 3500;
const EXPORT_PAIR = ['common:5', 'common:5+cd:3'];

const r2 = (x: number) => Math.round(x * 100) / 100;
const max0 = (xs: readonly number[]) => xs.reduce((a, x) => (x > a ? x : a), 0);
const iso = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString() : null);

// ----- the CPU replay ledger (every engine run counts) -----
const ledgerRuns = () =>
  fs.existsSync(cpuLedger)
    ? fs
        .readFileSync(cpuLedger, 'utf8')
        .split('\n')
        .filter(Boolean)
        .reduce((a, l) => a + (JSON.parse(l) as { runs: number }).runs, 0)
    : 0;
const chargeRuns = (runs: number, what: string, partName: string) => {
  const used = ledgerRuns();

  if (used + runs > CPU_DIAGNOSTIC_CEILING) {
    console.error(`DIAGNOSTIC-BUDGET-STOP: ${used} + ${runs} > ${CPU_DIAGNOSTIC_CEILING} (${what})`);
    process.exit(3);
  }
  fs.mkdirSync(diagDir, { recursive: true });
  fs.appendFileSync(cpuLedger, `${JSON.stringify({ t: new Date().toISOString(), part: partName, what, runs })}\n`);
};

type Run = { books: VBookN[]; result: PoolResultN };

// one canonical run → the official detail record's hash and the ledger path
const replay = (door: PoolDoor, cand: PoolCandidate, o: PoolEvalOptions) => {
  const x = runPoolCandidate(door, cand, o, true, false) as Run;
  const rec = recordOfPool(door, cand, x as never, o, rcOfBooks(x.books as never), emOfBooks(x.books as never));
  const risk = riskInputsOfPool(door, x as never, rec);

  return { x, rec, risk, hash: detailHashA04C({ ...rec, risk } as never) };
};

const ledgerPath = (door: PoolDoor, x: Run, o: PoolEvalOptions) => {
  const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: o as never, books: x.books as never, result: x.result as never, rec: null as never });

  return { L, pts: portfolioPath(L) };
};

interface SealedArm {
  arm: string;
  cls: string;
  base: string | null;
  id: string;
  figures: { error?: string; detailHash?: string };
}
interface SealedRow {
  row: string;
  role: string;
  id: string;
  arms: SealedArm[];
}

// ----- traces (§7(b)) -----
const traces = async () => {
  const selFile = path.join(a04dResults, 'S1-SEL', 'selection.json');
  const sel = fs.existsSync(selFile) ? readSealedA04D<{ picks: { pool: string; row: string; arm: string; base: string }[] }>(selFile) : null;

  for (const p of poolsA04D()) {
    if (only && only !== p.key) continue;

    const job = jobNameOfA04D('S1', p.key, 'D24');
    const out = path.join(diagDir, 'traces', `${job}.json`);

    if (fs.existsSync(out)) {
      console.log(`skip ${job}: traced`);
      continue;
    }
    if (!fs.existsSync(recordFileA04D('S1', job))) {
      console.log(`skip ${job}: S1 not sealed`);
      continue;
    }

    const sealed = readSealedA04D<{ rows: SealedRow[] }>(recordFileA04D('S1', job));
    const rows = rowsOfPoolA04D(p.key);
    const want = new Map<string, string[]>();

    for (const r of rows.filter((x) => x.role === 'primary')) want.set(r.row, [...TRACE_ARMS]);
    for (const x of sel?.picks.filter((y) => y.pool === p.key) ?? []) {
      const l = want.get(x.row) ?? [];

      for (const a of [x.base, x.arm]) if (!l.includes(a)) l.push(a);
      want.set(x.row, l);
    }

    const planned = [...want.values()].reduce((a, l) => a + l.length, 0);

    chargeRuns(planned, job, 'traces');

    const { door } = await openA04DPoolDoor(p.symbols, 'D24', `A04D diagnostic traces ${job} (non-official, CPU reference)`);
    const rowsOut = [];
    let mismatches = 0;

    for (const r of rows.filter((x) => want.has(x.row))) {
      const sr = sealed.rows.find((x) => x.row === r.row);

      if (!sr || sr.id !== r.id) throw new Error(`${job}: no sealed row ${r.row}`);

      const arms = armsOfRowD(r);
      const armsOut = [];
      const lotsByArm = new Map<string, ReturnType<typeof replay>['risk']['rows']>();

      for (const label of want.get(r.row)!) {
        const a = arms.find((y) => y.arm === label)!;
        const s = sr.arms.find((y) => y.arm === label);

        if (!s || s.id !== a.id) throw new Error(`${job} ${r.row}: no sealed arm ${label}`);
        if (s.figures.error) {
          armsOut.push({ arm: label, error: s.figures.error });
          continue;
        }

        const { x, risk, hash } = replay(door, a.candidate, baseOptions);
        const reconciled = hash === s.figures.detailHash;

        if (!reconciled) mismatches++;
        lotsByArm.set(label, risk.rows);

        const fund = x.result.funding;
        const granted: Record<string, number> = {};
        const refused: Record<string, Record<string, number>> = {};

        for (const f of fund) {
          if (f.outcome === 'granted') granted[f.book] = (granted[f.book] ?? 0) + 1;
          else {
            const m = (refused[f.book] ??= {});
            const k = f.reason === 'slot occupied' ? `slot occupied by ${f.occupantBook ?? 'order'}` : f.reason;

            m[k] = (m[k] ?? 0) + 1;
          }
        }

        const tradeOf = new Map(x.books.flatMap((b) => b.trades.map((t) => [`${b.book}|${t.id}`, t] as const)));
        const cdRefusals = fund
          .filter((f) => f.outcome === 'refused' && f.reason === COOLDOWN_REASON)
          .map((f) => {
            const t = tradeOf.get(`${f.book}|${f.trade}`);

            return {
              book: f.book,
              decision: door.dates[f.s] ?? null,
              slot: f.occupantBook ? `occupied by ${f.occupantBook}` : 'free (binding: capital idle at the decision)',
              refusedTrade: t
                ? { entry: door.dates[t.eS] ?? null, exit: t.open ? null : (door.dates[t.fills.at(-1)!.s] ?? null), reason: t.open ? 'open' : t.fills.at(-1)!.reason, vNet: r2(t.vNet) }
                : null
            };
          });
        const capWindows = x.result.lots
          .filter((l) => !l.open && l.fills.at(-1)!.reason === CAP_REASON && a.cd && l.book in a.cd.books)
          .map((l) => {
            const s0 = l.fills.at(-1)!.s;
            const n = (a.cd!.books[l.book] as { sessions: number }).sessions;
            const inWin = fund.filter((f) => f.book === l.book && f.s >= s0 && f.s < s0 + n && f.outcome === 'refused' && f.reason === COOLDOWN_REASON);

            return { book: l.book, exit: door.dates[s0] ?? null, sessions: n, lotNet: r2(l.net), refusedInWindow: inWin.length };
          });

        armsOut.push({
          arm: label,
          id: a.id,
          reconciled,
          cpuHash: hash,
          grantedByBook: granted,
          refusedByBookAndReason: refused,
          cooldownRefusals: cdRefusals,
          cooldownRefusalsBinding: cdRefusals.filter((c) => c.slot.startsWith('free')).length,
          capExitWindows: capWindows,
          exported: EXPORT_PAIR.includes(label)
        });
      }

      if (EXPORT_PAIR.every((l) => lotsByArm.has(l))) {
        fs.mkdirSync(exportDir, { recursive: true });

        const lines = ['arm,book,entry,exit,reason,days,net,mae,maeAt,entryRaw'];

        for (const l of EXPORT_PAIR)
          for (const y of lotsByArm.get(l)!) lines.push([l, y.book, y.entry, y.exit ?? '', y.reason, y.days, y.net, y.mae, y.maeAt ?? '', y.entryRaw].join(','));
        fs.writeFileSync(path.join(exportDir, `${r.row.replace(/[|+:]/g, '_')}__${EXPORT_PAIR.join('_vs_').replace(/[:+]/g, '_')}.csv`), `${lines.join('\n')}\n`);
      }
      rowsOut.push({ row: r.row, id: r.id, arms: armsOut });
      if (global.gc) global.gc();
    }
    releaseSymDoorsA04D();
    sealA04D(
      out,
      {
        kind: 'MSD1-A04D non-official CPU diagnostic: traces (purpose diagnostic; report-only; reconciled to the official records)',
        t: new Date().toISOString(),
        job,
        key: p.key,
        runs: planned,
        mismatches,
        rows: rowsOut
      },
      `A04D diagnostic traces ${job}`
    );
    console.log(`${job}: ${planned} replays, ${mismatches} hash mismatches`);
    if (mismatches) {
      console.error(`STOP: ${mismatches} replay(s) of ${job} do not reconcile with the official detail hash`);
      process.exit(2);
    }
  }
};

// ----- chains (§7(a)) -----
interface ChainEntry {
  arm: string;
  supported: boolean;
  net: number;
  drawdown: number;
  trainingGates: ({ pass: boolean } | null)[];
  parts: { fold: string; id: string | null; charge: number }[];
}
interface PoolChains {
  pool: string;
  foldPrimaries: { legacy: ChainEntry[]; flat: ChainEntry[] };
  plainD1: { legacy: ChainEntry[] };
}
interface FoldSlice {
  bank: string;
  cut: string;
  convention: string;
  arm: string;
  id: string;
  figures: { detailHash?: string };
}

const outerDoorOf = (cut: string) => folds.find((f) => f.cut === cut)!.door as 'D21' | 'D23' | 'D24';
const foldStageOf = (cut: string) => `F${outerDoorOf(cut).slice(1)}`;

const sliceReplay = (door: PoolDoor, cand: PoolCandidate, cut: string, flat: boolean) => {
  const fold = folds.find((f) => f.cut === cut)!;
  const o: PoolEvalOptions = { ...baseOptions, ...(flat ? { fundFrom: fold.slice[0] } : {}), boundaries: [fold.boundary] };
  const { x, rec, risk, hash } = replay(door, cand, o);
  const { L, pts } = ledgerPath(door, x, o);
  const ds = door.sym[door.symbols[0]!]!.ds;
  const b = door.dates.indexOf(fold.boundary);

  if (b < 0) throw new Error(`${door.name}: the boundary ${fold.boundary} is not a session`);

  const bT = ds.sCloseTime[b]!;
  const after = (d: string | null) => d !== null && d > fold.boundary;

  if (L.lots.length !== risk.rows.length) throw new Error(`${door.name}: ${L.lots.length} ledger lots ≠ ${risk.rows.length} lot rows`);

  const alive = risk.rows.map((l, i) => ({ l, lot: L.lots[i]! })).filter(({ l }) => after(l.entry) || l.exit === null || after(l.exit));
  const pl = r2(max0(alive.map(({ lot }) => tradeRisk(lot, L.endT).principalLossLiq)));
  const bd = r2(bankedDrawdown(pts, 'liquidation', bT).max);
  // the slice's path after the cutoff close, relative to the close (for the continuous banked DD)
  const start = [...pts].reverse().find((p) => p.t <= bT) ?? pts[0]!;
  const path_ = pts.filter((p) => p.t > bT).map((p) => ({ liq: p.liq - start.liq, r: p.r - start.r }));
  const end = path_.at(-1) ?? { liq: 0, r: 0 };

  return { hash, net: rec.periods?.[0]?.after ?? null, principalLossLiq: pl, bankedDdLiqReset: bd, path: path_, end, iso: iso(bT) };
};

const continuousBankedDd = (slices: { path: { liq: number; r: number }[]; end: { liq: number } }[], charges: number[]) => {
  let off = 0;
  let h = 0;
  let dd = 0;

  slices.forEach((s, k) => {
    off -= charges[k] ?? 0;
    for (const p of s.path) {
      h = Math.max(h, off + p.r);
      dd = Math.max(dd, h - (off + p.liq));
    }
    off += s.end.liq; // the switch at the next cutoff closes (or adopts) at the liquidation mark
    h = Math.max(h, off);
  });
  return r2(dd);
};

const chains = async () => {
  const chronoFile = path.join(a04dResults, 'chronology', 'chronology.json');
  const out = path.join(diagDir, 'chains', 'chains.json');

  if (fs.existsSync(out)) throw new Error('the chain diagnostic is sealed');

  const chrono = readSealedA04D<{ pools: PoolChains[] }>(chronoFile);
  const todo: { pool: string; bank: 'fold primaries' | 'plain-D1'; conv: 'legacy' | 'flat'; c: ChainEntry }[] = [];

  for (const p of chrono.pools) {
    const add = (bank: 'fold primaries' | 'plain-D1', conv: 'legacy' | 'flat', xs: ChainEntry[]) => {
      for (const c of xs)
        if (c.supported && c.trainingGates.every((g) => g && g.pass)) todo.push({ pool: p.pool, bank, conv, c });
    };

    add('fold primaries', 'legacy', p.foldPrimaries.legacy);
    add('fold primaries', 'flat', p.foldPrimaries.flat);
    add('plain-D1', 'legacy', p.plainD1.legacy);
  }

  const capacity = Math.floor(CHAIN_REPLAY_LIMIT / folds.length);
  const run = todo.slice(0, capacity);
  const results = [];
  let mismatches = 0;

  chargeRuns(run.length * folds.length, `chains (${run.length} of ${todo.length} eligible chains)`, 'chains');
  for (const t of run) {
    const pool = poolA04D(t.pool);
    const ids = pool.topology.books.map((b) => b.id);
    const slices = [];

    for (const f of folds) {
      const cfg = foldConfigsOf(t.pool, f.cut as CutoffKey).find((x) => x.bank === t.bank)!;
      const base = poolCandidateOf(pool.topology, cfg.members);
      const arms = t.bank === 'fold primaries' && t.conv === 'legacy' ? chronoArms(base, ids) : commonChronoArms(base, ids);
      const a = arms.find((y) => y.arm === t.c.arm)!;
      const stage = foldStageOf(f.cut);
      const rec = readSealedA04D<{ slices: FoldSlice[] }>(recordFileA04D(stage, jobNameOfA04D(stage, t.pool, outerDoorOf(f.cut))));
      const s = rec.slices.find((y) => y.bank === t.bank && y.cut === f.cut && y.convention === t.conv && y.arm === t.c.arm)!;
      const { door } = await openA04DPoolDoor(pool.symbols, outerDoorOf(f.cut), `A04D diagnostic chain ${t.pool} ${f.cut} (non-official, CPU reference)`);
      const r = sliceReplay(door, a.candidate, f.cut, t.conv === 'flat');
      const reconciled = s.id === a.id && r.hash === s.figures.detailHash;

      if (!reconciled) mismatches++;
      slices.push({ cut: f.cut, reconciled, principalLossLiq: r.principalLossLiq, bankedDdLiqReset: r.bankedDdLiqReset, path: r.path, end: r.end });
      if (global.gc) global.gc();
    }
    releaseSymDoorsA04D();

    const charges = t.c.parts.map((x) => x.charge);
    const stronger = slices.every((s) => s.principalLossLiq <= principalLossLimit && s.bankedDdLiqReset <= bankedDdLimit);

    results.push({
      pool: t.pool,
      bank: t.bank,
      convention: t.conv,
      arm: t.c.arm,
      chain: { net: t.c.net, drawdown: t.c.drawdown },
      slices: slices.map((s) => ({ cut: s.cut, reconciled: s.reconciled, principalLossLiq: s.principalLossLiq, bankedDdLiqReset: s.bankedDdLiqReset })),
      continuousBankedDdLiq: continuousBankedDd(slices, charges),
      stronger: stronger ? 'passes (every component established)' : 'fails (a slice principal loss or reset banked DD > $25,000)'
    });
  }
  sealA04D(
    out,
    {
      kind: 'MSD1-A04D non-official CPU diagnostic: stronger-criterion slice risks (purpose diagnostic; report-only; reconciled)',
      t: new Date().toISOString(),
      eligible: todo.length,
      replayedChains: run.length,
      notEstablishedByBudget: todo.slice(capacity).map((t) => ({ pool: t.pool, bank: t.bank, convention: t.conv, arm: t.c.arm })),
      runs: run.length * folds.length,
      mismatches,
      chains: results
    },
    'A04D diagnostic chains'
  );
  console.log(`chains: ${todo.length} eligible, ${run.length} replayed (${run.length * folds.length} runs), ${mismatches} mismatches`);
  if (mismatches) {
    console.error(`STOP: ${mismatches} slice replay(s) do not reconcile with the official detail hash`);
    process.exit(2);
  }
};

if (part === 'traces') await traces();
else if (part === 'chains') await chains();
else throw new Error('usage: --part traces | chains');
