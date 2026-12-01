// The D1 downside-protection campaign's runner (research/d1-downside-protection-campaign/PROTOCOL.md §13): started ONLY
// through src/gpu-backend/officialRunner.ts (purpose official-optimization, the study preflight, `node --no-maglev`).
// Every evaluating command opens the official gate itself (src/gpu-backend/official.ts openOfficialGpuSession, via
// stages.ts); there is no CPU path.
//   plan                                    the base and escalation plan (no evaluation)
//   seeds                                   the informed seed library and its deduplication (no evaluation)
//   design                                  the exact design records sealed by freeze (inventory, strata, plan, seeds)
//   freeze                                  seal results/protocol-freeze.json (before any official evaluation)
//   pilot --shape <id> [--suffix <s>] [--resume] [--stop-after <n>]
//                                           the bounded ENGINEERING pilot (pilot.ts shapes; D19 / D24 only)
//   search --cutoff C --track T --kind broad|refine|informed --part <p> [--resume]
//                                           a campaign search job — REFUSED without results/authorization/
//                                           campaign-launch.json (Assignment 3's separate authorization)
//   refine-plan --cutoff C --track T        the refinement seeds (sealed; no evaluation)              [authorization]
//   qualify --cutoff C --track T [--resume] the qualification job of a track at a cutoff                [authorization]
//   select --cutoff C                       the precommitted selection over the sealed qualification   [authorization]
//   pilot-qualify --source <pilot job>      the engineering pilot's qualification arm (D19, engineering only)
//   verify                                  re-hash every sealed record of the study
import type { OfficialGpuSession } from '../gpu-backend/official.ts'; // the official gate — used by stages.ts
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { StopRequested } from '../gpu-backend/lab.ts';
import { PROTOCOL_ID, STUDY, cutoffKeys, log, researchDir, resultsDir, type CutoffKey } from './context.ts';
import { basePlan, escalationPlan, laneCaps, pilotLaneCaps, replicatesBase, t0Multiplier } from './budget.ts';
import {
  codeDigest,
  codeFiles,
  dirtyCode,
  headCommit,
  readJson,
  rel,
  seal,
  sha256File,
  verifySeals
} from './records.ts';
import { freezeFile } from './doors.ts';
import { nOriginal, runPilot, runSearch } from './stages.ts';
import { pilotShapes } from './pilot.ts';
import { seedLibrary, informedSeeds } from './informed.ts';
import { strataOfTrack, trackIds, type TrackId } from './tracks.ts';
import { refinePlan, refineSeedsOf, runPilotQualify, runQualify, runSelect } from './fold.ts';
import { designRecords } from './design.ts';

export type { OfficialGpuSession };

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : undefined);
const resume = args.includes('--resume');
const studyDocs = ['PROTOCOL.md', 'STANDARD_ADOPTION.json'].map((f) => path.join(researchDir, f));

