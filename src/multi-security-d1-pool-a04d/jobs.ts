// MSD1-A04D official jobs (PROTOCOL.md §8; standard §9.3): A04's job wrapper with A04D's paths and a cap- AND
// cooldown-reaching domain. Every official evaluation runs in an isolated job (src/gpu-jobs/jobs.ts openJob; records under
// assignment04d/results/jobs/<job>, state under assignment04d/cache/jobs/<job>) through the single official gate
// openOfficialGpuSession (purpose official-optimization; the ACCEPTED record in force — GPU Phase 14, the only record whose
// poolCapability declares the post-cap reentry cooldown (capCooldown) beside the hold cap; a cooldown-reaching domain is
// refused under any other —; server/binary/device; capability coverage of the job's reachable pool domain; smoke kernel;
// memory; the attested host path and the precommitted pool parity subjects on the job's own door) → GpuPool (receipts,
// conservation, CPU-scored = 0) → EvalLab (archive bound to study, job, door, door pin, code digest and backend). No CPU
// fallback: any failure stops the job (checkpointed; `--resume` reruns the same job and reads its archive back).
// Datasets: A03's write-once exports of D21, D23, D24 are READ-ONLY (a missing export refuses the job); the D19 pool doors
// are exported once into A04D's own write-once cache (assignment04d/cache/datasets).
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
import { COOLDOWN_DOMAIN_VERSION } from '../d1-cap-cooldown/domain.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { poolDomainOf as a03PoolDomainOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { openA04DPoolDoor } from './doors.ts';
import { admitSymbolsA04D } from './population.ts';
import {
  CAP_GRID,
  CD_GRID,
  CEILING_EVALUATIONS,
  type FoldDoor,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  STUDY_ID,
  a03DatasetCacheDir,
  a04dCache,
  a04dDir,
  a04dResults,
  d19DatasetCacheDir,
  doorNameOf,
  execution,
  repoRoot
} from './context.ts';
import { codeDigestA04D, ledgerUsed, rel } from './records.ts';

export const PARITY_SUBJECTS = 28; // the gate's precommitted pool parity subjects (2 × 14) per job
export const SMOKE = 1;

// the reachable pool domain of a job: A03's (every topology book searchable over exactly the structures of the job's
// centres; emergency OFF) plus every book's cap searchable over OFF and the A04D cap grid and every book's cooldown
// searchable over OFF and the A04D cooldown grid (conditional on the book's cap): every A, B and C arm, chronology arm and
// instrument draw lies in it
export const poolDomainOfA04D = (topology: PoolTopology, centres: readonly { symbol: string; cfg: Cfg }[]): PoolDomain => {
  const d = a03PoolDomainOf(topology, centres);
  const ids = bookIdsOf(topology);

  return canonicalPoolDomain({
    ...d,
    cap: { version: CAP_DOMAIN_VERSION, books: Object.fromEntries(ids.map((b) => [b, { mode: 'search' as const, allowOff: true, days: [...CAP_GRID] }])) },
    cooldown: {
      version: COOLDOWN_DOMAIN_VERSION,
      books: Object.fromEntries(ids.map((b) => [b, { mode: 'search' as const, allowOff: true, sessions: [...CD_GRID] }]))
    }
  });
};

export const datasetDirOf = (door: FoldDoor) => (door === 'D19' ? d19DatasetCacheDir : a03DatasetCacheDir);
export const datasetFileOf = (door: FoldDoor, symbols: readonly string[]) =>
  path.join(datasetDirOf(door), `${doorNameOf(door, symbols).replace(/[^A-Za-z0-9_.-]/g, '_')}.gb3ds`);
// A03's exports are READ-ONLY: a D21/D23/D24 job whose door has no export there is refused (never written into A03's cache)
export const assertExportedA03 = (door: FoldDoor, symbols: readonly string[]) => {
  if (door === 'D19') return null;

  const f = datasetFileOf(door, symbols);

  if (!fs.existsSync(f) || !fs.existsSync(`${f}.json`))
    throw new Error(`${rel(f)}: no A03 export for ${doorNameOf(door, symbols)} (A04D never writes into A03's cache)`);
  return f;
};

export interface A04DJobSpec<T> {
  stage: string;
  job: string;
  resume: boolean;
  definition: Record<string, unknown>; // the job identity's definition (frozen inputs; never a time or a result)
  symbols: string[];
  door: FoldDoor;
  domain: PoolDomain;
  planned: number; // the job's frozen upper bound of requested evaluations (maxFresh)
  stopAfterFresh?: number; // P0-DET's graceful-interruption test only
  batchSize?: number; // P0-DET's interruption jobs only; results never depend on it
  body: (
    lab: EvalLab,
    ctx: { job: JobContext; door: PoolDoor; doorPin: string; attestation: string; backend: string; paritySubjects: number }
  ) => Promise<T>;
}

export const withA04DJob = async <T>(o: A04DJobSpec<T>): Promise<T> => {
  requireStandardAdoption(a04dDir, { repoRoot }); // A04D's own continuation adoption (preflight) before anything opens
  admitSymbolsA04D(o.symbols);
  if (o.domain.topology.books.map((b) => b.symbol).join() !== o.symbols.join())
    throw new Error(`${o.job}: the domain's books are not the job's symbols`);
  assertExportedA03(o.door, o.symbols);

  const used = ledgerUsed();

  if (!o.resume && used + o.planned + PARITY_SUBJECTS + SMOKE > CEILING_EVALUATIONS)
    throw new Error(`${o.job}: ${o.planned} planned would exceed the ${CEILING_EVALUATIONS} ceiling (used ${used})`);

  let job: JobContext;

  try {
    job = openJob({
      study: STUDY_ID,
      job: o.job,
      resume: o.resume,
      identity: { protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`, stage: o.stage, ...o.definition, domain: poolDomainHash(o.domain) },
      purpose: 'official-optimization',
      cacheRoot: a04dCache,
      resultsRoot: a04dResults,
      datasetCache: { shared: datasetDirOf(o.door) }
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  let lab: EvalLab | null = null;

  try {
    const { door, pin } = await openA04DPoolDoor(o.symbols, o.door, `${o.stage} job ${o.job}`);
    const domain = d1PoolDomain(o.domain, { risk: true });

    if ((domain.features & FEATURE.D1_HOLD_CAP) === 0n || (domain.features & FEATURE.D1_CAP_COOLDOWN) === 0n)
      throw new Error(`${o.job}: the domain does not reach the cap and the cooldown feature bits`);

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
      codeDigest: codeDigestA04D(),
      maxFresh: o.planned,
      stopAfterFresh: o.stopAfterFresh,
      log: (s) => job.log(s)
    });
    await lab.open();

    const out = await o.body(lab, { job, door, doorPin: pin, attestation: rel(session.attestationFile), backend, paritySubjects });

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

export const jobNameOfA04D = (stage: string, key: string, door: string, suffix = '') =>
  `a04d-${stage}-${key.replace(/\+/g, '.').replace(/[^A-Za-z0-9_.-]/g, '_')}-${door}${suffix}`;
