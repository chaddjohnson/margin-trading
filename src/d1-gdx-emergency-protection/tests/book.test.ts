// The emergency book on synthetic minute data (PROTOCOL.md §2; brief §10): disabled = RC 2 exactly; the level,
// gaps, the entry session, the horizon (H, H + 1, the adaptive latch), precedence and the labelling tie; the
// restriction (stability, recovery, equal retests, exit-session exclusion, AND / OR, no expiry, open at the end,
// repeated episodes, the decline gate kept); causality on truncated histories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { datasetOf } from '../../d1-risk-controls/tests/fixtures.ts';
import { type Day, crash, grid, pathOf, recovery, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import type { D1RiskControls2 } from '../../d1-risk-controls-rc2/config.ts';
import type { D1Grid, Friction } from '../../vg-d1-growth-joint/books.ts';
import { baseFriction } from '../../vg-d1-growth-joint/books.ts';
import { type EmergencyVBook, runD1BookEmergency } from '../book.ts';
import type { EmergencyPolicy } from '../policy.ts';
import { emergencyLevel, nextUp, triggers } from '../level.ts';
import { interestOn } from '../../shared-margin-portfolio/strategy.ts';

const book = (days: Day[], policy: EmergencyPolicy | null, controls: D1RiskControls2 | null = null, o: { g?: Partial<D1Grid>; fr?: Partial<Friction> } = {}) => {
  const ds = datasetOf(pathOf(days));
  const b = runD1BookEmergency(ds, 'GDX', grid(o.g), controls, policy, {
    armStart: 0,
    accountingStart: 0,
    endIndex: ds.sessionCount - 1,
    friction: { ...baseFriction, ...o.fr }
  });

  return { ds, b };
};

const stripEm = (b: EmergencyVBook) => {
  const { em, ...rest } = b;

  void em;
  return rest;
};

const flat = (p: number, n = 3) => Array.from({ length: n }, () => p);

// a seeded random walk of sessions (prices with drifts, gaps and wicks)
const randomDays = (seed: number, n = 40): Day[] => {
  let x = seed >>> 0;
  const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  let p = 100;
  const out: Day[] = [];

  for (let i = 0; i < n; i++) {
    const open = Math.max(5, p * (1 + (rnd() - 0.55) * 0.08));
    const closes: number[] = [];
    let q = open;

    for (let k = 0; k < 2 + Math.floor(rnd() * 5); k++) {
      q = Math.max(5, q * (1 + (rnd() - 0.52) * 0.05));
      closes.push(Math.round(q * 100) / 100);
    }
    out.push({ open: Math.round(open * 100) / 100, closes });
    p = closes.at(-1)!;
  }
  return out;
};

const controlSets: (D1RiskControls2 | null)[] = [
  null,
  { protectiveStop: { mode: 'on', stopDistanceTenths: 80 } },
  { protectiveStop: { mode: 'on', stopDistanceTenths: 159 }, hold: { mode: 'adaptive', extendedHoldDays: 12, progressTenths: 30 }, declineGate: { mode: 'on', losses: 2, recoveryTenths: 500, maxBlockSessions: 5 } },
  { protectiveStop: { mode: 'on', stopDistanceTenths: 60, activation: 'entry-day' } },
  { hold: { mode: 'disabled' }, protectiveStop: { mode: 'on', stopDistanceTenths: 150 } }
];
const frictions: Partial<Friction>[] = [{}, { stopFill: 'next-open' }, { stopSlippageBps: 20 }, { costBps: 20, rate: 0.14 }];

test('policy OFF: the book is RC 2’s exactly (scenarios × controls × frictions × random paths)', () => {
  const paths: Day[][] = [crash, recovery, whipsaw, ...Array.from({ length: 24 }, (_, i) => randomDays(1000 + i))];
  let checked = 0;

  for (const days of paths)
    for (const c of controlSets)
      for (const fr of frictions) {
        const ds = datasetOf(pathOf(days));
        const opts = { armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1, friction: { ...baseFriction, ...fr } };
        const ref = runD1BookRc2(ds, 'GDX', grid(), c, opts);
        const mine = runD1BookEmergency(ds, 'GDX', grid(), c, null, opts);

        assert.ok(isDeepStrictEqual(stripEm(mine), ref), `differs (controls ${JSON.stringify(c)}, friction ${JSON.stringify(fr)})`);
        assert.equal(mine.em.summary.emergencyExits, 0);
        checked++;
      }
  assert.equal(checked, 27 * controlSets.length * frictions.length);
});

test('an unreachable threshold changes nothing but the key (instrumentation neutrality)', () => {
  for (const days of [crash, whipsaw, ...Array.from({ length: 8 }, (_, i) => randomDays(2000 + i))])
    for (const c of controlSets) {
      const off = book(days, null, c).b;
      const on = book(days, { family: 'AND', tBps: 9999, n: 1, rBps: 100 }, c).b;

      assert.deepEqual(on.trades, off.trades);
      assert.deepEqual(on.rc, off.rc);
      assert.deepEqual(on.standalone, off.standalone);
      assert.notEqual(on.key, off.key);
      assert.equal(on.em.summary.emergencyExits, 0);
      assert.equal(on.em.summary.restrictionActivations, 0);
    }
});

test('a low-triggered emergency exit fills at the level: the realized loss is exactly the threshold (inclusive)', () => {
  const { ds, b } = book(crash, { family: 'NONE', tBps: 700 });
  const t = b.trades.find((x) => x.fills[0]?.reason === 'emergency stop')!;
  const f = t.fills[0]!;
  const lot = { entryPrice: t.ePrice, shares: 100_000 / t.ePrice, investment: 100_000, entryTimestamp: ds.sTime[t.eS]!, holdTimestamp: ds.sTime[t.eS]! };
  const x = { shares: lot.shares, principal: 100_000, interest: interestOn(lot, 0.11, ds.sTime[f.s]!), costBps: 5 };

  assert.equal(f.raw, emergencyLevel(x, 700));
  assert.ok(triggers(x, f.raw, 700) && !triggers(x, nextUp(f.raw), 700));
  assert.equal(Math.round(t.vNet * 100) / 100, -7000);
  assert.ok(-t.vNet * 10000 >= 700 * 100_000);
  // the trigger minute's low reached the level, its open did not
  const start = ds.sBarStart[f.s]!;

  assert.ok(ds.bLow[start + f.k]! <= f.raw && ds.bOpen[start + f.k]! > f.raw);
  const log = b.em.trades.find((x) => x.trade === t.id)!.trigger!;

  assert.equal(log.kind, 'low');
  assert.ok(log.lossAtTriggerLow! >= log.lossAtLevel);
});

test('a gap through the level fills at the opening print with a loss beyond the threshold (no cap)', () => {
  const { ds, b } = book(crash, { family: 'NONE', tBps: 700 });
  const t = b.trades[0]!;

  assert.equal(t.fills[0]!.reason, 'emergency stop gap');
  assert.equal(t.fills[0]!.k, 0);
  assert.equal(t.fills[0]!.raw, ds.sOpen[t.fills[0]!.s]);
  assert.ok(-t.vNet > 7000);
  assert.equal(b.em.trades[0]!.trigger!.execution, 'opening trade');
});

// the dip-buy of the scenarios (fill at day 4, minute 4, raw 90), then a custom continuation
const entryDay = (rest: Day[]): Day[] => [...crash.slice(0, 4), ...rest];

test('entry session: post-fill observations trigger; pre-fill lows never do', () => {
  // a pre-fill wick far below the level (minute 2), then no further drop: no entry-session exit
  const pre: Day = { open: 95, closes: [95, 89.5, 89, 90, 90.5, 90.6] };
  const ds0 = datasetOf(pathOf(entryDay([pre, flat(91), flat(92), flat(93)])));

  ds0.bLow[ds0.sBarStart[4]! + 0] = 70; // a wick before the arming and the fill (minute 0 of the entry session)
  const b0 = runD1BookEmergency(ds0, 'GDX', grid(), null, { family: 'NONE', tBps: 700 }, { armStart: 0, accountingStart: 0, endIndex: ds0.sessionCount - 1 });

  assert.equal(b0.trades[0]!.eS, 4);
  assert.ok(b0.trades[0]!.eK > 0);
  assert.notEqual(b0.trades[0]!.fills[0]?.s, 4);
  assert.equal(b0.em.summary.entrySessionExits, 0);

  // a post-fill minute falls through the level: the exit is on the entry session, at the level
  const post: Day = { open: 95, closes: [95, 89.5, 89, 90, 90.5, 82, 81] };
  const { b } = book(entryDay([post, flat(81), flat(81)]), { family: 'NONE', tBps: 700 });
  const t = b.trades[0]!;

  assert.equal(t.eS, 4);
  assert.equal(t.fills[0]!.s, 4);
  assert.equal(t.fills[0]!.reason, 'emergency stop');
  assert.equal(b.em.summary.entrySessionExits, 1);
  assert.ok(b.em.trades[0]!.trigger!.entrySession);
  assert.equal(b.em.trades[0]!.trigger!.hold, null);

  // the fill minute's own low below the fill (a later trade of that minute) triggers in the fill minute
  const ds2 = datasetOf(pathOf(entryDay([{ open: 95, closes: [95, 89.5, 89, 90, 90.5, 90.6] }, flat(91), flat(91)])));

  ds2.bLow[ds2.sBarStart[4]! + 4] = 80;
  const b2 = runD1BookEmergency(ds2, 'GDX', grid(), null, { family: 'NONE', tBps: 700 }, { armStart: 0, accountingStart: 0, endIndex: ds2.sessionCount - 1 });

  assert.equal(b2.trades[0]!.fills[0]!.s, 4);
  assert.equal(b2.trades[0]!.fills[0]!.k, 4);
  // the incumbent (OFF) has no entry-session exit there
  const off2 = runD1BookEmergency(ds2, 'GDX', grid(), null, null, { armStart: 0, accountingStart: 0, endIndex: ds2.sessionCount - 1 });

  assert.notEqual(off2.trades[0]!.fills[0]?.s, 4);
});

// Entry Fri 2021-03-05 (age 0); Mon 03-08 age 3, Tue 4, Wed 5 (= H with a 5-day hold), Thu 6.
const holdPath = (dropDay: number, o: { high?: boolean } = {}): Day[] => {
  const days: Day[] = entryDay([{ open: 95, closes: [95, 89.5, 89, 90, 90.5] }]);
  const up = o.high ? [92, 93.5, 92] : [91, 91.5, 91];

  for (let d = 5; d <= 9; d++) days.push(d === dropDay ? { open: 91, closes: [91, 91, 80, 80] } : d === 5 ? up : flat(91));
  days.push(flat(85), flat(85));
  return days;
};

test('horizon: active through age H (inclusive), off from H + 1; the adaptive latch extends it causally', () => {
  const pol: EmergencyPolicy = { family: 'NONE', tBps: 700 };
  // drop on Wed (age 5 = H): emergency (it precedes the buffered sale signalled at the same minute's close)
  const atH = book(holdPath(7), pol).b;

  assert.equal(atH.trades[0]!.fills[0]!.reason, 'emergency stop');
  assert.equal(atH.em.trades[0]!.trigger!.age, 5);
  assert.equal(atH.em.trades[0]!.trigger!.hold, 5);

  // drop on Thu (age 6 > H): no emergency; the legacy exit decides
  const after = book(holdPath(8), pol).b;

  assert.notEqual(after.trades[0]!.fills[0]!.reason, 'emergency stop');
  assert.equal(after.em.summary.emergencyExits, 0);
  assert.equal(after.em.trades[0]!.horizonEnded, '2021-03-11');
  assert.deepEqual(after.trades, book(holdPath(8), null).b.trades);

  // adaptive hold 5 → 12 once the post-entry high ≥ entry × 1.03 (reached Mon): Thu (age 6) is inside the extension
  const adaptive: D1RiskControls2 = { hold: { mode: 'adaptive', extendedHoldDays: 12, progressTenths: 30 } };
  const ext = book(holdPath(8, { high: true }), pol, adaptive).b;

  assert.equal(ext.trades[0]!.fills[0]!.reason, 'emergency stop');
  assert.equal(ext.em.trades[0]!.trigger!.hold, 12);
  // without the high the latch never fires: Thu is outside the 5-day horizon
  const noLatch = book(holdPath(8), pol, adaptive).b;

  assert.equal(noLatch.em.summary.emergencyExits, 0);
});

test('maximum hold at the open versus the emergency stop: an earlier minute wins, a tie goes to the hold', () => {
  const pol: EmergencyPolicy = { family: 'NONE', tBps: 700 };
  const mk = (bars: Day): Day[] => [...entryDay([{ open: 95, closes: [95, 89.5, 89, 90, 90.5] }]), flat(90), flat(89.5), bars, flat(80), flat(80)];
  // Wed (age 5 = H) opens at a loss: the maximum hold sells at minute 1; the level reached in minute 0 wins
  const ds0 = datasetOf(pathOf(mk({ open: 87, closes: [87, 86, 86] })));

  ds0.bLow[ds0.sBarStart[7]! + 0] = 80;
  const early = runD1BookEmergency(ds0, 'GDX', grid(), null, pol, { armStart: 0, accountingStart: 0, endIndex: ds0.sessionCount - 1 });

  assert.equal(early.trades[0]!.fills[0]!.reason, 'emergency stop');
  assert.equal(early.trades[0]!.fills[0]!.k, 0);

  // the level reached only in minute 1 (the hold's fill bar): the hold keeps its order
  const ds1 = datasetOf(pathOf(mk({ open: 87, closes: [87, 86, 86] })));

  ds1.bLow[ds1.sBarStart[7]! + 1] = 80;
  const tie = runD1BookEmergency(ds1, 'GDX', grid(), null, pol, { armStart: 0, accountingStart: 0, endIndex: ds1.sessionCount - 1 });

  assert.equal(tie.trades[0]!.fills[0]!.reason, 'maximum hold');
  assert.equal(tie.em.summary.emergencyExits, 0);
});

test('labelling tie: a gap through both levels keeps the incumbent protective stop and arms nothing', () => {
  const c: D1RiskControls2 = { protectiveStop: { mode: 'on', stopDistanceTenths: 80 } }; // L_p = 82.8 < L_e ≈ 83.8
  const { b } = book(crash, { family: 'STAB', tBps: 700, n: 2 }, c);
  const t = b.trades[0]!;

  assert.equal(t.fills[0]!.reason, 'protective stop gap'); // day 6 opens at 80, below both levels
  assert.equal(b.em.trades[0]!.trigger, null); // not an emergency exit …
  assert.ok(!b.em.restriction.some((e) => e.type === 'restriction armed' && e.trade === t.id)); // … and it armed nothing
  assert.ok(b.em.summary.incumbentLabelTies >= 1);
  assert.ok(b.em.trades[0]!.competing.some((x) => x.label === 'incumbent'));

  // a gap between the levels is an emergency exit
  const days = [...crash.slice(0, 6), { open: 83, closes: [83, 82, 81] }, flat(81), flat(81)];
  const between = book(days, { family: 'STAB', tBps: 700, n: 2 }, c).b;

  assert.equal(between.trades[0]!.fills[0]!.reason, 'emergency stop gap');
  assert.equal(between.em.summary.restrictionActivations, 1);
});

// The restriction path: emergency gap exit at 82 on day 6 (lows 81, 80 after the fill; close 80); then
//  d7 flat 80.5 (S 1, R 0.625 %), d8 opens 80 = the low (equal retest: S 2), closes 82 (R 2.5 % exactly),
//  d9 new low 79.5 (S 0), d10 flat 81 (S 1), d11 flat 82 (S 2, R 3.145 %), d12 flat 84 (S 3, R 5.66 %).
const restrictPath: Day[] = [
  ...entryDay([{ open: 95, closes: [95, 89.5, 89, 90, 90.5] }]),
  { open: 88, closes: [88, 86, 85] },
  { open: 82, closes: [82, 81, 80] },
  flat(80.5),
  { open: 80, closes: [80, 81, 82] },
  { open: 81, closes: [81, 79.5, 81] },
  flat(81),
  flat(82),
  flat(84),
  flat(84),
  flat(84),
  flat(84)
];
const releaseDate = (b: EmergencyVBook) => (b.em.restriction.find((e) => e.type === 'restriction released') as { date: string } | undefined)?.date ?? null;
const D = (i: number) => pathOf(restrictPath)[i]!.date;

test('stability and recovery: counters, equal retest, exit-session exclusion, inclusive recovery, AND / OR at one close', () => {
  const closes = (b: EmergencyVBook) => b.em.restriction.filter((e) => e.type === 'close') as { date: string; S: number; low: number; R: number }[];
  const st2 = book(restrictPath, { family: 'STAB', tBps: 700, n: 2 }).b;

  assert.equal(st2.trades[0]!.fills[0]!.reason, 'emergency stop gap');
  assert.deepEqual(closes(st2).slice(0, 3).map((c) => c.S), [0, 1, 2]);
  assert.equal(closes(st2)[0]!.low, 80); // lows after the opening-print fill count
  assert.equal(releaseDate(st2), D(8));

  const st3 = book(restrictPath, { family: 'STAB', tBps: 700, n: 3 }).b;

  assert.deepEqual(closes(st3).map((c) => c.S), [0, 1, 2, 0, 1, 2, 3]);
  assert.equal(releaseDate(st3), D(12));
  assert.equal(book(restrictPath, { family: 'REC', tBps: 700, rBps: 250 }).b.em.restriction.find((e) => e.type === 'restriction released')!.date, D(8)); // R = 2.5 % exactly
  assert.equal(releaseDate(book(restrictPath, { family: 'REC', tBps: 700, rBps: 300 }).b), D(11));
  assert.equal(releaseDate(book(restrictPath, { family: 'AND', tBps: 700, n: 2, rBps: 300 }).b), D(11));
  assert.equal(releaseDate(book(restrictPath, { family: 'AND', tBps: 700, n: 3, rBps: 250 }).b), D(12));
  const or = book(restrictPath, { family: 'OR', tBps: 700, n: 3, rBps: 250 }).b;

  assert.equal(releaseDate(or), D(8));
  assert.equal((or.em.restriction.find((e) => e.type === 'restriction released') as { reason: string }).reason, 'recovery');
  assert.equal((book(restrictPath, { family: 'OR', tBps: 700, n: 2, rBps: 600 }).b.em.restriction.find((e) => e.type === 'restriction released') as { reason: string }).reason, 'stability');
  // no expiry, no time release: an unreachable recovery stays open at the end with its age and low
  const never = book(restrictPath, { family: 'REC', tBps: 700, rBps: 8000 }).b;

  assert.equal(releaseDate(never), null);
  assert.ok(never.em.summary.openAtEnd);
  const end = never.em.restriction.at(-1) as { type: string; age: number; low: number };

  assert.equal(end.type, 'restriction open at end');
  assert.equal(end.low, 79.5);
  assert.equal(end.age, restrictPath.length - 1 - 6);
  // NONE arms nothing
  assert.equal(book(restrictPath, { family: 'NONE', tBps: 700 }).b.em.restriction.length, 0);
});

test('while restricted no D1·GDX arming happens; a release is not a buy signal; repeated episodes re-arm', () => {
  const st = book(crash, { family: 'STAB', tBps: 700, n: 2 }).b;
  const none = book(crash, { family: 'NONE', tBps: 700 }).b;
  const refusals = st.em.restriction.filter((e) => e.type === 'arming refused (restriction)') as { date: string; t: number }[];
  const rel = releaseDate(st)!;

  assert.ok(refusals.length > 0);
  assert.ok(none.trades.length > st.trades.length);
  for (const t of st.trades.slice(1)) assert.ok(new Date(t.dT * 1000).toISOString().slice(0, 10) > rel, 'no decision before the release session ends');
  for (const r of refusals) assert.ok(r.date <= rel);
  // every emergency exit of a restricted family arms one restriction
  for (const pol of [{ family: 'REC', tBps: 700, rBps: 100 }, { family: 'OR', tBps: 700, n: 1, rBps: 100 }] as EmergencyPolicy[]) {
    const b = book(crash, pol).b;

    assert.equal(b.em.summary.restrictionActivations, b.em.summary.emergencyExits);
  }
});

test('the decline gate keeps running beside the restriction; a refusal while both block counts as the restriction’s', () => {
  const c: D1RiskControls2 = { declineGate: { mode: 'on', losses: 1, recoveryTenths: 900, maxBlockSessions: 30 } };
  const { b } = book(crash, { family: 'STAB', tBps: 700, n: 2 }, c);

  assert.ok(b.rc.events.some((e) => e.type === 'block engaged'));
  assert.ok(b.em.restriction.some((e) => e.type === 'arming refused (restriction)' && e.gateBlocked));
  assert.equal(b.em.restriction.filter((e) => e.type === 'restriction armed').length, 1);
});

test('causality: a truncated history reproduces every earlier decision, exit and restriction event', () => {
  for (const pol of [{ family: 'STAB', tBps: 700, n: 2 }, { family: 'OR', tBps: 725, n: 3, rBps: 150 }, { family: 'NONE', tBps: 700 }] as EmergencyPolicy[])
    for (const days of [crash, restrictPath, randomDays(7), randomDays(8)])
      for (const cut of [8, 11, 14]) {
        if (cut >= days.length) continue;

        const full = book(days, pol).b;
        const part = book(days.slice(0, cut), pol).b;
        const ds = datasetOf(pathOf(days));
        const cutT = ds.sCloseTime[cut - 1]!;
        const closedBy = (b: EmergencyVBook) => b.trades.filter((t) => t.fills.length && t.fills.at(-1)!.t <= cutT);
        const evBy = (b: EmergencyVBook) => b.em.restriction.filter((e) => e.type !== 'restriction open at end' && e.type !== 'arming refused (restriction)' && e.t <= cutT);

        assert.deepEqual(closedBy(part), closedBy(full));
        assert.deepEqual(part.trades.map((t) => t.dT), full.trades.filter((t) => t.dT <= cutT).map((t) => t.dT));
        assert.deepEqual(evBy(part), evBy(full));
      }
});

test('determinism: repeated execution is byte-identical', () => {
  const a = JSON.stringify(book(crash, { family: 'AND', tBps: 750, n: 2, rBps: 200 }).b);
  const b = JSON.stringify(book(crash, { family: 'AND', tBps: 750, n: 2, rBps: 200 }).b);

  assert.equal(a, b);
});
