// Assignment 4 S8: the lot-45 episode diagnostic — REPORT-ONLY (FINAL_EVALUATION_PLAN.md §3; FINAL_EVALUATION_EXECUTION.md
// §5; schemas/lot45-episode.schema.json). Pure functions over continuous-run outputs (lib.ts RunOut). Never a target,
// filter, gate, seed, selector or ranking input; every declared subject is reported, including worse outcomes.
import type { RunOut, VirtualRow } from './lib.ts';

export const r2 = (x: number) => Math.round(x * 100) / 100;

export interface ReferenceSpec {
  subject: string; // N/original's identity
  book: 'D1:GDX';
  entryEt: string; // the identifying entry instant (ET, minute)
  committed: { entryRaw: number; exitEt: string; exitRaw: number; reason: string; net: number; maePct: number };
}
export const LOT45: ReferenceSpec = {
  subject: 'rc1-f1a8b57cb02455c3',
  book: 'D1:GDX',
  entryEt: '2026-11-12T09:33 ET',
  committed: { entryRaw: 82.94, exitEt: '2026-11-20T11:01 ET', exitRaw: 69.75254, reason: 'protective stop', net: -16225.15, maePct: -16.23 }
};

type Lot = RunOut['lots'][number];

export interface Reference {
  lot: Lot;
  trade: VirtualRow;
  setup: RunOut['setups'][number];
  verification: Record<string, { committed: unknown; computed: unknown; equal: boolean }>;
}

// the reference lot by book and entry instant (never by lot number); null when it does not exist in the run
export const findReference = (n: RunOut, spec: ReferenceSpec): Reference | null => {
  const lot = n.lots.find((l) => l.book === spec.book && l.entryEt === spec.entryEt);

  if (!lot) return null;

  const trade = n.virtual.find((v) => v.book === spec.book && v.trade === lot.trade);
  const setup = trade ? n.setups.find((s) => s.book === spec.book && s.setup === trade.setup) : undefined;

  if (!trade || !setup) throw new Error('the reference lot has no virtual trade or setup provenance');

  const c = spec.committed;
  const v = (committed: unknown, computed: unknown, equal: boolean) => ({ committed, computed, equal });

  return {
    lot,
    trade,
    setup,
    verification: {
      entryRaw: v(c.entryRaw, lot.entryRaw, Math.abs(lot.entryRaw - c.entryRaw) < 0.005),
      exitEt: v(c.exitEt, lot.exitEt, lot.exitEt === c.exitEt),
      exitRaw: v(c.exitRaw, lot.exitRaw, lot.exitRaw !== null && Math.abs(lot.exitRaw - c.exitRaw) < 0.00005),
      reason: v(c.reason, lot.reason, lot.reason === c.reason),
      net: v(c.net, lot.net, Math.abs(lot.net - c.net) < 0.005),
      maePct: v(c.maePct, r2(-lot.mae.pct), Math.abs(-lot.mae.pct - c.maePct) < 0.005)
    }
  };
};

export interface EpisodeWindow {
  startT: number; // the close before the episode (2026-11-11)
  endT: number; // the episode's last close (2026-11-20)
  refHighT: number | null; // the instant of the reference setup's high (located on the vintage data), or null
}

const holdingOf = (v: VirtualRow) => ({ from: v.entryT ?? v.decisionT, to: v.exitT ?? Infinity });
const intersects = (v: VirtualRow, a: number, b: number) => {
  const h = holdingOf(v);

  return h.from <= b && h.to > a;
};

export type State = 'entered' | 'armed-not-entered' | 'rejected' | 'restriction-blocked' | 'displaced' | 'not-identified' | 'no-corresponding-trade';

