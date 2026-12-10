// MSD1-SD03 official jobs (PROTOCOL.md §9; standard §9.3): A04's job wrapper (src/multi-security-d1-pool-a04/jobs.ts) with
// SD03's paths, one-symbol pinned doors, the complete one-book D1 domain and the study ledger. Every official evaluation
// runs in an isolated job (src/gpu-jobs/jobs.ts openJob; records under security-discovery03/results/jobs/<job>, state under
// security-discovery03/cache/jobs/<job>; SD03's own shared write-once dataset cache) through the single official gate
// openOfficialGpuSession (purpose official-optimization; the ACCEPTED Phase 14 record; server/binary/device; capability
// coverage of the job's reachable pool domain; smoke kernel; memory; the attested host path; the precommitted pool parity
// subjects on the job's own door) → GpuPool → EvalLab (archive bound to study, job, door, door pin, code digest and
// backend). No CPU fallback: any failure stops the job (checkpointed; `--resume` reruns it and reads its archive back).
//
// THE LEDGER (results/ledger.jsonl, append-only): a `start` row when a job opens and an `end` row (complete / failed /
// stopped) with its wall seconds (open → release: the GPU-job hours of standard §6), fresh evaluations and archive hits
// (requested = fresh + hits, the canonical count). The ceilings (40 GPU-job hours, 220 M requested) are checked before
// every job against the ledger PLUS the job's frozen upper bounds; an unpaired start (a killed process) counts its job's
// last logged event time (cache/jobs/<job>) — accounting.ts.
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
import {
  CAP_DAYS,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  EM_POLICY,
  type DoorName,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  STUDY_ID,
  type Sym,
  cacheDir,
  datasetCacheDir,
  diskReserveBytes,
  execution,
  log,
  repoRoot,
  resultsDir,
  sd03Dir
} from './context.ts';
import { openSd3Door } from './doors.ts';
import { codeDigest, rel } from './records.ts';
import { sd3Lab } from './adapter.ts';

export const PARITY_SUBJECTS = 28;
export const SMOKE = 1;
export const ledgerFile = path.join(resultsDir, 'ledger.jsonl');
export const jobsResults = resultsDir;
export const jobsCache = cacheDir;

