// The inspectable emergency ledger of one overlaid replay: every executed emergency exit of the D1·GDX book and every
// restriction episode (activation, new lows, the session-close evaluations, refused armings, release or still open),
// each labelled FUNDED (the pool's lot: a sale in the portfolio ledger) or VIRTUAL ONLY (an unfunded shadow trade: no
// portfolio P&L, but it arms the restriction exactly as a funded one does). Read from the engine's own logs
// (EmergencyShadowBook.emergencyLog()) and the pool's lots and funding log; nothing is recomputed or inferred. The CLI
// (tools/manual-eval/pooled.ts) and Strategy Lab (apps/strategy-lab/runner/portfolio-bridge.ts) both serve exactly this
// object, so they agree field by field.
import { et } from '../d1-gdx-emergency-protection/analysis.ts';
import { isEmergency } from '../d1-gdx-emergency-protection/book.ts';
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { PoolResult } from '../vg-d1-growth-joint/pool.ts';
import type { OverlayReplay } from './engine.ts';
import { type EmergencyOverlay, studyRowOf } from './overlay.ts';

export const EMERGENCY_LEDGER_FORMAT = 1;

const utc = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString().replace('.000Z', 'Z') : null);
const etOf = (t: number) => (Number.isFinite(t) ? et(t) : null);

export type Scope = 'funded' | 'virtual';

export interface EmergencyExitRow {
  trade: number; // the D1·GDX virtual trade id
  scope: Scope;
  lot: number | null; // the funded lot (null: virtual only)
  allocator: string; // the pool's decision on the trade's entry
  setup: string;
  entryUtc: string | null;
  entryEt: string | null;
  entryRaw: number;
  session: string; // the exit session
  kind: 'gap' | 'open' | 'low';
  reason: string; // 'emergency stop' | 'emergency stop gap'
  execution: string;
  entrySession: boolean; // triggered on the entry session after the fill
  triggerUtc: string | null;
  fillUtc: string | null;
  fillEt: string | null;
  fillRaw: number; // before cost and slippage
  level: number; // the resting level L_e of that session
  incumbentLevel: number | null; // the protective stop's level (15.9 %)
  lossAtLevel: number; // liquidation-equivalent loss fraction of the modeled principal at the level
  lossAtTriggerLow: number | null;
  lossAtFill: number; // at the fill (gaps can exceed the threshold)
  ageDays: number; // calendar days since the entry session
  holdDays: number | null; // the effective maximum losing hold H(s) (13, or 28 after the +7 % latch)
  virtualNet: number; // the virtual trade's net ($100,000 notional)
  fundedNet: number | null; // the funded lot's realized net (null: virtual only)
  fundedMae: number | null; // the funded lot's lowest mark (MAE, dollars)
  note: string;
}

export interface RestrictionClose {
  date: string;
  close: number;
  low: number;
  S: number; // completed sessions without a strictly new low (the exit session never counts)
  R: number; // close ÷ low − 1
  stable: boolean | null;
  recovered: boolean | null;
  release: boolean;
  complete: boolean;
}

export interface RestrictionEpisode {
  armed: {
    date: string;
    utc: string | null;
    et: string | null;
    trade: number;
    scope: Scope;
    lot: number | null;
    exitRaw: number;
    execution: string;
    declineGateBlocked: boolean;
  };
  newLows: number;
  low: number; // the episode low at the end of the episode (or of the run)
  refusals: {
    date: string;
    firstUtc: string | null;
    lastUtc: string | null;
    setup: string;
    close: number;
    minutes: number;
    declineGateBlocked: boolean;
  }[];
  closes: RestrictionClose[];
  released: {
    date: string;
    utc: string | null;
    reason: string;
    close: number;
    low: number;
    S: number;
    R: number;
    ageSessions: number;
    eligibleFrom: string | null;
  } | null;
  openAtEnd: { date: string; ageSessions: number; low: number; S: number; R: number | null } | null;
}

export interface EmergencyLedger {
  format: typeof EMERGENCY_LEDGER_FORMAT;
  overlay: EmergencyOverlay;
  studyRow: ReturnType<typeof studyRowOf>;
  run: { from: string; to: string; sessions: number };
  /** null: the whole run; otherwise the reporting window the exits, episodes and counts are restricted to (competing
   * sessions, label ties, decline-gate refusals and protected trades stay whole-run figures). */
  window: { from: string; to: string } | null;
  semantics: string[];
  counts: {
    emergencyExits: number;
    funded: number;
    virtualOnly: number;
    gapExits: number;
    entrySessionExits: number;
    competingSessions: number;
    incumbentLabelTies: number;
    restrictionActivations: number;
    fromFunded: number;
    fromVirtualOnly: number;
    refusedSessions: number;
    refusedMinutes: number;
    releases: number;
    openAtEnd: boolean;
    declineGateRefusedSessions: number;
    protectedTrades: number;
  };
  exits: EmergencyExitRow[];
  episodes: RestrictionEpisode[];
}

