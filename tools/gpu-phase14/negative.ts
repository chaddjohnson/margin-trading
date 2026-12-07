// gpu-phase11 (PROTOCOL.md §6 gate E3): tools/gpu-phase9/negative.ts on this study's final builds (research/gpu-phase14/build/
// gb11-{dev,perturbed,stale}) plus the group 'emergency' — the per-D1-book emergency protection fails closed: malformed,
// out-of-domain or unsupported policies are refused before anything is evaluated (encoder, Lab), a decoded result whose
// emergency counters do not match its request withholds the batch (pool) and is never archived (Lab), the accepted
// Phase 9 server (protocol v2) refuses a v5 batch, bits 36–39 stay refused, the official gate with an emergency domain
// opens with its emergency parity subjects on the final binary and refuses the perturbed kernel, a job never resumes
// another job's definition, and the adopted N/emergency overlay object keeps its CPU-only refusals. Phase 9's header
// follows.
// gpu-phase9 (copy of tools/gpu-phase6/negative.ts, this study's namespace and its own final builds research/gpu-phase14/
// build/gb11-{dev,perturbed,stale}; PROTOCOL.md §6 gate E3). New in Phase 7: the 'risk' group — the risk-envelope delivery
// fails closed (a decoded result without the requested envelope, or with one it did not request, withholds the batch;
// the Lab never archives an invalid envelope), with a positive control. Phase 6's header follows.
// gpu-phase6: New in Phase 6: the
// job cases (an official run without a held job of its study, a released job, a foreign run id or dataset cache, a
// second writer of a job's archive; a gate opened WITH a job records it) and the engine-runtime cases beyond the official
// path (the legacy runner gate, Strategy Lab's server and runners started without --no-maglev). The binaries are the
// accepted Phase 5 builds, read in place (research/gpu-phase5/build/: gb5-dev = the accepted gb5, gb5-perturbed,
// gb5-stale; never written). Phase 5's header follows.
// Phase 5: (copy of tools/gpu-phase3/negative.ts) gate H5: Phase 2's negative tests (tools/gpu-phase2/negative.ts: the official gate
// refuses before any search evaluation; the attested pool fails the job with no CPU-scored evaluation and no result
// escaping; legacy CPU runners, CPU workers and the preflight refuse official purposes) on the final binary, with the
// gate's records in schema 2 and the pool running on the parallel host path, plus the host-path cases: a host worker
// that throws, exits or hangs mid-job, a host path that cannot start, and a pipeline holding another door. Test hooks
// run only on a server started with --allow-fault-injection or a pipeline with allowFaultInjection (an official gate
// refuses both). The source-tamper cases run in a sandbox clone (tools/gpu-phase14/tamper.ts).
//   node --no-maglev --experimental-transform-types tools/gpu-phase14/negative.ts --out <json> [--host-workers 3]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import { incumbents } from '../../src/vg-l0-full-joint/nl0.ts';
import { cacheDir, openDoor, repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';
import { growthStrata, randomSubjects, referenceSubjects } from '../../src/gpu-phase14/subjects.ts';
import { fixtureDoor } from '../../src/gpu-phase5/fixtures.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type Task, type TaskResult } from '../../src/gpu-backend/client.ts';
import { GpuPool } from '../../src/gpu-backend/pool.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { EvalLab, RISK_KEY_SUFFIX, checkEnvelope } from '../../src/gpu-backend/lab.ts';
import { evalKeyOf, quadOf } from '../../src/vg-l0-full-joint/space.ts';
import { incumbentCfg } from '../../src/vg-l0-full-joint/stages.ts';
import { openOfficialGpuSession, smiUuid } from '../../src/gpu-backend/official.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { assignment3Domain } from '../../src/gpu-backend/domain.ts';
import { FEATURE } from '../../src/gpu-backend/layout.ts';
import { compatManifest, policySources } from '../../src/gpu-backend/compat.ts';
import { headCommit } from '../../src/gpu-backend/acceptance.ts';
import { checkGpuPolicy } from '../../src/research-standard/gpuPolicy.ts';
import { toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { ENFORCEMENT_EXTRAS } from '../../src/gpu-backend/acceptance.ts';
import { JobError, openJob } from '../../src/gpu-jobs/jobs.ts';
import { canonHash } from '../../src/gpu-backend/canon.ts';
import { EmergencyConfigError, emergencyKeySuffix } from '../../src/d1-emergency/config.ts';
import { evaluateEm } from '../../src/d1-emergency/evaluate.ts';
import { fullSearchDomain } from '../../src/d1-emergency/domain.ts';
import { emergencyOf } from '../../src/gpu-phase14/subjects.ts';
import { withEmergencyDomain } from '../../src/gpu-backend/domain.ts';
import { encodeTask } from '../../src/gpu-backend/encode.ts';
import { CapabilityError, refuseGpuEvaluation, requireOverlayCpuPurpose } from '../../src/gdx-emergency-overlay/capability.ts';
import { nEmergencyOverlay } from '../../src/gdx-emergency-overlay/portfolio.ts';

// every case declares its own purpose (or none): a purpose in the caller's environment would mask the "no purpose" case
delete process.env.GPU_POLICY_PURPOSE;

const args = process.argv.slice(2);
const out = args[args.indexOf('--out') + 1]!;
// GPU Phase 7: this study's final builds (tools/gpu-phase14/build-final.sh): gb9-dev = the final gb9, gb9-perturbed,
// gb9-stale (GPU_PHASE9_BUILD overrides the directory for development runs only)
const p12build = process.env.GPU_PHASE12_BUILD ?? path.join(repoRoot, 'research', 'gpu-phase14', 'build');
const dev = path.join(p12build, 'gb14-dev');
const perturbed = path.join(p12build, 'gb14-perturbed');
const stale = path.join(p12build, 'gb14-stale');
// the binary of the record in force at baseline (GPU Phase 9, protocol v2): a stale server for the emergency cases
const phase9 = path.join(repoRoot, 'research', 'gpu-phase9', 'build', 'gb9');
const hostWorkers = Number(args.includes('--host-workers') ? args[args.indexOf('--host-workers') + 1] : '3');
const door = await openDoor('W-QUIET', 'P6 negative tests');
const ds = exportDataset(door, cacheDir);
const domain = assignment3Domain(incumbents().NL0.quad.d1.VGT);
const tmp = fs.mkdtempSync(path.join(cacheDir, 'negative-'));
const rows: {
  group: string;
  name: string;
  expect: string;
  observed: string;
  pass: boolean;
  cpuScored: number;
  resultsReturned: number;
}[] = [];
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const tasksOf = (n: number, label = 'NEG'): Task[] =>
  [...referenceSubjects(), ...randomSubjects(n, label), ...growthStrata(1, `${label}-G`)].map((s) => ({
    k: s.key,
    quad: s.quad,
    controls: s.controls,
    options: vOptions,
    detail: false
  }));
const record = (
  group: string,
  name: string,
  expect: RegExp,
  observed: string,
  cpuScored = 0,
  resultsReturned = 0,
  extra = true
) => {
  const pass = expect.test(observed) && cpuScored === 0 && extra;

  rows.push({ group, name, expect: expect.source, observed: observed.slice(0, 400), pass, cpuScored, resultsReturned });
  console.log(`${pass ? 'PASS' : 'FAIL'} [${group}] ${name}: ${observed.slice(0, 160)}`);
};
const spec = (o: Partial<Parameters<typeof openOfficialGpuSession>[0]> = {}) => ({
  study: 'research/gpu-phase14',
  runId: 'negative',
  purpose: 'official-optimization',
  door,
  domain,
  plannedBatch: 1024,
  binary: dev,
  cacheDir,
  allowUnaccepted: true,
  parityMiniSet: 4,
  hostWorkers,
  ...o
});
// held jobs of this study for the official cases that pass the acceptance (each case its own job: one owner each)
const jobsRoot = path.join(tmp, 'jobs');
let jobN = 0;
const heldJob = (purpose = 'official-optimization', study = 'research/gpu-phase14') =>
  openJob({
    study,
    job: `neg-${jobN++}`,
    identity: { suite: 'negative', n: jobN },
    purpose,
    cacheRoot: path.join(jobsRoot, 'cache'),
    resultsRoot: path.join(jobsRoot, 'results')
  });
const gate = async (name: string, expect: RegExp, o: Partial<Parameters<typeof openOfficialGpuSession>[0]>) => {
  try {
    const s = await openOfficialGpuSession(spec(o));

    await s.pipeline?.close();
    await s.server.close();
    record('gate', name, expect, `OPENED (attestation ${path.basename(s.attestationFile)})`);
  } catch (e) {
    record('gate', name, expect, (e as Error).message);
  }
};

// ----- the official gate -----
await gate('no execution purpose declared', /preflight-purpose/, { purpose: undefined });
await gate('a non-official purpose opening the official gate', /preflight-purpose/, { purpose: 'cpu-reference' });
await gate('no GPU acceptance record (the activation gate)', /preflight-acceptance.*no GPU acceptance record/, {
  allowUnaccepted: false,
  acceptanceFile: path.join(tmp, 'none.json')
});

const forged = (o: Record<string, unknown>) => {
  const m = compatManifest();
  const f = path.join(tmp, `acceptance-${Math.random().toString(36).slice(2)}.json`);

  fs.writeFileSync(
    f,
    JSON.stringify({
      kind: 'gpu-backend acceptance',
      schema: 2,
      status: 'ACCEPTED',
      study: 'x',
      acceptedAt: 'x',
      standard: {},
      compat: m,
      policy: {
        ...policySources([...ENFORCEMENT_EXTRAS, 'tools/gpu-phase14/negative.ts']),
        generator: 'tools/gpu-phase14/negative.ts'
      },
      source: { commit: headCommit(), tree: '', branch: '' },
      hostPath: { defaultWorkers: hostWorkers, modes: ['serial', 'parallel'] },
      binary: { path: 'x', sha256: sha(dev) },
      device: { uuid: smiUuid(), name: 'x', driver: 'x', cc: 'x' },
      capabilities: 'x',
      domain: {},
      evidence: [],
      blockers: [],
      supersedes: null,
      ...o
    })
  );
  return f;
};
const m0 = compatManifest();

await gate(
  'a forged acceptance with a stale CPU source digest (source-hash mismatch)',
  /preflight-acceptance.*changed since acceptance/,
  {
    allowUnaccepted: false,
    acceptanceFile: forged({
      compat: {
        ...m0,
        cpu: { ...m0.cpu, files: m0.cpu.files.map((f, i) => (i === 3 ? { ...f, sha256: '0'.repeat(64) } : f)) }
      }
    })
  }
);
await gate('an acceptance for another binary (resume with the wrong binary)', /preflight-acceptance.*binary sha256/, {
  allowUnaccepted: false,
  acceptanceFile: forged({ binary: { path: 'x', sha256: '1'.repeat(64) } })
});
await gate('an acceptance for another GPU (wrong GPU)', /preflight-accepted-device/, {
  allowUnaccepted: false,
  job: heldJob(),
  runId: undefined,
  cacheDir: undefined,
  acceptanceFile: forged({
    device: { uuid: 'GPU-00000000-0000-0000-0000-000000000000', name: 'x', driver: 'x', cc: 'x' }
  })
});
await gate('CUDA disabled (no GPU visible)', /preflight-server/, {
  serverEnv: { ...process.env, CUDA_VISIBLE_DEVICES: '' }
});
await gate('a stale build (compiled from other sources)', /preflight-compat/, { binary: stale });
await gate('a server with test hooks / fault injection', /preflight-no-test-hooks/, {
  testHooks: ['--test-corrupt-smoke']
});
await gate(
  'a reachable feature the GPU does not implement (unsupported Growth structure in the domain)',
  /preflight-capability.*LIFECYCLE_L1_L2/,
  { domain: { ...domain, features: domain.features | FEATURE.LIFECYCLE_L1_L2 } }
);
await gate('insufficient VRAM for the planned batch', /preflight-memory/, { plannedBatch: 50_000_000 });
await gate('a wrong kernel (deliberately perturbed build): the parity mini-set refuses', /preflight-parity/, {
  binary: perturbed
});
await gate(
  'a wrong kernel through the serial host path (host workers 0): the parity mini-set refuses',
  /preflight-parity/,
  { binary: perturbed, hostWorkers: 0 }
);
await gate('a host path that cannot start (an invalid worker count)', /preflight-host-path/, { hostWorkers: -1 });
await gate('a schema-1 acceptance record (it pins no enforcement code)', /preflight-acceptance.*schema 1/, {
  allowUnaccepted: false,
  acceptanceFile: forged({ schema: 1 })
});
await gate(
  'a forged acceptance whose enforcement pin differs (the CPU-official refusal changed)',
  /preflight-acceptance.*enforcement code changed.*purpose\.ts/,
  {
    allowUnaccepted: false,
    acceptanceFile: forged({
      policy: (() => {
        const p = policySources([...ENFORCEMENT_EXTRAS, 'tools/gpu-phase14/negative.ts']);
        return {
          ...p,
          generator: 'tools/gpu-phase14/negative.ts',
          files: p.files.map((f) => (f.path === 'src/gpu-backend/purpose.ts' ? { ...f, sha256: '0'.repeat(64) } : f))
        };
      })()
    })
  }
);
await gate(
  'a forged acceptance from another history (its source revision is not an ancestor of HEAD)',
  /preflight-acceptance.*not an ancestor/,
  { allowUnaccepted: false, acceptanceFile: forged({ source: { commit: 'f'.repeat(40), tree: '', branch: '' } }) }
);
// the smoke check itself (the gate's no-test-hooks check runs first): the client sees the corrupted kernel result
{
  const s = GpuServer.start({ binary: dev, libDir: toolkitLib, allowFault: true, testHooks: ['--test-corrupt-smoke'] });
  const r = await s.smoke();

  await s.close();
  record(
    'gate',
    'a failed smoke kernel (wrong live result)',
    /smoke ok=false/,
    `smoke ok=${r.ok} (sum ${r.sum} vs ${r.expected.sum})`
  );
}
// a resumed run repeats the whole gate (a new attestation before any evaluation)
{
  const a = await openOfficialGpuSession(spec());
  const b = await openOfficialGpuSession(spec());

  await a.pipeline?.close();
  await b.pipeline?.close();
  await a.server.close();
  await b.server.close();
  record(
    'gate',
    'resume/restart repeats the preflight and records a new attestation',
    /two attestations/,
    a.attestationFile !== b.attestationFile ? 'two attestations, each before any evaluation' : 'one attestation'
  );
}

// ----- the job (GPU Phase 6): an official run owns an isolated job of its study, held by this process -----
{
  const official = { allowUnaccepted: false, acceptanceFile: forged({}), runId: undefined, cacheDir: undefined };
  const jobGate = async (name: string, expect: RegExp, o: Partial<Parameters<typeof openOfficialGpuSession>[0]>) => {
    try {
      const s = await openOfficialGpuSession(spec({ ...official, ...o }));

      await s.pipeline?.close();
      await s.server.close();
      record('job', name, expect, `OPENED job ${s.attestation.job?.id} (attestation ${path.basename(s.attestationFile)})`);
      return s;
    } catch (e) {
      record('job', name, expect, (e as Error).message);
      return null;
    }
  };

  await jobGate('an official run (accepted record) without a job', /preflight-job: an official run owns an isolated job/, {});
  await jobGate('an official run with a job of another study', /preflight-job: .*belongs to research\/zz-elsewhere/, {
    job: heldJob('official-optimization', 'research/zz-elsewhere')
  });
  {
    const j = heldJob();

    j.release('released before the gate');
    await jobGate('an official run with a job this process released', /preflight-job: .*not held by this process/, { job: j });
  }
  await jobGate('an official run whose run id is not its job', /preflight-job: run id other is not the job's name/, {
    job: heldJob(),
    runId: 'other'
  });
  await jobGate('an official run with another dataset cache than its job', /preflight-job: dataset cache .* is not the job's/, {
    job: heldJob(),
    cacheDir: cacheDir
  });
  await jobGate('an official run with a job opened for a non-official purpose', /preflight-job: .*opened for purpose parity-test/, {
    job: heldJob('parity-test')
  });
  {
    const j = heldJob();
    const s = await jobGate('an official run with its held job opens the gate and records the job', /^OPENED job research\/gpu-phase14\/neg-/, {
      job: j
    });
    const ev = fs.readFileSync(j.files.events, 'utf8');

    record(
      'job',
      'the attestation names the job and the job logs the attestation; the dataset was exported into the job\'s own cache',
      /^job recorded$/,
      // the dataset in the job's own cache is the one attested (by content; the exporter names a window door fixture_<name>)
      s?.attestation.job?.id === j.id &&
      /"event":"attestation"/.test(ev) &&
      fs
        .readdirSync(j.dirs.dataset)
        .some((f) => f.endsWith('.gb2ds') && sha(path.join(j.dirs.dataset, f)) === s.attestation.dataset.sha256)
        ? 'job recorded'
        : `attestation job ${JSON.stringify(s?.attestation.job)}; events ${ev.slice(0, 200)}`
    );
    // a second writer of the job's archive: an EvalLab without the job context on the job's own directory
    try {
      new EvalLab({
        study: 'research/gpu-phase14',
        job: j.name,
        door: 'W-QUIET',
        doorPin: 'x',
        purpose: 'test',
        pool: { start: async () => {}, run: async () => {}, requestStop: () => {}, stopping: null, close: async () => {} },
        backend: 'gpu:x',
        codeDigest: 'x',
        cacheRoot: j.labCacheRoot
      });
      record('job', "a second writer of a held job's archive (an EvalLab without the job)", /JOB_ACTIVE/, 'opened');
    } catch (e) {
      record('job', "a second writer of a held job's archive (an EvalLab without the job)", /JOB_ACTIVE/, (e as Error).message);
    }
    // the same job opened again by another process while held
    const r = spawnSync(
      process.execPath,
      [
        '--no-maglev',
        '--experimental-transform-types',
        '--disable-warning=ExperimentalWarning',
        'src/gpu-jobs/tests/jobChild.ts',
        'job',
        'research/gpu-phase14',
        j.name,
        path.join(jobsRoot, 'cache'),
        path.join(jobsRoot, 'results'),
        '0',
        'resume'
      ],
      { cwd: repoRoot, encoding: 'utf8', timeout: 30000, input: '' }
    );

    record('job', 'the held job opened by another process (resume)', /JOB_ACTIVE/, r.stdout.trim());
    j.release('negative suite');
  }
  try {
    heldJob().release();
    openJob({
      study: 'research/gpu-phase14',
      job: `neg-${jobN - 1}`,
      identity: { suite: 'negative', n: jobN },
      purpose: 'official-optimization',
      cacheRoot: path.join(jobsRoot, 'cache'),
      resultsRoot: path.join(jobsRoot, 'results')
    });
    record('job', 'an existing job reopened as a new job (no resume)', /JOB_EXISTS/, 'opened');
  } catch (e) {
    record('job', 'an existing job reopened as a new job (no resume)', /JOB_EXISTS/, e instanceof JobError ? e.message : String(e));
  }
}

