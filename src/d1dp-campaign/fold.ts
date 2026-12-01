// The campaign's fold stages after the searches (PROTOCOL_R2.md §7–§10), every one GUARDED by the revision-2 freeze and
// the launch authorization (freeze.ts) except the engineering pilot's qualification arm. Per cutoff, in this order (the
// stage planner plan.ts enforces it; each stage also refuses out of order):
//
//   search … --part base                     every unconditional track's broad base lanes (T0 ×3 replicates)
//   round --stage broad --phase main --k k   the sealed replicate-round decision (rounds.ts); then its jobs (part r<k>)
//   refine-plan --track T; search --kind refine --part base
//   [C24] search --kind informed --part base; round --stage informed --phase main --k k; its jobs
//   qualify --track T [--part main]          every unconditional track's members (+ the controls) in one official job
//   t7v-trigger                              the sealed, fold-local T7V decision with the PRE-TRIGGER T0 reference
//   [T7V runs] T7V's base / round (phase t7v, with T0's matching rounds m<k>) / refine / [C24 informed] searches;
//              qualify --track T7V; qualify --track T0 --part match (iff a matching round ran)
//   select                                   the precommitted rules over the sealed qualification records with the
//                                            FINAL T0 reference (main ∪ matching T0 members); sealed results/selection/<C>.json
// Every record is written once (refuses to overwrite) and must be committed before the next stage opens a door.
import fs from 'node:fs';
import path from 'node:path';
import { type CutoffKey, resultsDir } from './context.ts';
import { type Cfg, canonicalCfg, cfgDistance, cfgId, decode, encode, genomeOfPhenotype } from './space.ts';
import { isCommitted, isSealed, readJson, rel, seal, sha256File } from './records.ts';
import {
  assertCampaignAuthorized,
  assertLedger,
  definitionOf,
  laneSpecsOf,
  newL0,
  nOriginal,
  nOriginalCfg,
  searchRecordFile,
  withOfficialJob
} from './stages.ts';
import { type QEvidence, type QMember, perMember, qualifyMembers } from './qualify.ts';
import { type SEvidence, primaryOf, selectTrack, t0Reference } from './select.ts';
import {
  type TrackId,
  campaignStructures,
  isConditional,
  strataOfTrack,
  trackIds,
  unconditionalTracks
} from './tracks.ts';
import type { LaneResult, Seed } from './search.ts';
import { type Kind, maxRounds, roundReplicates } from './budget.ts';
import {
  type Phase,
  type RoundDecision,
  type RoundStage,
  decideRound,
  readDecision,
  roundFile,
  t0RoundsOf
} from './rounds.ts';
import { type TriggerDecision, t7vTrigger, triggerFile } from './t7v.ts';
import { informedSeeds } from './informed.ts';
import { selectionFile } from './doors.ts';

export const doorOfCutoff = { C19: 'D19', C21: 'D21', C23: 'D23', C24: 'D24' } as const satisfies Record<
  CutoffKey,
  string
>;
export const refinePlanFile = (c: CutoffKey, t: TrackId) => path.join(resultsDir, 'refine-plan', `${c}-${t}.json`);
export type QPart = 'main' | 'match';
export const qualificationFile = (c: CutoffKey, t: TrackId, part: QPart = 'main') =>
  path.join(resultsDir, 'qualification', part === 'main' ? `${c}-${t}.json` : `${c}-${t}-${part}.json`);
export const selectionRecordFile = (c: CutoffKey) => selectionFile(c);
export const phaseOf = (t: TrackId): Phase => (isConditional(t) ? 't7v' : 'main');
export const kindsOf = (c: CutoffKey): Kind[] => (c === 'C24' ? ['broad', 'refine', 'informed'] : ['broad', 'refine']);
export const roundStagesOf = (c: CutoffKey): RoundStage[] => (c === 'C24' ? ['broad', 'informed'] : ['broad']);