export const SEMANTICS = [
  'Liquidation-equivalent loss of the position’s own modeled principal (entry and exit cost of 5 bps per side and accrued 11 % simple interest included), inclusive threshold in integer basis points; the resting level is the largest price whose sale meets it.',
  'Active after the fill on the entry session (observations strictly after it) and on every session with calendar age ≤ the effective maximum losing hold (13 days, 28 after the +7 % adaptive latch, read at the session start); outside it every incumbent exit, including the next-session 15.9 % stop, is unchanged.',
  'Fills: gap → the opening print; a minute opening through the level → that open; a minute low reaching it → the level. Gaps can realize more than the threshold. An exit the 15.9 % stop alone would have produced identically keeps its incumbent label and arms nothing.',
  'Any executed emergency exit of the D1·GDX book — funded or virtual only — arms the D1·GDX restriction; D1·VGT and Growth·VGT are never restricted. A virtual-only exit sells no funded position and books no portfolio P&L.',
  'Release only at a completed session close (the exit session excluded) with no strictly new episode low in that session AND a close ≥ 1.00 % above the episode low; eligibility resumes the next session through the ordinary entry rules and the decline gate. No expiry, no time-only release, no catch-up entry.'
];

export const emergencyLedgerOf = (x: OverlayReplay): EmergencyLedger => {
  if (!x.overlay || !x.gdx) throw new Error('emergency ledger: the replay has no emergency overlay');

  const door: Door = x.door;
  const em = x.gdx.em;
  const r: PoolResult = x.result;
  const lotOf = new Map(r.lots.filter((l) => l.book === 'D1:GDX').map((l) => [l.trade.id, l]));
  const fundingOf = new Map(r.funding.filter((f) => f.book === 'D1:GDX').map((f) => [f.trade, f]));
  const prov = new Map(em.provenance.map((p) => [p.id, p]));
  const allocatorOf = (trade: number) => {
    const f = fundingOf.get(trade);

    return !f
      ? 'no funding decision (the pool never saw an executable entry)'
      : f.outcome === 'granted'
        ? 'granted'
        : `refused: ${f.reason} (held by ${f.occupant})`;
  };
  const nextSession = (date: string) => {
    const i = door.dates.indexOf(date);

    return i >= 0 && i + 1 < door.dates.length ? door.dates[i + 1]! : null;
  };

  const exits: EmergencyExitRow[] = [];

  for (const t of em.trades) {
    const g = t.trigger;

    if (!g) continue;

    const p = prov.get(t.trade)!;
    const lot = lotOf.get(t.trade) ?? null;

    if (!isEmergency(p.exitReason))
      throw new Error(`trade ${t.trade}: a trigger without an emergency exit (${p.exitReason})`);
    if (lot && !lot.fills.some((f) => !f.partial && f.reason === p.exitReason && f.t === p.exitTime))
      throw new Error(`lot ${lot.id}: its final fill is not the virtual trade’s emergency exit`);
    exits.push({
      trade: t.trade,
      scope: lot ? 'funded' : 'virtual',
      lot: lot?.id ?? null,
      allocator: allocatorOf(t.trade),
      setup: p.setupKind,
      entryUtc: utc(p.entryTime),
      entryEt: etOf(p.entryTime),
      entryRaw: p.entryRaw,
      session: g.session,
      kind: g.kind,
      reason: p.exitReason,
      execution: g.execution,
      entrySession: g.entrySession,
      triggerUtc: utc(g.triggerT),
      fillUtc: utc(g.fillT),
      fillEt: etOf(g.fillT),
      fillRaw: g.fillRaw,
      level: g.level,
      incumbentLevel: g.incumbentLevel,
      lossAtLevel: g.lossAtLevel,
      lossAtTriggerLow: g.lossAtTriggerLow,
      lossAtFill: g.lossAtFill,
      ageDays: g.age,
      holdDays: g.hold,
      virtualNet: p.net,
      fundedNet: lot ? lot.net : null,
      fundedMae: lot ? lot.worst : null,
      note: lot
        ? `FUNDED: lot ${lot.id} was sold by this exit; the loss is realized in the portfolio ledger`
        : `VIRTUAL ONLY: the shadow trade was not funded (${allocatorOf(t.trade)}); no position was sold and no portfolio P&L arises, but the restriction is armed`
    });
  }

  const episodes: RestrictionEpisode[] = [];
  let ep: RestrictionEpisode | null = null;

  for (const e of em.restriction) {
    if (e.type === 'restriction armed') {
      const lot = lotOf.get(e.trade) ?? null;

      ep = {
        armed: {
          date: e.date,
          utc: utc(e.t),
          et: etOf(e.t),
          trade: e.trade,
          scope: lot ? 'funded' : 'virtual',
          lot: lot?.id ?? null,
          exitRaw: e.exitRaw,
          execution: e.execution,
          declineGateBlocked: e.gateBlocked
        },
        newLows: 0,
        low: e.exitRaw,
        refusals: [],
        closes: [],
        released: null,
        openAtEnd: null
      };
      episodes.push(ep);
      continue;
    }
    if (!ep) throw new Error(`emergency ledger: a restriction event (${e.type}) before any activation`);
    if (e.type === 'new low') {
      ep.newLows++;
      ep.low = e.low;
    } else if (e.type === 'close')
      ep.closes.push({
        date: e.date,
        close: e.close,
        low: e.low,
        S: e.S,
        R: e.R,
        stable: e.stable,
        recovered: e.recovered,
        release: e.release,
        complete: e.complete
      });
    else if (e.type === 'arming refused (restriction)')
      ep.refusals.push({
        date: e.date,
        firstUtc: utc(e.t),
        lastUtc: utc(e.lastT),
        setup: e.kind,
        close: e.close,
        minutes: e.minutes,
        declineGateBlocked: e.gateBlocked
      });
    else if (e.type === 'restriction released') {
      ep.released = {
        date: e.date,
        utc: utc(e.t),
        reason: e.reason,
        close: e.close,
        low: e.low,
        S: e.S,
        R: e.R,
        ageSessions: e.age,
        eligibleFrom: nextSession(e.date)
      };
      ep.low = e.low;
      ep = null;
    } else if (e.type === 'restriction open at end') {
      ep.openAtEnd = { date: e.date, ageSessions: e.age, low: e.low, S: e.S, R: e.R };
      ep.low = e.low;
    }
  }
  for (const p of episodes)
    p.refusals.sort((a, b) => (a.firstUtc! < b.firstUtc! ? -1 : a.firstUtc! > b.firstUtc! ? 1 : 0));

  const s = em.summary;
  const counts: EmergencyLedger['counts'] = {
    emergencyExits: exits.length,
    funded: exits.filter((x) => x.scope === 'funded').length,
    virtualOnly: exits.filter((x) => x.scope === 'virtual').length,
    gapExits: s.emergencyGapExits,
    entrySessionExits: s.entrySessionExits,
    competingSessions: s.competingSessions,
    incumbentLabelTies: s.incumbentLabelTies,
    restrictionActivations: episodes.length,
    fromFunded: episodes.filter((p) => p.armed.scope === 'funded').length,
    fromVirtualOnly: episodes.filter((p) => p.armed.scope === 'virtual').length,
    refusedSessions: episodes.reduce((a, p) => a + p.refusals.length, 0),
    refusedMinutes: episodes.reduce((a, p) => a + p.refusals.reduce((b, q) => b + q.minutes, 0), 0),
    releases: episodes.filter((p) => p.released).length,
    openAtEnd: episodes.some((p) => p.openAtEnd !== null),
    declineGateRefusedSessions: em.gateRefusals.length,
    protectedTrades: em.trades.length
  };

  // the engine's own counters must agree with the ledger
  const checks: [string, number | boolean, number | boolean][] = [
    ['emergency exits', counts.emergencyExits, s.emergencyExits],
    ['restriction activations', counts.restrictionActivations, s.restrictionActivations],
    ['refused sessions', counts.refusedSessions, s.refusedSessions],
    ['refused minutes', counts.refusedMinutes, s.refusedMinutes],
    ['releases', counts.releases, s.releases],
    ['open at end', counts.openAtEnd, s.openAtEnd]
  ];

  for (const [what, a, b] of checks)
    if (a !== b) throw new Error(`emergency ledger: ${what} ${String(a)} ≠ the engine’s ${String(b)}`);

  return {
    format: EMERGENCY_LEDGER_FORMAT,
    overlay: x.overlay,
    studyRow: studyRowOf(x.overlay),
    run: { from: door.dates[0]!, to: door.dates.at(-1)!, sessions: door.sessions },
    window: null,
    semantics: SEMANTICS,
    counts,
    exits,
    episodes
  };
};

