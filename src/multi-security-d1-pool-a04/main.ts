// MSD1-A04 runner (PROTOCOL.md §8–§10). Started ONLY through the official wrapper:
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types \
//     src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/assignment04 src/multi-security-d1-pool-a04/main.ts <command>
// Commands:
//   plan                         the predeclared job map, arm manifest and budget (no evaluation; written, not sealed)
//   freeze                       seal results/protocol-freeze.json (protocol, adoption, code, inputs, job map, budget)
//   run P0 | P0-DET | S1 | S1-REF | S2-CH | S2-RM  [--only <key>] [--size k] [--resume]
//                                P0 = the pilot pools' S1 jobs and the pilot fold pool's S2-CH jobs (official records of
//                                those stages); S1/S1-REF/S2-CH/S2-RM need the sealed, passing pilot check
//   pilot-check | chain          sealed analyses of sealed records (no evaluation)
//   status | verify
// Every official evaluation goes through stages.ts → jobs.ts withA04Job (the official gate). Every pool is admitted (≤ 5
// books) when it is enumerated, before any door opens.
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import '../gpu-backend/official.ts'; // the official gate (its runner imports it: officialRunner.ts checks this module)
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { FROZEN_SHA256, UNIVERSE, poolOf, pools, referenceTopology } from '../multi-security-d1-pool-a03/candidates.ts';
import { chainOf } from '../multi-security-d1-pool-a03/stages.ts';
import { referenceRows, rowsOfPool, selectionFileA03 } from './population.ts';
import { a03Inputs, armManifest, budgetOf, foldMembersOf, jobMap, roleMatched, unitsDigest } from './plan.ts';
import { recordFile, runFoldJob, runPoolJob } from './stages.ts';
import { jobNameOf } from './jobs.ts';
import {
  CEILING_EVALUATIONS,
  GRID,
  PILOT_DET,
  PILOT_FOLD_POOL,
  PILOT_POOLS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a04Dir,
  a04Results,
  adoptionFileA04,
  briefFileA04,
  execution,
  folds,
  freezeFileA04,
  protocolFileA04,
  repoRoot,
  storage
} from './context.ts';
import {
  assertCommittedA04,
  codeDigestA04,
  codeFilesA04,
  dirtyFiles,
  headCommit,
  ledgerLines,
  ledgerUsed,
  readSealedA04,
  rel,
  sealA04,
  sha256File,
  sha256Text,
  textOf,
  verifySealsA04
} from './records.ts';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? '';
const flag = (k: string) => argv.includes(`--${k}`);
const opt = (k: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);

// the job map, computed once per process (deterministic; the freeze seals its sha256)
let jobsCache: ReturnType<typeof jobMap>['jobs'] | null = null;
const plannedJobs = () => (jobsCache ??= jobMap().jobs);

// ----- the freeze -----

const studyFiles = () => [protocolFileA04, adoptionFileA04].map(rel);

const freezeGuard = () => {
  if (!fs.existsSync(freezeFileA04)) throw new Error('the A04 protocol is not frozen (run freeze, then commit it)');
  assertCommittedA04(freezeFileA04);

  const f = readSealedA04<{ protocol: { sha256: string }; adoption: { sha256: string }; codeDigest: string }>(
    freezeFileA04
  );

  if (sha256File(protocolFileA04) !== f.protocol.sha256)
    throw new Error('PROTOCOL.md changed after the freeze (an amendment is required)');
  if (sha256File(adoptionFileA04) !== f.adoption.sha256)
    throw new Error('STANDARD_ADOPTION.json changed after the freeze');

  const amendments = fs.existsSync(path.join(a04Results, 'amendments'))
    ? fs
        .readdirSync(path.join(a04Results, 'amendments'))
        .map((x) => readSealedA04<{ codeDigest?: string }>(path.join(a04Results, 'amendments', x)).codeDigest)
    : [];
  const digest = codeDigestA04();

  if (digest !== f.codeDigest && !amendments.includes(digest))
    throw new Error(`the code digest ${digest.slice(0, 16)} is neither the frozen one nor a sealed code amendment's`);
  return f;
};