const sealedCommitted = (f: string) => isSealed(f) && isCommitted(f);
const requireSealedCommitted = (f: string, why: string) => {
  if (!isSealed(f)) throw new Error(`${why}: ${rel(f)} is not sealed`);
  if (!isCommitted(f)) throw new Error(`${why}: ${rel(f)} is not committed unchanged`);
};

// ----- sealed search records -----

export interface SearchRecord {
  job: string;
  cutoff: CutoffKey;
  track: TrackId;
  searchKind: Kind;
  part: string;
  strata: string[];
  replicates: number[];
  lanes: LaneResult[];
  requested: number;
}

const searchDir = path.join(resultsDir, 'search');

// the sealed search records of a track and kind at a cutoff, optionally restricted to parts
export const searchRecordsOf = (
  c: CutoffKey,
  t: TrackId,
  kind: Kind,
  parts?: (p: string) => boolean
): SearchRecord[] => {
  if (!fs.existsSync(searchDir)) return [];

  const prefix = `${c}-${t}-${kind}-`;

  return fs
    .readdirSync(searchDir)
    .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
    .map((f) => f.slice(prefix.length, -5))
    .filter((p) => !p.includes('-') && (!parts || parts(p)))
    .sort()
    .map((p) => {
      const f = searchRecordFile(`${prefix}${p}`);

      if (!isSealed(f)) throw new Error(`${rel(f)} is not sealed`);
      return readJson<SearchRecord>(f);
    });
};
const mainParts = (p: string) => p === 'base' || /^r\d$/.test(p);
const matchParts = (p: string) => /^m\d$/.test(p);
export const lanesOf = (
  c: CutoffKey,
  t: TrackId,
  kind: Kind,
  parts: (p: string) => boolean = mainParts
): LaneResult[] => searchRecordsOf(c, t, kind, parts).flatMap((r) => r.lanes);

// ----- replicate rounds -----

export const decisionsOf = (c: CutoffKey, stage: RoundStage, phase: Phase) => {
  const out: RoundDecision[] = [];

  for (let k = 1; k <= maxRounds; k++) {
    const d = readDecision(roundFile(c, stage, phase, k));

    if (!d) break;
    out.push(d);
  }
  return out;
};
// the rounds T0 ran at (c, stage): main-phase decisions and T7V-phase matching decisions
export const t0RoundsRun = (c: CutoffKey, stage: RoundStage) =>
  [...t0RoundsOf(decisionsOf(c, stage, 'main')), ...t0RoundsOf(decisionsOf(c, stage, 't7v'))].sort();

// a phase's rounds at (c, stage) are COMPLETE when the last sealed decision either fired nothing or was round 2, and every
// job of every decision is sealed; `next` = the round to decide next (null when complete or blocked on jobs)
export const roundsState = (c: CutoffKey, stage: RoundStage, phase: Phase) => {
  const ds = decisionsOf(c, stage, phase);
  const pending = ds.flatMap((d) =>
    d.jobs.filter((j) => !isSealed(searchRecordFile(`${c}-${j.track}-${stage}-${j.part}`)))
  );
  const last = ds.at(-1);
  const stopped = last ? !last.strata.some((s) => s.fired) || last.k >= maxRounds : false;

  return {
    decisions: ds,
    pending,
    complete: Boolean(last) && stopped && !pending.length,
    next: !pending.length && !stopped ? ds.length + 1 : null
  };
};

const baseSealed = (c: CutoffKey, t: TrackId, kind: Kind) => isSealed(searchRecordFile(`${c}-${t}-${kind}-base`));