// ----- runtime failures of the attested pool -----
const runPool = async (
  name: string,
  expect: RegExp,
  o: {
    hooks?: string[];
    budgetMb?: number;
    tasks?: Task[];
    kill?: boolean;
    fault?: boolean;
    batchTimeoutMs?: number;
    domainFeatures?: bigint;
    cheat?: boolean;
    expectUuid?: string;
    capBase?: number;
    positive?: boolean;
    hostFault?: 'throw' | 'exit' | 'hang';
    otherDoor?: boolean;
    serial?: boolean;
  }
) => {
  const server = GpuServer.start({
    binary: dev,
    libDir: toolkitLib,
    allowFault: true,
    testHooks: o.hooks,
    vramBudgetMb: o.budgetMb
  });
  const info = await server.info();

  await server.load(ds.file);

  const ledger = path.join(tmp, `${name.replace(/\W+/g, '-')}.jsonl`);
  const pipe = o.serial
    ? null
    : await HostPipeline.start({
        door: o.otherDoor ? { ...door } : door,
        workers: hostWorkers,
        minShard: 8,
        allowFaultInjection: !!o.hostFault,
        opTimeoutMs: 5000
      });
  const pool = new GpuPool({
    door,
    session: null,
    server,
    uuid: o.expectUuid ?? info.uuid,
    ledgerFile: ledger,
    batchSize: 64,
    lingerMs: 5,
    batchTimeoutMs: o.batchTimeoutMs,
    domainFeatures: o.domainFeatures,
    capBase: o.capBase,
    ...(pipe ? { pipeline: pipe } : {})
  });
  const tasks = o.tasks ?? tasksOf(160);
  let returned = 0;
  let observed = '';
  const values = new Map<string, unknown>();

  if (o.cheat) pool.counters.cpuScored++; // a CPU evaluation slipping into the official counters
  if (o.fault) await server.fault().catch((e) => (observed = `fault: ${(e as Error).message} | `)); // a device trap: the server reports and exits
  try {
    const p = pool.run(tasks, (t, v) => {
      if (o.hostFault && returned === 63) pipe!.injectNextDecodeFault(o.hostFault, 1); // the next batch's decode fails in a worker
      returned++;
      values.set(t.k, v);
      if (o.kill && returned === 64) server.kill('SIGKILL');
    });

    await p;
    observed += `completed ${returned}/${tasks.length}; capacity retries ${pool.counters.capacityRetries}; CPU-scored ${pool.counters.cpuScored}`;
  } catch (e) {
    observed += (e as Error).message;
  }
  try {
    await pool.close();
  } catch (e) {
    observed += ` | close: ${(e as Error).message}`;
  }
  await pipe?.close();
  record(
    'runtime',
    name,
    expect,
    observed,
    o.cheat ? 0 : pool.counters.cpuScored,
    returned,
    o.positive ? returned === tasks.length : returned < tasks.length || o.cheat === true
  );
  return values;
};

