// MSD1-A05A job entry (runner v2's child; npm script `msd1-a05a` through src/gpu-backend/officialRunner.ts):
//
//   node --no-maglev … main.ts job --backend fixture|cpu-reference|official --spec <try>/job.json --out <try>/result.json --usage <try>/usage.json
//   node --no-maglev … main.ts clear-guard --state-dir <job>/state --by <who> --note <why>
//
// One matrix job — a search (one arm) or a confirmation (pooled ten + segregated arm-leader supplement + previous fold
// + causal reruns) — through ONE control flow for both backends: the door, the arm's domain, the seed manifest, the
// Search / Confirmation engines with their per-job state directory (`<job>/state`, shared by every try and attempt:
// exact continuation), and the E3 guard at every job and batch boundary (guard.ts). Only the evaluator differs:
//   fixture       — the in-process EvalLab over a synthetic, prefix-consistent calm door (no market data, no GPU);
//   cpu-reference — the same in-process CPU pool on the real pinned SD03 door (purpose cpu-reference; DISABLED BY
//                   DEFAULT: the owner's itemized authority is checked first, before any side effect);
//   official      — openOfficialEvaluator (openJob → openOfficialGpuSession → GpuPool → EvalLab), DISABLED BY DEFAULT:
//                   the owner's itemized authority (authority.ts) is checked before any door, dataset, job directory or
//                   device is touched; the gate itself is src/gpu-backend/official.ts.
// Order (review 2 §3D): authority → state directory → latch → thresholds → the spec's schedule → cgroup admission (a
// real backend: the job's unit and slice, effective MemoryHigh/MemoryMax, zero swap) → the admission guard reading →
// only then the door, the evaluator and any cache. The schedule comes from the spec (the runner's approval binds it),
// never from the environment. Usage = the items this job submitted + the 29 gate checks of its official session (for a
// fixture the gate is simulated and said so in usage-detail.json). Results are canonical JSON without times (the
// runner compares a rerun's bytes); usage carries both units.
// Exit codes: 0 done; 2 usage; 4 state; 5 integrity (a recomputed list disagrees, a refused spec); 6 authority;
// 75 guard dispatch stop; 76 guard hold (latched); 77 guard critical (latched).
import fs from 'node:fs';
import path from 'node:path';
import { spawn as spawnChild } from 'node:child_process';
import { createHash } from 'node:crypto';
import type { OfficialGpuSession } from '../gpu-backend/official.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { poolDoorPin, type PoolDoor } from '../d1-pools/door.ts';
import {
  type Arm,
  type Cutoff,
  CUTOFFS,
  DOOR_OF,
  FOLDS,
  SCHEDULES,
  type Schedule,
  GATE_CHARGE,
  plannedBoundOf,
  prevCutoff,
  wordsOf
} from './context.ts';
import { Space, armDomain } from './domain.ts';
import { type Evaluator, openInProcessEvaluator } from './evaluator.ts';
import type { Rec } from './fitness.ts';
import { openOfficialEvaluator } from './officialEvaluator.ts';
import { AuthorityError, requireDispatchAuthority } from './authority.ts';
import { Search } from './search.ts';
import { Confirmation, type ConfirmCentre } from './confirm.ts';
import { previousFoldOf, rankedOf, spacesOf } from './flow.ts';
import { armLeaderSupplement, confirmList } from './select.ts';
import { buildSeedManifest } from './seeds.ts';
import { calmFixtureDoor, prefixDoorOf } from './fixtures.ts';
import { openA05aDoor, sd03DoorSource } from './doors.ts';
import { checkpointLatency, identityOf } from './state.ts';
import {
  GuardStop,
  JobGuard,
  LinuxTelemetry,
  type SafePoint,
  type TelemetrySource,
  type GuardThresholds,
  cgroupAdmission,
  loadThresholds,
  nvidiaFreeMiB,
  ownCgroupDir,
  writeGuardCause
} from './guard.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');
export const THRESHOLDS_FILE = 'research/multi-security-d1-pool/assignment05a/preparation/host/THRESHOLDS-v2.json';
export const THRESHOLDS_SHA256 = 'bd04a3743969d1078fd719a9dfa44201dd4fb8c4f38aee98c1b47fd6516808bf';
export const RESULT_SCHEMA = { search: 'msd1-a05a-search-result/1', confirmation: 'msd1-a05a-confirmation-result/1' };
export const FIXTURE_SESSIONS: Record<string, number> = { D19: 300, D21: 360, D23: 420, D24: 480 };
// conservative remaining writes per job before its next safe point (E3 storage projection; ER-17)
const REMAINING_WRITE_BYTES = { search: 256 * 2 ** 20, confirmation: 64 * 2 ** 20 };
const DECLARED_VRAM_PEAK_MIB = Number(process.env.MSD1_A05A_VRAM_PEAK_MIB ?? 12_288);

