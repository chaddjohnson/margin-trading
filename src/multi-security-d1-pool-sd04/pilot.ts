// MSD1-SD04 timing pilot and sizing (PROTOCOL.md §11; brief §6). The pilot measures throughput, per-job overhead,
// storage and correctness ONLY: its records live in results/pilot/ and no stage reads a pilot score (stages.ts never opens
// results/pilot/). Four official jobs, one at a time, in this order:
//   pilot-D19        door D19, superset DE+GDX+IBB+XME+XLB, C19 banks: nominal (DE 1-book all, DE+GDX 2-book all, the
//                    first 2,000 of the 5-book superset subset), robustness (P1 2 × 128 for configurations 0–3 of the
//                    2-book and of the 5-book subset, one call per shape), full detail (P2's 394 for configurations 0–1 of
//                    each, one call per shape)
//   pilot-D24        door D24, superset EWA+SLV+XLV+KBE+ITB, C24 banks: the same modes; plus the slice mode (legacy and
//                    flat-start detail runs with the C23 boundary for configuration 0 of the 2- and 5-book subsets) and
//                    one 128-draw slice-diagnostic family
//   pilot-D19-rerun  a fresh job on pilot-D19's (now cached) dataset repeating its 2-book nominal rows and its first P1
//                    centre's draws: every record's canonical hash must equal pilot-D19's (determinism across jobs); its
//                    wall is the cached-dataset overhead of D19
//   pilot-D24-rerun  the same on pilot-D24's door and dataset (determinism; the cached-dataset overhead of D24)
//   pilot-D19-stop   pilot-D19-rerun's items with a requested stop after 150 fresh evaluations (the job ends `stopped`);
//                    a second launch of the same job WITHOUT --resume must be refused (JOB_EXISTS) before any evaluation;
//                    then `--resume` of the same job: the archive answers the first part; every record must equal pilot-D19's
// Negative checks (no evaluation): admission refusals (0 / 6 books, duplicate, unknown, COPX, VGT), a cooldown-free domain,
// door refusals (an unknown door, a door past 2024-12-31).
//
// SIZING (frozen rule; `size`): worst observed per-job overhead (job wall − Σ evaluation calls) and per-mode time per
// evaluation, linearly interpolated in sessions between D19 and D24 for D21/D23; projections with the exact worst-case
// counts (plan.ts) and 462 jobs per round per cutoff (A, B, C), the pilot's actual spend included. The per-job overhead of a
// round-A job (its superset dataset built in the job) is the worst first-build overhead (pilot-D19, pilot-D24); of a round-B
// or round-C job (the dataset cached by round A) the worst cached overhead (pilot-D19-rerun, pilot-D24-rerun); both
// interpolated in sessions between D19 and D24 and never below the D19 value. The first plan of the
// ladder that fits BOTH ≤ 36,000,000 requested and ≤ 21.6 GPU-job hours is GO:
//   Plan A  one runner-up per failed band-choice; 2 × 128 slice-diagnostic draws
//   Plan B  no runner-up; 2 × 128 slice-diagnostic draws
//   Plan C  no runner-up; 1 × 128 slice-diagnostic draws
// none fits → STOP (no campaign job; the owner decides; NEXT.md quantifies options).
import fs from 'node:fs';
import path from 'node:path';
import { StopRequested } from '../gpu-backend/lab.ts';
import { JobError } from '../gpu-jobs/jobs.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';
import { FEATURE } from '../gpu-backend/layout.ts';
import { canonHash } from '../gpu-backend/canon.ts';
import {
  type CutoffKey,
  type DoorName,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  SLICE_DIAGNOSTICS_PER_FOLD,
  cutoffKeys,
  cutoffs,
  log,
  resultsDir
} from './context.ts';
import { banksOf } from './banks.ts';
import { AdmissionError, admit, configAt, configCount, configKey, subsetByName } from './enumerate.ts';
import { poolCandidate, selectFamilies, confirmFamilies } from './candidate.ts';
import {
  BASE,
  type PRec,
  P2_PER_CENTRE,
  censusRow,
  p1Items,
  p2EvidenceOf,
  p2Items,
  selectStatsOf
} from './evidence.ts';
import { DRAWS_PER_P1_CENTRE, cutoffCounts } from './plan.ts';
import { GATE_CHARGE, domainOf, readLedger, usage, withSd4Job } from './jobs.ts';
import { DOORS, openSd04Door } from './doors.ts';
import { isSealed, readJson, rel, seal, sha256File } from './records.ts';
import { configOf, detailHashOf, officialGuards } from './stages.ts';