// one subject's correspondence with the reference opportunity (pure; §5 rules 1–4)
export const matchSubject = (x: RunOut, ref: Reference, w: EpisodeWindow) => {
  const H = ref.setup.referenceHigh;
  const sameSetups = x.setups.filter(
    (s) => s.book === 'D1:GDX' && Math.abs(s.referenceHigh - H) < 0.005 && s.armedT <= w.endT && (w.refHighT === null || s.armedT >= w.refHighT)
  );
  const ids = new Set(sameSetups.map((s) => s.setup));
  const gdx = x.virtual.filter((v) => v.book === 'D1:GDX');
  const sameTrades = gdx.filter((v) => v.setup !== null && ids.has(v.setup) && v.decisionT <= w.endT);
  const corresponding = sameTrades.filter((v) => intersects(v, w.startT, w.endT));
  const earlierSameDecline = sameTrades.filter((v) => !intersects(v, w.startT, w.endT));
  const timeOnly = corresponding.length ? [] : gdx.filter((v) => intersects(v, w.startT, w.endT));
  const picked = corresponding.length ? corresponding : timeOnly;
  const primary = picked[0] ?? null;
  const rcG = x.rc['D1:GDX'] as { events?: Record<string, unknown>[]; events3?: Record<string, unknown>[]; trades?: Record<string, unknown>[] } | undefined;
  // refusals of a GDX arming INSIDE the episode window (decline gate: 'arming refused'; RC 3: 'arming refused (reentry)')
  const refusals = [...(rcG?.events ?? []), ...(rcG?.events3 ?? [])].filter(
    (e) => String(e.type).startsWith('arming refused') && Number(e.t) > w.startT && Number(e.t) <= w.endT
  );
  // a restriction active at the window's start: an RC 3 restriction armed and not yet released, or a decline-gate block
  // engaged and its episode not yet ended
  let rc3Active = false;
  let gateActive = false;

  for (const e of [...(rcG?.events3 ?? [])].filter((x) => Number(x.t) <= w.startT).sort((a, b) => Number(a.t) - Number(b.t))) {
    if (e.type === 'reentry armed') rc3Active = true;
    if (e.type === 'reentry released') rc3Active = false;
  }
  for (const e of [...(rcG?.events ?? [])].filter((x) => Number(x.t) <= w.startT).sort((a, b) => Number(a.t) - Number(b.t))) {
    if (e.type === 'block engaged') gateActive = true;
    if (e.type === 'episode end') gateActive = false;
  }

  const restrictionActiveAtStart = rc3Active || gateActive;

  let state: State;
  let reason: string;

  if (primary) {
    if (!primary.funding) throw new Error(`${x.id}: trade ${primary.trade} has no funding record`);
    if (primary.funding.outcome === 'granted') {
      state = 'entered';
      reason = 'granted and filled';
      if (primary.lot === null) throw new Error(`${x.id}: a granted trade without a lot`);
    } else if (primary.funding.reason === 'slot occupied') {
      state = 'displaced';
      reason = `refused: slot occupied by ${primary.funding.occupantBook ?? 'an order'}`;
    } else {
      state = 'rejected';
      reason = `refused: ${primary.funding.reason}`;
    }
  } else if (refusals.length || restrictionActiveAtStart) {
    state = 'restriction-blocked';
    reason = refusals.length ? `${refusals.length} GDX arming(s) refused by a restriction inside the episode window` : `a ${rc3Active ? 'RC 3 restriction' : 'decline-gate block'} was active at the episode start`;
  } else if (sameSetups.some((s) => !gdx.some((v) => v.setup === s.setup && v.decisionT <= w.endT))) {
    state = 'armed-not-entered';
    reason = 'a same-provenance setup armed without a rebound decision by the episode end';
  } else {
    state = 'no-corresponding-trade';
    reason = 'no same-provenance setup decision and no GDX D1 decision or holding in the episode window';
  }

  const lot = primary && primary.lot !== null ? (x.lots.find((l) => l.book === 'D1:GDX' && l.lot === primary.lot) ?? null) : null;
  const rcTrade = primary ? ((rcG?.trades ?? []).find((t) => t.trade === primary.trade) ?? null) : null;

  return {
    state,
    reason,
    matchedBy: corresponding.length ? ('decision-provenance-and-time' as const) : ('none' as const),
    timeOnly: !corresponding.length && !!timeOnly.length,
    ambiguous: picked.length > 1 || (!corresponding.length && !!timeOnly.length),
    candidates: picked.map((v) => ({ trade: v.trade, setup: v.setup, referenceHigh: v.referenceHigh, armedT: v.armedT, decisionEt: v.decisionEt, entryEt: v.entryEt, exitEt: v.exitEt, exitReason: v.exitReason, virtualNet: v.virtualNet, funding: v.funding, lot: v.lot })),
    earlierSameDecline: earlierSameDecline.map((v) => ({ trade: v.trade, decisionEt: v.decisionEt, entryEt: v.entryEt, exitEt: v.exitEt, exitReason: v.exitReason, virtualNet: v.virtualNet, funding: v.funding, lot: v.lot })),
    sameSetups: sameSetups.map((s) => ({ setup: s.setup, kind: s.kind, armedEt: s.armedEt, armedPrice: s.armedPrice, referenceHigh: s.referenceHigh, status: s.status })),
    refusals,
    restrictionActiveAtStart,
    primary,
    lot,
    rcTrade
  };
};
export type Match = ReturnType<typeof matchSubject>;

