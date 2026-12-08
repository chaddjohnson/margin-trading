// MSD1-A04D runner (PROTOCOL.md §8–§10). Started ONLY through the official wrapper:
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types \
//     src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/assignment04d src/multi-security-d1-pool-a04d/main.ts <command>
// Commands:
//   plan                         the predeclared job map, arm manifest and budget (no evaluation; written, not sealed)
//   freeze                       seal results/protocol-freeze.json (protocol, adoption, contract, code, inputs, job map, budget)
//   run P0 | P0-DET | S1 | F19 | F21 | F23 | F24 | S1-SEL  [--only <pool>] [--size k] [--resume]
//                                P0 = the pilot pools' S1 and fold jobs (official records of those stages); every later stage
//                                needs the sealed, passing pilot check; S1-SEL needs every S1 record and the sealed selection
//   select                       seal results/S1-SEL/selection.json (the frozen selection-only rule over the S1 records)
//   pilot-check | chain          sealed analyses of sealed records (no evaluation)
//   status | verify
// Every official evaluation goes through stages.ts → jobs.ts withA04DJob (the official gate). Every pool is admitted (≤ 5
// books, no COPX) when it is enumerated, before any door opens.
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import '../gpu-backend/official.ts'; // the official gate (its runner imports it: officialRunner.ts checks this module)
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { FROZEN_SHA256 } from '../multi-security-d1-pool-a03/candidates.ts';
import { chainOf } from '../multi-security-d1-pool-a03/stages.ts';
import { selectionFileA03 } from '../multi-security-d1-pool-a04/population.ts';
import { poolA04D, poolsA04D, rowsOfPoolA04D } from './population.ts';
import { armManifestA04D, budgetOfA04D, foldJobConfigs, jobMapA04D, subsetOfPool, unitsDigestA04D } from './plan.ts';
import { recordFileA04D, runFoldJobA04D, runPoolJobA04D } from './stages.ts';
import { jobNameOfA04D } from './jobs.ts';
import {
  CAP_GRID,
  CD_GRID,
  CEILING_EVALUATIONS,
  CHRONO_CAPS,
  FOLD_DOORS,
  type FoldDoor,
  PILOT_DET,
  PILOT_POOLS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a04dDir,
  a04dResults,
  adoptionFileA04D,
  bankedDdLimit,
  briefFileA04D,
  ceiling,
  contractFileA04D,
  execution,
  folds,
  freezeFileA04D,
  principalLossLimit,
  protocolFileA04D,
  repoRoot,
  secondaryCeiling,
  storage
} from './context.ts';
import {
  assertCommittedA04D,
  codeDigestA04D,
  codeFilesA04D,
  dirtyFiles,
  headCommit,
  ledgerLines,
  ledgerUsed,
  readSealedA04D,
  rel,
  sealA04D,
  sha256File,
  sha256Text,
  textOf,
  verifySealsA04D
} from './records.ts';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? '';
const flag = (k: string) => argv.includes(`--${k}`);
const opt = (k: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);

let jobsCache: ReturnType<typeof jobMapA04D>['jobs'] | null = null;
const plannedJobs = () => (jobsCache ??= jobMapA04D().jobs);

// ----- the freeze -----

const studyFiles = () => [protocolFileA04D, adoptionFileA04D, contractFileA04D].map(rel);