// the complete reachable domain of a one-book SD03 job: every D1 family, both gates, both activations; the cap searchable
// over OFF and the ten values; the emergency OFF or the fixed policy; no cooldown
export const domainOf = (sym: Sym): PoolDomain => {
  const topology = topologyOf([sym]);
  const book = `D1:${sym}`;

  return canonicalPoolDomain({
    version: 1,
    topology,
    books: {
      [book]: {
        mode: 'search',
        families: ['A', 'B', 'C', 'D'],
        gates: [false, true],
        activations: ['entry-day', 'next-session']
      }
    },
    emergency: {
      version: 1,
      books: {
        [book]: {
          mode: 'search',
          allowOff: true,
          families: [EM_POLICY.family],
          tBps: { min: EM_POLICY.tBps, max: EM_POLICY.tBps, step: 25 },
          n: { min: EM_POLICY.n, max: EM_POLICY.n, step: 1 },
          rBps: { min: EM_POLICY.rBps, max: EM_POLICY.rBps, step: 50 }
        }
      }
    },
    cap: { version: CAP_DOMAIN_VERSION, books: { [book]: { mode: 'search', allowOff: true, days: [...CAP_DAYS] } } }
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

// the last event time of a job (its own log), for an unpaired start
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

export const usage = () => {
  const rows = readLedger();
  let seconds = 0;
  let requested = 0;
  const open: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;

    if (r.kind !== 'start') continue;

    const end = rows.slice(i + 1).find((x) => x.kind === 'end' && x.job === r.job);

    if (end) {
      seconds += end.wallSeconds ?? 0;
      requested += end.requested ?? 0;
    } else {
      const last = lastEventOf(r.job);

      seconds += last ? Math.max(0, (last - Date.parse(r.t)) / 1000) : 0;
      requested += r.planned ?? 0; // conservative: an interrupted job counts its frozen bound
      open.push(r.job);
    }
  }
  return { gpuJobHours: seconds / 3600, requested, unpaired: open };
};

const freeBytes = () => {
  const s = fs.statfsSync(repoRoot);

  return Number(s.bavail) * Number(s.bsize);
};

// ----- one official job -----

export interface Sd3JobSpec<T> {
  stage: string;
  job: string;
  resume: boolean;
  definition: Record<string, unknown>; // the job identity's definition (frozen inputs; never a time or a result)
  symbol: Sym;
  door: DoorName;
  planned: number; // the job's frozen upper bound of requested evaluations (maxFresh)
  plannedHours: number; // the job's planning estimate (the launch guard)
  diskBytes: number; // the job's archive estimate (the launch guard)
  body: (
    lab: EvalLab,
    ctx: { job: JobContext; door: PoolDoor; doorPin: string; attestation: string; backend: string; raw: EvalLab }
  ) => Promise<T>;
}

// the launch guard (PROTOCOL.md §7: the hard ceilings, cumulative from the pilot, against the ledger PLUS the job's frozen
// evaluation bound and planning hours; the disk reserve after its archive estimate): the refusal text, or null
export const launchRefusal = (
  u: { requested: number; gpuJobHours: number },
  o: { job: string; planned: number; plannedHours: number; diskBytes: number },
  free: number
): string | null => {
  if (u.requested + o.planned + PARITY_SUBJECTS + SMOKE > CEILING_EVALUATIONS)
    return `${o.job}: resource ceiling — ${u.requested} used + ${o.planned} planned > ${CEILING_EVALUATIONS} requested evaluations`;
  if (u.gpuJobHours + o.plannedHours > CEILING_GPU_JOB_HOURS)
    return `${o.job}: resource ceiling — ${u.gpuJobHours.toFixed(2)} GPU-job hours used + ${o.plannedHours.toFixed(2)} planned > ${CEILING_GPU_JOB_HOURS}`;
  if (free - o.diskBytes < diskReserveBytes)
    return `${o.job}: disk reserve — ${(free / 1024 ** 3).toFixed(1)} GiB free − ${(o.diskBytes / 1024 ** 3).toFixed(1)} GiB < the 100 GiB reserve`;
  return null;
};

export const withSd3Job = async <T>(o: Sd3JobSpec<T>): Promise<T> => {
  requireStandardAdoption(sd03Dir, { repoRoot });

  const refusal = launchRefusal(usage(), o, freeBytes());

  if (refusal) throw new Error(refusal);

  const domain = domainOf(o.symbol);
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
      datasetCache: { shared: datasetCacheDir }
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  const t0 = Date.now();
  let lab: EvalLab | null = null;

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
      requested: (lab?.fresh ?? 0) + (lab?.hits ?? 0)
    });

  try {
    const { door, pin } = await openSd3Door(o.symbol, o.door, `${o.stage} job ${o.job}`);
    const features = d1PoolDomain(domain, { risk: true });

    if ((features.features & FEATURE.D1_HOLD_CAP) === 0n) throw new Error(`${o.job}: the domain lacks the cap feature`);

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
    const pool = new GpuPool({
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
      log: (s) => job.log(s)
    });
    await lab.open();
    log(`${o.job}: open (${o.symbol} ${o.door}, ${rel(session.attestationFile)})`);

    const out = await o.body(sd3Lab(lab, o.symbol), {
      job,
      door,
      doorPin: pin,
      attestation: rel(session.attestationFile),
      backend,
      raw: lab
    });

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
  }
};

export const jobNameOf = (...parts: string[]) => `sd03-${parts.join('-').replace(/[^A-Za-z0-9_.-]/g, '_')}`;
