// gpu-phase12 (a copy of src/gpu-phase11/boundary.ts with this study's seeds and label): ONE-ULP BOUNDARY DOORS for the emergency stop. A seeded adversarial fixture
// (src/gpu-phase5/fixtures.ts) is replayed on the CPU reference with seeded subjects and per-book policies; for each
// virtual position of an ON book, the resting level L_e(s) of its entry session (I = 0, after the fill bar) and of its
// next session (the stop is active there: calendar age ≤ the base hold ≤ H(s)) is computed with the sealed level.ts
// from the position's own inputs (q = $100,000 ÷ (raw × (1 + c)), C, I(s), c); then ONE later minute of that session
// gets its low set to exactly L_e(s) ('at': inclusive trigger), to the next double above it ('above': no trigger by
// that low) or to the next double below it ('below'). The modified histories form a new two-symbol door (deterministic
// from the seed: every CPU reference worker rebuilds the identical door). Positions are fixed before the modification
// (it only touches sessions from the entry on), so the computed level is exactly the one the engine evaluates there.
// The GPU must reproduce the CPU bit for bit on these doors (parity.ts --boundary <seed>); the census
// (tools/gpu-phase12/boundary-census.ts) shows the exact-level hits.
import type { MarketSession } from '#types';
import { type Door, fixtureDoorOf } from '../vg-d1-growth-joint/data.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import { fixtureDoor } from '../gpu-phase5/fixtures.ts';
import { emergencyLevel, nextDown, nextUp } from '../d1-gdx-emergency-protection/level.ts';
import { secondsPerYear } from '../shared-margin-portfolio/strategy.ts';
import { baseFriction } from '../vg-d1-growth-joint/books.ts';
import { runWithEmergency } from '../d1-emergency/evaluate.ts';
import { emergencyOf, randomSubjects } from './subjects.ts';

export const BOUNDARY_SUBJECTS = 12;
export const boundaryLabel = (seed: number) => `BOUNDARY-${seed}`;
export type Variant = 'at' | 'above' | 'below';

export interface Target {
  subject: string;
  book: 'D1:GDX' | 'D1:VGT';
  trade: number;
  eS: number; // the position's entry session and raw entry fill on the base fixture (its identity on the boundary door)
  eRaw: number;
  session: number;
  date: string;
  bar: number;
  entrySession: boolean;
  tBps: number;
  level: number;
  variant: Variant;
  low: number;
}

const clone = (s: MarketSession): MarketSession => ({ ...s, bars: s.bars.map((b) => ({ ...b })) });

export const boundaryPlan = (seed: number, sessions = 420) => {
  const base = fixtureDoor(seed, sessions);
  const hist = { GDX: base.sym.GDX.history.map(clone), VGT: base.sym.VGT.history.map(clone) };
  const taken = new Set<string>();
  const targets: Target[] = [];
  const c = baseFriction.costBps;
  const rate = baseFriction.rate;

  for (const s of randomSubjects(BOUNDARY_SUBJECTS, boundaryLabel(seed))) {
    const em = emergencyOf('both', s.key, boundaryLabel(seed))!;
    const x = runWithEmergency(base, s.quad, s.controls, em, vOptions, false, false, { cache: false });

    for (const vb of x.books.filter((b) => b.book === 'D1:GDX' || b.book === 'D1:VGT')) {
      const book = vb.book as 'D1:GDX' | 'D1:VGT';
      const sym = book === 'D1:GDX' ? 'GDX' : 'VGT';
      const p = em.books[book]!;
      const ds = base.sym[sym].ds;
      const hold = s.quad.d1[sym].maximumHoldDays;

      for (const t of vb.trades) {
        if (t.eS < 0) continue;

        const price = t.eRaw * (1 + c / 10000);
        const shares = 100000 / price;

        for (const [s1, entrySession] of [
          [t.eS, true],
          [t.eS + 1, false]
        ] as const) {
          if (s1 >= ds.sessionCount) continue;
          if (!entrySession && (ds.sTime[s1]! - ds.sTime[t.eS]!) / 86400 > hold) continue;

          const interest = 100000 * rate * ((ds.sTime[s1]! - ds.sTime[t.eS]!) / secondsPerYear);
          const level = emergencyLevel({ shares, principal: 100000, interest, costBps: c }, p.tBps);
          const session = hist[sym][s1]!;
          const first = entrySession ? t.eK + 1 : 1;
          const variant = (['at', 'above', 'below'] as const)[targets.length % 3]!;
          const k = session.bars.findIndex((b, i) => i >= first && Math.min(b.open, b.close) > nextUp(level));

          if (k < 0 || taken.has(`${sym}|${s1}`)) continue;
          taken.add(`${sym}|${s1}`);

          const low = variant === 'at' ? level : variant === 'above' ? nextUp(level) : nextDown(level);

          session.bars[k]!.low = low;
          session.low = Math.min(...session.bars.map((b) => b.low));
          targets.push({
            subject: s.key,
            book,
            trade: t.id,
            eS: t.eS,
            eRaw: t.eRaw,
            session: s1,
            date: session.date,
            bar: k,
            entrySession,
            tBps: p.tBps,
            level,
            variant,
            low
          });
        }
      }
    }
  }
  return { door: fixtureDoorOf(`gpup12-boundary-${seed}`, hist), targets };
};

const cache = new Map<string, Door>();

export const boundaryDoor = (seed: number, sessions = 420): Door => {
  const k = `${seed}|${sessions}`;

  if (!cache.has(k)) cache.set(k, boundaryPlan(seed, sessions).door);
  return cache.get(k)!;
};
