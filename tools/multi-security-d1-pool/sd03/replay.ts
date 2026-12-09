// MSD1-SD03 canonical CPU replays and chains (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md §11). Never a selection,
// qualification or ranking input: every fold choice is already sealed and committed by the official stages.
//
//   … replay --cutoff C19|C21|C23 --symbol S
//       every row of the sealed GPU slice record (results/slices/<C>/<S>.json) replayed on the authoritative TypeScript
//       engine through A04C's `outer` (src/multi-security-d1-pool-a04c/replay.ts: the continuous run from 2016-01-04 on the
//       next door with the cutoff close as the period boundary; the slice-window banked DD and principal loss from the
//       canonical src/vg-l0-risk-metrics functions), legacy and flat start; the canonical detail hashes must equal the GPU
//       slice record's (an identity failure is recorded and blocks the chain). Sealed results/replay/<C>/<S>.json.
//   … chains
//       after the C23 slices: per symbol, the chained fold leaders (legacy chain and flat start) and the chained plain-D1
//       bank members (legacy), with A04C chainOfRows (chained net / marked DD / switch charges / three-cap support / $35k
//       flag) and A04D's continuous banked DD across the boundaries. Sealed results/chronology/chains.json.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types tools/multi-security-d1-pool/sd03/replay.ts <command>
import fs from 'node:fs';
import path from 'node:path';
import type { PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import { openPinnedPoolDoor } from '../../../src/d1-pools/door.ts';
import type { PoolCandidate } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { ledgerDoorOf, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { portfolioPath } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { outer } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { chainOfRows } from '../../../src/multi-security-d1-pool-a04c/chains.ts';
import type { FoldSpec } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { type CutoffKey, SYMBOLS, type Sym, armOptions, cutoffs, isSym, repoRoot, resultsDir, foldKeys } from '../../../src/multi-security-d1-pool-sd03/context.ts';
import { doorSpecOf } from '../../../src/multi-security-d1-pool-sd03/doors.ts';
import { candidateOf, poolOptionsOf } from '../../../src/multi-security-d1-pool-sd03/adapter.ts';
import { isSealed, readSealed, rel, seal, sha256File } from '../../../src/multi-security-d1-pool-sd03/records.ts';
import { replayFile, selectionFile, sliceFile, subjectsOf, symSliceFile } from '../../../src/multi-security-d1-pool-sd03/stages.ts';
import type { bankOf } from '../../../src/multi-security-d1-pool-sd03/select.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const r2 = (x: number) => Math.round(x * 100) / 100;
const chainsFile = path.join(resultsDir, 'chronology', 'chains.json');

const foldOf = (cut: CutoffKey): FoldSpec => {
  const c = cutoffs[cut];

  if (!c.slice || !c.sliceDoor) throw new Error(`${cut} has no slice`);
  return { cut, train: c.door, outer: c.sliceDoor, boundary: c.end, slice: c.slice } as unknown as FoldSpec;
};

interface SliceRowRec {
  label: string;
  id: string;
  roles: string[];
  sliceNet: number;
  sliceDd: number;
  detailHash: string;
  flatStart: { sliceNet: number; sliceDd: number; detailHash: string };
}

type Outer = ReturnType<typeof outer>;

// the slice's portfolio path after the cutoff close, relative to the close (A04D diagnostic.ts sliceReplay, unchanged)
const slicePathOf = (door: PoolDoor, cand: PoolCandidate, fold: FoldSpec, o: PoolEvalOptions) => {
  const opts: PoolEvalOptions = { ...o, boundaries: [fold.boundary] };
  const x = runPoolCandidate(door, cand, opts, true, false);
  const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: opts as never, books: x.books as never, result: x.result as never, rec: null as never });
  const pts = portfolioPath(L);
  const ds = door.sym[door.symbols[0]!]!.ds;
  const b = door.dates.indexOf(fold.boundary);
  const bT = ds.sCloseTime[b]!;
  const start = [...pts].reverse().find((p) => p.t <= bT) ?? pts[0]!;
  const path_ = pts.filter((p) => p.t > bT).map((p) => ({ liq: p.liq - start.liq, r: p.r - start.r }));

  return { path: path_, end: path_.at(-1) ?? { liq: 0, r: 0 } };
};

