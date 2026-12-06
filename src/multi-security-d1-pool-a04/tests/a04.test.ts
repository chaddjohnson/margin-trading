// MSD1-A04 targeted tests of the frozen plan (no official evaluation; no market data: the starting rows come from A03's
// sealed selection and A01's frozen candidates, the job map from the door pins' session counts). They check the protocol's
// numbers (PROTOCOL.md §3, §4, §7) and the arm construction the official jobs use.
// Run: GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a04/tests/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidateId, canonicalCandidate } from '../../d1-pools/config.ts';
import { A04_CAP_GRID } from '../../d1-hold-cap/domain.ts';
import { assertWithinCap } from '../../multi-security-d1-pool-a02/pools.ts';
import { CEILING_EVALUATIONS, GRID } from '../context.ts';
import { armsOf, capOfArm, referenceRows, startRows, withCap } from '../population.ts';
import { armManifest, budgetOf, jobMap } from '../plan.ts';
import { foldArms, singleRule } from '../stages.ts';

const rows = startRows();
const refs = referenceRows();

test('the cap grid is the brief’s: OFF plus 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 calendar days', () => {
  assert.deepEqual([...GRID], [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]);
  assert.deepEqual([...GRID], [...A04_CAP_GRID]);
});

test('the starting population: 112 primary + 96 selected rows, 208 unique configurations, 21 one-book references', () => {
  assert.equal(rows.length, 208);
  assert.equal(rows.filter((r) => r.role === 'primary').length, 112);
  assert.equal(rows.filter((r) => r.role === 'selected').length, 96);
  assert.equal(new Set(rows.map((r) => r.id)).size, 208);
  assert.equal(new Set(rows.map((r) => r.pool)).size, 112);
  assert.equal(refs.length, 21);
  assert.ok(refs.every((r) => r.size === 1));
  for (const r of [...rows, ...refs]) {
    assert.ok(r.size >= 1 && r.size <= 5, `${r.row}: ${r.size} books`);
    assert.equal(new Set(r.members.map((m) => m.symbol)).size, r.size, `${r.row}: distinct symbols`);
    assert.equal(candidateId(r.candidate), r.id, `${r.row}: the OFF candidate is A03's configuration`);
  }
});

test('arms per row: OFF + 10 common + 10 single per book (k ≥ 2); 9,478 labelled + 231 reference = 9,709 unique', () => {
  let labelled = 0;

  for (const r of rows) {
    const a = armsOf(r);

    assert.equal(a.length, 1 + 10 + (r.size > 1 ? 10 * r.size : 0), r.row);
    labelled += a.length;
  }
  assert.equal(labelled, 9478);
  assert.equal(
    refs.reduce((n, r) => n + armsOf(r).length, 0),
    231
  );
  const m = armManifest();

  assert.equal(m.counts.labelledArms, 9478);
  assert.equal(m.counts.referenceArms, 231);
  assert.equal(m.counts.uniqueArms, 9709);
});

test('OFF is byte-identical to A03’s candidate (no cap key); common caps every book; single caps exactly one', () => {
  for (const r of rows.filter((x) => x.size >= 2).slice(0, 40)) {
    const a = armsOf(r);
    const off = a[0]!;

    assert.equal(off.arm, 'OFF');
    assert.equal(off.cap, null);
    assert.equal(JSON.stringify(off.candidate), JSON.stringify(canonicalCandidate(r.candidate)));
    assert.ok(!('cap' in off.candidate), `${r.row}: OFF serializes no cap`);
    assert.equal(off.id, r.id);
    for (const x of a.filter((y) => y.kind === 'common')) {
      assert.deepEqual(Object.keys(x.cap!.books).sort(), [...r.bookIds].sort());
      assert.ok(Object.values(x.cap!.books).every((b) => b.mode === 'on' && b.days === x.days));
    }
    for (const x of a.filter((y) => y.kind === 'single')) {
      assert.deepEqual(Object.keys(x.cap!.books), [x.book]);
      assert.equal((x.cap!.books[x.book!] as { days?: number }).days, x.days);
    }
    // explicit every-book OFF canonicalizes to the OFF candidate
    const explicitOff = withCap(r.candidate, {
      version: 1,
      books: Object.fromEntries(r.bookIds.map((b) => [b, { mode: 'off' as const }]))
    } as never);

    assert.equal(candidateId(explicitOff), r.id);
  }
});

test('a cap on a book outside the topology, a sixth book and a non-integer or out-of-domain duration are refused', () => {
  const r = rows.find((x) => x.size === 5)!;

  assert.throws(() => capOfArm(r.bookIds, 'single', 'D1:SPY', 30));
  assert.throws(() => capOfArm(r.bookIds, 'common', null, 0));
  assert.throws(() => capOfArm(r.bookIds, 'common', null, 3651));
  assert.throws(() => capOfArm(r.bookIds, 'common', null, 7.5));
  assert.throws(() => assertWithinCap({ symbols: ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT'] }));
});

test('fold arms: OFF and the ten common caps (the same N at every cutoff)', () => {
  const a = foldArms(rows[0]!.topology);

  assert.equal(a.length, 11);
  assert.equal(a[0]!.cap, null);
  assert.deepEqual(
    a.slice(1).map((x) => x.days),
    [...GRID]
  );
});

test('the frozen single-book rule: the best centre-risk-qualified duration by net, then drawdown, then shorter, then id; none qualified = a shortfall', () => {
  const c = (days: number, net: number, dd: number, qualified = true) => ({ days, id: `x${days}`, net, dd, qualified });

  assert.equal(singleRule([c(5, 100, 9), c(10, 120, 9), c(15, 120, 8), c(20, 500, 1, false)]).chosen!.days, 15);
  assert.equal(singleRule([c(30, 120, 8), c(10, 120, 8)]).chosen!.days, 10);
  const none = singleRule([c(5, 100, 9, false)]);

  assert.equal(none.chosen, null);
  assert.match(none.shortfall!, /no backfill/);
});

test('the budget: 494 jobs, planned upper bound 3,318,790 ≤ the 4,000,000 ceiling', () => {
  const m = jobMap();
  const b = budgetOf(m);

  assert.equal(CEILING_EVALUATIONS, 4_000_000);
  assert.equal(m.jobs.length, 494);
  assert.equal(b.plannedUpperBound, 3_318_790);
  assert.ok(b.fits);
});