export const pilotDir = path.join(resultsDir, 'pilot');
export const pilotFile = (name: string) => path.join(pilotDir, `${name}.json`);
export const sizingFile = path.join(resultsDir, 'plan', 'sizing.json');

export const PILOT = [
  {
    name: 'pilot-D19',
    door: 'D19' as DoorName,
    cutoff: 'C19' as CutoffKey,
    superset: 'DE+GDX+IBB+XME+XLB',
    one: 'DE',
    two: 'DE+GDX',
    slice: false
  },
  {
    name: 'pilot-D24',
    door: 'D24' as DoorName,
    cutoff: 'C24' as CutoffKey,
    superset: 'EWA+SLV+XLV+KBE+ITB',
    one: 'EWA',
    two: 'EWA+SLV',
    slice: true
  }
] as const;
const NOMINAL_FIVE = 2000; // about one door's census (2,125–3,125 per door)
const P1_PER_SHAPE = 4; // centres per book count (one evaluation call per shape, as the campaign batches)
const P2_PER_SHAPE = 2;
const STOP_AFTER = 150;
const INTERRUPTION_ALLOWANCE = 0.01;
const DOOR_SESSIONS: Record<DoorName, number> = { D19: 0, D21: 0, D23: 0, D24: 0 };

type Spec = (typeof PILOT)[number];
export const PILOT_STEPS = [
  'pilot-negative',
  'pilot-D19',
  'pilot-D24',
  'pilot-D19-rerun',
  'pilot-D24-rerun',
  'pilot-D19-stop'
] as const;

const keysOf = (c: CutoffKey, name: string, n = Infinity) => {
  const s = subsetByName(name);
  const banks = banksOf(c);

  return Array.from({ length: Math.min(n, configCount(s, banks)) }, (_v, i) => configKey(s, configAt(s, banks, i)));
};

// ----- negative checks (no evaluation) -----

export const negativeChecks = async () => {
  const refused = (f: () => unknown) => {
    try {
      f();
      return false;
    } catch (e) {
      return e instanceof AdmissionError;
    }
  };
  const doorRefused = async (d: string, syms: string[]) => {
    try {
      await openSd04Door(d as DoorName, syms, 'pilot negative check');
      return false;
    } catch {
      return true;
    }
  };
  const out = {
    zeroBooks: refused(() => admit([])),
    sixBooks: refused(() => admit(['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA'])),
    duplicate: refused(() => admit(['DE', 'DE'])),
    unknown: refused(() => admit(['ZZZ'])),
    copx: refused(() => admit(['COPX'])),
    vgt: refused(() => admit(['VGT'])),
    cooldownFreeDomain:
      (d1PoolDomain(domainOf(['DE', 'GDX', 'IBB', 'XME', 'XLB']), { risk: true }).features &
        FEATURE.D1_CAP_COOLDOWN) ===
      0n,
    unknownDoorRefused: await doorRefused('D25', ['DE']),
    fullDoorRefused: await doorRefused('FULL', ['DE'])
  };

  if (!Object.values(out).every(Boolean)) throw new Error(`a negative check failed: ${JSON.stringify(out)}`);
  return out;
};

// ----- one pilot job -----

const timedEval = async (
  lab: { evalMany: (i: never, t: string) => Promise<unknown[]>; fresh: number },
  items: unknown[],
  tag: string
) => {
  const t = Date.now();
  const f0 = lab.fresh;
  const recs = (await lab.evalMany(items as never, tag)) as PRec[];

  return { recs, ms: Date.now() - t, n: items.length, fresh: lab.fresh - f0 };
};

