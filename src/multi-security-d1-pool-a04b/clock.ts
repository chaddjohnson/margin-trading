// MSD1-A04B regular-session clock (PROTOCOL.md §5.2): latency and entry windows are measured in SCHEDULED regular-session
// minutes of the pool's common calendar — the clock time between each session's 9:30 New York open (MarketSession.openTime)
// and its scheduled close (16:00, or 13:00 on an early close; Dataset.sCloseTime). Overnight, weekends and holidays do
// not count. Minutes without a printed bar still count (a scheduled minute is not a traded minute). Every instant is Unix
// seconds; the calendar is the door's (every symbol of a pool door shares it). Nothing here reads prices or volume.
import type { MarketSession } from '#types';

export interface SessionClock {
  openT: Float64Array; // per session: the scheduled open
  closeT: Float64Array; // per session: the scheduled close
  sessions: number;
}

export const clockOf = (history: readonly MarketSession[], sCloseTime: Float64Array): SessionClock => {
  const n = history.length;
  const openT = new Float64Array(n);
  const closeT = new Float64Array(n);

  for (let s = 0; s < n; s++) {
    const h = history[s]!;

    openT[s] = h.openTime;
    closeT[s] = sCloseTime[s]!;
    if (h.closeTime !== closeT[s]) throw new Error(`session ${h.date}: history close ${h.closeTime} ≠ dataset ${closeT[s]}`);
    if (!(closeT[s]! > openT[s]!)) throw new Error(`session ${h.date}: close not after open`);
    if (s > 0 && !(openT[s]! >= closeT[s - 1]!)) throw new Error(`session ${h.date}: overlaps the previous session`);
  }
  return { openT, closeT, sessions: n };
};

// the first session whose scheduled close is strictly after t (−1: none)
export const sessionAfter = (c: SessionClock, t: number, from = 0): number => {
  let lo = Math.max(0, from);
  let hi = c.sessions;

  while (lo < hi) {
    const mid = (lo + hi) >> 1;

    if (c.closeT[mid]! > t) hi = mid;
    else lo = mid + 1;
  }
  return lo < c.sessions ? lo : -1;
};

// The instant reached after `minutes` scheduled regular-session minutes from t. A t outside a session starts at the next
// session's open; a t at a session's close belongs to the next session (its own session has no time left). Reaching a
// session's close exactly returns that close. Past the calendar's end: +Infinity.
export const advance = (c: SessionClock, t: number, minutes: number): number => {
  if (!(minutes >= 0) || !Number.isFinite(minutes)) throw new Error(`advance: invalid minutes ${minutes}`);

  let s = sessionAfter(c, t);

  if (s < 0) return Infinity;

  let cur = Math.max(t, c.openT[s]!);
  let rem = minutes * 60;

  for (;;) {
    const avail = c.closeT[s]! - cur;

    if (rem <= avail) return cur + rem;
    rem -= avail;
    s++;
    if (s >= c.sessions) return Infinity;
    cur = c.openT[s]!;
  }
};

// The scheduled close of the session in which an order released at t is live (the "rest of the session" window): the
// first session whose close is after t.
export const sessionCloseAfter = (c: SessionClock, t: number): number => {
  const s = sessionAfter(c, t);

  return s < 0 ? Infinity : c.closeT[s]!;
};