class Exit extends Error {
  constructor(
    readonly code: number,
    message: string
  ) {
    super(message);
  }
}

// the job's OWN evaluator server child was lost (a GPU server death, or the EA-3 fault that kills it): exit 78, a
// checkpointed stop the runner charges conservatively and never retries automatically (no CPU fallback)
export const EVALUATOR_LOST_EXIT = 78;
class EvaluatorLost extends Error {
  readonly exitCode = EVALUATOR_LOST_EXIT;
}
// the server child of an opened evaluator: official = the GpuPool's server (workerStats()[0].pid); fixture = the EA-3
// stand-in child (main.ts spawns it only for a `lose` fault); null otherwise
const serverPidOf = (ev: Evaluator, standIn: number | null): number | null => {
  if (standIn !== null) return standIn;
  const pool = (ev as unknown as { lab?: { pool?: { workerStats?: () => { pid: number }[] } } }).lab?.pool;
  const pid = ev.kind === 'official' ? pool?.workerStats?.()[0]?.pid : undefined;

  return typeof pid === 'number' && pid > 0 ? pid : null;
};
// the parent pid of a live process (/proc/<pid>/stat field 4, after the parenthesized command), or null
const ppidOf = (pid: number): number | null => {
  try {
    const st = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const rest = st.slice(st.lastIndexOf(')') + 2).split(' ');

    return rest[0] === 'Z' ? null : Number(rest[1]);
  } catch {
    return null;
  }
};

const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const sortKeys = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(sortKeys)
    : x && typeof x === 'object'
      ? Object.fromEntries(Object.keys(x as object).sort().map((k) => [k, sortKeys((x as Record<string, unknown>)[k])]))
      : x;
export const canon = (x: unknown) => JSON.stringify(sortKeys(x)) + '\n';

const arg = (argv: string[], k: string) => {
  const i = argv.indexOf(k);

  return i >= 0 ? argv[i + 1] : undefined;
};

// the fixture door of a composition at a door: one long calm synthetic door per composition, cut prefix-consistently
export const fixtureDoorOf = (books: readonly string[], door: string): PoolDoor => {
  const seed = Number.parseInt(sha(`msd1-a05a-fixture|${books.join('+')}`).slice(0, 8), 16);
  const long = calmFixtureDoor(seed, books, FIXTURE_SESSIONS.D24!);

  return prefixDoorOf(long, FIXTURE_SESSIONS[door]!, `a05a-${door}-${books.join('_')}`);
};

interface JobSpecFile {
  job: Record<string, any>;
  prevSelection: Record<string, any> | null;
  prevSelectionSha256: string | null;
  planSha256: string;
  label: string;
}

export const LABEL_RE = /^(a05a-(?:ea(?:3[rskl])?-)?C(?:19|21|23|24)-SD05-\d\d-(?:seeded|unseeded|plain|confirm)(?:-cpuref)?)-a(\d+)-t(\d+)$/;
// a CPU-reference job (variant cpuref, label suffix -cpuref): no GPU session, so no gate and no GPU-job seconds
export const isCpuRef = (j: Record<string, any>) => j.variant === 'cpuref';
export const gateOf = (j: Record<string, any>) => (isCpuRef(j) ? 0 : GATE_CHARGE);
const scopeOf = () => (process.env.MSD1_A05A_SCOPE ?? 'campaign') as 'acceptance' | 'pilot' | 'campaign';