const replayOne = async (cut: CutoffKey, sym: Sym) => {
  const out = replayFile(cut, sym);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists`);

  const fold = foldOf(cut);
  const rec = readSealed<{ rows: SliceRowRec[] }>(symSliceFile(cut, sym));
  const subjects = subjectsOf(cut, sym);
  const { door } = { door: await openPinnedPoolDoor(doorSpecOf(sym, cutoffs[cut].sliceDoor!), repoRoot) };
  const base = poolOptionsOf({ ...armOptions.D });
  const rows = rec.rows.map((r) => {
    const s = subjects.find((x) => x.id === r.id);

    if (!s) throw new Error(`${r.label}: not a subject of the ${cut} bank`);

    const cand = candidateOf(sym, s.cfg);
    const legacy = outer(door, cand, fold, r.label, base, true);
    const flat = outer(door, cand, fold, r.label, { ...base, fundFrom: fold.slice[0] } as PoolEvalOptions, true);
    const ok = {
      legacyHash: legacy.detailHash === r.detailHash,
      flatHash: flat.detailHash === r.flatStart.detailHash,
      legacyNet: r2(legacy.slice.net) === r2(r.sliceNet),
      legacyDd: r2(legacy.slice.markedDd) === r2(r.sliceDd),
      flatNet: r2(flat.slice.net) === r2(r.flatStart.sliceNet)
    };
    const fig = (o: Outer) => ({
      net: o.slice.net,
      markedDd: o.slice.markedDd,
      bankedDdLiq: o.slice.bankedDdLiq,
      bankedDdMarked: o.slice.bankedDdMarked,
      principalLossLiq: o.slice.principalLossLiq,
      principalLossMarked: o.slice.principalLossMarked,
      threeCaps: o.slice.threeCaps,
      secondary35: o.slice.secondary35,
      lots: o.slice.lots,
      newLots: o.slice.newLots,
      carried: o.slice.carried,
      capExits: o.slice.capExits,
      occupancy: o.slice.occupancy,
      netPerOccupiedSession: o.slice.netPerOccupiedSession,
      holds: o.slice.holds,
      largestLotShare: o.slice.largestLotShare,
      mae: o.slice.mae,
      worstRealized: o.slice.worstRealized,
      interest: o.slice.interest,
      costs: o.slice.costs,
      yearsMarked: o.slice.yearsMarked,
      yearsRealized: o.slice.yearsRealized,
      troughLot: o.slice.troughLot,
      preBoundary: o.preBoundary,
      wholeRun: o.wholeRun,
      detailHash: o.detailHash
    });

    return { label: r.label, id: r.id, roles: r.roles, reconciled: Object.values(ok).every(Boolean), checks: ok, legacy: fig(legacy), flat: fig(flat), sliceLots: legacy.sliceLots };
  });
  const record = {
    stage: 'slice CPU replay (diagnostic)',
    cutoff: cut,
    symbol: sym,
    purpose: 'diagnostic: canonical TypeScript engine replay of the sealed GPU slice rows (never selection evidence)',
    slice: { file: rel(symSliceFile(cut, sym)), sha256: sha256File(symSliceFile(cut, sym)) },
    rows,
    reconciled: rows.filter((r) => r.reconciled).length,
    mismatches: rows.filter((r) => !r.reconciled).map((r) => ({ label: r.label, checks: r.checks })),
    finished: new Date().toISOString()
  };

  seal(out, record, `replay ${cut} ${sym}`);
  console.log(`replay ${cut} ${sym}: ${record.reconciled}/${rows.length} reconciled`);
  if (record.mismatches.length) process.exitCode = 1;
};

// the continuous banked DD across boundaries (A04D diagnostic.ts continuousBankedDd, unchanged rule)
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
    off += s.end.liq;
    h = Math.max(h, off);
  });
  return r2(dd);
};

const chains = async () => {
  if (fs.existsSync(chainsFile)) throw new Error(`${rel(chainsFile)} exists`);
  for (const c of foldKeys) if (!isSealed(sliceFile(c))) throw new Error(`chains: the ${c} slices are not sealed`);

  const out: unknown[] = [];

  for (const sym of SYMBOLS) {
    const kinds = [
      { bank: 'fold leader', conv: 'legacy' as const, pick: (b: ReturnType<typeof bankOf>) => b.leader },
      { bank: 'fold leader', conv: 'flat' as const, pick: (b: ReturnType<typeof bankOf>) => b.leader },
      { bank: 'plain-D1', conv: 'legacy' as const, pick: (b: ReturnType<typeof bankOf>) => b.picks.find((p) => p.role === 'plain-d1')?.label ?? null }
    ];

    for (const k of kinds) {
      const slices: { cut: string; o: Outer; path: { liq: number; r: number }[]; end: { liq: number; r: number } }[] = [];
      const rows: (Outer | null)[] = [];
      const picks: (string | null)[] = [];

      for (const cut of foldKeys) {
        const sel = readSealed<{ banks: Record<string, ReturnType<typeof bankOf>> }>(selectionFile(cut));
        const label = k.pick(sel.banks[sym]!);

        picks.push(label);
        if (!label) {
          rows.push(null);
          continue;
        }

        const fold = foldOf(cut);
        const s = subjectsOf(cut, sym).find((x) => x.label === label);
        const sealedRow = readSealed<{ rows: SliceRowRec[] }>(symSliceFile(cut, sym)).rows.find((r) => r.label === label);

        if (!s || !sealedRow) throw new Error(`${sym} ${cut}: ${label} has no slice row`);

        const door = await openPinnedPoolDoor(doorSpecOf(sym, cutoffs[cut].sliceDoor!), repoRoot);
        const o = poolOptionsOf({ ...armOptions.D });
        const opts = (k.conv === 'flat' ? { ...o, fundFrom: fold.slice[0] } : o) as PoolEvalOptions;
        const res = outer(door, candidateOf(sym, s.cfg), fold, label, opts, true);
        const want = k.conv === 'flat' ? sealedRow.flatStart.detailHash : sealedRow.detailHash;

        if (res.detailHash !== want) throw new Error(`${sym} ${cut} ${label}: the CPU replay differs from the GPU slice record`);

        const sp = slicePathOf(door, candidateOf(sym, s.cfg), fold, opts);

        rows.push(res);
        slices.push({ cut, o: res, path: sp.path, end: sp.end });
        if (global.gc) global.gc();
      }

      const c = chainOfRows(rows as never);

      out.push({
        symbol: sym,
        bank: k.bank,
        convention: k.conv,
        picks,
        ...c,
        sliceThreeCaps: rows.map((r) => (r ? r.slice.threeCaps : null)),
        continuousBankedDdLiq: slices.length === foldKeys.length ? continuousBankedDd(slices, c.parts.map((p) => p.charge)) : null
      });
      console.log(`${sym} ${k.bank} ${k.conv}: net ${c.net}, DD ${c.drawdown}, ${c.verdict}${c.threeCap ? ' (three-cap)' : ''}`);
    }
  }
  seal(
    chainsFile,
    {
      stage: 'chronology (diagnostic CPU replay of sealed fold choices)',
      rule: 'A04C chainOfRows: chained net > 0 and chained marked DD ≤ $40,000 = legacy support; strict three-cap support adds every slice’s principal loss (liq.) ≤ $25,000 and banked DD (liq., reset at the boundary) ≤ $25,000; an abstained fold = chronologically incomplete (no support); $35k flag separate; continuous banked DD across the boundaries (A04D rule) reported, never a gate',
      label: 'conditional, discovery-informed chronological tests inside the development window — never a holdout or validation',
      slices: foldKeys.map((c) => ({ file: rel(sliceFile(c)), sha256: sha256File(sliceFile(c)) })),
      chains: out,
      finished: new Date().toISOString()
    },
    'chains'
  );
};

const cmd = args[0];

if (cmd === 'replay') {
  const cut = opt('cutoff') as CutoffKey;
  const sym = opt('symbol');

  if (!foldKeys.includes(cut) || !sym || !isSym(sym)) throw new Error('--cutoff C19|C21|C23 --symbol S');
  await replayOne(cut, sym);
} else if (cmd === 'replay-all') {
  const cut = opt('cutoff') as CutoffKey;

  for (const s of SYMBOLS) if (!fs.existsSync(replayFile(cut, s))) await replayOne(cut, s);
} else if (cmd === 'chains') await chains();
else throw new Error('usage: replay.ts replay --cutoff C --symbol S | replay-all --cutoff C | chains');

