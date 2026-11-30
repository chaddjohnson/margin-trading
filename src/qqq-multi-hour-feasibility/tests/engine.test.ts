// Engine tests on synthetic sessions with known outcomes (no market data): exit resolution on the scheduled clock,
// missing minutes and tolerance, the closing print, cross-session advance and financing nights, path extremes, barrier
// first passage (ambiguous bars, gaps, strict penetration), the causal event detectors and the bootstrap.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPanel } from '../data.ts';
import { breakouts, dipsCrossSession, dipsSameSession } from '../events.ts';
import { CENSOR, FP, NEXIT, NLEV, TOUCH, netReturn, newObs, observe } from '../outcomes.ts';
import { SPEC, exitNames, signedBin, signedBinName } from '../spec.ts';
import { WeekSums, makeBootstrap } from '../stats.ts';
import { dates, flat, session } from './fixtures.ts';

const E = (name: string) => exitNames.indexOf(name as (typeof exitNames)[number]);
const obs1 = (p: ReturnType<typeof buildPanel>, s: number, k: number) => {
  const o = newObs(1);

  observe(p, s, k, o, 0);
  return o;
};

describe('qqq-multi-hour-feasibility: exits on the scheduled trading clock', () => {
  const d0 = flat(
    dates[0]!,
    100,
    [
      { k: 60, o: 101, h: 101, l: 101, c: 101 },
      { k: 78, o: 102, h: 102, l: 102, c: 102 }
    ],
    [75, 76, 77, ...Array.from({ length: 11 }, (_, i) => 200 + i)],
    100.5
  );
  const d1 = flat(
    dates[1]!,
    100,
    [
      { k: 0, o: 99, h: 99, l: 99, c: 99 },
      { k: 30, o: 103, h: 103, l: 103, c: 103 }
    ],
    [],
    104
  );
  const p = buildPanel([d0, d1]);

  it('enters at the open of the anchor minute and exits h scheduled minutes later', () => {
    const o = obs1(p, 0, 15);

    assert.equal(o.entryPrice[0], 100);
    assert.equal(o.ret[E('h15')], 0); // bar 30
    assert.ok(Math.abs(o.ret[E('h60')]! - 0.02) < 1e-12); // target 75 missing → first present 78 (delay 3)
    assert.equal(o.exitDelay[E('h60')], 3);
    assert.equal(o.same[E('h60')], 1);
  });
  it('censors an exit whose minute is missing beyond the 5-minute tolerance (never interpolated)', () => {
    const o = obs1(p, 0, 80); // h120 → 200, bars 200 … 210 missing

    assert.equal(o.censor[E('h120')], CENSOR.noExit);
    assert.ok(Number.isNaN(o.ret[E('h120')]!));
  });
  it('exits at the closing print when the horizon ends exactly at the close', () => {
    const o = obs1(p, 0, 270); // 270 + 120 = 390 = N

    assert.ok(Math.abs(o.ret[E('h120')]! - 0.005) < 1e-12);
    assert.equal(o.same[E('h120')], 1);
    assert.equal(o.nights[E('h120')], 0);
  });
  it('continues into the next session on the trading clock (overnight = 0 minutes) and counts calendar nights', () => {
    const o = obs1(p, 0, 300); // 300 + 120 = 420 → next session minute 30

    assert.ok(Math.abs(o.ret[E('h120')]! - 0.03) < 1e-12);
    assert.equal(o.same[E('h120')], 0);
    assert.equal(o.nights[E('h120')], 1);
    assert.ok(Math.abs(o.ret[E('nextOpen')]! - -0.01) < 1e-12);
    assert.ok(Math.abs(o.ret[E('nextClose')]! - 0.04) < 1e-12);
  });
  it('censors exits beyond the door', () => {
    const o = obs1(p, 1, 300);

    assert.equal(o.censor[E('h120')], CENSOR.endOfDoor);
    assert.equal(o.censor[E('nextOpen')], CENSOR.endOfDoor);
  });
  it('records no entry when no bar is present within the tolerance', () => {
    const q = buildPanel([flat(dates[0]!, 100, [], [20, 21, 22, 23, 24, 25, 26])]);
    const o = obs1(q, 0, 20);

    assert.equal(o.entryDelay[0], -1);
    for (let e = 0; e < NEXIT; e++) assert.equal(o.censor[e], CENSOR.noEntry);
  });
});

