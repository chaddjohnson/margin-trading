// gpu-phase13: ONE-ULP EMERGENCY BOUNDARY POOL DOORS — src/gpu-phase13/boundary.ts (Phase 11's two-symbol method)
// generalized to a D1-only pool of N books: a seeded synthetic pool fixture (fixtures.ts) is replayed on the CPU
// reference with seeded pool subjects whose EVERY book carries a policy; for each virtual position of each book, the
// resting level L_e(s) of its entry session (I = 0, after the fill bar) and of its next session (inside the base hold)
// is computed with the sealed level.ts from the position's own inputs; then one later minute of that session of the
// book's symbol gets its low at exactly L_e(s) ('at': the inclusive trigger), one double above ('above') or one double
// below ('below'). The modified histories form a new pool door, deterministic from the seed (every CPU reference
// worker rebuilds it identically). The GPU must equal the CPU bit for bit there (pool-parity.ts --pool-boundary).
import type { MarketSession } from '#types';
import { emergencyLevel, nextDown, nextUp } from '../d1-gdx-emergency-protection/level.ts';
import { secondsPerYear } from '../shared-margin-portfolio/strategy.ts';
import { baseFriction } from '../vg-d1-growth-joint/books.ts';
import { type PoolDoor, fixturePoolDoorOf } from '../d1-pools/door.ts';
import { runPoolCandidate } from '../d1-pools/evaluate.ts';
import { topologyOf } from '../d1-pools/topology.ts';
import { poolFixtureDoor } from './fixtures.ts';
import { randomPoolSubjects } from './poolSubjects.ts';

export const POOL_BOUNDARY_SUBJECTS = 8;
export const poolBoundaryLabel = (seed: number, n: number) => `POOL-BOUNDARY-${seed}-${n}`;
export type Variant = 'at' | 'above' | 'below';

export interface PoolTarget {
  subject: string;
  book: string;
  trade: number;
  eS: number;
  eRaw: number;
  session: number;
  bar: number;
  entrySession: boolean;
  tBps: number;
  level: number;
  variant: Variant;
  low: number;
}

const clone = (s: MarketSession): MarketSession => ({ ...s, bars: s.bars.map((b) => ({ ...b })) });

export const poolBoundaryPlan = (seed: number, n: number, sessions = 420) => {
  const base = poolFixtureDoor(seed, { n, sessions });
  const t = topologyOf(base.symbols);
  const hist: Record<string, MarketSession[]> = Object.fromEntries(
    base.symbols.map((s) => [s, base.sym[s]!.history.map(clone)])
  );
  const taken = new Set<string>();
  const targets: PoolTarget[] = [];
  const c = baseFriction.costBps;
  const rate = baseFriction.rate;

  for (const s of randomPoolSubjects(t, POOL_BOUNDARY_SUBJECTS, poolBoundaryLabel(seed, n), 'all')) {
    const x = runPoolCandidate(base, s.cand, {}, false, false, { cache: false });

    for (const vb of x.books) {
      const sym = vb.book.slice(3);
      const p = s.cand.emergency!.books[vb.book]!;
      const ds = base.sym[sym]!.ds;
      const hold = s.cand.d1[vb.book]!.maximumHoldDays;

      for (const tr of vb.trades) {
        if (tr.eS < 0) continue;

        const price = tr.eRaw * (1 + c / 10000);
        const shares = 100000 / price;

        for (const [s1, entrySession] of [
          [tr.eS, true],
          [tr.eS + 1, false]
        ] as const) {
          if (s1 >= ds.sessionCount) continue;
          if (!entrySession && (ds.sTime[s1]! - ds.sTime[tr.eS]!) / 86400 > hold) continue;

          const interest = 100000 * rate * ((ds.sTime[s1]! - ds.sTime[tr.eS]!) / secondsPerYear);
          const level = emergencyLevel({ shares, principal: 100000, interest, costBps: c }, p.tBps);
          const session = hist[sym]![s1]!;
          const first = entrySession ? tr.eK + 1 : 1;
          const variant = (['at', 'above', 'below'] as const)[targets.length % 3]!;
          const k = session.bars.findIndex((b, i) => i >= first && Math.min(b.open, b.close) > nextUp(level));

          if (k < 0 || taken.has(`${sym}|${s1}`)) continue;
          taken.add(`${sym}|${s1}`);

          const low = variant === 'at' ? level : variant === 'above' ? nextUp(level) : nextDown(level);

          session.bars[k]!.low = low;
          session.low = Math.min(...session.bars.map((b) => b.low));
          targets.push({
            subject: s.key,
            book: vb.book,
            trade: tr.id,
            eS: tr.eS,
            eRaw: tr.eRaw,
            session: s1,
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
  return { door: fixturePoolDoorOf(`gpup13-pool-boundary-${seed}-${n}`, hist, base.symbols), targets };
};

const cache = new Map<string, PoolDoor>();

export const poolBoundaryDoor = (seed: number, n: number, sessions = 420): PoolDoor => {
  const k = `${seed}|${n}|${sessions}`;

  if (!cache.has(k)) cache.set(k, poolBoundaryPlan(seed, n, sessions).door);
  return cache.get(k)!;
};
