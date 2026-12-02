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
import { type DoorUse, openCampaignDoor } from './doors.ts';
import { codeDigest, dirtyCode, headCommit, readJson, rel, seal } from './records.ts';
import { type Kind, laneCaps, pilotLaneCaps, pilotSchedules } from './budget.ts';
import {
  type ActiveFreeze,
  type AuthStage,
  activeFreeze,
  assertCampaignAuthorized as authorize,
  authorizationFile
} from './freeze.ts';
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
// screen genome of each of these strata, all with the risk envelope and the per-book risk outputs requested. Revision 2
// (AMENDMENTS.md AM1) adds one subject of each of T0's four stop-presence strata and of each of T7V's four strata to
// revision 1's ten (whose genomes are unchanged: the seeds derive from the stratum id, positions from the list order).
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
export const paritySubjectStrataR2 = [
  'T0/r2-neither',
  'T0/r2-VGT-stop',
  'T0/r2-GDX-stop',
  'T0/r2-both-stops',
  'T7V/V',
  'T7V/V+B',
  'T7V/V+A3',
  'T7V/V+A3+B'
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
  paritySubjectStrataR2.forEach((id, i) => {
    const rng = new Rng(seedOf('gate-parity', id));
    const g = levelsOf().map((l) => rng.int(l));

    add(`C:${id}`, decode(pinStratum(g, structureOf(id), i, paritySubjectStrataR2.length)));
  });
  return tasks;
};

// ----- the frozen protocol (a sealed record; every official job binds its identity to it) -----
//
// The ACTIVE freeze (freeze.ts): revision 2 once it is sealed (every campaign stage requires it), revision 1 before
// (Assignment 2's pilot). A job's identity names the freeze revision, its sha256, its protocol and both code digests, so an
// archive never resumes under another freeze or code.

export interface Freeze {
  protocol: { path: string; sha256: string };
  codeDigest: string;
  revision: 1 | 2;
  sha256: string;
}
export const frozen = (): Freeze => {
  const f: ActiveFreeze = activeFreeze({ checkCode: false });

  return { protocol: f.protocol, codeDigest: f.codeDigest, revision: f.revision, sha256: f.sha256 };
};

export const definitionOf = (stage: string, extra: Record<string, unknown>) => {
  const f = frozen();

  return {
    study: STUDY_ID,
    protocol: PROTOCOL_ID,
    protocolSha256: f.protocol.sha256,
    frozenCodeDigest: f.codeDigest,
    ...(f.revision === 2 ? { freezeRevision: 2, freezeSha256: f.sha256 } : {}),
    codeDigest: codeDigest(),
    stage,
    ...extra
  };
};

// an official campaign stage (Assignment 3): the revision-2 freeze verifies (code digest included), the launch
// authorization covers the stage and its door, and the code closure and the protocol documents are committed (an
// official run starts from a commit)
export const studyDocsR2 = ['PROTOCOL_R2.md', 'STANDARD_ADOPTION.json', 'AMENDMENTS.md'].map((f) =>
  rel(path.join(resultsDir, '..', f))
);
export const assertCampaignAuthorized = (
  stage: AuthStage,
  door?: { name: string; use: 'training' | 'slice' | 'validation' | 'pilot' | 'engineering' | 'diagnostic' }
) => {
  const r = authorize(stage, door);
  const dirty = dirtyCode(studyDocsR2);

  if (dirty.length)
    throw new Error(
      `${stage}: uncommitted changes to the code closure or the protocol documents: ${dirty.slice(0, 5).join('; ')}`
    );
  return { ...r, head: headCommit() };
};
export { authorizationFile };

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
  fullAuthorized?: boolean; // validation.ts only, after its readiness check (Assignment 4); the door guard checks again
  body: (lab: EvalLab, ctx: { job: JobContext; door: Door; attestation: string; backend: string }) => Promise<T>;
}

