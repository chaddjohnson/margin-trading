// MSD1-A01's stages (PROTOCOL.md §14): P9-MSFT's stages.ts restricted to arm D with the SYMBOL as the job dimension. Every
// OFFICIAL evaluating stage is a GPU job of its own (src/gpu-jobs/jobs.ts openJob → src/gpu-backend/official.ts
// openOfficialGpuSession → GpuPool → EvalLab; no CPU path) for ONE symbol at ONE cutoff, each writing one sealed record.
// Per cutoff, strictly C19 → C21 → C23 → C24; within a cutoff every symbol (independent; any order):
//
//   search  --cutoff C --symbol S --part broad      the symbol's base broad lanes (8 cells × 8 replicates)
//   round   --cutoff C --symbol S --k k             the k-th replicate round's decision (and its lanes if it fires)
//   qualify --cutoff C --symbol S --stage broad     the broad shortlists
//   refine-plan --cutoff C --symbol S                the frozen stage-2 plan (no evaluation)
//   search  --cutoff C --symbol S --part refine     the refinement lanes
//   qualify --cutoff C --symbol S --stage refine    the refinement shortlists
//   select-symbol --cutoff C --symbol S              the symbol's selection (no evaluation)
//   select  --cutoff C                               (no evaluation) every symbol; sealed AND COMMITTED before the slices
//   slice   --cutoff C19|C21|C23 --symbol S          the fold evaluation of the symbol's subjects on the next slice
//   slices  --cutoff C19|C21|C23                     (no evaluation) every symbol's slice record; committed before the next door
//   sequential                                       (no evaluation; after C23's slices; committed before D24 training)
//   freeze-candidates                                (no evaluation; after the C24 selection) frozen_candidates.json
//
// There is NO validation stage and no validation door in this study (assignment 01; doors.ts).
// Guards of every official stage: the study preflight, the sealed and committed protocol freeze with the frozen code
// digest (or a sealed code amendment chained from it), the sealed engineering gates, the acceptance record the freeze
// pinned, no uncommitted change to the code closure or the protocol documents, the fold order, the door guards, the study
// ledger and the disk reserve. A stage whose record exists refuses to rerun; an interrupted job resumes from its archive
// (the same command with --resume).
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { openOfficialGpuSession } from '../gpu-backend/official.ts';
import { GpuPool } from '../gpu-backend/pool.ts';
import { EvalLab, StopRequested, checkEnvelope } from '../gpu-backend/lab.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import { riskEnvelopePilotDomain } from '../gpu-backend/domain.ts';
import { type JobContext, JobError, labOptionsOf, openJob, poolFilesOf } from '../gpu-jobs/jobs.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { fidelity } from '../vg-l0-risk-families/qualify.ts';
import type { DRec, SRec } from '../vg-l0-full-joint/evaluate.ts';
import { references } from '../vg-l0-n-successor/incumbents.ts';
import { type SliceRow, chain } from '../vg-l0-n-successor/sequential.ts';
import type { LaneResult, LaneSpec, Seed } from './search.ts';
import {
  type CutoffKey,
  type DoorName,
  type Sym,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  STUDY_ID,
  SYMBOLS,
  armOptions,
  armPolicy,
  ceiling,
  cutoffKeys,
  cutoffs,
  engineeringFile,
  execution,
  foldKeys,
  freezeFile,
  log,
  r2,
  repoRoot,
  researchDir,
  resultsDir,
  secondaryCeiling
} from './context.ts';
import {
  type Kind,
  archiveBytesPerFresh,
  ceilingRequested,
  diskReserveBytes,
  firstReplicate,
  laneCaps,
  perSubject,
  replicates,
  schedules
} from './budget.ts';
import { runLanes, roundTrigger, unionState } from './lanes.ts';
import {
  type Evidence,
  type Member,
  drawsOf,
  famOf,
  perMember,
  qualifyMembers,
  sealedEvidence,
  stresses
} from './qualify.ts';
import {
  type PopulationName,
  diagnosticOf,
  finalistsOf,
  populationLabel,
  populationNames,
  populations,
  primaryOf,
  refineCells,
  robustOrder,
  rolesOf,
  selectionSummary
} from './select.ts';
import { type Cfg, canonicalCfg, cellOf, cellsOfArm, cfgId } from './space.ts';
import {
  frozenCandidatesFile,
  openStudyDoor,
  readPins,
  selectionFile,
  sequentialFile,
  sliceFile,
  symSelectionFile,
  symSliceFile
} from './doors.ts';
import {
  assertCommitted,
  branchName,
  codeDigest,
  dirtyCode,
  headCommit,
  isCommitted,
  isSealed,
  readJson,
  readSealed,
  rel,
  seal,
  sha256File,
  sha256Text
} from './records.ts';

// ----- files -----

export const searchFile = (cut: CutoffKey, sym: Sym, part: string) =>
  path.join(resultsDir, 'search', cut, `${sym}-${part}.json`);
export const roundFile = (cut: CutoffKey, sym: Sym, k: number) =>
  path.join(resultsDir, 'rounds', cut, `${sym}-${k}.json`);
export const roundSearchFile = (cut: CutoffKey, sym: Sym, k: number) => searchFile(cut, sym, `rx${k}`);
export type QStage = 'broad' | 'refine';
export const qualificationFile = (cut: CutoffKey, sym: Sym, stage: QStage) =>
  path.join(resultsDir, 'qualification', cut, `${sym}-${stage}.json`);
export const refinePlanFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'refine-plan', cut, `${sym}.json`);
export const lotRowsDir = path.join(researchDir, 'cache', 'lot-rows');
export const lotRowsFile = (cut: CutoffKey, sym: Sym, stage: QStage) =>
  path.join(lotRowsDir, `${cut}-${sym}-${stage}.json`);
export const studyDocs = [
  'research/multi-security-d1-pool/PROTOCOL.md',
  'research/multi-security-d1-pool/AMENDMENTS.md',
  'research/multi-security-d1-pool/STANDARD_ADOPTION.json'
];

// ----- guards -----

interface Freeze {
  protocol: { sha256: string };
  codeDigest: string;
  acceptanceSha256: string;
  doorPinsSha256: string;
  expected: Expected;
}
export interface Expected {
  // the pilot's planning means (requested per lane by kind and door; per member; per subject): the launch rule only
  perLane: Record<Kind, Partial<Record<DoorName, number>>>;
  perMember: number;
  perSubject: number;
}

export const amendmentsDir = path.join(resultsDir, 'amendments');
export const codeAmendments = () =>
  fs.existsSync(amendmentsDir)
    ? fs
        .readdirSync(amendmentsDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => path.join(amendmentsDir, f))
    : [];
export const allowedCodeDigests = (frozen: string) => {
  const out = [frozen];

  for (const f of codeAmendments()) {
    if (!isSealed(f)) throw new Error(`${rel(f)} is not sealed`);
    assertCommitted(f);

    const a = readJson<{ from: string; to: string }>(f);

    if (a.from !== out.at(-1))
      throw new Error(
        `${rel(f)}: an amendment from ${a.from.slice(0, 12)} does not chain from ${out.at(-1)!.slice(0, 12)}`
      );
    out.push(a.to);
  }
  return out;
};

