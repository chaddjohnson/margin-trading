// T1V — the volatility-normalized decline exit (research/d1-downside-protection/MECHANISM_SPEC_T1V.md) on synthetic
// minute paths (no market data is read):
//   the estimate: both methods equal a hand computation; warm-up NaN; causal (sessions ≥ s never read);
//   the threshold: max(z σ √k / 10, 1%); a flat history uses the floor;
//   the trigger: an equal decline exits in a calm regime and not in a volatile one; no trigger during the warm-up (the raw
//   A1 would); a gap-down fills at the next trade (never a loss cap); entry-day activation; carry to the next opening
//   trade; the A1 precedence (a protective stop reached first wins);
//   configuration: validation, canonical form, identity (raw A1 unchanged, a scale gives a distinct identity);
//   causality and determinism on 60 random paths × random T1V controls (a truncated history reproduces the decisions).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import type { Dataset } from '../../four-family/data.ts';
import type { D1Grid } from '../../vg-d1-growth-joint/books.ts';
import { type Bar, datasetOf, sessionOf, weekdays } from '../../d1-risk-controls/tests/fixtures.ts';
import { type Day, grid, pathOf } from '../../d1-risk-controls/tests/scenarios.ts';
import { type RiskVBook3, runD1BookRc3, volEstimate, volThreshold } from '../book.ts';
import {
  type D1RiskControls3,
  type VolMethod,
  VOL_FLOOR,
  canonicalConfig3,
  configErrors3,
  resolve3,
  riskEvalKey3,
  riskId3
} from '../config.ts';
import { type Quad, d1Placeholder } from '../../vg-d1-growth-joint/space.ts';
import { placeholder } from '../../vg-lifecycle-matched-optimization/config.ts';

const opts = (ds: Dataset) => ({ armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1 });
const G = (o: Partial<D1Grid> = {}) => grid({ maximumHoldDays: 30, intradayLossBuffer: 60, ...o });
const run = (ss: MarketSession[], c: D1RiskControls3 | null, g: D1Grid = G()) => {
  const ds = datasetOf(ss);

  return { ds, b: runD1BookRc3(ds, 'VGT', g, c, opts(ds)) };
};
const exitOf = (b: RiskVBook3, i = 0) => b.trades[i]?.fills.at(-1);
const sessions = (spec: Bar[][]): MarketSession[] => {
  const dates = weekdays(spec.length);

  return spec.map((x, i) => sessionOf(dates[i]!, x));
};
// a history of h sessions alternating closes 100 / lo (each session opens at the previous close)
const history = (h: number, lo: number): Bar[][] =>
  Array.from({ length: h }, (_, i) => {
    const prev = i === 0 ? 100 : i % 2 === 1 ? 100 : lo;
    const c = i % 2 === 0 ? 100 : lo;

    return [
      { o: prev, c: prev },
      { o: prev, c }
    ];
  });
// RC 1's dip-buy (armed at 89.5, rebound at 90, filled at the next minute's open 90; close 90.5) after the history
const DIP: Bar[] = [
  { o: 95, c: 95 },
  { o: 95, c: 89.5 },
  { o: 89.5, c: 89 },
  { o: 89, c: 90 },
  { o: 90, c: 90.5 }
];
const flat = (p: number, n = 3): Bar[] => Array.from({ length: n }, () => ({ o: p, c: p }));
const T1V = (
  L: number,
  k: number,
  method: VolMethod,
  n: number,
  z: number,
  activation?: 'entry-day'
): D1RiskControls3 => ({
  declineExit: {
    mode: 'on',
    lossTenths: L,
    lookbackSessions: k,
    reference: 'clamp',
    scale: { method, sessions: n, zTenths: z },
    ...(activation ? { activation } : {})
  }
});
const A1 = (L: number, Q: number, k: number): D1RiskControls3 => ({
  declineExit: { mode: 'on', lossTenths: L, declineTenths: Q, lookbackSessions: k, reference: 'clamp' }
});