await runPool('GPU out of memory (VRAM budget exceeded)', /GPU memory/, { budgetMb: 1 });
await runPool('the GPU server killed during a search', /exited|died|SIGKILL/, { kill: true });
await runPool('a corrupted batch response (a bit flipped after the device checksum)', /corrupted transfer/, {
  hooks: ['--test-corrupt-output']
});
await runPool('device execution counters that disagree (untrustworthy receipt)', /device counters/, {
  hooks: ['--test-bad-receipt']
});
await runPool('a receipt from another GPU', /receipt from GPU-/, {
  expectUuid: 'GPU-00000000-0000-0000-0000-000000000000'
});
await runPool('a stalled server (heartbeat lost)', /gpu-hang/, {
  hooks: ['--test-stall-ms', '8000'],
  batchTimeoutMs: 3000
});
await runPool('a device fault (trap) during the run', /CUDA error|exited|died/, { fault: true });
await runPool('a task outside the attested domain (mid-run capability re-check)', /capability-outside-domain/, {
  domainFeatures: domain.features & ~FEATURE.G_RETENTION,
  tasks: growthStrata(2, 'NEG-RET')
    .filter((s) => s.key.includes('retain=on'))
    .map((s) => ({ k: s.key, quad: s.quad, controls: s.controls, options: vOptions, detail: false }))
});
await runPool('a CPU-scored evaluation in the official counters (mid-run routing to the CPU)', /cpu-scored/, {
  cheat: true,
  tasks: tasksOf(4)
});
await runPool('a host worker that throws while decoding a batch (mid-job)', /injected decode failure/, {
  hostFault: 'throw'
});
await runPool('a host worker that exits while decoding a batch (mid-job)', /host worker \d+ exited \(7\)/, {
  hostFault: 'exit'
});
await runPool('a host worker that stops answering (mid-job)', /did not answer decode/, { hostFault: 'hang' });
await runPool('a host pipeline holding another door', /another door/, { otherDoor: true });
await runPool(
  'the serial host path still fails closed on a corrupted response (host workers 0)',
  /corrupted transfer/,
  { hooks: ['--test-corrupt-output'], serial: true }
);
// a capacity overflow is re-evaluated ON THE GPU and gives the same records as the normal capacities
{
  const small = await runPool(
    'a capacity overflow re-evaluated on the GPU (positive control)',
    /completed .* capacity retries [1-9]/,
    { capBase: 4, tasks: tasksOf(24), positive: true }
  );
  const normal = await runPool('the same tasks at normal capacities (reference for the retry)', /completed/, {
    tasks: tasksOf(24),
    positive: true
  });
  const same = [...normal.keys()].every((k) => canonHash(small.get(k)) === canonHash(normal.get(k)));

  record(
    'runtime',
    'records after the GPU capacity retry equal the normal run',
    /identical/,
    same ? 'identical' : 'differ',
    0,
    0,
    true
  );
}
// a corrupted dataset and invalid timestamps
{
  const bad = path.join(tmp, 'corrupt.gb2ds');
  const b = fs.readFileSync(ds.file);

  b[b.length - 9] = (b[b.length - 9] ?? 0) ^ 0xff; // the same byte flip as Phase 7 (typed for noUncheckedIndexedAccess)
  fs.writeFileSync(bad, b);
  const s = GpuServer.start({ binary: dev, libDir: toolkitLib });

  try {
    await s.load(bad);
    record('runtime', 'a corrupted dataset file', /checksum/, 'loaded');
  } catch (e) {
    record('runtime', 'a corrupted dataset file', /checksum/, (e as Error).message);
  }
  await s.close();
  const f = fixtureDoor(99, 120);

  f.sym.VGT.ds.bTime[5] = f.sym.VGT.ds.bTime[5]! + 0.5;
  try {
    exportDataset(f, tmp, 'invalid-times');
    record('runtime', 'invalid (non-integer) timestamps in a door', /non-integer|strictly increasing/, 'exported');
  } catch (e) {
    record(
      'runtime',
      'invalid (non-integer) timestamps in a door',
      /non-integer|strictly increasing/,
      (e as Error).message
    );
  }
}
// resume of an archive under another backend / evaluation code (changed fingerprint)
{
  const mk = (backend: string, codeDigest: string) =>
    new EvalLab({
      study: 'research/gpu-phase14',
      job: 'negative-binding',
      door: 'W-QUIET',
      doorPin: 'x',
      purpose: 'test',
      pool: {
        start: async () => {},
        run: async () => {},
        requestStop: () => {},
        stopping: null,
        close: async () => {}
      },
      backend,
      codeDigest,
      cacheRoot: tmp
    });
  const a = mk('gpu:A', 'code-1');

  await a.close();
  for (const [name, b, c] of [
    ['a resume under another GPU binary/backend', 'gpu:B', 'code-1'],
    ['a resume under changed evaluation code', 'gpu:A', 'code-2']
  ] as const)
    try {
      mk(b, c);
      record('runtime', name, /refused/, 'opened');
    } catch (e) {
      record('runtime', name, /refused/, (e as Error).message);
    }
}

// ----- GPU Phase 7: the risk-envelope delivery (group 'risk'): the pool and the Lab never release a record whose
// envelope does not match its request; a decoder fault is simulated by a proxy of the real server's complete() on the
// serial host path (the device ran the real batch; only the decoded results are altered before the pool sees them) -----
{
  const riskCfgs = [incumbentCfg('NL0'), ...randomSubjects(40, 'NEG-RISK').map((s) => s.cfg!)];
  const asTasks = (risk: boolean): Task[] =>
    riskCfgs.map((cfg) => ({
      k: `${evalKeyOf('W-QUIET', cfg, vOptions)}${risk ? RISK_KEY_SUFFIX : ''}`,
      quad: quadOf(cfg),
      controls: cfg.controls,
      options: vOptions,
      detail: false,
      ...(risk ? { risk: true } : {})
    }));
  const tampered = (server: GpuServer, mut: (rs: TaskResult[]) => void) =>
    new Proxy(server, {
      get(target, p) {
        if (p === 'complete')
          return (...a: Parameters<GpuServer['complete']>) => {
            const x = target.complete(...a);

            mut(x.results as never);
            return x;
          };
        const v = Reflect.get(target, p, target) as unknown;

        return typeof v === 'function' ? (v as (...x: unknown[]) => unknown).bind(target) : v;
      }
    });
  const riskPool = async (name: string, expect: RegExp, tasks: Task[], o: { mut?: (rs: TaskResult[]) => void; positive?: (v: Map<string, unknown>) => boolean } = {}) => {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    const info = await server.info();

    await server.load(ds.file);

    const pool = new GpuPool({
      door,
      session: null,
      server: o.mut ? tampered(server, o.mut) : server,
      uuid: info.uuid,
      ledgerFile: path.join(tmp, `risk-${name.replace(/\W+/g, '-')}.jsonl`),
      batchSize: 64,
      lingerMs: 5
    });
    const values = new Map<string, unknown>();
    let observed = '';

    try {
      await pool.run(tasks, (t, v) => values.set(t.k, v));
      observed = `completed ${values.size}/${tasks.length}`;
    } catch (e) {
      observed = (e as Error).message;
    }
    try {
      await pool.close();
    } catch (e) {
      observed += ` | close: ${(e as Error).message}`;
    }
    record('risk', name, expect, observed, pool.counters.cpuScored, values.size, o.positive ? values.size === tasks.length && o.positive(values) : values.size === 0);
    return values;
  };

  // positive control: risk and plain tasks in one batch; every risk value = the plain record + a valid envelope
  await riskPool('risk and plain tasks in one batch: envelope delivered only where requested, records unchanged (positive control)', /completed 82\/82/, [...asTasks(true), ...asTasks(false)], {
    positive: (v) =>
      asTasks(false).every((t) => {
        const plain = v.get(t.k) as Record<string, unknown>;
        const risk = v.get(`${t.k}${RISK_KEY_SUFFIX}`) as Record<string, unknown>;
        const { envelope, ...rest } = risk;

        checkEnvelope(envelope, t.k);
        return !('envelope' in plain) && canonHash(rest) === canonHash(plain);
      })
  });
  await riskPool('a risk task whose decoded result lost its envelope', /risk-envelope-mismatch.*requested the risk envelope but none was returned/, asTasks(true), {
    mut: (rs) => rs.forEach((r) => (r.envelope = null))
  });
  await riskPool('a plain task whose decoded result carries an envelope', /risk-envelope-mismatch.*returned a risk envelope it did not request/, asTasks(false), {
    mut: (rs) => rs.forEach((r) => (r.envelope = { bankedDdMarked: 0, bankedDdLiquidation: 0, principalLossMarked: 0, principalLossLiquidation: 0 }))
  });
  // the Lab validates the delivered value: an envelope with a non-finite or inconsistent field is never archived
  for (const [what, bad] of [
    ['a non-finite principal loss', (e: NonNullable<TaskResult['envelope']>) => (e.principalLossLiquidation = NaN)],
    ['a liquidation banked DD below the marked one', (e: NonNullable<TaskResult['envelope']>) => (e.bankedDdLiquidation = e.bankedDdMarked - 1)],
    ['a negative banked DD', (e: NonNullable<TaskResult['envelope']>) => (e.bankedDdMarked = -1)]
  ] as const) {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    const info = await server.info();

    await server.load(ds.file);

    const pool = new GpuPool({
      door,
      session: null,
      server: tampered(server, (rs) => rs.forEach((r) => r.envelope && bad(r.envelope))),
      uuid: info.uuid,
      ledgerFile: path.join(tmp, `risk-lab-${jobN}.jsonl`),
      batchSize: 64,
      lingerMs: 5
    });
    const labJob = `neg-risk-lab-${jobN++}`;
    const lab = new EvalLab({
      study: 'research/gpu-phase14',
      job: labJob,
      door: 'W-QUIET',
      doorPin: 'negative',
      purpose: 'parity-test: negative',
      pool,
      backend: 'gpu:negative',
      codeDigest: 'negative',
      cacheRoot: path.join(tmp, 'risk-labs')
    });
    let observed = '';

    await lab.open();
    try {
      await lab.evalMany(riskCfgs.map((cfg) => ({ cfg, options: vOptions, risk: true })));
      observed = 'archived';
    } catch (e) {
      observed = (e as Error).message;
    }
    const archived = lab.store.count('points');

    await lab.close().catch(() => undefined);
    record('risk', `the Lab refuses a delivered envelope with ${what} (nothing archived)`, /risk envelope/, observed, 0, archived, archived === 0);
  }
}

