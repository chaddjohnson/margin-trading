// gpu-phase14 (gate CDB): the PLANTED post-cap reentry cooldown scenarios. Real D1 books (the accepted rules, no market
// data) on seeded synthetic pool doors — the fixture family of src/gpu-phase12/fixtures.ts: holidays (missing weekdays),
// early closes, one-minute sessions, correlated gaps — with short per-book caps and cooldowns. For each predeclared EVENT
// CLASS the scenario is the FIRST (seed, subject) of a deterministic enumeration whose CPU reference run shows the event
// (a predeclared predicate on the detail record: the funding log, the lots, the books). The selection never looks at a
// GPU output. tools/gpu-phase14/cooldown-census.ts then evaluates every scenario on the CPU reference AND the GPU,
// requires bit-identical records, books, pooled replays and envelopes, re-checks the class predicate and the independent
// window rule on the GPU's own outputs, and evaluates the expiry TWIN (the same scenario with N + 1, whose decision at
// the old expiry open must be refused by the cooldown).
//   Classes: profitable and losing funded cap exits that arm a window with a refusal; several refusals in one window; a
//   decision at the expiry open S + N granted; a decision in the last window session S + N − 1 refused; a holiday, an
//   early close and a one-minute session inside a window before a refusal; a window past the door's end; another book
//   granted inside a window; a refusal while another book holds the slot; a virtual-only cap exit of a cooled book
//   followed by its own decision inside what would be a window (not refused by the cooldown); a funded non-cap exit of a
//   cooled book followed by its decision within N sessions (not refused by the cooldown); a cooled emergency book refused;
//   a blackout inside a window (blackout first); a decision of another book at a funded cap-exit instant (slot occupied);
//   a cooldown refusal in the cap-exit session itself (optional: reported when the D1 rules produce one).
import { poolFixtureDoor } from './fixtures.ts';
import { capScenarios } from './capScenarios.ts';
import { randomPoolSubjects } from './poolSubjects.ts';
import { type PoolCandidate, type PoolEvalOptions, canonicalCandidate } from '../d1-pools/config.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import { runPoolCandidate } from '../d1-pools/evaluate.ts';
import type { PoolResultN, VBookN } from '../d1-pools/pool.ts';
import { topologyOf, bookIdsOf } from '../d1-pools/topology.ts';
import { CAP_REASON } from '../d1-hold-cap/config.ts';
import { COOLDOWN_REASON } from '../d1-cap-cooldown/config.ts';

export interface CdRun {
  books: readonly VBookN[];
  result: PoolResultN;
}

export interface CdScenario {
  name: string; // the event class
  source: string; // seed, size, subject index, cap, cooldown, options (how the deterministic search found it)
  door: PoolDoor;
  cand: PoolCandidate;
  options: PoolEvalOptions;
  optional?: boolean; // reported when found; not required
}

export interface Window {
  book: string;
  s: number; // the cap-exit session S
  t: number; // the cap-exit instant
  until: number; // S + N: the first eligible session
  lotNet: number;
}

// the armed windows of a run (funded cap exits of cooled books)
export const windowsOf = (x: CdRun, cooldown: Record<string, number>): Window[] =>
  x.result.lots
    .filter((l) => !l.open && l.fills.at(-1)!.reason === CAP_REASON && cooldown[l.book] !== undefined)
    .map((l) => ({
      book: l.book,
      s: l.fills.at(-1)!.s,
      t: l.fills.at(-1)!.t,
      until: l.fills.at(-1)!.s + cooldown[l.book]!,
      lotNet: l.net
    }));

// the window of a decision: the latest window of the same book armed strictly before the decision instant (decisions
// precede same-instant exits)
export const windowOfDecision = (ws: readonly Window[], f: { book: string; t: number }) =>
  ws.filter((w) => w.book === f.book && w.t < f.t).at(-1);