describe('T1V volatility estimate', () => {
  const days: Bar[][] = [
    [{ o: 100, c: 100, h: 101, l: 99 }],
    [{ o: 100, c: 102, h: 103, l: 98 }],
    [{ o: 102, c: 99, h: 104, l: 97 }],
    [{ o: 95, c: 96, h: 97, l: 94 }], // a gap below the prior close
    [{ o: 96, c: 100, h: 101, l: 95 }]
  ];
  const ds = datasetOf(sessions(days));

  it('ret and atr equal a hand computation (ascending sessions, completed only); warm-up is NaN', () => {
    const C = [100, 102, 99, 96, 100];
    const H = [101, 103, 104, 97, 101];
    const Lo = [99, 98, 97, 94, 95];
    // session 4, n = 3: sessions 1, 2, 3 and the close of session 0
    let acc = 0;

    for (let j = 1; j <= 3; j++) {
      const r = C[j]! / C[j - 1]! - 1;

      acc = acc + r * r;
    }
    assert.equal(volEstimate(ds, 4, 3, 'ret'), Math.sqrt(acc / 3));

    let a = 0;

    for (let j = 1; j <= 3; j++) a = a + (Math.max(H[j]!, C[j - 1]!) - Math.min(Lo[j]!, C[j - 1]!)) / C[j - 1]!;
    assert.equal(volEstimate(ds, 4, 3, 'atr'), a / 3);
    // the gap session's true range spans the prior close (99 → low 94: 10/99)
    assert.equal(volEstimate(ds, 4, 1, 'atr'), (99 - 94) / 99);
    assert.ok(Number.isNaN(volEstimate(ds, 3, 3, 'ret'))); // needs the close of session −1
    assert.ok(Number.isNaN(volEstimate(ds, 2, 2, 'atr')));
    assert.ok(Number.isFinite(volEstimate(ds, 3, 2, 'atr')));
  });

  it('causal: changing session s or any later session never changes the estimate for s', () => {
    const changed = datasetOf(
      sessions([...days.slice(0, 4), [{ o: 50, c: 10, h: 200, l: 1 }], [{ o: 10, c: 300, h: 400, l: 5 }]])
    );

    for (const m of ['ret', 'atr'] as const)
      for (const n of [1, 2, 3]) assert.equal(volEstimate(changed, 4, n, m), volEstimate(ds, 4, n, m));
  });

  it('the threshold is max(z σ √k / 10, 1%); a flat history uses the floor; warm-up gives no threshold', () => {
    const d = resolve3(T1V(30, 2, 'ret', 3, 20)).decline!;

    assert.equal(volThreshold(ds, 4, d), Math.max((20 * volEstimate(ds, 4, 3, 'ret') * Math.sqrt(2)) / 10, VOL_FLOOR));
    assert.equal(volThreshold(ds, 3, d), undefined);

    const flatDs = datasetOf(sessions(Array.from({ length: 8 }, () => flat(50))));

    assert.equal(volEstimate(flatDs, 7, 5, 'ret'), 0);
    assert.equal(volThreshold(flatDs, 7, d), VOL_FLOOR);
  });
});

