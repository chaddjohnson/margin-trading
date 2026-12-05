// MSD1-A03 evidence of one configuration (PROTOCOL.md §6–§7): the centre (risk envelope), the 10 bps stress (Q5), the
// joint selection families (2 × 128, ranking only) and the independent confirmation families (3 × 128, qualification
// only), pooled with unique identities (Priority 3's nbStats: robust = ½ median + ½ p10, linear quantiles; cents), and the
// verdict Q1–Q6 — the pilot EXP arm's Q1–Q5 exactly as A01 (src/vg-l0-risk-envelope-pilot/qualify.ts verdictOf with A01's
// policy re-40-25-25@1.0.0, the unrounded confirmation p90 of each gated metric and the unrounded confirmation p10) and
// the POOL Q6: every member book funded at least once at the centre (token participation labelled, never a veto). Every
// figure is the actual pooled replay; standalone sums are never used.
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { pooledStats } from '../vg-l0-risk-families/qualify.ts';
import {
  type ArmVerdict,
  type GateName,
  gateNames,
  verdictOf as p0Verdict
} from '../vg-l0-risk-envelope-pilot/qualify.ts';
import { arms as pilotArms } from '../vg-l0-risk-envelope-pilot/context.ts';
import { type EnvNb, envNbStats } from '../vg-l0-risk-envelope-pilot/fitness.ts';
import { armPolicy } from '../multi-security-d1-pool/context.ts';
import { policyTailOf } from '../multi-security-d1-pool/qualify.ts';
import type { Envelope } from '../gpu-backend/batch.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import { type PoolCandidate, type PoolEvalOptions, candidateId } from '../d1-pools/config.ts';
import type { PoolRec } from '../d1-pools/evaluate.ts';
import type { FamilyDraws } from './instrument.ts';
import { C0, baseOptions, ceiling, stress10, tokenShare } from './context.ts';

export type { GateName };
export { gateNames };

// a pool record as the Lab delivers it (risk envelope on every item of the instrument)
export type PRec = PoolRec & { error?: string; envelope?: Envelope };

export interface Item {
  pool: PoolCandidate;
  options: PoolEvalOptions;
  risk: true;
  detail?: boolean;
}

// the instrument's items of one configuration, in a fixed order: centre, 10 bps, then every family's draws in order
export const instrumentItems = (centre: PoolCandidate, fams: readonly FamilyDraws[]): Item[] => [
  { pool: centre, options: baseOptions, risk: true },
  { pool: centre, options: stress10, risk: true },
  ...fams.flatMap((f) => f.draws.map((d) => ({ pool: d.candidate, options: baseOptions, risk: true as const })))
];

const envOf = (r: PRec, where: string) => checkEnvelope(r.envelope, where);

export const participationOf = (centre: PRec) => {
  const books = Object.keys(centre.books);
  const totalPd = books.reduce((a, b) => a + centre.books[b]!.principalDays, 0);
  const totalBooked = books.reduce((a, b) => a + centre.books[b]!.booked, 0);

  return Object.fromEntries(
    books.map((b) => {
      const x = centre.books[b]!;
      const pdShare = totalPd > 0 ? x.principalDays / totalPd : 0;

      return [
        b,
        {
          lots: x.lots,
          booked: x.booked,
          bookedShareOfPooledBooked: totalBooked !== 0 ? Math.round((x.booked / totalBooked) * 1e4) / 1e4 : null,
          principalDays: x.principalDays,
          principalDaysShare: Math.round(pdShare * 1e4) / 1e4,
          decisions: x.decisions,
          granted: x.granted,
          refused: x.refused,
          wins: x.wins,
          losses: x.losses,
          open: x.open,
          status: x.lots === 0 ? 'unfunded' : pdShare < tokenShare ? 'token' : 'funded'
        }
      ];
    })
  );
};

// the pool Q6 on top of the pilot's Q1–Q5 (as A01's verdictOfArm did with its own Q6)
export const poolVerdict = (
  centre: PRec,
  confirm: { nb: ReturnType<typeof pooledStats>['nb']; recs: PRec[] },
  s10: PRec,
  p10: number,
  arm: Parameters<typeof p0Verdict>[0] = armPolicy('D')
): ArmVerdict => {
  const v = p0Verdict(arm, centre as never, confirm as never, s10 as never, p10);
  const ids = Object.keys(centre.books ?? {});
  const allFunded = !centre.error && ids.length > 0 && ids.every((b) => centre.books[b]!.lots > 0);
  const gates = { ...v.gates, Q6: allFunded };
  const failed = gateNames.filter((k) => !gates[k]);
  const unfunded = ids.filter((b) => !(centre.books[b]!.lots > 0));
  const reasons = [
    ...v.reasons.filter((r) => !r.startsWith('Q6')),
    ...(allFunded ? [] : [`Q6 unfunded member(s): ${unfunded.join(', ')}`])
  ];

  return { gates, qualified: failed.length === 0, failed, severity: v.severity, reasons };
};