const main = async () => {
  if (cmd === 'plan') {
    const base = basePlan();
    const esc = escalationPlan();

    console.log(
      JSON.stringify(
        {
          laneCaps,
          pilotLaneCaps,
          replicatesBase,
          t0Multiplier,
          base: {
            lanes: base.reduce((a, r) => a + r.lanes, 0),
            capRequested: base.reduce((a, r) => a + r.capRequested, 0),
            rows: base
          },
          escalation: {
            lanes: esc.reduce((a, r) => a + r.lanes, 0),
            capRequested: esc.reduce((a, r) => a + r.capRequested, 0)
          }
        },
        null,
        1
      )
    );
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
    console.log(`T1V/both/ret R1 seeds: ${informedSeeds('T1V/both/ret', 1, nOriginal.quad.g.VGT).length}`);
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

  // every other command requires the adopted protocol (the preflight's checks) and a committed code closure
  requireStandardAdoption(researchDir, { repoRoot: path.resolve(researchDir, '../..') });

  if (cmd === 'freeze') {
    if (fs.existsSync(freezeFile)) throw new Error(`${rel(freezeFile)} exists: the protocol is frozen once`);

    const dirty = dirtyCode(studyDocs.map(rel));

    if (dirty.length) throw new Error(`commit first: ${dirty.join('; ')}`);

    // the exact design, sealed with the freeze (results/design/: gene inventory, strata, lane plan, seed provenance)
    const design = Object.fromEntries(
      Object.entries(designRecords()).map(([k, v]) => {
        const f = path.join(resultsDir, 'design', `${k}.json`);

        return [k, { path: rel(f), sha256: seal(f, v, 'protocol freeze: design') }];
      })
    );

    seal(
      freezeFile,
      {
        kind: `${PROTOCOL_ID} protocol freeze`,
        study: STUDY,
        protocol: { path: rel(studyDocs[0]!), sha256: sha256File(studyDocs[0]!) },
        adoption: { path: rel(studyDocs[1]!), sha256: sha256File(studyDocs[1]!) },
        codeDigest: codeDigest(),
        codeFiles: codeFiles().length,
        design,
        head: headCommit(),
        frozenAt: new Date().toISOString()
      },
      'protocol freeze'
    );
    log(`frozen ${rel(freezeFile)}`);
    return;
  }

  const frozen = readJson<{ codeDigest: string }>(freezeFile);

  if (frozen.codeDigest !== codeDigest())
    throw new Error(
      `the code closure changed since the freeze (${frozen.codeDigest.slice(0, 12)} ≠ ${codeDigest().slice(0, 12)}): a code amendment is required`
    );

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
  if (cmd === 'search') {
    const cutoff = opt('cutoff') as CutoffKey;
    const track = opt('track') as TrackId;
    const kind = opt('kind') as 'broad' | 'refine' | 'informed';

    if (!cutoffKeys.includes(cutoff) || !trackIds.includes(track) || !['broad', 'refine', 'informed'].includes(kind))
      throw new Error('--cutoff C19|C21|C23|C24 --track T0|… --kind broad|refine|informed --part <p>');

    const reps = (opt('replicates') ?? '1').split(',').map(Number);

    if (kind === 'informed' && cutoff !== 'C24')
      throw new Error('informed lanes run at C24 only (never an earlier fold)');

    const seedsOf =
      kind === 'informed'
        ? (st: string, r: number) => informedSeeds(st, r, nOriginal.quad.g.VGT)
        : kind === 'refine'
          ? refineSeedsOf(cutoff, track)
          : undefined;
    const r = await runSearch({
      cutoff,
      track,
      kind,
      strata: strataOfTrack(track).map((s) => s.id),
      replicates: reps,
      part: opt('part') ?? 'base',
      resume,
      ...(seedsOf ? { seedsOf } : {})
    });

    log(`search ${r.job}: ${r.requested} requested`);
    return;
  }
  if (cmd === 'refine-plan') {
    refinePlan(opt('cutoff') as CutoffKey, opt('track') as TrackId);
    return;
  }
  if (cmd === 'qualify') {
    const r = await runQualify(opt('cutoff') as CutoffKey, opt('track') as TrackId, resume);

    log(`qualify: ${r.members} members, ${r.requested} requested`);
    return;
  }
  if (cmd === 'select') {
    log(`select: ${JSON.stringify(runSelect(opt('cutoff') as CutoffKey))}`);
    return;
  }
  if (cmd === 'pilot-qualify') {
    const r = await runPilotQualify(opt('source') ?? 'pilot-R-D19', { resume });

    log(`pilot-qualify: ${r.members} members, ${r.requested} requested, ${r.wallSeconds.toFixed(0)} s`);
    return;
  }
  throw new Error(
    `unknown command ${cmd ?? ''} (plan | seeds | design | freeze | pilot | pilot-qualify | search | refine-plan | qualify | select | verify)`
  );
};

await main().catch((e) => {
  console.error(e instanceof Error ? (e.stack ?? e.message) : e);
  // a requested stop (the Lab's stop-after, SIGTERM) exits 75: the job is released 'stopped' and resumes with --resume
  process.exitCode = e instanceof StopRequested ? 75 : 1;
});
void resultsDir;