// the job's schedule, bound by the runner's approval and carried by the spec (review 2: MINI vs full was decided by an
// environment variable on one side and by the matrix bound on the other). The spec's planned bound must be the
// schedule's; MINI on a real backend only under the engineering acceptance's authority scope.
export const scheduleOf = (j: Record<string, any>, backend: string): { schedule: Schedule; version: string } => {
  const name = j.schedule as string;

  if (name !== 'full' && name !== 'mini') throw new Exit(5, `refused spec: schedule ${String(name)} (full|mini, from the approval)`);
  if (name === 'mini' && backend !== 'fixture' && scopeOf() !== 'acceptance')
    throw new Exit(6, 'the MINI schedule runs on a real backend only under the engineering acceptance scope');
  if (j.variant !== undefined && j.variant !== 'cpuref') throw new Exit(5, `refused spec: variant ${String(j.variant)}`);
  if (isCpuRef(j) !== /-cpuref$/.test(String(j.job))) throw new Exit(5, `refused spec: variant / job id ${String(j.job)} disagree`);
  if (backend === 'official' && isCpuRef(j)) throw new Exit(6, 'a CPU-reference job never runs on the official GPU backend');
  if (backend === 'cpu-reference' && !isCpuRef(j)) throw new Exit(6, 'the cpu-reference backend runs only CPU-reference jobs (variant cpuref)');
  const s = SCHEDULES[name];
  const want = plannedBoundOf(s.schedule, j.kind, j.size, j.carriesForwardSliceOf != null, gateOf(j));

  if (j.plannedBound !== want) throw new Exit(5, `refused spec: plannedBound ${String(j.plannedBound)} ≠ the ${name} bound ${want}`);
  return s;
};

const telemetryOf = (backend: string, stateDir: string, outDir: string, T: GuardThresholds): { source: TelemetrySource; slice: boolean } => {
  const proc = process.env.MSD1_A05A_GUARD_PROC ?? '/proc';
  // MSD1_A05A_SLICE_DIR: a directory (tests: a fake cgroup), "own" (the process's own cgroup v2 directory: a fixture job
  // inside a real disposable unit reads the real files) or unset (a real backend: its own cgroup; fixture: no slice)
  const raw = process.env.MSD1_A05A_SLICE_DIR;
  const real = backend !== 'fixture';
  const sliceDir = raw === 'own' ? ownCgroupDir() : (raw ?? (real ? ownCgroupDir() : null));

  if (raw === 'own' && !sliceDir) throw new Exit(6, 'MSD1_A05A_SLICE_DIR=own but no cgroup v2 directory is readable: fail closed');
  if (real || process.env.MSD1_A05A_REQUIRE_SLICE === '1') {
    const P = cgroupAdmission(sliceDir, T);

    if (P.length) throw new Exit(6, `cgroup admission refused (before any door or evaluator): ${P.join('; ')}`);
  }
  return {
    source: new LinuxTelemetry({ proc, cgroupDir: sliceDir, disks: [...new Set([stateDir, outDir])] }),
    slice: Boolean(sliceDir)
  };
};

const latchFile = (stateDir: string) => path.join(stateDir, 'guard-latch.json');