export const officialGuards = (stage: string) => {
  requireStandardAdoption(researchDir, { repoRoot });
  if (!isSealed(freezeFile)) throw new Error(`${stage}: the protocol is not frozen (results/protocol-freeze.json)`);
  assertCommitted(freezeFile);

  const fz = readJson<Freeze>(freezeFile);
  const protocolSha = sha256File(path.join(researchDir, 'PROTOCOL.md'));

  if (fz.protocol.sha256 !== protocolSha)
    throw new Error(
      `${stage}: PROTOCOL.md (${protocolSha.slice(0, 12)}) ≠ the frozen ${fz.protocol.sha256.slice(0, 12)}`
    );

  const allowed = allowedCodeDigests(fz.codeDigest);

  if (!allowed.includes(codeDigest()))
    throw new Error(
      `${stage}: the code closure changed since the freeze (digest ${codeDigest().slice(0, 12)} ∉ {${allowed.map((d) => d.slice(0, 12)).join(', ')}}): record a code amendment`
    );
  if (fz.acceptanceSha256 !== sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')))
    throw new Error(`${stage}: the acceptance record differs from the one the freeze pinned`);
  if (fz.doorPinsSha256 !== sha256File(path.join(researchDir, 'data', 'DOOR_PINS.json')))
    throw new Error(`${stage}: the door pins differ from the frozen ones`);
  if (!isSealed(engineeringFile))
    throw new Error(`${stage}: the engineering gates are not sealed (results/engineering/gates.json)`);
  assertCommitted(engineeringFile);

  const g = readJson<{ pass: boolean }>(engineeringFile);

  if (!g.pass) throw new Error(`${stage}: an engineering gate did not pass: every official stage is blocked`);

  const dirty = dirtyCode(studyDocs);

  if (dirty.length)
    throw new Error(
      `${stage}: uncommitted changes to the code or protocol (an official run starts from a commit): ${dirty.slice(0, 5).join('; ')}`
    );
  return { freeze: fz, head: headCommit(), branch: branchName() };
};

// the fold order: a cutoff's first stage needs the previous fold complete (its aggregated slice record sealed and
// committed; C24 also the sealed, committed sequential record); no later cutoff may have started; the cutoff selection
// may not exist
export const foldGuard = (cut: CutoffKey, stage: string) => {
  const prev = cutoffs[cut].previous;

  if (prev && !(isSealed(sliceFile(prev)) && isCommitted(sliceFile(prev))))
    throw new Error(`${stage}: the ${prev} fold is not complete (its slice record is not sealed and committed)`);
  if (cut === 'C24' && !(isSealed(sequentialFile) && isCommitted(sequentialFile)))
    throw new Error(`${stage}: the sequential record is not sealed and committed`);
  for (const later of cutoffKeys.slice(cutoffKeys.indexOf(cut) + 1))
    if (fs.existsSync(path.join(resultsDir, 'search', later)))
      throw new Error(`${stage}: the later ${later} cutoff has started`);
  if (fs.existsSync(selectionFile(cut))) throw new Error(`${stage}: the ${cut} selection exists`);
};
export const symGuard = (cut: CutoffKey, sym: Sym, stage: string) => {
  if (!SYMBOLS.includes(sym)) throw new Error(`${stage}: ${sym} is not a study symbol`);
  if (fs.existsSync(symSelectionFile(cut, sym))) throw new Error(`${stage}: the ${sym} selection of ${cut} exists`);
};

// the study ledger: requested official evaluations of every sealed stage record
const sealedRecords = () => {
  const out: string[] = [];
  const walk = (d: string) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);

      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.json') && isSealed(f)) out.push(f);
    }
  };

  for (const d of ['search', 'qualification', 'slices']) walk(path.join(resultsDir, d));
  return out.sort();
};
export const ledger = () => {
  const rows = sealedRecords().map((f) => ({
    file: rel(f),
    requested: readJson<{ requested?: number }>(f).requested ?? 0
  }));

  return { rows, used: rows.reduce((a, r) => a + r.requested, 0), ceiling: ceilingRequested };
};
const freeBytes = () => {
  const s = fs.statfsSync(repoRoot);

  return Number(s.bavail) * Number(s.bsize);
};
export const launchGuard = (stage: string, expectedRequested: number) => {
  const l = ledger();
  const remaining = l.ceiling - l.used;

  if (remaining < 1.5 * expectedRequested)
    throw new Error(
      `${stage}: resource ceiling — ${remaining} requested remain of ${l.ceiling}, expected ${expectedRequested} × 1.5 (PROTOCOL.md §7.6): the study stops here and reports`
    );

  const need = expectedRequested * archiveBytesPerFresh + diskReserveBytes;

  if (freeBytes() < need)
    throw new Error(
      `${stage}: disk reserve — ${(freeBytes() / 1024 ** 3).toFixed(1)} GiB free < ${(need / 1024 ** 3).toFixed(1)} GiB needed (PROTOCOL.md §7.6)`
    );
  return { ledgerUsed: l.used, remaining, expectedRequested, freeGiB: r2(freeBytes() / 1024 ** 3) };
};

const readFreeze = () => readJson<Freeze>(freezeFile);
const definitionOf = (stage: string, extra: Record<string, unknown>) => ({
  study: STUDY_ID,
  protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
  protocolSha256: readFreeze().protocol.sha256,
  frozenCodeDigest: readFreeze().codeDigest,
  codeDigest: codeDigest(),
  stage,
  ...extra
});

// ----- one official job: the gate, the attested pool, the Lab -----

interface JobRun<T> {
  job: string;
  resume: boolean;
  identity: Record<string, unknown>;
  sym: Sym;
  door: DoorName;
  use: 'training' | 'slice';
  doorPurpose: string;
  maxFresh: number;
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