const planCmd = () => {
  const m = jobMap();
  const budget = budgetOf(m);

  fs.mkdirSync(a04Results, { recursive: true });
  fs.writeFileSync(path.join(a04Results, 'job-map.json'), `${JSON.stringify(m, null, 1)}\n`);
  fs.writeFileSync(path.join(a04Results, 'arm-manifest.json'), `${JSON.stringify(armManifest(), null, 1)}\n`);
  fs.writeFileSync(path.join(a04Results, 'budget.json'), `${JSON.stringify(budget, null, 1)}\n`);
  console.log(JSON.stringify({ jobs: m.jobs.length, ...budget }, null, 1));
};

const freeze = () => {
  if (fs.existsSync(freezeFileA04)) throw new Error('already frozen');
  requireStandardAdoption(a04Dir, { repoRoot });

  const dirty = dirtyFiles([...codeFilesA04(), 'package.json', ...studyFiles()]);

  if (dirty.length) throw new Error(`uncommitted code/protocol changes: ${dirty.join('; ')}`);

  const m = jobMap();
  const budget = budgetOf(m);

  if (!budget.fits) throw new Error(`the planned upper bound ${budget.plannedUpperBound} exceeds the ceiling`);

  const manifest = armManifest();
  const acc = path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json');
  const study = path.join(repoRoot, 'research', 'multi-security-d1-pool');
  const inputs = a03Inputs();
  const rec = {
    kind: 'MSD1-A04 protocol freeze',
    protocolId: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    frozenAt: new Date().toISOString(),
    head: headCommit(),
    protocol: { file: rel(protocolFileA04), sha256: sha256File(protocolFileA04) },
    adoption: { file: rel(adoptionFileA04), sha256: sha256File(adoptionFileA04) },
    brief: { file: rel(briefFileA04), sha256: sha256File(briefFileA04) },
    codeDigest: codeDigestA04(),
    codeFiles: codeFilesA04().length,
    inputs: {
      frozenCandidates: FROZEN_SHA256,
      doorPins: sha256File(path.join(study, 'data', 'DOOR_PINS.json')),
      a01Freeze: sha256File(path.join(study, 'results', 'protocol-freeze.json')),
      a03Freeze: sha256File(path.join(study, 'assignment03', 'results', 'protocol-freeze.json')),
      a03Selection: sha256File(selectionFileA03),
      a03Records: sha256Text(inputs.map((f) => `${rel(f)}:${sha256File(f)}`).join('\n')),
      a03RecordCount: inputs.length,
      acceptance: sha256File(acc)
    },
    seeds: { units: unitsDigest(), own: 'none (the parity subjects are the gate’s, derived from each job identity)' },
    grid: GRID,
    execution,
    storage,
    pilot: { pools: PILOT_POOLS, foldPool: PILOT_FOLD_POOL, determinism: PILOT_DET },
    armManifest: { sha256: sha256Text(JSON.stringify(manifest)), counts: manifest.counts },
    jobMap: { sha256: sha256Text(JSON.stringify(m)), jobs: m.jobs.length },
    budget
  };

  fs.mkdirSync(a04Results, { recursive: true });
  fs.writeFileSync(path.join(a04Results, 'job-map.json'), `${JSON.stringify(m, null, 1)}\n`);
  fs.writeFileSync(path.join(a04Results, 'arm-manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  sealA04(freezeFileA04, rec, 'A04 protocol freeze');
  console.log(
    `FROZEN ${rel(freezeFileA04)}: protocol ${rec.protocol.sha256.slice(0, 16)}, code ${rec.codeDigest.slice(0, 16)}, ${m.jobs.length} jobs, upper bound ${budget.plannedUpperBound}`
  );
};

// ----- storage guard before each job (docs/research/STORAGE_POLICY.md; reserve 100 GiB, warn 120 GiB) -----

const GiB = 2 ** 30;
const BYTES_PER_EVAL = Number(process.env.A04_BYTES_PER_EVAL ?? 6000); // conservative; re-planned from the pilot
const availGiB = () => {
  const s = fs.statfsSync(a04Dir);

  return (s.bavail * s.bsize) / GiB;
};
const storageGuard = (planned: number) => {
  const peak = (planned * BYTES_PER_EVAL * 1.5) / GiB; // raw archive (+50 %); no new dataset export (A03's are reused)
  const a = availGiB();

  if (a - peak <= storage.reserveGiB) {
    console.error(
      `STORAGE-STOP: ${a.toFixed(2)} GiB available, job peak ${peak.toFixed(2)} GiB would cross the ${storage.reserveGiB} GiB reserve`
    );
    process.exit(5);
  }
  if (a - peak <= storage.warnGiB) {
    console.error(
      `STORAGE-WARN: ${a.toFixed(2)} GiB available (warning ${storage.warnGiB} GiB): checkpoint and compress before continuing`
    );
    process.exit(4);
  }
};

// ----- stage guards -----

const sealedIn = (stage: string) =>
  fs.existsSync(path.join(a04Results, stage))
    ? fs.readdirSync(path.join(a04Results, stage)).filter((f) => f.endsWith('.json'))
    : [];
const requireStage = (stage: string, n: number) => {
  if (sealedIn(stage).length !== n)
    throw new Error(`${stage} is not complete (${sealedIn(stage).length}/${n} sealed records)`);
};
const pilotFile = path.join(a04Results, 'P0', 'pilot-check.json');
const pilotPassed = () => {
  if (!fs.existsSync(pilotFile)) throw new Error('the pilot check is not sealed');
  assertCommittedA04(pilotFile);
  if (!readSealedA04<{ pass: boolean }>(pilotFile).pass)
    throw new Error('the pilot check FAILED: no further stage may start');
};

const only = opt('only');
const size = opt('size') ? Number(opt('size')) : null;
const resume = flag('resume');
const want = (key: string, n: number) => (!only || only === key) && (size === null || size === n);

// one job: skipped when its record is sealed; RESUMED (same definition, archive read back) when the job exists without a
// record (an interrupted run) or when --resume is given
const runOne = async <T>(planned: number, job: string, stage: string, f: (resume: boolean) => Promise<T>) => {
  const out = recordFile(stage, job);

  if (fs.existsSync(out)) {
    console.log(`skip ${job}: sealed`);
    return;
  }

  const r = resume || fs.existsSync(path.join(a04Results, 'jobs', job, 'job.json'));

  storageGuard(planned);
  console.log(`RUN ${job}${r ? ' (resume)' : ''} (${planned} planned; used ${ledgerUsed()} of ${CEILING_EVALUATIONS})`);
  await f(r);
  console.log(`DONE ${job}`);
};

const poolJob = async (
  stage: string,
  key: string,
  job: string,
  extra: Partial<Parameters<typeof runPoolJob>[0]> = {}
) => {
  const p = poolOf(key);
  const rows = rowsOfPool(key);
  const planned = plannedJobs().find((x) => x.job === job)!.planned;

  await runOne(planned, job, stage, (r) =>
    runPoolJob({ stage, key, topology: p.topology, rows, job, resume: r, ...extra })
  );
};

const foldJob = async (
  stage: 'S2-CH' | 'S2-RM',
  key: string,
  cut: CutoffKey,
  roles: Parameters<typeof foldMembersOf>[2],
  label: string,
  a03Job: string
) => {
  const p = poolOf(key);
  const f = folds.find((x) => x.cut === cut)!;
  const job = jobNameOf(stage === 'S2-CH' ? 'S2CH' : 'S2RM', key, f.door, `-${cut}`);
  const planned = plannedJobs().find((x) => x.job === job)!.planned;

  await runOne(planned, job, stage, (r) =>
    runFoldJob({
      stage,
      key,
      topology: p.topology,
      cut,
      members: foldMembersOf(p.symbols, cut, roles),
      label,
      a03Stage: stage === 'S2-CH' ? 'S5-CH' : 'S5-RM',
      a03Job,
      job,
      resume: r
    })
  );
};

const a03FoldJob = (key: string, cut: string) => {
  const f = folds.find((x) => x.cut === cut)!;

  return `a03-S5CH-${key.replace(/\+/g, '.')}-${f.door}-${cut}`;
};

const run = async (stage: string) => {
  freezeGuard();

  const P = pools();

  if (stage === 'P0') {
    for (const k of PILOT_POOLS) if (want(k, poolOf(k).size)) await poolJob('S1', k, jobNameOf('S1', k, 'D24'));
    for (const f of folds)
      if (want(PILOT_FOLD_POOL, poolOf(PILOT_FOLD_POOL).size))
        await foldJob(
          'S2-CH',
          PILOT_FOLD_POOL,
          f.cut as CutoffKey,
          null,
          'fold primaries',
          a03FoldJob(PILOT_FOLD_POOL, f.cut)
        );
  } else if (stage === 'P0-DET') {
    for (const k of PILOT_POOLS)
      if (!fs.existsSync(recordFile('S1', jobNameOf('S1', k, 'D24'))))
        throw new Error(`the pilot pool ${k} is not sealed`);
    for (const d of PILOT_DET) {
      if (!want(d.pool, poolOf(d.pool).size) || (opt('det') && opt('det') !== d.id)) continue;

      const job = jobNameOf('P0DET', d.pool, 'D24', `-${d.id}`);
      const exists = fs.existsSync(path.join(a04Results, 'jobs', job, 'job.json'));

      await poolJob('P0-DET', d.pool, job, {
        batchSize: d.batch,
        stopAfterFresh: !resume && !exists && d.stopAfterFresh ? d.stopAfterFresh : undefined,
        definition: { determinism: d.id, batch: d.batch }
      });
    }
  } else if (stage === 'S1') {
    pilotPassed();
    for (const p of P) if (want(p.key, p.size)) await poolJob('S1', p.key, jobNameOf('S1', p.key, 'D24'));
  } else if (stage === 'S1-REF') {
    pilotPassed();
    for (const s of UNIVERSE) {
      if (!want(s, 1)) continue;

      const job = jobNameOf('S1REF', s, 'D24');
      const rows = referenceRows().filter((r) => r.pool === s);
      const planned = plannedJobs().find((x) => x.job === job)!.planned;

      await runOne(planned, job, 'S1-REF', (r) =>
        runPoolJob({ stage: 'S1-REF', key: s, topology: referenceTopology(s), rows, job, resume: r })
      );
    }
  } else if (stage === 'S2-CH') {
    pilotPassed();
    for (const p of P)
      for (const f of folds)
        if (want(p.key, p.size))
          await foldJob('S2-CH', p.key, f.cut as CutoffKey, null, 'fold primaries', a03FoldJob(p.key, f.cut));
  } else if (stage === 'S2-RM') {
    pilotPassed();
    for (const m of roleMatched()) {
      if (!want(m.key, poolOf(m.key).size)) continue;
      if (m.available) {
        // A03's label of a role-matched fold row (its main.ts S5-RM): each member under its fold role, e.g.
        // COPX:balanced+DE:robust-profit+ITB:actual-profit (amendment AM3: the selection key COPX:A2+DE:P+ITB:A1 made the
        // OFF row's label differ from A03's sealed row)
        const label = m.configuration
          .split('+')
          .map((x) => `${x.split(':')[0]}:${m.roles[x.split(':')[0]!]}`)
          .join('+');

        await foldJob('S2-RM', m.key, m.cut, m.roles, label, m.a03Job);
        continue;
      }

      const out = recordFile('S2-RM', jobNameOf('S2RM', m.key, m.door, `-${m.cut}`));

      if (!fs.existsSync(out))
        sealA04(
          out,
          {
            stage: 'S2-RM',
            key: m.key,
            cut: m.cut,
            configuration: m.configuration,
            a03Record: rel(
              path.join(repoRoot, 'research/multi-security-d1-pool/assignment03/results/S5-RM', `${m.a03Job}.json`)
            ),
            verdict:
              'unavailable (a role holder did not exist at this cutoff, as in A03): not evaluated, not substituted'
          },
          `S2-RM ${m.key} ${m.cut} unavailable`
        );
    }
  } else throw new Error(`unknown stage ${stage}`);
};

// ----- the pilot check (brief §4.4) -----

interface ArmOut {
  arm: string;
  kind: string;
  figures: {
    error?: string;
    books?: Record<string, { capFunded: number }>;
    capExits?: { byBook: Record<string, number>; n: number };
  };
}
interface PoolRecord {
  key: string;
  attestation: string;
  rows: { row: string; offIdentity: { identical: boolean }; arms: ArmOut[] }[];
  compute: { fresh: number; archiveHits: number };
}

// the job's own event log shows the predeclared interruption, then a resume: 'stop' — a release 'stopped: …' then a resume;
// 'unitkill' — opened, NO release before the resume (killed); 'serverkill' — a release 'failed: …' (fail closed) before
// the resume; never a 'complete' release before the resume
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

  const s1 = PILOT_POOLS.map((k) => {
    const f = recordFile('S1', jobNameOf('S1', k, 'D24'));

    return fs.existsSync(f) ? { key: k, rec: readSealedA04<PoolRecord>(f) } : { key: k, rec: null };
  });
  const ch = folds.map((f) => {
    const file = recordFile('S2-CH', jobNameOf('S2CH', PILOT_FOLD_POOL, f.door, `-${f.cut}`));

    return fs.existsSync(file) ? readSealedA04<{ offIdentity: Record<string, unknown> }>(file) : null;
  });
  const det = PILOT_DET.map((d) => {
    const job = jobNameOf('P0DET', d.pool, 'D24', `-${d.id}`);
    const f = recordFile('P0-DET', job);
    const ev = path.join(a04Results, 'jobs', job, 'events.jsonl');
    const events = fs.existsSync(ev) ? fs.readFileSync(ev, 'utf8') : '';

    return { id: d.id, job, rec: fs.existsSync(f) ? readSealedA04<PoolRecord>(f) : null, events };
  });
  const ref = s1.find((x) => x.key === PILOT_DET[0].pool)!.rec;
  const armsOf = (r: PoolRecord | null) => (r ? r.rows.flatMap((x) => x.arms) : []);
  const capConsistent = s1.every((x) =>
    armsOf(x.rec).every(
      (a) =>
        !!a.figures.error ||
        Object.entries(a.figures.books ?? {}).every(([b, v]) => v.capFunded === (a.figures.capExits?.byBook[b] ?? 0))
    )
  );
  const capFired = s1.reduce((n, x) => n + armsOf(x.rec).filter((a) => (a.figures.capExits?.n ?? 0) > 0).length, 0);
  const acceptance = readSealedA04<Record<string, never>>(freezeFileA04);
  const accNow = sha256File(path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json'));
  const gates = {
    pilotPoolsSealed: s1.every((x) => x.rec !== null),
    offIdentityEveryRow: s1.every((x) => x.rec?.rows.every((r) => r.offIdentity.identical)),
    foldJobsSealed: ch.every((x) => x !== null),
    foldOffIdentity: ch.every(
      (x) => x !== null && ['row', 'wholeRun', 'sliceLots', 'neighbourhood'].every((k) => x.offIdentity[k] === true)
    ),
    capExitDetail: capFired > 0 && capConsistent,
    determinismSealed: det.every((d) => d.rec !== null),
    determinismIdentical: det.every((d) => d.rec !== null && ref !== null && textOf(d.rec.rows) === textOf(ref.rows)),
    determinismInterrupted: det.every((d) => interrupted(d.id, d.events)),
    acceptanceUnchanged: (acceptance as unknown as { inputs: { acceptance: string } }).inputs.acceptance === accNow,
    budget: ledgerUsed() <= CEILING_EVALUATIONS
  };
  const rec = {
    kind: 'MSD1-A04 pilot check',
    t: new Date().toISOString(),
    gates,
    capArmsFired: capFired,
    determinism: det.map((d) => ({ id: d.id, job: d.job, sealed: d.rec !== null, compute: d.rec?.compute ?? null })),
    ledger: { used: ledgerUsed(), lines: ledgerLines().length, ceiling: CEILING_EVALUATIONS },
    pass: Object.values(gates).every(Boolean)
  };

  sealA04(pilotFile, rec, 'A04 pilot check');
  console.log(`PILOT CHECK ${rec.pass ? 'PASS' : 'FAIL'}: ${JSON.stringify(gates)}`);
  if (!rec.pass) process.exitCode = 2;
};

// ----- the chronology (sealed; the support rule of A03: chained net > 0 and chained marked DD ≤ $40,000) -----

interface FoldRecord {
  key: string;
  cut: string;
  arms?: { arm: string; days: number | null; id: string; row: never }[];
  configuration?: string;
  verdict?: string;
}

const chainCmd = () => {
  freezeGuard();
  requireStage('S2-CH', 336);

  const read = (stage: string) =>
    sealedIn(stage).map((f) => readSealedA04<FoldRecord>(path.join(a04Results, stage, f)));
  const chRecs = read('S2-CH');
  const arms = ['OFF', ...GRID.map((n) => `common:${n}`)];
  const chainsOf = (recs: FoldRecord[], key: string) =>
    arms.map((arm) => {
      const rows = folds.map((f) => {
        const r = recs.find((x) => x.key === key && x.cut === f.cut);
        const a = r?.arms?.find((x) => x.arm === arm);

        return a ? { cut: f.cut, row: a.row } : null;
      });

      return { arm, ...chainOf(rows as never) };
    });
  const out = pools().map((p) => ({
    pool: p.key,
    category: p.category,
    size: p.size,
    copx: p.symbols.includes('COPX'),
    kind: 'topology-level fold-primary chain under a fixed common cap (diagnostic comparison of fixed policies; not validation)',
    chains: chainsOf(chRecs, p.key)
  }));
  const rmRecs = read('S2-RM');
  const roleMatchedOut = [...new Set(rmRecs.map((r) => r.key))].map((k) => ({
    pool: k,
    kind: 'role-matched fold chain under a fixed common cap (descriptive; not independent validation)',
    unavailable: rmRecs.filter((r) => r.key === k && r.verdict).map((r) => r.cut),
    chains: chainsOf(
      rmRecs.filter((r) => !r.verdict),
      k
    )
  }));
  const supported = (arm: string) => out.filter((x) => x.chains.find((c) => c.arm === arm)!.supported).length;

  sealA04(
    path.join(a04Results, 'chronology', 'chronology.json'),
    {
      kind: 'MSD1-A04 chronology (governance label, never fitness or a qualification veto)',
      t: new Date().toISOString(),
      rule: 'supported iff chained net > 0 and chained marked DD ≤ $40,000 (A03 chainOf; 5 bps switch charge per open lot)',
      multiplicity: `${arms.length} fixed policies × 112 pools (no cap is chosen on these slices)`,
      supportedByArm: Object.fromEntries(arms.map((a) => [a, supported(a)])),
      pools: out,
      roleMatched: roleMatchedOut
    },
    'A04 chronology'
  );
  console.log(`CHRONOLOGY sealed: ${JSON.stringify(Object.fromEntries(arms.map((a) => [a, supported(a)])))}`);
};

// ----- status / verify -----

const status = () => {
  const m = jobMap();
  const byStage: Record<string, { jobs: number; sealed: number }> = {};

  for (const j of m.jobs) {
    const s = (byStage[j.stage] ??= { jobs: 0, sealed: 0 });

    s.jobs++;
    if (fs.existsSync(recordFile(j.stage, j.job))) s.sealed++;
  }
  console.log(JSON.stringify({ byStage, used: ledgerUsed(), ceiling: CEILING_EVALUATIONS }, null, 1));
};

const verify = () => {
  const s = verifySealsA04();

  console.log(JSON.stringify(s));
  if (s.failed.length) process.exitCode = 1;
};

const main = async () => {
  if (cmd === 'plan') planCmd();
  else if (cmd === 'freeze') freeze();
  else if (cmd === 'run') await run(argv[1] ?? '');
  else if (cmd === 'pilot-check') pilotCheck();
  else if (cmd === 'chain') chainCmd();
  else if (cmd === 'status') status();
  else if (cmd === 'verify') verify();
  else throw new Error(`usage: plan | freeze | run <stage> | pilot-check | chain | status | verify (got ${cmd})`);
};

await main();