// the independent window rule: every cooldown refusal inside an armed window; every decision inside one refused by the
// cooldown or an earlier-precedence reason (empty list = holds)
export const windowViolations = (x: CdRun, cooldown: Record<string, number>): string[] => {
  const ws = windowsOf(x, cooldown);
  const out: string[] = [];

  for (const f of x.result.funding) {
    const w = windowOfDecision(ws, f);
    const armed = w !== undefined && f.s < w.until;

    if (f.reason === COOLDOWN_REASON && !armed) out.push(`${f.book}#${f.trade} refused outside a window`);
    if (armed && !['component disabled', 'before the funding start', 'blackout', COOLDOWN_REASON].includes(f.reason))
      out.push(`${f.book}#${f.trade} inside a window but '${f.reason || 'granted'}'`);
  }
  return out;
};

const cdOf = (c: PoolCandidate) =>
  Object.fromEntries(
    Object.entries(c.cooldown?.books ?? {}).map(([b, v]) => [b, (v as { sessions: number }).sessions])
  );

// ----- the class predicates (true = the run shows the event) -----
type Pred = (x: CdRun, door: PoolDoor, c: PoolCandidate) => boolean;
const W = (x: CdRun, c: PoolCandidate) => windowsOf(x, cdOf(c));
const refusalsIn = (x: CdRun, w: Window) =>
  x.result.funding.filter((f) => f.book === w.book && f.reason === COOLDOWN_REASON && f.t > w.t && f.s < w.until);
const funded = (x: CdRun) => new Set(x.result.lots.map((l) => `${l.book}#${l.trade.id}`));
const earlyClose = (door: PoolDoor, s: number) => {
  const ds = door.sym[door.symbols[0]!]!.ds;

  return ds.sCloseTime[s]! - ds.sTime[s]! < 20 * 3600; // a 13:00 New York close (sTime: the session date's midnight)
};
const weekdayGap = (door: PoolDoor, a: number, b: number) => {
  // a missing weekday (a holiday) between sessions a and b
  for (let s = a; s < b; s++) {
    const d0 = Date.parse(door.dates[s]!);
    const d1 = Date.parse(door.dates[s + 1]!);

    for (let t = d0 + 86400_000; t < d1; t += 86400_000) {
      const wd = new Date(t).getUTCDay();

      if (wd !== 0 && wd !== 6) return true;
    }
  }
  return false;
};
const oneMinute = (door: PoolDoor, s: number) => door.symbols.every((y) => door.sym[y]!.ds.sBarCount[s] === 1);