  try {
    const door = await openStudyDoor(o.sym, o.door, o.use, o.doorPurpose);
    const domain = riskEnvelopePilotDomain(references().NL0.cfg.d1.VGT);
    const session = await openOfficialGpuSession({
      study: STUDY_ID,
      job,
      purpose: 'official-optimization',
      door,
      domain,
      plannedBatch: execution.batchSize,
      hostWorkers: execution.hostWorkers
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

    lab = new EvalLab({
      ...labOptionsOf(job),
      door: o.door,
      doorPin: `${o.sym}:${readPins().symbols[o.sym].doors[o.door].sha256}`,
      purpose: 'official-optimization',
      pool,
      backend,
      codeDigest: codeDigest(),
      maxFresh: o.maxFresh,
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
  }
};

const computeOf = (lab: EvalLab, fresh0: number, hits0: number, t0: number) => ({
  fresh: lab.fresh - fresh0,
  archiveHits: lab.hits - hits0,
  tallies: lab.tallies,
  lab: lab.compute,
  wallSeconds: Math.round((Date.now() - t0) / 100) / 10
});
const expectedOf = (): Expected => readFreeze().expected;

// ----- lane specs (seed key = lane key WITHOUT the symbol: common random numbers across symbols) -----

export const replicateOf = (i: number) => firstReplicate + i;
export const broadSpec = (cut: CutoffKey, cellId: string, r: number): LaneSpec => {
  const key = `${cut}/D/broad/${cellId}/R${r}`;

  return {
    key,
    seedKey: key,
    position: key,
    stage: 'broad',
    replicate: r,
    cutoff: cut,
    kind: 'indep',
    res: 'coarse',
    cell: cellOf(cellId)
  };
};
const baseReplicates = () => Array.from({ length: replicates.base }, (_v, i) => replicateOf(i));

export const partSpecs = (cut: CutoffKey, sym: Sym, part: 'broad' | 'refine'): { kind: Kind; specs: LaneSpec[] } => {
  if (part === 'broad')
    return {
      kind: 'broad',
      specs: cellsOfArm('D').flatMap((c) => baseReplicates().map((r) => broadSpec(cut, c.id, r)))
    };

  const plan = readSealed<{ cells: { cell: string; seeds: string[]; focus: string[] }[] }>(refinePlanFile(cut, sym));
  const broad = readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, 'broad')).evidence;
  const byLabel = new Map(broad.map((e) => [e.label, e]));

  return {
    kind: 'refine',
    specs: plan.cells.flatMap((p) =>
      Array.from({ length: replicates.refine }, (_v, i) => {
        const r = replicateOf(i);
        const key = `${cut}/D/refine/${p.cell}/R${r}`;
        const seeds: Seed[] = p.seeds.map((label) => ({
          label,
          cfg: canonicalCfg(byLabel.get(label)!.cfg),
          focus: p.focus.includes(label)
        }));

        return {
          key,
          seedKey: key,
          position: key,
          stage: 'refine' as const,
          replicate: r,
          cutoff: cut,
          kind: 'refine' as const,
          res: 'fine' as const,
          cell: cellOf(p.cell),
          seeds
        };
      })
    )
  };
};

// ----- search parts and replicate rounds -----

const expectedLanes = (kind: Kind, cut: CutoffKey, n: number) =>
  n * (expectedOf().perLane[kind]?.[cutoffs[cut].door] ?? laneCaps[kind]);

const searchJob = async (
  cut: CutoffKey,
  sym: Sym,
  name: string,
  file: string,
  kind: Kind,
  specs: LaneSpec[],
  resume: boolean,
  extra: Record<string, unknown>
) => {
  const stage = `search ${cut} ${sym} ${name}`;
  const g = officialGuards(stage);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: that search is complete`);
  foldGuard(cut, stage);
  symGuard(cut, sym, stage);
  if (!specs.length) throw new Error(`${stage}: no lanes`);

  const guard = launchGuard(stage, expectedLanes(kind, cut, specs.length));
  const spec = cutoffs[cut];
  const cap = specs.length * laneCaps[kind];
  const t0 = Date.now();

  return withOfficialJob({
    job: `${cut}-${sym}-${name}`,
    resume,
    identity: definitionOf('search', {
      cutoff: cut,
      symbol: sym,
      part: name,
      door: spec.door,
      kind,
      lanes: specs.map((s) => s.key),
      schedule: schedules[kind],
      laneCap: laneCaps[kind]
    }),
    sym,
    door: spec.door,
    use: 'training',
    doorPurpose: `official search ${cut} ${sym} ${name} (${PROTOCOL_ID} ${PROTOCOL_VERSION})`,
    maxFresh: Math.min(cap, ceilingRequested - ledger().used),
    body: async (lab, ctx) => {
      ctx.job.event('phase', { head: g.head, guard });

      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const { results, rounds } = await runLanes(lab, armPolicy('D'), specs, kind, stage);
      const compute = computeOf(lab, fresh0, hits0, t0);
      const record = {
        stage: 'search',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        cutoff: cut,
        symbol: sym,
        part: name,
        kind,
        door: spec.door,
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        head: g.head,
        branch: g.branch,
        lanesCount: specs.length,
        schedule: schedules[kind],
        laneCap: laneCaps[kind],
        cap,
        launch: guard,
        ...extra,
        seeds:
          kind !== 'broad'
            ? Object.fromEntries(
                specs.map((s) => [s.key, s.seeds!.map((x) => ({ label: x.label, id: cfgId(x.cfg), focus: !!x.focus }))])
              )
            : null,
        extensionRounds: rounds,
        lanes: results,
        requested: results.reduce((a, r) => a + r.requested, 0),
        compute,
        wallSeconds: compute.wallSeconds,
        codeDigest: lab.digest,
        finished: new Date().toISOString()
      };

      seal(file, record, stage);
      log(
        `${stage}: sealed ${rel(file)} (${record.requested} requested, ${compute.fresh} fresh, ${compute.wallSeconds} s)`
      );
      return record;
    }
  });
};

export const runSearch = async (cut: CutoffKey, sym: Sym, part: 'broad' | 'refine', resume = false) => {
  if (part === 'refine' && !isSealed(refinePlanFile(cut, sym)))
    throw new Error(`search ${cut} ${sym} refine: the refinement plan is not sealed`);
  if (part === 'refine' && !isSealed(qualificationFile(cut, sym, 'broad')))
    throw new Error(`search ${cut} ${sym} refine: the broad qualification is not sealed`);

  const { kind, specs } = partSpecs(cut, sym, part);

  return searchJob(cut, sym, part, searchFile(cut, sym, part), kind, specs, resume, {});
};

// the broad lanes of a symbol at a cutoff so far (base + sealed replicate rounds), in replicate order
export const symLanes = (cut: CutoffKey, sym: Sym) => {
  const out: LaneResult[] = [...readSealed<{ lanes: LaneResult[] }>(searchFile(cut, sym, 'broad')).lanes];

  for (let k = 1; k <= replicates.maxRounds; k++) {
    const f = roundSearchFile(cut, sym, k);

    if (!fs.existsSync(f)) break;
    out.push(...readSealed<{ lanes: LaneResult[] }>(f).lanes);
  }
  return out;
};

export const runRound = async (cut: CutoffKey, sym: Sym, k: number, resume = false) => {
  const file = roundFile(cut, sym, k);

  if (k < 1 || k > replicates.maxRounds) throw new Error(`--k 1…${replicates.maxRounds}`);
  if (fs.existsSync(file) && isSealed(roundSearchFile(cut, sym, k)))
    throw new Error(`round ${cut} ${sym} ${k}: complete (its decision and lanes are sealed)`);
  if (k > 1) {
    const prev = readSealed<{ fired: boolean }>(roundFile(cut, sym, k - 1));

    if (!prev.fired)
      throw new Error(`round ${k}: round ${k - 1} did not fire (the symbol's replicate rounds have stopped)`);
    if (!isSealed(roundSearchFile(cut, sym, k - 1)))
      throw new Error(`round ${k}: round ${k - 1}'s lanes are not sealed`);
  }
  if (!isSealed(searchFile(cut, sym, 'broad'))) throw new Error(`round ${k}: the ${sym} broad search is not sealed`);
  if (fs.existsSync(qualificationFile(cut, sym, 'broad')))
    throw new Error(`round ${k}: the symbol is already qualified`);

  const lanes = symLanes(cut, sym);
  const lastReplicate = Math.max(...lanes.map((l) => l.replicate));
  const before = unionState(lanes.filter((l) => l.replicate < lastReplicate));
  const after = unionState(lanes);
  const t = roundTrigger(before, after, replicates.roundThreshold);
  const nextReplicate = lastReplicate + 1;

  if (!fs.existsSync(file)) {
    officialGuards(`round ${cut} ${sym} ${k}`);
    seal(
      file,
      {
        stage: 'replicate round decision',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        cutoff: cut,
        symbol: sym,
        k,
        rule: `one more replicate of every cell iff the last replicate (R${lastReplicate}) raised the symbol's union hypervolume (reference (0, $${ceiling})), best robust net or best centre net of feasible rung-3 and shortlist fits by > ${replicates.roundThreshold * 100} % or gave a cell its first feasible fit`,
        lastReplicate,
        before,
        after,
        trigger: t,
        fired: t.fired,
        nextReplicate: t.fired ? nextReplicate : null,
        stop: t.fired ? null : 'replicate triggers not met (the symbol converged across seeds by the frozen 2 % rule)',
        finished: new Date().toISOString()
      },
      `round decision ${cut} ${sym} ${k}`
    );
    log(`round ${cut} ${sym} ${k}: ${t.fired ? `fires → R${nextReplicate}` : 'does not fire'} (${JSON.stringify(t)})`);
  }

  if (!readSealed<{ fired: boolean }>(file).fired) return null;

  const specs = cellsOfArm('D').map((c) => broadSpec(cut, c.id, nextReplicate));

  return searchJob(cut, sym, `rx${k}`, roundSearchFile(cut, sym, k), 'broad', specs, resume, {
    round: k,
    replicate: nextReplicate
  });
};

export const roundsOf = (cut: CutoffKey, sym: Sym) => {
  const out: { k: number; fired: boolean }[] = [];

  for (let k = 1; k <= replicates.maxRounds; k++) {
    const f = roundFile(cut, sym, k);

    if (!fs.existsSync(f)) break;
    out.push({ k, fired: readSealed<{ fired: boolean }>(f).fired });
  }
  return out;
};
export const roundsComplete = (cut: CutoffKey, sym: Sym) => {
  const r = roundsOf(cut, sym);

  if (!r.length) return false;

  const last = r.at(-1)!;

  if (!last.fired) return true;
  return last.k === replicates.maxRounds && isSealed(roundSearchFile(cut, sym, last.k));
};

// ----- qualification -----

const membersOfLanes = (lanes: readonly LaneResult[], sym: Sym): Member[] =>
  lanes.flatMap((l) =>
    l.shortlist.map((p, i) => {
      const label = `${sym}:${l.key}#${i + 1} ${p.pick}`;

      return {
        symbol: sym,
        label,
        arm: 'D' as const,
        lane: l.key,
        stage: l.stage as 'broad' | 'refine',
        replicate: l.replicate,
        cfg: canonicalCfg(p.cfg),
        pick: p.pick,
        sources: [{ label, lane: l.key, pick: p.pick }]
      };
    })
  );

const dedupe = (members: Member[], duplicates: { label: string; sameAs: string }[]) => {
  const seen = new Map<string, Member>();

  return members.filter((m) => {
    const id = cfgId(m.cfg);
    const same = seen.get(id);

    if (same) {
      duplicates.push({ label: m.label, sameAs: same.label });
      same.sources.push(...m.sources);
      return false;
    }
    seen.set(id, m);
    return true;
  });
};

export const membersOf = (cut: CutoffKey, sym: Sym, stage: QStage) => {
  const duplicates: { label: string; sameAs: string }[] = [];
  let members: Member[] =
    stage === 'broad'
      ? membersOfLanes(symLanes(cut, sym), sym)
      : membersOfLanes(readSealed<{ lanes: LaneResult[] }>(searchFile(cut, sym, 'refine')).lanes, sym);

  if (stage === 'refine') {
    // a configuration identical to one already qualified at this cutoff keeps that evidence (the same draws)
    const byId = new Map(
      readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, 'broad')).evidence.map((e) => [e.id, e])
    );

    members = members.filter((m) => {
      const same = byId.get(cfgId(m.cfg));

      if (!same) return true;
      duplicates.push({ label: m.label, sameAs: same.label });
      return false;
    });
  }