const runJob = async (argv: string[]) => {
  const backend = arg(argv, '--backend');
  const specPath = arg(argv, '--spec');
  const out = arg(argv, '--out');
  const usageF = arg(argv, '--usage');

  if (!backend || !['fixture', 'cpu-reference', 'official'].includes(backend) || !specPath || !out || !usageF)
    throw new Exit(2, 'usage: main.ts job --backend fixture|cpu-reference|official --spec <job.json> --out <result.json> --usage <usage.json>');
  requireEngineRuntime(`MSD1-A05A ${backend} job`);

  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')) as JobSpecFile;
  const j = spec.job;
  const label = LABEL_RE.exec(spec.label);

  if (!label || label[1] !== j.job || !/^[0-9a-f]{64}$/.test(spec.planSha256))
    throw new Exit(5, `refused spec: label ${spec.label} / job ${j.job} / plan`);
  const cutoff = j.cutoff as Cutoff;

  if (!CUTOFFS.includes(cutoff) || DOOR_OF[cutoff] !== j.door) throw new Exit(5, `refused spec: door ${j.door} for ${cutoff}`);
  const books = j.books as string[];
  const stateDir = path.join(path.dirname(path.dirname(path.resolve(specPath))), 'state');
  const outDir = path.dirname(path.resolve(out));

  // a real backend: the owner's authority first (fail closed: nothing is written, opened or read before it)
  if (backend !== 'fixture')
    requireDispatchAuthority({ scope: scopeOf(), job: j.job, door: j.door, gpu: backend === 'official', repoRoot });
  fs.mkdirSync(stateDir, { recursive: true });
  if (fs.existsSync(latchFile(stateDir)))
    throw new GuardStop({
      action: 'hold',
      cause: 'latched',
      why: `an earlier guard hold is latched (${latchFile(stateDir)}); clear it after review (main.ts clear-guard)`,
      warnings: [],
      latched: true
    });

  const thrPath = path.join(repoRoot, THRESHOLDS_FILE);

  if (sha(fs.readFileSync(thrPath)) !== THRESHOLDS_SHA256) throw new Exit(5, `${THRESHOLDS_FILE} is not the frozen version`);
  const T = loadThresholds(thrPath);
  const { schedule, version } = scheduleOf(j, backend);
  const tel = telemetryOf(backend, stateDir, outDir, T);
  const t0 = performance.now();
  let inner: Evaluator | null = null;
  const sp = (where: SafePoint['where'], items: number): SafePoint => ({
    where,
    items,
    evalsDone: inner?.requested ?? 0,
    remainingWriteBytes: REMAINING_WRITE_BYTES[j.kind as 'search' | 'confirmation'],
    checkpointMs: checkpointLatency.lastMs,
    stopRequest: process.env.MT_STOP_FILE && fs.existsSync(process.env.MT_STOP_FILE) ? `stop file ${process.env.MT_STOP_FILE}` : null,
    interference:
      process.env.MSD1_A05A_INTERFERENCE_FILE && fs.existsSync(process.env.MSD1_A05A_INTERFERENCE_FILE)
        ? `explicit platform-interference hold (${fs.readFileSync(process.env.MSD1_A05A_INTERFERENCE_FILE, 'utf8').trim().slice(0, 200)})`
        : null
  });

  // the admission reading: BEFORE the door, any dataset, evaluator or cache (review 2: the cache existed before a
  // critical admission stop). Host and slice only (the device is read once its session is open).
  {
    const admission = new JobGuard(T, tel.source, { sliceExpected: tel.slice, gpuStage: false, declaredVramPeakMiB: DECLARED_VRAM_PEAK_MIB });
    const v = admission.check(sp('job-start', 0));

    if (v.action !== 'continue') {
      fs.appendFileSync(
        path.join(stateDir, 'guard-summary.jsonl'),
        JSON.stringify({ label: spec.label, at: new Date().toISOString(), outcome: `admission ${v.action} ${v.cause}`, ...admission.summary() }) + '\n'
      );
      writeGuardCause(path.join(outDir, 'guard.json'), j.job, v, admission.log);
      if (v.latched) writeGuardCause(latchFile(stateDir), j.job, v, admission.log);
      throw new GuardStop(v);
    }
  }

  // the door
  let door: PoolDoor;
  let doorPin: string;

  if (backend === 'fixture') {
    door = fixtureDoorOf(books, j.door);
    doorPin = poolDoorPin(door);
  } else {
    const cache = process.env.MSD1_A05A_SD03_CACHE;

    if (!cache) throw new Exit(6, `MSD1_A05A_SD03_CACHE (the pinned SD03 door cache) is required for a ${backend} job`);
    const d = await openA05aDoor(
      sd03DoorSource({ root: repoRoot, sd03CacheDir: cache, log: path.join(stateDir, 'doors.jsonl') }),
      j.door,
      books,
      backend === 'official' ? 'official-optimization' : 'cpu-reference'
    );

    door = d.door;
    doorPin = d.pin;
  }

  const codeDigest = process.env.MSD1_A05A_CODE_DIGEST ?? 'unattested-fixture';
  const kind = j.kind as 'search' | 'confirmation';
  const domainArm: Arm = kind === 'search' ? (j.arm as Arm) : 'unseeded';
  const space = new Space(armDomain(books, domainArm), domainArm);
  let session: OfficialGpuSession | null = null;

  if (backend !== 'official') {
    inner = await openInProcessEvaluator({
      kind: backend === 'fixture' ? 'fixture' : 'cpu-reference',
      job: j.job,
      door,
      doorPin,
      cacheRoot: path.join(stateDir, 'cache'),
      codeDigest,
      purpose: process.env.GPU_POLICY_PURPOSE ?? 'parity-test',
      ...(backend === 'cpu-reference' ? { maxFresh: j.plannedBound, authority: { scope: scopeOf(), doorName: j.door, repoRoot } } : {})
    });
  } else {
    // the job identity (openJob) is the scientific identity — job, plan, schedule — never the attempt label, which
    // changes with every try (review 2: a retry would have opened a different official job)
    const o = await openOfficialEvaluator({
      scope: scopeOf() as never,
      job: j.job,
      stage: kind,
      door,
      doorPin,
      doorName: j.door,
      domain: space.domain,
      identity: { job: j.job, plan: spec.planSha256, schedule: version },
      cacheRoot: path.join(stateDir, 'cache'),
      resultsRoot: path.join(stateDir, 'official'),
      resume: true,
      maxFresh: j.plannedBound,
      codeDigest,
      repoRoot
    });

    inner = o.ev;
    session = o.session;
  }

  const guard = new JobGuard(T, tel.source, {
    sliceExpected: tel.slice,
    gpuStage: backend === 'official',
    declaredVramPeakMiB: DECLARED_VRAM_PEAK_MIB
  });

  if (session) (tel.source as LinuxTelemetry).o.vram = nvidiaFreeMiB(session.info.uuid);
  const opened: Evaluator = inner!;
  const gate = (where: SafePoint['where'], items: number) => {
    const v = guard.check(sp(where, items));

    if (v.action !== 'continue') throw new GuardStop(v);
  };
  // fault injection for the integrated crash/guard tests (fixture) and the engineering acceptance's G7 faults (official,
  // ONLY under an authorized scope "acceptance" — never in a pilot or campaign), one-shot per job:
  // MSD1_A05A_TS_FAULT=<job>:<kill|stop|interfere|lose>@<n>[fresh] — after the evaluation call at which the counter
  // reaches <n> (requested items of this attempt; with the suffix `fresh`, FRESH evaluations — the EA-3 counter, review
  // 2): SIGKILL this process (before the call's results are journaled), create the stop / interference request file,
  // or `lose`: SIGKILL the job's OWN evaluator server child (its parent must be this process — never another process),
  // after which the job ends as evaluator-lost (exit 78). The marker records the counter, the value and the target.
  let standIn: number | null = null;
  const fault = ((): ((n: number, fresh: number) => void) | null => {
    const m = /^([^:]+):(kill|stop|interfere|lose)@(\d+)(fresh)?$/.exec(process.env.MSD1_A05A_TS_FAULT ?? '');

    if (!m || m[1] !== j.job) return null;
    if (backend !== 'fixture' && scopeOf() !== 'acceptance') return null;
    if (m[2] === 'lose' && backend === 'cpu-reference') throw new Exit(2, 'a lose fault needs an evaluator server child');
    const marker = path.join(stateDir, `fault-fired-${m[2]}`);

    if (m[2] === 'lose' && backend === 'fixture' && !fs.existsSync(marker)) {
      // the fixture has no server: an owned stand-in child takes its place (killed by the fault, nothing else)
      const c = spawnChild(process.execPath, ['-e', 'setInterval(() => {}, 1e6)'], { stdio: 'ignore' });

      standIn = c.pid ?? null;
      c.unref();
      process.on('exit', () => {
        try {
          if (standIn !== null && ppidOf(standIn) === process.pid) process.kill(standIn, 'SIGKILL');
        } catch {
          /* already gone */
        }
      });
    }
    return (n: number, fresh: number) => {
      const v = m[4] ? fresh : n;

      if (v < Number(m[3]) || fs.existsSync(marker)) return;
      const rec: Record<string, unknown> = { mode: m[2], counter: m[4] ? 'fresh' : 'requested', at: v, requested: n, fresh };

      if (m[2] === 'lose') {
        const pid = serverPidOf(inner!, standIn);
        const parent = pid === null ? null : ppidOf(pid);

        if (pid === null || parent !== process.pid)
          throw new Exit(6, `lose fault refused: target ${String(pid)} is not this job's own server child (parent ${String(parent)})`);
        rec.target = { pid, parent };
        fs.writeFileSync(marker, JSON.stringify(rec) + '\n');
        process.kill(pid, 'SIGKILL');
        throw new EvaluatorLost(`evaluator server child ${pid} lost (EA-3 fault at ${rec.counter} ${v})`);
      }
      fs.writeFileSync(marker, JSON.stringify(rec) + '\n');
      if (m[2] === 'kill') process.kill(process.pid, 'SIGKILL');
      const f = m[2] === 'stop' ? process.env.MT_STOP_FILE : process.env.MSD1_A05A_INTERFERENCE_FILE;

      if (!f) throw new Exit(2, `fault ${m[2]} needs its request file variable`);
      fs.writeFileSync(f, `test fault after ${n} requested\n`);
    };
  })();
  // the guarded evaluator: every evaluation call is a batch boundary (its items are checkpointed before the call)
  const ev: Evaluator = {
    get kind() {
      return opened.kind;
    },
    get door() {
      return opened.door;
    },
    get backend() {
      return opened.backend;
    },
    get requested() {
      return opened.requested;
    },
    set requested(v: number) {
      opened.requested = v;
    },
    get calls() {
      return opened.calls;
    },
    set calls(v: number) {
      opened.calls = v;
    },
    eval: async (items, tag) => {
      gate('batch', items.length);
      let recs: Rec[];

      try {
        recs = await opened.eval(items, tag);
      } catch (e) {
        // a failed call whose server child is gone is an evaluator loss (exit 78), not a generic error
        const pid = serverPidOf(opened, standIn);

        if (pid !== null && ppidOf(pid) === null && !(e instanceof EvaluatorLost))
          throw new EvaluatorLost(`evaluator server child ${pid} lost: ${(e as Error).message}`);
        throw e;
      }
      if (fault) fault(opened.requested, opened.stats().fresh);
      return recs;
    },
    stats: () => opened.stats(),
    requestStop: (r) => opened.requestStop(r),
    close: (r) => opened.close(r)
  };

  let result: Record<string, unknown>;
  const summarize = (outcome: string) =>
    fs.appendFileSync(
      path.join(stateDir, 'guard-summary.jsonl'),
      JSON.stringify({ label: spec.label, at: new Date().toISOString(), outcome, ...guard.summary() }) + '\n'
    );

  try {
    gate('job-start', 0);
    if (kind === 'search') result = await searchJob(spec, space, ev, stateDir, schedule, version, doorPin, codeDigest);
    else result = await confirmationJob(spec, books, ev, stateDir, schedule, version, doorPin, door, backend);
    gate('job-end', 0);
  } catch (e) {
    summarize(e instanceof GuardStop ? `guard ${e.verdict.action} ${e.verdict.cause}` : 'error');
    if (e instanceof GuardStop) {
      writeGuardCause(path.join(outDir, 'guard.json'), j.job, e.verdict, guard.log);
      if (e.verdict.latched) writeGuardCause(latchFile(stateDir), j.job, e.verdict, guard.log);
    }
    await ev.close(e instanceof GuardStop ? `guard ${e.verdict.cause}` : 'error').catch(() => undefined);
    throw e;
  }
  await ev.close('done');
  summarize('done');

  const seconds = Math.max(1, Math.ceil((performance.now() - t0) / 1000));
  // exactly the two units (the runner refuses anything else). Basis: official = the job's wall seconds from before the
  // door opened to the result (conservative GPU-job seconds); fixture = wall seconds standing in for GPU-job seconds.
  // requested = the items this job submitted + the 29 checks of its session's gate (official.ts: 28 parity subjects + 1
  // smoke; review 2: the gate was never charged). A fixture or CPU-reference job runs no GPU gate: the 29 are charged as
  // the reservation's line item and marked simulated, so the ledger's accounting is identical for every backend.
  const submitted = opened.requested;
  const gateCharge = gateOf(j);
  const usage = { requestedEvaluations: submitted + gateCharge, gpuJobSeconds: isCpuRef(j) ? 0 : seconds };

  fs.writeFileSync(out, canon(result));
  fs.writeFileSync(
    path.join(outDir, 'usage-detail.json'),
    canon({
      schema: 'msd1-a05a-usage-detail/1',
      job: j.job,
      backend,
      schedule: version,
      submitted,
      gate: gateCharge,
      gateSimulated: backend !== 'official' && gateCharge > 0,
      requestedEvaluations: usage.requestedEvaluations,
      gpuJobSeconds: usage.gpuJobSeconds,
      cpuWallSeconds: isCpuRef(j) ? seconds : 0,
      // this attempt's evaluator counters (passive): fresh evaluations and cache hits of its submitted items
      fresh: opened.stats().fresh,
      hits: opened.stats().hits,
      gpuJobSecondsBasis: isCpuRef(j)
        ? 'none: a CPU-reference job (its wall seconds are cpuWallSeconds, tracked separately)'
        : backend === 'official'
          ? 'job wall seconds from before the door opened (conservative)'
          : 'wall seconds standing in for GPU-job seconds (no GPU)'
    })
  );
  fs.writeFileSync(usageF, canon(usage));
};

