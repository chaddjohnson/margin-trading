// The campaign's fold stages after the searches (PROTOCOL.md §7–§11), every one GUARDED by the launch authorization
// (Assignment 3) except the engineering pilot's qualification arm:
//   refine-plan --cutoff C --track T   the refinement seeds of every stratum: ≤ 3 shortlisted members of every
//                                      independent lane of the stratum at the cutoff (in pick order, de-duplicated) +
//                                      2 focus seeds (the two highest-centre-net feasible rung-3 fits of the stratum,
//                                      distinct); sealed results/refine-plan/<C>-<T>.json (no evaluation)
//   qualify --cutoff C --track T       the track's members (every lane's shortlist at the cutoff: broad, refine and, at
//                                      C24, informed) and the controls (N/original; New L0 literal at C24) through the
//                                      qualification instrument in ONE official job; sealed results/qualification/<C>-<T>.json
//   select --cutoff C                  the precommitted rules (select.ts) over the sealed qualification records of every
//                                      track at the cutoff; the T7V decision (PROTOCOL.md §5); sealed results/selection/<C>.json
// Every record is written once (refuses to overwrite) and must be committed before the next stage opens a door.
import fs from 'node:fs';
import path from 'node:path';
import { type CutoffKey, resultsDir } from './context.ts';
import { type Cfg, cfgId, decode, encode, genomeOfPhenotype, cfgDistance } from './space.ts';
import { readJson, rel, seal } from './records.ts';
import {
  assertCampaignAuthorized,
  definitionOf,
  laneSpecsOf,
  newL0,
  nOriginalCfg,
  searchJobName,
  withOfficialJob
} from './stages.ts';
import { type QEvidence, type QMember, perMember, qualifyMembers } from './qualify.ts';
import { type SEvidence, primaryOf, q7, selectTrack, t0Reference } from './select.ts';
import { type TrackId, strataOfTrack, trackIds } from './tracks.ts';
import type { LaneResult, Seed } from './search.ts';

const doorOf = (c: CutoffKey) =>
  ({ C19: 'D19', C21: 'D21', C23: 'D23', C24: 'D24' }) as const satisfies Record<CutoffKey, string>;
export const refinePlanFile = (c: CutoffKey, t: TrackId) => path.join(resultsDir, 'refine-plan', `${c}-${t}.json`);
export const qualificationFile = (c: CutoffKey, t: TrackId) => path.join(resultsDir, 'qualification', `${c}-${t}.json`);
export const selectionRecordFile = (c: CutoffKey) => path.join(resultsDir, 'selection', `${c}.json`);

// every completed search job's lane results of a track and kind at a cutoff (results/jobs/<job>/lanes.json)
export const lanesOf = (c: CutoffKey, t: TrackId, kind: 'broad' | 'refine' | 'informed'): LaneResult[] => {
  const dir = path.join(resultsDir, 'jobs');

  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((j) => j.startsWith(`${searchJobName(c, t, kind, '')}`))
    .sort()
    .flatMap((j) => {
      const f = path.join(dir, j, 'lanes.json');

      if (!fs.existsSync(path.join(dir, j, 'complete.json'))) throw new Error(`job ${j} is not complete`);
      return fs.existsSync(f) ? readJson<{ lanes: LaneResult[] }>(f).lanes : [];
    });
};

export const refinePlan = (c: CutoffKey, t: TrackId) => {
  assertCampaignAuthorized();

  const broad = lanesOf(c, t, 'broad');
  const strata: Record<string, Seed[]> = {};

  for (const st of strataOfTrack(t)) {
    const lanes = broad.filter((l) => l.structure === st.id);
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

      if (!cfg || focus.some((f) => cfgDistance(f.cfg as unknown as Cfg, cfg) < 0.05)) continue;
      focus.push({ label: `focus ${x.lane.key} ${x.id}`, cfg, focus: true });
    }
    strata[st.id] = [...seeds, ...focus];
  }
  seal(
    refinePlanFile(c, t),
    { kind: 'd1dp-campaign refinement plan', cutoff: c, track: t, broadLanes: broad.length, strata },
    `refine-plan ${c} ${t}`
  );
  return strata;
};

export const refineSeedsOf = (c: CutoffKey, t: TrackId) => {
  const f = refinePlanFile(c, t);

  if (!fs.existsSync(f)) throw new Error(`${rel(f)} does not exist: run refine-plan first`);

  const plan = readJson<{ strata: Record<string, Seed[]> }>(f).strata;

  return (st: string) => (plan[st] ?? []).map((s) => ({ ...s, cfg: decode(encode(s.cfg)) }));
};

// ----- qualification -----