  return { members: dedupe(members, duplicates), duplicates };
};

export const runQualify = async (cut: CutoffKey, sym: Sym, stage: QStage, resume = false) => {
  const file = qualificationFile(cut, sym, stage);
  const name = `qualify ${cut} ${sym} ${stage}`;
  const g = officialGuards(name);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  foldGuard(cut, name);
  symGuard(cut, sym, name);
  if (stage === 'broad' && !roundsComplete(cut, sym)) throw new Error(`${name}: the replicate rounds are not complete`);
  if (stage === 'refine' && !isSealed(searchFile(cut, sym, 'refine')))
    throw new Error(`${name}: the refinement search is not sealed`);

  const { members, duplicates } = membersOf(cut, sym, stage);
  const spec = cutoffs[cut];
  const guard = launchGuard(name, members.length * expectedOf().perMember);
  const bound = members.length * perMember('D');
  const t0 = Date.now();

  if (!members.length) {
    const record = {
      stage: 'qualification',
      protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
      cutoff: cut,
      symbol: sym,
      qualificationStage: stage,
      door: spec.door,
      head: g.head,
      members: 0,
      qualified: 0,
      duplicates,
      evidence: [],
      requested: 0,
      note: 'no member to qualify',
      finished: new Date().toISOString()
    };

    seal(file, record, name);
    return record;
  }

  return withOfficialJob({
    job: `${cut}-${sym}-qualify-${stage}`,
    resume,
    identity: definitionOf('qualify', {
      cutoff: cut,
      symbol: sym,
      qualificationStage: stage,
      door: spec.door,
      members: members.map((m) => ({ label: m.label, id: cfgId(m.cfg) }))
    }),
    sym,
    door: spec.door,
    use: 'training',
    doorPurpose: `official qualification ${cut} ${sym} ${stage} (${PROTOCOL_ID} ${PROTOCOL_VERSION})`,
    maxFresh: Math.min(bound, ceilingRequested - ledger().used),
    body: async (lab, ctx) => {
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const { evidence, requested } = await qualifyMembers(lab, members, cut);

      if (requested > bound) throw new Error(`${name}: ${requested} requested > the bound ${bound}`);
      fs.mkdirSync(lotRowsDir, { recursive: true });
      fs.writeFileSync(
        lotRowsFile(cut, sym, stage),
        JSON.stringify(evidence.map((e) => ({ label: e.label, rows: e.risk.rows })))
      );

      const byCell: Record<string, { members: number; qualified: number; failed: Record<string, number> }> = {};

      for (const e of evidence) {
        const c = (byCell[e.cell] ??= { members: 0, qualified: 0, failed: {} });

        c.members++;
        if (e.qualified) c.qualified++;
        for (const f of e.failed) c.failed[f] = (c.failed[f] ?? 0) + 1;
      }

      const record = {
        stage: 'qualification',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        cutoff: cut,
        symbol: sym,
        qualificationStage: stage,
        door: spec.door,
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        head: g.head,
        launch: guard,
        members: evidence.length,
        qualified: evidence.filter((e) => e.qualified).length,
        secondary35Qualified: evidence.filter((e) => e.secondary35.qualified).length,
        duplicates,
        byCell,
        evidence: evidence.map(sealedEvidence),
        lotRows: { file: rel(lotRowsFile(cut, sym, stage)), sha256: sha256File(lotRowsFile(cut, sym, stage)) },
        requested,
        compute: computeOf(lab, fresh0, hits0, t0),
        codeDigest: lab.digest,
        finished: new Date().toISOString()
      };

      seal(file, record, name);
      log(`${name}: ${record.qualified} of ${record.members} qualified; sealed`);
      return record;
    }
  });
};

