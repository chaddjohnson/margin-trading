// MSD1-SD04 official jobs (PROTOCOL.md §10; standard §9.3): SD03's job wrapper (src/multi-security-d1-pool-sd03/jobs.ts)
// with SD04's paths, 5-symbol SUPERSET pool doors, the complete reachable five-book D1 domain of the door and SD04's ledger
// and ceilings. One job = one door = one official session: openJob (records under security-discovery04/results/jobs/<job>,
// state under security-discovery04/cache/jobs/<job>, SD04's shared write-once dataset cache per training door) →
// openOfficialGpuSession (purpose official-optimization; the ACCEPTED Phase 14 record; server/binary/device; capability
// coverage of the job's pool domain; smoke kernel; memory; the attested host path; the pool parity subjects on the job's
// own door) → GpuPool → EvalLab. No CPU fallback: any failure stops the job (`--resume` reruns it; its archive answers).
//
// THE LEDGER (results/ledger.jsonl, append-only): `start` when a job opens (with its frozen upper bound), `end` with its wall
// seconds (open → release), fresh evaluations and archive hits (requested = fresh + hits); the gate's smoke and parity
// subjects are charged on top (PARITY_SUBJECTS + SMOKE per job). An unpaired start (a killed process) counts its job's last
// logged event time and its full frozen bound. Hard ceilings 40,000,000 requested AND 55 GPU-job hours (AM3; 24 h under
// 1.0.0): refused at launch against the ledger PLUS the job's bound and planning hours, and enforced DURING the job by a
// wall timer that requests a stop before the GPU-hour ceiling (a stopped job is checkpointed and resumable).
// AM3 (code amendment A2): every `end` row also carries the job's phase timings (seconds: door = symbol parse + superset
// combine + pin, session = dataset build/load + the official gate, lab = pool + Lab open, body = the job's work,
// close = Lab close + release) and the symbols parsed by the job (timing evidence for the amended sizing rule and the
// per-round drift check; never a selection input). A job may drop its superset dataset after a complete run (the
// storage rule of PROTOCOL-1.1.0.md §6; logged with its sha256 in storage/DATASET_ACTIONS.jsonl).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openOfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab, StopRequested } from '../gpu-backend/lab.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { FEATURE } from '../gpu-backend/layout.ts';
import { type JobContext, JobError, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { type PoolDomain, canonicalPoolDomain, poolDomainHash } from '../d1-pools/genome.ts';
import { topologyOf } from '../d1-pools/topology.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import { CAP_DOMAIN_VERSION } from '../d1-hold-cap/domain.ts';
import { CAP_DAYS } from '../multi-security-d1-pool-sd03/context.ts';
import {
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  EM_POLICY,
  type DoorName,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  STUDY_ID,
  SUPERSET_SIZE,
  cacheDir,
  datasetCacheOf,
  diskReserveBytes,
  execution,
  log,
  repoRoot,
  resultsDir,
  sd04Dir
} from './context.ts';
import { admit } from './enumerate.ts';
import { openSd04Door } from './doors.ts';
import { codeDigest, rel } from './records.ts';

export const PARITY_SUBJECTS = 28;
export const SMOKE = 1;
export const GATE_CHARGE = PARITY_SUBJECTS + SMOKE;
export const ledgerFile = path.join(resultsDir, 'ledger.jsonl');
export const STOP_MARGIN_SECONDS = 120; // the in-job wall timer stops a job this long before the GPU-hour ceiling
// storage estimates for the launch guard (AM3): the pilot's raw job archives measured 3,871–4,213 bytes per evaluation
// (storage/JOB_ACTIONS.jsonl); a superset dataset measured 89 MB (D19, 1,006 sessions) and 197 MB (D24, 2,264 sessions)
export const ARCHIVE_BYTES_PER_EVAL = 6144;
export const datasetBytesOf = (door: DoorName) =>
  100_000 * ({ D19: 1006, D21: 1511, D23: 2012, D24: 2264 } as const)[door];
export const datasetActionsFile = path.join(sd04Dir, 'storage', 'DATASET_ACTIONS.jsonl');

// the complete reachable domain of a superset door: every book of the door searchable over every D1 family, both gates and
// both activations; per book the emergency OFF or the fixed policy, the cap OFF or any SD03 value; no cooldown
export const domainOf = (symbols: readonly string[]): PoolDomain => {
  const syms = admit(symbols);
  const books: Record<string, unknown> = {};
  const em: Record<string, unknown> = {};
  const cap: Record<string, unknown> = {};

  for (const s of syms) {
    const b = `D1:${s}`;

    books[b] = {
      mode: 'search',
      families: ['A', 'B', 'C', 'D'],
      gates: [false, true],
      activations: ['entry-day', 'next-session']
    };
    em[b] = {
      mode: 'search',
      allowOff: true,
      families: [EM_POLICY.family],
      tBps: { min: EM_POLICY.tBps, max: EM_POLICY.tBps, step: 25 },
      n: { min: EM_POLICY.n, max: EM_POLICY.n, step: 1 },
      rBps: { min: EM_POLICY.rBps, max: EM_POLICY.rBps, step: 50 }
    };
    cap[b] = { mode: 'search', allowOff: true, days: [...CAP_DAYS] };
  }
  return canonicalPoolDomain({
    version: 1,
    topology: topologyOf(syms),
    books,
    emergency: { version: 1, books: em },
    cap: { version: CAP_DOMAIN_VERSION, books: cap }
  } as never);
};

// ----- the ledger -----

export interface LedgerRow {
  t: string;
  kind: 'start' | 'end' | 'note';
  job: string;
  stage: string;
  outcome?: string;
  wallSeconds?: number;
  fresh?: number;
  hits?: number;
  requested?: number;
  gateCharge?: number;
  planned?: number;
  phases?: { door: number; session: number; lab: number; body: number; close: number };
  parsed?: string[];
}
export const readLedger = (): LedgerRow[] =>
  fs.existsSync(ledgerFile)
    ? fs
        .readFileSync(ledgerFile, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as LedgerRow)
    : [];
const appendLedger = (r: LedgerRow) => {
  fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
  fs.appendFileSync(ledgerFile, `${JSON.stringify(r)}\n`);
};

const lastEventOf = (job: string): number | null => {
  const dir = path.join(cacheDir, 'jobs', job);

  if (!fs.existsSync(dir)) return null;

  let last = 0;

  for (const f of fs.readdirSync(dir)) {
    const st = fs.statSync(path.join(dir, f));

    if (st.isFile()) last = Math.max(last, st.mtimeMs);
  }
  return last || null;
};

// usage: Σ end walls + requested (fresh + hits + the gate charge). A start pairs only with an end of the same job that comes
// BEFORE that job's next start (A2, review finding 1): a start superseded by a later start of the same job (a killed run
// that was resumed) is charged its wall time up to that next start and its planned bound; the last start without an end
// is unpaired (open) and counts to its last event and its bound.
export const usage = (
  rows: readonly LedgerRow[] = readLedger(),
  lastEvent: (job: string) => number | null = lastEventOf
) => {
  let seconds = 0;
  let requested = 0;
  let jobs = 0;
  const open: string[] = [];
  const superseded: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;

    if (r.kind !== 'start') continue;
    jobs++;

    const next = rows.slice(i + 1).find((x) => x.job === r.job && (x.kind === 'start' || x.kind === 'end'));

    if (next?.kind === 'end') {
      seconds += next.wallSeconds ?? 0;
      requested += (next.requested ?? 0) + (next.gateCharge ?? GATE_CHARGE);
    } else if (next?.kind === 'start') {
      seconds += Math.max(0, (Date.parse(next.t) - Date.parse(r.t)) / 1000);
      requested += (r.planned ?? 0) + GATE_CHARGE;
      superseded.push(r.job);
    } else {
      const last = lastEvent(r.job);

      seconds += last ? Math.max(0, (last - Date.parse(r.t)) / 1000) : 0;
      requested += (r.planned ?? 0) + GATE_CHARGE;
      open.push(r.job);
    }
  }
  return { gpuJobHours: seconds / 3600, requested, jobs, unpaired: open, superseded };
};

