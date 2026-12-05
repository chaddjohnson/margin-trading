// MSD1-A03 runner (PROTOCOL.md §10–§11). Started ONLY through the official wrapper:
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types \
//     src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/assignment03 src/multi-security-d1-pool-a03/main.ts <command>
// (npm run msd1-a03 -- <command>). Commands:
//   plan                                 the predeclared job map and budget (no evaluation; written, not sealed)
//   freeze                               seal results/protocol-freeze.json (protocol, adoption, code, job map, seeds, budget)
//   run <stage> [--only <key>] [--size k] [--resume]   P0-EQ | P0-PL | P0-DET | S3 | S3-REF | S4 | S5-CH | S5-RM | S5-TIE | S5-SENS
//   pilot-check | select | chain         sealed analyses of sealed records (no evaluation)
//   status | verify
// Every official evaluation goes through stages.ts → jobs.ts withA03Job (the official gate). Every pool is admitted (≤ 5
// books) when it is enumerated, before any door opens.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { candidateId } from '../d1-pools/config.ts';
import { topologyId } from '../d1-pools/topology.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { readSealed } from '../multi-security-d1-pool/records.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import '../gpu-backend/official.ts'; // the official gate (its runner imports it: officialRunner.ts checks this module)
import {
  type FoldRole,
  type Role,
  FROZEN_SHA256,
  UNIVERSE,
  admitPool,
  configurationOf,
  configurationsOf,
  foldCandidate,
  permutedTopology,
  poolOf,
  pools,
  referenceTopology,
  roleOfFrozen,
  tieOrders
} from './candidates.ts';
import { familyNames, unitsA01 } from './instrument.ts';
import { PILOT_DET, PILOT_POOLS, budgetOf, jobMap, plansOf, refPlans, unitsDigest } from './plan.ts';
import { a01Check } from './equivalence.ts';
import {
  chainOf,
  foldMembers,
  foldRequested,
  jobNameOf,
  membersOf,
  planConfiguration,
  recordFile,
  runFoldJob,
  runScreenJob,
  runSensitivityJob,
  screenRequested,
  sensitivityItems,
  sliceSessionsOf
} from './stages.ts';
import { type Row, copxBySize, selectPools } from './select.ts';
import type { ConfigEvidence } from './evidence.ts';
import {
  CEILING_EVALUATIONS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a03Dir,
  a03Results,
  adoptionFileA03,
  execution,
  folds,
  freezeFileA03,
  protocolFileA03,
  repoRoot,
  storage
} from './context.ts';
import {
  assertCommittedA03,
  codeDigestA03,
  codeFilesA03,
  dirtyFiles,
  headCommit,
  ledgerLines,
  ledgerUsed,
  readSealedA03,
  rel,
  sealA03,
  sha256File,
  sha256Text,
  verifySealsA03
} from './records.ts';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? '';
const flag = (k: string) => argv.includes(`--${k}`);
const opt = (k: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);

// ----- the freeze -----

const studyFiles = () => [protocolFileA03, adoptionFileA03].map(rel);

const freezeGuard = () => {
  if (!fs.existsSync(freezeFileA03)) throw new Error('the A03 protocol is not frozen (run freeze, then commit it)');
  assertCommittedA03(freezeFileA03);

  const f = readSealedA03<{ protocol: { sha256: string }; adoption: { sha256: string }; codeDigest: string }>(
    freezeFileA03
  );

  if (sha256File(protocolFileA03) !== f.protocol.sha256)
    throw new Error('PROTOCOL.md changed after the freeze (an amendment is required)');
  if (sha256File(adoptionFileA03) !== f.adoption.sha256)
    throw new Error('STANDARD_ADOPTION.json changed after the freeze');

  const amendments = fs.existsSync(path.join(a03Results, 'amendments'))
    ? fs
        .readdirSync(path.join(a03Results, 'amendments'))
        .map((x) => readSealedA03<{ codeDigest?: string }>(path.join(a03Results, 'amendments', x)).codeDigest)
    : [];
  const digest = codeDigestA03();

  if (digest !== f.codeDigest && !amendments.includes(digest))
    throw new Error(`the code digest ${digest.slice(0, 16)} is neither the frozen one nor a sealed code amendment's`);
  return f;
};

