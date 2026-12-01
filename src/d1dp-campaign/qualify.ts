// The campaign's qualification (PROTOCOL.md §9): P5-NS's instrument (src/vg-l0-n-successor/qualify.ts) unchanged in
// every evaluation it requests — the detailed centre, the centre, the frozen stresses (Assignment 3's five + P5-NS's two
// report-only), the causal removals, SELECTION 2 × 128 (ranking only) and CONFIRMATION 3 × 128 (qualification only) —
// over the CAMPAIGN genome's neighbourhood instrument (src/d1dp-campaign/space.ts: Study 8's N1 radii, the control
// radii, the RC 3 / T1V radii; categorical genes fixed), common random numbers across every member of a cutoff (labels
// ('select' | 'confirm', rep, cutoff) in the campaign's seed namespace: never the track, the stratum or the lane), on the
// GPU, with the risk envelope AND the per-book (D1-only) risk outputs requested on EVERY evaluation.
//
//   Q1  centre net > 0
//   Q2  centre marked DD ≤ $35,000
//   Q3  confirmation p90 marked DD (Priority 3's cent-rounded statistic) ≤ $35,000
//   Q4  confirmation p10 net (cents) > 0
//   Q5  at 10 bps per side: net > 0 and marked DD ≤ $35,000
//   Q6  a D1 book and Growth·VGT both funded at the centre
//   (Q7 — confirmation p90 worst funded-D1 principal loss ≤ the matched T0 reference's — is applied by select.ts, which
//   knows the matched T0 reference of the same cutoff.)
// D1 statistics (report and Q7 / selection inputs): the centre's worst funded-D1 liquidation principal loss and its
// selection / confirmation neighbourhood statistics (src/d1dp-campaign/fitness.ts d1NbStats: a neighbour without a funded
// D1 lot counts 0 and is counted; a failed neighbour +∞).
import type { EvalOptions, Rec } from '../vg-d1-growth-joint/evaluate.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import {
  compact,
  enabledOf,
  fidelity,
  participationOf,
  pooledStats,
  removalsOf
} from '../vg-l0-risk-families/qualify.ts';
import type { CompactRec } from '../vg-l0-risk-families/qualify.ts';
import type { DRec, SRec } from '../vg-l0-full-joint/evaluate.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { type ArmVerdict, verdictOf } from '../vg-l0-risk-envelope-pilot/qualify.ts';
import { stresses } from '../vg-l0-n-successor/qualify.ts';
import type { D1Risk } from '../d1-risk-controls-rc3/risk.ts';
import { P0 } from './lanes.ts';
import { economics } from './context.ts';
import { type D1Nb, d1NbStats, d1RiskOf } from './fitness.ts';
import { type Cfg, cfgId, classKeyOf, mechPatternOf, neighbourhood } from './space.ts';

export { stresses };

export interface QMember {
  label: string; // e.g. C19/broad/T1/GDX/clamp/R201#1 profit
  track: string;
  stratum: string;
  stage: 'broad' | 'refine' | 'informed' | 'control';
  lane: string;
  pick: string;
  replicate: number;
  cfg: Cfg;
}

export interface QEvidence {
  label: string;
  id: string;
  track: string;
  stratum: string;
  stage: QMember['stage'];
  lane: string;
  pick: string;
  replicate: number;
  cfg: Cfg;
  classKey: string;
  mechanisms: string;
  centre: SRec;
  risk: DRec['risk'];
  select: ReturnType<typeof pooledStats>['nb'];
  confirm: ReturnType<typeof pooledStats>['nb'];
  selectRobust: number; // ½ median + ½ p10 of the selection neighbours' net (Priority 3's nbStats)
  confirmRobust: number;
  d1: { centre: D1Risk; select: D1Nb; confirm: D1Nb };
  stress: Record<string, CompactRec & { d1Loss: number | null }>;
  removal: Record<string, CompactRec>;
  p0: ArmVerdict; // Q1–Q6
  qualified16: boolean; // Q1–Q6 all pass
  participation: ReturnType<typeof participationOf>;
  confirmP10Unrounded: number;
  draws: { select: { drawn: number; unique: number }; confirm: { drawn: number; unique: number } };
}

export const famOf = (name: string, labels: (string | number)[]) => ({
  name,
  n: fidelity.n,
  labels,
  scope: 'joint' as const,
  scale: 1
});
export const drawsOf = (cfg: Cfg, f: ReturnType<typeof famOf>) =>
  neighbourhood(cfg, f).map((p) => ({ cfg: p.cfg, clipped: p.clipped, id: p.id }));
export { fidelity };

export const perMember = () =>
  2 +
  Object.keys(stresses).length +
  Object.keys(removalsOf(enabledOf(vOptions))).length +
  (fidelity.selectReps + fidelity.confirmReps) * fidelity.n;

