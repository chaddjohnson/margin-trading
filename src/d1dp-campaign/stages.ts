// The campaign's stages (PROTOCOL.md §7–§10): one official job per (cutoff, track, kind, part) through the official gate
// (openOfficialGpuSession → GpuPool → EvalLab; src/gpu-backend/official.ts), P5-NS's job wrapper (src/vg-l0-n-successor/
// stages.ts withOfficialJob) with the campaign's door guard, reachable domain (d1dpCampaignDomain) and precommitted RC 3
// parity subjects. Every evaluation is official-optimization on the accepted GPU evaluator; there is no CPU path.
import fs from 'node:fs';
import path from 'node:path';
import { openOfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab, StopRequested } from '../gpu-backend/lab.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { d1dpCampaignDomain } from '../gpu-backend/domain.ts';
import type { StudyDoor } from '../gpu-backend/doors.ts';
import type { Task } from '../gpu-backend/client.ts';
import { type JobContext, JobError, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import { doorSpecs } from '../vg-d1-growth-joint/context.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import { Rng } from '../optimizer/rng.ts';
import { benchmarks } from '../d1-downside-protection/subjects.ts';
import { type CutoffKey, PROTOCOL_ID, STUDY, log, resultsDir, seedOf } from './context.ts';
import { type Cfg, cfgId, decode, genomeOfPhenotype, levelsOf, pinStratum, quadOf, setFixedGrowth } from './space.ts';
import { structureOf } from './tracks.ts';
import { type DoorUse, freezeFile, openCampaignDoor } from './doors.ts';
import { codeDigest, readJson, rel } from './records.ts';
import { type Kind, laneCaps, pilotLaneCaps, pilotSchedules } from './budget.ts';
import { type LaneOverride, runLanes } from './lanes.ts';
import type { LaneResult, LaneSpec, Seed } from './search.ts';
import { informedSeeds } from './informed.ts';

export const STUDY_ID = `research/${STUDY}`;
export const execution = { batchSize: 8192, lingerMs: 30, hostWorkers: 8 } as const;

// the campaign's fixed Growth·VGT and its two immutable controls (pinned: src/d1-downside-protection/subjects.ts reads
// Assignment 3's sealed frozen selection by sha256)
const bm = benchmarks();

setFixedGrowth(bm['N/original'].subject.quad.g.VGT);
export const nOriginal = bm['N/original'].subject;
export const newL0 = bm['New L0'].subject;
export const nOriginalCfg = (): Cfg => decode(genomeOfPhenotype(nOriginal.quad, nOriginal.controls as never));

if (cfgId(nOriginalCfg()) !== 'rc1-f1a8b57cb02455c3')
  throw new Error('N/original does not reproduce its registered identity through the campaign genome');

// the precommitted parity subjects of every official session (never chosen by outcome): N/original, and one seeded
// screen genome of each of these strata, all with the risk envelope and the per-book risk outputs requested
export const paritySubjectStrata = [
  'T0/b-stops',
  'T1/both/clamp',
  'T1/GDX/market',
  'T1V/both/ret',
  'T1V/both/GDXatr-VGTret',
  'T3/both',
  'T4/adaptive/both',
  'T5/sma/both',
  'T6/cooldown/VGT',
  'T7/A1+A3+B'
];
export const campaignParitySubjects = (): Task[] => {
  const tasks: Task[] = [];
  const add = (k: string, c: Cfg) =>
    tasks.push({
      k,
      quad: quadOf(c),
      controls: c.controls,
      options: vOptions,
      detail: false,
      risk: true,
      d1Risk: true
    });

  add('C:N/original', nOriginalCfg());
  paritySubjectStrata.forEach((id, i) => {
    const rng = new Rng(seedOf('gate-parity', id));
    const g = levelsOf().map((l) => rng.int(l));

    add(`C:${id}`, decode(pinStratum(g, structureOf(id), i, paritySubjectStrata.length)));
  });
  return tasks;
};

// ----- the frozen protocol (a sealed record; every official job binds its identity to it) -----

export interface Freeze {
  protocol: { path: string; sha256: string };
  codeDigest: string;
  head: string;
}
export const frozen = (): Freeze => {
  if (!fs.existsSync(freezeFile))
    throw new Error(`${rel(freezeFile)} does not exist: no official job before the protocol freeze`);
  return readJson<Freeze>(freezeFile);
};

export const definitionOf = (stage: string, extra: Record<string, unknown>) => {
  const f = frozen();

  return {
    study: STUDY_ID,
    protocol: PROTOCOL_ID,
    protocolSha256: f.protocol.sha256,
    frozenCodeDigest: f.codeDigest,
    codeDigest: codeDigest(),
    stage,
    ...extra
  };
};

// ----- one official job: the gate, the attested pool, the Lab -----

interface JobRun<T> {
  job: string;
  resume: boolean;
  identity: Record<string, unknown>;
  door: StudyDoor;
  use: DoorUse;
  doorPurpose: string;
  maxFresh: number;
  stopAfterFresh?: number; // the pilot's graceful-stop test only
  body: (lab: EvalLab, ctx: { job: JobContext; door: Door; attestation: string; backend: string }) => Promise<T>;
}

export const withOfficialJob = async <T>(o: JobRun<T>): Promise<T> => {
  let job: JobContext;

  try {
    job = openJob({
      study: STUDY_ID,
      job: o.job,
      resume: o.resume,
      identity: o.identity,
      purpose: 'official-optimization'
    });
  } catch (e) {
    if (e instanceof JobError) console.error(`JOB-REFUSED ${e.code} ${e.message}`);
    throw e;
  }

  let lab: EvalLab | null = null;
  const onTerm = () => {
    log(`SIGTERM: graceful stop requested for ${o.job}`);
    lab?.pool.requestStop('SIGTERM (graceful stop)');
  };

  process.on('SIGTERM', onTerm);
  try {
    const door = await openCampaignDoor(o.door, o.use, o.doorPurpose);
    const domain = d1dpCampaignDomain(nOriginal.quad.d1.VGT);
    const session = await openOfficialGpuSession({
      study: STUDY_ID,
      job,
      purpose: 'official-optimization',
      door,
      domain,
      plannedBatch: execution.batchSize,
      hostWorkers: execution.hostWorkers,
      paritySubjects: campaignParitySubjects()
    });
    const pool = new GpuPool({
      door,
      session,
      ...poolFilesOf(job),
      batchSize: execution.batchSize,
      lingerMs: execution.lingerMs,
      domainFeatures: domain.features,
      log: (s) => job.log(s)
    });
    const backend = `gpu:${session.info.uuid}:${session.attestation.binary.sha256.slice(0, 16)}:${compatManifest().digest.slice(0, 16)}`;
    const pins = (doorSpecs as Record<string, { pins: Record<string, { sha256: string }> }>)[o.door];

    if (o.door === 'FULL')
      throw new Error(
        'the campaign opens FULL only in its separately authorized validation stage (not implemented in Assignment 2)'
      );

    const doorPin = `GDX:${pins!.pins.GDX!.sha256},VGT:${pins!.pins.VGT!.sha256}`;

    lab = new EvalLab({
      ...labOptionsOf(job),
      door: o.door,
      doorPin,
      purpose: 'official-optimization',
      pool,
      backend,
      codeDigest: codeDigest(),
      maxFresh: o.maxFresh,
      ...(o.stopAfterFresh !== undefined ? { stopAfterFresh: o.stopAfterFresh } : {}),
      log: (s) => job.log(s)
    });
    await lab.open();

    const attestation = rel(session.attestationFile);
    const out = await o.body(lab, { job, door, attestation, backend });

    await lab.close('job-end');
    lab = null;
    job.complete({ stage: o.identity.stage as string });
    job.release('complete');
    return out;
  } catch (error) {
    const why = (error as Error).message.split('\n')[0]!.slice(0, 200);

    await lab?.close(error instanceof StopRequested ? `stopped: ${why}` : `failed: ${why}`).catch(() => undefined);
    job.release(`${error instanceof StopRequested ? 'stopped' : 'failed'}: ${why}`);
    throw error;
  } finally {
    process.off('SIGTERM', onTerm);
  }
};

// ----- lane specifications -----

export const laneKindOf = (k: Kind): LaneSpec['kind'] =>
  k === 'broad' ? 'indep' : k === 'refine' ? 'refine' : 'informed';

export const laneSpecsOf = (o: {
  cutoff: CutoffKey;
  kind: Kind;
  strata: readonly string[];
  replicates: readonly number[];
  prefix?: string;
  seedsOf?: (stratum: string, replicate: number) => Seed[];
}): LaneSpec[] =>
  o.strata.flatMap((st) =>
    o.replicates.map((r) => {
      const key = `${o.prefix ?? ''}${o.cutoff}/${o.kind}/${st}/R${r}`;

      return {
        key,
        seedKey: key,
        position: key,
        stage: o.kind,
        replicate: r,
        cutoff: o.cutoff,
        kind: laneKindOf(o.kind),
        res: 'fine' as const,
        structure: st,
        ...(o.seedsOf ? { seeds: o.seedsOf(st, r) } : {})
      };
    })
  );

// ----- the bounded engineering PILOT (PROTOCOL.md §12; engineering only, never selection evidence) -----

export interface PilotShape {
  id: string;
  door: 'D19' | 'D24';
  kind: Kind;
  strata: string[];
  replicates: number[];
}

export const pilotJobName = (shape: string) => `pilot-${shape}`;

// a pilot shape's schedule: 'pilot' (engineering, tiny neighbourhoods) or 'study' (the campaign's real lane schedule, for
// throughput); refine and informed shapes are seeded with the informed library's projections (engineering subjects)
export const runPilot = async (
  shape: PilotShape & { schedule?: 'pilot' | 'study' },
  o: { resume: boolean; stopAfterFresh?: number; jobSuffix?: string }
) => {
  const study = shape.schedule === 'study';
  const growth = nOriginal.quad.g.VGT;
  const specs = laneSpecsOf({
    cutoff: shape.door === 'D19' ? 'C19' : 'C24',
    kind: shape.kind,
    strata: shape.strata,
    replicates: shape.replicates,
    prefix: `pilot/${shape.id}/`,
    ...(shape.kind !== 'broad' ? { seedsOf: (st: string, r: number) => informedSeeds(st, r, growth).slice(0, shape.kind === 'refine' ? 6 : 18) } : {})
  });
  const cap = study ? laneCaps[shape.kind] : pilotLaneCaps[shape.kind];
  const override: LaneOverride | undefined = study
    ? undefined
    : { schedule: pilotSchedules[shape.kind], laneCap: pilotLaneCaps[shape.kind], nl0Cap: pilotSchedules[shape.kind].islandsMax };
  const maxFresh = specs.length * cap;
  const job = `${pilotJobName(shape.id)}${o.jobSuffix ?? ''}`;
  const t0 = Date.now();

  return withOfficialJob({
    job,
    resume: o.resume,
    identity: definitionOf('pilot', { shape, schedule: study ? 'study' : 'pilot', laneCap: cap, maxFresh }),
    door: shape.door,
    use: 'pilot',
    doorPurpose: `engineering pilot ${shape.id} (throughput, resources, recovery; never selection evidence)`,
    maxFresh,
    ...(o.stopAfterFresh !== undefined ? { stopAfterFresh: o.stopAfterFresh } : {}),
    body: async (lab, ctx) => {
      const r = await runLanes(lab, specs, shape.kind, `pilot ${shape.id}`, override);

      // the full lane results (engineering identity checks of the recovery arms; never reported as findings)
      fs.writeFileSync(path.join(ctx.job.dirs.results, 'lanes-full.json'), `${JSON.stringify(r.results)}\n`);
      const out = {
        kind: 'd1dp-campaign engineering pilot job (engineering only; never selection evidence)',
        shape,
        job,
        attestation: ctx.attestation,
        backend: ctx.backend,
        lanes: r.results.map((l) => engineeringView(l)),
        rounds: r.rounds.length,
        cap: r.cap,
        compute: lab.compute,
        peaks: lab.peaks,
        wallSeconds: (Date.now() - t0) / 1000
      };

      fs.writeFileSync(path.join(ctx.job.dirs.results, 'pilot.json'), `${JSON.stringify(out, null, 1)}\n`);
      return out;
    }
  });
};

// the pilot's report view: engineering counts only (never a net, a risk value or an identity's outcome)
export const engineeringView = (l: LaneResult) => ({
  key: l.key,
  structure: l.structure,
  requested: l.requested,
  islands: l.islands.length,
  islandStops: l.islands.map((i) => i.stop),
  counts: Object.fromEntries(Object.entries(l.counts).filter(([k]) => !k.startsWith('centres '))),
  mechanismPatterns: Object.keys(l.counts).filter((k) => k.startsWith('centres ')).length,
  classes: Object.keys(l.byClass).length,
  shortlist: l.shortlist.length,
  refinements: l.refinements.length,
  ledgers: l.ledgers
});

// ----- the campaign search stages (Assignment 3; guarded) -----

export const authorizationFile = path.join(resultsDir, 'authorization', 'campaign-launch.json');

export const assertCampaignAuthorized = () => {
  if (!fs.existsSync(authorizationFile))
    throw new Error(
      `${rel(authorizationFile)} does not exist: the campaign's folds need the user's separate authorization (Assignment 3); Assignment 2 runs only the bounded pilot`
    );
};

export const searchJobName = (cutoff: CutoffKey, track: string, kind: Kind, part: string) =>
  `${cutoff}-${track}-${kind}-${part}`;

export const runSearch = async (o: {
  cutoff: CutoffKey;
  track: string;
  kind: Kind;
  strata: string[];
  replicates: number[];
  part: string;
  resume: boolean;
  seedsOf?: (st: string, r: number) => Seed[];
}) => {
  assertCampaignAuthorized();

  const specs = laneSpecsOf(o);
  const maxFresh = specs.length * laneCaps[o.kind];
  const job = searchJobName(o.cutoff, o.track, o.kind, o.part);
  const door = ({ C19: 'D19', C21: 'D21', C23: 'D23', C24: 'D24' } as const)[o.cutoff];

  return withOfficialJob({
    job,
    resume: o.resume,
    identity: definitionOf('search', {
      cutoff: o.cutoff,
      track: o.track,
      kind: o.kind,
      strata: o.strata,
      replicates: o.replicates,
      part: o.part,
      laneCap: laneCaps[o.kind],
      maxFresh
    }),
    door,
    use: 'training',
    doorPurpose: `${o.cutoff} ${o.track} ${o.kind} ${o.part}`,
    maxFresh,
    body: async (lab, ctx) => {
      const r = await runLanes(lab, specs, o.kind, `${o.cutoff} ${o.track} ${o.kind} ${o.part}`);
      const out = {
        kind: 'd1dp-campaign search job',
        job,
        attestation: ctx.attestation,
        backend: ctx.backend,
        lanes: r.results,
        rounds: r.rounds,
        cap: r.cap,
        compute: lab.compute,
        peaks: lab.peaks
      };

      fs.writeFileSync(path.join(ctx.job.dirs.results, 'lanes.json'), `${JSON.stringify(out)}\n`);
      return { job, requested: r.results.reduce((a, l) => a + l.requested, 0) };
    }
  });
};