// round k's decision for (c, stage, phase): needs every base (and round k − 1's jobs) of the phase's tracks sealed
export const runRound = (c: CutoffKey, stage: RoundStage, phase: Phase, k: number) => {
  assertCampaignAuthorized('round');

  const file = roundFile(c, stage, phase, k);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: that round is decided (sealed)`);

  const tracks: TrackId[] = phase === 'main' ? [...unconditionalTracks] : ['T7V'];

  if (phase === 't7v') {
    const tr = readTrigger(c);

    if (!tr.run) throw new Error(`${c}: the sealed T7V trigger did not fire: no T7V round`);
  }
  for (const t of tracks)
    if (!baseSealed(c, t, stage)) throw new Error(`round ${c} ${stage} ${phase} ${k}: ${t}'s base is not sealed`);

  const st = roundsState(c, stage, phase);

  if (st.pending.length)
    throw new Error(
      `round ${k}: round ${k - 1}'s jobs are not all sealed (${st.pending.map((j) => `${j.track} ${j.part}`).join(', ')})`
    );
  if (st.next !== k)
    throw new Error(
      `round ${c} ${stage} ${phase}: the next round to decide is ${String(st.next)} (complete: ${st.complete})`
    );
  if (phase === 'main')
    for (const t of tracks)
      if (fs.existsSync(qualificationFile(c, t))) throw new Error(`round ${k}: ${t} is already qualified at ${c}`);

  const d = decideRound({
    c,
    stage,
    phase,
    k,
    lanes: (t) => (t === 'T0' && phase === 'main' ? lanesOf(c, 'T0', stage) : lanesOf(c, t, stage)),
    previous: k > 1 ? readDecision(roundFile(c, stage, phase, k - 1)) : null,
    t0RoundsRun: t0RoundsRun(c, stage)
  });

  seal(file, { ...d, finished: new Date().toISOString() }, `round ${c} ${stage} ${phase} ${k}`);
  return d;
};

// ----- the parts of a search job (from sealed records only: no manual strata or replicates) -----

export const readTrigger = (c: CutoffKey): TriggerDecision & { cutoff: CutoffKey } => {
  const f = triggerFile(c);

  requireSealedCommitted(f, `${c} T7V`);
  return readJson(f);
};

export const partOf = (c: CutoffKey, t: TrackId, kind: Kind, part: string) => {
  if (kind === 'informed' && c !== 'C24') throw new Error('informed lanes run at C24 only (never an earlier fold)');
  if (isConditional(t)) {
    const tr = readTrigger(c);

    if (!tr.run) throw new Error(`${c}: the sealed T7V trigger did not fire (${tr.reason}): no ${t} job`);
  }

  const seedsOf =
    kind === 'informed'
      ? (st: string, r: number) => informedSeeds(st, r, nOriginal.quad.g.VGT)
      : kind === 'refine'
        ? refineSeedsOf(c, t)
        : undefined;

  if (part === 'base')
    return {
      strata: strataOfTrack(t).map((s) => s.id),
      replicates: roundReplicates(t, c, kind, 0),
      provenance: isConditional(t)
        ? { trigger: { file: rel(triggerFile(c)), sha256: sha256File(triggerFile(c)) } }
        : null,
      ...(seedsOf ? { seedsOf } : {})
    };

  const m = /^([rm])(\d)$/.exec(part);

  if (!m || kind === 'refine') throw new Error(`unknown part ${part} for ${kind}`);

  const k = Number(m[2]);
  const phase: Phase = m[1] === 'm' ? 't7v' : phaseOf(t);

  if (m[1] === 'm' && t !== 'T0') throw new Error('matching rounds are T0 only');

  const f = roundFile(c, kind as RoundStage, phase, k);

  if (!isSealed(f)) throw new Error(`${rel(f)} is not sealed: decide the round first`);

  const d = readJson<RoundDecision>(f);
  const job = d.jobs.find((j) => j.track === t && j.part === part);

  if (!job) throw new Error(`${rel(f)} runs no ${t} ${part} lanes`);
  return {
    strata: job.strata,
    replicates: job.replicates,
    provenance: { round: { file: rel(f), sha256: sha256File(f) } },
    ...(seedsOf ? { seedsOf } : {})
  };
};

// ----- refinement plan -----