export const qualifyMembers = async (
  lab: EvalLab,
  members: readonly QMember[],
  cutoff: string
): Promise<{ evidence: QEvidence[]; requested: number }> => {
  type Draw = { cfg: Cfg; clipped: number; id: string };
  const plans = members.map((m) => {
    const fams: Record<string, Draw[]> = {};

    for (let rep = 1; rep <= fidelity.selectReps; rep++)
      fams[`select${rep}`] = drawsOf(m.cfg, famOf('select', ['select', rep, cutoff]));
    for (let rep = 1; rep <= fidelity.confirmReps; rep++)
      fams[`confirm${rep}`] = drawsOf(m.cfg, famOf('confirm', ['confirm', rep, cutoff]));

    const singles: Record<string, EvalOptions> = { centre: vOptions };

    for (const [name, f] of Object.entries(stresses)) singles[`stress:${name}`] = { ...vOptions, friction: { ...f } };
    for (const [name, drop] of Object.entries(removalsOf(enabledOf(vOptions))))
      singles[`removal:${name}`] = {
        ...vOptions,
        enabled: { ...vOptions.enabled, ...Object.fromEntries(drop.map((b) => [b, false])) }
      };
    return { m, fams, singles };
  });
  const items: { cfg: Cfg; options: EvalOptions; detail?: boolean; risk: true; d1Risk: true }[] = [];

  for (const p of plans) {
    items.push({ cfg: p.m.cfg, options: vOptions, detail: true, risk: true, d1Risk: true });
    for (const o of Object.values(p.singles)) items.push({ cfg: p.m.cfg, options: o, risk: true, d1Risk: true });
    for (const f of Object.values(p.fams))
      for (const x of f) items.push({ cfg: x.cfg, options: vOptions, risk: true, d1Risk: true });
  }

  lab.stage = `qualify ${cutoff}: ${members.length} members, ${items.length} evaluations`;

  const recs = await lab.evalMany<SRec>(items, `qualify ${cutoff}`);
  let at = 0;
  const out: QEvidence[] = [];

  for (const p of plans) {
    const detail = recs[at++]! as DRec;
    const singles: Record<string, SRec> = {};

    for (const k of Object.keys(p.singles)) singles[k] = recs[at++]!;

    const famRecs: Record<string, SRec[]> = {};

    for (const [k, f] of Object.entries(p.fams)) famRecs[k] = f.map(() => recs[at++]!);

    const centre = singles.centre!;

    if (centre.net !== detail.net || centre.signature !== detail.signature)
      throw new Error(`${p.m.label}: detailed centre differs`);

    const pooled = (prefix: string) =>
      pooledStats(
        centre,
        Object.keys(p.fams)
          .filter((k) => k.startsWith(prefix))
          .map((k) => ({ draws: p.fams[k]!, recs: famRecs[k]! }))
      );
    const select = pooled('select');
    const confirm = pooled('confirm');
    const stress: QEvidence['stress'] = {};
    const removal: QEvidence['removal'] = {};

    for (const [k, r] of Object.entries(singles)) {
      if (k.startsWith('stress:'))
        stress[k.slice(7)] = { ...compact(r), d1Loss: d1RiskOf(r, `${p.m.label} ${k}`).principalLossLiquidation };
      if (k.startsWith('removal:')) removal[k.slice(8)] = compact(r);
    }

    const s10 = singles['stress:cost 10 bps']!;
    const p10 = quantile(
      confirm.recs.map((r) => (r.error ? -economics.budget : r.net)).sort((a, b) => a - b),
      0.1
    );
    const v = verdictOf(P0, centre, { nb: confirm.nb, recs: confirm.recs }, s10, p10);

    out.push({
      label: p.m.label,
      id: cfgId(p.m.cfg),
      track: p.m.track,
      stratum: p.m.stratum,
      stage: p.m.stage,
      lane: p.m.lane,
      pick: p.m.pick,
      replicate: p.m.replicate,
      cfg: p.m.cfg,
      classKey: classKeyOf(p.m.cfg),
      mechanisms: mechPatternOf(p.m.cfg),
      centre,
      risk: detail.risk,
      select: select.nb,
      confirm: confirm.nb,
      selectRobust: select.nb.robust,
      confirmRobust: confirm.nb.robust,
      d1: {
        centre: d1RiskOf(centre, `${p.m.label} centre`),
        select: d1NbStats(select.recs),
        confirm: d1NbStats(confirm.recs)
      },
      stress,
      removal,
      p0: v,
      qualified16: v.qualified,
      participation: participationOf(centre, enabledOf(vOptions)),
      confirmP10Unrounded: p10,
      draws: {
        select: { drawn: select.drawn, unique: select.unique },
        confirm: { drawn: confirm.drawn, unique: confirm.unique }
      }
    });
  }

  return { evidence: out, requested: items.length };
};

// the per-book participation diagnostics of a member (PROTOCOL.md §9.4, report-only): funded lots, wins, losses, booked
// net, principal-days and decisions / refusals per book from the centre record; the D1 tails from d1Risk and the
// detailed record's MAE per book
export const participationRows = (e: QEvidence) => {
  const r = e.centre as Rec;

  return Object.fromEntries(
    (['D1:GDX', 'D1:VGT', 'G:VGT'] as const).map((b) => [
      b,
      {
        lots: r.books[b].lots,
        wins: r.books[b].wins,
        losses: r.books[b].losses,
        booked: r.books[b].booked,
        principalDays: r.books[b].principalDays,
        decisions: r.books[b].decisions,
        granted: r.books[b].granted,
        refused: r.books[b].refused,
        worstPrincipalLossLiq: e.d1.centre.byBook[b].principalLossLiquidation,
        worstMae: (e.risk as { maeByBook?: Record<string, number> } | undefined)?.maeByBook?.[b] ?? null
      }
    ])
  );
};