const freeze = () => {
  if (fs.existsSync(freezeFileA03)) throw new Error('already frozen');
  requireStandardAdoption(a03Dir, { repoRoot });

  const dirty = dirtyFiles([...codeFilesA03(), 'package.json', ...studyFiles()]);

  if (dirty.length) throw new Error(`uncommitted code/protocol changes: ${dirty.join('; ')}`);

  const m = jobMap();
  const budget = budgetOf(m);

  if (!budget.fits) throw new Error(`the planned upper bound ${budget.plannedUpperBound} exceeds the ceiling`);

  const acc = path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json');
  const study = path.join(repoRoot, 'research', 'multi-security-d1-pool');
  const rec = {
    kind: 'MSD1-A03 protocol freeze',
    protocolId: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    frozenAt: new Date().toISOString(),
    head: headCommit(),
    protocol: { file: rel(protocolFileA03), sha256: sha256File(protocolFileA03) },
    adoption: { file: rel(adoptionFileA03), sha256: sha256File(adoptionFileA03) },
    brief: {
      file: 'research/multi-security-d1-pool/assignment03/brief/BRIEF.md',
      sha256: sha256File(path.join(a03Dir, 'brief', 'BRIEF.md'))
    },
    codeDigest: codeDigestA03(),
    codeFiles: codeFilesA03().length,
    inputs: {
      frozenCandidates: FROZEN_SHA256,
      doorPins: sha256File(path.join(study, 'data', 'DOOR_PINS.json')),
      a01Freeze: sha256File(path.join(study, 'results', 'protocol-freeze.json')),
      a02Manifest: sha256File(path.join(study, 'assignment02', 'amendment', 'A03-candidate-manifest.json')),
      acceptance: sha256File(acc)
    },
    seeds: {
      namespace: 'deriveSeed("multi-security-d1-pool", "a03", "nbhd", role, rep)',
      units: unitsDigest(),
      a01EquivalenceUnits: createHash('sha256')
        .update(JSON.stringify(familyNames().map((f) => unitsA01(f.role, f.rep))))
        .digest('hex')
    },
    execution,
    storage: {
      ...storage,
      pilotEstimate: sha256File(path.join(a03Dir, 'storage', 'estimate-pilot.json')),
      pilotPlan: sha256File(path.join(a03Dir, 'storage', 'plan-pilot.json'))
    },
    pilot: { equivalence: UNIVERSE, pools: PILOT_POOLS, determinism: PILOT_DET },
    jobMap: { sha256: sha256Text(JSON.stringify(m)), jobs: m.jobs.length, conditional: m.conditional },
    budget,
    counts: {
      pools: pools().length,
      configurations: pools().reduce((a, p) => a + 3 ** p.size, 0),
      primaryOnly: pools().length,
      references: 21
    }
  };

  fs.mkdirSync(a03Results, { recursive: true });
  fs.writeFileSync(path.join(a03Results, 'job-map.json'), `${JSON.stringify(m, null, 1)}\n`);
  sealA03(freezeFileA03, rec, 'A03 protocol freeze');
  console.log(
    `FROZEN ${rel(freezeFileA03)}: protocol ${rec.protocol.sha256.slice(0, 16)}, code ${rec.codeDigest.slice(0, 16)}, ${m.jobs.length} jobs, upper bound ${budget.plannedUpperBound}`
  );
};

// ----- storage guard before each job (docs/research/STORAGE_POLICY.md; reserve 100 GiB, warn 120 GiB) -----