export const refinePlan = (c: CutoffKey, t: TrackId) => {
  assertCampaignAuthorized('refine-plan');

  const f = refinePlanFile(c, t);

  if (fs.existsSync(f)) throw new Error(`${rel(f)} exists`);
  if (isConditional(t) && !readTrigger(c).run) throw new Error(`${c}: T7V was not triggered`);

  const rs = roundsState(c, 'broad', phaseOf(t));

  if (!rs.complete)
    throw new Error(`refine-plan ${c} ${t}: the broad replicate rounds (${phaseOf(t)}) are not complete`);

  const broad = lanesOf(c, t, 'broad');
  const strata: Record<string, Seed[]> = {};

  for (const st of strataOfTrack(t)) {
    const lanes = broad.filter((l) => l.structure === st.id).sort((a, b) => a.replicate - b.replicate);
    const seeds: Seed[] = [];
    const seen = new Set<string>();

    for (const l of lanes)
      for (const p of l.shortlist.slice(0, 3))
        if (!seen.has(p.id)) {
          seen.add(p.id);
          seeds.push({ label: `${l.key}#${p.pick}`, cfg: p.cfg as unknown as Cfg });
        }

    const r3 = lanes
      .flatMap((l) => l.r3.filter((x) => x.feasible).map((x) => ({ ...x, lane: l })))
      .sort((a, b) => b.net - a.net || (a.id < b.id ? -1 : 1));
    const focus: Seed[] = [];

    for (const x of r3) {
      if (focus.length >= 2) break;

      const cfg = (x.lane.shortlist.find((p) => p.id === x.id)?.cfg ?? null) as unknown as Cfg | null;

      if (!cfg || focus.some((q) => cfgDistance(q.cfg as unknown as Cfg, cfg) < 0.05)) continue;
      focus.push({ label: `focus ${x.lane.key} ${x.id}`, cfg, focus: true });
    }
    strata[st.id] = [...seeds, ...focus];
  }
  seal(
    f,
    { kind: 'd1dp-campaign refinement plan', cutoff: c, track: t, broadLanes: broad.length, strata },
    `refine-plan ${c} ${t}`
  );
  return strata;
};

export const refineSeedsOf = (c: CutoffKey, t: TrackId) => {
  const f = refinePlanFile(c, t);

  if (!isSealed(f)) throw new Error(`${rel(f)} is not sealed: run refine-plan first`);

  const plan = readJson<{ strata: Record<string, Seed[]> }>(f).strata;

  return (st: string) => (plan[st] ?? []).map((s) => ({ ...s, cfg: decode(encode(s.cfg)) }));
};

// ----- qualification -----

// a track's lanes are complete at a cutoff for a qualification part
export const searchCompleteFor = (c: CutoffKey, t: TrackId, part: QPart) => {
  if (part === 'match') {
    if (t !== 'T0') return false;

    return roundStagesOf(c).every((s) => roundsState(c, s, 't7v').complete);
  }
  if (!kindsOf(c).every((k) => baseSealed(c, t, k))) return false;
  return roundStagesOf(c).every((s) => roundsState(c, s, phaseOf(t)).complete);
};

const membersOf = (c: CutoffKey, t: TrackId, part: QPart, exclude: ReadonlySet<string> = new Set()): QMember[] => {
  const out = new Map<string, QMember>();

  for (const kind of kindsOf(c))
    for (const l of lanesOf(c, t, kind, part === 'match' ? matchParts : mainParts))
      for (const p of l.shortlist) {
        const cfg = p.cfg as unknown as Cfg;
        const id = cfgId(cfg);

        if (!out.has(id) && !exclude.has(id))
          out.set(id, {
            label: `${l.key}#${p.pick}`,
            track: t,
            stratum: l.structure,
            stage: kind,
            lane: l.key,
            pick: p.pick,
            replicate: l.replicate,
            cfg
          });
      }
  return [...out.values()];
};

export const newL0Cfg = () => decode(genomeOfPhenotype(newL0.quad, null), 'fine', newL0.quad.g.VGT);

const controlsOf = (c: CutoffKey): QMember[] => {
  const out: QMember[] = [
    {
      label: 'control N/original',
      track: 'control',
      stratum: 'control',
      stage: 'control',
      lane: 'control',
      pick: 'N/original',
      replicate: 0,
      cfg: nOriginalCfg()
    }
  ];

  if (c === 'C24')
    out.push({
      label: 'control New L0 (literal, its own Growth)',
      track: 'control',
      stratum: 'control',
      stage: 'control',
      lane: 'control',
      pick: 'New L0',
      replicate: 0,
      cfg: newL0Cfg()
    });
  return out;
};