const runMain = async (sp: Spec) => {
  const c = sp.cutoff;
  const g = officialGuards(`pilot ${sp.name}`);
  const nominal = { one: keysOf(c, sp.one), two: keysOf(c, sp.two), five: keysOf(c, sp.superset, NOMINAL_FIVE) };
  const shapes = { two: nominal.two, five: nominal.five };
  const p1Keys = Object.values(shapes).flatMap((k) => k.slice(0, P1_PER_SHAPE));
  const p2Keys = Object.values(shapes).flatMap((k) => k.slice(0, P2_PER_SHAPE));
  const p1Fams = new Map(p1Keys.map((k) => [k, selectFamilies(configOf(c, k).members, c)]));
  const p2Fams = new Map(p2Keys.map((k) => [k, confirmFamilies(configOf(c, k).members, c)]));
  const planned =
    nominal.one.length +
    nominal.two.length +
    nominal.five.length +
    p1Keys.length * DRAWS_PER_P1_CENTRE +
    p2Keys.length * P2_PER_CENTRE +
    8 +
    128;

  return withSd4Job({
    stage: 'pilot',
    job: `sd04-${sp.name}`,
    resume: false,
    definition: { pilot: sp.name, freeze: g.freezeSha256 },
    door: sp.door,
    symbols: subsetByName(sp.superset).symbols,
    planned,
    plannedHours: 0.1,
    diskBytes: planned * 4096,
    body: async (lab) => {
      const t0 = Date.now();
      const modes: Record<string, { n: number; fresh: number; ms: number; books?: number }> = {};
      const nominalRows: Record<string, unknown[]> = {};
      const hashes: Record<string, string> = {};
      const recOf = new Map<string, PRec>();

      for (const [k, keys] of Object.entries(nominal)) {
        const items = keys.map((key) => ({
          pool: poolCandidate(configOf(c, key).members),
          options: BASE,
          risk: true as const
        }));
        const r = await timedEval(lab as never, items, `pilot nominal ${k}`);

        modes[`nominal-${k}`] = { n: r.n, fresh: r.fresh, ms: r.ms, books: configOf(c, keys[0]!).members.length };
        nominalRows[k] = keys.map((key, i) => censusRow(key, items[i]!.pool, r.recs[i]!));
        keys.forEach((key, i) => {
          hashes[`nominal ${key}`] = canonHash(r.recs[i]);
          recOf.set(key, r.recs[i]!);
        });
      }

      // the superset-door identity: every 1-book row equals SD03's sealed centre of the same member on its one-symbol door
      const bank = banksOf(c)[subsetByName(sp.one).symbols[0]!];
      const sd03Identity = nominal.one.map((key) => {
        const r = recOf.get(key)!;
        const m = bank[configOf(c, key).tuple[0]!]!;

        return {
          key,
          id: r.id,
          net: r.net,
          dd: r.dd,
          sd03Net: m.centreNet,
          sd03Dd: m.centreDd,
          equal: r.net === m.centreNet && r.dd === m.centreDd
        };
      });

      if (!sd03Identity.every((x) => x.equal))
        throw new Error(
          `pilot ${sp.name}: a 1-book row differs from SD03's sealed centre: ${JSON.stringify(sd03Identity.filter((x) => !x.equal))}`
        );

      const p1Stats = [];

      for (const [shape, keys] of Object.entries(shapes)) {
        const ks = keys.slice(0, P1_PER_SHAPE);
        const items = ks.flatMap((k) => p1Items(p1Fams.get(k)!));
        const r = await timedEval(lab as never, items, `pilot P1 ${shape}`);
        let at = 0;

        modes[`p1-${shape}`] = { n: r.n, fresh: r.fresh, ms: r.ms, books: configOf(c, ks[0]!).members.length };
        for (const k of ks) {
          const n = p1Fams.get(k)!.reduce((a, f) => a + f.draws.length, 0);
          const recs = r.recs.slice(at, at + n);

          recs.forEach((x, j) => (hashes[`p1 ${k} ${j}`] = canonHash(x)));
          at += n;
          p1Stats.push(selectStatsOf(k, recOf.get(k)!, p1Fams.get(k)!, recs));
        }
      }

      const p2 = [];

      for (const [shape, keys] of Object.entries(shapes)) {
        const ks = keys.slice(0, P2_PER_SHAPE);
        const items = ks.flatMap((k) => p2Items(poolCandidate(configOf(c, k).members), p2Fams.get(k)!));
        const r = await timedEval(lab as never, items, `pilot P2 ${shape}`);
        let at = 0;

        modes[`p2-${shape}`] = { n: r.n, fresh: r.fresh, ms: r.ms, books: configOf(c, ks[0]!).members.length };
        for (const k of ks) {
          const n = 10 + p2Fams.get(k)!.reduce((a, f) => a + f.draws.length, 0);
          const e = p2EvidenceOf(
            k,
            poolCandidate(configOf(c, k).members),
            p2Fams.get(k)!,
            r.recs.slice(at, at + n),
            recOf.get(k)!.net
          );

          at += n;
          p2.push({ key: e.key, qualified: e.qualified, failed: e.failed, detailLots: e.detailLots.length });
        }
      }

      let slice: unknown = null;

      if (sp.slice) {
        const prev = 'C23' as CutoffKey;
        const o = {
          legacy: { ...BASE, boundaries: [cutoffs[prev].end] },
          flat: { ...BASE, boundaries: [cutoffs[prev].end], fundFrom: cutoffs[prev].slice![0] }
        };
        const items = [nominal.two[0]!, nominal.five[0]!].flatMap((k) => {
          const pool = poolCandidate(configOf(c, k).members);

          return [
            { pool, options: o.legacy, detail: true, risk: true },
            { pool, options: o.flat, detail: true, risk: true }
          ];
        });
        const r = await timedEval(lab as never, items, 'pilot slice detail');

        modes['slice-detail'] = { n: r.n, fresh: r.fresh, ms: r.ms };

        const fam = selectFamilies(configOf(c, nominal.five[0]!).members, prev)[0]!;
        const d = await timedEval(
          lab as never,
          fam.draws.map((x) => ({ pool: x.candidate, options: o.legacy, risk: true })),
          'pilot slice diagnostics'
        );

        modes['slice-diagnostics'] = { n: d.n, fresh: d.fresh, ms: d.ms, books: 5 };
        slice = {
          rows: r.recs.map((x) => ({ id: x.id, sliceNet: x.periods[0]?.after, detailHash: detailHashOf(x as never) }))
        };
      }

      const record = {
        study: 'MSD1-SD04',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        stage: 'pilot',
        pilot: sp.name,
        door: sp.door,
        superset: sp.superset,
        freeze: g.freezeSha256,
        head: g.head,
        label: 'TIMING/CORRECTNESS PILOT — never a selection, ranking or design input (PROTOCOL.md §11.1)',
        modes,
        bodySeconds: (Date.now() - t0) / 1000,
        requested: { fresh: lab.fresh, hits: lab.hits, planned },
        nominalRows,
        sd03Identity,
        p1Stats,
        p2,
        slice,
        hashes,
        finished: new Date().toISOString()
      };

      return record;
    }
  });
};

