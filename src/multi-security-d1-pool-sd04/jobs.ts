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
// logged event time and its full frozen bound. Hard ceilings 40,000,000 requested AND 24 GPU-job hours (brief G4):
// refused at launch against the ledger PLUS the job's bound and planning hours, and enforced DURING the job by a wall
// timer that requests a stop before the GPU-hour ceiling (a stopped job is checkpointed and resumable).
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
  kind: 'start' | 'end';
  job: string;
  stage: string;
  outcome?: string;
  wallSeconds?: number;
  fresh?: number;
  hits?: number;
  requested?: number;
  gateCharge?: number;
  planned?: number;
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

// usage: Σ end walls + requested (fresh + hits + the gate charge); an unpaired start counts to its last event and its bound
export const usage = () => {
  const rows = readLedger();
  let seconds = 0;
  let requested = 0;
  let jobs = 0;
  const open: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;

    if (r.kind !== 'start') continue;
    jobs++;

    const end = rows.slice(i + 1).find((x) => x.kind === 'end' && x.job === r.job);

    if (end) {
      seconds += end.wallSeconds ?? 0;
      requested += (end.requested ?? 0) + (end.gateCharge ?? GATE_CHARGE);
    } else {
      const last = lastEventOf(r.job);

      seconds += last ? Math.max(0, (last - Date.parse(r.t)) / 1000) : 0;
      requested += (r.planned ?? 0) + GATE_CHARGE;
      open.push(r.job);
    }
  }
  return { gpuJobHours: seconds / 3600, requested, jobs, unpaired: open };
};

export const freeBytes = () => {
  const s = fs.statfsSync(repoRoot);

  return Number(s.bavail) * Number(s.bsize);
};

// the launch guard: the refusal text, or null
export const launchRefusal = (
  u: { requested: number; gpuJobHours: number },
  o: { job: string; planned: number; plannedHours: number; diskBytes: number },
  free: number
): string | null => {
  if (u.requested + o.planned + GATE_CHARGE > CEILING_EVALUATIONS)
    return `${o.job}: resource ceiling — ${u.requested} used + ${o.planned + GATE_CHARGE} planned > ${CEILING_EVALUATIONS} requested evaluations`;
  if (u.gpuJobHours + o.plannedHours > CEILING_GPU_JOB_HOURS - STOP_MARGIN_SECONDS / 3600)
    return `${o.job}: resource ceiling — ${u.gpuJobHours.toFixed(3)} GPU-job hours used + ${o.plannedHours.toFixed(3)} planned > ${CEILING_GPU_JOB_HOURS} (less the stop margin)`;
  if (free - o.diskBytes < diskReserveBytes)
    return `${o.job}: disk reserve — ${(free / 1024 ** 3).toFixed(1)} GiB free − ${(o.diskBytes / 1024 ** 3).toFixed(1)} GiB < the 100 GiB reserve`;
  return null;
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

  const end = (outcome: string) =>
    appendLedger({
      t: new Date().toISOString(),
      kind: 'end',
      job: o.job,
      stage: o.stage,
      outcome,
      wallSeconds: Math.round((Date.now() - t0) / 100) / 10,
      fresh: lab?.fresh ?? 0,
      hits: lab?.hits ?? 0,
      requested: (lab?.fresh ?? 0) + (lab?.hits ?? 0),
      gateCharge: GATE_CHARGE
    });

  try {
    const { door, pin } = await openSd04Door(o.door, o.symbols, `${o.stage} job ${o.job}`);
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
    log(`${o.job}: open (${o.door} ${o.symbols.join('+')}, ${rel(session.attestationFile)})`);

    const out = await o.body(lab, { job, door, doorPin: pin, attestation: rel(session.attestationFile), backend });

    await lab.close('job-end');
    end('complete');
    lab = null;
    job.complete({ stage: o.stage });
    job.release('complete');
    return out;
  } catch (error) {
    const why = (error as Error).message.split('\n')[0]!.slice(0, 200);
    const kind = error instanceof StopRequested ? 'stopped' : 'failed';

    await lab?.close(`${kind}: ${why}`).catch(() => undefined);
    end(`${kind}: ${why}`);
    job.release(`${kind}: ${why}`);
    throw error;
  } finally {
    clearInterval(timer);
  }
};

export const jobNameOf = (...parts: string[]) => `sd04-${parts.join('-').replace(/[^A-Za-z0-9_.-]/g, '_')}`;