// ----- GPU Phase 11: the per-D1-book emergency protection (group 'emergency') -----
{
  const emCfgs = [incumbentCfg('NL0'), ...randomSubjects(40, 'NEG-EM').map((s) => s.cfg!)];
  const AND = { family: 'AND' as const, tBps: 975, n: 1, rBps: 100 };
  const emOf = (i: number) => (i % 2 ? emergencyOf('mixed', `NEG-EM-${i}`, 'NEG-EM') : null);
  const emTasks = (): Task[] =>
    emCfgs.map((cfg, i) => {
      const em = emOf(i);

      return {
        k: `${evalKeyOf('W-QUIET', cfg, vOptions)}${emergencyKeySuffix(em)}`,
        quad: quadOf(cfg),
        controls: cfg.controls,
        options: vOptions,
        detail: false,
        ...(em ? { emergency: em } : {})
      };
    });
  const tamperedEm = (server: GpuServer, mut: (rs: TaskResult[]) => void) =>
    new Proxy(server, {
      get(target, p) {
        if (p === 'complete')
          return (...a: Parameters<GpuServer['complete']>) => {
            const x = target.complete(...a);

            mut(x.results as never);
            return x;
          };
        const v = Reflect.get(target, p, target) as unknown;

        return typeof v === 'function' ? (v as (...x: unknown[]) => unknown).bind(target) : v;
      }
    });
  const emPool = async (name: string, expect: RegExp, tasks: Task[], o: { mut?: (rs: TaskResult[]) => void; positive?: (v: Map<string, unknown>) => boolean; binary?: string } = {}) => {
    const server = GpuServer.start({ binary: o.binary ?? dev, libDir: toolkitLib });
    const info = await server.info();

    await server.load(ds.file);

    const pool = new GpuPool({
      door,
      session: null,
      server: o.mut ? tamperedEm(server, o.mut) : server,
      uuid: info.uuid,
      ledgerFile: path.join(tmp, `em-${name.replace(/\W+/g, '-').slice(0, 60)}.jsonl`),
      batchSize: 64,
      lingerMs: 5
    });
    const values = new Map<string, unknown>();
    let observed = '';

    try {
      await pool.run(tasks, (t, v) => values.set(t.k, v));
      observed = `completed ${values.size}/${tasks.length}`;
    } catch (e) {
      observed = (e as Error).message;
    }
    try {
      await pool.close();
    } catch (e) {
      observed += ` | close: ${(e as Error).message}`;
    }
    record('emergency', name, expect, observed, pool.counters.cpuScored, values.size, o.positive ? values.size === tasks.length && o.positive(values) : values.size === 0);
  };
  const refused = (name: string, expect: RegExp, f: () => unknown) => {
    let observed = 'accepted';

    try {
      f();
    } catch (e) {
      observed = `${e instanceof EmergencyConfigError || e instanceof CapabilityError ? e.constructor.name : 'Error'}: ${(e as Error).message}`;
    }
    record('emergency', name, expect, observed);
  };

  // positive control: emergency and plain tasks in one batch; counters only where requested; every record = the CPU reference
  await emPool('emergency and plain tasks in one batch: counters only where requested, records = the CPU reference (positive control)', /completed 41\/41/, emTasks(), {
    positive: (v) =>
      emTasks().every((t) => {
        const r = v.get(t.k) as Record<string, unknown>;

        return (t.emergency ? 'em' in r : !('em' in r)) && canonHash(r) === canonHash(evaluateEm(door, t.quad, t.controls, t.emergency ?? null, vOptions, { cache: false }));
      })
  });
  await emPool('a task with policies whose decoded result lost its emergency counters', /emergency-output-mismatch/, emTasks().filter((t) => t.emergency), {
    mut: (rs) =>
      rs.forEach((r) => {
        r.em = {};
        if (r.record) delete (r.record as { em?: unknown }).em;
      })
  });
  await emPool('a plain task whose decoded result carries emergency counters', /emergency-output-mismatch/, emTasks().filter((t) => !t.emergency), {
    mut: (rs) => rs.forEach((r) => (r.em = { 'D1:GDX': r.em['D1:VGT'] ?? ({} as never) }))
  });
  await emPool('the accepted Phase 9 server (protocol v2) refuses a v5 batch with emergency policies (stale version)', /unsupported batch version|BAD_VERSION|version/i, emTasks(), { binary: phase9 });
  for (const bit of [36n, 37n, 38n, 39n]) {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    const info = await server.info();
    let observed = 'evaluated';

    await server.load(ds.file);
    try {
      await server.evaluate(door, emTasks().slice(0, 4), { extraFeatures: 1n << bit }, info.uuid);
    } catch (e) {
      observed = (e as Error).message;
    }
    await server.close().catch(() => undefined);
    record('emergency', `capability bit ${bit} (taken by an unmerged branch) stays refused by the final binary`, /unsupported features/, observed);
  }
  // the encoder and the Lab refuse before anything reaches the GPU
  refused('the encoder refuses an off-grid threshold (990 bps)', /EmergencyConfigError.*outside the supported domain/, () =>
    encodeTask(door, { ...emTasks()[0]!, emergency: { version: 1, books: { 'D1:GDX': { ...AND, tBps: 990 } } } }, 0, 0)
  );
  refused('the encoder refuses an unknown version', /EmergencyConfigError.*version 2/, () =>
    encodeTask(door, { ...emTasks()[0]!, emergency: { version: 2, books: {} } as never }, 0, 0)
  );
  refused('the encoder refuses a parameter the family does not use (n on REC)', /EmergencyConfigError.*n is not a parameter of REC/, () =>
    encodeTask(door, { ...emTasks()[0]!, emergency: { version: 1, books: { 'D1:GDX': { family: 'REC', tBps: 800, rBps: 200, n: 2 } } } as never }, 0, 0)
  );
  refused('the encoder refuses a policy on a Growth book', /EmergencyConfigError.*not a D1 book/, () =>
    encodeTask(door, { ...emTasks()[0]!, emergency: { version: 1, books: { 'G:VGT': AND } } as never }, 0, 0)
  );
  refused('the encoder refuses a policy on a disabled D1 book', /EmergencyConfigError.*disabled/, () =>
    encodeTask(door, { ...emTasks()[0]!, options: { enabled: { 'D1:GDX': false } }, emergency: { version: 1, books: { 'D1:GDX': AND } } }, 0, 0)
  );
  refused('the encoder refuses emergency policies with whole shares (unequal virtual/funded principal)', /EmergencyConfigError.*whole shares/, () =>
    encodeTask(door, { ...emTasks()[0]!, options: { ...vOptions, wholeShares: true }, emergency: { version: 1, books: { 'D1:GDX': AND } } }, 0, 0)
  );
  for (const [what, item] of [
    ['an out-of-domain policy (n 11)', { cfg: emCfgs[1]!, options: vOptions, emergency: { version: 1 as const, books: { 'D1:GDX': { ...AND, n: 11 } } } }],
    ['policies with whole shares', { cfg: emCfgs[2]!, options: { ...vOptions, wholeShares: true }, emergency: { version: 1 as const, books: { 'D1:GDX': AND } } }]
  ] as const) {
    let evaluated = 0;
    const pool = {
      start: async () => undefined,
      run: async () => {
        evaluated++;
      },
      requestStop: () => undefined,
      stopping: null,
      close: async () => undefined
    };
    const lab = new EvalLab({
      study: 'research/gpu-phase14',
      job: `neg-em-lab-${jobN++}`,
      door: 'W-QUIET',
      doorPin: 'negative',
      purpose: 'parity-test: negative',
      pool: pool as never,
      backend: 'gpu:negative',
      codeDigest: 'negative',
      cacheRoot: path.join(tmp, 'em-labs')
    });
    let observed = 'evaluated';

    await lab.open();
    try {
      await lab.evalMany([item as never]);
    } catch (e) {
      observed = (e as Error).message;
    }
    await lab.close().catch(() => undefined);
    record('emergency', `the Lab refuses ${what} before the pool (nothing evaluated)`, /emergency configuration/, observed, 0, evaluated, evaluated === 0);
  }
  // the Lab never archives a delivered record whose emergency counters do not match its key
  {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    const info = await server.info();

    await server.load(ds.file);

    const pool = new GpuPool({
      door,
      session: null,
      server: tamperedEm(server, (rs) => rs.forEach((r) => r.record && delete (r.record as { em?: unknown }).em)),
      uuid: info.uuid,
      ledgerFile: path.join(tmp, `em-lab-${jobN}.jsonl`),
      batchSize: 64,
      lingerMs: 5
    });
    const lab = new EvalLab({
      study: 'research/gpu-phase14',
      job: `neg-em-lab-${jobN++}`,
      door: 'W-QUIET',
      doorPin: 'negative',
      purpose: 'parity-test: negative',
      pool,
      backend: 'gpu:negative',
      codeDigest: 'negative',
      cacheRoot: path.join(tmp, 'em-labs')
    });
    let observed = '';

    await lab.open();
    try {
      await lab.evalMany(emCfgs.slice(0, 8).map((cfg) => ({ cfg, options: vOptions, emergency: { version: 1 as const, books: { 'D1:GDX': AND } } })));
      observed = 'archived';
    } catch (e) {
      observed = (e as Error).message;
    }
    const archived = lab.store.count('points');

    await lab.close().catch(() => undefined);
    record('emergency', 'a decoded record whose counters were dropped is never archived (pool or Lab)', /emergency/, observed, 0, archived, archived === 0);
  }
  // the official gate with a domain that reaches the emergency protection
  const emDomain = withEmergencyDomain(domain, incumbents().NL0.quad.d1.VGT, fullSearchDomain());
  {
    const name = 'the official gate with an emergency domain opens on the final binary; its parity includes the emergency subjects (positive control)';

    try {
      const s = await openOfficialGpuSession(spec({ domain: emDomain, job: heldJob(), runId: undefined, cacheDir: undefined }));

      await s.pipeline?.close();
      await s.server.close();
      record('emergency', name, /OPENED.*E:NL0/, `OPENED parity ${s.attestation.parity.identical}/${s.attestation.parity.subjects} keys ${s.attestation.parity.keys.join(',')}`, 0, 0, s.attestation.parity.identical === s.attestation.parity.subjects && s.attestation.domain.features.includes('D1_EMERGENCY'));
    } catch (e) {
      record('emergency', name, /OPENED/, (e as Error).message);
    }
  }
  {
    const name = 'the official gate with an emergency domain refuses a wrong kernel (perturbed build): the parity subjects differ';

    try {
      const s = await openOfficialGpuSession(spec({ domain: emDomain, binary: perturbed, job: heldJob(), runId: undefined, cacheDir: undefined }));

      await s.pipeline?.close();
      await s.server.close();
      record('emergency', name, /preflight-parity/, 'OPENED');
    } catch (e) {
      record('emergency', name, /preflight-parity/, (e as Error).message);
    }
  }
  // a job's identity names its emergency settings: a resume with other settings is refused
  {
    const study = 'research/gpu-phase14';
    const base = { study, job: `neg-em-identity-${jobN++}`, purpose: 'parity-test', cacheRoot: path.join(jobsRoot, 'cache'), resultsRoot: path.join(jobsRoot, 'results') };
    const j = openJob({ ...base, identity: { emmini: { domain: 'mixed', population: 32 } } });

    j.release('test');
    try {
      openJob({ ...base, resume: true, identity: { emmini: { domain: 'fixed', population: 32 } } });
      record('emergency', 'a job resumed with other emergency settings (another definition)', /JOB_IDENTITY_CONFLICT/, 'opened');
    } catch (e) {
      record('emergency', 'a job resumed with other emergency settings (another definition)', /JOB_IDENTITY_CONFLICT/, (e as Error).message);
    }
  }
  // the adopted N/emergency overlay object keeps its CPU-only contract (its identity and replay unchanged)
  refused('the N/emergency overlay object under an official purpose is refused (OVERLAY_OFFICIAL_REFUSED)', /OVERLAY_OFFICIAL_REFUSED/, () =>
    requireOverlayCpuPurpose('official-optimization', {})
  );
  refused('the N/emergency overlay object handed to a GPU evaluation is refused (map it to the generic configuration)', /OVERLAY_GPU_UNSUPPORTED/, () =>
    refuseGpuEvaluation(nEmergencyOverlay())
  );
}