// the determinism and interruption jobs: a main pilot's 2-book nominal rows and its first P1 centre's draws
type RepeatName = 'pilot-D19-rerun' | 'pilot-D24-rerun' | 'pilot-D19-stop';
const repeatSpec = (name: RepeatName) => (name === 'pilot-D24-rerun' ? PILOT[1] : PILOT[0]);
const repeatItems = (name: RepeatName) => {
  const sp = repeatSpec(name);
  const c = sp.cutoff;
  const two = keysOf(c, sp.two);
  const fams = selectFamilies(configOf(c, two[0]!).members, c);

  return {
    sp,
    keys: [...two.map((k) => `nominal ${k}`), ...fams.flatMap((f) => f.draws).map((_d, j) => `p1 ${two[0]} ${j}`)],
    items: [
      ...two.map((k) => ({ pool: poolCandidate(configOf(c, k).members), options: BASE, risk: true })),
      ...p1Items(fams)
    ]
  };
};

// The interruption test (code amendment A1): its items run in sequential calls of STOP_CHUNK so that the requested stop
// takes effect between calls (a single call whose items all fit one batch completes despite a stop: the first,
// uninterrupted run `sd04-pilot-D19-stop` of 2026-12-12, disclosed in AMENDMENTS.md); the test's job is
// `sd04-pilot-D19-stop-r2`. Chunking changes no record (each record depends on its own candidate only).
const STOP_CHUNK = 64;
const jobOfRepeat = (name: RepeatName) => (name === 'pilot-D19-stop' ? 'sd04-pilot-D19-stop-r2' : `sd04-${name}`);