export const sealedForm = (e: QEvidence) => {
  const risk = e.risk as QEvidence['risk'] & { rows?: unknown[]; rowsKept?: number };

  return { ...e, risk: { ...risk, rows: undefined, rowsKept: risk.rows ? risk.rows.length : risk.rowsKept } };
};

export const runQualify = async (c: CutoffKey, t: TrackId, resume: boolean, part: QPart = 'main') => {
  const door = doorOfCutoff[c];
  const g = assertCampaignAuthorized('qualify', { name: door, use: 'training' });
  const file = qualificationFile(c, t, part);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: that qualification is sealed`);
  if (part === 'match' && t !== 'T0') throw new Error('the matching qualification is T0 only');
  if (isConditional(t) && !readTrigger(c).run) throw new Error(`${c}: T7V was not triggered`);
  if (!searchCompleteFor(c, t, part))
    throw new Error(`qualify ${c} ${t} ${part}: the track's searches (or rounds) are not complete`);
  if (part === 'match') requireSealedCommitted(qualificationFile(c, 'T0'), `qualify ${c} T0 match`);

  const exclude =
    part === 'match'
      ? new Set(readJson<{ evidence: QEvidence[] }>(qualificationFile(c, 'T0')).evidence.map((e) => e.id))
      : new Set<string>();
  const own = membersOf(c, t, part, exclude);
  const members = [...own, ...(part === 'main' ? controlsOf(c) : [])];

  if (!members.length) throw new Error(`qualify ${c} ${t} ${part}: no members`);

  const maxFresh = members.length * perMember();

  assertLedger(g.authorization.budget.ceilingRequested, maxFresh, `qualify ${c} ${t} ${part}`);
  return withOfficialJob({
    job: part === 'main' ? `qualify-${c}-${t}` : `qualify-${c}-${t}-${part}`,
    resume,
    identity: definitionOf('qualify', {
      cutoff: c,
      track: t,
      part,
      members: members.map((m) => cfgId(m.cfg)),
      maxFresh
    }),
    door,
    use: 'training',
    doorPurpose: `qualification ${c} ${t} ${part}`,
    maxFresh,
    body: async (lab, ctx) => {
      const q = await qualifyMembers(lab, members, c);

      seal(
        file,
        {
          kind: 'd1dp-campaign qualification',
          cutoff: c,
          track: t,
          part,
          freeze: { revision: g.freeze.revision, sha256: g.freeze.sha256 },
          head: g.head,
          attestation: ctx.attestation,
          backend: ctx.backend,
          members: members.length,
          excludedAlreadyQualified: exclude.size,
          requested: q.requested,
          compute: lab.compute,
          evidence: q.evidence.map(sealedForm)
        },
        `qualify ${c} ${t} ${part}`
      );
      return { members: members.length, requested: q.requested };
    }
  });
};

// ----- selection inputs -----

export const sEvidenceOf = (e: QEvidence): SEvidence => ({
  id: e.id,
  label: e.label,
  track: e.track,
  qualified16: e.qualified16,
  centreNet: e.centre.net,
  centreDd: e.centre.dd,
  selectRobust: e.selectRobust,
  confirmRobust: e.confirmRobust,
  selectP90D1: e.d1.select.p90,
  confirmP90D1: e.d1.confirm.p90,
  centreD1: e.d1.centre.principalLossLiquidation,
  confirmP10Net: e.confirmP10Unrounded,
  confirmP90Dd: e.confirm.p90Dd
});

const evidenceOfFile = (f: string) => readJson<{ evidence: QEvidence[] }>(f).evidence;

// ----- the T7V trigger (sealed before any T7V work and before the selection) -----

