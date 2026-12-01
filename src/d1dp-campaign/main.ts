// The D1 downside-protection campaign's runner (research/d1-downside-protection-campaign/PROTOCOL_R2.md §13): started ONLY
// through src/gpu-backend/officialRunner.ts (purpose official-optimization, the study preflight, `node --no-maglev`).
// Every evaluating command opens the official gate itself (src/gpu-backend/official.ts openOfficialGpuSession, via
// stages.ts); there is no CPU path.
//
// no evaluation, no data:
//   plan | seeds | design | verify          the plan (revision 2, exact integers), the informed library, the design records,
//                                           the seals
//   next --cutoff C | --all [--json]        the stage planner's runnable steps (plan.ts)
// governance (once each):
//   freeze                                  revision 1 (sealed 2026-12-01; refuses: it exists)
//   freeze-revision --supersedes <sha> --old-protocol <sha> --old-code <digest> --authority <path> --authority-sha <sha>
//                   --entry AM1             the superseding revision-2 freeze (freeze.ts) with its design records
//   authorize-campaign --authority <path> --authority-sha <sha> --ceiling <requested>
//                                           seal the user's Assignment 3 launch authorization (schema 1, bound to revision 2)
// engineering (D19 / D24 only; never selection evidence):
//   pilot --shape <id> [--suffix <s>] [--resume] [--stop-after <n>] | pilot-qualify --source <job> | pilot-slice [--resume]
// the campaign (Assignment 3; every one refused without the revision-2 freeze and the committed authorization):
//   search --cutoff C --track T --kind broad|refine|informed --part base|r<k>|m<k> [--resume]
//   round --cutoff C --stage broad|informed --phase main|t7v --k k
//   refine-plan --cutoff C --track T
//   qualify --cutoff C --track T [--part main|match] [--resume]
//   t7v-trigger --cutoff C
//   select --cutoff C
//   slice --cutoff C19|C21|C23 [--resume]
//   sequential
//   catalog
// Assignment 4 only (refused here): validate
import type { OfficialGpuSession } from '../gpu-backend/official.ts'; // the official gate — used by stages.ts
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { StopRequested } from '../gpu-backend/lab.ts';
import { cutoffKeys, log, researchDir, resultsDir, type CutoffKey } from './context.ts';
import { planSummary } from './budget.ts';
import {
  codeDigest,
  codeFiles,
  headCommit,
  isCommitted,
  isSealed,
  rel,
  seal,
  sha256File,
  verifySeals
} from './records.ts';
import {
  type Authorization,
  AUTH_STAGES,
  activeFreeze,
  authorizationErrors,
  authorizationFile,
  designDirR2,
  freezeFileR1,
  freezeFileR2,
  revisionPreconditions,
  revisionRecord
} from './freeze.ts';
import { nOriginal, runPilot, runSearch } from './stages.ts';
import { pilotShapes } from './pilot.ts';
import { seedLibrary, informedSeeds } from './informed.ts';
import { trackIds, type TrackId } from './tracks.ts';
import {
  type QPart,
  partOf,
  refinePlan,
  runPilotQualify,
  runQualify,
  runRound,
  runSelect,
  runTrigger
} from './fold.ts';
import { designRecords } from './design.ts';
import { runSlice } from './slice.ts';
import { runSequential } from './sequential.ts';
import { runCatalog } from './catalog.ts';
import { runValidation } from './validation.ts';
import { nextSteps, sequentialStep, type Probe } from './plan.ts';
import { readDecision, roundFile } from './rounds.ts';
import { triggerFile } from './t7v.ts';
import { readJson } from './records.ts';
import { runPilotSlice } from './pilotSlice.ts';

export type { OfficialGpuSession };

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : undefined);
const need = (k: string) => {
  const v = opt(k);

  if (v === undefined) throw new Error(`--${k} is required`);
  return v;
};
const resume = args.includes('--resume');
const cutoff = () => {
  const c = need('cutoff') as CutoffKey;

  if (!cutoffKeys.includes(c)) throw new Error('--cutoff C19|C21|C23|C24');
  return c;
};
const track = () => {
  const t = need('track') as TrackId;

  if (!trackIds.includes(t)) throw new Error(`--track ${trackIds.join('|')}`);
  return t;
};
const repo = path.resolve(researchDir, '../..');

