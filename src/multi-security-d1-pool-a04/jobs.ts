// MSD1-A04 official jobs (PROTOCOL.md §8; standard §9.3): A03's job wrapper with A04's paths and a cap-reaching domain.
// Every official evaluation runs in an isolated job (src/gpu-jobs/jobs.ts openJob; records under
// assignment04/results/jobs/<job>, state under assignment04/cache/jobs/<job>; the pool-dataset exports are A03's shared
// write-once cache, READ-ONLY here) through the single official gate openOfficialGpuSession (purpose
// official-optimization, the ACCEPTED record in force — GPU Phase 13, the only record whose poolCapability declares the
// unconditional maximum hold; a cap-reaching domain is refused under any other —, server/binary/device, capability
// coverage of the job's reachable pool domain, smoke kernel, memory, the attested host path and the precommitted pool
// parity subjects on the job's own door) → GpuPool (receipts, conservation, CPU-scored = 0) → EvalLab (archive bound to
// study, job, door, door pin, code digest and backend). No CPU fallback: any failure stops the job (checkpointed;
// `--resume` reruns the same job and reads its archive back).
import fs from 'node:fs';
import path from 'node:path';
import { openOfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab } from '../gpu-backend/lab.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { FEATURE } from '../gpu-backend/layout.ts';
import { StopRequested } from '../growth140-vgt-s8m/pool.ts';
import { type JobContext, JobError, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { type PoolDomain, canonicalPoolDomain, poolDomainHash } from '../d1-pools/genome.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { bookIdsOf } from '../d1-pools/topology.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import { CAP_DOMAIN_VERSION } from '../d1-hold-cap/domain.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { assertWithinCap } from '../multi-security-d1-pool-a03/candidates.ts';
import { poolDomainOf as a03PoolDomainOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { openA04PoolDoor, type A04Door } from './doors.ts';
import {
  CEILING_EVALUATIONS,
  GRID,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  STUDY_ID,
  a04Cache,
  a04Dir,
  a04Results,
  datasetCacheDir,
  doorNameOf,
  execution,
  repoRoot
} from './context.ts';
import { codeDigestA04, ledgerUsed, rel } from './records.ts';

export const PARITY_SUBJECTS = 28; // the gate's precommitted pool parity subjects (2 × 14) per job
export const SMOKE = 1;

// the reachable pool domain of a job: A03's (every topology book searchable over exactly the structures of the job's
// centres; emergency OFF) plus, when the job evaluates capped arms, every book's cap searchable over OFF and the grid
// (the common and single-book arms and their instrument draws all lie in it)
export const poolDomainOf = (
  topology: PoolTopology,
  centres: readonly { symbol: string; cfg: Cfg }[],
  capped: boolean
): PoolDomain => {
  const d = a03PoolDomainOf(topology, centres);

  if (!capped) return d;
  return canonicalPoolDomain({
    ...d,
    cap: {
      version: CAP_DOMAIN_VERSION,
      books: Object.fromEntries(
        bookIdsOf(topology).map((b) => [b, { mode: 'search' as const, allowOff: true, days: [...GRID] }])
      )
    }
  });
};

// A03's exports are reused READ-ONLY: a job whose door has no export there is refused (it would write into A03's cache)
export const datasetFileOf = (door: A04Door, symbols: readonly string[]) =>
  path.join(datasetCacheDir, `${doorNameOf(door, symbols).replace(/[^A-Za-z0-9_.-]/g, '_')}.gb3ds`);
export const assertExported = (door: A04Door, symbols: readonly string[]) => {
  const f = datasetFileOf(door, symbols);

  if (!fs.existsSync(f) || !fs.existsSync(`${f}.json`))
    throw new Error(`${rel(f)}: no A03 export for ${doorNameOf(door, symbols)} (A04 never writes into A03's cache)`);
  return f;
};

export interface A04JobSpec<T> {
  stage: string;
  job: string;
  resume: boolean;
  definition: Record<string, unknown>; // the job identity's definition (frozen inputs; never a time or a result)
  symbols: string[];
  door: A04Door;
  domain: PoolDomain;
  planned: number; // the job's frozen upper bound of requested evaluations (maxFresh)
  stopAfterFresh?: number; // P0-DET's graceful-interruption test only
  batchSize?: number; // P0-DET's interruption jobs only; results never depend on it
  body: (
    lab: EvalLab,
    ctx: {
      job: JobContext;
      door: PoolDoor;
      doorPin: string;
      attestation: string;
      backend: string;
      paritySubjects: number;
    }
  ) => Promise<T>;
}

export const withA04Job = async <T>(o: A04JobSpec<T>): Promise<T> => {
  requireStandardAdoption(a04Dir, { repoRoot }); // A04's own continuation adoption (preflight) before anything opens
  assertWithinCap({ symbols: o.symbols });
  if (o.domain.topology.books.map((b) => b.symbol).join() !== o.symbols.join())
    throw new Error(`${o.job}: the domain's books are not the job's symbols`);
  assertExported(o.door, o.symbols);

  const used = ledgerUsed();

  if (!o.resume && used + o.planned + PARITY_SUBJECTS + SMOKE > CEILING_EVALUATIONS)
    throw new Error(`${o.job}: ${o.planned} planned would exceed the ${CEILING_EVALUATIONS} ceiling (used ${used})`);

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
        domain: poolDomainHash(o.domain)
      },
      purpose: 'official-optimization',
      cacheRoot: a04Cache,
      resultsRoot: a04Results,
      datasetCache: { shared: datasetCacheDir }
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  let lab: EvalLab | null = null;

  try {
    const { door, pin } = await openA04PoolDoor(o.symbols, o.door, `${o.stage} job ${o.job}`);
    const domain = d1PoolDomain(o.domain, { risk: true });

    if (o.domain.cap && (domain.features & FEATURE.D1_HOLD_CAP) === 0n)
      throw new Error(`${o.job}: a capped domain without the cap feature bit`);

    const session = await openOfficialGpuSession({
      study: STUDY_ID,
      job,
      purpose: 'official-optimization',
      door,
      domain,
      poolDomain: o.domain,
      plannedBatch: o.batchSize ?? execution.batchSize,
      hostWorkers: execution.hostWorkers
    });
    const paritySubjects = session.attestation.parity.subjects;
    const pool = new GpuPool({
      door,
      session,
      ...poolFilesOf(job),
      batchSize: o.batchSize ?? execution.batchSize,
      lingerMs: execution.lingerMs,
      domainFeatures: domain.features,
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
      codeDigest: codeDigestA04(),
      maxFresh: o.planned,
      stopAfterFresh: o.stopAfterFresh,
      log: (s) => job.log(s)
    });
    await lab.open();

    const out = await o.body(lab, {
      job,
      door,
      doorPin: pin,
      attestation: rel(session.attestationFile),
      backend,
      paritySubjects
    });

    await lab.close('job-end');
    lab = null;
    job.complete({ stage: o.stage });
    job.release('complete');
    return out;
  } catch (error) {
    const why = (error as Error).message.split('\n')[0]!.slice(0, 200);

    await lab?.close(error instanceof StopRequested ? `stopped: ${why}` : `failed: ${why}`).catch(() => undefined);
    job.release(`${error instanceof StopRequested ? 'stopped' : 'failed'}: ${why}`);
    throw error;
  }
};

export const jobNameOf = (stage: string, key: string, door: string, suffix = '') =>
  `a04-${stage}-${key.replace(/\+/g, '.').replace(/[^A-Za-z0-9_.-]/g, '_')}-${door}${suffix}`;

export { a04Results };