export const freeBytes = () => {
  const s = fs.statfsSync(repoRoot);

  return Number(s.bavail) * Number(s.bsize);
};

// the launch guard: the refusal text, or null. Every comparison refuses on a non-finite value (A2, review finding 2).
const finite = (...xs: number[]) => xs.every((x) => Number.isFinite(x) && x >= 0);
export const launchRefusal = (
  u: { requested: number; gpuJobHours: number },
  o: { job: string; planned: number; plannedHours: number; diskBytes: number },
  free: number
): string | null => {
  if (!finite(u.requested, u.gpuJobHours, o.planned, o.plannedHours, o.diskBytes, free) || !Number.isInteger(o.planned))
    return `${o.job}: a non-finite or negative budget input (used ${u.requested} / ${u.gpuJobHours} h; planned ${o.planned} / ${o.plannedHours} h; disk ${o.diskBytes}; free ${free})`;
  if (!(u.requested + o.planned + GATE_CHARGE <= CEILING_EVALUATIONS))
    return `${o.job}: resource ceiling — ${u.requested} used + ${o.planned + GATE_CHARGE} planned > ${CEILING_EVALUATIONS} requested evaluations`;
  if (!(u.gpuJobHours + o.plannedHours <= CEILING_GPU_JOB_HOURS - STOP_MARGIN_SECONDS / 3600))
    return `${o.job}: resource ceiling — ${u.gpuJobHours.toFixed(3)} GPU-job hours used + ${o.plannedHours.toFixed(3)} planned > ${CEILING_GPU_JOB_HOURS} (less the stop margin)`;
  if (!(free - o.diskBytes >= diskReserveBytes))
    return `${o.job}: disk reserve — ${(free / 1024 ** 3).toFixed(1)} GiB free − ${(o.diskBytes / 1024 ** 3).toFixed(1)} GiB < the 100 GiB reserve`;
  return null;
};

