// MSD1-A03 P0-EQ (PROTOCOL.md §8.1): the one-book equivalence of the A03 pipeline with A01's sealed C24 evidence. A
// one-book Phase 12 pool of a frozen candidate, evaluated with A01's OWN neighbourhood rows (A01 seed labels), must
// reproduce the sealed centre, envelope, selection and confirmation statistics, the confirmation envelope p90s and the
// Q1–Q6 gates: exactly for cent values, within a relative 1e-9 for unrounded envelope values (A02's tolerance).
import { type Role, frozenCandidates } from './candidates.ts';
import type { ConfigEvidence } from './evidence.ts';
import type { ConfigPlan } from './stages.ts';

// ----- P0-EQ: the one-book equivalence with A01's sealed C24 evidence (exact for cents; relative 1e-9 for envelopes) -----

export const rel9 = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
export const a01Check = (p: ConfigPlan, e: ConfigEvidence) => {
  const [sym, role] = p.key.split(':') as [string, Role];
  const f = frozenCandidates().find((x) => x.symbol === sym && x.role === role)!;
  const t = f.training;
  const checks: Record<string, boolean> = {
    centreNet: e.centre.net === t.centreNet,
    centreDd: e.centre.dd === t.centreDd,
    lots: e.centre.lots === t.lots,
    envelope: (
      ['bankedDdLiquidation', 'principalLossLiquidation', 'bankedDdMarked', 'principalLossMarked'] as const
    ).every((k) => rel9(e.envelope[k], t.centreEnvelope[k])),
    selection:
      e.select.robust === t.selection.robust &&
      e.select.median === t.selection.median &&
      e.select.p10 === t.selection.p10 &&
      e.select.p90Dd === t.selection.p90Dd,
    confirmation:
      e.confirm.robust === t.confirmation.robust &&
      e.confirm.median === t.confirmation.median &&
      e.confirm.p10 === t.confirmation.p10 &&
      e.confirm.p90Dd === t.confirmation.p90Dd &&
      rel9(e.confirmP10Unrounded, t.confirmation.p10Unrounded),
    confirmationEnvelopeP90:
      rel9(e.confirmEnvelopeP90.principalLossLiq, t.confirmationEnvelopeP90.principalLossLiq) &&
      rel9(e.confirmEnvelopeP90.bankedDdLiq, t.confirmationEnvelopeP90.bankedDdLiq) &&
      rel9(e.confirmEnvelopeP90.markedDd, t.confirmationEnvelopeP90.markedDd),
    gates: Object.keys(f.gates).every((g) => e.gates[g as keyof typeof e.gates] === f.gates[g]),
    qualified: e.qualified === f.qualified
  };

  return { frozenId: f.id, label: f.label, checks, pass: Object.values(checks).every(Boolean) };
};