const runRepeat = async (name: RepeatName, resume: boolean, stopAfter?: number) => {
  const g = officialGuards(`pilot ${name}`);
  const R = repeatItems(name);
  const chunk = name === 'pilot-D19-stop' ? STOP_CHUNK : R.items.length;

  return withSd4Job({
    stage: 'pilot',
    job: jobOfRepeat(name),
    resume,
    definition: { pilot: name, freeze: g.freezeSha256, ...(chunk < R.items.length ? { chunk } : {}) },
    door: R.sp.door,
    symbols: subsetByName(R.sp.superset).symbols,
    planned: R.items.length,
    plannedHours: 0.05,
    diskBytes: R.items.length * 4096,
    ...(stopAfter !== undefined ? { stopAfterFresh: stopAfter } : {}),
    body: async (lab) => {
      const recs: PRec[] = [];
      let ms = 0;

      for (let i = 0; i < R.items.length; i += chunk) {
        const r = await timedEval(lab as never, R.items.slice(i, i + chunk), `pilot ${name}`);

        recs.push(...r.recs);
        ms += r.ms;
      }
      return {
        pilot: name,
        job: jobOfRepeat(name),
        resumed: resume,
        n: R.items.length,
        chunk,
        fresh: lab.fresh,
        hits: lab.hits,
        ms,
        hashes: Object.fromEntries(R.keys.map((k, i) => [k, canonHash(recs[i])]))
      };
    }
  });
};

export const runPilot = async (step: string) => {
  const done = (n: string) => isSealed(pilotFile(n));

  if (step === 'negative') {
    if (done('pilot-negative')) throw new Error('pilot-negative is sealed');
    officialGuards('pilot negative');
    seal(
      pilotFile('pilot-negative'),
      { stage: 'pilot', pilot: 'negative', checks: await negativeChecks(), finished: new Date().toISOString() },
      'pilot negative'
    );
    return;
  }

  const sp = PILOT.find((p) => p.name === step);

  if (sp) {
    if (done(sp.name)) throw new Error(`${sp.name} is sealed`);
    seal(pilotFile(sp.name), await runMain(sp), `pilot ${sp.name}`);
    return;
  }
  if (step === 'pilot-D19-rerun' || step === 'pilot-D24-rerun' || step === 'pilot-D19-stop') {
    const base = repeatSpec(step).name;

    if (done(step)) throw new Error(`${step} is sealed`);
    if (!done(base)) throw new Error(`${step} needs ${base}`);

    const ref = readJson<{ hashes: Record<string, string> }>(pilotFile(base)).hashes;
    let out: Awaited<ReturnType<typeof runRepeat>>;
    let stopped: string | null = null;
    let duplicateRefused: string | null = null;

    if (step === 'pilot-D19-stop') {
      try {
        await runRepeat(step, false, STOP_AFTER);
        throw new Error('the interruption test did not stop');
      } catch (e) {
        if (!(e instanceof StopRequested)) throw e;
        stopped = e.message;
      }
      try {
        await runRepeat(step, false);
        throw new Error('a duplicate launch without --resume was not refused');
      } catch (e) {
        if (!(e instanceof JobError) || e.code !== 'JOB_EXISTS') throw e;
        duplicateRefused = `${e.code}: ${e.message.slice(0, 160)}`;
      }
      out = await runRepeat(step, true);
    } else out = await runRepeat(step, false);

    const diff = Object.entries(out.hashes)
      .filter(([k, h]) => ref[k] !== h)
      .map(([k]) => k);

    seal(
      pilotFile(step),
      {
        stage: 'pilot',
        stopped,
        duplicateRefused,
        ...out,
        reference: base,
        identical: diff.length === 0,
        differences: diff,
        finished: new Date().toISOString()
      },
      `pilot ${step}`
    );
    if (diff.length) throw new Error(`${step}: ${diff.length} records differ from ${base} (determinism)`);
    return;
  }
  throw new Error(
    `unknown pilot step ${step} (negative | pilot-D19 | pilot-D24 | pilot-D19-rerun | pilot-D24-rerun | pilot-D19-stop)`
  );
};