describe('qqq-multi-hour-feasibility: path extremes and barrier first passage', () => {
  it('classifies a bar touching both barriers as ambiguous, never favourable-first', () => {
    const p = buildPanel([flat(dates[0]!, 100, [{ k: 16, o: 100, h: 100.3, l: 99.7, c: 100 }])]);
    const o = obs1(p, 0, 15);
    const c = E('h15') * NLEV + 0; // ±0.25 %

    assert.equal(o.fp[c], FP.amb);
    assert.equal(o.touch[c]! & (TOUCH.fav | TOUCH.adv), TOUCH.fav | TOUCH.adv);
    assert.ok(Math.abs(o.mfe[E('h15')]! - 0.003) < 1e-12);
    assert.ok(Math.abs(o.mae[E('h15')]! - -0.003) < 1e-12);
    assert.equal(o.fp[E('h15') * NLEV + 1], FP.none); // ±0.5 % untouched
  });
  it('resolves a gap through the adverse barrier at the next session open (a gap, beyond the barrier)', () => {
    const p = buildPanel([flat(dates[0]!, 100), flat(dates[1]!, 97)]);
    const o = obs1(p, 0, 300);

    for (let lv = 0; lv < NLEV; lv++) {
      const c = E('h120') * NLEV + lv;

      assert.equal(o.fp[c], FP.adv);
      assert.ok(o.touch[c]! & TOUCH.gapFirst);
    }
    assert.ok(Math.abs(o.mae[E('h120')]! - -0.03) < 1e-12);
  });
  it('separates a touch of the target from a penetration by one cent, and times the touch', () => {
    const p = buildPanel([flat(dates[0]!, 100, [{ k: 20, o: 100, h: 100.2500001, l: 100, c: 100 }])]);
    const o = obs1(p, 0, 15);
    const c = E('h15') * NLEV;

    assert.ok(o.touch[c]! & TOUCH.fav);
    assert.equal(o.touch[c]! & TOUCH.strictFav, 0);
    assert.equal(o.fp[c], FP.fav);
    assert.equal(o.tFav[c], 6); // the end of minute 20, 6 trading minutes after the anchor at 15
  });
  it('includes the exit price in the extremes (MFE ≥ realized return ≥ MAE)', () => {
    const p = buildPanel([flat(dates[0]!, 100, [{ k: 30, o: 100.4, h: 100.4, l: 100.4, c: 100.4 }])]);
    const o = obs1(p, 0, 15);

    assert.ok(Math.abs(o.ret[E('h15')]! - 0.004) < 1e-12);
    assert.ok(o.mfe[E('h15')]! >= o.ret[E('h15')]!);
  });
  it('computes exact fractional-share net returns with per-side costs and calendar-night financing', () => {
    assert.equal(netReturn(0.01, 0.0005, 0.11, 1), 1.01 * 0.9995 - 1.0005 - 0.11 / 365);
    assert.equal(netReturn(0, 0, 0.11, 0), 0);
  });
});

