// MSD1-A03 official jobs (PROTOCOL.md §10; standard §9.3): every official evaluation runs in an isolated job
// (src/gpu-jobs/jobs.ts openJob; records under assignment03/results/jobs/<job>, state under assignment03/cache/jobs/<job>,
// the shared write-once pool-dataset cache assignment03/cache/datasets) through the single official gate
// openOfficialGpuSession (purpose official-optimization, the ACCEPTED Phase 12 record, server/binary/device, capability
// coverage of the job's reachable pool domain d1PoolDomain(pd, { risk: true }) with poolDomain pd, smoke kernel, memory,
// the attested host path and the precommitted pool parity subjects on the job's own door) → GpuPool (receipts,
// conservation, CPU-scored = 0) → EvalLab (archive bound to study, job, door, door pin, code digest and backend). No CPU
// fallback: any failure stops the job (checkpointed; `--resume` reruns the same job and reads its archive back).
import { openOfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab } from '../gpu-backend/lab.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { StopRequested } from '../growth140-vgt-s8m/pool.ts';
import { type JobContext, JobError, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { type PoolDomain, canonicalPoolDomain, poolDomainHash } from '../d1-pools/genome.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { bookIdsOf } from '../d1-pools/topology.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import * as S from '../multi-security-d1-pool/space.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { assertWithinCap } from './candidates.ts';
import { openA03PoolDoor } from './doors.ts';
import {
  CEILING_EVALUATIONS,
  STUDY_ID,
  a03Cache,
  a03Dir,
  a03Results,
  datasetCacheDir,
  execution,
  repoRoot
} from './context.ts';
import { codeDigestA03, ledgerUsed, rel } from './records.ts';

export const PARITY_SUBJECTS = 28; // the gate's precommitted pool parity subjects (2 × 14) per job
export const SMOKE = 1;

// the reachable pool domain of a job: every topology book searchable over exactly the structures (family × decline gate ×
// activation) of the centres the job evaluates; emergency OFF on every book (no emergency domain). Neighbours move only
// numeric genes inside the boxes, so every evaluated candidate lies in this domain.
export const poolDomainOf = (topology: PoolTopology, centres: readonly { symbol: string; cfg: Cfg }[]): PoolDomain => {
  const books: Record<
    string,
    {
      mode: 'search';
      families: ('A' | 'B' | 'C' | 'D')[];
      gates: boolean[];
      activations: ('next-session' | 'entry-day')[];
    }
  > = {};

  for (const b of bookIdsOf(topology)) {
    const sym = b.slice(3);
    const xs = centres.filter((c) => c.symbol === sym);

    if (!xs.length) throw new Error(`${b}: no centre of the job uses this book`);

    const fam = new Set<'A' | 'B' | 'C' | 'D'>();
    const gate = new Set<boolean>();
    const act = new Set<'next-session' | 'entry-day'>();

    for (const x of xs) {
      const cell = S.cellOf(x.cfg.cell);

      if (cell.arm !== 'D') throw new Error(`${x.cfg.cell}: not an arm-D (D1-only) configuration`);
      fam.add(cell.d1!.family as 'A' | 'B' | 'C' | 'D');
      gate.add(Boolean(cell.d1!.gate));
      act.add(S.entryDayOf(x.cfg, 'VGT') ? 'entry-day' : 'next-session');
    }
    books[b] = { mode: 'search', families: [...fam].sort(), gates: [...gate].sort(), activations: [...act].sort() };
  }
  return canonicalPoolDomain({ version: 1, topology, books, emergency: null });
};

export interface A03JobSpec<T> {
  stage: string;
  job: string;
  resume: boolean;
  definition: Record<string, unknown>; // the job identity's definition (frozen inputs; never a time or a result)
  symbols: string[];
  door: 'D21' | 'D23' | 'D24';
  domain: PoolDomain;
  requested: number; // the job's planned requested evaluations (maxFresh)
  stopAfterFresh?: number; // P0-DET's graceful-interruption test only
  batchSize?: number; // P0-DET's interruption jobs only (128: several batches per job); results never depend on it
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

export const withA03Job = async <T>(o: A03JobSpec<T>): Promise<T> => {
  requireStandardAdoption(a03Dir, { repoRoot }); // A03's own continuation adoption (preflight) before anything opens
  assertWithinCap({ symbols: o.symbols });
  if (o.domain.topology.books.map((b) => b.symbol).join() !== o.symbols.join())
    throw new Error(`${o.job}: the domain's books are not the job's symbols`);

  const used = ledgerUsed();

  if (!o.resume && used + o.requested + PARITY_SUBJECTS + SMOKE > CEILING_EVALUATIONS)
    throw new Error(
      `${o.job}: ${o.requested} requested would exceed the ${CEILING_EVALUATIONS} ceiling (used ${used})`
    );

  let job: JobContext;

  try {
    job = openJob({
      study: STUDY_ID,
      job: o.job,
      resume: o.resume,
      identity: { protocol: 'MSD1-A03 1.0.0', stage: o.stage, ...o.definition, domain: poolDomainHash(o.domain) },
      purpose: 'official-optimization',
      cacheRoot: a03Cache,
      resultsRoot: a03Results,
      datasetCache: { shared: datasetCacheDir }
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  let lab: EvalLab | null = null;

  try {
    const { door, pin } = await openA03PoolDoor(o.symbols, o.door, `${o.stage} job ${o.job}`);
    const domain = d1PoolDomain(o.domain, { risk: true });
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
      codeDigest: codeDigestA03(),
      maxFresh: o.requested,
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
  `a03-${stage}-${key.replace(/\+/g, '.').replace(/[^A-Za-z0-9_.-]/g, '_')}-${door}${suffix}`;

export { a03Results };