export const CLASSES: Record<string, { pred: Pred; optional?: boolean }> = {
  'profitable-cap-exit-arms': { pred: (x, _d, c) => W(x, c).some((w) => w.lotNet > 0 && refusalsIn(x, w).length > 0) },
  'losing-cap-exit-arms': { pred: (x, _d, c) => W(x, c).some((w) => w.lotNet < 0 && refusalsIn(x, w).length > 0) },
  'several-refusals-one-window': { pred: (x, _d, c) => W(x, c).some((w) => refusalsIn(x, w).length >= 2) },
  // (the book's FIRST window: its expiry twin with N + 1 is identical up to the cap exit — expiryTwin)
  'expiry-open-granted': {
    pred: (x, _d, c) => {
      const ws = W(x, c);

      return ws.some(
        (w) =>
          !ws.some((v) => v.book === w.book && v.t < w.t) &&
          x.result.funding.some((f) => f.book === w.book && f.s === w.until && f.outcome === 'granted')
      );
    }
  },
  'last-window-session-refused': {
    pred: (x, _d, c) => W(x, c).some((w) => refusalsIn(x, w).some((f) => f.s === w.until - 1 && w.until - 1 > w.s))
  },
  'holiday-inside-window': {
    pred: (x, d, c) => W(x, c).some((w) => refusalsIn(x, w).some((f) => weekdayGap(d, w.s, f.s)))
  },
  'early-close-inside-window': {
    pred: (x, d, c) =>
      W(x, c).some((w) =>
        refusalsIn(x, w).some((f) =>
          Array.from({ length: f.s - w.s + 1 }, (_, i) => w.s + i).some((s) => earlyClose(d, s))
        )
      )
  },
  'one-minute-session-inside-window': {
    pred: (x, d, c) =>
      W(x, c).some((w) =>
        refusalsIn(x, w).some((f) =>
          Array.from({ length: f.s - w.s + 1 }, (_, i) => w.s + i).some((s) => oneMinute(d, s))
        )
      )
  },
  'window-past-door-end': { pred: (x, d, c) => W(x, c).some((w) => w.until - 1 > d.sessions - 1) },
  'other-book-granted-inside-window': {
    pred: (x, _d, c) =>
      W(x, c).some((w) =>
        x.result.funding.some((f) => f.book !== w.book && f.outcome === 'granted' && f.t > w.t && f.s < w.until)
      )
  },
  'refusal-while-slot-occupied': {
    pred: (x, _d, c) => W(x, c).some((w) => refusalsIn(x, w).some((f) => f.occupantBook !== null))
  },
  'virtual-cap-exit-never-arms': {
    pred: (x, _d, c) => {
      const cd = cdOf(c);
      const fu = funded(x);

      return x.books.some(
        (b) =>
          cd[b.book] !== undefined &&
          b.trades.some((t, i) => {
            const f = t.fills.at(-1);
            const next = b.trades[i + 1];

            return (
              !!f &&
              f.reason === CAP_REASON &&
              !fu.has(`${b.book}#${t.id}`) &&
              !!next &&
              next.dS < f.s + cd[b.book]! &&
              x.result.funding.some((r) => r.book === b.book && r.trade === next.id && r.reason !== COOLDOWN_REASON)
            );
          })
      );
    }
  },
  'non-cap-exit-never-arms': {
    pred: (x, _d, c) => {
      const cd = cdOf(c);

      return x.result.lots.some((l) => {
        const f = l.fills.at(-1);
        const n = cd[l.book];
        const b = x.books.find((y) => y.book === l.book)!;
        const next = b.trades[b.trades.findIndex((t) => t.id === l.trade.id) + 1];

        return (
          !l.open &&
          n !== undefined &&
          !!f &&
          f.reason !== CAP_REASON &&
          !!next &&
          next.dS < f.s + n &&
          x.result.funding.some((r) => r.book === l.book && r.trade === next.id && r.outcome === 'granted')
        );
      });
    }
  },
  'emergency-book-refused': {
    pred: (x, _d, c) => W(x, c).some((w) => !!c.emergency?.books[w.book] && refusalsIn(x, w).length > 0)
  },
  'blackout-inside-window': {
    pred: (x, _d, c) =>
      W(x, c).some((w) =>
        x.result.funding.some((f) => f.book === w.book && f.reason === 'blackout' && f.t > w.t && f.s < w.until)
      )
  },
  'decision-at-funded-cap-exit-instant': {
    pred: (x, _d, c) =>
      W(x, c).some((w) =>
        x.result.funding.some((f) => f.book !== w.book && f.t === w.t && f.reason === 'slot occupied')
      )
  },
  'refusal-in-cap-exit-session': {
    pred: (x, _d, c) => W(x, c).some((w) => refusalsIn(x, w).some((f) => f.s === w.s)),
    optional: true
  }
};