// ----- projection (sizing and the per-cutoff reprojection) -----

// one cutoff's worst case: its census, P1, P2 (1,023 × (1 + K) + 950), the previous fold's slices and diagnostics on its
// door, 3 × 462 jobs (round A first-build, B and C cached) and their gate charges
export const projectCutoff = (
  c: CutoffKey,
  L: { runnerUps: number; diagnosticDraws: number },
  spe: (mode: string, d: DoorName) => number,
  overhead: (kind: string, d: DoorName) => number
) => {
  const k = cutoffCounts(c);
  const d = cutoffs[c].door;
  const p2 = k.p2Centres - (1 - L.runnerUps) * 1023;
  const prevSlices = c === 'C19' ? 0 : 1023 * 2;
  const prevDiag = c === 'C19' ? 0 : SLICE_DIAGNOSTICS_PER_FOLD * L.diagnosticDraws;
  const evaluations =
    k.census.total + k.p1Evaluations + p2 * P2_PER_CENTRE + prevSlices + prevDiag + 3 * 462 * GATE_CHARGE;
  const seconds =
    462 * overhead('first-build', d) +
    2 * 462 * overhead('cached', d) +
    k.census.total * spe('nominal', d) +
    k.p1Evaluations * spe('p1', d) +
    p2 * P2_PER_CENTRE * spe('p2', d) +
    prevSlices * spe('slice-detail', d) +
    prevDiag * spe('slice-diagnostics', d);

  return { evaluations, seconds };
};

// after a cutoff's selection: the ledger's actual use + the remaining cutoffs' worst case at the sealed rates; exit 3 when
// the planning bounds are exceeded (the chain stops at this boundary for the owner)
export const reproject = (after: CutoffKey) => {
  const sz = readJson<{
    decision: string;
    runnerUps: number;
    diagnosticDraws: number;
    secondsPerEvaluation: Record<string, number>;
    overheadPerDoor: Record<string, number>;
  }>(sizingFile);

  if (sz.decision !== 'GO') throw new Error('reproject: no GO sizing');

  const u = usage();
  const rest = cutoffKeys.slice(cutoffKeys.indexOf(after) + 1);
  let evals = 0;
  let seconds = 0;

  for (const c of rest) {
    const x = projectCutoff(
      c,
      sz,
      (m, d) => sz.secondsPerEvaluation[`${m} ${d}`]!,
      (k, d) => sz.overheadPerDoor[`${k} ${d}`]!
    );

    evals += x.evaluations;
    seconds += x.seconds;
  }

  const E = u.requested + Math.ceil(evals * (1 + INTERRUPTION_ALLOWANCE));
  const H = u.gpuJobHours + (seconds * (1 + INTERRUPTION_ALLOWANCE)) / 3600;
  const out = {
    t: new Date().toISOString(),
    after,
    actual: { requested: u.requested, gpuJobHours: u.gpuJobHours, jobs: u.jobs },
    remaining: { cutoffs: rest, evaluations: evals, gpuJobHours: seconds / 3600 },
    projected: { evaluations: E, gpuJobHours: H },
    bounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS },
    fits: E <= PLAN_EVALUATIONS && H <= PLAN_GPU_JOB_HOURS
  };

  fs.mkdirSync(path.join(resultsDir, 'plan'), { recursive: true });
  fs.appendFileSync(path.join(resultsDir, 'plan', 'reprojections.jsonl'), `${JSON.stringify(out)}\n`);
  console.log(JSON.stringify(out, null, 1));
  if (!out.fits) process.exitCode = 3;
  return out;
};