// ----- the refinement plan (frozen rule select.ts refineCells; no evaluation) -----

export const runRefinePlan = (cut: CutoffKey, sym: Sym) => {
  const file = refinePlanFile(cut, sym);

  officialGuards(`refine-plan ${cut} ${sym}`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);

  const evidence = readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, 'broad')).evidence;
  const plan = refineCells(evidence);

  seal(
    file,
    {
      stage: 'refinement plan',
      protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
      cutoff: cut,
      symbol: sym,
      rule: 'select.ts refineCells (PROTOCOL.md §7.3)',
      ...plan,
      finished: new Date().toISOString()
    },
    `refine plan ${cut} ${sym}`
  );
  log(`refinement plan ${cut} ${sym}: ${plan.cells.length} cells (${plan.eligible} eligible)`);
  return plan;
};

// ----- the symbol selection (no evaluation) -----

export const qStagesOf = (cut: CutoffKey, sym: Sym): QStage[] => {
  const plan = refinePlanFile(cut, sym);
  const cells = fs.existsSync(plan) ? readSealed<{ cells: unknown[] }>(plan).cells.length : 1;

  return cells > 0 ? ['broad', 'refine'] : ['broad'];
};
export const symEvidence = (cut: CutoffKey, sym: Sym): Evidence[] => {
  const out: Evidence[] = [];
  const seen = new Set<string>();

  for (const st of qStagesOf(cut, sym))
    for (const e of readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, st)).evidence)
      if (!seen.has(e.label)) {
        seen.add(e.label);
        out.push(e);
      }
  return out;
};

export const runSelectSymbol = (cut: CutoffKey, sym: Sym) => {
  const file = symSelectionFile(cut, sym);

  officialGuards(`select-symbol ${cut} ${sym}`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const st of qStagesOf(cut, sym)) assertCommitted(qualificationFile(cut, sym, st));

  const all = symEvidence(cut, sym);
  const primaries: Record<string, string | null> = {};
  const diagnostics: Record<string, string | null> = {};
  const rankings: Record<string, ReturnType<typeof selectionSummary>[]> = {};
  const roles: Record<string, ReturnType<typeof rolesOf>> = {};

  for (const p of populationNames) {
    const pop = all.filter(populations[p]);

    primaries[p] = primaryOf(pop)?.label ?? null;
    diagnostics[p] = diagnosticOf(pop)?.label ?? null;
    rankings[p] = robustOrder(pop).slice(0, 10).map(selectionSummary);
    roles[p] = rolesOf(`population ${p}`, pop);
  }

  const finalists = finalistsOf(all.filter(populations.D));
  const subjectLabels = [
    ...new Set(
      [
        ...Object.values(primaries),
        ...Object.values(diagnostics),
        ...Object.values(roles).flatMap((r) => Object.values(r.roles)),
        ...finalists.map((f) => f.label)
      ].filter((l): l is string => Boolean(l))
    )
  ];
  const record = {
    stage: 'symbol selection',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbol: sym,
    rule: 'the robust-profit rule (select.ts): among the Q1–Q6 qualified members, the highest selection robust net; ties: lower centre banked-capital DD (liquidation), lower centre marked DD, lower centre principal loss (liquidation), canonical id, label. No qualified member → no primary; the diagnostic candidate is the first of the same ordering over all members (fewest failed gates first)',
    qualification: qStagesOf(cut, sym).map((st) => ({
      file: rel(qualificationFile(cut, sym, st)),
      sha256: sha256File(qualificationFile(cut, sym, st))
    })),
    populations: Object.fromEntries(populationNames.map((p) => [p, populationLabel[p]])),
    counts: Object.fromEntries(
      populationNames.map((p) => {
        const pop = all.filter(populations[p]);

        return [
          p,
          {
            members: pop.length,
            qualified: pop.filter((e) => e.qualified).length,
            secondary35Qualified: pop.filter((e) => e.secondary35.qualified).length
          }
        ];
      })
    ),
    primaries,
    diagnostics,
    rankings,
    roles,
    finalists,
    subjects: subjectLabels.map((l) => sealedEvidence(all.find((e) => e.label === l)!)),
    finished: new Date().toISOString()
  };

  seal(file, record, `selection ${cut} ${sym}`);
  log(`selection ${cut} ${sym}: ${JSON.stringify(primaries)}${primaries.D ? '' : ` (diagnostic ${diagnostics.D})`}`);
  return record;
};

// ----- the cutoff selection (no evaluation): every symbol; committed before the slices -----

export const runSelect = (cut: CutoffKey) => {
  const file = selectionFile(cut);

  officialGuards(`select ${cut}`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const s of SYMBOLS) assertCommitted(symSelectionFile(cut, s));

  type SymSel = {
    primaries: Record<string, string | null>;
    diagnostics: Record<string, string | null>;
    roles: Record<string, unknown>;
    finalists: unknown[];
    subjects: Evidence[];
    counts: unknown;
  };
  const syms = SYMBOLS.map((s) => ({
    ...readSealed<SymSel>(symSelectionFile(cut, s)),
    symbol: s,
    file: rel(symSelectionFile(cut, s)),
    sha256: sha256File(symSelectionFile(cut, s))
  }));
  const record = {
    stage: 'selection',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbols: syms.map((s) => ({ symbol: s.symbol, file: s.file, sha256: s.sha256 })),
    primaries: Object.fromEntries(syms.map((s) => [s.symbol, s.primaries])),
    diagnostics: Object.fromEntries(syms.map((s) => [s.symbol, s.diagnostics])),
    roles: Object.fromEntries(syms.map((s) => [s.symbol, s.roles])),
    finalists: Object.fromEntries(syms.map((s) => [s.symbol, s.finalists])),
    counts: Object.fromEntries(syms.map((s) => [s.symbol, s.counts])),
    subjects: syms.flatMap((s) => s.subjects),
    finished: new Date().toISOString()
  };

  seal(file, record, `selection ${cut}`);
  log(`selection ${cut}: ${JSON.stringify(record.primaries)}`);
  return record;
};

// ----- the slice evaluation (C19 → D21, C21 → D23, C23 → D24), per symbol, after the sealed, committed cutoff selection -----

type Subject = { label: string; id: string; symbol: Sym; roles: string[]; cfg: Cfg; selectBreachShare: number };