export const sha256OfFile = (f: string) => {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(f, 'r');
  const buf = Buffer.alloc(1 << 22);

  try {
    for (;;) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);

      if (!n) break;
      h.update(buf.subarray(0, n));
    }
  } finally {
    fs.closeSync(fd);
  }
  return h.digest('hex');
};

// the AM3 storage rule: a complete job's superset dataset (reproducible byte-identically from SD03's pinned prefix files;
// the next job on the door rebuilds it and its attestation records the dataset sha256) is removed, logged with its sha256
export const dropDatasetOf = (d: DoorName, doorName: string, job: string, action = 'remove-after-job') => {
  const dir = datasetCacheOf(d);

  for (const ext of ['.gb3ds', '.gb3ds.json']) {
    const f = path.join(dir, `${doorName}${ext}`);

    if (!fs.existsSync(f)) continue;

    const bytes = fs.statSync(f).size;
    const sha256 = sha256OfFile(f);

    fs.rmSync(f);
    fs.mkdirSync(path.dirname(datasetActionsFile), { recursive: true });
    fs.appendFileSync(
      datasetActionsFile,
      `${JSON.stringify({ t: new Date().toISOString(), action, job, door: d, file: rel(f), bytes, sha256 })}\n`
    );
  }
};

export interface JobSpec<T> {
  stage: string;
  job: string;
  resume: boolean;
  definition: Record<string, unknown>; // the job identity's definition (frozen inputs; never a time or a result)
  door: DoorName;
  symbols: readonly string[]; // the superset door's symbols (5, SD03 order)
  planned: number; // the job's frozen upper bound of requested evaluations (EvalLab maxFresh)
  plannedHours: number;
  diskBytes: number;
  stopAfterFresh?: number; // the pilot's interruption test only (a requested stop after this many fresh evaluations)
  dropDataset?: boolean; // AM3 storage rule: remove the superset dataset after a complete run (rebuilt byte-identically)
  body: (
    lab: EvalLab,
    ctx: { job: JobContext; door: PoolDoor; doorPin: string; attestation: string; backend: string }
  ) => Promise<T>;
}