export const runTrigger = (c: CutoffKey) => {
  assertCampaignAuthorized('t7v-trigger');

  const file = triggerFile(c);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: the ${c} trigger is decided (sealed)`);
  if (fs.existsSync(selectionFile(c))) throw new Error(`${c}: the selection exists (the trigger precedes it)`);
  for (const t of ['T0', 'T1', 'T1V'] as TrackId[]) requireSealedCommitted(qualificationFile(c, t), `${c} T7V trigger`);

  const ev = (t: TrackId) =>
    evidenceOfFile(qualificationFile(c, t))
      .filter((e) => e.track !== 'control')
      .map(sEvidenceOf);
  const d = t7vTrigger(ev('T0'), ev('T1'), ev('T1V'));
  const record = {
    kind: 'd1dp-campaign T7V trigger (fold-local, development-only)',
    cutoff: c,
    rule: 'PROTOCOL_R2.md §5 (revision 1 §5 unchanged): T7V runs iff a T1V member is Q1–Q7-qualified against the pre-trigger T0 reference with selection robust net ≥ 95 % of the reference’s AND a selection p90 D1 loss strictly below every Q1–Q7-qualified T1 member’s (or no T1 member qualifies); no reference → fail closed (no T7V)',
    inputs: Object.fromEntries(
      (['T0', 'T1', 'T1V'] as TrackId[]).map((t) => [
        t,
        { file: rel(qualificationFile(c, t)), sha256: sha256File(qualificationFile(c, t)) }
      ])
    ),
    preTriggerReference: d.reference,
    ...d,
    finished: new Date().toISOString()
  };

  seal(file, record, `T7V trigger ${c}`);
  return d;
};

// ----- selection (the precommitted rules, select.ts; the FINAL T0 reference) -----

export interface Subject {
  id: string;
  label: string;
  track: string;
  stratum: string;
  stage: string;
  lane: string;
  roles: string[];
  kind: 'selected' | 'control';
  cfg: Cfg;
}

export const t7vWorkComplete = (c: CutoffKey) => {
  const tr = readTrigger(c);

  if (!tr.run) return { complete: true, matching: false };

  const matching = roundStagesOf(c).some((s) => decisionsOf(c, s, 't7v').some((d) => d.t0.runs));
  const t7vQual = sealedCommitted(qualificationFile(c, 'T7V'));
  const matchQual = !matching || sealedCommitted(qualificationFile(c, 'T0', 'match'));

  return { complete: t7vQual && matchQual, matching };
};

// the selection record of a cutoff (PURE over its inputs: the qualification evidence by track and part, the sealed
// trigger, the files' identities) — runSelect adds the guards, reads the sealed files and seals the result
export interface SelectionInputs {
  c: CutoffKey;
  evidence: { track: TrackId; part: QPart; file: string; sha256: string; rows: QEvidence[] }[];
  trigger: { run: boolean; reason: string; reference: SEvidence | null; file: string; sha256: string };
}

export const selectionOf = (x: SelectionInputs) => {
  const { c, trigger } = x;
  const ofTrack = (t: TrackId, part: QPart = 'main') =>
    x.evidence
      .filter((e) => e.track === t && e.part === part)
      .flatMap((e) => e.rows)
      .filter((e) => e.track !== 'control');
  const t0File = x.evidence.find((e) => e.track === 'T0' && e.part === 'main');

  if (!t0File) throw new Error(`${c}: T0's qualification record is required (the matched reference)`);
  for (const t of unconditionalTracks)
    if (!x.evidence.some((e) => e.track === t && e.part === 'main'))
      throw new Error(`${c}: ${t}'s qualification record is missing`);
  if (trigger.run && !x.evidence.some((e) => e.track === 'T7V'))
    throw new Error(`${c}: T7V was triggered but its qualification is missing`);
  if (!trigger.run && x.evidence.some((e) => e.track === 'T7V' || e.part === 'match'))
    throw new Error(`${c}: T7V evidence without a fired trigger`);

  const nOrigE = t0File.rows.find((e) => e.pick === 'N/original');

  if (!nOrigE) throw new Error(`${c}: N/original's control evidence is missing`);

  const nOrig = sEvidenceOf(nOrigE);
  const t0Main = ofTrack('T0').map(sEvidenceOf);
  const t0All = [...t0Main, ...ofTrack('T0', 'match').map(sEvidenceOf)];
  const pre = t0Reference(t0Main);

  if ((pre?.id ?? null) !== (trigger.reference?.id ?? null))
    throw new Error(`${c}: the pre-trigger T0 reference differs from the sealed trigger's`);

  const ref = t0Reference(t0All);
  const tracks: Record<string, ReturnType<typeof selectTrack> & { members: number; qualified16: number }> = {};
  const selectable = trackIds.filter((t) => t !== 'T0' && (!isConditional(t) || trigger.run));

  for (const t of selectable) {
    const members = ofTrack(t).map(sEvidenceOf);

    tracks[t] = {
      ...selectTrack(members, t0All, nOrig),
      members: members.length,
      qualified16: members.filter((e) => e.qualified16).length
    };
  }

  const t0Sel = selectTrack(t0All, t0All, nOrig);
  // report-only: the same rules against the PRE-TRIGGER reference when the final one differs
  const preSensitivity =
    pre && ref && pre.id !== ref.id
      ? Object.fromEntries(
          selectable.map((t) => [t, primaryOf(ofTrack(t).map(sEvidenceOf), pre, nOrig).primary?.id ?? null])
        )
      : null;

  // the slice / catalog subjects: every track's primary and role holders (T0's included), the T0 references, N/original
  const byId = new Map<string, QEvidence>();

  for (const e of x.evidence.flatMap((f) => f.rows)) if (!byId.has(e.id) || e.track !== 'control') byId.set(e.id, e);

  const subjects = new Map<string, Subject>();
  const add = (id: string | null | undefined, role: string, kind: Subject['kind'] = 'selected') => {
    if (!id) return;

    const s = subjects.get(id);

    if (s) {
      if (!s.roles.includes(role)) s.roles.push(role);
      return;
    }

    const e = byId.get(id);

    if (!e) throw new Error(`${c}: subject ${id} (${role}) has no qualification evidence`);
    subjects.set(id, {
      id,
      label: e.label,
      track: e.track,
      stratum: e.stratum,
      stage: e.stage,
      lane: e.lane,
      roles: [role],
      kind,
      cfg: canonicalCfg(e.cfg)
    });
  };

  for (const [t, sel] of [...Object.entries(tracks), ['T0', t0Sel] as const]) {
    add(sel.primary.primary?.id, `primary ${t}`);
    for (const [role, e] of Object.entries(sel.roles)) add(e?.id, `role ${t}/${role}`);
  }
  add(ref?.id, 'T0 reference (final)');
  add(pre?.id, 'T0 reference (pre-trigger)');
  add(nOrigE.id, 'control N/original', 'control');

  const nl0 = t0File.rows.find((e) => e.pick === 'New L0');

  return {
    kind: 'd1dp-campaign selection',
    protocol: 'D1DP-C revision 2 (PROTOCOL_R2.md §10)',
    cutoff: c,
    qualification: x.evidence.map((e) => ({ track: e.track, part: e.part, file: e.file, sha256: e.sha256 })),
    trigger: { file: trigger.file, sha256: trigger.sha256, run: trigger.run, reason: trigger.reason },
    t0Reference: ref,
    t0ReferencePreTrigger: pre,
    t0ReferenceChanged: (pre?.id ?? null) !== (ref?.id ?? null),
    t0: { ...t0Sel, members: t0All.length, matchingMembers: t0All.length - t0Main.length },
    nOriginal: nOrig,
    tracks,
    primaries: Object.fromEntries(selectable.map((t) => [t, tracks[t]!.primary.primary?.id ?? null])),
    notRun: trackIds
      .filter((t) => isConditional(t) && !trigger.run)
      .map((t) => ({ track: t, reason: `not triggered at ${c}: ${trigger.reason}` })),
    sensitivityPreTriggerReference: preSensitivity,
    subjects: [...subjects.values()],
    newL0: nl0 ? sEvidenceOf(nl0) : null
  };
};