const searchJob = async (
  spec: JobSpecFile,
  space: Space,
  ev: Evaluator,
  stateDir: string,
  schedule: Schedule,
  version: string,
  doorPin: string,
  codeDigest: string
) => {
  const j = spec.job;
  const seeds =
    j.arm === 'seeded'
      ? buildSeedManifest({ repoRoot, cutoff: j.cutoff, composition: j.composition, books: j.books, job: (j.matrixJob as string | undefined) ?? j.job, space })
      : null;
  const manifestSha = seeds ? sha(canon(seeds.manifest)) : null;
  const s = new Search(
    space,
    {
      job: j.job,
      seed: wordsOf(j.seed.hex),
      selectionSeeds: [wordsOf(j.selectionSeeds[0]), wordsOf(j.selectionSeeds[1])],
      schedule,
      seeds: seeds?.candidates ?? [],
      identity: identityOf({ job: j.job, seed: j.seed.hex, doorPin, codeDigest, version, seeds: manifestSha })
    },
    ev,
    path.join(stateDir, 'state.json'),
    path.join(stateDir, 'points.jsonl')
  );
  const r = await s.run();

  return {
    schema: RESULT_SCHEMA.search,
    engine: 'ts',
    job: j.job,
    kind: 'search',
    cutoff: j.cutoff,
    composition: j.composition,
    arm: j.arm,
    schedule: version,
    doorPin,
    seedManifestSha256: manifestSha,
    seeds: seeds ? seeds.candidates.length : 0,
    requested: r.requested,
    calls: r.calls,
    dropped: r.dropped,
    core: r.core,
    coverage: r.coverage,
    centres: rankedOf(j.arm as Arm, r).map((c) => ({ ...c, composition: j.composition }))
  };
};