// the facts the mechanism attribution compares (state, entry, exit, net)
export const factsOf = (m: Match) => ({
  state: m.state,
  entryEt: m.lot?.entryEt ?? null,
  exitEt: m.lot?.exitEt ?? null,
  net: m.lot ? r2(m.lot.net) : null
});
export const sameFacts = (a: Match, b: Match) => JSON.stringify(factsOf(a)) === JSON.stringify(factsOf(b));

// the outcome and cause classes (§5; tolerance $1)
export const classify = (m: Match, ref: Reference) => {
  const N = ref.lot.net;
  let outcome: 'avoided' | 'reduced' | 'unchanged' | 'worsened';
  let cause: 'exit' | 'altered-entry' | 'restricted-entry' | 'portfolio-path' | 'not-attributable';

  if (m.state !== 'entered' || !m.lot) {
    outcome = 'avoided';
    cause = m.state === 'restriction-blocked' ? 'restricted-entry' : m.state === 'displaced' || m.state === 'rejected' ? 'portfolio-path' : m.state === 'no-corresponding-trade' || m.state === 'armed-not-entered' ? 'altered-entry' : 'not-attributable';
  } else {
    const net = m.lot.net;
    const sameEntry = m.lot.entryEt === ref.lot.entryEt;

    outcome = sameEntry && Math.abs(net - N) <= 1 ? 'unchanged' : net >= 0 ? 'avoided' : net > N + 1 ? 'reduced' : net < N - 1 ? 'worsened' : 'unchanged';
    cause = outcome === 'unchanged' && sameEntry ? 'not-attributable' : sameEntry ? 'exit' : 'altered-entry';
    if (m.timeOnly && !sameEntry) cause = 'altered-entry';
  }
  return { outcome, cause, comparableFundedTrade: m.state === 'entered' };
};

// mechanism attribution from the frozen matched ablations (§5): ablations = { which → Match }
export const mechanismAttribution = (x: Match, ablations: { which: string; m: Match }[]) => {
  if (!ablations.length) return { label: 'existing parameters / path (no new mechanism; no ablation)', allOff: null, necessary: [] as string[], perMechanism: {} };

  const off = ablations.find((a) => a.which.startsWith('all new mechanisms OFF'));
  const singles = ablations.filter((a) => a !== off);

  if (!off) return { label: 'not attributable (no all-new-OFF ablation)', allOff: null, necessary: [], perMechanism: {} };

  const per = Object.fromEntries(singles.map((a) => [a.which, sameFacts(a.m, off.m) ? 'reverts to the T0-equivalent' : sameFacts(a.m, x) ? 'no change' : 'differs from both']));

  if (sameFacts(x, off.m)) return { label: 'new mechanisms inactive / no effect on the episode (identical to the T0-equivalent)', allOff: factsOf(off.m), necessary: [], perMechanism: per };

  const necessary = singles.filter((a) => sameFacts(a.m, off.m)).map((a) => a.which);

  return {
    label: necessary.length === 1 ? `attributable to ${necessary[0]!.replace(/ OFF$/, '')} (its OFF ablation reproduces the T0-equivalent)` : necessary.length > 1 ? `each of ${necessary.map((n) => n.replace(/ OFF$/, '')).join(', ')} is necessary (each OFF reproduces the T0-equivalent)` : 'joint / not attributable to a single mechanism (new mechanisms change the episode; no single OFF ablation reproduces the T0-equivalent)',
    allOff: factsOf(off.m),
    necessary,
    perMechanism: per
  };
};