export const runSelect = (c: CutoffKey) => {
  assertCampaignAuthorized('select');

  const file = selectionFile(c);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const t of unconditionalTracks) requireSealedCommitted(qualificationFile(c, t), `select ${c}`);
  requireSealedCommitted(triggerFile(c), `select ${c} (the T7V decision precedes the selection)`);

  const trigger = readTrigger(c);
  const work = t7vWorkComplete(c);

  if (!work.complete)
    throw new Error(
      `select ${c}: the triggered T7V work (T7V qualification${work.matching ? ', T0 matching qualification' : ''}) is not sealed and committed`
    );

  const parts: [TrackId, QPart][] = [
    ...unconditionalTracks.map((t) => [t, 'main'] as [TrackId, QPart]),
    ...(trigger.run ? [['T7V', 'main'] as [TrackId, QPart]] : []),
    ...(work.matching ? [['T0', 'match'] as [TrackId, QPart]] : [])
  ];
  const record = selectionOf({
    c,
    evidence: parts.map(([t, part]) => {
      const f = qualificationFile(c, t, part);

      return { track: t, part, file: rel(f), sha256: sha256File(f), rows: evidenceOfFile(f) };
    }),
    trigger: {
      run: trigger.run,
      reason: trigger.reason,
      reference: trigger.reference,
      file: rel(triggerFile(c)),
      sha256: sha256File(triggerFile(c))
    }
  });

  seal(file, { ...record, finished: new Date().toISOString() }, `select ${c}`);
  return { tracks: Object.keys(record.tracks).length, primaries: record.primaries, t7v: trigger.run };
};