const freezeGuard = () => {
  if (!fs.existsSync(freezeFileA04D)) throw new Error('the A04D protocol is not frozen (run freeze, then commit it)');
  assertCommittedA04D(freezeFileA04D);

  const f = readSealedA04D<{ protocol: { sha256: string }; adoption: { sha256: string }; contract: { sha256: string }; codeDigest: string }>(freezeFileA04D);

  if (sha256File(protocolFileA04D) !== f.protocol.sha256) throw new Error('PROTOCOL.md changed after the freeze (an amendment is required)');
  if (sha256File(adoptionFileA04D) !== f.adoption.sha256) throw new Error('STANDARD_ADOPTION.json changed after the freeze');
  if (sha256File(contractFileA04D) !== f.contract.sha256) throw new Error('FEATURE_CONTRACT.md changed after the freeze');

  const amendments = fs.existsSync(path.join(a04dResults, 'amendments'))
    ? fs.readdirSync(path.join(a04dResults, 'amendments')).map((x) => readSealedA04D<{ codeDigest?: string }>(path.join(a04dResults, 'amendments', x)).codeDigest)
    : [];
  const digest = codeDigestA04D();

  if (digest !== f.codeDigest && !amendments.includes(digest))
    throw new Error(`the code digest ${digest.slice(0, 16)} is neither the frozen one nor a sealed code amendment's`);
  return f;
};

const planCmd = () => {
  const m = jobMapA04D();
  const budget = budgetOfA04D(m);

  fs.mkdirSync(a04dResults, { recursive: true });
  fs.writeFileSync(path.join(a04dResults, 'job-map.json'), `${JSON.stringify(m, null, 1)}\n`);
  fs.writeFileSync(path.join(a04dResults, 'arm-manifest.json'), `${JSON.stringify(armManifestA04D(), null, 1)}\n`);
  fs.writeFileSync(path.join(a04dResults, 'budget.json'), `${JSON.stringify(budget, null, 1)}\n`);
  console.log(JSON.stringify({ jobs: m.jobs.length, ...budget }, null, 1));
};