const compactCentre = (r: PRec) => ({
  net: r.net,
  realized: r.realized,
  unrealized: r.unrealized,
  dd: r.dd,
  ddPeakT: r.ddPeakT,
  ddTroughT: r.ddTroughT,
  ddDaily: r.ddDaily,
  lots: r.lots,
  wins: r.wins,
  losses: r.losses,
  lossSum: r.lossSum,
  worstLoss: r.worstLoss,
  largestWin: r.largestWin,
  interest: r.interest,
  costs: r.costs,
  sessionsHeld: r.sessionsHeld,
  sessions: r.sessions,
  timeInMarket: r.sessions ? Math.round((r.sessionsHeld / r.sessions) * 1e4) / 1e4 : null,
  peakPrincipal: r.peakPrincipal,
  years: r.years,
  topEpisode: r.topEpisode,
  topEpisodeShare: r.topEpisodeShare,
  episodes: r.episodes,
  signature: r.signature,
  funded: r.funded,
  books: r.books,
  virtual: r.virtual
});

const envP90 = (e: EnvNb) => ({
  markedDd: e.markedDd.p90,
  principalLossLiq: e.principalLoss.liquidation.p90,
  bankedDdLiq: e.bankedDd.liquidation.p90,
  principalLossMarked: e.principalLoss.marked.p90,
  bankedDdMarked: e.bankedDd.marked.p90
});

export const evidenceOf = (centreCandidate: PoolCandidate, fams: readonly FamilyDraws[], recs: readonly PRec[]) => {
  let at = 0;
  const centre = recs[at++]!;
  const s10 = recs[at++]!;
  const famRecs = fams.map((f) => f.draws.map(() => recs[at++]!));

  if (at !== recs.length) throw new Error(`evidence: ${recs.length} records for ${at} items`);
  if (centre.error) throw new Error(`the centre failed: ${centre.error}`);
  if (centre.id !== candidateId(centreCandidate))
    throw new Error(`the centre record ${centre.id} is not ${candidateId(centreCandidate)}`);

  const pooled = (role: 'select' | 'confirm') =>
    pooledStats(
      centre as never,
      fams
        .map((f, i) => ({ f, recs: famRecs[i]! }))
        .filter((x) => x.f.role === role)
        .map((x) => ({ draws: x.f.draws.map((d) => ({ id: d.id, clipped: d.clipped })), recs: x.recs as never }))
    );
  const select = pooled('select');
  const confirm = pooled('confirm');
  const confirmRecs = confirm.recs as unknown as PRec[];
  const p10 = quantile(
    confirmRecs.map((r) => (r.error ? -C0 : r.net)).sort((a, b) => a - b),
    0.1
  );
  const v = poolVerdict(centre, { nb: confirm.nb, recs: confirmRecs }, s10, p10);
  const s35 = poolVerdict(centre, { nb: confirm.nb, recs: confirmRecs }, s10, p10, pilotArms.CTRL);
  const famStat = (role: 'select' | 'confirm') => {
    const xs = fams.filter((f) => f.role === role);

    return {
      drawn: xs.reduce((a, f) => a + f.drawn, 0),
      evaluated: xs.reduce((a, f) => a + f.draws.length, 0),
      unique: role === 'select' ? select.unique : confirm.unique,
      invalid: xs.reduce((a, f) => a + f.invalid, 0),
      duplicates: xs.reduce((a, f) => a + f.duplicates, 0)
    };
  };
  const selectEnv = envNbStats(select.recs as never);
  const confirmEnv = envNbStats(confirm.recs as never);
  const s10env = envOf(s10, '10 bps');

  return {
    centre: compactCentre(centre),
    envelope: envOf(centre, 'centre'),
    participation: participationOf(centre),
    s10: { net: s10.net, dd: s10.dd, lots: s10.lots, envelope: s10env },
    select: select.nb,
    selectTail: select.tail,
    selectDraws: famStat('select'),
    selectEnvelopeP90: envP90(selectEnv),
    confirm: confirm.nb,
    confirmTail: confirm.tail,
    confirmDraws: famStat('confirm'),
    confirmEnvelopeP90: envP90(confirmEnv),
    confirmP10Unrounded: p10,
    gates: v.gates,
    qualified: v.qualified,
    failed: v.failed,
    severity: v.severity,
    reasons: v.reasons,
    secondary35: {
      policy: `${pilotArms.CTRL.policy.id}@${pilotArms.CTRL.policy.version}`,
      gates: s35.gates,
      qualified: s35.qualified,
      failed: s35.failed
    },
    policyTail: { select: policyTailOf(select.recs as never), confirm: policyTailOf(confirm.recs as never) },
    ceiling
  };
};

export type ConfigEvidence = ReturnType<typeof evidenceOf>;