describe('T1V decline exit', () => {
  // after the fill (90, close 90.5) the next session falls to 85.5 at minute 1: entry loss 5%, 1-session decline 5.5%
  const fall: Bar[] = [
    { o: 90, c: 88 },
    { o: 88, c: 85.5 },
    { o: 85.5, c: 85.5 },
    { o: 85.5, c: 85.5 }
  ];
  const path = (lo: number, h = 14, after: Bar[][] = [fall, flat(85.5), flat(85.5)]) =>
    sessions([...history(h, lo), DIP, ...after]);

  // σ(ret, n 10) at the session after the fill: calm ≈ 2.9% (the dip session's −8.6% included), volatile ≈ 4.3%; z 1.5σ
  it('an equal decline exits in a calm regime and not in a volatile one', () => {
    const calm = run(path(99), T1V(30, 1, 'ret', 10, 15));
    const e = exitOf(calm.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 15);
    assert.equal(e.k, 2); // signal at minute 1's close, filled at minute 2's open
    assert.equal(e.raw, 85.5);

    const log = calm.b.rc.trades[0]!.decline!;

    assert.ok(log.threshold! > 0.04 && log.threshold! < 0.05, `calm threshold ${log.threshold}`);
    assert.equal(log.threshold, volThreshold(calm.ds, 15, resolve3(T1V(30, 1, 'ret', 10, 15)).decline!));

    const wild = run(path(96), T1V(30, 1, 'ret', 10, 15));

    assert.equal(exitOf(wild.b), undefined); // threshold ≈ 6.4% > 5.5%: still open
    assert.equal(wild.b.rc.summary.declineExits, 0);
    // the same raw A1 (Q = 2.7%) exits in both regimes
    assert.equal(exitOf(run(path(96), A1(30, 27, 1)).b)!.reason, 'decline exit');
    // the atr method behaves alike (a larger σ in the volatile regime)
    assert.equal(exitOf(run(path(99), T1V(30, 1, 'atr', 10, 15)).b)!.reason, 'decline exit');
    assert.equal(exitOf(run(path(96), T1V(30, 1, 'atr', 10, 15)).b), undefined);
  });

  it('no trigger during the warm-up (n + 1 completed sessions needed); the raw A1 does trigger', () => {
    assert.equal(exitOf(run(path(99), T1V(30, 1, 'ret', 60, 5)).b), undefined);
    assert.equal(exitOf(run(path(99), A1(30, 5, 1)).b)!.reason, 'decline exit');
  });

  it('a gap-down: the signal is the first minute’s close and the fill is the next trade (not a loss cap)', () => {
    const r = run(
      path(99, 14, [
        [
          { o: 80, c: 79 },
          { o: 79, c: 78 }
        ],
        flat(78),
        flat(78)
      ]),
      T1V(50, 1, 'ret', 10, 20)
    );
    const e = exitOf(r.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.k, 1);
    assert.equal(e.raw, 79);
  });

  it('entry-day activation exits a same-session collapse after the fill; next-session waits for the next session', () => {
    const dipFall: Bar[] = [...DIP, { o: 90.5, c: 88 }, { o: 88, c: 85 }, { o: 85, c: 85 }];
    const ss = sessions([...history(14, 99), dipFall, flat(85), flat(85)]);
    const ed = run(ss, T1V(50, 1, 'ret', 10, 20, 'entry-day'));
    const e = exitOf(ed.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 14);
    assert.ok(e.k > ed.b.trades[0]!.eK);
    assert.equal(ed.b.rc.summary.entryDayExits, 1);
    // next-session: R = the entry session's close (85): the next sessions are flat, no further decline
    assert.equal(exitOf(run(ss, T1V(50, 1, 'ret', 10, 20)).b), undefined);
  });

  it('a signal in the last minute carries to the next opening trade', () => {
    const lastFall: Bar[] = [
      { o: 90, c: 89 },
      { o: 89, c: 88 },
      { o: 88, c: 85 }
    ];
    const dates = weekdays(18);
    const spec = [...history(14, 99), DIP];
    const ss = [
      ...spec.map((x, i) => sessionOf(dates[i]!, x)),
      sessionOf(dates[15]!, lastFall, { closingPrint: null }), // no trade after the last minute's decision
      sessionOf(dates[16]!, [{ o: 84, c: 84 }, ...flat(84)]),
      sessionOf(dates[17]!, flat(84))
    ];
    const r = run(ss, T1V(30, 1, 'ret', 10, 20));
    const e = exitOf(r.b)!;

    assert.equal(e.reason, 'decline exit');
    assert.equal(e.s, 16);
    assert.equal(e.k, 0);
    assert.equal(e.raw, 84);
    assert.equal(r.b.rc.trades[0]!.decline!.carried, true);
  });

  it('A1 precedence: a protective stop reached in the signal minute wins', () => {
    const c: D1RiskControls3 = { ...T1V(30, 1, 'ret', 10, 15), protectiveStop: { mode: 'on', stopDistanceTenths: 40 } };
    const e = exitOf(run(path(99), c).b)!;

    // the stop level 90 × 0.96 = 86.4 is reached by minute 1's low (85.5) — the same minute as the decline signal
    assert.equal(e.reason, 'protective stop');
  });
});