const confirmationJob = async (
  spec: JobSpecFile,
  books: string[],
  ev: Evaluator,
  stateDir: string,
  schedule: Schedule,
  version: string,
  doorPin: string,
  door: PoolDoor,
  backend: string
) => {
  const j = spec.job;
  const cutoff = j.cutoff as Cutoff;
  const ranked = (j.ranked ?? []) as ConfirmCentre[];

  if (!Array.isArray(j.ranked) || ranked.length === 0) throw new Exit(5, `${j.job}: the spec carries no ranked pool`);
  // the independent recomputation: the runner's Python lists (selection.py) must equal select.ts's
  const pooled = confirmList(ranked, schedule.pooledK);
  const supplementary = j.supplement === false ? [] : armLeaderSupplement(ranked, pooled.map((c) => c.id));
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id).join(',');

  if (ids(pooled) !== ids(j.confirmList ?? []) || ids(supplementary) !== ids(j.supplementList ?? []))
    throw new Exit(5, `${j.job}: the confirmation lists disagree between selection.py and select.ts: blocked`);

  let previous = null;
  const pc = prevCutoff(cutoff);

  if (pc) {
    const entry = spec.prevSelection?.compositions?.[j.composition];
    const prevPooled = (j.previousPooled ?? []) as ConfirmCentre[];

    if (!entry || !Array.isArray(j.previousPooled)) throw new Exit(5, `${j.job}: the previous fold (${pc}) is missing`);
    if (ids(prevPooled) !== (entry.confirmed as string[]).join(','))
      throw new Exit(5, `${j.job}: the previous pooled list differs from the sealed ${pc} selection`);
    let boundary: string;
    let sliceFirst: string;

    if (backend === 'fixture') {
      const prev = fixtureDoorOf(books, DOOR_OF[pc]);

      boundary = prev.dates.at(-1)!;
      sliceFirst = door.dates[prev.dates.length]!;
    } else {
      const f = FOLDS.find((x) => x.cut === pc)!;

      boundary = f.boundary;
      sliceFirst = f.slice[0];
    }
    const qualified = new Set(entry.qualified as string[]);

    previous = previousFoldOf(
      { primary: entry.primary?.id ?? null, pooled: prevPooled.map((c) => ({ id: c.id, arm: c.arm, verdict: { qualified: qualified.has(c.id) } })) },
      prevPooled,
      boundary,
      sliceFirst,
      entry.armPrimaries
    );
  }

  const seeds = (j.confirmationSeeds as string[]).map(wordsOf) as [number[], number[], number[]];
  const c = new Confirmation(
    {
      job: j.job,
      seed: seeds[0],
      confirmationSeeds: seeds,
      schedule,
      identity: identityOf({ job: j.job, ids: ids(pooled), sup: ids(supplementary), prev: spec.prevSelectionSha256, doorPin, version }),
      books,
      ranked,
      pooled,
      supplementary,
      previous,
      spaces: spacesOf((arm) => new Space(armDomain(books, arm), arm))
    },
    ev,
    path.join(stateDir, 'state.json'),
    path.join(stateDir, 'journal.jsonl')
  );
  const o = await c.run(door.dates);
  const outcomes = [...o.pooled, ...o.supplementary.outcomes] as { id: string; evidence: unknown }[];

  return {
    schema: RESULT_SCHEMA.confirmation,
    engine: 'ts',
    job: j.job,
    kind: 'confirmation',
    cutoff,
    composition: j.composition,
    schedule: version,
    doorPin,
    primary: o.primary,
    abstained: o.abstained,
    evidence: Object.fromEntries(outcomes.map((x) => [x.id, x.evidence])),
    previousFold: o.previous ?? null,
    confirmation: o
  };
};