export const fsProbe: Probe = {
  sealed: (f) => isSealed(path.join(repo, f)),
  committed: (f) => isCommitted(path.join(repo, f)),
  decision: (c, s, ph, k) => readDecision(roundFile(c, s, ph, k)),
  triggerRun: (c) => (fs.existsSync(triggerFile(c)) ? readJson<{ run: boolean }>(triggerFile(c)).run : null)
};

const main = async () => {
  if (cmd === 'plan') {
    console.log(JSON.stringify(planSummary(), null, 1));
    return;
  }
  if (cmd === 'seeds') {
    const lib = seedLibrary();

    console.log(
      JSON.stringify(
        {
          pairs: lib.pairs.map((p) => ({ label: p.label, provenance: p.provenance, source: p.source })),
          dropped: lib.dropped
        },
        null,
        1
      )
    );
    console.log(`T7V/V+A3+B R201 seeds: ${informedSeeds('T7V/V+A3+B', 201, nOriginal.quad.g.VGT).length}`);
    return;
  }
  if (cmd === 'design') {
    console.log(JSON.stringify(designRecords(), null, 1));
    return;
  }
  if (cmd === 'verify') {
    console.log(JSON.stringify(verifySeals()));
    return;
  }
  if (cmd === 'next') {
    const cs = args.includes('--all') ? [...cutoffKeys] : [cutoff()];
    const out = cs.map((c) => ({ cutoff: c, ...nextSteps(fsProbe, c) }));
    const seq = sequentialStep(fsProbe);

    console.log(JSON.stringify({ plan: out, sequential: seq }, null, args.includes('--json') ? 0 : 1));
    return;
  }

  // every other command requires the adopted protocol (the preflight's checks)
  requireStandardAdoption(researchDir, { repoRoot: repo });

  if (cmd === 'freeze')
    throw new Error(
      `${rel(freezeFileR1)} exists: revision 1 is frozen once; a revision is superseded only by freeze-revision`
    );

  if (cmd === 'freeze-revision') {
    const a = {
      supersedes: need('supersedes'),
      oldProtocol: need('old-protocol'),
      oldCode: need('old-code'),
      authority: need('authority'),
      authoritySha: need('authority-sha'),
      amendmentEntry: need('entry')
    };
    const errors = revisionPreconditions(a);
    const dirty = (await import('./records.ts')).dirtyCode([]);

    if (dirty.length) errors.push(`commit the code closure first: ${dirty.slice(0, 5).join('; ')}`);
    if (errors.length) throw new Error(`freeze-revision refused:\n- ${errors.join('\n- ')}`);

    const design = Object.fromEntries(
      Object.entries(designRecords()).map(([k, v]) => {
        const f = path.join(designDirR2, `${k}.json`);

        return [k, { path: rel(f), sha256: seal(f, v, 'protocol freeze revision 2: design') }];
      })
    );
    const record = revisionRecord(a, {
      design,
      head: headCommit(),
      codeFiles: codeFiles().length,
      acceptanceSha: sha256File(path.join(repo, 'config/gpu-backend/acceptance.json'))
    });

    seal(freezeFileR2, record, 'protocol freeze revision 2 (supersedes revision 1)');
    log(
      `frozen ${rel(freezeFileR2)}: protocol ${record.protocol.sha256.slice(0, 12)}, code ${record.codeDigest.slice(0, 12)}`
    );
    return;
  }

  // the active freeze must verify (revision 2 once sealed; its code digest equals the tree's)
  const freeze = activeFreeze({});

  if (cmd === 'authorize-campaign') {
    if (fs.existsSync(authorizationFile)) throw new Error(`${rel(authorizationFile)} exists`);
    if (freeze.revision !== 2)
      throw new Error('the authorization binds to the revision-2 freeze: freeze-revision first');
    if (!isCommitted(freezeFileR2)) throw new Error('commit the revision-2 freeze first');

    const record: Authorization = {
      kind: 'd1dp-campaign launch authorization',
      schema: 1,
      assignment: 3,
      authority: {
        path: need('authority'),
        sha256: need('authority-sha'),
        by: 'the user (Assignment 3 brief §0, §6: "This user instruction explicitly authorizes Assignment 3 under these conditions")'
      },
      freeze: { file: rel(freeze.file), sha256: freeze.sha256, revision: 2 },
      protocol: freeze.protocol,
      codeDigest: freeze.codeDigest,
      scope: {
        stages: [...AUTH_STAGES],
        cutoffs: ['C19', 'C21', 'C23', 'C24'],
        trainingDoors: ['D19', 'D21', 'D23', 'D24'],
        sliceDoors: ['D21', 'D23', 'D24'],
        full: false,
        postValidation: false,
        assignment4: false
      },
      budget: { ceilingRequested: Number(need('ceiling')) },
      t: new Date().toISOString()
    };
    const errors = authorizationErrors(record, freeze);

    if (errors.length) throw new Error(`authorize-campaign refused: ${errors.join('; ')}`);
    seal(authorizationFile, record, 'campaign launch authorization (Assignment 3)');
    log(`sealed ${rel(authorizationFile)} (bound to ${rel(freeze.file)} ${freeze.sha256.slice(0, 12)})`);
    return;
  }

  if (cmd === 'pilot') {
    const id = opt('shape');
    const shape = id ? pilotShapes()[id] : undefined;

    if (!shape) throw new Error(`--shape ${Object.keys(pilotShapes()).join('|')}`);

    const stop = opt('stop-after');
    const r = await runPilot(shape, {
      resume,
      ...(stop ? { stopAfterFresh: Number(stop) } : {}),
      ...(opt('suffix') ? { jobSuffix: `-${opt('suffix')}` } : {})
    });

    log(
      `pilot ${shape.id}: ${r.lanes.length} lanes, ${r.compute.fresh} fresh, ${r.compute.archiveHits} hits, ${r.wallSeconds.toFixed(0)} s`
    );
    return;
  }
  if (cmd === 'pilot-qualify') {
    const r = await runPilotQualify(opt('source') ?? 'pilot-R-D19', { resume });

    log(`pilot-qualify: ${r.members} members, ${r.requested} requested, ${r.wallSeconds.toFixed(0)} s`);
    return;
  }
  if (cmd === 'pilot-slice') {
    const r = await runPilotSlice({ resume });

    log(`pilot-slice: ${JSON.stringify(r)}`);
    return;
  }
  if (cmd === 'search') {
    const c = cutoff();
    const t = track();
    const kind = need('kind') as 'broad' | 'refine' | 'informed';

    if (!['broad', 'refine', 'informed'].includes(kind)) throw new Error('--kind broad|refine|informed');

    const part = need('part');
    const p = partOf(c, t, kind, part);
    const r = await runSearch({
      cutoff: c,
      track: t,
      kind,
      part,
      resume,
      strata: p.strata,
      replicates: p.replicates,
      ...(p.seedsOf ? { seedsOf: p.seedsOf } : {}),
      provenance: p.provenance ?? {}
    });

    log(`search ${r.job}: ${r.requested} requested`);
    return;
  }
  if (cmd === 'round') {
    const d = runRound(
      cutoff(),
      need('stage') as 'broad' | 'informed',
      need('phase') as 'main' | 't7v',
      Number(need('k'))
    );

    log(
      `round ${d.cutoff} ${d.stage} ${d.phase} ${d.k}: ${d.jobs.map((j) => `${j.track} ${j.part} (${j.strata.length} strata × ${j.replicates.length})`).join(', ') || 'no job'}`
    );
    return;
  }
  if (cmd === 'refine-plan') {
    refinePlan(cutoff(), track());
    return;
  }
  if (cmd === 'qualify') {
    const r = await runQualify(cutoff(), track(), resume, (opt('part') ?? 'main') as QPart);

    log(`qualify: ${r.members} members, ${r.requested} requested`);
    return;
  }
  if (cmd === 't7v-trigger') {
    const d = runTrigger(cutoff());

    log(`T7V trigger: ${d.run ? 'RUNS' : 'does not run'} — ${d.reason}`);
    return;
  }
  if (cmd === 'select') {
    log(`select: ${JSON.stringify(runSelect(cutoff()))}`);
    return;
  }
  if (cmd === 'slice') {
    log(`slice: ${JSON.stringify(await runSlice(cutoff(), resume))}`);
    return;
  }
  if (cmd === 'sequential') {
    log(`sequential: ${JSON.stringify(runSequential())}`);
    return;
  }
  if (cmd === 'catalog') {
    log(`catalog: ${JSON.stringify(runCatalog())}`);
    return;
  }
  if (cmd === 'validate') {
    await runValidation(resume);
    return;
  }
  throw new Error(`unknown command ${cmd ?? ''}`);
};

await main().catch((e) => {
  console.error(e instanceof Error ? (e.stack ?? e.message) : e);
  // a requested stop (the Lab's stop-after, SIGTERM) exits 75: the job is released 'stopped' and resumes with --resume
  process.exitCode = e instanceof StopRequested ? 75 : 1;
});
void resultsDir;
void freezeFileR2;
void codeDigest;
