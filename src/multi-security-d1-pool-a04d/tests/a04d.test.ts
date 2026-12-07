// MSD1-A04D targeted tests of the frozen plan (no official evaluation; no market data: the starting rows come from A03's
// sealed selection and A01's frozen candidates, the job map from the door pins' session counts). They check the protocol's
// numbers, the COPX exclusion and the five-book limit, and the arm construction the official jobs use.
// Run: GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a04d/tests/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { candidateErrors, candidateId, canonicalCandidate } from '../../d1-pools/config.ts';
import { A04D_COOLDOWN_GRID } from '../../d1-cap-cooldown/domain.ts';
import { armsOf } from '../../multi-security-d1-pool-a04/population.ts';
import { CAP_GRID, CD_GRID, CEILING_EVALUATIONS, CHRONO_CAPS, DENYLIST, FOLD_DOORS, POOL_COUNTS } from '../context.ts';
import { admitSymbolsA04D, armsOfRowD, chronoArms, commonChronoArms, poolsA04D, rowsA04D, subsetOfRow } from '../population.ts';
import { armManifestA04D, budgetOfA04D, foldConfigsOf, jobMapA04D } from '../plan.ts';
import { assertA04DDoor } from '../doors.ts';
import { foldParts } from '../stages.ts';
import { poolDomainOfA04D } from '../jobs.ts';
import { poolDomainCount } from '../../d1-pools/genome.ts';

const rows = rowsA04D();

test('the grids are the brief’s: caps 5/15/30/60 days, cooldowns 1/2/3/5/10 sessions, chronology caps = the S1 caps', () => {
  assert.deepEqual([...CAP_GRID], [5, 15, 30, 60]);
  assert.deepEqual([...CD_GRID], [1, 2, 3, 5, 10]);
  assert.deepEqual([...CD_GRID], [...A04D_COOLDOWN_GRID]);
  assert.deepEqual([...CHRONO_CAPS], [5, 15, 30, 60]);
  assert.equal(CEILING_EVALUATIONS, 2_000_000);
});

test('the universe: 56 COPX-free pools (15 / 20 / 15 / 6), 112 starting rows, no COPX anywhere', () => {
  const P = poolsA04D();

  assert.equal(P.length, 56);
  for (const [k, n] of Object.entries(POOL_COUNTS)) assert.equal(P.filter((p) => p.size === Number(k)).length, n);
  assert.ok(P.every((p) => p.size >= 2 && p.size <= 5));
  assert.ok(P.every((p) => !p.symbols.includes('COPX')));
  assert.equal(rows.length, 112);
  assert.equal(rows.filter((r) => r.role === 'primary').length, 56);
  assert.equal(rows.filter((r) => r.role === 'selected').length, 56);
  assert.equal(new Set(rows.map((r) => r.id)).size, 112);
  assert.ok(rows.every((r) => !r.copx && r.members.every((m) => m.symbol !== 'COPX')));
  assert.deepEqual([...DENYLIST], ['COPX']);
});

test('admission refuses COPX, a sixth book, a duplicate and an unknown symbol before any door', () => {
  assert.throws(() => admitSymbolsA04D(['COPX', 'DE']), /COPX is excluded/);
  assert.throws(() => admitSymbolsA04D(['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']), /6 books/);
  assert.throws(() => admitSymbolsA04D(['DE', 'DE']), /duplicate/);
  assert.throws(() => admitSymbolsA04D(['DE', 'SPY']), /not an eligible symbol/);
  assert.deepEqual(admitSymbolsA04D(['DE', 'DIS', 'GDX', 'ITB', 'VGT']), ['DE', 'DIS', 'GDX', 'ITB', 'VGT']);
  assert.throws(() => assertA04DDoor('FULL'), /only D19, D21, D23 and D24/);
  assert.throws(() => assertA04DDoor('D25'), /only D19, D21, D23 and D24/);
  for (const d of FOLD_DOORS) assert.equal(assertA04DDoor(d), d);
});

test('arms per row: OFF + 24 B arms + 5 cooldowns each, B = 4 common + 4 per book; 11,440 arms, all unique', () => {
  let n = 0;
  const ids = new Set<string>();

  for (const r of rows) {
    const a = armsOfRowD(r);

    assert.equal(a.length, 1 + (4 + 4 * r.size) * 6, r.row);
    assert.equal(a.filter((x) => x.cls === 'A').length, 1);
    assert.equal(a.filter((x) => x.cls === 'B').length, 4 + 4 * r.size);
    assert.equal(a.filter((x) => x.cls === 'C').length, 5 * (4 + 4 * r.size));
    n += a.length;
    for (const x of a) ids.add(x.id);
  }
  assert.equal(n, 11_440);
  assert.equal(ids.size, 11_440);

  const m = armManifestA04D();

  assert.equal(m.counts.arms, 11_440);
  assert.equal(m.counts.uniqueArms, 11_440);
  assert.equal(m.counts.armsA, 112);
});