export const subjectsOf = (cut: CutoffKey, sym: Sym): Subject[] => {
  const sel = readSealed<{
    primaries: Record<Sym, Record<string, string | null>>;
    diagnostics: Record<Sym, Record<string, string | null>>;
    roles: Record<Sym, Record<string, { roles: Record<string, string | null> }>>;
    subjects: Evidence[];
  }>(selectionFile(cut));
  const out = new Map<string, Subject>();
  const add = (e: Evidence, role: string) => {
    const s = out.get(e.id);

    if (s) s.roles.push(role);
    else
      out.set(e.id, {
        label: e.label,
        id: e.id,
        symbol: sym,
        roles: [role],
        cfg: canonicalCfg(e.cfg),
        selectBreachShare: e.selectTail.breachShare
      });
  };
  const byLabel = new Map(sel.subjects.filter((e) => e.symbol === sym).map((e) => [e.label, e]));

  for (const [p, l] of Object.entries(sel.primaries[sym])) if (l) add(byLabel.get(l)!, `primary ${p}`);
  for (const [p, l] of Object.entries(sel.diagnostics[sym])) if (l) add(byLabel.get(l)!, `diagnostic ${p}`);
  for (const [p, r] of Object.entries(sel.roles[sym]))
    for (const [role, l] of Object.entries(r.roles)) if (l) add(byLabel.get(l)!, `role ${p}/${role}`);
  return [...out.values()];
};

const sessionsAfter = (door: Door, end: string) => door.dates.filter((d) => d > end);
const chunks = <T>(xs: readonly T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_v, i) => xs.slice(i * n, i * n + n));

