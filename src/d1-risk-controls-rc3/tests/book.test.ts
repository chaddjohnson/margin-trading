// The RC 3 book on synthetic minute paths (no market data is read):
//   E1 parity: with no RC 3 control the RC 3 book equals RC 2's book exactly (scenarios and 200 random paths × grids ×
//      random RC 1 / RC 2 controls, both stop fills, slippage stress);
//   A1 decline exit: rapid vs slow loss of equal magnitude; pre-entry vs post-entry references (market / clamp / full);
//      entry-day vs next-session activation; a gap-down fills at the next trade (never the opening print); missing
//      minutes; a signal in the last minute carries to the next opening trade; coincident triggers (stop in the signal
//      minute, stop through the next opening print, stop by a later low, maximum-hold tie, buffered-loss tie); a position
//      above its entry never triggers; no same-minute buy and sell;
//   A3 early stop: fires only inside its window; a gap fills at the open (not a loss cap); inert outside the window;
//   B2–B4 re-entry restriction: arming on severe losses only (not on a financing-only loss); each release method;
//      cooldown expiry exactly; repeat losses re-arm; release is not a buy signal;
//   causality: a run on a truncated history equals the full run's decisions through the truncation.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import type { Dataset } from '../../four-family/data.ts';
import type { D1Grid, Friction } from '../../vg-d1-growth-joint/books.ts';
import { baseFriction } from '../../vg-d1-growth-joint/books.ts';
import { type Bar, datasetOf, sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { type Day, crash, grid, pathOf, recovery, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import type { D1RiskControls2 } from '../../d1-risk-controls-rc2/config.ts';
import { type RiskVBook3, runD1BookRc3 } from '../book.ts';
import type { D1RiskControls3 } from '../config.ts';

const opts = (ds: Dataset, friction?: Friction) => ({ armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1, friction });
const flat = (p: number, n = 3): Bar[] => Array.from({ length: n }, () => ({ o: p, c: p }));
const sessions = (spec: (Bar[] | { bars: Bar[]; closingPrint?: number | null; early?: boolean })[]): MarketSession[] => {
  const dates = weekdays(spec.length);

  return spec.map((x, i) =>
    Array.isArray(x)
      ? sessionOf(dates[i]!, x)
      : sessionOf(dates[i]!, x.bars, { ...(x.closingPrint === undefined ? {} : { closingPrint: x.closingPrint }), ...(x.early ? { early: true } : {}) })
  );
};
// the dip-buy of RC 1's crash path: armed at 89.5, rebound at 90, filled at the next minute's open (90) on Fri 2021-03-05
// (session 4, minute 4), with minutes after the fill (`after`), then the following sessions (`next`)
const dip = (after: Bar[], next: (Bar[] | { bars: Bar[]; closingPrint?: number | null; early?: boolean })[]) =>
  sessions([flat(100), flat(100), flat(100), flat(100), [{ o: 95, c: 95 }, { o: 95, c: 89.5 }, { o: 89.5, c: 89 }, { o: 89, c: 90 }, { o: 90, c: 90.5 }, ...after], ...next]);
const G = (o: Partial<D1Grid> = {}) => grid({ maximumHoldDays: 30, intradayLossBuffer: 60, ...o });
const run = (ss: MarketSession[], c: D1RiskControls3 | null, g: D1Grid = G(), friction?: Friction) => {
  const ds = datasetOf(ss);

  return { ds, b: runD1BookRc3(ds, 'VGT', g, c, opts(ds, friction)) };
};
const A1 = (L: number, Q: number, k: number, reference: 'clamp' | 'full' | 'market' = 'clamp', activation?: 'entry-day'): D1RiskControls3 => ({
  declineExit: { mode: 'on', lossTenths: L, declineTenths: Q, lookbackSessions: k, reference, ...(activation ? { activation } : {}) }
});
const first = (b: RiskVBook3) => b.trades[0]!;
const exitOf = (b: RiskVBook3, i = 0) => b.trades[i]!.fills.at(-1);
const behaviour = (b: { trades: unknown; signals: unknown; firstDecision: unknown; endIndex: unknown; standalone: unknown }) => ({
  trades: b.trades,
  signals: b.signals,
  firstDecision: b.firstDecision,
  endIndex: b.endIndex,
  standalone: b.standalone
});
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randomPath = (r: () => number, n = 40): Day[] => {
  const days: Day[] = [];
  let p = 100;

  for (let d = 0; d < n; d++) {
    const open = p * (1 + (r() < 0.2 ? (r() - 0.6) * 0.1 : 0));
    const closes: number[] = [];

    p = open;
    for (let k = 0; k < 2 + Math.floor(r() * 5); k++) closes.push((p *= 1 + (r() - 0.5) * 0.05));
    days.push({ open, closes, closingPrint: r() < 0.1 ? null : undefined });
  }
  return days;
};
const randomGrid = (r: () => number) =>
  grid({
    targetPercentChange: 30 + Math.floor(r() * 120),
    trailingBuyPercentage: 1 + Math.floor(r() * 30),
    trailingStopPercentage: 20 + Math.floor(r() * 100),
    maximumHoldDays: 1 + Math.floor(r() * 10),
    tickWindowSize: 1 + Math.floor(r() * 5),
    intradayLossBuffer: Math.floor(r() * 50),
    pullback: 10 + Math.floor(r() * 80),
    continuationWindow: 1 + Math.floor(r() * 10)
  });
const randomRc2 = (r: () => number, g: D1Grid): D1RiskControls2 | null => {
  const c: D1RiskControls2 = {};
  const stop = r() < 0.7;

  if (stop) c.protectiveStop = { mode: 'on', stopDistanceTenths: 10 + Math.floor(r() * 200), ...(r() < 0.5 ? { activation: 'entry-day' as const } : {}) };
  const h = r();

  if (stop && h < 0.25) c.hold = { mode: 'disabled' };
  else if (h < 0.5) c.hold = { mode: 'adaptive', extendedHoldDays: g.maximumHoldDays + 1 + Math.floor(r() * 20), progressTenths: 5 + Math.floor(r() * 100) };
  if (r() < 0.5) c.declineGate = { mode: 'on', losses: 1 + Math.floor(r() * 3), recoveryTenths: 100 + Math.floor(r() * 900), maxBlockSessions: 1 + Math.floor(r() * 10) };
  return Object.keys(c).length ? c : null;
};
const randomRc3 = (r: () => number, base: D1RiskControls2 | null): D1RiskControls3 => {
  const c: D1RiskControls3 = { ...(base ?? {}) };
  const refs = ['clamp', 'full', 'market'] as const;
  const methods = ['adaptive', 'upCloses', 'sma', 'rebound', 'cooldown'] as const;

  if (r() < 0.6)
    c.declineExit = { mode: 'on', lossTenths: 5 + Math.floor(r() * 100), declineTenths: 5 + Math.floor(r() * 120), lookbackSessions: 1 + Math.floor(r() * 5), reference: refs[Math.floor(r() * 3)]!, ...(r() < 0.5 ? { activation: 'entry-day' as const } : {}) };
  if (r() < 0.5) c.earlyStop = { mode: 'on', stopTenths: 5 + Math.floor(r() * 100), sessions: 1 + Math.floor(r() * 8), ...(r() < 0.5 ? { activation: 'entry-day' as const } : {}) };
  if (r() < 0.6) {
    const method = methods[Math.floor(r() * 5)]!;

    c.reentry = {
      mode: 'on',
      severityTenths: 1 + Math.floor(r() * 80),
      method,
      ...(method === 'adaptive' ? { deeperTenths: 5 + Math.floor(r() * 80), reboundTenths: 5 + Math.floor(r() * 60) } : {}),
      ...(method === 'rebound' ? { reboundTenths: 5 + Math.floor(r() * 60) } : {}),
      ...(method === 'upCloses' ? { upCloses: 1 + Math.floor(r() * 4) } : {}),
      ...(method === 'sma' ? { smaSessions: 2 + Math.floor(r() * 10) } : {}),
      ...(method === 'cooldown' ? { cooldownSessions: 1 + Math.floor(r() * 6) } : {}),
      ...(method !== 'cooldown' && r() < 0.5 ? { maxSessions: 2 + Math.floor(r() * 15) } : {})
    };
  }
  return c;
};

describe('E1 parity: without an RC 3 control the RC 3 book is RC 2’s book', () => {
  for (const [name, days] of Object.entries({ crash, recovery, whipsaw }))
    it(`${name}: legacy, next-session and entry-day controls`, () => {
      const ds = datasetOf(pathOf(days));

      for (const c of [null, { protectiveStop: { mode: 'on', stopDistanceTenths: 80 } }, { protectiveStop: { mode: 'on', stopDistanceTenths: 80, activation: 'entry-day' } }, { protectiveStop: { mode: 'on', stopDistanceTenths: 60 }, hold: { mode: 'disabled' }, declineGate: { mode: 'on', losses: 1, recoveryTenths: 500, maxBlockSessions: 3 } }] as (D1RiskControls2 | null)[]) {
        const rc2 = runD1BookRc2(ds, 'VGT', grid(), c, opts(ds));
        const rc3 = runD1BookRc3(ds, 'VGT', grid(), c, opts(ds));

        assert.deepEqual(behaviour(rc3), behaviour(rc2));
        assert.equal(rc3.key, rc2.key);
        assert.deepEqual(rc3.rc.summary, rc2.rc.summary);
        assert.deepEqual(rc3.rc.trades, rc2.rc.trades);
        assert.deepEqual(rc3.rc.events, rc2.rc.events);
      }
    });

  it('200 random paths × grids × random RC 1 / RC 2 controls, both stop fills, slippage stress: identical books, keys, logs', () => {
    const r = rng(31);
    let trades = 0;

    for (let i = 0; i < 200; i++) {
      const ds = datasetOf(pathOf(randomPath(r)));
      const g = randomGrid(r);
      const c = randomRc2(r, g);
      const friction: Friction = { ...baseFriction, stopFill: r() < 0.5 ? 'stop' : 'next-open', stopSlippageBps: r() < 0.3 ? 25 : 0 };
      const rc2 = runD1BookRc2(ds, 'VGT', g, c, opts(ds, friction));
      const rc3 = runD1BookRc3(ds, 'VGT', g, c, opts(ds, friction));

      assert.deepEqual(behaviour(rc3), behaviour(rc2), `path ${i}`);
      assert.equal(rc3.key, rc2.key);
      assert.deepEqual(rc3.rc.summary, rc2.rc.summary);
      trades += rc2.trades.length;
    }
    assert.ok(trades > 300, `only ${trades} trades`);
  });
});

describe('A1 decline exit', () => {
  const rapid = [[{ o: 90, c: 89 }, { o: 89, c: 87 }, { o: 87, c: 84.5 }, { o: 84.5, c: 84.5 }, { o: 84.5, c: 84.5 }], flat(84.5), flat(84.5)];
  const slow = [flat(89), flat(88), flat(87), flat(86), flat(85), flat(84.5), flat(84.5)];

  it('rapid vs slow loss of equal magnitude: only the rapid one triggers; a static early stop exits both', () => {
    const r = run(dip([], rapid), A1(50, 50, 1));
    const e = exitOf(r.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 5);
    assert.equal(e.k, 3); // the signal at minute 2's close (84.5): entry loss 6.1%, 1-session decline 6.6%; filled at minute 3's open
    assert.equal(e.raw, 84.5);
    assert.equal(r.b.rc.trades[0]!.decline!.reference, 90.5);

    const s = run(dip([], slow), A1(50, 50, 1));

    assert.equal(exitOf(s.b), undefined); // never a 5% one-session decline: still open
    assert.equal(s.b.rc.summary.declineExits, 0);

    const e2 = run(dip([], slow), { earlyStop: { mode: 'on', stopTenths: 50, sessions: 10 } });

    // the slow path's sessions open at their own level: the early stop (level 85.5) fills at the 85 opening print
    assert.equal(exitOf(e2.b)!.reason, 'early stop gap');
    assert.equal(exitOf(e2.b)!.raw, 85);
  });

  it('pre-entry vs post-entry references: market triggers on pre-entry selling, clamp and full do not', () => {
    const path = dip([], [[{ o: 90, c: 88 }, { o: 88, c: 86.4 }, { o: 86.4, c: 86.4 }], flat(86.4), flat(86.4), flat(86.4)]);
    const m = run(path, A1(30, 100, 3, 'market'));

    assert.equal(exitOf(m.b)!.reason, 'decline exit'); // 1 − 86.4/100 = 13.6% ≥ 10% with the close of session 2 (pre-entry)
    assert.equal(m.b.rc.trades[0]!.decline!.reference, 100);
    assert.equal(exitOf(run(path, A1(30, 100, 3, 'clamp')).b), undefined); // R = E = 90: 4% < 10%; later R = 90.5 / 86.4
    assert.equal(exitOf(run(path, A1(30, 100, 3, 'full')).b), undefined);
  });

  it('entry-day activation exits a same-session collapse after the fill (never in the fill minute); next-session does not', () => {
    const path = dip([{ o: 90.5, c: 88 }, { o: 88, c: 85 }, { o: 85, c: 85 }], [flat(85), flat(85), flat(85)]);
    const ed = run(path, A1(50, 50, 1, 'clamp', 'entry-day'));
    const e = exitOf(ed.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 4);
    assert.ok(e.k > first(ed.b).eK, 'the exit is after the fill minute');
    assert.equal(e.k, 7);
    assert.equal(ed.b.rc.summary.entryDayExits, 1);
    assert.equal(ed.b.rc.trades[0]!.entryDayExit, true);
    assert.equal(exitOf(run(path, A1(50, 50, 1)).b), undefined); // next-session: R = the entry session's close 85
  });

  it('a gap-down: the signal is the first minute’s close and the fill is the next trade, never the opening print', () => {
    const r = run(dip([], [[{ o: 80, c: 79 }, { o: 79, c: 78 }], flat(78), flat(78)]), A1(50, 50, 1));
    const e = exitOf(r.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.k, 1);
    assert.equal(e.raw, 79);
  });

  it('missing minutes: the fill is the next minute with a trade', () => {
    const r = run(dip([], [[{ o: 90, c: 89, slot: 0 }, { o: 89, c: 84, slot: 1 }, { o: 84, c: 84, slot: 7 }, { o: 84, c: 84, slot: 8 }], flat(84)]), A1(50, 50, 1));
    const e = exitOf(r.b)!;
    const ds = r.ds;

    assert.equal(e.k, 2);
    assert.equal(e.t, ds.bTime[ds.sBarStart[5]! + 2]!);
    assert.equal(e.t - ds.bTime[ds.sBarStart[5]!]!, 7 * 60);
  });

  it('a signal in the last minute (no trade and no eligible closing print after it) carries to the next opening trade', () => {
    const r = run(dip([], [{ bars: [{ o: 90, c: 89, slot: 0 }, { o: 89, c: 89, slot: 1 }, { o: 89, c: 84, slot: 389 }] }, flat(83), flat(83)]), A1(50, 50, 1));
    const e = exitOf(r.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 6);
    assert.equal(e.k, 0);
    assert.equal(e.raw, 83);
    assert.equal(r.b.rc.trades[0]!.decline!.carried, true);
  });

  it('coincident triggers follow the legacy stop-versus-signal rule', () => {
    const prot6 = { protectiveStop: { mode: 'on' as const, stopDistanceTenths: 60 } }; // level 84.6
    const both = (bars: Bar[]) => run(dip([], [bars, flat(84), flat(84)]), { ...prot6, ...A1(50, 50, 1) });
    // the stop reached by the low in the signal minute itself: the stop (at its level)
    const a = exitOf(both([{ o: 90, c: 89 }, { o: 89, c: 85, l: 84 }, { o: 85, c: 85 }]).b)!;

    assert.equal(a.reason, 'protective stop');
    assert.equal(a.raw, 90 * 0.94);
    // the stop reached by the next minute's opening print (the signal's own fill instant): the stop
    const b = exitOf(both([{ o: 90, c: 89 }, { o: 89, c: 85 }, { o: 84, c: 84 }]).b)!;

    assert.equal(b.reason, 'protective stop');
    assert.equal(b.raw, 84);
    // the stop reached only by the next minute's low: the decline exit fills first, at that minute's open
    const c = exitOf(both([{ o: 90, c: 89 }, { o: 89, c: 85 }, { o: 85, c: 85, l: 84 }]).b)!;

    assert.equal(c.reason, 'decline exit');
    assert.equal(c.raw, 85);
  });

  it('a maximum-hold exit due at the open wins a tie (its order was decided at the open); the buffered loss wins a same-minute tie', () => {
    const mh = run(dip([], [[{ o: 86, c: 85 }, { o: 85, c: 85 }, { o: 85, c: 85 }], flat(85)]), A1(50, 50, 1), G({ maximumHoldDays: 3 }));

    assert.equal(exitOf(mh.b)!.reason, 'maximum hold');
    assert.equal(exitOf(mh.b)!.k, 1);

    const bu = run(dip([], [[{ o: 91, c: 90.5 }, { o: 90.5, c: 85 }, { o: 85, c: 85 }], flat(85)]), A1(50, 50, 1), G({ maximumHoldDays: 3, intradayLossBuffer: 20 }));

    assert.equal(exitOf(bu.b)!.reason, 'buffered intraday loss');
  });

  it('an order carried overnight fills at the next opening trade and is protected (entry-day) from that minute’s close on', () => {
    const d = weekdays(8);
    const ss = [
      sessionOf(d[0]!, flat(100)), sessionOf(d[1]!, flat(100)), sessionOf(d[2]!, flat(100)), sessionOf(d[3]!, flat(100)),
      sessionOf(d[4]!, [{ o: 95, c: 89.5, slot: 0 }, { o: 89.5, c: 89, slot: 1 }, { o: 89, c: 90, slot: 389 }], { closingPrint: null }),
      sessionOf(d[5]!, [{ o: 90, c: 88 }, { o: 88, c: 84 }, { o: 84, c: 84 }, { o: 84, c: 84 }]),
      sessionOf(d[6]!, flat(84)), sessionOf(d[7]!, flat(84))
    ];
    const r = run(ss, A1(50, 50, 1, 'clamp', 'entry-day'));
    const t = first(r.b);

    assert.deepEqual([t.eS, t.eK, t.eRaw], [5, 0, 90]);
    assert.deepEqual([exitOf(r.b)!.reason, exitOf(r.b)!.s, exitOf(r.b)!.k], ['decline exit', 5, 2]);
  });

  it('a position above its entry never triggers, however fast the decline', () => {
    const r = run(dip([], [[{ o: 90, c: 100 }, { o: 100, c: 100 }], [{ o: 100, c: 92 }, { o: 92, c: 91 }], flat(91), flat(91)]), A1(1, 1, 1, 'market'), G({ trailingStopPercentage: 150 }));

    assert.equal(r.b.rc.summary.declineExits, 0);
  });
});

describe('A3 early stop', () => {
  it('acts only inside its window; a gap fills at the opening print (not a loss cap)', () => {
    const path = dip([], [flat(89), flat(89), flat(89), [{ o: 85, c: 84 }, { o: 84, c: 84 }], flat(84)]);
    const inWindow = run(path, { earlyStop: { mode: 'on', stopTenths: 40, sessions: 4 } }); // level 86.4; the gap on session 8 (age 4)
    const e = exitOf(inWindow.b)!;

    assert.equal(e.reason, 'early stop gap');
    assert.equal(e.raw, 85);
    assert.ok(e.raw < 90 * 0.96);
    assert.equal(inWindow.b.rc.summary.earlyGapExits, 1);
    assert.equal(exitOf(run(path, { earlyStop: { mode: 'on', stopTenths: 40, sessions: 3 } }).b), undefined); // the window ended at age 3
  });

  it('a tighter early stop wins over the always-on protective stop inside its window; the protective stop keeps acting after it', () => {
    const path = dip([], [flat(89), flat(89), [{ o: 89, c: 86 }, { o: 86, c: 82 }], flat(80)]);
    const r = run(path, { protectiveStop: { mode: 'on', stopDistanceTenths: 90 }, earlyStop: { mode: 'on', stopTenths: 30, sessions: 3 } });

    assert.equal(exitOf(r.b)!.reason, 'early stop');
    assert.equal(exitOf(r.b)!.raw, 90 * 0.97);

    const late = run(path, { protectiveStop: { mode: 'on', stopDistanceTenths: 90 }, earlyStop: { mode: 'on', stopTenths: 30, sessions: 2 } });

    // outside the early window the 9% protective stop (81.9) is not reached on session 7 (low 82); session 8 opens at 80
    assert.equal(exitOf(late.b)!.reason, 'protective stop gap');
    assert.equal(exitOf(late.b)!.raw, 80);
    assert.equal(exitOf(late.b)!.s, 8);
  });

  it('entry-day early stop exits after the fill on the entry session; next-session waits', () => {
    const path = dip([{ o: 90.5, c: 87 }, { o: 87, c: 87 }], [flat(87), flat(87)]);
    const ed = run(path, { earlyStop: { mode: 'on', stopTenths: 30, sessions: 2, activation: 'entry-day' } });

    assert.equal(exitOf(ed.b)!.reason, 'early stop');
    assert.equal(exitOf(ed.b)!.s, 4);
    assert.equal(ed.b.rc.summary.entryDayExits, 1);

    const ns = run(path, { earlyStop: { mode: 'on', stopTenths: 30, sessions: 2 } });

    assert.equal(exitOf(ns.b)!.s, 5); // the next session's opening print (87 ≤ 87.3)
    assert.equal(exitOf(ns.b)!.reason, 'early stop gap');
  });
});

describe('B2–B4 post-loss re-entry restriction', () => {
  // the dip-buy at 90; an early stop at 6% exits at 84.6 on session 5 (net ≈ −6.1%); then repeated deep dips and rebounds
  const dipAgain: Bar[] = [{ o: 84, c: 84 }, { o: 84, c: 83 }, { o: 83, c: 84.5 }, { o: 84.5, c: 85 }];
  const scenario = sessions([
    flat(100), flat(100), flat(100), flat(100),
    [{ o: 95, c: 95 }, { o: 95, c: 89.5 }, { o: 89.5, c: 89 }, { o: 89, c: 90 }, { o: 90, c: 90.5 }],
    [{ o: 88, c: 88 }, { o: 88, c: 86 }, { o: 86, c: 84 }, { o: 84, c: 84 }],
    dipAgain, dipAgain, dipAgain, dipAgain, flat(85), flat(85)
  ]);
  const early6 = { earlyStop: { mode: 'on' as const, stopTenths: 60, sessions: 5 } };
  const withRe = (re: D1RiskControls3['reentry']) => run(scenario, { ...early6, reentry: re });
  const releaseOf = (b: RiskVBook3) => b.rc.events3.find((e) => e.type === 'reentry released');

  it('baseline: the early stop exits the dip-buy at a severe loss and the book re-enters the next session', () => {
    const r = run(scenario, early6);

    assert.equal(exitOf(r.b)!.reason, 'early stop');
    assert.ok(r.b.trades[0]!.vNet < -6000 && r.b.trades[0]!.vNet > -6500);
    assert.equal(r.b.trades[1]!.dS, 6);
  });

  it('a loss below the severity threshold does not arm; a severe one does and refuses the next armings', () => {
    assert.equal(withRe({ mode: 'on', severityTenths: 70, method: 'cooldown', cooldownSessions: 2 }).b.rc.summary.reentryArms, 0);

    const r = withRe({ mode: 'on', severityTenths: 50, method: 'cooldown', cooldownSessions: 2 });

    assert.equal(r.b.rc.summary.reentryArms, 1);
    assert.equal(r.b.rc.summary.reentryBlockedSessions, 2); // sessions 6 and 7
    // cooldown 2: refused through session 5 + 2 = 7, released at its close; on session 8 the 3-session reference high
    // (88) no longer gives a 10% dip at 84: release is not a buy signal, and no entry follows
    assert.equal(releaseOf(r.b)!.date, r.ds.dates[7]);
    assert.equal(r.b.trades.length, 1);
    assert.deepEqual(
      r.b.rc.events3.filter((e) => e.type === 'arming refused (reentry)').map((e) => e.date),
      [r.ds.dates[6], r.ds.dates[7]]
    );
  });

  it('rebound release: at the first close ≥ the post-exit running low × (1 + U), effective the next session', () => {
    const r = withRe({ mode: 'on', severityTenths: 20, method: 'rebound', reboundTenths: 20 }); // low 83 (session 6) → 84.66 ≤ 85

    assert.equal(releaseOf(r.b)!.reason, 'rebound');
    assert.equal(releaseOf(r.b)!.date, r.ds.dates[6]);
    assert.equal(r.b.trades[1]!.dS, 7);
  });

  it('adaptive deeper release: a close ≤ exit × (1 − D) releases in that minute and normal entry rules then apply', () => {
    const r = withRe({ mode: 'on', severityTenths: 20, method: 'adaptive', deeperTenths: 10, reboundTenths: 300 }); // 83 ≤ 84.6 × 0.99

    assert.equal(releaseOf(r.b)!.reason, 'deeper');
    assert.equal(releaseOf(r.b)!.date, r.ds.dates[6]);
    assert.equal(r.b.trades[1]!.dS, 6); // arms at the releasing minute (83), the rebound decides at 84.5
  });

  it('upCloses and sma releases at the close that confirms them; expiry ends a latch without recovery', () => {
    const up = withRe({ mode: 'on', severityTenths: 20, method: 'upCloses', upCloses: 2 }); // 85 > 84 (s6), 85 = 85 (s7: not up)

    assert.equal(releaseOf(up.b), undefined);
    assert.equal(up.b.trades.length, 1);

    const sma = withRe({ mode: 'on', severityTenths: 20, method: 'sma', smaSessions: 3 }); // s6 close 85 > mean(90.5, 84, 85)? no; s7 85 > mean(84, 85, 85) yes

    assert.equal(releaseOf(sma.b)!.reason, 'sma');
    assert.equal(releaseOf(sma.b)!.date, sma.ds.dates[7]);

    const exp = withRe({ mode: 'on', severityTenths: 20, method: 'upCloses', upCloses: 5, maxSessions: 2 });

    assert.equal(releaseOf(exp.b)!.reason, 'expired');
    assert.equal(releaseOf(exp.b)!.date, exp.ds.dates[7]);
  });

  it('a financing-only loss never arms at the default materiality (0.5%); a severe repeat loss re-arms', () => {
    // a dip-buy held flat to its 3-day maximum hold: sold at 90 at the next minute after the open, net ≈ −$190
    const tiny = run(dip([], [[{ o: 90, c: 90 }, { o: 90, c: 90 }, { o: 90, c: 90 }], flat(90), flat(90)]), { reentry: { mode: 'on', severityTenths: 5, method: 'cooldown', cooldownSessions: 3 } }, G({ maximumHoldDays: 3 }));

    assert.equal(exitOf(tiny.b)!.reason, 'maximum hold');
    assert.ok(tiny.b.trades[0]!.vNet < 0 && tiny.b.trades[0]!.vNet > -500);
    assert.equal(tiny.b.rc.summary.reentryArms, 0);

    const twice = withRe({ mode: 'on', severityTenths: 20, method: 'cooldown', cooldownSessions: 1 });

    assert.ok((twice.b.rc.summary.reentryArms ?? 0) >= 1);
  });
});

describe('causality and determinism', () => {
  it('80 random paths × random RC 3 controls: a truncated history gives the same decisions, fills and restriction events through its end; reruns are identical', () => {
    const r = rng(77);
    let exits = 0;

    for (let i = 0; i < 80; i++) {
      const days = randomPath(r, 36);
      const g = randomGrid(r);
      const c = randomRc3(r, randomRc2(r, g));
      const all = pathOf(days);
      const m = 18 + Math.floor(r() * 14);
      const full = run(all, c, g);
      const cut = run(all.slice(0, m + 1), c, g);

      assert.deepEqual(behaviour(run(all, c, g).b), behaviour(full.b));
      for (const t of cut.b.trades) {
        const u = full.b.trades.find((x) => x.id === t.id)!;

        assert.ok(u, `path ${i}: trade ${t.id} missing in the full run`);
        assert.equal(u.dS, t.dS);
        assert.equal(u.dT, t.dT);
        assert.equal(u.eS, t.eS);
        assert.equal(u.eK, t.eK);
        if (!t.open) {
          assert.deepEqual(u.fills, t.fills, `path ${i}: trade ${t.id}`);
          exits++;
        }
      }
      const evCut = cut.b.rc.events3.filter((e) => e.type !== 'reentry open at end' && e.type !== 'arming refused (reentry)');
      const evFull = full.b.rc.events3.filter((e) => e.type !== 'arming refused (reentry)' && e.t <= cut.ds.sCloseTime[m]! && e.type !== 'reentry open at end');

      assert.deepEqual(evFull, evCut, `path ${i}`);
    }
    assert.ok(exits > 40, `only ${exits} exits`);
  });
});