// The deterministic enumeration: seeds 0 … 47 of the fixture family (sizes 2 and 3, 160 sessions), 16 subjects per door
// (Assignment 3's structures; emergency policies mixed), every book capped at a short day count and cooled at a short
// session count (by index: caps 3/5/7/10 days, cooldowns 1/2/3/5 sessions), option sets base and blackouts.
export const cooldownScenarios = (): { scenarios: CdScenario[]; missing: string[]; searched: number } => {
  const found = new Map<string, CdScenario>();
  const ro = { cache: false };
  let searched = 0;
  const CAPS = [3, 5, 7, 10];
  const CDS = [1, 2, 3, 5];

  for (let seed = 0; seed < 48 && found.size < Object.keys(CLASSES).length; seed++)
    for (const n of [2, 3]) {
      const door = poolFixtureDoor(1000 + seed, { n, sessions: 160 });
      const t = topologyOf([...door.symbols]);
      const ids = bookIdsOf(t);
      const at = (q: number) => door.dates[Math.floor(q * (door.sessions - 1))]!;
      const optionSets: Record<string, PoolEvalOptions> = {
        base: {},
        blackout: {
          blackouts: [
            { first: at(0.3), last: at(0.36) },
            { first: at(0.6), last: at(0.66) }
          ]
        }
      };

      for (const [i, s] of randomPoolSubjects(t, 16, `CDB-${seed}-${n}`, 'mixed').entries())
        for (const [oname, o] of Object.entries(optionSets)) {
          const days = CAPS[i % 4]!;
          const sessions = CDS[(i + seed) % 4]!;
          const cand = canonicalCandidate({
            ...s.cand,
            cap: { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'on', days }])) },
            cooldown: { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'on', sessions }])) }
          });
          let x: CdRun;

          try {
            x = runPoolCandidate(door, cand, o, true, false, ro);
          } catch {
            continue; // a configuration the engine refuses is not a scenario
          }
          searched++;
          for (const [name, c] of Object.entries(CLASSES)) {
            if (found.has(name) || !c.pred(x, door, cand)) continue;
            found.set(name, {
              name,
              source: `fixture seed ${1000 + seed}, ${n} books, 160 sessions; subject ${i} of CDB-${seed}-${n} (mixed policies); cap ${days} d and cooldown ${sessions} sessions on every book; options ${oname}`,
              door,
              cand,
              options: o,
              ...(c.optional ? { optional: true } : {})
            });
          }
        }
    }
  // the HAND-BUILT two-symbol door of the cap census (src/gpu-phase14/capScenarios.ts 'same-instant-refused': BBB decides at
  // the instant of AAA's funded cap exit, Tue 09:31) with a cooldown on AAA: a decision at a funded cap-exit instant is
  // rare in seeded data (GPU Phase 13 counted 3 in 105,612 capped evaluations), so it is planted by hand
  for (const base of capScenarios().filter((x) => x.name === 'same-instant-refused')) {
    const cand = canonicalCandidate({
      ...base.cand,
      cooldown: { version: 1, books: { 'D1:AAA': { mode: 'on', sessions: 2 } } }
    });
    const name = 'decision-at-funded-cap-exit-instant';

    try {
      const x = runPoolCandidate(base.door, cand, base.options, true, false, ro);

      searched++;
      if (!found.has(name) && CLASSES[name]!.pred(x, base.door, cand))
        found.set(name, {
          name,
          source:
            "the cap census's hand-built two-symbol door 'same-instant-refused' (AAA capped at 4 days, BBB deciding at AAA's cap-exit instant) with a 2-session cooldown on AAA",
          door: base.door,
          cand,
          options: base.options
        });
    } catch {
      // not a scenario
    }
  }
  return {
    scenarios: Object.keys(CLASSES)
      .filter((k) => found.has(k))
      .map((k) => found.get(k)!),
    missing: Object.keys(CLASSES).filter((k) => !found.has(k)),
    searched
  };
};

// The expiry twin of a scenario whose cooled book decides (granted) at the expiry open S + N of its FIRST window: the same
// scenario with N + 1 on that book is identical up to that window's cap exit (no earlier window of the book exists), so
// the decision at the old expiry open must be refused by the cooldown
export const expiryTwin = (sc: CdScenario, x: CdRun): { twin: CdScenario; book: string; trade: number } | null => {
  const cd = cdOf(sc.cand);
  const ws = windowsOf(x, cd);

  for (const w of ws) {
    if (ws.some((v) => v.book === w.book && v.t < w.t)) continue; // the book's first window only

    const f = x.result.funding.find((r) => r.book === w.book && r.s === w.until && r.outcome === 'granted');

    if (!f) continue;

    const books = { ...sc.cand.cooldown!.books, [w.book]: { mode: 'on' as const, sessions: cd[w.book]! + 1 } };

    return {
      twin: {
        ...sc,
        name: `${sc.name}-twin-N+1`,
        cand: canonicalCandidate({ ...sc.cand, cooldown: { version: 1, books } })
      },
      book: w.book,
      trade: f.trade
    };
  }
  return null;
};