export const strataCount = () => campaignStructures().length;

// ----- the engineering pilot's qualification arm (Assignment 2; D19; engineering only; unchanged) -----

export const runPilotQualify = async (sourceJob: string, o: { resume: boolean }) => {
  const f = path.join(resultsDir, 'jobs', sourceJob, 'lanes-full.json');

  if (!fs.existsSync(f)) throw new Error(`${rel(f)}: run the source pilot job first`);

  const lanes = readJson<LaneResult[]>(f);
  const picks = lanes.flatMap((l) => l.shortlist.slice(0, 1).map((p) => ({ l, p }))).slice(0, 3);
  const members: QMember[] = [
    ...picks.map(({ l, p }) => ({
      label: `${l.key}#${p.pick}`,
      track: l.structure.split('/')[0]!,
      stratum: l.structure,
      stage: 'broad' as const,
      lane: l.key,
      pick: p.pick,
      replicate: l.replicate,
      cfg: p.cfg as unknown as Cfg
    })),
    ...controlsOf('C19')
  ];
  const maxFresh = members.length * perMember();

  return withOfficialJob({
    job: 'pilot-Q-D19',
    resume: o.resume,
    identity: definitionOf('pilot', {
      shape: 'Q-D19',
      source: sourceJob,
      members: members.map((m) => cfgId(m.cfg)),
      maxFresh
    }),
    door: 'D19',
    use: 'pilot',
    doorPurpose: 'engineering pilot Q-D19 (the qualification instrument end to end; never selection evidence)',
    maxFresh,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const q = await qualifyMembers(lab, members, 'C19');
      const out = {
        kind: 'd1dp-campaign engineering pilot: qualification arm (engineering only; no outcome reported)',
        members: members.length,
        requested: q.requested,
        perMember: perMember(),
        evidenceRows: q.evidence.length,
        gatesComputed: q.evidence.every((e) => Object.keys(e.p0.gates).length === 6),
        d1StatsComputed: q.evidence.every((e) => Number.isFinite(e.d1.select.p90) && Number.isFinite(e.d1.confirm.p90)),
        compute: lab.compute,
        wallSeconds: (Date.now() - t0) / 1000
      };

      fs.writeFileSync(path.join(ctx.job.dirs.results, 'pilot.json'), `${JSON.stringify(out, null, 1)}\n`);
      return out;
    }
  });
};

export { laneSpecsOf };