describe('qqq-multi-hour-feasibility: causal event detectors', () => {
  it('fires a breakout only on the first close above the previous window high, with the refractory period', () => {
    const over = [
      { k: 30, o: 100, h: 100.5, l: 100, c: 100.5 },
      { k: 31, o: 100.5, h: 100.6, l: 100.5, c: 100.6 },
      { k: 32, o: 100, h: 100, l: 99, c: 99 },
      { k: 40, o: 99, h: 101, l: 99, c: 101 },
      { k: 70, o: 99, h: 102, l: 99, c: 102 }
    ];
    const p = buildPanel([flat(dates[0]!, 99, over)]);
    const [bo30] = breakouts(p, 0);

    // 30 (first above), 40 is within 30 minutes of 30 → refractory, 70 fires (≥ 30 after 30; previous close below)
    assert.deepEqual(Array.from(bo30!.t.subarray(0, bo30!.n)), [30, 70]);
  });
  it('fires the opening-range breakout once, after the first 30 minutes', () => {
    const p = buildPanel([
      flat(dates[0]!, 100, [
        { k: 5, o: 100, h: 100.2, l: 100, c: 100.1 },
        { k: 35, o: 100, h: 100.3, l: 100, c: 100.25 },
        { k: 50, o: 100, h: 101, l: 100, c: 101 }
      ])
    ]);
    const orb = breakouts(p, 0).at(-1)!;

    assert.equal(orb.type, 'M2.ORB');
    assert.deepEqual(Array.from(orb.t.subarray(0, orb.n)), [35]);
  });
  it('arms a same-session dip, observes stabilization and rebound confirmations causally, and re-arms only after recovery', () => {
    const b = [
      { k: 20, o: 101, h: 101, l: 101, c: 101 }, // session high 101
      { k: 30, o: 100.7, h: 100.7, l: 100.7, c: 100.7 }, // DD 0.297 % ≥ 0.25 % → arm d25 at 30
      { k: 31, o: 100.5, h: 100.5, l: 100.5, c: 100.5 } // low 100.5
    ];
    const bars = new Map<number, { k: number; o: number; h: number; l: number; c: number }>();

    for (let k = 0; k < 390; k++) bars.set(k, { k, o: 100, h: 100, l: 100, c: 100 });
    for (let k = 20; k < 30; k++) bars.set(k, { k, o: 101, h: 101, l: 101, c: 101 });
    for (const x of b) bars.set(x.k, x);
    for (let k = 32; k < 60; k++) bars.set(k, { k, o: 100.55, h: 100.6, l: 100.55, c: 100.6 }); // no lower low after 31
    bars.set(60, { k: 60, o: 100.8, h: 100.8, l: 100.8, c: 100.8 }); // ≥ 100.5 × 1.0025 → reb25
    for (let k = 61; k < 390; k++) bars.set(k, { k, o: 100.8, h: 100.8, l: 100.8, c: 100.8 });

    const p = buildPanel([session(dates[0]!, [...bars.values()])]);
    const l = dipsSameSession(p, 0, 0.0025, false);

    assert.deepEqual(Array.from(l.entry.t.subarray(0, l.entry.n)), [30]);
    assert.deepEqual(Array.from(l.stab.t.subarray(0, l.stab.n)), [46]); // 31 + 15, DD = 1 − 100.6/101 ≥ 0.125 %
    assert.deepEqual(Array.from(l.reb[0]!.t.subarray(0, l.reb[0]!.n)), [60]);
    assert.equal(l.reb[0]!.delay[0], 30);
    assert.equal(l.reb[1]!.n, 0); // 0.5 % above 100.5 = 101.0025 never reached
    const d50 = dipsSameSession(p, 0, 0.005, false);

    assert.equal(d50.entry.n, 0); // the deepest close 100.5 is 1 − 100.5/101 = 0.495 % below the high: never ≥ 0.5 %
  });
  it('requires the M3 uptrend precondition at arming', () => {
    const bars = [];

    for (let k = 0; k < 390; k++) {
      const x = k < 20 ? 100 : k < 40 ? 100.6 : 100.3;

      bars.push({ k, o: x, h: x, l: x, c: x });
    }
    const p = buildPanel([session(dates[0]!, bars)]);
    const m3 = dipsSameSession(p, 0, 0.0025, true);

    assert.deepEqual(Array.from(m3.entry.t.subarray(0, m3.entry.n)), [40]); // high 100.6 ≥ 100.5, close 100.3 ≥ open 100
    const bars2 = bars.map((b) => (b.k >= 40 ? { ...b, o: 99.9, h: 99.9, l: 99.9, c: 99.9 } : b));
    const m3b = dipsSameSession(buildPanel([session(dates[0]!, bars2)]), 0, 0.0025, true);

    assert.equal(m3b.entry.n, 0); // close below the opening trade: no pullback-within-uptrend
  });
  it('lets the cross-session reference see the previous session high (and the same-session reference not)', () => {
    const p = buildPanel([flat(dates[0]!, 101), flat(dates[1]!, 100)]);
    const x = dipsCrossSession(p, 1, 0.005);
    const s = dipsSameSession(p, 1, 0.005, false);

    assert.equal(x.entry.n, 1);
    assert.equal(x.entry.s[0], 1);
    assert.equal(x.entry.t[0], 0);
    assert.equal(s.entry.n, 0);
  });
});

describe('qqq-multi-hour-feasibility: bins and the bootstrap', () => {
  it('bins signed magnitudes with lower-inclusive edges', () => {
    assert.equal(signedBin(0), 0);
    assert.equal(signedBin(0.0025), 1);
    assert.equal(signedBin(-0.0025), -2);
    assert.equal(signedBin(-0.001), -1);
    assert.equal(signedBin(0.03), 4);
    assert.equal(signedBinName(-1), '(-0.25,0)%');
    assert.equal(signedBinName(4), '>=+2%');
  });
  it('is deterministic and refuses sparse cells', () => {
    const weeks = Array.from({ length: 40 }, (_, i) => 201601 + i);
    const a = makeBootstrap(weeks, 200, 'test');
    const b = makeBootstrap(weeks, 200, 'test');

    assert.deepEqual(a.mult, b.mult);

    const ws = new WeekSums(1);

    for (let w = 0; w < 40; w++) ws.add(w, [w % 2 ? 1 : -1]);

    const ci = ws.ci(a, 40)[0]!;

    assert.ok(ci.lo < 0 && ci.hi > 0);
    assert.equal(new WeekSums(1).ci(a, 5)[0], null);
    assert.equal(SPEC.bootstrap.replicates, 2000);
  });
});
