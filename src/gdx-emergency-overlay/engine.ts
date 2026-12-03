// One pooled replay of a base configuration with (or without) the D1·GDX emergency overlay — the supported CPU engine
// path of N/emergency for Strategy Lab and `npm run manual-eval`. It implements NO trading rule:
//
//   overlay OFF  → src/vg-l0-risk-metrics/engine.ts replay (RC 2 runWithControls2 on Priority 3's books and pool +
//                  recordOf): the existing path of N/original, called unchanged;
//   overlay ON   → the sealed study's assembly (src/d1-gdx-emergency-protection/run.ts booksOfRow: D1·VGT on RC 2's runner,
//                  Growth·VGT on Priority 3's, D1·GDX on runD1BookEmergency) + Priority 3's unchanged runPool and recordOf,
//                  with exactly the pool options of the risk-metrics replay (detail, every minute-mark change).
//
// Supported (anything else is refused, fail closed): the L0 pool's fixed economics — one exclusive $100,000 slot, the
// virtual book's $100,000 notional (funded lot = its virtual trade at the same principal), fractional shares, 5 bps per
// side, 11% simple calendar-day interest, `stop` fills without slippage, harmonized D1 arming, funding from the first
// session, no blackouts, no explicit tie order — and Growth·GDX disabled. The emergency threshold is evaluated on the
// position's own modeled principal (lot.investment), never on a hard-coded dollar amount.
import { booksOfRow, clearFixedBooks } from '../d1-gdx-emergency-protection/run.ts';
import type { EmergencyVBook } from '../d1-gdx-emergency-protection/book.ts';
import type { Subject as StudySubject } from '../d1-gdx-emergency-protection/context.ts';
import type { ExecutionPurpose } from '../gpu-backend/purpose.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import { type EvalOptions, datasetsOf, poolOptionsOf, recordOf } from '../vg-d1-growth-joint/evaluate.ts';
import { runPool } from '../vg-d1-growth-joint/pool.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import { type Replay, type Subject, replay as rc2Replay } from '../vg-l0-risk-metrics/engine.ts';
import { requireOverlayCpuPurpose } from './capability.ts';
import { type EmergencyOverlay, OverlayError, canonicalOverlay } from './overlay.ts';

export interface OverlaySubject {
  base: Subject; // the base configuration (quad, RC 2 controls), exactly as its sealed records define it
  overlay: EmergencyOverlay | null; // null = OFF
}

export interface OverlayReplay extends Replay {
  overlay: EmergencyOverlay | null;
  gdx: EmergencyVBook | null; // the D1·GDX book with its emergency log (ON only)
  purpose: ExecutionPurpose;
}

const SUPPORTED_OPTION_KEYS = ['enabled', 'boundaries', 'd1Arm'];

// Why an overlaid replay cannot run with these options and this base (empty = supported).
export const supportErrors = (base: Subject, o: EvalOptions): string[] => {
  const e: string[] = [];

  for (const k of Object.keys(o))
    if (!SUPPORTED_OPTION_KEYS.includes(k))
      e.push(
        k === 'friction'
          ? 'friction overrides (costs, interest, stop fill, slippage) are not supported: the overlay is adopted with 5 bps per side, 11% simple interest and stop fills only'
          : k === 'wholeShares'
            ? 'whole shares are not supported: a funded lot must equal its virtual trade’s $100,000 principal'
            : `the option "${k}" is not supported with the emergency overlay`
      );
  if (o.d1Arm !== undefined && o.d1Arm !== 'harmonized') e.push('only harmonized D1 arming is supported');
  if (o.enabled?.['G:GDX'] !== false) e.push('Growth·GDX must stay disabled ({ enabled: { "G:GDX": false } })');
  if (o.enabled?.['D1:GDX'] === false) e.push('the overlay needs the D1·GDX book (it is disabled)');
  if (base.quad.first !== 'D1') e.push('the same-instant priority must be D1 first');
  return e;
};

export const overlayReplay = (
  door: Door,
  subject: OverlaySubject,
  run: { purpose: string; options?: EvalOptions; boundaries?: string[] }
): OverlayReplay => {
  const purpose = requireOverlayCpuPurpose(run.purpose);
  const options = run.options ?? vOptions;
  const boundaries = run.boundaries ?? [];

  if (subject.overlay === null)
    return { ...rc2Replay(door, subject.base, options, boundaries), overlay: null, gdx: null, purpose };

  const overlay = canonicalOverlay(subject.overlay);
  const o: EvalOptions = { ...options, ...(boundaries.length ? { boundaries } : {}) };
  const errors = supportErrors(subject.base, o);

  if (errors.length) throw new OverlayError(`unsupported combination: ${errors.join('; ')}`);

  // the study's assembly reads only quad and controls of its subject
  const s = {
    id: 'overlay',
    cfg: null,
    quad: subject.base.quad,
    controls: subject.base.controls
  } as unknown as StudySubject;

  clearFixedBooks(); // the study keeps the unchanged books per door in a module cache: never carried across replays
  try {
    const { books, gdx } = booksOfRow(door, s, overlay.policy, o);
    const result = runPool(datasetsOf(door), books, subject.base.quad.first, {
      ...poolOptionsOf(door, o, true),
      recordMarks: true,
      endIndex: door.sessions - 1
    });
    const rec = recordOf(door, subject.base.quad, { books, result }, o);

    return { door, subject: subject.base, options: o, books, result, rec, overlay, gdx, purpose };
  } finally {
    clearFixedBooks();
  }
};
