// Grid, identities and the liquidation-level arithmetic (PROTOCOL.md §2.1, §3; brief §10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPECTED_ROWS,
  N_SESSIONS,
  R_BPS,
  T_BPS,
  canonicalPolicy,
  effectiveKey,
  grid,
  logicalId,
  neighbours,
  policyErrors,
  rowById
} from '../policy.ts';
import { emergencyLevel, liqAt, lossFraction, nextDown, nextUp, triggers } from '../level.ts';

test('the grid has exactly 4,239 logical rows with the brief’s family counts and values', () => {
  const g = grid();
  const by = (f: string) => g.filter((r) => r.family === f).length;

  assert.equal(g.length, EXPECTED_ROWS);
  assert.deepEqual([by('BASE'), by('NONE'), by('STAB'), by('REC'), by('AND'), by('OR')], [1, 13, 130, 195, 1950, 1950]);
  assert.deepEqual(T_BPS, [700, 725, 750, 775, 800, 825, 850, 875, 900, 925, 950, 975, 1000]);
  assert.deepEqual(N_SESSIONS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(R_BPS, [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800]);
  assert.equal(new Set(g.map((r) => r.id)).size, g.length);
  assert.equal(new Set(g.map((r) => r.effective)).size, g.length);
  assert.equal(new Set(g.map((r) => r.effectiveHash)).size, g.length);
  g.forEach((r, i) => assert.equal(r.index, i));
  assert.equal(g[0]!.id, 'BASE');
  assert.equal(rowById('E-T0800-AND-n03-r0250').policy!.rBps, 250);
  // exact quarter-point / half-point representation: integers only
  for (const r of g) for (const v of [r.tBps, r.n, r.rBps]) assert.ok(v === null || Number.isInteger(v));
  assert.equal(g.filter((r) => r.tBps === 800).length, 1 + 10 + 15 + 150 + 150);
});

test('inactive family parameters never alter the identity (and are refused in a policy)', () => {
  assert.deepEqual(policyErrors({ family: 'NONE', tBps: 800, n: 3 }), ['n is not a parameter of NONE']);
  assert.deepEqual(policyErrors({ family: 'STAB', tBps: 800, n: 3, rBps: 100 }), ['rBps is not a parameter of STAB']);
  assert.ok(policyErrors({ family: 'AND', tBps: 800, n: 3 }).length > 0);
  assert.ok(policyErrors({ family: 'XYZ', tBps: 800 }).length > 0);
  assert.ok(policyErrors({ family: 'NONE', tBps: 8.5 }).length > 0);
  assert.equal(effectiveKey({ family: 'REC', rBps: 250, tBps: 800 }), '{"family":"REC","tBps":800,"rBps":250}');
  assert.equal(logicalId(canonicalPolicy({ family: 'OR', tBps: 725, n: 10, rBps: 800 })), 'E-T0725-OR-n10-r0800');
  assert.equal(effectiveKey(null), 'OFF');
});

test('grid neighbours: ±1 steps alone and jointly, with truncation at the edges', () => {
  const mid = neighbours(rowById('E-T0800-AND-n05-r0400'));

  assert.equal(mid.single.length, 6);
  assert.equal(mid.joint.length, 26 - 6);
  assert.equal(mid.truncated, 0);

  const corner = neighbours(rowById('E-T0700-AND-n01-r0100'));

  assert.equal(corner.single.length, 3);
  assert.equal(corner.single.length + corner.joint.length + corner.truncated, 26);
  assert.equal(neighbours(rowById('E-T1000-NONE')).single.length, 1);
  assert.equal(neighbours(rowById('BASE')).single.length, 0);
});

// an independent reconstruction of the liquidation net (ShadowBook.open / close arithmetic)
const lotOf = (raw: number, days: number, costBps = 5, rate = 0.11) => {
  const entry = raw * (1 + costBps / 10000);
  const shares = 100_000 / entry;
  const interest = 100_000 * rate * ((days * 86400) / (365 * 86400));

  return { shares, principal: 100_000, interest, costBps };
};

test('the liquidation-equivalent loss equals an independent reconstruction (costs both sides, interest, $100k)', () => {
  const x = lotOf(82.94, 8);
  const p = 69.75254;
  const proceeds = x.shares * (p * (1 - 5 / 10000));
  const expected = proceeds - 100_000 - x.interest;

  assert.equal(liqAt(x, p), expected);
  assert.ok(Math.abs(lossFraction(x, p) + expected / 100_000) < 1e-15);
  // a sale at the entry raw price loses both costs (and the interest), measured from entry — not from any peak
  const flat = lotOf(100, 0);

  assert.ok(Math.abs(-liqAt(flat, 100) - 100_000 * (1 - (1 - 0.0005) / (1 + 0.0005))) < 1e-6);
  assert.equal(lossFraction(lotOf(100, 0), 120), 0);
});

test('the resting level is the largest double with the inclusive trigger; equality and neighbours', () => {
  for (const t of T_BPS)
    for (const days of [0, 1, 3, 13, 28]) {
      const x = lotOf(50 + t / 37, days);
      const L = emergencyLevel(x, t);

      assert.ok(triggers(x, L, t), `trigger at the level (T ${t}, ${days} d)`);
      assert.ok(!triggers(x, nextUp(L), t), `no trigger one ulp above (T ${t}, ${days} d)`);
      assert.ok(triggers(x, nextDown(L), t));
      assert.ok(-liqAt(x, L) * 10000 >= t * 100_000);
      assert.ok(Math.abs(lossFraction(x, L) - t / 10000) < 1e-12);
    }
});

test('the level rises as interest accrues and falls with a deeper threshold; quarter points differ', () => {
  const l0 = emergencyLevel(lotOf(80, 0), 800);
  const l13 = emergencyLevel(lotOf(80, 13), 800);
  const l28 = emergencyLevel(lotOf(80, 28), 800);

  assert.ok(l0 < l13 && l13 < l28);
  assert.ok(emergencyLevel(lotOf(80, 5), 800) > emergencyLevel(lotOf(80, 5), 825));
  // entry session (I = 0): L = e × (1 + c)/(1 − c) × (1 − T)
  assert.ok(Math.abs(l0 - (80 * 1.0005 * 0.92) / 0.9995) < 1e-9);
});