test('A is A03’s candidate byte-identically; every B arm is A04’s arm of the same label; every C arm is its B arm plus a cooldown on exactly the capped books', () => {
  for (const r of rows) {
    const a = armsOfRowD(r);
    const a04 = new Map(armsOf(r).map((x) => [x.arm, x]));
    const off = a[0]!;

    assert.equal(off.arm, 'OFF');
    assert.equal(off.cap, null);
    assert.equal(off.cd, null);
    assert.equal(JSON.stringify(off.candidate), JSON.stringify(canonicalCandidate(r.candidate)));
    assert.ok(!('cap' in off.candidate) && !('cooldown' in off.candidate));
    assert.equal(off.id, r.id);
    for (const x of a.filter((y) => y.cls === 'B')) {
      const y = a04.get(x.arm);

      assert.ok(y, `${r.row} ${x.arm}: not an A04 arm`);
      assert.equal(x.id, y!.id, `${r.row} ${x.arm}`);
      assert.equal(JSON.stringify(x.candidate), JSON.stringify(y!.candidate));
      assert.ok(!('cooldown' in x.candidate));
    }
    for (const x of a.filter((y) => y.cls === 'C')) {
      const b = a.find((y) => y.arm === x.base)!;

      assert.equal(x.arm, `${b.arm}+cd:${x.cooldown}`);
      assert.deepEqual(x.cap, b.cap);
      assert.deepEqual(Object.keys(x.cd!.books).sort(), Object.keys(x.cap!.books).sort());
      assert.ok(Object.values(x.cd!.books).every((v) => v.mode === 'on' && v.sessions === x.cooldown));
      assert.deepEqual(candidateErrors(x.candidate), []);
      assert.equal(candidateId(x.candidate), x.id);
    }
  }
});

test('a cooldown without a cap on its book is refused (the contract: the cooldown requires the cap)', () => {
  const r = rows.find((x) => x.size === 2)!;
  const e = candidateErrors({
    ...r.candidate,
    cooldown: { version: 1, books: { [r.bookIds[0]!]: { mode: 'on', sessions: 3 } } }
  });

  assert.ok(e.some((x) => /cap/.test(x)), e.join('; '));
  assert.throws(() => canonicalCandidate({ ...r.candidate, cooldown: { version: 1, books: { [r.bookIds[0]!]: { mode: 'on', sessions: 3 } } } } as never));
});

test('the instrumented subset is by construction (stratum rotation), 642 items per arm, 1,120 instruments', () => {
  let n = 0;

  for (const r of rows) {
    const s = subsetOfRow(r);
    const labels = new Set(armsOfRowD(r).map((a) => a.arm));

    assert.ok(s.arms.every((x) => labels.has(x)), r.row);
    assert.equal(s.arms.length, r.role === 'primary' ? 13 : 7, r.row);
    assert.ok(s.arms.includes('OFF'));
    n += s.arms.length;
  }
  assert.equal(n, 56 * 13 + 56 * 7);
  assert.equal(n, 1_120);

  const m = armManifestA04D();

  assert.ok(m.rows.every((r) => r.instrumentItemsPerArm === 642));
  // every cap value is instrumented as a common cap in every size stratum
  for (const k of [2, 3, 4, 5]) {
    const commons = new Set(rows.filter((r) => r.size === k).map((r) => subsetOfRow(r).common));

    assert.deepEqual([...commons].sort((a, b) => a - b), [5, 15, 30, 60], `size ${k}`);
  }
});

test('chronology arms: OFF + (4 common + 4 per book) × 6 (the S1 matrix); the flat-start and plain-D1 sets are OFF + 4 common × 6', () => {
  const r = rows.find((x) => x.size === 3)!;

  assert.equal(chronoArms(r.candidate, r.bookIds).length, 1 + (4 + 4 * 3) * 6);
  assert.deepEqual(chronoArms(r.candidate, r.bookIds).map((a) => a.id), armsOfRowD(r).map((a) => a.id));
  assert.equal(commonChronoArms(r.candidate, r.bookIds).length, 1 + 4 * 6);
});

test('fold doors: D19 trains C19; D21 trains C21 and slices C19; D23 trains C23 and slices C21; D24 slices C23', () => {
  assert.deepEqual(foldParts('D19'), { training: ['C19'], slice: [] });
  assert.deepEqual(foldParts('D21'), { training: ['C21'], slice: ['C19'] });
  assert.deepEqual(foldParts('D23'), { training: ['C23'], slice: ['C21'] });
  assert.deepEqual(foldParts('D24'), { training: [], slice: ['C23'] });
  for (const p of poolsA04D().slice(0, 6))
    for (const cut of ['C19', 'C21', 'C23'] as const) {
      const cs = foldConfigsOf(p.key, cut);

      assert.equal(cs[0]!.bank, 'fold primaries');
      assert.ok(cs.every((c) => c.members.every((m) => m.symbol !== 'COPX')));
    }
});

test('the reachable domain reaches every arm’s cap and cooldown; its count is finite', () => {
  const r = rows.find((x) => x.size === 5)!;
  const d = poolDomainOfA04D(r.topology, r.members);

  assert.ok(d.cap && d.cooldown);
  assert.ok(Object.values(d.cooldown!.books).every((b) => b.mode === 'search' && b.allowOff && b.sessions.join() === '1,2,3,5,10'));
  assert.ok(poolDomainCount(d) > 0n);
});

test('the job map: 56 S1 + 3 P0-DET + 4 × 56 fold jobs, no COPX job; the planned upper bound fits the 2,000,000 ceiling', () => {
  const m = jobMapA04D();

  assert.equal(m.jobs.filter((j) => j.stage === 'S1').length, 56);
  assert.equal(m.jobs.filter((j) => j.stage === 'P0-DET').length, 3);
  for (const s of ['F19', 'F21', 'F23', 'F24']) assert.equal(m.jobs.filter((j) => j.stage === s).length, 56);
  assert.ok(m.jobs.every((j) => !j.key.includes('COPX') && !j.job.includes('COPX')));
  assert.ok(m.jobs.every((j) => j.books <= 5));

  const b = budgetOfA04D(m);

  assert.ok(b.fits, `${b.plannedUpperBound}`);
  assert.ok(b.plannedUpperBound <= 2_000_000);
});
