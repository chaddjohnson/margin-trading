// An INDEPENDENT oracle of the emergency policy, written from the study's PROTOCOL.md §2.1 and §2.4 (not from book.ts),
// compared with the engine's complete event ledgers on many seeded random minute paths (brief §4):
//   level and fills  liq(P) = q × (P × (1 − c)) − C − I(s), q = C ÷ (e × (1 + c)), I(s) = C × rate × (days ÷ 365); the
//                    inclusive integer trigger −liq × 10,000 ≥ T × C; the resting level is the largest double meeting it;
//                    a low fill is at the level, a gap at the session's opening print, an open at that minute's open;
//                    the normalization is by the modeled principal (any principal gives the same level and loss T × C);
//   restriction      the episode low from the raw bars (strictly after the fill bar; the fill bar's own low only for an
//                    opening-print fill; every later minute; each complete session close), a strictly lower value is a
//                    new low (an equal one is not), S counted at completed closes after the exit session, R = close ÷ low
//                    − 1 in integer form, release per family AT one close, eligibility from the next session, no expiry;
//                    no D1·GDX decision while restricted; refusals only inside the restriction.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MarketSession } from '#types';
import { datasetOf } from '../../d1-risk-controls/tests/fixtures.ts';
import { type Day, crash, grid, pathOf, recovery, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import type { D1RiskControls2 } from '../../d1-risk-controls-rc2/config.ts';
import { baseFriction } from '../../vg-d1-growth-joint/books.ts';
import { type EmergencyVBook, isEmergency, runD1BookEmergency } from '../../d1-gdx-emergency-protection/book.ts';
import { emergencyLevel, nextUp } from '../../d1-gdx-emergency-protection/level.ts';
import type { EmergencyPolicy } from '../../d1-gdx-emergency-protection/policy.ts';
import { nEmergency } from '../portfolio.ts';

const C = 100_000;
const COST = 5;
const RATE = 0.11;
const SECONDS_PER_YEAR = 365 * 86400;
const OPENING_PRINT = new Set(['opening trade', 'minute open through stop', 'first trade after decision']);

// ----- the oracle (protocol §2.1) -----
const oracleLiq = (e: number, interest: number, p: number) => {
  const q = C / (e * (1 + COST / 10000));

  return q * (p * (1 - COST / 10000)) - C - interest;
};
const oracleTriggers = (e: number, interest: number, p: number, tBps: number) =>
  -oracleLiq(e, interest, p) * 10000 >= tBps * C;
const oracleInterest = (entrySessionTime: number, sessionTime: number) =>
  C * RATE * ((sessionTime - entrySessionTime) / SECONDS_PER_YEAR);
const closedFormLevel = (e: number, interest: number, tBps: number) => {
  const q = C / (e * (1 + COST / 10000));

  return (C + interest - (tBps * C) / 10000) / (q * (1 - COST / 10000));
};

// a seeded random walk of sessions (gaps, drifts, wicks), as the study's book tests use
const randomDays = (seed: number, n = 45): Day[] => {
  let x = seed >>> 0;
  const rnd = () => (x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  let p = 100;
  const out: Day[] = [];

  for (let i = 0; i < n; i++) {
    const open = Math.max(5, p * (1 + (rnd() - 0.56) * 0.1));
    const closes: number[] = [];
    let q = open;

    for (let k = 0; k < 2 + Math.floor(rnd() * 6); k++) {
      q = Math.max(5, q * (1 + (rnd() - 0.52) * 0.05));
      closes.push(Math.round(q * 100) / 100);
    }
    out.push({ open: Math.round(open * 100) / 100, closes });
    p = closes.at(-1)!;
  }
  return out;
};

// Gap some minutes down inside sessions: the bar opens 6 % below the previous close (its low and the session low follow).
const minuteGaps = (sessions: MarketSession[], seed: number): MarketSession[] => {
  let x = seed >>> 0;
  const rnd = () => (x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32;

  return sessions.map((m) => {
    if (m.bars.length < 3 || rnd() < 0.5) return m;

    const k = 1 + Math.floor(rnd() * (m.bars.length - 1));
    const bars = m.bars.map((b, i) => {
      if (i !== k) return b;

      const open = Math.round(b.open * 0.94 * 100) / 100;

      return { ...b, open, low: Math.min(open, b.close), high: Math.max(open, b.close) };
    });

    return { ...m, bars, low: Math.min(...bars.map((b) => b.low)), high: Math.max(...bars.map((b) => b.high)) };
  });
};

const nOriginalGdx = nEmergency().base.cfg!.controls!.books['D1:GDX'] as D1RiskControls2;
const controlSets: (D1RiskControls2 | null)[] = [
  nOriginalGdx,
  null,
  { protectiveStop: { mode: 'on', stopDistanceTenths: 60, activation: 'entry-day' } }
];
const policies: EmergencyPolicy[] = [
  { family: 'AND', tBps: 975, n: 1, rBps: 100 }, // N/emergency
  { family: 'AND', tBps: 700, n: 3, rBps: 400 },
  { family: 'OR', tBps: 750, n: 2, rBps: 150 },
  { family: 'STAB', tBps: 800, n: 2 },
  { family: 'REC', tBps: 850, rBps: 250 },
  { family: 'NONE', tBps: 900 }
];

interface Tally {
  exits: number;
  gap: number;
  open: number;
  low: number;
  entrySession: number;
  releases: number;
  openAtEnd: number;
  newLows: number;
  refusals: number;
  equalRetests: number;
}

// The full check of one book run against the oracle. Returns what was exercised.
const check = (
  label: string,
  sessions: MarketSession[],
  policy: EmergencyPolicy,
  controls: D1RiskControls2 | null,
  tally: Tally
) => {
  const ds = datasetOf(sessions);
  const b: EmergencyVBook = runD1BookEmergency(ds, 'GDX', grid(), controls, policy, {
    armStart: 0,
    accountingStart: 0,
    endIndex: ds.sessionCount - 1,
    friction: baseFriction
  });
  const where = `${label} ${JSON.stringify(policy)} ${JSON.stringify(controls)}`;
  const emOf = new Map(b.em.trades.map((t) => [t.trade, t]));

  // ----- level and fills (§2.1) -----
  const exits: { s: number; k: number; t: number; raw: number; execution: string }[] = [];

  for (const v of b.trades) {
    const f = v.fills[0];

    if (!f || !isEmergency(f.reason)) continue;

    const log = emOf.get(v.id)!;
    const g = log.trigger!;
    const interest = f.s === v.eS ? 0 : oracleInterest(ds.sTime[v.eS]!, ds.sTime[f.s]!);
    const lvl = closedFormLevel(v.eRaw, interest, policy.tBps);

    assert.ok(g, `${where}: an emergency exit without its trigger log`);
    assert.ok(Math.abs(g.level - lvl) <= 4 * Number.EPSILON * lvl, `${where}: level ${g.level} vs closed form ${lvl}`);
    assert.ok(
      oracleTriggers(v.eRaw, interest, g.level, policy.tBps),
      `${where}: the level does not trigger (inclusive)`
    );
    assert.ok(
      !oracleTriggers(v.eRaw, interest, nextUp(g.level), policy.tBps),
      `${where}: one ulp above the level still triggers`
    );
    assert.equal(
      g.level,
      emergencyLevel({ shares: C / (v.eRaw * (1 + COST / 10000)), principal: C, interest, costBps: COST }, policy.tBps)
    );

    const start = ds.sBarStart[f.s]!;

    if (g.kind === 'low') {
      assert.equal(f.raw, g.level, `${where}: a low fill is at the level`);
      assert.ok(ds.bLow[start + f.k]! <= g.level, `${where}: the minute's low did not reach the level`);
      assert.ok(
        Math.abs(v.vNet + (policy.tBps * C) / 10000) < 0.005,
        `${where}: a level fill realizes T × C to the cent (${v.vNet})`
      );
      assert.ok(-v.vNet * 10000 >= policy.tBps * C - 1e-6);
      tally.low++;
    } else if (g.kind === 'gap') {
      assert.equal(f.raw, ds.bOpen[start]!, `${where}: a gap fills at the opening print`);
      assert.ok(f.raw <= g.level);
      assert.ok(-oracleLiq(v.eRaw, interest, f.raw) * 10000 >= policy.tBps * C);
      tally.gap++;
    } else {
      assert.equal(f.raw, ds.bOpen[start + f.k]!, `${where}: an open fill is at that minute's open`);
      assert.ok(f.raw <= g.level);
      tally.open++;
    }
    if (g.entrySession) tally.entrySession++;
    exits.push({ s: f.s, k: f.k, t: f.t, raw: f.raw, execution: g.execution });
    tally.exits++;
  }

  // ----- the restriction state machine (§2.4), replayed from the raw bars -----
  if (policy.family === 'NONE') {
    assert.equal(b.em.restriction.length, 0, `${where}: NONE arms nothing`);
    return;
  }

  type Ev = (typeof b.em.restriction)[number];
  const expected: Partial<Ev>[] = [];
  const spans: { from: number; to: number; fromT: number; toT: number }[] = [];
  type State = {
    exitS: number;
    exitBar: number;
    exitT: number;
    openingPrint: boolean;
    low: number;
    S: number;
    newLow: boolean;
  };
  let st = null as State | null;
  let next = 0;

  for (let s = 0; s < ds.sessionCount; s++) {
    if (s === 0) continue; // the book's first simulated session is accountingStart + 1
    const start = ds.sBarStart[s]!;
    const count = ds.sBarCount[s]!;

    for (let k = 0; k <= count; k++) {
      // an emergency exit at (s, k) arms a restriction (k = count: the closing print)
      while (next < exits.length && exits[next]!.s === s && exits[next]!.k === k) {
        assert.equal(st, null, `${where}: an emergency exit while restricted`);
        const e = exits[next++]!;

        st = {
          exitS: s,
          exitBar: k,
          exitT: e.t,
          openingPrint: k < count && OPENING_PRINT.has(e.execution),
          low: e.raw,
          S: 0,
          newLow: false
        };
        expected.push({ type: 'restriction armed', date: ds.dates[s]!, exitRaw: e.raw, exitBar: k });
      }
      if (k === count || !st) continue;
      const eligible = s > st.exitS || k > st.exitBar || (k === st.exitBar && st.openingPrint);
      const low = ds.bLow[start + k]!;

      if (eligible && low < st.low) {
        expected.push({ type: 'new low', date: ds.dates[s]!, previous: st.low, low, t: ds.bTime[start + k]! });
        st.low = low;
        st.newLow = true;
      } else if (eligible && low === st.low) tally.equalRetests++;
    }
    if (!st) continue;

    const close = ds.sClose[s]!;
    const complete = count > 0 && Number.isFinite(close);

    if (complete && close < st.low) {
      expected.push({ type: 'new low', date: ds.dates[s]!, previous: st.low, low: close, t: ds.sCloseTime[s]! });
      st.low = close;
      st.newLow = true;
    }

    let release = false;
    let stable: boolean | null = null;
    let recovered: boolean | null = null;

    if (s === st.exitS) st.S = 0;
    else if (complete) {
      st.S = st.newLow ? 0 : st.S + 1;
      stable = policy.n !== undefined ? st.S >= policy.n : null;
      recovered = policy.rBps !== undefined ? close * 10000 >= st.low * (10000 + policy.rBps) : null;
      release =
        policy.family === 'STAB'
          ? stable!
          : policy.family === 'REC'
            ? recovered!
            : policy.family === 'AND'
              ? stable! && recovered!
              : stable! || recovered!;
    }
    expected.push({
      type: 'close',
      date: ds.dates[s]!,
      close,
      low: st.low,
      S: st.S,
      stable,
      recovered,
      release,
      complete
    });
    st.newLow = false;
    if (release) {
      expected.push({ type: 'restriction released', date: ds.dates[s]!, close, low: st.low, S: st.S });
      spans.push({ from: st.exitS, to: s, fromT: st.exitT, toT: ds.sCloseTime[s]! });
      st = null;
      tally.releases++;
    }
  }
  const open = st as State | null; // assigned inside the loops (TypeScript's narrowing cannot see it)

  if (open) {
    expected.push({ type: 'restriction open at end', date: ds.dates.at(-1)!, low: open.low, S: open.S });
    spans.push({ from: open.exitS, to: Infinity, fromT: open.exitT, toT: Infinity });
    tally.openAtEnd++;
  }
  assert.equal(next, exits.length, `${where}: an emergency exit the oracle never reached`);

  // the engine's events of the oracle's kinds, compared field by field (refusals are checked separately below)
  const engine = b.em.restriction.filter((e) => e.type !== 'arming refused (restriction)');

  assert.equal(
    engine.length,
    expected.length,
    `${where}: ${engine.length} engine events vs ${expected.length} oracle events`
  );
  expected.forEach((x, i) => {
    const e = engine[i] as unknown as Record<string, unknown>;

    for (const [key, want] of Object.entries(x))
      assert.deepEqual(e[key], want, `${where}: event ${i} (${String(x.type)}).${key}`);
    if (x.type === 'new low') tally.newLows++;
  });

  // no D1·GDX decision while restricted (after the emergency fill through the release close); refusals only inside
  for (const v of b.trades)
    for (const sp of spans)
      assert.ok(!(v.dT > sp.fromT && v.dT <= sp.toT), `${where}: a decision on ${ds.dates[v.dS]} inside a restriction`);
  for (const r of b.em.restriction.filter((e) => e.type === 'arming refused (restriction)')) {
    const s = ds.dates.indexOf(r.date);

    assert.ok(
      spans.some((sp) => s > sp.from && s <= sp.to),
      `${where}: a refusal on ${r.date} outside every restriction`
    );
    tally.refusals++;
  }
};

test('independent oracle: level, fills and the restriction state machine equal the engine on 400 seeded paths × 6 policies × 3 control sets', (t) => {
  const tally: Tally = {
    exits: 0,
    gap: 0,
    open: 0,
    low: 0,
    entrySession: 0,
    releases: 0,
    openAtEnd: 0,
    newLows: 0,
    refusals: 0,
    equalRetests: 0
  };
  const paths: [string, MarketSession[]][] = [
    ['crash', pathOf(crash)],
    ['recovery', pathOf(recovery)],
    ['whipsaw', pathOf(whipsaw)],
    ...Array.from(
      { length: 357 },
      (_, i) => [`random ${7000 + i}`, pathOf(randomDays(7000 + i))] as [string, MarketSession[]]
    ),
    // intra-session gaps: a minute that OPENS below the previous close (fills at that minute's open)
    ...Array.from(
      { length: 40 },
      (_, i) =>
        [`minute gaps ${8000 + i}`, minuteGaps(pathOf(randomDays(8000 + i)), 8000 + i)] as [string, MarketSession[]]
    )
  ];

  for (const [label, days] of paths)
    for (const p of policies) for (const c of controlSets) check(label, days, p, c, tally);

  // the oracle actually exercised every rule
  assert.ok(tally.exits > 500, `only ${tally.exits} emergency exits`);
  assert.ok(tally.gap > 50 && tally.low > 50 && tally.open > 0, JSON.stringify(tally));
  assert.ok(tally.entrySession > 0, JSON.stringify(tally));
  assert.ok(tally.releases > 200 && tally.openAtEnd > 20, JSON.stringify(tally));
  assert.ok(tally.newLows > 500 && tally.refusals > 100 && tally.equalRetests > 0, JSON.stringify(tally));
  t.diagnostic(`exercised: ${JSON.stringify(tally)}`);
});

test('normalization by the modeled principal: any principal gives the same resting level and a loss of T × principal', () => {
  for (const e of [12.34, 26.82, 82.94, 117.17])
    for (const days of [0, 6, 13, 28])
      for (const principal of [25_000, 100_000, 250_000, 1_000_000]) {
        const shares = principal / (e * (1 + COST / 10000));
        const interest = principal * RATE * ((days * 86400) / SECONDS_PER_YEAR);
        const x = { shares, principal, interest, costBps: COST };
        const L = emergencyLevel(x, 975);
        const ref = emergencyLevel(
          {
            shares: C / (e * (1 + COST / 10000)),
            principal: C,
            interest: C * RATE * ((days * 86400) / SECONDS_PER_YEAR),
            costBps: COST
          },
          975
        );
        const liq = shares * (L * (1 - COST / 10000)) - principal - interest;

        assert.ok(Math.abs(L - ref) <= 8 * Number.EPSILON * ref, `level ${L} vs ${ref} at principal ${principal}`);
        assert.ok(-liq * 10000 >= 975 * principal, 'inclusive at the level');
        assert.ok(Math.abs(-liq - 0.0975 * principal) < 1e-6 * principal, `loss ${-liq} ≠ 9.75 % of ${principal}`);
        assert.ok(L < e, 'the level lies below the entry');
      }
});