describe('T1V configuration', () => {
  const q: Quad = {
    d1: { GDX: { ...d1Placeholder, maximumHoldDays: 13 }, VGT: { ...d1Placeholder, maximumHoldDays: 15 } },
    g: { GDX: placeholder, VGT: placeholder },
    first: 'D1'
  };

  it('validation: declineTenths absent, reference clamp, method and limits', () => {
    const bad = (de: unknown) => configErrors3({ version: 3, books: { 'D1:GDX': { declineExit: de } } });

    assert.deepEqual(bad(T1V(30, 2, 'ret', 20, 20).declineExit), []);
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, declineTenths: 50 }).some((e) =>
        e.includes('declineTenths must be absent')
      )
    );
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, reference: 'market' }).some((e) => e.includes('must be "clamp"'))
    );
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, scale: { method: 'std', sessions: 20, zTenths: 20 } }).length > 0
    );
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, scale: { method: 'ret', sessions: 1, zTenths: 20 } }).length > 0
    );
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, scale: { method: 'ret', sessions: 20, zTenths: 0 } }).length > 0
    );
    assert.ok(
      bad({ ...T1V(30, 2, 'ret', 20, 20).declineExit, scale: { method: 'ret', sessions: 20, zTenths: 20, x: 1 } })
        .length > 0
    );
    assert.ok(
      bad({ mode: 'on', lossTenths: 30, lookbackSessions: 2, reference: 'clamp' }).some((e) =>
        e.includes('declineTenths')
      )
    );
  });

  it('canonical form keeps the scale; raw A1 has none; distinct behaviour ⇒ distinct identity and key', () => {
    const v = { version: 3 as const, books: { 'D1:GDX': T1V(30, 2, 'atr', 20, 25, 'entry-day') } };
    const c = canonicalConfig3(v)!;

    assert.deepEqual(Object.keys(c.books['D1:GDX']!.declineExit!), [
      'mode',
      'lossTenths',
      'lookbackSessions',
      'reference',
      'scale',
      'activation'
    ]);
    assert.deepEqual(c.books['D1:GDX']!.declineExit, T1V(30, 2, 'atr', 20, 25, 'entry-day').declineExit);

    const raw = { version: 3 as const, books: { 'D1:GDX': A1(30, 25, 2) } };

    assert.equal('scale' in canonicalConfig3(raw)!.books['D1:GDX']!.declineExit!, false);

    const ids = new Set([
      riskId3(q, v),
      riskId3(q, raw),
      riskId3(q, { version: 3, books: { 'D1:GDX': T1V(30, 2, 'ret', 20, 25, 'entry-day') } }),
      riskId3(q, { version: 3, books: { 'D1:GDX': T1V(30, 2, 'atr', 21, 25, 'entry-day') } }),
      riskId3(q, { version: 3, books: { 'D1:GDX': T1V(30, 2, 'atr', 20, 26, 'entry-day') } }),
      riskId3(q, { version: 3, books: { 'D1:GDX': T1V(30, 2, 'atr', 20, 25) } }),
      riskId3(q, { version: 3, books: { 'D1:VGT': T1V(30, 2, 'atr', 20, 25, 'entry-day') } })
    ]);

    assert.equal(ids.size, 7);
    assert.ok(riskEvalKey3('D24', q, {}, v).endsWith(`|rc3:${JSON.stringify(c)}`));
    assert.deepEqual(resolve3(T1V(30, 2, 'atr', 20, 25)).decline!.vol, { method: 'atr', n: 20, z: 25 });
    assert.ok(Number.isNaN(resolve3(T1V(30, 2, 'atr', 20, 25)).decline!.Q));
    assert.equal('vol' in resolve3(A1(30, 25, 2)).decline!, false); // raw A1's resolved form is unchanged
  });
});

describe('T1V causality and determinism', () => {
  const rng = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;

    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randomPath = (r: () => number, n: number): Day[] => {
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

  it('60 random paths × random T1V controls: a truncated history reproduces the full run’s decisions; reruns identical', () => {
    const r = rng(4242);
    let exits = 0;
    let t1vExits = 0;

    for (let i = 0; i < 60; i++) {
      const days = randomPath(r, 40);
      const g = grid({
        targetPercentChange: 30 + Math.floor(r() * 80),
        trailingBuyPercentage: 1 + Math.floor(r() * 30),
        trailingStopPercentage: 20 + Math.floor(r() * 100),
        maximumHoldDays: 1 + Math.floor(r() * 10),
        tickWindowSize: 1 + Math.floor(r() * 5),
        intradayLossBuffer: Math.floor(r() * 50)
      });
      const c = T1V(
        5 + Math.floor(r() * 60),
        1 + Math.floor(r() * 5),
        r() < 0.5 ? 'ret' : 'atr',
        2 + Math.floor(r() * 8),
        1 + Math.floor(r() * 40),
        r() < 0.5 ? 'entry-day' : undefined
      );

      if (r() < 0.4) c.protectiveStop = { mode: 'on', stopDistanceTenths: 20 + Math.floor(r() * 150) };

      const all = pathOf(days);
      const m = 20 + Math.floor(r() * 14);
      const full = run(all, c, g);
      const cut = run(all.slice(0, m + 1), c, g);

      assert.deepEqual(run(all, c, g).b.trades, full.b.trades);
      t1vExits += full.b.rc.summary.declineExits ?? 0;
      for (const t of cut.b.trades) {
        const u = full.b.trades.find((x) => x.id === t.id)!;

        assert.ok(u, `path ${i}: trade ${t.id} missing in the full run`);
        assert.equal(u.eS, t.eS);
        assert.equal(u.eK, t.eK);
        if (!t.open) {
          assert.deepEqual(u.fills, t.fills, `path ${i}: trade ${t.id}`);
          exits++;
        }
      }
    }
    assert.ok(exits > 30, `only ${exits} exits`);
    assert.ok(t1vExits > 10, `only ${t1vExits} T1V exits`);
  });
});