// ----- sizing -----

export const runSize = () => {
  const g = officialGuards('size');

  for (const n of PILOT_STEPS) if (!isSealed(pilotFile(n))) throw new Error(`size: ${n} is not sealed`);
  if (fs.existsSync(sizingFile)) throw new Error('size: the sizing record exists (sealed)');

  type M = Record<string, { n: number; fresh: number; ms: number; books?: number }>;
  const main = PILOT.map((p) => ({ p, r: readJson<{ modes: M; bodySeconds: number }>(pilotFile(p.name)) }));
  const ledger = readLedger();
  const wallOf = (job: string) =>
    ledger.filter((r) => r.kind === 'end' && r.job === job).reduce((a, r) => a + (r.wallSeconds ?? 0), 0);
  const overheads: {
    job: string;
    door: DoorName;
    kind: string;
    wall: number;
    evalSeconds: number;
    overhead: number;
  }[] = main.map((m) => {
    const evalSec = Object.values(m.r.modes).reduce((a, x) => a + x.ms, 0) / 1000;

    return {
      job: m.p.name,
      door: m.p.door,
      kind: 'first-build',
      wall: wallOf(`sd04-${m.p.name}`),
      evalSeconds: evalSec,
      overhead: wallOf(`sd04-${m.p.name}`) - evalSec
    };
  });

  for (const n of ['pilot-D19-rerun', 'pilot-D24-rerun'] as const) {
    const r = readJson<{ ms: number }>(pilotFile(n));

    overheads.push({
      job: n,
      door: repeatSpec(n).door,
      kind: 'cached',
      wall: wallOf(`sd04-${n}`),
      evalSeconds: r.ms / 1000,
      overhead: wallOf(`sd04-${n}`) - r.ms / 1000
    });
  }

  const ovh = (kind: string, door: DoorName) => overheads.find((o) => o.kind === kind && o.door === door)!.overhead;
  const jobOverheadSeconds = Math.max(...overheads.map((o) => o.overhead));
  // seconds per fresh evaluation by mode and door: the worst of the batched shapes of the mode (2- and 5-book calls of
  // hundreds to thousands of items; the tiny 1-book call measures latency, not throughput, and is reported only)
  const SHAPES: Record<string, string[]> = {
    nominal: ['nominal-two', 'nominal-five'],
    p1: ['p1-two', 'p1-five'],
    p2: ['p2-two', 'p2-five'],
    'slice-detail': ['slice-detail'],
    'slice-diagnostics': ['slice-diagnostics']
  };
  const spe = (door: DoorName, mode: string): number => {
    const m = main.find((x) => x.p.door === door)!.r.modes;
    const keys = SHAPES[mode]!.filter((k) => m[k]);

    if (!keys.length) {
      if (door === 'D19' && mode.startsWith('slice')) return spe('D24', mode) * 0; // D19 has no slice mode: interpolation uses D24's
      throw new Error(`size: no ${mode} measurement on ${door}`);
    }
    return Math.max(...keys.map((k) => m[k]!.ms / 1000 / Math.max(1, m[k]!.fresh)));
  };
  const sessions: Record<DoorName, number> = { ...DOOR_SESSIONS };

  for (const l of fs.readFileSync(path.join(resultsDir, 'doors.jsonl'), 'utf8').trim().split('\n')) {
    const x = JSON.parse(l) as { door: DoorName; sessions: number };

    sessions[x.door] = x.sessions;
  }

  const sessionsOf = (d: DoorName) => sessions[d] || { D19: 1006, D21: 1510, D23: 2011, D24: 2263 }[d];
  const interp = (mode: string, d: DoorName) => {
    if (mode.startsWith('slice')) return spe('D24', mode); // measured on D24 only (the longest door): used for every door
    const a = spe('D19', mode);
    const b = spe('D24', mode);
    const t = (sessionsOf(d) - sessionsOf('D19')) / (sessionsOf('D24') - sessionsOf('D19'));

    return a + (b - a) * Math.max(0, Math.min(1, t));
  };
  const interpOverhead = (kind: string, d: DoorName) => {
    const a = ovh(kind, 'D19');
    const b = ovh(kind, 'D24');
    const t = (sessionsOf(d) - sessionsOf('D19')) / (sessionsOf('D24') - sessionsOf('D19'));

    return Math.max(a, a + (b - a) * Math.max(0, Math.min(1, t)));
  };
  const u = usage();
  const ladder = [
    { plan: 'A', runnerUps: 1, diagnosticDraws: 256 },
    { plan: 'B', runnerUps: 0, diagnosticDraws: 256 },
    { plan: 'C', runnerUps: 0, diagnosticDraws: 128 }
  ];
  const spePer = (m: string, d: DoorName) => interp(m, d);
  const projections = ladder.map((L) => {
    let evals = 0;
    let seconds = 0;
    const per: unknown[] = [];

    for (const c of cutoffKeys) {
      const x = projectCutoff(c, L, spePer, interpOverhead);

      evals += x.evaluations;
      seconds += x.seconds;
      per.push({ cutoff: c, evaluations: x.evaluations, hours: x.seconds / 3600 });
    }
    // the interrupted-work allowance (brief §6): 1 % of the projected campaign, evaluations and hours
    const E = Math.ceil(evals * (1 + INTERRUPTION_ALLOWANCE)) + u.requested;
    const H = (seconds * (1 + INTERRUPTION_ALLOWANCE)) / 3600 + u.gpuJobHours;

    return {
      ...L,
      evaluations: E,
      gpuJobHours: H,
      campaign: { evaluations: evals, gpuJobHours: seconds / 3600 },
      perCutoff: per,
      fits: E <= PLAN_EVALUATIONS && H <= PLAN_GPU_JOB_HOURS
    };
  });
  const go = projections.find((p) => p.fits) ?? null;
  const rate = (mode: string) => 1 / Math.max(interp(mode, 'D24'), 1e-9);
  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    stage: 'size',
    freeze: g.freezeSha256,
    head: g.head,
    rule: 'PROTOCOL.md §11.3 (frozen): worst observed seconds per evaluation by mode and first-build/cached job overheads, interpolated by sessions; 462 jobs per round (A first-build, B and C cached); exact worst-case counts; + 1 % interrupted-work allowance; the pilot spend included; the first plan fitting ≤ 36,000,000 requested AND ≤ 21.6 GPU-job hours',
    pilots: Object.fromEntries(PILOT_STEPS.map((n) => [n, sha256File(pilotFile(n))])),
    sessions,
    overheads,
    jobOverheadSeconds,
    overheadPerDoor: Object.fromEntries(
      ['first-build', 'cached'].flatMap((k) => DOORS.map((d) => [`${k} ${d}`, interpOverhead(k, d)]))
    ),
    secondsPerEvaluation: Object.fromEntries(
      ['nominal', 'p1', 'p2', 'slice-detail', 'slice-diagnostics'].flatMap((m) =>
        DOORS.map((d) => [`${m} ${d}`, interp(m, d)])
      )
    ),
    pilotSpend: u,
    projections,
    decision: go ? 'GO' : 'STOP',
    plan: go?.plan ?? null,
    runnerUps: go?.runnerUps ?? 0,
    diagnosticDraws: go?.diagnosticDraws ?? 0,
    rates: {
      roundA: Math.min(rate('nominal'), rate('p1')),
      roundB: Math.min(rate('p1'), rate('p2')),
      roundC: rate('p2')
    },
    finished: new Date().toISOString()
  };

  seal(sizingFile, record, 'size');
  log(
    `size: ${record.decision}${go ? ` plan ${go.plan} (${go.evaluations} requested, ${go.gpuJobHours.toFixed(2)} h)` : ''}`
  );
  return record;
};

export const pilotRel = (n: string) => rel(pilotFile(n));
