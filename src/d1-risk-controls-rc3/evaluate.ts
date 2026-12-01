// The canonical record of one RC 3 evaluation (the counterpart of src/vg-l0-risk-families/evaluate.ts for RC 3): RC 3's
// pooled runner (src/d1-risk-controls-rc3/run.ts — RC 2's books for an RC 2-expressible book, the RC 3 book otherwise;
// Priority 3's Growth books, pool and compact record, unchanged). For an RC 2-expressible configuration the record is
// byte for byte src/vg-l0-risk-families/evaluate.ts's (same identity, same control summaries); a book with an RC 3
// control adds its RC 3 counters to its control summary. The GPU decode builds the same object (src/gpu-backend/batch.ts).
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { type EvalOptions, type Rec, recordOf } from '../vg-d1-growth-joint/evaluate.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import { type DRec, type RcLite, riskInputsOf } from '../vg-l0-risk-families/evaluate.ts';
import type { RcLog3 } from './book.ts';
import { type RiskConfig3, canonicalConfig3, canonicalRc3Part } from './config.ts';
import { evaluateWithControls3, runWithControls3 } from './run.ts';

export type D1BookId = 'D1:GDX' | 'D1:VGT';

export interface Rc3Lite {
  declineExits: number;
  earlyExits: number;
  earlyGapExits: number;
  reentryArms: number;
  reentryBlockedSessions: number;
  reentryBlockedMinutes: number;
}

export type RcLiteAny = RcLite & { rc3?: Rc3Lite };
export type SRec3 = Rec & { rc: Partial<Record<D1BookId, RcLiteAny>> };
export type DRec3 = SRec3 & { risk: DRec['risk'] };

export const lite3 = (l: RcLog3, rc3: boolean): RcLiteAny => {
  const base: RcLite = {
    virtualTrades: l.trades.length,
    protective: l.summary.protectiveExits,
    protectiveGap: l.summary.protectiveGapExits,
    entryDay: l.summary.entryDayExits ?? 0,
    maximumHold: l.summary.maximumHoldExits,
    adaptive: l.summary.adaptiveExtensions,
    episodes: l.summary.episodes,
    blocks: l.summary.blocks,
    blockedSessions: l.summary.blockedSessions
  };

  return rc3
    ? {
        ...base,
        rc3: {
          declineExits: l.summary.declineExits ?? 0,
          earlyExits: l.summary.earlyExits ?? 0,
          earlyGapExits: l.summary.earlyGapExits ?? 0,
          reentryArms: l.summary.reentryArms ?? 0,
          reentryBlockedSessions: l.summary.reentryBlockedSessions ?? 0,
          reentryBlockedMinutes: l.summary.reentryBlockedMinutes ?? 0
        }
      }
    : base;
};

export const hasRc3Book = (controls: RiskConfig3 | RiskConfig2 | null, b: D1BookId) =>
  canonicalRc3Part(canonicalConfig3(controls)?.books[b] as never) !== null;

export const evaluate3 = (
  door: Door,
  quad: Quad,
  controls: RiskConfig3 | RiskConfig2 | null,
  o: EvalOptions
): SRec3 => {
  const { rec, risk } = evaluateWithControls3(door, quad, controls, o);
  const rc: SRec3['rc'] = {};

  for (const [b, l] of Object.entries(risk.books))
    rc[b as D1BookId] = lite3(l as RcLog3, hasRc3Book(controls, b as D1BookId));
  return { ...rec, rc };
};

export const evaluateDetail3 = (
  door: Door,
  quad: Quad,
  controls: RiskConfig3 | RiskConfig2 | null,
  o: EvalOptions
): DRec3 => {
  const x = runWithControls3(door, quad, controls, o, true, false);
  const rec = recordOf(door, quad, x, o);
  const base = evaluate3(door, quad, controls, o);

  if (base.net !== rec.net || base.dd !== rec.dd || base.signature !== rec.signature)
    throw new Error('the detailed replay differs from the search record');
  return { ...base, risk: riskInputsOf(door, x, rec) };
};