const freeze = () => {
  if (fs.existsSync(freezeFileA04D)) throw new Error('already frozen');
  requireStandardAdoption(a04dDir, { repoRoot });

  const dirty = dirtyFiles([...codeFilesA04D(), 'package.json', ...studyFiles()]);

  if (dirty.length) throw new Error(`uncommitted code/protocol changes: ${dirty.join('; ')}`);

  const m = jobMapA04D();
  const budget = budgetOfA04D(m);

  if (!budget.fits) throw new Error(`the planned upper bound ${budget.plannedUpperBound} exceeds the ceiling`);

  const manifest = armManifestA04D();
  const acc = path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json');
  const study = path.join(repoRoot, 'research', 'multi-security-d1-pool');
  const a04Freeze = path.join(study, 'assignment04', 'results', 'protocol-freeze.json');
  const rec = {
    kind: 'MSD1-A04D protocol freeze',
    protocolId: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    frozenAt: new Date().toISOString(),
    head: headCommit(),
    protocol: { file: rel(protocolFileA04D), sha256: sha256File(protocolFileA04D) },
    adoption: { file: rel(adoptionFileA04D), sha256: sha256File(adoptionFileA04D) },
    contract: { file: rel(contractFileA04D), sha256: sha256File(contractFileA04D) },
    brief: { file: rel(briefFileA04D), sha256: sha256File(briefFileA04D) },
    codeDigest: codeDigestA04D(),
    codeFiles: codeFilesA04D().length,
    inputs: {
      frozenCandidates: FROZEN_SHA256,
      doorPins: sha256File(path.join(study, 'data', 'DOOR_PINS.json')),
      a01Freeze: sha256File(path.join(study, 'results', 'protocol-freeze.json')),
      a03Freeze: sha256File(path.join(study, 'assignment03', 'results', 'protocol-freeze.json')),
      a03Selection: sha256File(selectionFileA03),
      a04Freeze: sha256File(a04Freeze),
      a04Seals: sha256File(path.join(study, 'assignment04', 'results', 'seals.jsonl')),
      a04cFreeze: sha256File(path.join(study, 'assignment04c', 'results', 'protocol-freeze.json')),
      acceptance: sha256File(acc)
    },
    seeds: { units: unitsDigestA04D(), own: 'none (the subset is by construction; the parity subjects are the gate’s, derived from each job identity)' },
    grids: { caps: CAP_GRID, cooldowns: CD_GRID, chronologyCaps: CHRONO_CAPS },
    execution,
    storage,
    pilot: { pools: PILOT_POOLS, determinism: PILOT_DET },
    armManifest: { sha256: sha256Text(JSON.stringify(manifest)), counts: manifest.counts },
    jobMap: { sha256: sha256Text(JSON.stringify(m)), jobs: m.jobs.length },
    budget
  };

  fs.mkdirSync(a04dResults, { recursive: true });
  fs.writeFileSync(path.join(a04dResults, 'job-map.json'), `${JSON.stringify(m, null, 1)}\n`);
  fs.writeFileSync(path.join(a04dResults, 'arm-manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  fs.writeFileSync(path.join(a04dResults, 'budget.json'), `${JSON.stringify(budget, null, 1)}\n`);
  sealA04D(freezeFileA04D, rec, 'A04D protocol freeze');
  console.log(`FROZEN ${rel(freezeFileA04D)}: protocol ${rec.protocol.sha256.slice(0, 16)}, code ${rec.codeDigest.slice(0, 16)}, ${m.jobs.length} jobs, upper bound ${budget.plannedUpperBound}`);
};

// ----- storage guard before each job (docs/research/STORAGE_POLICY.md; reserve 100 GiB, warn 120 GiB) -----

const GiB = 2 ** 30;
const BYTES_PER_EVAL = Number(process.env.A04D_BYTES_PER_EVAL ?? 6000); // conservative; re-planned from the pilot
const availGiB = () => {
  const s = fs.statfsSync(a04dDir);

  return (s.bavail * s.bsize) / GiB;
};
const storageGuard = (planned: number) => {
  const peak = (planned * BYTES_PER_EVAL * 1.5) / GiB + 0.5; // raw archive (+50 %) and a D19 export
  const a = availGiB();

  if (a - peak <= storage.reserveGiB) {
    console.error(`STORAGE-STOP: ${a.toFixed(2)} GiB available, job peak ${peak.toFixed(2)} GiB would cross the ${storage.reserveGiB} GiB reserve`);
    process.exit(5);
  }
  if (a - peak <= storage.warnGiB) {
    console.error(`STORAGE-WARN: ${a.toFixed(2)} GiB available (warning ${storage.warnGiB} GiB): checkpoint and compress before continuing`);
    process.exit(4);
  }
};

// ----- stage guards -----

const sealedIn = (stage: string) =>
  fs.existsSync(path.join(a04dResults, stage)) ? fs.readdirSync(path.join(a04dResults, stage)).filter((f) => f.endsWith('.json') && f.startsWith('a04d-')) : [];
const requireStage = (stage: string, n: number) => {
  if (sealedIn(stage).length !== n) throw new Error(`${stage} is not complete (${sealedIn(stage).length}/${n} sealed records)`);
};
// AM1 (AMENDMENTS.md): the first pilot check (results/P0/pilot-check.json, sealed FAIL: its fold-anchor count was a wrong
// constant, 3) is preserved unchanged; the amended check seals results/P0/pilot-check-AM1.json, which every later stage reads.
const pilotFirstFile = path.join(a04dResults, 'P0', 'pilot-check.json');
const pilotFile = path.join(a04dResults, 'P0', 'pilot-check-AM1.json');
const pilotPassed = () => {
  if (!fs.existsSync(pilotFile)) throw new Error('the pilot check is not sealed');
  assertCommittedA04D(pilotFile);
  if (!readSealedA04D<{ pass: boolean }>(pilotFile).pass) throw new Error('the pilot check FAILED: no further stage may start');
};

const only = opt('only');
const size = opt('size') ? Number(opt('size')) : null;
const resume = flag('resume');
const want = (key: string, n: number) => (!only || only === key) && (size === null || size === n);

const runOne = async <T>(planned: number, job: string, stage: string, f: (resume: boolean) => Promise<T>) => {
  const out = recordFileA04D(stage, job);

  if (fs.existsSync(out)) {
    console.log(`skip ${job}: sealed`);
    return;
  }

  const r = resume || fs.existsSync(path.join(a04dResults, 'jobs', job, 'job.json'));

  storageGuard(planned);
  console.log(`RUN ${job}${r ? ' (resume)' : ''} (${planned} planned; used ${ledgerUsed()} of ${CEILING_EVALUATIONS})`);
  await f(r);
  console.log(`DONE ${job}`);
};

const plannedOf = (job: string, fallback?: number) => plannedJobs().find((x) => x.job === job)?.planned ?? fallback!;

const poolJob = async (stage: string, key: string, job: string, instrumented: Record<string, string[]>, extra: Partial<Parameters<typeof runPoolJobA04D>[0]> = {}, planned?: number) => {
  const p = poolA04D(key);

  await runOne(planned ?? plannedOf(job), job, stage, (r) =>
    runPoolJobA04D({ stage, key, topology: p.topology, rows: rowsOfPoolA04D(key), instrumented, job, resume: r, ...extra })
  );
};

const foldJob = async (key: string, door: FoldDoor) => {
  const p = poolA04D(key);
  const stage = `F${door.slice(1)}`;
  const job = jobNameOfA04D(stage, key, door);

  await runOne(plannedOf(job), job, stage, (r) =>
    runFoldJobA04D({ stage, key, topology: p.topology, door, configs: foldJobConfigs(key, door), job, resume: r })
  );
};

// ----- the selection-only extension (frozen rule; PROTOCOL.md §6.3) -----

interface S1Arm {
  arm: string;
  cls: string;
  base: string | null;
  id: string;
  instrumented: boolean;
  versusB: { deltaNet: number } | null;
  figures: { error?: string };
}
interface S1Record {
  key: string;
  rows: { row: string; role: string; size: number; arms: S1Arm[] }[];
  compute: { fresh: number; archiveHits: number };
  evidenceAnchors: { identical: boolean | null }[];
}
const selFile = path.join(a04dResults, 'S1-SEL', 'selection.json');
const selectCmd = () => {
  freezeGuard();
  pilotPassed();
  requireStage('S1', 56);
  if (fs.existsSync(selFile)) throw new Error('the selection is sealed');

  const recs = poolsA04D().map((p) => readSealedA04D<S1Record>(recordFileA04D('S1', jobNameOfA04D('S1', p.key, 'D24'))));
  const picks: { pool: string; row: string; size: number; arm: string; base: string; deltaNet: number; extreme: 'max' | 'min'; id: string }[] = [];

  for (const k of [2, 3, 4, 5]) {
    const cands = recs.flatMap((r) =>
      r.rows
        .filter((x) => x.role === 'primary' && x.size === k)
        .flatMap((x) =>
          x.arms
            .filter((a) => a.cls === 'C' && !a.instrumented && a.versusB && !a.figures.error)
            .map((a) => ({ pool: r.key, row: x.row, size: k, arm: a.arm, base: a.base!, deltaNet: a.versusB!.deltaNet, id: a.id }))
        )
    );
    const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    const max = [...cands].sort((a, b) => b.deltaNet - a.deltaNet || byId(a, b))[0];
    const min = [...cands].sort((a, b) => a.deltaNet - b.deltaNet || byId(a, b))[0];

    if (max) picks.push({ ...max, extreme: 'max' });
    if (min && min.id !== max?.id) picks.push({ ...min, extreme: 'min' });
  }
  sealA04D(
    selFile,
    {
      kind: 'MSD1-A04D selection-only extension (S1-SEL): arms SELECTED BY A NOMINAL OUTCOME (a selection effect; labelled)',
      rule: 'per pool size 2–5, among the primary rows’ cooldown arms NOT in the predeclared subset: the largest and the smallest nominal Δnet versus the matched B arm (ties: the lower identity); each instrumented with its B arm',
      t: new Date().toISOString(),
      picks
    },
    'A04D S1-SEL selection'
  );
  console.log(`S1-SEL selection sealed: ${picks.map((p) => `${p.row} ${p.arm} ${p.deltaNet}`).join('; ')}`);
};

const run = async (stage: string) => {
  freezeGuard();

  const P = poolsA04D();

  if (stage === 'P0') {
    for (const k of PILOT_POOLS) if (want(k, poolA04D(k).size)) await poolJob('S1', k, jobNameOfA04D('S1', k, 'D24'), subsetOfPool(k));
    for (const door of FOLD_DOORS) for (const k of PILOT_POOLS) if (want(k, poolA04D(k).size)) await foldJob(k, door);
  } else if (stage === 'P0-DET') {
    for (const k of PILOT_POOLS) if (!fs.existsSync(recordFileA04D('S1', jobNameOfA04D('S1', k, 'D24')))) throw new Error(`the pilot pool ${k} is not sealed`);
    for (const d of PILOT_DET) {
      if (!want(d.pool, poolA04D(d.pool).size) || (opt('det') && opt('det') !== d.id)) continue;

      const job = jobNameOfA04D('P0DET', d.pool, 'D24', `-${d.id}`);
      const exists = fs.existsSync(path.join(a04dResults, 'jobs', job, 'job.json'));

      await poolJob('P0-DET', d.pool, job, subsetOfPool(d.pool), {
        batchSize: d.batch,
        stopAfterFresh: !resume && !exists && d.stopAfterFresh ? d.stopAfterFresh : undefined,
        definition: { determinism: d.id, batch: d.batch }
      });
    }
  } else if (stage === 'S1') {
    pilotPassed();
    for (const p of P) if (want(p.key, p.size)) await poolJob('S1', p.key, jobNameOfA04D('S1', p.key, 'D24'), subsetOfPool(p.key));
  } else if (/^F(19|21|23|24)$/.test(stage)) {
    pilotPassed();

    const door = `D${stage.slice(1)}` as FoldDoor;

    for (const p of P) if (want(p.key, p.size)) await foldJob(p.key, door);
  } else if (stage === 'S1-SEL') {
    pilotPassed();
    if (!fs.existsSync(selFile)) throw new Error('run select first');
    assertCommittedA04D(selFile);

    const sel = readSealedA04D<{ picks: { pool: string; row: string; arm: string; base: string }[] }>(selFile);

    for (const pool of [...new Set(sel.picks.map((x) => x.pool))]) {
      if (!want(pool, poolA04D(pool).size)) continue;

      const s1 = readSealedA04D<S1Record>(recordFileA04D('S1', jobNameOfA04D('S1', pool, 'D24')));
      const instrumented: Record<string, string[]> = {};

      for (const x of sel.picks.filter((y) => y.pool === pool)) {
        const row = s1.rows.find((r) => r.row === x.row)!;
        const bDone = row.arms.find((a) => a.arm === x.base)!.instrumented;
        const list = (instrumented[x.row] ??= []);

        if (!bDone && !list.includes(x.base)) list.push(x.base);
        list.push(x.arm);
      }

      const job = jobNameOfA04D('S1SEL', pool, 'D24');
      const p = poolA04D(pool);
      const { poolJobPlannedA04D } = await import('./stages.ts');

      await poolJob('S1-SEL', pool, job, instrumented, { definition: { selection: rel(selFile), picks: instrumented } }, poolJobPlannedA04D(rowsOfPoolA04D(pool), instrumented));
      void p;
    }
  } else throw new Error(`unknown stage ${stage}`);
};

// ----- the pilot check (brief §4.1) -----

interface PoolRecordD {
  key: string;
  rows: { row: string; centreAnchor: { identical: boolean }; arms: { arm: string; cls: string; figures: { error?: string; cooldown?: { refusedTotal: number; armed: number; windowsWithSameBookReentryBelowN: number } | null } }[] }[];
  evidenceAnchors: { identical: boolean | null }[];
  compute: { fresh: number; archiveHits: number };
}

const interrupted = (id: string, text: string) => {
  const ev = text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { event: string; outcome?: string });
  const firstResume = ev.findIndex((e) => e.event === 'resume');

  if (firstResume < 0 || ev.filter((e) => e.event === 'open').length !== 1) return false;

  const before = ev.slice(0, firstResume).filter((e) => e.event === 'release');

  if (before.some((e) => e.outcome === 'complete')) return false;
  if (id === 'stop') return before.some((e) => (e.outcome ?? '').startsWith('stopped'));
  if (id === 'unitkill') return before.length === 0;
  if (id === 'serverkill') return before.some((e) => (e.outcome ?? '').startsWith('failed'));
  return false;
};

const pilotCheck = () => {
  freezeGuard();
  if (fs.existsSync(pilotFile)) throw new Error('the pilot check is sealed');
  assertCommittedA04D(pilotFirstFile);

  const first = readSealedA04D<{ gates: Record<string, boolean>; pass: boolean }>(pilotFirstFile);

  const s1 = PILOT_POOLS.map((k) => {
    const f = recordFileA04D('S1', jobNameOfA04D('S1', k, 'D24'));

    return { key: k, rec: fs.existsSync(f) ? readSealedA04D<PoolRecordD>(f) : null };
  });
  const fold = PILOT_POOLS.flatMap((k) =>
    FOLD_DOORS.map((door) => {
      const f = recordFileA04D(`F${door.slice(1)}`, jobNameOfA04D(`F${door.slice(1)}`, k, door));

      return { key: k, door, rec: fs.existsSync(f) ? readSealedA04D<{ parts: { training: string[]; slice: string[] }; anchors: { row: boolean; wholeRun: boolean; sliceLots: boolean }[]; training: unknown[]; slices: unknown[] }>(f) : null };
    })
  );
  const det = PILOT_DET.map((d) => {
    const job = jobNameOfA04D('P0DET', d.pool, 'D24', `-${d.id}`);
    const f = recordFileA04D('P0-DET', job);
    const ev = path.join(a04dResults, 'jobs', job, 'events.jsonl');

    return { id: d.id, job, rec: fs.existsSync(f) ? readSealedA04D<PoolRecordD>(f) : null, events: fs.existsSync(ev) ? fs.readFileSync(ev, 'utf8') : '' };
  });
  const ref = s1.find((x) => x.key === PILOT_DET[0].pool)!.rec;
  const cArms = s1.flatMap((x) => (x.rec ? x.rec.rows.flatMap((r) => r.arms.filter((a) => a.cls === 'C')) : []));
  const freezeRec = readSealedA04D<{ inputs: { acceptance: string } }>(freezeFileA04D);
  const accNow = sha256File(path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json'));
  const gates = {
    pilotPoolsSealed: s1.every((x) => x.rec !== null),
    centreAnchorsEveryRow: s1.every((x) => x.rec?.rows.every((r) => r.centreAnchor.identical)),
    evidenceAnchors: s1.every((x) => x.rec?.evidenceAnchors.every((e) => e.identical !== false)),
    foldJobsSealed: fold.every((x) => x.rec !== null),
    foldAnchors: fold.every((x) => x.rec !== null && x.rec.anchors.every((a) => a.row && a.wholeRun && a.sliceLots)),
    // AM1: per slice cutoff 1 + |CHRONO_CAPS| anchors (OFF vs A03 S5-CH; common:N vs A04 S2-CH for every chronology cap);
    // F19 has no slice (0 anchors), every F21/F23/F24 job exactly one slice cutoff
    foldAnchorsPresent: fold.every(
      (x) =>
        x.rec !== null &&
        x.rec.parts.slice.length === (x.door === 'D19' ? 0 : 1) &&
        x.rec.anchors.length === x.rec.parts.slice.length * (1 + CHRONO_CAPS.length)
    ),
    trainingGatesPresent: fold.filter((x) => x.door !== 'D24').every((x) => (x.rec?.training.length ?? 0) > 0),
    cooldownDetail: cArms.some((a) => (a.figures.cooldown?.refusedTotal ?? 0) > 0 && (a.figures.cooldown?.armed ?? 0) > 0),
    cooldownRuleOnLots: cArms.every((a) => !!a.figures.error || (a.figures.cooldown?.windowsWithSameBookReentryBelowN ?? 0) === 0),
    determinismSealed: det.every((d) => d.rec !== null),
    determinismIdentical: det.every((d) => d.rec !== null && ref !== null && textOf(d.rec.rows) === textOf(ref.rows)),
    determinismInterrupted: det.every((d) => interrupted(d.id, d.events)),
    acceptanceUnchanged: freezeRec.inputs.acceptance === accNow,
    budget: ledgerUsed() <= CEILING_EVALUATIONS
  };
  const rec = {
    kind: 'MSD1-A04D pilot check',
    t: new Date().toISOString(),
    amendment: 'AM1',
    supersedes: {
      file: rel(pilotFirstFile),
      sha256: sha256File(pilotFirstFile),
      pass: first.pass,
      failedGates: Object.entries(first.gates).filter(([, v]) => !v).map(([k]) => k)
    },
    gates,
    cooldownArmsWithRefusals: cArms.filter((a) => (a.figures.cooldown?.refusedTotal ?? 0) > 0).length,
    determinism: det.map((d) => ({ id: d.id, job: d.job, sealed: d.rec !== null, compute: d.rec?.compute ?? null })),
    ledger: { used: ledgerUsed(), lines: ledgerLines().length, ceiling: CEILING_EVALUATIONS },
    pass: Object.values(gates).every(Boolean)
  };

  sealA04D(pilotFile, rec, 'A04D pilot check');
  console.log(`PILOT CHECK ${rec.pass ? 'PASS' : 'FAIL'}: ${JSON.stringify(gates)}`);
  if (!rec.pass) process.exitCode = 2;
};

// ----- the chronology (sealed; labels, never fitness or a qualification veto) -----

interface FoldRecD {
  key: string;
  training: { bank: string; cut: string; arm: string; gate: { pass: boolean; reasons: string[] } }[];
  slices: { bank: string; cut: string; convention: string; arm: string; cls: string; row: never; sliceLots: { worstPrincipalLossMarked: number } }[];
}

const chainCmd = () => {
  freezeGuard();
  for (const door of FOLD_DOORS) requireStage(`F${door.slice(1)}`, 56);

  const out = poolsA04D().map((p) => {
    const recs = FOLD_DOORS.map((door) => readSealedA04D<FoldRecD>(recordFileA04D(`F${door.slice(1)}`, jobNameOfA04D(`F${door.slice(1)}`, p.key, door))));
    const slices = recs.flatMap((r) => r.slices);
    const training = recs.flatMap((r) => r.training);
    const chains = (bank: string, conv: string) => {
      const labels = [...new Set(slices.filter((s) => s.bank === bank && s.convention === conv).map((s) => s.arm))];

      return labels.map((arm) => {
        const rows = folds.map((f) => {
          const s = slices.find((x) => x.bank === bank && x.convention === conv && x.cut === f.cut && x.arm === arm);

          return s ? { cut: f.cut, row: s.row } : null;
        });
        const c = chainOf(rows as never);
        const gates = folds.map((f) => training.find((t) => t.bank === bank && t.cut === f.cut && t.arm === arm)?.gate ?? null);
        const slicePl = folds.map((f) => slices.find((x) => x.bank === bank && x.convention === conv && x.cut === f.cut && x.arm === arm)?.sliceLots.worstPrincipalLossMarked ?? null);
        const failing: string[] = [];

        if (!c.supported) failing.push('legacy support');
        if (gates.some((g) => g && !g.pass)) failing.push('a training gate');
        if (slicePl.some((x) => x !== null && x > principalLossLimit)) failing.push('a slice principal loss (marked) > $25,000');

        const stronger =
          !rows.every(Boolean) || gates.some((g) => g === null)
            ? 'not established (a fold or a training gate is missing)'
            : failing.length
              ? `fails (${failing.join('; ')})`
              : 'not established (the slice principal loss on the liquidation basis and the reset banked DD are not in the official records: the CPU diagnostic establishes them for the common arms)';

        return { arm, ...c, trainingGates: gates, slicePrincipalLossMarked: slicePl, stronger };
      });
    };

    return {
      pool: p.key,
      size: p.size,
      category: p.category,
      kind: 'topology-level fixed-policy chains (diagnostic comparison of fixed policies; never a causally selected procedure; not validation)',
      foldPrimaries: { legacy: chains('fold primaries', 'legacy'), flat: chains('fold primaries', 'flat') },
      plainD1: { legacy: chains('plain-D1', 'legacy') }
    };
  });
  const count = (sel: (x: (typeof out)[number]) => { arm: string; supported: boolean }[]) => {
    const m: Record<string, number> = {};

    for (const x of out) for (const c of sel(x)) m[c.arm.replace(/D1:[A-Z]+/, '<book>')] = (m[c.arm.replace(/D1:[A-Z]+/, '<book>')] ?? 0) + (c.supported ? 1 : 0);
    return m;
  };

  sealA04D(
    path.join(a04dResults, 'chronology', 'chronology.json'),
    {
      kind: 'MSD1-A04D chronology (governance labels, never fitness, rank or a qualification veto)',
      t: new Date().toISOString(),
      rule: `legacy support: chained net > 0 and chained marked DD ≤ $${ceiling} (A03 chainOf; 5 bps per open lot at a switch); $${secondaryCeiling} flag; the stronger A04C criterion adds every fold's training gate G_T, every slice principal loss and reset banked DD ≤ $${principalLossLimit} / $${bankedDdLimit}`,
      multiplicity: 'fixed policies (A, common and single caps 5 and 30 days, each with five cooldowns) × 56 pools; nothing chosen on a slice; pools share books, lots and one market path',
      supportedByArm: { foldPrimariesLegacy: count((x) => x.foldPrimaries.legacy), foldPrimariesFlat: count((x) => x.foldPrimaries.flat), plainD1Legacy: count((x) => x.plainD1.legacy) },
      pools: out
    },
    'A04D chronology'
  );
  console.log('CHRONOLOGY sealed');
};

// ----- status / verify -----

const status = () => {
  const m = jobMapA04D();
  const byStage: Record<string, { jobs: number; sealed: number }> = {};

  for (const j of m.jobs) {
    const s = (byStage[j.stage] ??= { jobs: 0, sealed: 0 });

    s.jobs++;
    if (fs.existsSync(recordFileA04D(j.stage, j.job))) s.sealed++;
  }
  console.log(JSON.stringify({ byStage, used: ledgerUsed(), ceiling: CEILING_EVALUATIONS }, null, 1));
};

const verify = () => {
  const s = verifySealsA04D();

  console.log(JSON.stringify(s));
  if (s.failed.length) process.exitCode = 1;
};

const main = async () => {
  if (cmd === 'plan') planCmd();
  else if (cmd === 'freeze') freeze();
  else if (cmd === 'run') await run(argv[1] ?? '');
  else if (cmd === 'select') selectCmd();
  else if (cmd === 'pilot-check') pilotCheck();
  else if (cmd === 'chain') chainCmd();
  else if (cmd === 'status') status();
  else if (cmd === 'verify') verify();
  else throw new Error(`usage: plan | freeze | run <stage> | select | pilot-check | chain | status | verify (got ${cmd})`);
};

await main();

export type { CutoffKey };