// ----- GPU Phase 12: the D1-only shared-capital pool (group 'pool'); GPU Phase 13: the unconditional maximum hold (group
// 'cap', the same helpers recording under G) -----
let G = 'pool';
{
  const { poolFixtureDoor } = await import('../../src/gpu-phase14/fixtures.ts');
  const { randomPoolSubjects, searchPoolDomain } = await import('../../src/gpu-phase14/poolSubjects.ts');
  const { exportPoolDataset } = await import('../../src/gpu-backend/dataset.ts');
  const { encodeBatch } = await import('../../src/gpu-backend/batch.ts');
  const { d1PoolDomain } = await import('../../src/gpu-backend/domain.ts');
  const { PoolIn, MAX_POOL_BOOKS } = await import('../../src/gpu-backend/layout.ts');
  const { canonicalTopology, topologyOf } = await import('../../src/d1-pools/topology.ts');
  const { canonicalCandidate, PoolConfigError } = await import('../../src/d1-pools/config.ts');
  const { evaluatePool } = await import('../../src/d1-pools/evaluate.ts');
  const pdoor = poolFixtureDoor(7, { n: 5, sessions: 300 });
  const pds = exportPoolDataset(pdoor, path.join(tmp, 'pool-ds'));
  const pt = topologyOf(pdoor.symbols);
  const psubs = randomPoolSubjects(pt, 24, 'NEG-POOL', 'mixed');
  const ptasks = () => psubs.map((x) => ({ k: `NEG-POOL|${x.key}`, pool: x.cand, options: {}, detail: false }));
  const ANDp = { family: 'AND' as const, tBps: 975, n: 1, rBps: 100 };
  const pdom = searchPoolDomain(pt, 'mixed');
  const pfeat = d1PoolDomain(pdom);
  const refusedP = (name: string, expect: RegExp, f: () => unknown) => {
    let observed = 'accepted';

    try {
      f();
    } catch (e) {
      observed = `${(e as Error).constructor.name}: ${(e as Error).message}`;
    }
    record(G, name, expect, observed);
  };
  const poolRun = async (
    name: string,
    expect: RegExp,
    tasks: { k: string }[],
    o: { mut?: (rs: TaskResult[]) => void; positive?: (v: Map<string, unknown>) => boolean; binary?: string; door?: unknown; dataset?: string } = {}
  ) => {
    const server = GpuServer.start({ binary: o.binary ?? dev, libDir: toolkitLib });
    const info = await server.info();
    let observed = '';
    const values = new Map<string, unknown>();
    let pool: GpuPool | null = null;

    try {
      await server.load(o.dataset ?? pds.file);
      pool = new GpuPool({
        door: (o.door ?? pdoor) as never,
        session: null,
        server: o.mut ? tamperedPool(server, o.mut) : server,
        uuid: info.uuid,
        ledgerFile: path.join(tmp, `pool-${name.replace(/\W+/g, '-').slice(0, 60)}.jsonl`),
        batchSize: 64,
        lingerMs: 5
      });
      await pool.run(tasks as never, (t, v) => values.set((t as { k: string }).k, v));
      observed = `completed ${values.size}/${tasks.length}`;
    } catch (e) {
      observed = (e as Error).message;
    }
    try {
      if (pool) await pool.close();
      else await server.close();
    } catch (e) {
      observed += ` | close: ${(e as Error).message}`;
    }
    record(G, name, expect, observed, pool?.counters.cpuScored ?? 0, values.size, o.positive ? values.size === tasks.length && o.positive(values) : values.size === 0);
  };
  const tamperedPool = (server: GpuServer, mut: (rs: TaskResult[]) => void) =>
    new Proxy(server, {
      get(target, p) {
        if (p === 'complete')
          return (...a: Parameters<GpuServer['complete']>) => {
            const x = target.complete(...a);

            mut(x.results as never);
            return x;
          };
        const v = Reflect.get(target, p, target) as unknown;

        return typeof v === 'function' ? (v as (...x: unknown[]) => unknown).bind(target) : v;
      }
    });
  // a raw pool batch: valid tasks encoded, then one candidate's bytes changed (the server's own admission must refuse)
  const rawPool = async (name: string, expect: RegExp, mutate: (buf: Buffer, at: number) => void, o: { binary?: string; dataset?: string; kind?: number } = {}) => {
    const server = GpuServer.start({ binary: o.binary ?? dev, libDir: toolkitLib });
    let observed = 'evaluated';

    try {
      await server.info();
      await server.load(o.dataset ?? pds.file);

      const enc = encodeBatch(pdoor, ptasks().slice(0, 4) as never, { returnTrades: false });
      const at = 64 + 2 * PoolIn.size; // the third candidate (the header is 64 bytes)

      mutate(enc.buffer, at);
      if (o.kind !== undefined) enc.buffer.writeUInt32LE(o.kind, 52);
      await server.submit({ enc } as never);
    } catch (e) {
      observed = (e as Error).message;
    }
    await server.close().catch(() => server.kill());
    record(G, name, expect, observed);
  };
  const off = PoolIn.offsets;

  // positive control: a five-book pool through the GPU pool; every record = the CPU reference
  await poolRun('a five-book D1 pool through the GPU pool: records = the CPU reference (positive control)', /completed 24\/24/, ptasks(), {
    positive: (v) => ptasks().every((t) => canonHash(v.get(t.k)) === canonHash(evaluatePool(pdoor, t.pool, {}, { cache: false })))
  });
  // the door decides the kind: a legacy task on a pool door, a pool task on a legacy door
  await poolRun('a legacy task on a D1-pool door is refused before encoding', /a legacy task on a D1-pool door/, tasksOf(2, 'NEG-POOL-L'));
  await poolRun('a D1-pool task on a legacy door is refused before encoding', /a D1-pool task on a legacy door/, ptasks(), { door, dataset: ds.file });
  // topology and candidate validation (the Lab and the encoder call them; nothing reaches the GPU)
  for (const n of [6, 7])
    refusedP(`a pool of ${n} books is refused (the code limit is ${MAX_POOL_BOOKS})`, /PoolTopologyError.*1 to 5 books/, () =>
      canonicalTopology({ version: 1, books: Array.from({ length: n }, (_v, i) => ({ id: `D1:S${i}`, symbol: `S${i}` })) })
    );
  refusedP('duplicate symbols in one pool are refused', /PoolTopologyError.*appears twice/, () => topologyOf(['AAA', 'BBB', 'AAA']));
  refusedP('a malformed symbol is refused', /PoolTopologyError.*not a valid ticker/, () => topologyOf(['AAA', 'b-b']));
  refusedP('a book id that is not D1:<symbol> is refused (invalid book mapping)', /PoolTopologyError.*must be "D1:BBB"/, () =>
    canonicalTopology({ version: 1, books: [{ id: 'D1:AAA', symbol: 'AAA' }, { id: 'G:BBB', symbol: 'BBB' }] })
  );
  refusedP('a tie order that is not a permutation of the books is refused', /PoolTopologyError.*exactly once/, () =>
    canonicalTopology({ ...pt, tieOrder: [pt.tieOrder[0], pt.tieOrder[0], ...pt.tieOrder.slice(2)] })
  );
  refusedP('a policy on a book outside the topology (unknown book) is refused', /PoolConfigError.*not a D1 book of the evaluation/, () =>
    canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { 'D1:ZZZ': ANDp } } })
  );
  refusedP('a policy on a Growth book is refused', /PoolConfigError.*not a D1 book/, () =>
    canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { 'G:AAA': ANDp } } })
  );
  refusedP('an off-grid threshold (990 bps) is refused', /PoolConfigError.*outside the supported domain/, () =>
    canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { [pt.books[0]!.id]: { ...ANDp, tBps: 990 } } } })
  );
  refusedP('an inactive parameter (n on REC) is refused', /PoolConfigError.*n is not a parameter of REC/, () =>
    canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { [pt.books[0]!.id]: { family: 'REC', tBps: 800, rBps: 200, n: 2 } } } })
  );
  refusedP('a D1 phenotype outside the evaluator domain (tickWindowSize 301) is refused', /PoolConfigError.*tickWindowSize 301/, () =>
    canonicalCandidate({ ...psubs[0]!.cand, d1: { ...psubs[0]!.cand.d1, [pt.books[0]!.id]: { ...psubs[0]!.cand.d1[pt.books[0]!.id]!, tickWindowSize: 301 } } })
  );
  // the Lab refuses unsupported combinations before the pool (nothing evaluated)
  for (const [what, item, expect] of [
    ['a policy on a disabled pool book', { pool: canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { [pt.books[1]!.id]: ANDp } } }), options: { enabled: { [pt.books[1]!.id]: false } } }, /disabled in this evaluation/],
    ['a pool policy with whole shares', { pool: canonicalCandidate({ ...psubs[0]!.cand, emergency: { version: 1, books: { [pt.books[1]!.id]: ANDp } } }), options: { wholeShares: true } }, /whole shares/],
    ['an unsupported pool option (a tieOrder option: the tie order belongs to the topology)', { pool: psubs[0]!.cand, options: { tieOrder: pt.tieOrder } }, /unknown or unsupported key "tieOrder"/],
    ['every book disabled', { pool: canonicalCandidate({ ...psubs[0]!.cand, emergency: null }), options: { enabled: Object.fromEntries(pt.books.map((b) => [b.id, false])) } }, /at least one book must be enabled/]
  ] as const) {
    let evaluated = 0;
    const fake = { start: async () => undefined, run: async () => void evaluated++, requestStop: () => undefined, stopping: null, close: async () => undefined };
    const lab = new EvalLab({ study: 'research/gpu-phase14', job: `neg-pool-lab-${jobN++}`, door: pdoor.name, doorPin: 'negative', purpose: 'parity-test: negative', pool: fake as never, backend: 'gpu:negative', codeDigest: 'negative', cacheRoot: path.join(tmp, 'pool-labs') });
    let observed = 'evaluated';

    await lab.open();
    try {
      await lab.evalMany([item as never]);
    } catch (e) {
      observed = (e as Error).message;
    }
    await lab.close().catch(() => undefined);
    record(G, `the Lab refuses ${what} before the pool (nothing evaluated)`, expect, observed, 0, evaluated, evaluated === 0);
  }
  // a candidate book whose symbol the door lacks: the encoder refuses the batch (nothing evaluated, nothing released)
  {
    const other = topologyOf(['AAA', 'BBB', 'XYZ']);
    const s0 = randomPoolSubjects(other, 2, 'NEG-POOL-X', 'off');

    await poolRun('a pool book whose symbol is not on the door is refused before the GPU', /has no data for D1:XYZ/, s0.map((x) => ({ k: x.key, pool: x.cand, options: {}, detail: false })));
  }
  // the server's own admission of raw pool batches (each a whole-batch refusal)
  await rawPool('the server refuses a pool candidate of 6 books', /a D1 pool has 1 to 5 books/, (b, at) => b.writeUInt32LE(6, at + off.nBooks!));
  await rawPool('the server refuses two books on one symbol slot', /share one symbol slot/, (b, at) => b.writeInt32LE(b.readInt32LE(at + off.sym!), at + off.sym! + 4));
  await rawPool('the server refuses a symbol slot outside the loaded dataset', /outside the loaded dataset/, (b, at) => b.writeInt32LE(4 + 3, at + off.sym!));
  await rawPool('the server refuses a tie order that is not a permutation', /not a permutation/, (b, at) => b.writeInt32LE(b.readInt32LE(at + off.tie!), at + off.tie! + 4));
  await rawPool('the server refuses a present flag that differs from the enabled book', /present books differ/, (b, at) => b.writeInt32LE(0, at + off.present!));
  await rawPool('the server refuses a pool candidate without the pool capability bit', /without the D1-pool capability bit/, (b, at) => b.writeBigUInt64LE(b.readBigUInt64LE(at + off.features!) & ~FEATURE.D1_POOL, at + off.features!));
  // GPU Phase 13: bit 42 is the cap's (F_D1_HOLD_CAP); GPU Phase 14: bit 43 is the cooldown's (F_D1_CAP_COOLDOWN): bit 44 is
  // the unknown one
  await rawPool('the server refuses an unknown capability bit on a pool candidate (bit 44)', /unsupported features/, (b, at) => b.writeBigUInt64LE(b.readBigUInt64LE(at + off.features!) | (1n << 44n), at + off.features!));
  await rawPool('the server refuses an unknown batch kind (2)', /unknown batch kind 2/, () => undefined, { kind: 2 });
  await rawPool('the server refuses a pool batch on a legacy (v2) dataset', /a D1-pool batch needs a v3/, () => undefined, { dataset: ds.file });
  // GPU Phase 14: the servers of the records before this study (GPU Phase 13's gb13, protocol v7; Phase 12's gb12, v6)
  // refuse a v8 batch
  await rawPool('the accepted Phase 13 server (protocol v7) refuses a v8 pool batch', /bad dataset magic|unsupported batch version|version/i, () => undefined, { binary: path.join(repoRoot, 'research', 'gpu-phase13', 'build', 'gb13') });
  await rawPool('the accepted Phase 12 server (protocol v6) refuses a v8 pool batch', /bad dataset magic|unsupported batch version|version/i, () => undefined, { binary: path.join(repoRoot, 'research', 'gpu-phase12', 'build', 'gb12') });
  {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    let observed = 'evaluated';

    try {
      await server.info();
      await server.load(pds.file);
      await server.evaluate(door, tasksOf(2, 'NEG-POOL-L2'), {});
    } catch (e) {
      observed = (e as Error).message;
    }
    await server.close().catch(() => server.kill());
    record(G, 'the server refuses a legacy batch on a pool (v3) dataset', /a legacy batch needs a v2/, observed);
  }
  {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    let observed = 'evaluated';

    try {
      await server.info();
      await server.load(pds.file);

      const enc = encodeBatch(door, tasksOf(2, 'NEG-POOL-L3'), {});

      enc.buffer.writeBigUInt64LE(enc.buffer.readBigUInt64LE(64 + 8) | FEATURE.D1_POOL, 64 + 8);
      await server.load(ds.file);
      await server.submit({ enc } as never);
    } catch (e) {
      observed = (e as Error).message;
    }
    await server.close().catch(() => server.kill());
    record(G, 'the server refuses a legacy candidate carrying the pool capability bit', /legacy candidate carries the D1-pool capability bit/, observed);
  }
  // decoded outputs that do not match their request are withheld (pool) and never archived (Lab)
  const withPolicy = ptasks().filter((t) => t.pool.emergency);

  await poolRun('a pool task with policies whose decoded result lost its emergency counters', /emergency-output-mismatch/, withPolicy, {
    mut: (rs) => rs.forEach((r) => {
      r.em = {};
      if (r.record) (r.record as { em?: unknown }).em = {};
    })
  });
  await poolRun('a pool task whose decoded result gained counters on a book without a policy', /emergency-output-mismatch/, randomPoolSubjects(pt, 8, 'NEG-POOL-OFF', 'off').map((x) => ({ k: `NEG-POOL-OFF|${x.key}`, pool: x.cand, options: {}, detail: false })), {
    mut: (rs) => rs.forEach((r) => (r.em = { [pt.books[0]!.id]: {} as never }))
  });
  {
    const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
    const info = await server.info();

    await server.load(pds.file);

    const pool = new GpuPool({ door: pdoor as never, session: null, server: tamperedPool(server, (rs) => rs.forEach((r) => r.record && ((r.record as { id: string }).id = 'dp1-0000000000000000'))), uuid: info.uuid, ledgerFile: path.join(tmp, `pool-lab-${jobN}.jsonl`), batchSize: 64, lingerMs: 5 });
    const lab = new EvalLab({ study: 'research/gpu-phase14', job: `neg-pool-lab-${jobN++}`, door: pdoor.name, doorPin: 'negative', purpose: 'parity-test: negative', pool, backend: 'gpu:negative', codeDigest: 'negative', cacheRoot: path.join(tmp, 'pool-labs') });
    let observed = '';

    await lab.open();
    try {
      await lab.evalMany(psubs.slice(0, 6).map((x) => ({ pool: x.cand, options: {} })));
      observed = 'archived';
    } catch (e) {
      observed = (e as Error).message;
    }
    const archived = lab.store.count('points');

    await lab.close().catch(() => undefined);
    record(G, 'a delivered pool record with another identity is never archived (Lab)', /identity .* is not the candidate's/, observed, 0, archived, archived === 0);
  }
  // the official gate with pool doors and domains
  const pspec = (o: Partial<Parameters<typeof openOfficialGpuSession>[0]> = {}) => spec({ door: pdoor, domain: pfeat, poolDomain: pdom, job: heldJob(), runId: undefined, cacheDir: undefined, ...o });
  const poolGate = async (name: string, expect: RegExp, o: Partial<Parameters<typeof openOfficialGpuSession>[0]>, positive?: (s: Awaited<ReturnType<typeof openOfficialGpuSession>>) => boolean) => {
    try {
      const s = await openOfficialGpuSession(pspec(o));

      await s.pipeline?.close();
      await s.server.close();
      record(G, name, expect, `OPENED pool ${JSON.stringify(s.attestation.pool)} parity ${s.attestation.parity.identical}/${s.attestation.parity.subjects}`, 0, 0, positive ? positive(s) : true);
    } catch (e) {
      record(G, name, expect, (e as Error).message);
    }
  };

  await poolGate('the official gate with a five-book pool domain opens on the final binary; its pool parity subjects are identical (positive control)', /OPENED pool .*"books":5.*parity (\d+)\/\1/, {}, (s) => s.attestation.parity.identical === s.attestation.parity.subjects && s.attestation.parity.keys.every((k) => k.startsWith('PP:')));
  await poolGate('a pool door with a legacy (Assignment 3) domain is refused', /preflight-topology.*pool door needs a pool domain/, { domain });
  await poolGate('a legacy door with a pool domain is refused', /preflight-topology.*pool domain on a legacy door/, { door });
  await poolGate('a pool door without its PoolDomain is refused', /preflight-topology.*needs its PoolDomain/, { poolDomain: undefined });
  await poolGate('pool features not derived from the given PoolDomain are refused', /preflight-topology.*not derived from this PoolDomain/, { poolDomain: searchPoolDomain(pt, 'off') });
  await poolGate('a topology whose symbols are not on the door is refused', /preflight-topology.*not all on the door/, (() => {
    const t3 = topologyOf(['AAA', 'BBB', 'XYZ']);
    const d3 = searchPoolDomain(t3, 'off');

    return { poolDomain: d3, domain: d1PoolDomain(d3) };
  })());
  await poolGate('the official gate with a pool domain refuses a wrong kernel (perturbed build): the pool parity subjects differ', /preflight-parity/, { binary: perturbed });
  await poolGate('a forged ACCEPTED record WITHOUT a pool capability (a Phase 11-style record) refuses every pool run', /preflight-topology.*accepts no D1-only pool topology/, { allowUnaccepted: false, acceptanceFile: forged({}) });
  await poolGate('a forged record accepting at most four books refuses a five-book pool', /preflight-topology.*5 book\(s\) is outside the accepted capability/, {
    allowUnaccepted: false,
    acceptanceFile: forged({ poolCapability: { kind: 'd1-only shared-capital pool', maxBooks: 4, sizes: [1, 2, 3, 4], emergency: ['off', 'fixed', 'search'], topologyVersion: 1, candidateVersion: 1, protocolVersion: 6, datasetVersion: 3 } })
  });
  {
    const p4 = poolFixtureDoor(7, { n: 4, sessions: 300 });
    const d4 = searchPoolDomain(topologyOf(p4.symbols), 'mixed');

    await poolGate('the same forged four-book record opens a four-book pool (positive control of the capability check)', /OPENED pool .*"books":4/, {
      allowUnaccepted: false,
      door: p4,
      poolDomain: d4,
      domain: d1PoolDomain(d4),
      acceptanceFile: forged({ poolCapability: { kind: 'd1-only shared-capital pool', maxBooks: 4, sizes: [1, 2, 3, 4], emergency: ['off', 'fixed', 'search'], topologyVersion: 1, candidateVersion: 1, protocolVersion: 6, datasetVersion: 3 } })
    });
  }
  // a job's identity names its pool settings: a resume with another topology is refused
  {
    const base = { study: 'research/gpu-phase14', job: `neg-pool-identity-${jobN++}`, purpose: 'parity-test', cacheRoot: path.join(jobsRoot, 'cache'), resultsRoot: path.join(jobsRoot, 'results') };
    const j = openJob({ ...base, identity: { poolDoor: { kind: 'pool-fixture', seed: 1, n: 5 }, poolmini: { domain: 'mixed' } } });

    j.release('test');
    try {
      openJob({ ...base, resume: true, identity: { poolDoor: { kind: 'pool-fixture', seed: 1, n: 4 }, poolmini: { domain: 'mixed' } } });
      record(G, 'a pool job resumed with another topology (another definition)', /JOB_IDENTITY_CONFLICT/, 'opened');
    } catch (e) {
      record(G, 'a pool job resumed with another topology (another definition)', /JOB_IDENTITY_CONFLICT/, (e as Error).message);
    }
  }
  // ----- GPU Phase 13: the unconditional maximum hold (group 'cap') -----
  G = 'cap';
  {
    const { canonicalCapDomain } = await import('../../src/d1-hold-cap/domain.ts');
    const { encodeD1Book } = await import('../../src/gpu-backend/encode.ts');
    const { D1In, CandIn } = await import('../../src/gpu-backend/layout.ts');
    const { canonicalPoolDomain } = await import('../../src/d1-pools/genome.ts');
    const { randomCappedPoolSubjects } = await import('../../src/gpu-phase14/poolSubjects.ts');
    const cids = pt.books.map((b) => b.id);
    const base0 = psubs[0]!.cand;
    const capped = (days: unknown, book = cids[0]!) => ({ ...base0, cap: { version: 1, books: { [book]: { mode: 'on', days } } } });

    for (const [label, days] of [['zero', 0], ['negative', -5], ['fractional', 2.5], ['NaN', NaN], ['infinite', Infinity], ['a string', '30'], ['beyond the supported domain (3,651)', 3651]] as const)
      refusedP(`a cap of ${label} days is refused before evaluation`, /PoolConfigError.*days must be an integer/, () => canonicalCandidate(capped(days)));
    refusedP('a cap with an unknown key is refused', /PoolConfigError.*unknown key/, () => canonicalCandidate({ ...base0, cap: { version: 1, books: { [cids[0]!]: { mode: 'on', days: 30, cooldown: 2 } } } }));
    refusedP('a cap on a book outside the topology is refused', /PoolConfigError.*not a book of the topology/, () => canonicalCandidate({ ...base0, cap: { version: 1, books: { 'D1:ZZZ': { mode: 'on', days: 30 } } } }));
    refusedP('a cap configuration of another version is refused', /PoolConfigError.*cap.version/, () => canonicalCandidate({ ...base0, cap: { version: 2, books: {} } }));
    refusedP('a cap on a disabled book is refused before any data are read (a cap needs its book)', /a cap needs its book/, () =>
      evaluatePool(pdoor, canonicalCandidate(capped(30)), { enabled: { [cids[0]!]: false } }, { cache: false })
    );
    refusedP('the encoder refuses a cap of 0 days', /days must be an integer/, () => encodeD1Book(pdoor as never, 'AAA', base0.d1[cids[0]!]!, null, {}, null, 0));
    refusedP('an invalid cap domain is refused (a one-value search without OFF)', /CapDomainError/, () =>
      canonicalCapDomain({ version: 1, books: { [cids[0]!]: { mode: 'search', allowOff: false, days: [30] } } }, cids)
    );
    // the server's own admission (raw pool batches: the third candidate's first book)
    const capAt = (at: number) => at + off.d1! + D1In.offsets.capDays!;

    await rawPool('a raw pool batch with a cap beyond 3,650 days is refused by the server', /unconditional maximum hold is outside/, (buf, at) => buf.writeInt32LE(9999, capAt(at)));
    await rawPool('a raw pool batch with a negative cap is refused by the server', /unconditional maximum hold is outside/, (buf, at) => buf.writeInt32LE(-3, capAt(at)));
    await rawPool('a raw pool batch with a cap but without the capability bit is refused by the server', /without the unconditional-maximum-hold capability bit/, (buf, at) => buf.writeInt32LE(30, capAt(at)));
    // the legacy topology never carries a cap (raw legacy batches)
    for (const [name, expect, mutate] of [
      ['a raw LEGACY batch carrying the cap capability bit is refused by the server', /legacy candidate carries the unconditional-maximum-hold bit/, (buf: Buffer, at: number) => buf.writeBigUInt64LE(buf.readBigUInt64LE(at + CandIn.offsets.features!) | FEATURE.D1_HOLD_CAP, at + CandIn.offsets.features!)],
      ['a raw LEGACY batch with a cap in a D1 engine slot is refused by the server', /legacy topology has no unconditional maximum hold/, (buf: Buffer, at: number) => buf.writeInt32LE(30, at + CandIn.offsets.d1! + D1In.offsets.capDays!)]
    ] as const) {
      const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
      let observed = 'evaluated';

      try {
        await server.info();
        await server.load(ds.file);

        const enc = encodeBatch(door, tasksOf(4, 'NEG-CAP-L') as never, { returnTrades: false });

        mutate(enc.buffer, 64 + 2 * CandIn.size);
        await server.submit({ enc } as never);
      } catch (e) {
        observed = (e as Error).message;
      }
      await server.close().catch(() => server.kill());
      record(G, name, expect, observed);
    }
    // the previous protocol's binary (GPU Phase 13's gb13, protocol v7) is refused by the v8 client
    {
      const gb13 = path.join(repoRoot, 'research', 'gpu-phase13', 'build', 'gb13');
      const ctasks0 = randomCappedPoolSubjects(pt, 4, 'NEG-CAP-V7', 'off', 'all').map((x) => ({ k: `NEG-CAP-V7|${x.key}`, pool: x.cand, options: {}, detail: false }));

      await poolRun('GPU Phase 13\'s binary (protocol v7) is refused for capped pool tasks by the v8 client (a stale server)', /protocol|version/i, ctasks0, { binary: gb13 });
    }
    // the official gate: a record without the explicit cap capability refuses every pool domain that reaches the cap
    const cdom = canonicalPoolDomain({ ...pdom, cap: { version: 1, books: { [cids[0]!]: { mode: 'search', allowOff: true, days: [5, 30, 180] }, [cids[2]!]: { mode: 'fixed', days: 45 } } } });
    const pc = { kind: 'd1-only shared-capital pool', maxBooks: 5, sizes: [1, 2, 3, 4, 5], emergency: ['off', 'fixed', 'search'], topologyVersion: 1, candidateVersion: 1, protocolVersion: 8, datasetVersion: 3 };
    const holdCap = { kind: 'unconditional maximum hold', version: 1, minDays: 1, maxDays: 3650, modes: ['off', 'fixed', 'search'], topologies: 'd1-only pools' };

    await poolGate('a record WITHOUT the cap capability (the Phase 12 record shape) refuses a pool domain that reaches the cap', /preflight-topology.*accepts no unconditional maximum hold/, {
      allowUnaccepted: false,
      poolDomain: cdom,
      domain: d1PoolDomain(cdom),
      acceptanceFile: forged({ poolCapability: pc })
    });
    await poolGate('a record WITH the cap capability opens the same domain; its pool parity subjects (with caps) are identical (positive control)', /OPENED pool .*parity (\d+)\/\1/, {
      allowUnaccepted: false,
      poolDomain: cdom,
      domain: d1PoolDomain(cdom),
      acceptanceFile: forged({ poolCapability: { ...pc, holdCap } })
    });
    await poolGate('a record WITHOUT the cap capability still opens a pool domain without a cap (OFF needs no cap capability; positive control)', /OPENED pool/, {
      allowUnaccepted: false,
      acceptanceFile: forged({ poolCapability: pc })
    });
    await poolGate('a record with a MALFORMED cap capability refuses a pool domain that reaches the cap', /preflight-topology.*malformed unconditional-maximum-hold capability/, {
      allowUnaccepted: false,
      poolDomain: cdom,
      domain: d1PoolDomain(cdom),
      acceptanceFile: forged({ poolCapability: { ...pc, holdCap: { kind: 'something else' } } })
    });
    // positive control: capped five-book pools through the attested GPU pool = the CPU reference
    const ctasks = randomCappedPoolSubjects(pt, 24, 'NEG-CAP', 'mixed', 'mixed').map((x) => ({ k: `NEG-CAP|${x.key}`, pool: x.cand, options: {}, detail: false }));

    await poolRun('capped five-book pools through the GPU pool: records = the CPU reference (positive control)', /completed 24\/24/, ctasks, {
      positive: (v) => ctasks.every((t) => canonHash(v.get(t.k)) === canonHash(evaluatePool(pdoor, t.pool, {}, { cache: false })))
    });

    // ----- GPU Phase 14: the post-cap reentry cooldown (group 'cooldown') -----
    G = 'cooldown';
    {
      const { canonicalCooldownDomain } = await import('../../src/d1-cap-cooldown/domain.ts');
      const { poolCooldownFeature } = await import('../../src/gpu-backend/encode.ts');
      const { randomCooledPoolSubjects } = await import('../../src/gpu-phase14/poolSubjects.ts');
      const capAll = { version: 1, books: Object.fromEntries(cids.map((b) => [b, { mode: 'on', days: 10 }])) };
      const cooled = (sessions: unknown, book = cids[0]!, cap: unknown = capAll) => ({ ...base0, cap, cooldown: { version: 1, books: { [book]: { mode: 'on', sessions } } } });

      for (const [label, n] of [['zero', 0], ['negative', -2], ['fractional', 1.5], ['NaN', NaN], ['infinite', Infinity], ['a string', '2'], ['beyond the supported domain (253)', 253]] as const)
        refusedP(`a cooldown of ${label} sessions is refused before evaluation`, /PoolConfigError.*sessions must be an integer/, () => canonicalCandidate(cooled(n)));
      refusedP("a cooldown without its book's cap (no cap at all) is refused", /PoolConfigError.*needs the book's unconditional maximum hold/, () => canonicalCandidate(cooled(2, cids[0]!, null)));
      refusedP("a cooldown on a book whose cap is OFF (the cap on another book) is refused", /PoolConfigError.*needs the book's unconditional maximum hold/, () =>
        canonicalCandidate(cooled(2, cids[0]!, { version: 1, books: { [cids[1]!]: { mode: 'on', days: 10 } } }))
      );
      refusedP('a cooldown with an unknown key is refused', /PoolConfigError.*unknown key/, () => canonicalCandidate({ ...base0, cap: capAll, cooldown: { version: 1, books: { [cids[0]!]: { mode: 'on', sessions: 2, days: 5 } } } }));
      refusedP('a cooldown on a book outside the topology is refused', /PoolConfigError.*not a book of the topology/, () => canonicalCandidate({ ...base0, cap: capAll, cooldown: { version: 1, books: { 'D1:ZZZ': { mode: 'on', sessions: 2 } } } }));
      refusedP('a cooldown configuration of another version is refused', /PoolConfigError.*cooldown.version/, () => canonicalCandidate({ ...base0, cap: capAll, cooldown: { version: 2, books: {} } }));
      refusedP('a cooldown on a disabled book is refused before any data are read (a cooldown needs its book)', /a cooldown needs its book/, () =>
        evaluatePool(pdoor, canonicalCandidate({ ...cooled(2), cap: { version: 1, books: { [cids[0]!]: { mode: 'on', days: 10 } } } }), { enabled: { [cids[0]!]: false } }, { cache: false })
      );
      refusedP("the encoder refuses a cooldown without the book's cap", /without the book's unconditional maximum hold/, () => poolCooldownFeature(2, null));
      refusedP('the encoder refuses a cooldown of 0 sessions', /sessions must be an integer/, () => poolCooldownFeature(0, 10));
      refusedP('an invalid cooldown domain is refused (a one-value search without OFF)', /CooldownDomainError/, () =>
        canonicalCooldownDomain({ version: 1, books: { [cids[0]!]: { mode: 'search', allowOff: false, sessions: [3] } } }, cids)
      );
      refusedP("a pool domain with a cooldown on a book whose cap domain is OFF is refused", /PoolDomainError.*needs the book's unconditional maximum hold/, () =>
        canonicalPoolDomain({ ...pdom, cap: { version: 1, books: { [cids[1]!]: { mode: 'fixed', days: 30 } } }, cooldown: { version: 1, books: { [cids[0]!]: { mode: 'fixed', sessions: 2 } } } })
      );
      // the server's own admission (raw pool batches: the third candidate's first book; its cap set where needed)
      const cdAt = (at: number) => at + off.cooldown!;
      const capOn = (buf: Buffer, at: number) => {
        buf.writeInt32LE(10, capAt(at));
        buf.writeBigUInt64LE(buf.readBigUInt64LE(at + off.features!) | FEATURE.D1_HOLD_CAP | FEATURE.D1_CAP_COOLDOWN, at + off.features!);
      };

      await rawPool('a raw pool batch with a cooldown beyond 252 sessions is refused by the server', /post-cap cooldown is outside/, (buf, at) => { capOn(buf, at); buf.writeInt32LE(253, cdAt(at)); });
      await rawPool('a raw pool batch with a negative cooldown is refused by the server', /post-cap cooldown is outside/, (buf, at) => { capOn(buf, at); buf.writeInt32LE(-1, cdAt(at)); });
      await rawPool('a raw pool batch with a cooldown but without the cooldown capability bit is refused by the server', /without the post-cap-cooldown capability bit/, (buf, at) => {
        buf.writeInt32LE(10, capAt(at));
        buf.writeBigUInt64LE(buf.readBigUInt64LE(at + off.features!) | FEATURE.D1_HOLD_CAP, at + off.features!);
        buf.writeInt32LE(2, cdAt(at));
      });
      await rawPool('a raw pool batch with a cooldown on a book without the unconditional maximum hold is refused by the server', /post-cap cooldown on a book without the unconditional maximum hold/, (buf, at) => {
        buf.writeBigUInt64LE(buf.readBigUInt64LE(at + off.features!) | FEATURE.D1_CAP_COOLDOWN, at + off.features!);
        buf.writeInt32LE(0, capAt(at));
        buf.writeInt32LE(2, cdAt(at));
      });
      await rawPool('a raw pool batch with a cooldown on a disabled book is refused by the server', /post-cap cooldown on a disabled book/, (buf, at) => {
        buf.writeBigUInt64LE(buf.readBigUInt64LE(at + off.features!) | FEATURE.D1_CAP_COOLDOWN | FEATURE.POOL_ENABLED, at + off.features!);
        buf.writeInt32LE(0, at + off.present!);
        buf.writeInt32LE(0, at + off.d1! + D1In.offsets.enabled!);
        buf.writeInt32LE(0, capAt(at));
        buf.writeInt32LE(2, cdAt(at));
      });
      await rawPool('a raw pool batch with nonzero padding after the cooldowns is refused by the server', /nonzero padding/, (buf, at) => buf.writeInt32LE(1, at + off.pad2!));
      {
        const server = GpuServer.start({ binary: dev, libDir: toolkitLib });
        let observed = 'evaluated';

        try {
          await server.info();
          await server.load(ds.file);

          const enc = encodeBatch(door, tasksOf(4, 'NEG-CD-L') as never, { returnTrades: false });
          const at = 64 + 2 * CandIn.size;

          enc.buffer.writeBigUInt64LE(enc.buffer.readBigUInt64LE(at + CandIn.offsets.features!) | FEATURE.D1_CAP_COOLDOWN, at + CandIn.offsets.features!);
          await server.submit({ enc } as never);
        } catch (e) {
          observed = (e as Error).message;
        }
        await server.close().catch(() => server.kill());
        record(G, 'a raw LEGACY batch carrying the cooldown capability bit is refused by the server', /legacy candidate carries the post-cap-cooldown bit/, observed);
      }
      // the previous protocol's binary (gb13, protocol v7) is refused for cooled pool tasks by the v8 client
      const dtasks0 = randomCooledPoolSubjects(pt, 4, 'NEG-CD-V7', 'off', 'all', 'all').map((x) => ({ k: `NEG-CD-V7|${x.key}`, pool: x.cand, options: {}, detail: false }));

      await poolRun("GPU Phase 13's binary (protocol v7) is refused for cooled pool tasks by the v8 client (a stale server never evaluates a cooldown)", /protocol|version/i, dtasks0, { binary: path.join(repoRoot, 'research', 'gpu-phase13', 'build', 'gb13') });
      // the Lab refuses a cooldown on a disabled book before the pool (nothing evaluated)
      {
        let evaluated = 0;
        const fake = { start: async () => undefined, run: async () => void evaluated++, requestStop: () => undefined, stopping: null, close: async () => undefined };
        const lab = new EvalLab({ study: 'research/gpu-phase14', job: `neg-cd-lab-${jobN++}`, door: pdoor.name, doorPin: 'negative', purpose: 'parity-test: negative', pool: fake as never, backend: 'gpu:negative', codeDigest: 'negative', cacheRoot: path.join(tmp, 'pool-labs') });
        let observed = 'evaluated';

        await lab.open();
        try {
          await lab.evalMany([{ pool: canonicalCandidate({ ...base0, cap: { version: 1, books: { [cids[1]!]: { mode: 'on', days: 10 } } }, cooldown: { version: 1, books: { [cids[1]!]: { mode: 'on', sessions: 2 } } } }), options: { enabled: { [cids[1]!]: false } } } as never]);
        } catch (e) {
          observed = (e as Error).message;
        }
        await lab.close().catch(() => undefined);
        record(G, 'the Lab refuses a cooldown on a disabled pool book before the pool (nothing evaluated)', /a cooldown needs its book/, observed, 0, evaluated, evaluated === 0);
      }
      // the official gate: the explicit cooldown capability (and its requirement of the cap capability)
      const ddom = canonicalPoolDomain({
        ...pdom,
        cap: { version: 1, books: { [cids[0]!]: { mode: 'search', allowOff: true, days: [5, 30, 180] }, [cids[2]!]: { mode: 'fixed', days: 45 } } },
        cooldown: { version: 1, books: { [cids[0]!]: { mode: 'search', allowOff: true, sessions: [1, 2, 3, 5, 10] }, [cids[2]!]: { mode: 'fixed', sessions: 2 } } }
      });
      const capCooldown = { kind: 'post-cap reentry cooldown', version: 1, minSessions: 1, maxSessions: 252, unit: 'exchange trading sessions', trigger: 'funded unconditional maximum hold exit', modes: ['off', 'fixed', 'search'], requires: 'holdCap', topologies: 'd1-only pools' };

      await poolGate('a record WITHOUT the cooldown capability (the Phase 13 record shape) refuses a pool domain that reaches the cooldown', /preflight-topology.*accepts no post-cap reentry cooldown/, {
        allowUnaccepted: false,
        poolDomain: ddom,
        domain: d1PoolDomain(ddom),
        acceptanceFile: forged({ poolCapability: { ...pc, holdCap } })
      });
      await poolGate('a record WITH the cooldown capability opens the same domain; its pool parity subjects (with cooldowns) are identical (positive control)', /OPENED pool .*parity (\d+)\/\1/, {
        allowUnaccepted: false,
        poolDomain: ddom,
        domain: d1PoolDomain(ddom),
        acceptanceFile: forged({ poolCapability: { ...pc, holdCap, capCooldown } })
      });
      await poolGate('a record WITHOUT the cooldown capability still opens a capped domain without a cooldown (positive control)', /OPENED pool/, {
        allowUnaccepted: false,
        poolDomain: cdom,
        domain: d1PoolDomain(cdom),
        acceptanceFile: forged({ poolCapability: { ...pc, holdCap } })
      });
      await poolGate('a record with a MALFORMED cooldown capability refuses a pool domain that reaches the cooldown', /preflight-topology.*malformed post-cap-reentry-cooldown capability/, {
        allowUnaccepted: false,
        poolDomain: ddom,
        domain: d1PoolDomain(ddom),
        acceptanceFile: forged({ poolCapability: { ...pc, holdCap, capCooldown: { ...capCooldown, unit: 'calendar days' } } })
      });
      await poolGate('a record with the cooldown capability but WITHOUT the cap capability refuses a pool domain that reaches the cooldown', /preflight-topology.*(accepts no unconditional maximum hold|without the unconditional maximum hold)/, {
        allowUnaccepted: false,
        poolDomain: ddom,
        domain: d1PoolDomain(ddom),
        acceptanceFile: forged({ poolCapability: { ...pc, capCooldown } })
      });
      // positive control: cooled five-book pools (detail: the funding log) through the attested GPU pool = the CPU reference
      const dtasks = randomCooledPoolSubjects(pt, 24, 'NEG-CD', 'mixed', 'all', 'mixed').map((x) => ({ k: `NEG-CD|${x.key}`, pool: x.cand, options: {}, detail: true }));
      const { evaluatePoolDetail } = await import('../../src/d1-pools/evaluate.ts');

      await poolRun('cooled five-book pools through the GPU pool: detail records = the CPU reference (positive control)', /completed 24\/24/, dtasks, {
        positive: (v) => dtasks.every((t) => canonHash(v.get(t.k)) === canonHash(evaluatePoolDetail(pdoor, t.pool, {}, { cache: false })))
      });
    }
  }
  void PoolConfigError;
}

// ----- CLI, CPU workers and the preflight -----
const npm = (script: string, env: Record<string, string>) =>
  spawnSync('npm', ['run', '--silent', script], {
    cwd: repoRoot,
    env: { PATH: process.env.PATH!, HOME: process.env.HOME!, ...env },
    encoding: 'utf8',
    timeout: 60000
  });
{
  const r = npm('vg-l0fj', {});

  record(
    'cli',
    'a legacy CPU optimizer started without a purpose',
    /purpose-required/,
    `exit ${r.status}: ${r.stderr}`
  );
  const r2 = npm('vg-l0fj', { GPU_POLICY_PURPOSE: 'official-optimization' });

  record(
    'cli',
    'a legacy CPU optimizer started as official optimization (forced CPU backend)',
    /cpu-official-refused/,
    `exit ${r2.status}: ${r2.stderr}`
  );
  const r3 = npm('optimizer', {});

  record(
    'cli',
    'the generic CPU optimizer (app.ts) without a purpose',
    /purpose-required/,
    `exit ${r3.status}: ${r3.stderr}`
  );
  const w = spawnSync(
    process.execPath,
    [
      '--experimental-transform-types',
      '--disable-warning=ExperimentalWarning',
      path.join(repoRoot, 'src/gpu-phase14/cpuEvalWorker.ts')
    ],
    { env: { PATH: process.env.PATH!, GPU_POLICY_PURPOSE: 'official-optimization' }, encoding: 'utf8', timeout: 30000 }
  );

  record(
    'cli',
    'a CPU evaluation worker started for official optimization (non-GPU evaluation from an optimizer worker)',
    /cpu-official-refused/,
    `exit ${w.status}: ${w.stderr}`
  );
  const reg = { versions: [{ version: '3.0.0', effective: '2026-11-19' }] };
  const p = checkGpuPolicy(
    {
      scope: 'optimization',
      adoptedAt: '2026-11-20T00:00:00Z',
      evaluationBackend: { policy: 'gpu-required', purpose: 'official-optimization' }
    },
    '3.0.0',
    reg,
    { acceptanceFile: path.join(tmp, 'none.json') }
  );

  record(
    'cli',
    'the standard preflight of an official 3.0.0 study without an accepted GPU evaluator',
    /BLOCKED/,
    p.errors.join('; ')
  );
}

// ----- the engine runtime (GPU Phase 5): the gate and the official runner never run under V8's Maglev -----
{
  const ts = ['--experimental-transform-types', '--disable-warning=ExperimentalWarning'];
  const live = (engine: string[], script: string[], env: Record<string, string>) =>
    spawnSync(process.execPath, [...engine, ...ts, ...script], {
      cwd: repoRoot,
      env: { PATH: process.env.PATH!, HOME: process.env.HOME!, ...env },
      encoding: 'utf8',
      timeout: 120000
    });
  const preflight = ['tools/gpu-backend/official-preflight.ts', '--study', 'research/gpu-phase14', '--door', 'D24'];
  const official = { GPU_POLICY_PURPOSE: 'official-optimization' };
  const a = live([], preflight, official);

  record(
    'engine',
    'the live official gate opened by a process started without --no-maglev',
    /preflight-runtime.*was not started with --no-maglev/,
    `exit ${a.status}: ${a.stderr}`,
    0,
    0,
    a.status === 3
  );
  const b = live(['--no-maglev', '--maglev'], preflight, official);

  record(
    'engine',
    'the live official gate opened by a process that re-enables Maglev after --no-maglev',
    /preflight-runtime/,
    `exit ${b.status}: ${b.stderr}`,
    0,
    0,
    b.status === 3
  );
  const c = live([], ['src/gpu-backend/officialRunner.ts', 'research/gpu-phase14', 'tools/gpu-backend/official-preflight.ts'], official);

  record(
    'engine',
    'the official runner wrapper started without --no-maglev',
    /runtime-maglev/,
    `exit ${c.status}: ${c.stderr}`,
    0,
    0,
    c.status === 3
  );
  // GPU Phase 6: beyond the official path — the legacy runner gate (an npm research script started by hand without the
  // flag, and one re-enabling Maglev), Strategy Lab's server and its runners
  const d = live([], ['src/gpu-backend/legacyRunner.ts', 'vg-l0fj', 'src/vg-l0-full-joint/main.ts'], { GPU_POLICY_PURPOSE: 'cpu-reference' });

  record('engine', 'a legacy CPU runner started without --no-maglev (by hand, bypassing its npm script)', /runtime-maglev/, `exit ${d.status}: ${d.stderr}`, 0, 0, d.status === 3);
  const e = live(['--no-maglev', '--maglev'], ['src/gpu-backend/legacyRunner.ts', 'vg-l0fj', 'src/vg-l0-full-joint/main.ts'], { GPU_POLICY_PURPOSE: 'cpu-reference' });

  record('engine', 'a legacy CPU runner that re-enables Maglev after --no-maglev', /runtime-maglev/, `exit ${e.status}: ${e.stderr}`, 0, 0, e.status === 3);
  const f = live([], ['apps/strategy-lab/server/main.ts'], { STRATEGY_LAB_PORT: '5391', STRATEGY_LAB_STATE_DIR: path.join(tmp, 'sl-state') });

  record('engine', "Strategy Lab's server started without --no-maglev", /runtime-maglev.*Strategy Lab server/, `exit ${f.status}: ${f.stderr}`, 0, 0, f.status !== 0 && !fs.existsSync(path.join(tmp, 'sl-state')));
  for (const runner of ['trading-run', 'entry-signal-run', 'pool-run', 'portfolio-run']) {
    const g = live([], [`apps/strategy-lab/runner/${runner}.ts`, path.join(tmp, 'no-such-run')], {});

    record('engine', `Strategy Lab's runner ${runner} started without --no-maglev`, /runtime-maglev/, `exit ${g.status}: ${g.stderr.slice(-400)}`, 0, 0, g.status !== 0);
  }
  record(
    'engine',
    'this negative suite itself runs without Maglev (its gate cases would otherwise all be refused for the runtime)',
    /^disabled$/,
    engineRuntime().maglev
  );
}

fs.rmSync(tmp, { recursive: true, force: true });
const pass = rows.every((r) => r.pass);

writeJson(out, {
  kind: 'gpu-phase14 negative tests (Phase 2 cases + host path + engine runtime + jobs + runtime beyond the official path)',
  runtime: engineRuntime(),
  t: new Date().toISOString(),
  head: headCommit(),
  hostWorkers,
  binaries: { dev: sha(dev), perturbed: sha(perturbed), stale: sha(stale) },
  door: 'W-QUIET',
  total: rows.length,
  passed: rows.filter((r) => r.pass).length,
  pass,
  rows
});
console.log(`${rows.filter((r) => r.pass).length}/${rows.length} negative tests pass`);
process.exitCode = pass ? 0 : 2;
