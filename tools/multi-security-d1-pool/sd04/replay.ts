// MSD1-SD04 canonical CPU replays and fixed-subset chains (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md 1.0.0 §9.2,
// §9.4; PROTOCOL-1.1.0.md §8). Never a selection, qualification or ranking input: every fold choice is sealed and committed
// by the official stages before anything here runs. Outside the study's code digest (tools/).
//
//   fixture
//       the pilot-schema identity fixture: pilot-D24's four sealed slice items (the 2-book and 5-book configurations 0 of
//       EWA+SLV+XLV+KBE+ITB, C24 banks, C23 boundary, legacy and flat) replayed on D24 — the CPU canonical detail hash must
//       equal the GPU's — plus the §4.1 semantic checks; written to evidence/am3/replay-fixture.json (not sealed).
//   replay --fold C19|C21|C23 [--shard i/n]
//       every slice row in the NEXT cutoff's sealed round-A records (results/<next>/A/<door>.json.gz) replayed on the
//       authoritative TypeScript engine through A04C `outer` on the same superset door (the continuous run from
//       2016-01-04 with the fold's close as the period boundary), legacy and flat start; identity, envelope
//       reconciliation and §4.1 semantics per run (replay_core.ts); the legacy slice path kept for the continuous banked
//       DD. Sealed results/replay/<fold>/<door>.json.gz per round-A door; CPU ledger results/replay/cpu-ledger.jsonl.
//   replay-all --fold F --workers n
//       the pending doors of a fold in n child processes (shards), then the sealed fold summary results/replay/<fold>.json.
//   chains
//       after the C23 slice replays: per subset (all 1,023), the fixed-subset chain C19 → C21 → C23 of its selected
//       configurations (legacy and flat start) with replay_core chainOfSubset. Sealed results/chronology/chains.json.gz.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/replay.ts <command>
import { fork } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { PoolCandidate, PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { ledgerDoorOf, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { portfolioPath } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { outer } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import type { FoldSpec } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { CPU_REPLAY_CAP, type CutoffKey, cutoffKeys, cutoffs, resultsDir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { openSd04Door } from '../../../src/multi-security-d1-pool-sd04/doors.ts';
import { poolCandidate } from '../../../src/multi-security-d1-pool-sd04/candidate.ts';
import { subsetByName, subsets } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { doorAssignment } from '../../../src/multi-security-d1-pool-sd04/plan.ts';
import { type ARecord, configOf, selectionFile } from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import { isSealed, readSealed, rel, seal, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import {
  type ChainCell,
  type CpuRun,
  type GpuRun,
  type PathPoint,
  chainOfSubset,
  r2,
  reconcile,
  semanticsOf,
  slicePathFrom,
  sliceOccupancyOf
} from './replay_core.ts';
import { projectedSubjects } from './recon_core.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const FOLDS = ['C19', 'C21', 'C23'] as const;
type Fold = (typeof FOLDS)[number];
const replayDir = path.join(resultsDir, 'replay');
const cpuLedger = path.join(replayDir, 'cpu-ledger.jsonl');
const chainsFile = path.join(resultsDir, 'chronology', 'chains.json.gz');
const nextOf = (f: Fold): CutoffKey => cutoffKeys[cutoffKeys.indexOf(f) + 1]!;
const replayFile = (f: Fold, aFile: string) => path.join(replayDir, f, aFile);
const foldSummaryFile = (f: Fold) => path.join(replayDir, `${f}.json`);

export const foldSpecOf = (f: Fold): FoldSpec => {
  const c = cutoffs[f];

  return { cut: f, train: c.door, outer: c.sliceDoor!, boundary: c.end, slice: c.slice! } as unknown as FoldSpec;
};

// the slice path relative to the boundary point (A04D diagnostic.ts sliceReplay / SD03 replay.ts slicePathOf, unchanged)
const slicePathOf = (door: PoolDoor, cand: PoolCandidate, fold: FoldSpec, o: PoolEvalOptions) => {
  const opts: PoolEvalOptions = { ...o, boundaries: [fold.boundary] };
  const x = runPoolCandidate(door, cand, opts, true, false);
  const L = toLedger({
    door: ledgerDoorOf(door),
    subject: null as never,
    options: opts as never,
    books: x.books as never,
    result: x.result as never,
    rec: null as never
  });
  const ds = door.sym[door.symbols[0]!]!.ds;

  return slicePathFrom(portfolioPath(L), ds.sCloseTime[door.dates.indexOf(fold.boundary)]!);
};

type Outer = ReturnType<typeof outer>;
// the slice figures kept (A04C `outer`); its occupancy is the defective E1 expression, replaced by msd1-occupancy@1.0.0
const figuresOf = (o: Outer, door: PoolDoor, fold: FoldSpec) => {
  const lots = o.row.lots as { book: string; entry: string; exit: string | null; reason: string | null; net: number }[];
  const oc = sliceOccupancyOf(door.dates, fold.boundary, lots, o.slice.net);

  return {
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
    occupancy: oc.occupancy,
    exits: oc.exits,
    holds: o.slice.holds,
    largestLotShare: o.slice.largestLotShare,
    mae: o.slice.mae,
    worstRealized: o.slice.worstRealized,
    interest: o.slice.interest,
    costs: o.slice.costs,
    byBook: o.slice.byBook,
    troughLot: o.slice.troughLot,
    yearsMarked: o.slice.yearsMarked,
    preBoundary: o.preBoundary,
    wholeRun: { net: o.wholeRun.net, dd: o.wholeRun.dd, lots: o.wholeRun.lots, envelope: o.wholeRun.envelope }
  };
};
const cpuOf = (o: Outer): CpuRun => ({
  id: o.row.id,
  detailHash: o.detailHash,
  slice: o.slice,
  row: o.row,
  wholeRun: o.wholeRun as CpuRun['wholeRun'],
  preBoundary: o.preBoundary
});

// one configuration's slice subject: both runs, identity + reconciliation + semantics; three engine runs
export const replaySubject = (door: PoolDoor, cand: PoolCandidate, fold: FoldSpec, label: string, gpu: { legacy: GpuRun; flat: GpuRun }) => {
  const legacy = outer(door, cand, fold, label, {}, true);
  const flat = outer(door, cand, fold, label, { fundFrom: fold.slice[0] }, true);
  const lp = slicePathOf(door, cand, fold, {});
  const L = cpuOf(legacy);
  const F = cpuOf(flat);
  const run = (o: Outer, c: CpuRun, g: GpuRun, p: { path: PathPoint[]; end: PathPoint; gap: number } | null) => ({
    reconcile: reconcile(g, c),
    semantics: semanticsOf(c, p),
    figures: figuresOf(o, door, fold),
    row: o.row,
    ...(p ? { path: p.path, end: p.end } : {})
  });
  const out = { legacy: run(legacy, L, gpu.legacy, lp), flat: run(flat, F, gpu.flat, null) };

  return { ...out, ok: out.legacy.reconcile.ok && out.flat.reconcile.ok, semanticsOk: out.legacy.semantics.ok && out.flat.semantics.ok, engineRuns: 3 };
};

// ----- fixture (pilot-schema; real sealed GPU records) -----

const fixture = async () => {
  const pilot = readSealed<{ slice: { rows: { id: string; sliceNet: number; detailHash: string }[] } }>(
    path.join(resultsDir, 'pilot', 'pilot-D24.json')
  );
  const c: CutoffKey = 'C24';
  const fold = foldSpecOf('C23');
  const two = subsetByName('EWA+SLV');
  const five = subsetByName('EWA+SLV+XLV+KBE+ITB');
  const { configAt, configKey } = await import('../../../src/multi-security-d1-pool-sd04/enumerate.ts');
  const { banksOf } = await import('../../../src/multi-security-d1-pool-sd04/banks.ts');
  const banks = banksOf(c);
  const keys = [configKey(two, configAt(two, banks, 0)), configKey(five, configAt(five, banks, 0))];
  const { door } = await openSd04Door('D24', five.symbols, 'slice CPU replay fixture (diagnostic; pilot-D24 slice items)');
  const rows = keys.map((k, i) => {
    const cand = poolCandidate(configOf(c, k).members);
    const legacy = outer(door, cand, fold, k, {}, true);
    const flat = outer(door, cand, fold, k, { fundFrom: fold.slice[0] }, true);
    const lp = slicePathOf(door, cand, fold, {});
    const g = [pilot.slice.rows[2 * i]!, pilot.slice.rows[2 * i + 1]!];

    return {
      key: k,
      legacy: {
        idEqual: legacy.row.id === g[0]!.id,
        hashEqual: legacy.detailHash === g[0]!.detailHash,
        sliceNetEqual: r2(legacy.slice.net) === r2(g[0]!.sliceNet),
        semantics: semanticsOf(cpuOf(legacy), lp),
        figures: figuresOf(legacy, door, fold)
      },
      flat: {
        idEqual: flat.row.id === g[1]!.id,
        hashEqual: flat.detailHash === g[1]!.detailHash,
        sliceNetEqual: r2(flat.slice.net) === r2(g[1]!.sliceNet),
        semantics: semanticsOf(cpuOf(flat), null),
        figures: figuresOf(flat, door, fold)
      }
    };
  });
  const ok = rows.every(
    (r) =>
      r.legacy.idEqual &&
      r.legacy.hashEqual &&
      r.legacy.sliceNetEqual &&
      r.legacy.semantics.ok &&
      r.flat.idEqual &&
      r.flat.hashEqual &&
      r.flat.sliceNetEqual &&
      r.flat.semantics.ok
  );
  const out = path.join(resultsDir, '..', 'evidence', 'am3', 'replay-fixture.json');

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(
    out,
    `${JSON.stringify(
      {
        purpose: 'diagnostic: the CPU replay tool on the pilot-D24 slice items (pilot-schema fixture; never selection evidence)',
        pilot: { file: rel(path.join(resultsDir, 'pilot', 'pilot-D24.json')), sha256: sha256File(path.join(resultsDir, 'pilot', 'pilot-D24.json')) },
        fold,
        ok,
        rows,
        engineRuns: rows.length * 3,
        finished: new Date().toISOString()
      },
      null,
      1
    )}\n`
  );
  console.log(`fixture: ${ok ? 'OK' : 'FAILED'} (${rows.length} configurations × legacy/flat; ${rel(out)})`);
  if (!ok) process.exitCode = 1;
};

// ----- replay of one fold's slice rows -----

const aFilesOf = (f: Fold) => {
  const dir = path.join(resultsDir, nextOf(f), 'A');

  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz')).sort() : [];
};
// the projected CPU subjects of SD04 (1.0.0 §9.4 with PROTOCOL-1.2.0.md §6): per fold the selected subsets (1,023 until
// sealed) + the exported C24 leaders/representatives (≤ 200) + the AM4 reconciliation checkpoints (≤ 230)
const subjectsProjected = () =>
  projectedSubjects(
    FOLDS.map((f) =>
      isSealed(selectionFile(f))
        ? readSealed<{ subsets: { selected: unknown }[] }>(selectionFile(f)).subsets.filter((s) => s.selected).length
        : subsets().length
    )
  );

const replayFold = async (f: Fold, shard: [number, number]) => {
  const next = nextOf(f);
  const fold = foldSpecOf(f);
  const files = aFilesOf(f).filter((_x, i) => i % shard[1] === shard[0]);
  let mism = 0;

  if (subjectsProjected() > CPU_REPLAY_CAP) throw new Error(`the projected replay subjects exceed the cap ${CPU_REPLAY_CAP}: STOP`);
  for (const file of files) {
    const out = replayFile(f, file);

    if (fs.existsSync(out)) continue;

    const t0 = Date.now();
    const a = readSealed<ARecord & { trainingDoor: string }>(path.join(resultsDir, next, 'A', file));
    const rows = a.slices.filter((s) => s.fold === f);

    if (rows.length !== a.slices.length) throw new Error(`${file}: a slice row of another fold`);

    const sup = subsetByName(a.superset);
    const { door, pin } = await openSd04Door(cutoffs[next].door, sup.symbols, `slice CPU replay ${f} (diagnostic)`);
    const subjects = rows.map((s) => {
      const x = configOf(f, s.key);

      if (x.subset.name !== s.subset) throw new Error(`${s.key}: subset ${x.subset.name} ≠ ${s.subset}`);

      const r = replaySubject(door, poolCandidate(x.members), fold, s.key, { legacy: s.legacy, flat: s.flat });

      if (global.gc) global.gc();
      return { subset: s.subset, key: s.key, id: s.id, idEqual: r.legacy.row.id === s.id, ...r };
    });
    const bad = subjects.filter((s) => !s.ok || !s.semanticsOk || !s.idEqual);

    mism += bad.length;
    seal(
      out,
      {
        stage: 'slice CPU replay (diagnostic)',
        purpose: 'diagnostic: canonical TypeScript engine replay of sealed GPU slice rows (never selection evidence)',
        fold: f,
        door: cutoffs[next].door,
        superset: a.superset,
        doorPin: pin,
        roundA: { file: rel(path.join(resultsDir, next, 'A', file)), sha256: sha256File(path.join(resultsDir, next, 'A', file)) },
        subjects,
        reconciled: subjects.length - bad.length,
        blocked: bad.map((s) => ({ subset: s.subset, key: s.key, idEqual: s.idEqual, legacy: s.legacy.reconcile.checks, flat: s.flat.reconcile.checks, semantics: [s.legacy.semantics.checks, s.flat.semantics.checks] })),
        engineRuns: subjects.length * 3,
        finished: new Date().toISOString()
      },
      `replay ${f} ${file}`
    );
    fs.mkdirSync(replayDir, { recursive: true });
    fs.appendFileSync(
      cpuLedger,
      `${JSON.stringify({ t: new Date().toISOString(), fold: f, file, subjects: subjects.length, engineRuns: subjects.length * 3, seconds: (Date.now() - t0) / 1000, blocked: bad.length, pid: process.pid })}\n`
    );
  }
  return mism;
};

const replayAll = async (f: Fold, workers: number) => {
  const files = aFilesOf(f);

  if (files.length !== doorAssignment().supersets.length)
    throw new Error(`${f}: ${files.length} round-A records of ${nextOf(f)}, not ${doorAssignment().supersets.length}`);
  if (isSealed(foldSummaryFile(f))) throw new Error(`${rel(foldSummaryFile(f))} exists`);

  const codes = await Promise.all(
    Array.from(
      { length: workers },
      (_v, i) =>
        new Promise<number>((resolve) => {
          const ch = fork(process.argv[1]!, ['replay', '--fold', f, '--shard', `${i}/${workers}`], {
            execArgv: process.execArgv,
            env: process.env,
            stdio: 'inherit'
          });

          ch.on('exit', (code) => resolve(code ?? 1));
        })
    )
  );

  if (codes.some((c) => c !== 0 && c !== 3)) throw new Error(`${f}: a replay shard failed (exit codes ${codes.join(', ')})`);

  const recs = files.map((x) => readSealed<{ subjects: { ok: boolean; semanticsOk: boolean; idEqual: boolean }[]; blocked: unknown[]; engineRuns: number }>(replayFile(f, x)));
  const subjects = recs.reduce((a, r) => a + r.subjects.length, 0);
  const blocked = recs.flatMap((r) => r.blocked);
  const semanticsFailures = recs.reduce((a, r) => a + r.subjects.filter((s) => !s.semanticsOk).length, 0);

  seal(
    foldSummaryFile(f),
    {
      stage: 'slice CPU replay summary (diagnostic)',
      fold: f,
      doors: files.length,
      subjects,
      engineRuns: recs.reduce((a, r) => a + r.engineRuns, 0),
      reconciled: subjects - blocked.length,
      blocked,
      semanticsFailures,
      records: files.map((x) => ({ file: rel(replayFile(f, x)), sha256: sha256File(replayFile(f, x)) })),
      finished: new Date().toISOString()
    },
    `replay summary ${f}`
  );
  console.log(`replay ${f}: ${subjects - blocked.length}/${subjects} reconciled; semantics failures ${semanticsFailures}`);
  // a semantics failure is a STOP (brief §4.1); an identity mismatch blocks its chain rows and is reported
  if (semanticsFailures) process.exitCode = 4;
};

// ----- chains -----

interface ReplayRec {
  subjects: {
    subset: string;
    key: string;
    ok: boolean;
    semanticsOk: boolean;
    idEqual: boolean;
    legacy: { row: unknown; figures: { principalLossLiq: number; bankedDdLiq: number }; path: PathPoint[]; end: PathPoint };
    flat: { row: unknown; figures: { principalLossLiq: number; bankedDdLiq: number } };
  }[];
}

const chains = () => {
  if (isSealed(chainsFile)) throw new Error(`${rel(chainsFile)} exists`);
  for (const f of FOLDS) if (!isSealed(foldSummaryFile(f))) throw new Error(`chains: the ${f} replay summary is not sealed`);

  const a = doorAssignment();
  const sel = Object.fromEntries(
    FOLDS.map((f) => [f, new Map(readSealed<{ subsets: { subset: string; selected: { key: string } | null }[] }>(selectionFile(f)).subsets.map((s) => [s.subset, s.selected?.key ?? null]))])
  ) as Record<Fold, Map<string, string | null>>;
  const cache = new Map<string, Map<string, ReplayRec['subjects'][number]>>();
  const replayed = (f: Fold, subset: string) => {
    const file = `${a.doorOf[subset]!.replace(/\+/g, '_')}.json.gz`;
    const k = `${f}|${file}`;
    let m = cache.get(k);

    if (!m) {
      m = new Map(readSealed<ReplayRec>(replayFile(f, file)).subjects.map((s) => [s.key, s]));
      cache.set(k, m);
    }
    return m;
  };
  const out = subsets().map((s) => {
    const conv = (c: 'legacy' | 'flat') =>
      FOLDS.map((f): ChainCell => {
        const key = sel[f].get(s.name) ?? null;

        if (!key) return { kind: 'abstained' };

        const r = replayed(f, s.name).get(key);

        if (!r) return { kind: 'blocked', why: `${f}: no replayed slice row for ${key}` };
        if (!r.ok || !r.semanticsOk || !r.idEqual) return { kind: 'blocked', why: `${f}: identity/semantics failure` };

        const x = r[c];

        return c === 'legacy'
          ? { kind: 'row', row: x.row, slice: x.figures, path: r.legacy.path, end: r.legacy.end }
          : { kind: 'row', row: x.row, slice: x.figures };
      });

    return {
      subset: s.name,
      size: s.size,
      picks: FOLDS.map((f) => sel[f].get(s.name) ?? null),
      legacy: chainOfSubset(conv('legacy')),
      flat: chainOfSubset(conv('flat'))
    };
  });
  const count = (k: 'strict' | 'legacy' | 'unsupported' | 'incomplete' | 'blocked') => out.filter((x) => x.legacy.status === k).length;

  seal(
    chainsFile,
    {
      stage: 'fixed-subset chronology (diagnostic CPU replay of sealed fold choices)',
      rule: 'PROTOCOL.md 1.0.0 §9.2: per subset the C19 → C21 → C23 selections chained with A04C chainOfRows (5 bps of $100,000 per open lot closed or adopted at a switch of configuration id). STRICT three-cap support: complete, chained net > 0, chained marked DD ≤ $40,000, every slice principal loss (liq., slice-level, CPU) ≤ $25,000 and banked DD (liq., reset at the boundary, CPU) ≤ $25,000. LEGACY support: complete, chained net > 0, chained marked DD ≤ $40,000. An abstained fold = incomplete (no support); a CPU/GPU identity or semantics failure = blocked. Flat-start chains, the continuous banked DD (no reset; A04D rule), the $35,000 flag: report-only.',
      label: 'conditional, discovery-informed chronological evidence inside the development window — never a holdout or validation',
      summaries: FOLDS.map((f) => ({ file: rel(foldSummaryFile(f)), sha256: sha256File(foldSummaryFile(f)) })),
      selections: FOLDS.map((f) => ({ file: rel(selectionFile(f)), sha256: sha256File(selectionFile(f)) })),
      counts: { subsets: out.length, strict: count('strict'), legacyOnly: count('legacy'), unsupported: count('unsupported'), incomplete: count('incomplete'), blocked: count('blocked') },
      chains: out,
      finished: new Date().toISOString()
    },
    'chains'
  );
  console.log(`chains: strict ${count('strict')}, legacy-only ${count('legacy')}, unsupported ${count('unsupported')}, incomplete ${count('incomplete')}, blocked ${count('blocked')}`);
};

const cmd = args[0];
const fold = () => {
  const f = opt('fold') as Fold;

  if (!FOLDS.includes(f)) throw new Error('--fold C19|C21|C23');
  return f;
};

if (cmd === 'fixture') await fixture();
else if (cmd === 'replay') {
  const sh = (opt('shard') ?? '0/1').split('/').map(Number) as [number, number];
  const m = await replayFold(fold(), sh);

  if (m) process.exitCode = 3; // identity/semantics exceptions recorded (the summary decides)
} else if (cmd === 'replay-all') await replayAll(fold(), Number(opt('workers') ?? 6));
else if (cmd === 'chains') chains();
else throw new Error('usage: replay.ts fixture | replay --fold F [--shard i/n] | replay-all --fold F --workers n | chains');