export const withSd4Job = async <T>(o: JobSpec<T>): Promise<T> => {
  requireStandardAdoption(sd04Dir, { repoRoot });
  if (o.symbols.length !== SUPERSET_SIZE)
    throw new Error(`${o.job}: a job runs on a ${SUPERSET_SIZE}-symbol superset door`);

  const u0 = usage();
  const refusal = launchRefusal(u0, o, freeBytes());

  if (refusal) throw new Error(refusal);
  if (u0.unpaired.length && !(o.resume && u0.unpaired.length === 1 && u0.unpaired[0] === o.job))
    throw new Error(`${o.job}: unpaired job(s) in the ledger (${u0.unpaired.join(', ')}): resume or close them first`);

  const domain = domainOf(o.symbols);
  let job: JobContext;

  try {
    job = openJob({
      study: STUDY_ID,
      job: o.job,
      resume: o.resume,
      identity: {
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        stage: o.stage,
        ...o.definition,
        domain: poolDomainHash(domain)
      },
      purpose: 'official-optimization',
      cacheRoot: cacheDir,
      resultsRoot: resultsDir,
      datasetCache: { shared: datasetCacheOf(o.door) }
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  const t0 = Date.now();
  let lab: EvalLab | null = null;
  let pool: GpuPool | null = null;
  const wallBudget = (CEILING_GPU_JOB_HOURS * 3600 - STOP_MARGIN_SECONDS - u0.gpuJobHours * 3600) * 1000;
  const timer = setInterval(() => {
    if (Date.now() - t0 > wallBudget) pool?.requestStop('the GPU-job-hour ceiling (less the stop margin) is reached');
  }, 5000);

  timer.unref();
  appendLedger({ t: new Date(t0).toISOString(), kind: 'start', job: o.job, stage: o.stage, planned: o.planned });

  const mark: Record<string, number> = { t0 };
  let parsed: string[] = [];
  let fresh = 0;
  let hits = 0;
  const sec = (a: string, b: string) =>
    mark[a] !== undefined && mark[b] !== undefined ? Math.round(mark[b]! - mark[a]!) / 1000 : 0;
  let ended = false;
  let released = false;
  const end = (outcome: string) => {
    if (ended) {
      appendLedger({
        t: new Date().toISOString(),
        kind: 'note',
        job: o.job,
        stage: o.stage,
        outcome: `post-end: ${outcome}`
      });
      return;
    }
    ended = true;
    mark.end = Date.now();
    appendLedger({
      t: new Date().toISOString(),
      kind: 'end',
      job: o.job,
      stage: o.stage,
      outcome,
      wallSeconds: Math.round((mark.end - t0) / 100) / 10,
      fresh,
      hits,
      requested: fresh + hits,
      gateCharge: GATE_CHARGE,
      phases: {
        door: sec('t0', 'door'),
        session: sec('door', 'session'),
        lab: sec('session', 'lab'),
        body: sec('lab', 'body'),
        close: sec(mark.body !== undefined ? 'body' : mark.lab !== undefined ? 'lab' : 't0', 'end')
      },
      parsed
    });
  };
  const counts = () => {
    fresh = lab?.fresh ?? fresh;
    hits = lab?.hits ?? hits;
  };

  try {
    const opened = await openSd04Door(o.door, o.symbols, `${o.stage} job ${o.job}`);
    const { door, pin } = opened;

    parsed = opened.parsed;
    mark.door = Date.now();
    const features = d1PoolDomain(domain, { risk: true });

    if ((features.features & FEATURE.D1_HOLD_CAP) === 0n) throw new Error(`${o.job}: the domain lacks the cap feature`);
    if ((features.features & FEATURE.D1_CAP_COOLDOWN) !== 0n)
      throw new Error(`${o.job}: the domain reaches a cooldown`);

    const session = await openOfficialGpuSession({
      study: STUDY_ID,
      job,
      purpose: 'official-optimization',
      door,
      domain: features,
      poolDomain: domain,
      plannedBatch: execution.batchSize,
      hostWorkers: execution.hostWorkers
    });

    mark.session = Date.now();
    pool = new GpuPool({
      door,
      session,
      ...poolFilesOf(job),
      batchSize: execution.batchSize,
      lingerMs: execution.lingerMs,
      domainFeatures: features.features,
      log: (s) => job.log(s)
    });

    const backend = `gpu:${session.info.uuid}:${session.attestation.binary.sha256.slice(0, 16)}:${compatManifest().digest.slice(0, 16)}`;

    lab = new EvalLab({
      ...labOptionsOf(job),
      door: door.name,
      doorPin: pin,
      purpose: 'official-optimization',
      pool,
      backend,
      codeDigest: codeDigest(),
      maxFresh: o.planned,
      ...(o.stopAfterFresh !== undefined ? { stopAfterFresh: o.stopAfterFresh } : {}),
      log: (s) => job.log(s)
    });
    await lab.open();
    mark.lab = Date.now();
    log(`${o.job}: open (${o.door} ${o.symbols.join('+')}, ${rel(session.attestationFile)})`);

    const out = await o.body(lab, { job, door, doorPin: pin, attestation: rel(session.attestationFile), backend });

    mark.body = Date.now();
    counts();
    await lab.close('job-end');
    end('complete');
    lab = null;
    job.complete({ stage: o.stage });
    job.release('complete');
    released = true;
    if (o.dropDataset) dropDatasetOf(o.door, door.name, o.job);
    return out;
  } catch (error) {
    const why = (error as Error).message.split('\n')[0]!.slice(0, 200);
    const kind = error instanceof StopRequested ? 'stopped' : 'failed';

    counts();
    await lab?.close(`${kind}: ${why}`).catch(() => undefined);
    const after = ended;

    end(`${kind}: ${why}`);
    if (!after) job.release(`${kind}: ${why}`);
    else if (!released)
      try {
        job.release(`post-complete ${kind}: ${why}`);
      } catch {
        /* the job is complete and its record sealed; the original error is re-thrown */
      }
    throw error;
  } finally {
    clearInterval(timer);
  }
};

export const jobNameOf = (...parts: string[]) => `sd04-${parts.join('-').replace(/[^A-Za-z0-9_.-]/g, '_')}`;