const membersOf = (c: CutoffKey, t: TrackId): QMember[] => {
  const out = new Map<string, QMember>();
  const kinds = c === 'C24' ? (['broad', 'refine', 'informed'] as const) : (['broad', 'refine'] as const);

  for (const kind of kinds)
    for (const l of lanesOf(c, t, kind))
      for (const p of l.shortlist) {
        const cfg = p.cfg as unknown as Cfg;
        const id = cfgId(cfg);

        if (!out.has(id))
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

const controlsOf = (c: CutoffKey): QMember[] => {
  const n = nOriginalCfg();
  const out: QMember[] = [
    {
      label: 'control N/original',
      track: 'control',
      stratum: 'control',
      stage: 'control',
      lane: 'control',
      pick: 'N/original',
      replicate: 0,
      cfg: n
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
      cfg: decode(genomeOfPhenotype(newL0.quad, null), 'fine', newL0.quad.g.VGT)
    });
  return out;
};

export const sealedForm = (e: QEvidence) => {
  const risk = e.risk as QEvidence['risk'] & { rows?: unknown[]; rowsKept?: number };

  return { ...e, risk: { ...risk, rows: undefined, rowsKept: risk.rows ? risk.rows.length : risk.rowsKept } };
};

export const runQualify = async (c: CutoffKey, t: TrackId, resume: boolean) => {
  assertCampaignAuthorized();

  const members = [...membersOf(c, t), ...controlsOf(c)];
  const maxFresh = members.length * perMember();

  return withOfficialJob({
    job: `qualify-${c}-${t}`,
    resume,
    identity: definitionOf('qualify', { cutoff: c, track: t, members: members.map((m) => cfgId(m.cfg)), maxFresh }),
    door: doorOf(c)[c],
    use: 'training',
    doorPurpose: `qualification ${c} ${t}`,
    maxFresh,
    body: async (lab) => {
      const q = await qualifyMembers(lab, members, c);

      seal(
        qualificationFile(c, t),
        {
          kind: 'd1dp-campaign qualification',
          cutoff: c,
          track: t,
          requested: q.requested,
          evidence: q.evidence.map(sealedForm)
        },
        `qualify ${c} ${t}`
      );
      return { members: members.length, requested: q.requested };
    }
  });
};

// ----- selection -----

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

export const runSelect = (c: CutoffKey) => {
  assertCampaignAuthorized();

  const byTrack = new Map<TrackId, SEvidence[]>();
  let nOrig: SEvidence | null = null;

  for (const t of trackIds) {
    const f = qualificationFile(c, t);

    if (!fs.existsSync(f)) continue;

    const ev = readJson<{ evidence: QEvidence[] }>(f).evidence;

    byTrack.set(t, ev.filter((e) => e.track !== 'control').map(sEvidenceOf));
    nOrig ??= ev.filter((e) => e.pick === 'N/original').map(sEvidenceOf)[0] ?? null;
  }
  if (!byTrack.has('T0')) throw new Error(`${c}: T0's qualification record is required (the matched reference)`);
  if (!nOrig) throw new Error(`${c}: N/original's control evidence is missing`);

  const t0 = byTrack.get('T0')!;
  const ref = t0Reference(t0);
  const tracks = Object.fromEntries(
    [...byTrack.entries()].filter(([t]) => t !== 'T0').map(([t, ev]) => [t, selectTrack(ev, t0, nOrig!)])
  );
  // T7V (PROTOCOL.md §5): a T1V member Q1–Q7-qualified, ≥ 95 % of the T0 reference's selection robust net, with a selection
  // p90 D1 loss below every Q1–Q7-qualified T1 member's
  const t1v = (byTrack.get('T1V') ?? []).filter(
    (e) => e.qualified16 && q7(e, ref) && ref && e.selectRobust >= 0.95 * ref.selectRobust
  );
  const t1Best = Math.min(
    Infinity,
    ...(byTrack.get('T1') ?? []).filter((e) => e.qualified16 && q7(e, ref)).map((e) => e.selectP90D1)
  );
  const t7v = t1v.some((e) => e.selectP90D1 < t1Best);

  seal(
    selectionRecordFile(c),
    {
      kind: 'd1dp-campaign selection',
      cutoff: c,
      t0Reference: ref,
      t0Primary: ref ? (primaryOf(t0, ref, nOrig, 0.95).primary?.id ?? null) : null,
      nOriginal: nOrig,
      tracks,
      t7v: {
        run: t7v,
        rule: 'PROTOCOL.md §5',
        t1vCandidates: t1v.map((e) => e.id),
        t1BestSelectP90D1: Number.isFinite(t1Best) ? t1Best : null
      }
    },
    `select ${c}`
  );
  return { tracks: Object.keys(tracks).length, t7v };
};

// ----- the engineering pilot's qualification arm (Assignment 2; D19; engineering only) -----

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