const GiB = 2 ** 30;
const availGiB = () => {
  const s = fs.statfsSync(path.join(a03Dir));

  return (s.bavail * s.bsize) / GiB;
};
const storageGuard = (requested: number) => {
  const peak = (requested * 4800 * 1.5 + 1.5 * GiB) / GiB; // raw archive (+50 %) and one pool dataset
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
  fs.existsSync(path.join(a03Results, stage))
    ? fs.readdirSync(path.join(a03Results, stage)).filter((f) => f.endsWith('.json'))
    : [];
const stageComplete = (stage: string, n: number) => sealedIn(stage).length === n;
const requireStage = (stage: string, n: number) => {
  if (!stageComplete(stage, n))
    throw new Error(`${stage} is not complete (${sealedIn(stage).length}/${n} sealed records)`);
};
const pilotPassed = () => {
  const f = path.join(a03Results, 'P0', 'pilot-check.json');

  if (!fs.existsSync(f)) throw new Error('the pilot check is not sealed');
  assertCommittedA03(f);
  if (!readSealedA03<{ pass: boolean }>(f).pass)
    throw new Error('the pilot check FAILED: no official screen may start');
};
const selectionFile = path.join(a03Results, 'selection', 'selection.json');
const sealedSelection = () => {
  if (!fs.existsSync(selectionFile)) throw new Error('the selection is not sealed');
  assertCommittedA03(selectionFile);
  return readSealedA03<SelectionRecord>(selectionFile);
};

interface SelectionRecord {
  shortlist: string[];
  pools: { pool: string; selected: Row | null; primary: Row | null }[];
  copxReferences: { size: number; row: Row | null; qualified: boolean; shortlisted: boolean }[];
}

const only = opt('only');
const size = opt('size') ? Number(opt('size')) : null;
const resume = flag('resume');
const want = (key: string, n: number) => (!only || only === key) && (size === null || size === n);

// one job: skipped when its record is sealed; RESUMED (same definition, archive read back) when the job exists without a
// record (an interrupted run) or when --resume is given
const runOne = async <T>(requested: number, job: string, stage: string, f: (resume: boolean) => Promise<T>) => {
  const out = recordFile(stage, job);

  if (fs.existsSync(out)) {
    console.log(`skip ${job}: sealed`);
    return;
  }

  const r = resume || fs.existsSync(path.join(a03Results, 'jobs', job, 'job.json'));

  storageGuard(requested);
  console.log(
    `RUN ${job}${r ? ' (resume)' : ''} (${requested} requested; used ${ledgerUsed()} of ${CEILING_EVALUATIONS})`
  );
  await f(r);
  console.log(`DONE ${job}`);
};

const run = async (stage: string) => {
  freezeGuard();

  const P = pools();

  if (stage === 'P0-EQ')
    for (const s of UNIVERSE) {
      if (!want(s, 1)) continue;

      const plans = refPlans(s, 'a01');
      const job = jobNameOf('P0EQ', s, 'D24');

      await runOne(screenRequested(plans), job, stage, (r) =>
        runScreenJob({
          stage,
          key: s,
          topology: referenceTopology(s),
          plans,
          job,
          resume: r,
          extra: (p, e) => ({ a01Check: a01Check(p, e) }),
          definition: { mode: 'a01-equivalence' }
        })
      );
    }
  else if (stage === 'P0-PL') {
    for (const k of PILOT_POOLS) {
      const p = poolOf(k);

      if (!want(p.key, p.size)) continue;

      const plans = plansOf(
        p,
        configurationsOf(p).filter((c) => c.primaryOnly)
      );
      const job = jobNameOf('P0PL', p.key, 'D24');

      await runOne(screenRequested(plans), job, stage, (r) =>
        runScreenJob({ stage, key: p.key, topology: p.topology, plans, job, resume: r })
      );
    }
  } else if (stage === 'P0-DET') {
    requireStage('P0-PL', PILOT_POOLS.length);
    for (const d of PILOT_DET) {
      const p = poolOf(d.pool);

      if (!want(p.key, p.size)) continue;

      const plans = plansOf(
        p,
        configurationsOf(p).filter((c) => c.primaryOnly)
      );
      const job = jobNameOf('P0DET', p.key, 'D24', `-${d.id}`);

      await runOne(screenRequested(plans), job, stage, (r) =>
        runScreenJob({
          stage,
          key: p.key,
          topology: p.topology,
          plans,
          job,
          resume: r,
          batchSize: d.batch,
          stopAfterFresh: !r && d.stopAfterFresh ? d.stopAfterFresh : undefined,
          definition: { determinism: d.id, batch: d.batch }
        })
      );
    }
  } else if (stage === 'S3' || stage === 'S4') {
    pilotPassed();
    if (stage === 'S4') requireStage('S3', 112);
    for (const p of P) {
      if (!want(p.key, p.size)) continue;

      const confs = configurationsOf(p).filter((c) => (stage === 'S3' ? c.primaryOnly : !c.primaryOnly));
      const plans = plansOf(p, confs);
      const job = jobNameOf(stage, p.key, 'D24');

      await runOne(screenRequested(plans), job, stage, (r) =>
        runScreenJob({ stage, key: p.key, topology: p.topology, plans, job, resume: r })
      );
    }
  } else if (stage === 'S3-REF') {
    pilotPassed();
    for (const s of UNIVERSE) {
      if (!want(s, 1)) continue;

      const plans = refPlans(s, 'a03');
      const job = jobNameOf('S3REF', s, 'D24');

      await runOne(screenRequested(plans), job, stage, (r) =>
        runScreenJob({ stage, key: s, topology: referenceTopology(s), plans, job, resume: r })
      );
    }
  } else if (stage === 'S5-CH') {
    requireStage('S4', 112);
    for (const p of P)
      for (const f of folds) {
        if (!want(p.key, p.size)) continue;

        const job = jobNameOf('S5CH', p.key, f.door, `-${f.cut}`);

        await runOne(foldRequested(sliceSessionsOf(f.cut)), job, stage, (r) =>
          runFoldJob({
            stage,
            key: p.key,
            topology: p.topology,
            cut: f.cut as CutoffKey,
            members: foldMembers(p.symbols, f.cut as CutoffKey, null) as never,
            label: 'fold primaries',
            job,
            resume: r
          })
        );
      }
  } else if (stage === 'S5-RM') {
    const sel = sealedSelection();

    for (const key of sel.shortlist) {
      const p = poolOf(key);
      const chosen = sel.pools.find((x) => x.pool === key)!.selected!;
      const roles = Object.fromEntries(chosen.key.split('+').map((x) => x.split(':') as [string, Role]));

      if (Object.values(roles).every((r) => r === 'P') || !want(p.key, p.size)) continue;

      const foldRoles = Object.fromEntries(Object.entries(roles).map(([s, r]) => [s, roleOfFrozen[r]])) as Record<
        string,
        FoldRole
      >;

      for (const f of folds) {
        const members = p.symbols.map((s) => foldCandidate(f.cut as CutoffKey, s, foldRoles[s]!));
        const job = jobNameOf('S5RM', p.key, f.door, `-${f.cut}`);

        if (members.some((m) => m === null)) {
          const out = recordFile(stage, job);

          if (!fs.existsSync(out))
            sealA03(
              out,
              {
                stage,
                key: p.key,
                cut: f.cut,
                configuration: chosen.key,
                unavailable: p.symbols.filter((_s, i) => members[i] === null).map((s) => `${s}:${foldRoles[s]}`),
                verdict: 'unavailable (a role holder did not exist at this cutoff): not supported'
              },
              `${stage} ${p.key} ${f.cut} unavailable`
            );
          continue;
        }
        await runOne(foldRequested(sliceSessionsOf(f.cut)), job, stage, (r) =>
          runFoldJob({
            stage,
            key: p.key,
            topology: p.topology,
            cut: f.cut as CutoffKey,
            members: members as never,
            label: chosen.key
              .split('+')
              .map((x) => `${x.split(':')[0]}:${foldRoles[x.split(':')[0]!]}`)
              .join('+'),
            job,
            resume: r
          })
        );
      }
    }
  } else if (stage === 'S5-TIE') {
    const sel = sealedSelection();

    for (const key of sel.shortlist) {
      const p = poolOf(key);

      if (!want(p.key, p.size)) continue;

      const chosen = sel.pools.find((x) => x.pool === key)!.selected!;
      const keys = [...new Set([chosen.key, p.symbols.map((s) => `${s}:P`).join('+')])];

      for (const perm of tieOrders(p.symbols)) {
        const t = permutedTopology(p, perm.order);
        const confs = keys.map((k) =>
          configurationOf(t, Object.fromEntries(k.split('+').map((x) => x.split(':') as [string, Role])), p.key)
        );
        const plans = confs.map((c) =>
          planConfiguration(t, membersOf(p.symbols, c.roles), c.key, c.roles, 'a03', {
            pool: p.key,
            size: p.size,
            category: p.category,
            tie: perm.name,
            tieOrder: perm.order,
            primaryOnly: c.primaryOnly,
            alternates: c.alternates
          })
        );
        const job = jobNameOf('S5TIE', p.key, 'D24', `-${perm.name}`);

        await runOne(screenRequested(plans), job, stage, (r) =>
          runScreenJob({
            stage,
            key: `${p.key} ${perm.name}`,
            topology: t,
            plans,
            job,
            resume: r,
            definition: { tie: perm.name }
          })
        );
      }
    }
  } else if (stage === 'S5-SENS') {
    const sel = sealedSelection();
    const subjects = [
      ...sel.shortlist.map((k) => ({
        pool: k,
        row: sel.pools.find((x) => x.pool === k)!.selected!,
        why: 'shortlisted'
      })),
      ...sel.copxReferences
        .filter((c) => c.row && !c.shortlisted)
        .map((c) => ({
          pool: c.row!.pool,
          row: c.row!,
          why: `strongest COPX-containing configuration of size ${c.size}${c.qualified ? '' : ' (unqualified)'}`
        }))
    ];
    const seen = new Set<string>();

    for (const s of subjects) {
      if (seen.has(s.row.id)) continue;
      seen.add(s.row.id);

      const p = poolOf(s.pool);

      if (!want(p.key, p.size)) continue;

      const conf = configurationOf(
        p.topology,
        Object.fromEntries(s.row.key.split('+').map((x) => x.split(':') as [string, Role])),
        p.key
      );
      const copx = p.symbols.includes('COPX');
      const job = jobNameOf('S5SENS', conf.key.replace(/:/g, '-'), 'D24');

      await runOne(sensitivityItems(conf, copx).length, job, stage, (r) =>
        runSensitivityJob({ key: p.key, topology: p.topology, conf, job, resume: r, copx })
      );
    }
  } else throw new Error(`unknown stage ${stage}`);
};

// ----- sealed analyses -----

const screenRecords = (stage: string) =>
  sealedIn(stage).map((f) =>
    readSealedA03<{
      key: string;
      configurations: (ConfigEvidence & {
        key: string;
        id: string;
        roles: Record<string, string>;
        pool?: string;
        size?: number;
        category?: string;
        primaryOnly?: boolean;
        alternates?: number;
        a01Check?: { pass: boolean };
      })[];
      compute: unknown;
      requested: number;
    }>(path.join(a03Results, stage, f))
  );

const pilotCheck = () => {
  freezeGuard();
  requireStage('P0-EQ', 7);
  requireStage('P0-PL', 4);
  requireStage('P0-DET', PILOT_DET.length);

  const eq = screenRecords('P0-EQ').flatMap((r) =>
    r.configurations.map((c) => ({
      key: c.key,
      pass: Boolean(c.a01Check?.pass),
      checks: (c.a01Check as never as { checks: unknown })?.checks
    }))
  );
  const pl = new Map(screenRecords('P0-PL').map((r) => [r.key, r]));
  const det = screenRecords('P0-DET').map((r) => {
    const a = pl.get(r.key)!.configurations[0]!;
    const b = r.configurations[0]!;
    const strip = (x: unknown) => JSON.stringify(x);

    return { key: r.key, job: (r as unknown as { job: string }).job, identical: strip(a) === strip(b) };
  });
  const out = path.join(a03Results, 'P0', 'pilot-check.json');
  const pass = eq.length === 21 && eq.every((x) => x.pass) && det.every((x) => x.identical);
  const ledger = ledgerLines().filter((l) => l.stage.startsWith('P0'));

  sealA03(
    out,
    {
      kind: 'MSD1-A03 pilot check',
      t: new Date().toISOString(),
      equivalence: eq,
      determinism: det,
      pass,
      ledger,
      note: 'the pilot measures resources and verifies identities and determinism; it never informs a selection rule or a seed'
    },
    'P0 pilot check'
  );
  console.log(
    `PILOT ${pass ? 'PASS' : 'FAIL'}: equivalence ${eq.filter((x) => x.pass).length}/21, determinism ${det.filter((x) => x.identical).length}/${det.length}`
  );
  if (!pass) process.exit(1);
};

const rowsOf = (stage: string): Row[] =>
  screenRecords(stage).flatMap((r) =>
    r.configurations.map((c) => ({
      pool: c.pool!,
      category: c.category as Row['category'],
      size: c.size!,
      key: c.key,
      id: c.id,
      primaryOnly: Boolean(c.primaryOnly),
      alternates: c.alternates ?? 0,
      qualified: c.qualified,
      failed: c.failed,
      selectRobust: c.select.robust,
      selectP90Dd: c.select.p90Dd,
      confirmRobust: c.confirm.robust,
      centreNet: c.centre.net
    }))
  );

const select = () => {
  freezeGuard();
  requireStage('S3', 112);
  requireStage('S4', 112);

  const rows = [...rowsOf('S3'), ...rowsOf('S4')];

  if (rows.length !== 9072 || new Set(rows.map((r) => r.id)).size !== 9072)
    throw new Error(`${rows.length} configuration rows, not 9,072 distinct`);

  const s = selectPools(rows);
  const membersOfKey = (k: string) => k.split('+').map((x) => x.split(':')[0]!);
  const copx = copxBySize(rows, membersOfKey).map((c) => ({
    ...c,
    shortlisted: Boolean(
      c.row &&
      s.shortlist.includes(c.row.pool) &&
      s.pools.find((p) => p.pool === c.row!.pool)?.selected?.id === c.row.id
    )
  }));
  const out = selectionFile;

  sealA03(
    out,
    {
      kind: 'MSD1-A03 selection (provisional shortlist)',
      t: new Date().toISOString(),
      rule: 'per pool: the qualified configuration with the highest selection robust net; ties lower selection p90 marked DD, then dp1 identity; per category the first ≤ 3 advance',
      configurations: rows.length,
      qualified: rows.filter((r) => r.qualified).length,
      shortlist: s.shortlist,
      categories: s.categories,
      pools: s.pools,
      copxReferences: copx
    },
    'A03 selection'
  );
  console.log(
    `SELECTION sealed: ${rows.filter((r) => r.qualified).length}/${rows.length} qualified; shortlist ${s.shortlist.join(', ')}`
  );
};

const chainCmd = () => {
  freezeGuard();
  requireStage('S5-CH', 336);

  const recs = sealedIn('S5-CH').map((f) =>
    readSealedA03<{ key: string; cut: string; row: never }>(path.join(a03Results, 'S5-CH', f))
  );
  const out: unknown[] = [];

  for (const p of pools()) {
    const rows = folds.map((f) => recs.find((r) => r.key === p.key && r.cut === f.cut) ?? null);

    out.push({
      pool: p.key,
      category: p.category,
      size: p.size,
      kind: 'topology-level fold-primary chain',
      ...chainOf(rows as never)
    });
  }

  const rm = sealedIn('S5-RM').map((f) =>
    readSealedA03<{ key: string; cut: string; row?: never; configuration?: string; unavailable?: string[] }>(
      path.join(a03Results, 'S5-RM', f)
    )
  );
  const rmKeys = [...new Set(rm.map((r) => r.key))];
  const roleMatched = rmKeys.map((k) => {
    const rows = folds.map((f) => rm.find((r) => r.key === k && r.cut === f.cut) ?? null);

    return {
      pool: k,
      kind: 'role-matched fold chain (descriptive; not independent validation of the frozen alternate combination)',
      unavailable: rows.flatMap((r) => r?.unavailable ?? []),
      ...chainOf(rows.map((r) => (r && r.row ? r : null)) as never)
    };
  });

  sealA03(
    path.join(a03Results, 'chronology', 'chronology.json'),
    {
      kind: 'MSD1-A03 chronology (governance label, never fitness or a qualification veto)',
      t: new Date().toISOString(),
      rule: 'supported iff chained net > 0 and chained marked DD ≤ $40,000',
      pools: out,
      roleMatched
    },
    'A03 chronology'
  );
  console.log(`CHRONOLOGY sealed: ${out.filter((x) => (x as { supported: boolean }).supported).length}/112 supported`);
};

const status = () => {
  const m = jobMap();
  const stages = ['P0-EQ', 'P0-PL', 'P0-DET', 'S3', 'S3-REF', 'S4', 'S5-CH', 'S5-RM', 'S5-TIE', 'S5-SENS'];

  for (const s of stages)
    console.log(
      `${s.padEnd(8)} sealed ${sealedIn(s).length}/${m.jobs.filter((j) => j.stage === s).length || '(conditional)'}`
    );
  console.log(`ledger used ${ledgerUsed()} of ${CEILING_EVALUATIONS}; ${availGiB().toFixed(2)} GiB available`);
};

if (cmd === 'plan') {
  const m = jobMap();

  console.log(JSON.stringify({ budget: budgetOf(m), jobs: m.jobs.length, units: unitsDigest() }, null, 1));
} else if (cmd === 'freeze') freeze();
else if (cmd === 'run') await run(argv[1] ?? '');
else if (cmd === 'pilot-check') pilotCheck();
else if (cmd === 'select') select();
else if (cmd === 'chain') chainCmd();
else if (cmd === 'status') status();
else if (cmd === 'verify') {
  const v = verifySealsA03();

  console.log(`A03 seals: ${v.ok} ok${v.failed.length ? `, FAILED ${v.failed.join(', ')}` : ''}`);
  if (v.failed.length) process.exit(1);
} else {
  console.error(
    'usage: main.ts plan | freeze | run <stage> [--only <key>] [--size k] [--resume] | pilot-check | select | chain | status | verify'
  );
  process.exit(2);
}

// keep the admission entry points referenced (the runner admits every pool when it enumerates it)
void admitPool;
void topologyId;
void candidateId;
void readSealed;