const clearGuard = (argv: string[]) => {
  const dir = arg(argv, '--state-dir');
  const by = arg(argv, '--by');
  const note = arg(argv, '--note');

  if (!dir || !by || !note) throw new Exit(2, 'usage: main.ts clear-guard --state-dir <job>/state --by <who> --note <why>');
  const f = latchFile(dir);

  if (!fs.existsSync(f)) throw new Exit(2, `no latched hold at ${f}`);
  const stamp = new Date().toISOString().replace(/[:.]/g, '');
  const latched = JSON.parse(fs.readFileSync(f, 'utf8'));

  fs.writeFileSync(path.join(dir, `guard-clearance-${stamp}.json`), JSON.stringify({ schema: 'msd1-a05a-guard-clearance/1', by, note, at: new Date().toISOString(), latched }, null, 1) + '\n');
  fs.renameSync(f, path.join(dir, `guard-latch.cleared-${stamp}.json`));
};

export const main = async (argv: string[]) => {
  const [cmd, ...rest] = argv;

  try {
    if (cmd === 'job') await runJob(rest);
    else if (cmd === 'clear-guard') clearGuard(rest);
    else throw new Exit(2, 'usage: main.ts job … | clear-guard …');
    return 0;
  } catch (e) {
    const code = e instanceof Exit ? e.code : e instanceof GuardStop ? e.exitCode : e instanceof AuthorityError ? 6 : ((e as { exitCode?: number }).exitCode ?? 1);

    console.error(`❌ ${(e as Error).message}`);
    return code;
  }
};

// run as the entry module, or when src/gpu-backend/officialRunner.ts imports it after setting argv[1] to this file
// (there import.meta.main is false: a silent no-op would read as success)
if (import.meta.main || path.resolve(process.argv[1] ?? '') === import.meta.filename)
  process.exitCode = await main(process.argv.slice(2));