export const runSlice = async (cut: CutoffKey, sym: Sym, resume = false) => {
  const file = symSliceFile(cut, sym);
  const spec = cutoffs[cut];
  const name = `slice ${cut} ${sym}`;

  if (!spec.sliceDoor || !spec.slice)
    throw new Error(`${cut} has no slice in assignment 01 (the validation is sealed)`);

  const sliceDoor = spec.sliceDoor;
  const slice = spec.slice;
  const g = officialGuards(name);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed`);
  assertCommitted(selectionFile(cut));

  const subjects = subjectsOf(cut, sym);

  if (!subjects.length) {
    const record = {
      stage: 'slice',
      protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
      cutoff: cut,
      symbol: sym,
      door: sliceDoor,
      slice,
      boundary: spec.end,
      head: g.head,
      requested: 0,
      rows: [],
      note: 'no subject (no qualified or diagnostic member at this cutoff)',
      finished: new Date().toISOString()
    };

    seal(file, record, name);
    return record;
  }

  const guard = launchGuard(name, subjects.length * expectedOf().perSubject);
  const t0 = Date.now();

  return withOfficialJob({
    job: `${cut}-${sym}-slice`,
    resume,
    identity: definitionOf('slice', {
      cutoff: cut,
      symbol: sym,
      door: sliceDoor,
      slice,
      boundary: spec.end,
      subjects: subjects.map((s) => s.id)
    }),
    sym,
    door: sliceDoor,
    use: 'slice',
    doorPurpose: `official slice ${cut} ${sym} → ${slice.join('…')} (${PROTOCOL_ID})`,
    maxFresh: Math.min(subjects.length * perSubject, ceilingRequested - ledger().used),
    body: async (lab, ctx) => {
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dates = sessionsAfter(ctx.door, spec.end);

      if (dates[0] !== slice[0] || dates.at(-1) !== slice[1])
        throw new Error(`${cut}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${slice.join('…')}`);

      type It = { cfg: Cfg; options: (typeof armOptions)['D']; detail?: boolean; risk?: true };
      const closeChunks = chunks(dates, 16);
      const o = armOptions.D;
      const plans = subjects.map((s) => {
        const opts = { ...o, boundaries: [spec.end] };
        const draws = [1, 2].flatMap((rep) => drawsOf(s.cfg, famOf('select', ['select', rep, cut], 1, fidelity.n)));
        const seen = new Set<string>();
        const unique = draws.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
        const items: It[] = [
          { cfg: s.cfg, options: opts, detail: true, risk: true },
          { cfg: s.cfg, options: opts, risk: true },
          ...Object.values(stresses).map((f) => ({
            cfg: s.cfg,
            options: { ...opts, friction: { ...f } },
            risk: true as const
          })),
          ...unique.map((d) => ({ cfg: d.cfg, options: opts, risk: true as const })),
          ...closeChunks.map((c) => ({ cfg: s.cfg, options: { ...o, boundaries: c } }))
        ];

        return { s, unique, items };
      });
      const items = plans.flatMap((p) => p.items);

      if (items.length > subjects.length * perSubject) throw new Error(`${cut}: ${items.length} requested > the bound`);

      const recs = await lab.evalMany<SRec>(items, `slice ${cut} ${sym}`);
      let at = 0;
      const rows = plans.map((p) => {
        const detail = recs[at++]! as DRec;
        const centre = recs[at++]!;
        const st: Record<string, { sliceNet: number; sliceDd: number; wholeNet: number; wholeDd: number }> = {};

        for (const nm of Object.keys(stresses)) {
          const r = recs[at++]!;

          st[nm] = { sliceNet: r.periods[0]!.after, sliceDd: r.periods[0]!.dd, wholeNet: r.net, wholeDd: r.dd };
        }

        const nb = p.unique.map(() => recs[at++]!);
        const closes: { date: string; equity: number }[] = [];

        for (const c of closeChunks) {
          const r = recs[at++]!;

          if (r.periods.length !== c.length)
            throw new Error(`${p.s.label}: ${r.periods.length} periods for ${c.length} boundaries`);
          r.periods.forEach((x, i) => {
            if (x.boundary !== c[i]) throw new Error(`${p.s.label}: period ${x.boundary} ≠ ${c[i]}`);
            closes.push({ date: x.boundary, equity: x.equity });
          });
          if (r.net !== centre.net || r.signature !== centre.signature)
            throw new Error(`${p.s.label}: a close-series run differs from the centre`);
        }

        if (centre.net !== detail.net || centre.signature !== detail.signature)
          throw new Error(`${p.s.label}: detailed centre differs`);

        const period = centre.periods[0]!;
        const lots = detail.risk.rows;
        const after = (d: string) => d > spec.end;
        const nextLots = lots.filter((x) => after(x.entry));
        const carried = lots.filter((x) => !after(x.entry) && (x.exit === null || after(x.exit)));
        const maes = nextLots.map((x) => x.mae).sort((a, c) => a - c);
        const env = checkEnvelope((centre as SRec & { envelope?: unknown }).envelope, `${p.s.label} centre`);
        const sliceDds = nb.map((r) => r.periods[0]!.dd).sort((a, c) => a - c);
        const sliceNets = nb.map((r) => r.periods[0]!.after).sort((a, c) => a - c);
        const k = sliceDds.filter((d) => d > ceiling).length;
        const k35 = sliceDds.filter((d) => d > secondaryCeiling).length;
        const row: SliceRow & Record<string, unknown> = {
          label: p.s.label,
          id: p.s.id,
          symbol: sym,
          roles: p.s.roles,
          cell: p.s.cfg.cell,
          boundary: spec.end,
          boundaryEquity: period.equity,
          sliceNet: period.after,
          sliceDd: period.dd,
          wholeNet: centre.net,
          wholeDd: centre.dd,
          wholeEnvelope: env,
          years: centre.years,
          lotsCount: centre.lots,
          interest: centre.interest,
          costs: centre.costs,
          closes,
          lots: lots.map((x) => ({
            book: x.book,
            entry: x.entry,
            exit: x.exit,
            net: x.net,
            mae: x.mae,
            maeAt: x.maeAt,
            reason: x.reason,
            days: x.days
          })),
          openAtBoundary: carried.map((x) => ({
            book: x.book,
            entry: x.entry,
            exit: x.exit,
            reason: x.reason,
            net: x.net,
            mae: x.mae
          })),
          nextSlice: {
            lots: nextLots.length,
            worstLotMae: maes.length ? maes[0]! : null,
            maeMedian: maes.length ? r2(quantile(maes, 0.5)) : null,
            worstRealized: nextLots
              .filter((x) => x.exit !== null)
              .reduce<number | null>((a, x) => (a === null || x.net < a ? x.net : a), null),
            losing: nextLots.filter((x) => x.exit !== null && x.net < 0).length,
            exitReasons: nextLots.reduce<Record<string, number>>(
              (a, x) => ((a[x.reason] = (a[x.reason] ?? 0) + 1), a),
              {}
            )
          },
          stresses: st,
          neighbourhood: {
            draws: p.unique.length,
            medianSliceDd: r2(quantile(sliceDds, 0.5)),
            p90SliceDd: r2(quantile(sliceDds, 0.9)),
            worstSliceDd: r2(sliceDds.at(-1) ?? 0),
            medianSliceNet: r2(quantile(sliceNets, 0.5)),
            p10SliceNet: r2(quantile(sliceNets, 0.1)),
            breaches: k,
            breachShare: k / Math.max(1, sliceDds.length),
            wilson95: wilson(k, sliceDds.length),
            breaches35: k35,
            breachShare35: k35 / Math.max(1, sliceDds.length),
            trainingBreachShare: p.s.selectBreachShare
          }
        };

        return row;
      });
      const record = {
        stage: 'slice',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        cutoff: cut,
        symbol: sym,
        door: sliceDoor,
        slice,
        boundary: spec.end,
        basis:
          'one continuous run from 2016-01-04 (state, open lots and marks preserved); slice P&L = the change of the marked net from the boundary close; slice DD = the strict minute tracker restarted at the boundary close; whole-run figures beside it; session-close equities from 16-boundary period evaluations of the same run',
        label:
          'a chronological fold slice INSIDE the development window (2020–2024): previously examined broader-market history, never a pristine holdout',
        selection: { file: rel(selectionFile(cut)), sha256: sha256File(selectionFile(cut)) },
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        head: g.head,
        launch: guard,
        requested: items.length,
        rows,
        compute: computeOf(lab, fresh0, hits0, t0),
        codeDigest: lab.digest,
        finished: new Date().toISOString()
      };

      seal(file, record, name);
      log(`${name}: ${rows.length} rows sealed (${items.length} requested)`);
      return record;
    }
  });
};

// the aggregated slice record of a cutoff (no evaluation): every symbol's sealed slice record; committed before the next door
export const runSlices = (cut: CutoffKey) => {
  const file = sliceFile(cut);

  officialGuards(`slices ${cut}`);
  if (!foldKeys.includes(cut)) throw new Error(`${cut} has no slices`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const s of SYMBOLS) assertCommitted(symSliceFile(cut, s));

  const record = {
    stage: 'slices',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    slice: cutoffs[cut].slice,
    symbols: SYMBOLS.map((s) => ({
      symbol: s,
      file: rel(symSliceFile(cut, s)),
      sha256: sha256File(symSliceFile(cut, s)),
      rows: readSealed<{ rows: unknown[] }>(symSliceFile(cut, s)).rows.length
    })),
    finished: new Date().toISOString()
  };

  seal(file, record, `slices ${cut}`);
  return record;
};

// ----- the sequential paths and their frozen verdicts (no evaluation), per symbol -----

// THE verdict rule (PROTOCOL.md §11.2; standard §1.8 default with the study's marked-DD ceiling): supported iff every fold
// produced a primary, the sequential net > 0 and the sequential drawdown ≤ $40,000. The $35,000 status is reported beside
// it (secondary, report-only). Principal loss and banked DD of the chained path are reported from the slice lots, never
// part of the verdict (the chain computation of src/vg-l0-n-successor/sequential.ts observes marked equity only).
export const verdictOfChain = (
  folds: readonly string[],
  labels: readonly (string | null)[],
  c: ReturnType<typeof chain>
) =>
  labels.some((l) => l === null)
    ? `chronologically incomplete: ${folds.filter((_f, i) => labels[i] === null).join(', ')} had no qualified candidate (flat) — no chronological support`
    : c.net > 0 && c.drawdown <= ceiling
      ? `supported (every fold produced a primary; sequential net > 0 and sequential drawdown ≤ $${ceiling.toLocaleString('en-US')})`
      : `unsupported (sequential net ≤ 0 or sequential drawdown > $${ceiling.toLocaleString('en-US')})`;

export const runSequential = () => {
  officialGuards('sequential');
  if (fs.existsSync(sequentialFile)) throw new Error('the sequential record exists');
  for (const c of foldKeys) assertCommitted(sliceFile(c));

  const sels = foldKeys.map((c) =>
    readSealed<{ primaries: Record<Sym, Record<string, string | null>> }>(selectionFile(c))
  );
  const perSymbol = SYMBOLS.map((sym) => {
    const slices = foldKeys.map((c) => readSealed<{ rows: (SliceRow & { roles: string[] })[] }>(symSliceFile(c, sym)));
    const rowOf = (i: number, label: string | null) =>
      label ? (slices[i]!.rows.find((r) => r.label === label) ?? null) : null;
    const pathOf = (pathName: string, pick: (i: number) => string | null) => {
      const labels = foldKeys.map((_c, i) => pick(i));
      const c = chain(
        foldKeys,
        labels.map((l, i) => rowOf(i, l))
      );
      const verdict = verdictOfChain(foldKeys, labels, c);
      const lots = labels.flatMap((l, i) => {
        const r = rowOf(i, l) as (SliceRow & { boundary: string }) | null;

        return r ? r.lots.filter((x) => x.entry > r.boundary && x.exit !== null) : [];
      });

      return {
        name: pathName,
        labels,
        ...c,
        withinCeiling: c.drawdown <= ceiling,
        within35: c.drawdown <= secondaryCeiling,
        verdict,
        supported: verdict.startsWith('supported'),
        sliceLots: lots.length,
        worstSliceLotNet: lots.length ? Math.min(...lots.map((x) => x.net)) : null
      };
    };
    const procedure = {
      population: 'D' as PopulationName,
      nominating: true,
      ...pathOf(`${sym} D/robust-profit`, (i) => sels[i]!.primaries[sym]?.D ?? null)
    };
    const secondary = {
      population: 'D-A' as PopulationName,
      nominating: false,
      ...pathOf(`${sym} D-A (report-only)`, (i) => sels[i]!.primaries[sym]?.['D-A'] ?? null)
    };
    const roleLabel = (i: number, role: string) => slices[i]!.rows.find((r) => r.roles.includes(role))?.label ?? null;
    const descriptive = ['actual-profit', 'balanced', 'lower-drawdown'].map((role) =>
      pathOf(`${sym} D: role ${role} (descriptive)`, (i) => roleLabel(i, `role D/${role}`))
    );

    return { symbol: sym, procedure, secondary, descriptive };
  });
  const record = {
    stage: 'sequential',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    folds: foldKeys.map((c, i) => ({
      fold: c,
      slice: cutoffs[c].slice,
      primaries: sels[i]!.primaries,
      slices: { file: rel(sliceFile(c)), sha256: sha256File(sliceFile(c)) }
    })),
    switchCharge: '5 bps of $100,000 per open lot closed or adopted at a switch',
    drawdown:
      'the strict drawdown of the chain over every exactly observed GPU mark (src/vg-l0-n-successor/sequential.ts chain, Priority 5 AD4)',
    verdictRule: `supported iff every fold produced a primary, the sequential net > 0 and the sequential drawdown ≤ $${ceiling.toLocaleString('en-US')}; the $35,000 status is reported beside it (secondary)`,
    consequence:
      'standard §1.8 default: a symbol whose procedure has no chronological support has a final candidate that is NOT deployment-qualified without an explicit user decision; in assignment 01 every frozen candidate is a research baseline in any case',
    perSymbol,
    scope:
      'each symbol’s D procedure is an INDEPENDENT chronological test of the complete search-and-selection procedure on that symbol (every phenotype searched fresh at every cutoff from that cutoff’s door only); the D-A sub-population and the role paths are report-only / descriptive',
    finished: new Date().toISOString()
  };

  seal(sequentialFile, record, 'sequential');
  for (const p of perSymbol)
    log(`sequential ${p.symbol}: ${p.procedure.verdict}; net ${r2(p.procedure.net)}, DD ${r2(p.procedure.drawdown)}`);
  return record;
};

// ----- the frozen candidates (no evaluation; after the sealed, committed C24 selection) -----

export const runFreezeCandidates = () => {
  officialGuards('freeze-candidates');
  if (fs.existsSync(frozenCandidatesFile)) throw new Error('frozen_candidates.json exists');
  for (const c of cutoffKeys) assertCommitted(selectionFile(c));
  for (const c of foldKeys) assertCommitted(sliceFile(c));
  assertCommitted(sequentialFile);

  const seq = readSealed<{
    perSymbol: { symbol: Sym; procedure: { verdict: string; supported: boolean; net: number; drawdown: number } }[];
  }>(sequentialFile);
  const symbols = SYMBOLS.map((sym) => {
    const sel = readSealed<{
      primaries: Record<string, string | null>;
      diagnostics: Record<string, string | null>;
      roles: Record<string, { roles: Record<string, string | null> }>;
      finalists: { key: string; why: string; label: string }[];
      subjects: Evidence[];
      counts: unknown;
      rankings: Record<string, unknown[]>;
    }>(symSelectionFile('C24', sym));
    const byLabel = new Map(sel.subjects.map((e) => [e.label, e]));
    const chrono = seq.perSymbol.find((p) => p.symbol === sym)!.procedure;
    const describe = (
      e: Evidence,
      role: string,
      why: string,
      status: 'primary' | 'alternate' | 'diagnostic',
      rank: number | null
    ) => ({
      symbol: sym,
      role,
      status,
      label: e.label,
      id: e.id,
      rankInRobustOrdering: rank,
      cell: e.cell,
      d1Structure: e.d1Structure,
      activation: e.activation,
      controlPattern: e.controlPattern,
      cfg: canonicalCfg(e.cfg),
      cfgSha256: sha256Text(JSON.stringify(canonicalCfg(e.cfg))),
      qualified: e.qualified,
      gates: e.gates,
      failed: e.failed,
      reasons: e.reasons,
      secondary35: e.secondary35,
      training: {
        door: 'D24 (2016-01-04 → 2024-12-31)',
        centreNet: e.centre.net,
        centreDd: e.centre.dd,
        centreEnvelope: e.envelope.centre,
        lots: e.centre.lots,
        selection: { robust: e.select.robust, median: e.select.median, p10: e.select.p10, p90Dd: e.select.p90Dd },
        confirmation: {
          robust: e.confirm.robust,
          median: e.confirm.median,
          p10: e.confirm.p10,
          p90Dd: e.confirm.p90Dd,
          p10Unrounded: e.envelope.confirmP10Unrounded
        },
        confirmationEnvelopeP90: {
          principalLossLiq: e.envelope.confirm.principalLoss.liquidation.p90,
          bankedDdLiq: e.envelope.confirm.bankedDd.liquidation.p90,
          markedDd: e.envelope.confirm.markedDd.p90
        },
        selectTail: e.selectTail,
        confirmTail: e.confirmTail
      },
      reason: why
    });
    // the rank in THE ordering over every C24 member of the symbol (the sealed qualification records; no evaluation)
    const ordered = robustOrder(symEvidence('C24', sym).filter(populations.D));
    const rankOf = (label: string) => {
      const i = ordered.findIndex((e) => e.label === label);

      return i >= 0 ? i + 1 : null;
    };
    const candidates = sel.finalists.map((f, i) =>
      describe(byLabel.get(f.label)!, f.key, f.why, i === 0 ? 'primary' : 'alternate', rankOf(f.label))
    );
    const diag = sel.primaries.D ? null : sel.diagnostics.D;

    if (diag)
      candidates.push(
        describe(
          byLabel.get(diag)!,
          'DIAG',
          'no qualified member: the first of the robust ordering over all members (fewest failed gates first) — a DIAGNOSTIC candidate, not a qualified primary',
          'diagnostic',
          rankOf(diag)
        )
      );

    return {
      symbol: sym,
      status: sel.primaries.D ? 'QUALIFIED_PRIMARY' : diag ? 'DIAGNOSTIC_ONLY' : 'MISSING',
      counts: sel.counts,
      chronological: {
        verdict: chrono.verdict,
        supported: chrono.supported,
        sequentialNet: chrono.net,
        sequentialDrawdown: chrono.drawdown
      },
      deploymentLabel: chrono.supported
        ? 'research baseline (training-only; not evaluated on validation; not deployment-qualified)'
        : 'research baseline without chronological support (standard §1.8): not deployment-qualified without an explicit user decision',
      candidates,
      missing: candidates.length ? null : 'no member at all (no candidate)',
      selection: { file: rel(symSelectionFile('C24', sym)), sha256: sha256File(symSelectionFile('C24', sym)) }
    };
  });
  const record = {
    kind: 'MSD1-A01 frozen candidates',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    frozenAt: new Date().toISOString(),
    head: headCommit(),
    codeDigest: codeDigest(),
    rule: 'per symbol: the C24 robust-profit primary (select.ts) and up to two alternates with distinct funded-lot ledgers (actual-profit, balanced, lower-drawdown roles, then the robust ordering); without a qualified member the diagnostic candidate',
    selections: cutoffKeys.map((c) => ({
      cutoff: c,
      file: rel(selectionFile(c)),
      sha256: sha256File(selectionFile(c))
    })),
    sequential: { file: rel(sequentialFile), sha256: sha256File(sequentialFile) },
    validation:
      'NOT OPENED: the common validation window 2025-01-01 → 2026-10-23 stays sealed for a later, separately authorized assignment',
    symbols
  };

  seal(frozenCandidatesFile, record, 'frozen candidates');
  return record;
};