// the Lab's door pin: a prefix door's registered pins; FULL (no prefix-door spec: Priority 3's verified byte prefix of the
// canonical files through 2026-10-30) the opened door's own verified data sha256 — P5-NS's expression
// (src/vg-l0-n-successor/stages.ts withOfficialJob), restored by AMENDMENTS.md AM3 (the revision-2 copy lacked the FULL
// branch, so the validation job failed at this line before any evaluation)
export const doorPinOf = (name: StudyDoor, door: Pick<Door, 'sym'>) => {
  const pins = (doorSpecs as Record<string, { pins: Record<string, { sha256: string }> }>)[name];

  return name === 'FULL'
    ? `GDX:${door.sym.GDX.dataSha256},VGT:${door.sym.VGT.dataSha256}`
    : `GDX:${pins!.pins.GDX!.sha256},VGT:${pins!.pins.VGT!.sha256}`;
};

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
    // FULL only in the separately authorized validation stage, checked BEFORE the door is opened (no byte is read)
    if (o.door === 'FULL' && !(o.fullAuthorized && o.use === 'validation'))
      throw new Error(
        'the campaign opens FULL only in its separately authorized validation stage (Assignment 4; validation.ts)'
      );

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
    const doorPin = doorPinOf(o.door, door);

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
    ...(shape.kind !== 'broad'
      ? { seedsOf: (st: string, r: number) => informedSeeds(st, r, growth).slice(0, shape.kind === 'refine' ? 6 : 18) }
      : {})
  });
  const cap = study ? laneCaps[shape.kind] : pilotLaneCaps[shape.kind];
  const override: LaneOverride | undefined = study
    ? undefined
    : {
        schedule: pilotSchedules[shape.kind],
        laneCap: pilotLaneCaps[shape.kind],
        nl0Cap: pilotSchedules[shape.kind].islandsMax
      };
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

export const searchJobName = (cutoff: CutoffKey, track: string, kind: Kind, part: string) =>
  `${cutoff}-${track}-${kind}-${part}`;
export const searchRecordFile = (job: string) => path.join(resultsDir, 'search', `${job}.json`);

// the study ledger: requested official evaluations of every sealed campaign record (search, qualification, slices)
export const ledger = () => {
  let used = 0;
  const rows: { file: string; requested: number }[] = [];

  for (const d of ['search', 'qualification', 'slices']) {
    const dir = path.join(resultsDir, d);

    if (!fs.existsSync(dir)) continue;
    for (const f of fs
      .readdirSync(dir)
      .filter((x) => x.endsWith('.json'))
      .sort()) {
      const requested = readJson<{ requested?: number }>(path.join(dir, f)).requested ?? 0;

      rows.push({ file: `${d}/${f}`, requested });
      used += requested;
    }
  }
  return { used, rows };
};
export const assertLedger = (ceiling: number, maxFresh: number, stage: string) => {
  const l = ledger();

  if (l.used + maxFresh > ceiling)
    throw new Error(
      `${stage}: the authorized ceiling (${ceiling} requested) would be exceeded: ${l.used} used + this job's bound ${maxFresh}`
    );
  return l.used;
};

export const runSearch = async (o: {
  cutoff: CutoffKey;
  track: string;
  kind: Kind;
  strata: string[];
  replicates: number[];
  part: string;
  resume: boolean;
  seedsOf?: (st: string, r: number) => Seed[];
  provenance?: Record<string, unknown>; // the record that authorized this part (a round decision, the T7V trigger, …)
}) => {
  const door = ({ C19: 'D19', C21: 'D21', C23: 'D23', C24: 'D24' } as const)[o.cutoff];
  const g = assertCampaignAuthorized('search', { name: door, use: 'training' });
  const specs = laneSpecsOf(o);
  const maxFresh = specs.length * laneCaps[o.kind];
  const job = searchJobName(o.cutoff, o.track, o.kind, o.part);
  const file = searchRecordFile(job);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: that search is complete (sealed)`);
  if (!specs.length) throw new Error(`${job}: no lanes`);

  const used = assertLedger(g.authorization.budget.ceilingRequested, maxFresh, `search ${job}`);
  const t0 = Date.now();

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
      const record = {
        kind: 'd1dp-campaign search job',
        protocol: `${PROTOCOL_ID} revision 2`,
        job,
        cutoff: o.cutoff,
        track: o.track,
        searchKind: o.kind,
        part: o.part,
        door,
        strata: o.strata,
        replicates: o.replicates,
        provenance: o.provenance ?? null,
        seeds:
          o.kind !== 'broad'
            ? Object.fromEntries(
                specs.map((s) => [
                  s.key,
                  (s.seeds ?? []).map((x) => ({ label: x.label, id: cfgId(x.cfg), focus: !!x.focus }))
                ])
              )
            : null,
        freeze: { revision: g.freeze.revision, sha256: g.freeze.sha256 },
        head: g.head,
        attestation: ctx.attestation,
        backend: ctx.backend,
        laneCap: laneCaps[o.kind],
        cap: r.cap,
        ledgerBefore: used,
        lanes: r.results,
        rounds: r.rounds,
        requested: r.results.reduce((a, l) => a + l.requested, 0),
        compute: lab.compute,
        peaks: lab.peaks,
        wallSeconds: (Date.now() - t0) / 1000,
        codeDigest: codeDigest(),
        finished: new Date().toISOString()
      };

      seal(file, record, `search ${job}`);
      return { job, requested: record.requested };
    }
  });
};