// The ledger restricted to a reporting window [from, to] (session dates): exits by their exit session; episodes that
// were active at some session of the window. Counts are recomputed for the window; nothing else changes.
export const ledgerInWindow = (L: EmergencyLedger, from: string, to: string): EmergencyLedger => {
  const exits = L.exits.filter((x) => x.session >= from && x.session <= to);
  const episodes = L.episodes.filter((p) => p.armed.date <= to && (p.released === null || p.released.date >= from));
  const refusals = episodes.flatMap((p) => p.refusals.filter((q) => q.date >= from && q.date <= to));

  return {
    ...L,
    window: { from, to },
    exits,
    episodes,
    counts: {
      ...L.counts,
      emergencyExits: exits.length,
      funded: exits.filter((x) => x.scope === 'funded').length,
      virtualOnly: exits.filter((x) => x.scope === 'virtual').length,
      gapExits: exits.filter((x) => x.kind === 'gap').length,
      entrySessionExits: exits.filter((x) => x.entrySession).length,
      restrictionActivations: episodes.filter((p) => p.armed.date >= from).length,
      fromFunded: episodes.filter((p) => p.armed.date >= from && p.armed.scope === 'funded').length,
      fromVirtualOnly: episodes.filter((p) => p.armed.date >= from && p.armed.scope === 'virtual').length,
      refusedSessions: refusals.length,
      refusedMinutes: refusals.reduce((a, q) => a + q.minutes, 0),
      releases: episodes.filter((p) => p.released && p.released.date >= from && p.released.date <= to).length,
      openAtEnd: episodes.some((p) => p.openAtEnd !== null)
    }
  };
};
