// gpu-backend: THE OFFICIAL OPTIMIZATION GATE (standard 3.0.0 §9) — the single authoritative entry through which any
// official optimization evaluates historical strategies. It is GPU-only and fail-closed:
//
//   1. purpose      the run declares purpose 'official-optimization' explicitly; anything else is refused here
//                   (a non-official run never needs this gate and never counts as official evidence);
//   2. acceptance   config/gpu-backend/acceptance.json exists (schema 2), is ACCEPTED, and still matches the working
//                   tree's compatibility digest (a changed mirrored CPU source or host-path file → refused), every pinned
//                   enforcement file, the Git history (its source revision is an ancestor of HEAD), the binary's sha256
//                   and the device; then, independently of the validator, every pinned file is re-hashed here and must be
//                   committed and unmodified (an official run starts from a commit, which the attestation names);
//   3. server       the accepted binary starts; INFO reports the same compatibility digest (a stale build → refused), the
//                   protocol, and the device UUID that nvidia-smi and the acceptance record name (wrong GPU → refused);
//   4. capability   every feature the WHOLE reachable search domain can generate is in the server's supported set;
//   5. smoke        a live kernel computes a value JavaScript verifies exactly (configuration is not proof of execution);
//   6. memory       free VRAM covers the planned batch with headroom;
//   7. host path    the parallel host path (hostPipeline.ts) starts with the requested number of worker threads, every
//                   worker holding the attested door (digest);
//   8. parity       a precommitted mini-set (the reference identities and seeded genomes) evaluated on the GPU — through
//                   the same host path the run's pool will use — equals the canonical CPU engine bit for bit (CPU replay
//                   as independent verification, never a score); a domain that reaches the per-D1-book emergency
//                   protection (F_D1_EMERGENCY, GPU Phase 11) adds precommitted emergency subjects, compared with the
//                   CPU reference src/d1-emergency/evaluate.ts;
//
// A D1-ONLY POOL run (GPU Phase 12, protocol v6): the door is a pool door (src/d1-pools/door.ts) and the domain a pool
// domain (domain.ts d1PoolDomain of the study's PoolDomain, passed as spec.poolDomain). Step 4 adds the topology checks —
// the domain's topology is the pool domain's, its books' symbols are the door's, its size is within the server's slots AND
// within the acceptance record's EXPLICIT pool capability (a record without one accepts no pool: refused); step 7 exports
// the v3 pool dataset; step 8's mini-set is precommitted seeded candidates of the pool domain itself (its whole reachable
// structure: books, policies), compared with the CPU reference src/d1-pools/evaluate.ts. A legacy domain on a pool door,
// a pool domain on a legacy door, or a pool door without its PoolDomain is refused.
//   9. attestation  all of the above is written to research/<study>/results/gpu-attestations/<run>-<time>.json.
//
// THE JOB (GPU Phase 6, research/gpu-phase6/): an official run owns an isolated job (src/gpu-jobs/jobs.ts openJob — its
// identity, ownership lock, records, checkpoint and dataset cache). After the acceptance, the gate refuses an official
// run without a job this process holds, or with a job of another study, or a run id / dataset cache that is not the
// job's (preflight-job); the dataset is exported into the job's own cache unless the job explicitly declared a shared
// one. The attestation records the job and is logged in the job's events.
//
// Any failure throws PolicyError before a single search evaluation; nothing falls back to the CPU. A resumed or
// restarted run passes the whole gate again and records a new attestation (a different binary, source, device or
// configuration is refused by the same checks). At runtime the attested GpuPool (pool.ts) verifies every batch receipt,
// keeps the conservation invariant (submitted = GPU-returned + failed; CPU-scored = 0) and stops on any violation.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { evaluateEm, runWithEmergency } from '../d1-emergency/evaluate.ts';
import { type PoolDoor, isPoolDoor } from '../d1-pools/door.ts';
import {
  type PoolDomain,
  canonicalPoolDomain,
  decodePoolGenes,
  poolDomainHash,
  samplePoolGenes
} from '../d1-pools/genome.ts';
import { evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../d1-pools/evaluate.ts';
import { bookIdsOf, topologyId } from '../d1-pools/topology.ts';
import { D1_BOOKS, EMERGENCY_VERSION, type EmergencyConfig } from '../d1-emergency/config.ts';
import { decodeEmergencyGenes, fullSearchDomain, sampleEmergencyGenes } from '../d1-emergency/domain.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import { incumbents } from '../vg-l0-full-joint/nl0.ts';
import { decode, levelsOf } from '../vg-l0-full-joint/space.ts';
import { subjectOfCfg } from '../vg-l0-risk-metrics/engine.ts';
import { Rng, deriveSeed } from '../optimizer/rng.ts';
import {
  checkAcceptance,
  headCommit,
  poolCapabilityProblem,
  uncommittedPinnedFiles,
  type AcceptanceRecord
} from './acceptance.ts';
import { compatManifest } from './compat.ts';
import { type DomainFeatures, type PoolDomainFeatures } from './domain.ts';
import { exportDataset, exportPoolDataset } from './dataset.ts';
import { GpuServer, type PoolTask, type ServerInfo, type Task } from './client.ts';
import { DEFAULT_HOST_WORKERS, HostPipeline } from './hostPipeline.ts';
import { CandIn, CandOut, FEATURE, MAX_POOL_BOOKS, PoolIn, PoolOut, SUPPORTED, featureNames } from './layout.ts';
import { PolicyError, declaredPurpose } from './purpose.ts';
import { bookView, canonHash, poolView } from './canon.ts';
import { ENGINE_FLAG, type EngineRuntime, engineRuntime, runtimeProblem } from './runtime.ts';
import { repoRoot, serverBinary, toolkitLib } from './toolchain.ts';
import { type JobContext, ownerProblem } from '../gpu-jobs/jobs.ts';

export interface OfficialRunSpec {
  study: string; // research/<study>
  job?: JobContext; // the job this process owns (src/gpu-jobs/jobs.ts openJob); REQUIRED for an official run
  runId?: string; // the job / run identifier (archive binding); default and required value with a job: its name
  purpose?: string; // must be 'official-optimization' (explicit; or GPU_POLICY_PURPOSE)
  door: Door | PoolDoor; // a Priority 3 door (the legacy topology) or a D1-only pool door (GPU Phase 12)
  domain: DomainFeatures | PoolDomainFeatures;
  poolDomain?: PoolDomain; // a pool run: the study's PoolDomain (the parity mini-set is drawn from it; its hash is checked)
  plannedBatch: number; // candidates per GPU batch the run will submit
  binary?: string;
  acceptanceFile?: string;
  cacheDir?: string; // where the GB2 dataset of the door is exported (default and required value with a job: its own)
  parityMiniSet?: number; // seeded genomes beside the reference identities (default 14)
  hostWorkers?: number; // host-path worker threads for the run's pool (default DEFAULT_HOST_WORKERS; 0 = the serial path)
  allowUnaccepted?: boolean; // TESTS ONLY (negative tests and Phase 2's own engineering runs): skip step 2 and record it
  serverEnv?: NodeJS.ProcessEnv; // TESTS ONLY: e.g. CUDA_VISIBLE_DEVICES='' (no GPU)
  testHooks?: string[]; // TESTS ONLY: server fault hooks (the gate then refuses: no-test-hooks)
}

export interface Attestation {
  kind: 'gpu-backend official attestation';
  study: string;
  runId: string;
  purpose: 'official-optimization';
  t: string;
  host: string;
  runtime: EngineRuntime; // the JavaScript engine configuration of this process and its host workers (runtime.ts)
  device: { uuid: string; name: string; driver: number; runtime: number; cc: string; smiUuid: string };
  binary: { path: string; sha256: string };
  compat: { digest: string; serverDigest: string };
  acceptance: { status: string; file: string; sha256: string | null; skippedForTest: boolean };
  source: { head: string; acceptedRevision: string | null; pinnedFiles: number; clean: boolean };
  domain: { name: string; features: string[]; growthStructures: number; d1Structures: number };
  supported: string;
  smoke: { ok: boolean; sum: number; mix: string };
  memory: { freeBytes: number; plannedBytes: number };
  dataset: { door: string; sessions: number; sha256: string; dataSha256: Record<string, string> };
  pool: { topology: string; books: number; symbols: string[]; domainHash: string; capability: string } | null;
  hostPath: { mode: 'parallel' | 'serial'; workers: number; doorDigest: string | null };
  job: {
    id: string;
    name: string;
    instance: string;
    resumed: boolean;
    definitionSha256: string;
    datasetCache: 'job' | 'shared';
    cacheDir: string;
  } | null;
  parity: { subjects: number; identical: number; keys: string[]; hostPath: 'parallel' | 'serial' };
  checks: { name: string; ok: boolean; detail: string }[];
}

export interface OfficialGpuSession {
  server: GpuServer;
  pipeline: HostPipeline | null; // the attested host path (the pool uses it and closes it with the server)
  info: ServerInfo;
  attestation: Attestation;
  attestationFile: string;
  datasetFile: string;
}

const sha256File = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const smiUuid = () =>
  execFileSync('nvidia-smi', ['--query-gpu=uuid', '--format=csv,noheader']).toString().trim().split('\n')[0]!;
export const smiTelemetry = () => {
  const q = execFileSync('nvidia-smi', [
    '--query-gpu=uuid,utilization.gpu,memory.used,memory.free,power.draw,temperature.gpu',
    '--format=csv,noheader,nounits'
  ])
    .toString()
    .trim()
    .split('\n')[0]!
    .split(',')
    .map((x) => x.trim());

  return {
    uuid: q[0]!,
    utilizationPct: Number(q[1]),
    memoryUsedMiB: Number(q[2]),
    memoryFreeMiB: Number(q[3]),
    powerW: Number(q[4]),
    temperatureC: Number(q[5])
  };
};

// approximate device bytes of one batch (gb_server.cu's own budget formula with the default capacities)
export const plannedBytes = (n: number, sessions: number) =>
  n * (CandIn.size + 2 * (512 + 512) * 184 + CandOut.size + 8 + 512 * 320 + 2048 * 56 + sessions * 8);
// a D1-pool batch (GPU Phase 12): GB_MAX_POOL_BOOKS D1 trade slots per candidate
export const plannedPoolBytes = (n: number, sessions: number) =>
  n * (PoolIn.size + MAX_POOL_BOOKS * 512 * 184 + PoolOut.size + 8 + 512 * 320 + 2048 * 56 + sessions * 8);

// the precommitted POOL subjects (GPU Phase 12; a pool run): seeded candidates of the run's own pool domain — every book's
// reachable structure and policy mode — never chosen by an outcome (the seed derives from the domain's hash)
export const poolParitySet = (d: PoolDomain, n: number): PoolTask[] => {
  const c = canonicalPoolDomain(d);
  const h = poolDomainHash(c);
  const tasks: PoolTask[] = [];

  for (let i = 0; i < n; i++) {
    const rng = new Rng(deriveSeed('gpu-backend', 'preflight-pool', h, i));

    tasks.push({ k: `PP:${i}`, pool: decodePoolGenes(c, samplePoolGenes(c, rng)), options: {}, detail: i % 2 === 1 });
  }
  return tasks;
};

// the precommitted parity mini-set: the reference identities and seeded Assignment 3 genomes (never chosen by outcome)
export const parityMiniSet = (n: number): Task[] => {
  const inc = incumbents();
  const tasks: Task[] = (['NL0', 'IJ1', 'C4', 'C4R'] as const).map((k) => ({
    k: `R:${k}`,
    quad: inc[k].quad,
    controls: null,
    options: vOptions,
    detail: false
  }));
  const levels = levelsOf('coarse');

  for (let i = 0; i < n; i++) {
    const rng = new Rng(deriveSeed('gpu-backend', 'preflight-parity', i));
    const s = subjectOfCfg(
      decode(
        levels.map((l) => rng.int(l)),
        'coarse'
      )
    );

    tasks.push({ k: `P:${i}`, quad: s.quad, controls: s.controls, options: vOptions, detail: false });
  }
  return tasks;
};

// the precommitted EMERGENCY subjects (GPU Phase 11; only when the domain reaches F_D1_EMERGENCY): the reference
// identity NL0 with N/emergency's adopted policy on D1:GDX (E-T0975-AND-n01-r0100), then seeded Assignment 3 genomes,
// each with seeded per-book policies of the whole supported domain (heterogeneous: OFF / any family on either book; at
// least one book ON) — never chosen by outcome
export const emergencyParitySet = (n: number): Task[] => {
  const inc = incumbents();
  const adopted: EmergencyConfig = {
    version: EMERGENCY_VERSION,
    books: { 'D1:GDX': { family: 'AND', tBps: 975, n: 1, rBps: 100 } }
  };
  const tasks: Task[] = [
    { k: 'E:NL0', quad: inc.NL0.quad, controls: null, options: vOptions, detail: false, emergency: adopted }
  ];
  const levels = levelsOf('coarse');
  const dom = fullSearchDomain(D1_BOOKS, true);

  for (let i = 0; i < n; i++) {
    const rng = new Rng(deriveSeed('gpu-backend', 'preflight-emergency', i));
    const s = subjectOfCfg(
      decode(
        levels.map((l) => rng.int(l)),
        'coarse'
      )
    );
    let em = decodeEmergencyGenes(dom, sampleEmergencyGenes(dom, rng));

    for (let j = 0; em === null && j < 16; j++) em = decodeEmergencyGenes(dom, sampleEmergencyGenes(dom, rng));
    tasks.push({ k: `E:${i}`, quad: s.quad, controls: s.controls, options: vOptions, detail: false, emergency: em });
  }
  return tasks;
};

export const openOfficialGpuSession = async (spec: OfficialRunSpec): Promise<OfficialGpuSession> => {
  const checks: Attestation['checks'] = [];
  // `detail` explains a refusal; `okDetail` is what the attestation records when the check passes
  const check = (name: string, ok: boolean, detail: string, okDetail = 'ok') => {
    checks.push({ name, ok, detail: ok ? okDetail : detail });
    if (!ok) throw new PolicyError(`preflight-${name}`, detail);
  };

  // 1. purpose
  const purpose = declaredPurpose(spec.purpose);

  check(
    'purpose',
    purpose === 'official-optimization',
    purpose === null
      ? 'no execution purpose declared (official optimization must declare it explicitly)'
      : `purpose ${purpose} is not official optimization; a non-official run must not open the official gate`,
    'official-optimization'
  );

  // 1b. the JavaScript engine configuration: the canonical reductions never run under V8's Maglev compiler (runtime.ts;
  // V8 options are process-wide, so the host pipeline's worker threads share this process's)
  const runtime = runtimeProblem();

  check(
    'runtime',
    runtime === null,
    runtime ?? '',
    `Node ${process.version}, V8 ${process.versions.v8}, Maglev disabled (${ENGINE_FLAG})`
  );

  // 2. acceptance (static: record, sources, evidence, binary)
  const binary = spec.binary ?? serverBinary;
  const acc = checkAcceptance({ file: spec.acceptanceFile, binary });

  if (spec.allowUnaccepted)
    checks.push({
      name: 'acceptance',
      ok: true,
      detail: `SKIPPED FOR A TEST RUN (status ${acc.status}: ${acc.reasons.join('; ')}) — never official evidence`
    });
  else {
    check('acceptance', acc.ok, acc.reasons.join('; '), `ACCEPTED (${acc.record?.study}, ${acc.record?.acceptedAt})`);

    // an independent re-hash of every pinned file (not through the validator) and the commit the run starts from
    const rec = acc.record as AcceptanceRecord;
    const pinnedFiles = [rec.compat.cpu, rec.compat.cuda, rec.compat.host, rec.policy].flatMap((g) => g.files);
    const differ = pinnedFiles
      .filter(
        (f) => !fs.existsSync(path.join(repoRoot, f.path)) || sha256File(path.join(repoRoot, f.path)) !== f.sha256
      )
      .map((f) => f.path);

    check(
      'pins',
      differ.length === 0,
      `pinned files differ from the acceptance record (independent re-hash): ${differ.slice(0, 8).join(', ')}`,
      `${pinnedFiles.length} pinned files re-hashed independently`
    );

    const dirty = uncommittedPinnedFiles(rec);

    check(
      'source',
      dirty.length === 0,
      `pinned files are not committed unmodified (an official run starts from a commit): ${dirty.slice(0, 8).join('; ')}`,
      `HEAD ${headCommit().slice(0, 12)}, accepted revision ${rec.source.commit.slice(0, 12)}`
    );
  }

  // 2b. the job: an official run owns an isolated job namespace (src/gpu-jobs/jobs.ts); tests may run without one
  const job = spec.job ?? null;
  const runId = spec.runId ?? job?.name;
  const cacheDir = spec.cacheDir ?? job?.dirs.dataset;
  const jobProblem = job
    ? (ownerProblem(job, { study: spec.study }) ??
      (spec.runId !== undefined && spec.runId !== job.name
        ? `run id ${spec.runId} is not the job's name ${job.name}`
        : spec.cacheDir !== undefined && path.resolve(spec.cacheDir) !== path.resolve(job.dirs.dataset)
          ? `dataset cache ${spec.cacheDir} is not the job's (${job.dirs.dataset}${job.datasetShared ? ', declared shared' : ''})`
          : job.purpose !== 'official-optimization' && !spec.allowUnaccepted
            ? `job ${job.id} was opened for purpose ${job.purpose}`
            : null))
    : spec.allowUnaccepted
      ? !runId || !cacheDir
        ? 'a run without a job needs a run id and a dataset cache directory'
        : null
      : `an official run owns an isolated job: open it with openJob (src/gpu-jobs/jobs.ts) and pass it as spec.job`;

  check(
    'job',
    jobProblem === null,
    jobProblem ?? '',
    job
      ? `${job.id} (${job.resumed ? 'resumed' : 'new'}, instance ${job.instance}, dataset cache ${job.datasetShared ? 'shared' : 'its own'})`
      : `no job (a test run: ${runId})`
  );

  // 3. server identity
  check('binary', fs.existsSync(binary), `GPU binary ${binary} missing`, binary);

  const server = GpuServer.start({
    binary,
    libDir: toolkitLib,
    env: spec.serverEnv,
    ...(spec.testHooks ? { allowFault: true, testHooks: spec.testHooks } : {})
  });
  let info: ServerInfo;

  try {
    info = await server.info();
  } catch (e) {
    server.kill();
    throw new PolicyError('preflight-server', `the GPU evaluator did not start or answer: ${(e as Error).message}`);
  }

  let pipeline: HostPipeline | null = null;

  try {
    const compat = compatManifest();
    const smi = smiUuid();

    check(
      'compat',
      info.compatDigest === compat.digest,
      `server built from compatibility digest ${info.compatDigest.slice(0, 16)}, working tree ${compat.digest.slice(0, 16)} (stale build or changed sources)`,
      `server and working tree ${compat.digest.slice(0, 16)}`
    );
    check('device', info.uuid === smi, `server device ${info.uuid} ≠ nvidia-smi ${smi}`, `${info.uuid} (= nvidia-smi)`);
    check(
      'no-test-hooks',
      info.faultInjection === false && !spec.testHooks?.length,
      'the server runs with fault injection / test hooks enabled: never an official evaluator',
      'none enabled'
    );
    if (!spec.allowUnaccepted)
      check(
        'accepted-device',
        info.uuid === (acc.record as AcceptanceRecord).device.uuid,
        `device ${info.uuid} ≠ the accepted ${(acc.record as AcceptanceRecord).device.uuid}`,
        'the accepted device'
      );

    // 4. capability coverage of the whole reachable domain
    const supported = BigInt(`0x${info.supportedFeatures}`);
    const missing = spec.domain.features & ~supported;

    check(
      'capability',
      missing === 0n && (spec.domain.features & ~SUPPORTED) === 0n,
      missing
        ? `the search domain reaches features the GPU does not implement: ${featureNames(missing).join(', ')}`
        : 'ok',
      `${featureNames(spec.domain.features).length} reachable features, all implemented`
    );

    // 4b. the topology (GPU Phase 12): a pool door needs a pool domain (and its PoolDomain) within the server's slots and
    // the record's explicit capability; a legacy door never takes a pool domain
    const poolDoor = isPoolDoor(spec.door);
    const pd = (spec.domain as PoolDomainFeatures).pool;
    let poolInfo: Attestation['pool'] = null;

    if (!poolDoor)
      check(
        'topology',
        !pd && (spec.domain.features & FEATURE.D1_POOL) === 0n && !spec.poolDomain,
        'a D1-only pool domain on a legacy door (a pool needs a pool door, src/d1-pools/door.ts)',
        'the legacy topology'
      );
    else {
      const door = spec.door as PoolDoor;
      const cd = spec.poolDomain ? canonicalPoolDomain(spec.poolDomain) : null;
      const books = cd ? bookIdsOf(cd.topology).length : 0;
      const capProblem = spec.allowUnaccepted
        ? null
        : poolCapabilityProblem(
            acc.record,
            books,
            (spec.domain.features & FEATURE.D1_HOLD_CAP) !== 0n,
            (spec.domain.features & FEATURE.D1_CAP_COOLDOWN) !== 0n
          );
      const problem = !pd
        ? 'a pool door needs a pool domain (domain.ts d1PoolDomain)'
        : !cd
          ? 'a pool run needs its PoolDomain (spec.poolDomain)'
          : poolDomainHash(cd) !== pd.domainHash || topologyId(cd.topology) !== pd.topology
            ? 'the pool domain features were not derived from this PoolDomain'
            : cd.topology.books.some((b) => !door.symbols.includes(b.symbol))
              ? `the topology's symbols [${cd.topology.books.map((b) => b.symbol).join(', ')}] are not all on the door [${door.symbols.join(', ')}]`
              : books > Number(info.maxPoolBooks ?? 0)
                ? `a pool of ${books} books exceeds the server's ${String(info.maxPoolBooks)} slots`
                : capProblem;

      check(
        'topology',
        problem === null,
        problem ?? '',
        `a D1-only pool of ${books} books (${pd?.topology}), accepted`
      );
      poolInfo = {
        topology: pd!.topology,
        books,
        symbols: pd!.symbols,
        domainHash: pd!.domainHash,
        capability: spec.allowUnaccepted
          ? 'SKIPPED FOR A TEST RUN'
          : JSON.stringify((acc.record as AcceptanceRecord).poolCapability)
      };
    }

    // 5. live kernel execution
    const smoke = await server.smoke();

    check(
      'smoke',
      smoke.ok && smoke.uuid === info.uuid,
      `smoke kernel result ${smoke.sum}/${smoke.mix} ≠ expected ${smoke.expected.sum}/${smoke.expected.mix}`,
      `${smoke.sum}/${smoke.mix} = the CPU's expectation`
    );

    // 6. memory
    const planned = (poolDoor ? plannedPoolBytes : plannedBytes)(spec.plannedBatch, spec.door.sessions);

    check(
      'memory',
      info.freeBytes > planned + (1 << 30),
      `free VRAM ${info.freeBytes} < planned batch ${planned} + 1 GiB headroom`,
      `free VRAM ${info.freeBytes} ≥ planned batch ${planned} + 1 GiB headroom`
    );

    // 7. the host path (worker threads holding the attested door)
    const ds = poolDoor
      ? exportPoolDataset(spec.door as PoolDoor, cacheDir!)
      : exportDataset(spec.door as Door, cacheDir!);

    await server.load(ds.file);

    const workers = spec.hostWorkers ?? DEFAULT_HOST_WORKERS;

    if (workers > 0) {
      try {
        pipeline = await HostPipeline.start({ door: spec.door, workers });
      } catch (e) {
        check('host-path', false, `the host workers did not start with the attested door: ${(e as Error).message}`);
      }
    }
    check(
      'host-path',
      workers === 0 ||
        (pipeline !== null && pipeline.size === workers && !pipeline.faultInjection && pipeline.failed === null),
      `host path: ${pipeline?.size ?? 0} of ${workers} workers ready`,
      workers === 0
        ? 'serial (main thread)'
        : `${workers} worker threads, door digest ${pipeline?.digest.slice(0, 16) ?? '?'}`
    );

    // 8. parity mini-set against the canonical CPU engine, through the run's host path
    const reachesEmergency = (spec.domain.features & FEATURE.D1_EMERGENCY) !== 0n;
    let identical = 0;
    let keys: string[];

    if (poolDoor) {
      // the pool domain's own precommitted candidates vs the CPU reference (books, pooled replay, record)
      const door = spec.door as PoolDoor;
      const ptasks = poolParitySet(spec.poolDomain!, 2 * (spec.parityMiniSet ?? 14));
      const gpu = pipeline
        ? await (async () => {
            const p = await pipeline!.prepare(door, ptasks, { returnTrades: true });

            return pipeline!.complete(p, await server.submit(p), info.uuid, 'full');
          })()
        : await server.evaluate(door, ptasks, { returnTrades: true }, info.uuid);

      for (const [i, t] of ptasks.entries()) {
        const g = gpu.results[i]!;
        const x = runPoolCandidate(door, t.pool, t.options, t.detail, false, { cache: false });
        const rec = t.detail
          ? evaluatePoolDetail(door, t.pool, t.options, { cache: false })
          : evaluatePool(door, t.pool, t.options, { cache: false });

        if (
          g.status === 0 &&
          canonHash(x.books.map((b) => bookView(b as never))) === canonHash(g.books.map((b) => bookView(b as never))) &&
          canonHash({ ...poolView(x.result as never), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) ===
            canonHash({ ...poolView(g.pool as never), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) &&
          canonHash(rec) === canonHash(g.record)
        )
          identical++;
      }
      keys = ptasks.map((x) => x.k);
    } else {
      const tasks = [
        ...parityMiniSet(spec.parityMiniSet ?? 14),
        ...(reachesEmergency ? emergencyParitySet(spec.parityMiniSet ?? 14) : [])
      ];
      const legacyDoor = spec.door as Door;
      const gpu = pipeline
        ? await (async () => {
            const p = await pipeline!.prepare(legacyDoor, tasks, { returnTrades: true });

            return pipeline!.complete(p, await server.submit(p), info.uuid, 'full');
          })()
        : await server.evaluate(legacyDoor, tasks, { returnTrades: true }, info.uuid);

      for (const [i, t] of tasks.entries()) {
        const g = gpu.results[i]!;
        // the canonical CPU engine: RC 2's runner and record for a task without emergency policies (runWithEmergency and
        // evaluateEm call them unchanged), the emergency CPU reference otherwise
        const x = runWithEmergency(legacyDoor, t.quad, t.controls, t.emergency, t.options, false, false, {
          cache: false
        });
        const rec = evaluateEm(legacyDoor, t.quad, t.controls, t.emergency, t.options, { cache: false });

        if (
          g.status === 0 &&
          canonHash(x.books.map(bookView)) === canonHash(g.books.map(bookView)) &&
          canonHash({ ...poolView(x.result), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) ===
            canonHash({ ...poolView(g.pool!), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) &&
          canonHash(rec) === canonHash(g.record)
        )
          identical++;
      }
      keys = tasks.map((x) => x.k);
    }
    check(
      'parity',
      identical === keys.length,
      `${keys.length - identical} of ${keys.length} precommitted parity subjects differ from the canonical CPU engine`,
      `${identical} of ${keys.length} precommitted parity subjects identical to the canonical CPU engine`
    );

    // 9. attestation
    const t = new Date().toISOString();
    const att: Attestation = {
      kind: 'gpu-backend official attestation',
      study: spec.study,
      runId: runId!,
      purpose: 'official-optimization',
      t,
      host: execFileSync('hostname').toString().trim(),
      runtime: engineRuntime(),
      device: {
        uuid: info.uuid,
        name: info.device,
        driver: info.driver,
        runtime: info.runtime,
        cc: info.cc,
        smiUuid: smi
      },
      binary: { path: path.relative(repoRoot, binary), sha256: sha256File(binary) },
      compat: { digest: compat.digest, serverDigest: info.compatDigest },
      source: {
        head: headCommit(),
        acceptedRevision: acc.record?.source?.commit ?? null,
        pinnedFiles: acc.record?.policy
          ? [acc.record.compat.cpu, acc.record.compat.cuda, acc.record.compat.host, acc.record.policy].reduce(
              (a, g) => a + g.files.length,
              0
            )
          : 0,
        clean: acc.record?.policy ? uncommittedPinnedFiles(acc.record).length === 0 : false
      },
      acceptance: {
        status: acc.status,
        file: path.relative(repoRoot, spec.acceptanceFile ?? path.join(repoRoot, 'config/gpu-backend/acceptance.json')),
        sha256: acc.record
          ? sha256File(spec.acceptanceFile ?? path.join(repoRoot, 'config/gpu-backend/acceptance.json'))
          : null,
        skippedForTest: Boolean(spec.allowUnaccepted)
      },
      domain: {
        name: spec.domain.name,
        features: featureNames(spec.domain.features),
        growthStructures: spec.domain.growthStructures,
        d1Structures: spec.domain.d1Structures
      },
      supported: info.supportedFeatures,
      smoke: { ok: smoke.ok, sum: smoke.sum, mix: smoke.mix },
      memory: { freeBytes: info.freeBytes, plannedBytes: planned },
      dataset: { door: spec.door.name, sessions: spec.door.sessions, sha256: ds.sha256, dataSha256: ds.dataSha256 },
      pool: poolInfo,
      hostPath: {
        mode: pipeline ? 'parallel' : 'serial',
        workers: pipeline?.size ?? 0,
        doorDigest: pipeline?.digest ?? null
      },
      parity: {
        subjects: keys.length,
        identical,
        keys,
        hostPath: pipeline ? 'parallel' : 'serial'
      },
      job: job
        ? {
            id: job.id,
            name: job.name,
            instance: job.instance,
            resumed: job.resumed,
            definitionSha256: job.identity.definitionSha256,
            datasetCache: job.datasetShared ? 'shared' : 'job',
            cacheDir: path.relative(repoRoot, job.dirs.dataset)
          }
        : null,
      checks
    };
    const dir = path.join(repoRoot, spec.study, 'results', 'gpu-attestations');
    const file = path.join(dir, `${runId}-${t.replace(/[:.]/g, '-')}.json`);

    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(att, null, 1)}\n`);
    job?.event('attestation', { file: path.relative(repoRoot, file), datasetSha256: ds.sha256 });
    return { server, pipeline, info, attestation: att, attestationFile: file, datasetFile: ds.file };
  } catch (e) {
    server.kill();
    await pipeline?.close();
    throw e;
  }
};
