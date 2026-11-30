// The study's data model (PROTOCOL.md §3–§4): regular sessions laid out on the SCHEDULED trading clock. Session s owns
// N[s] scheduled regular minutes (390, or 210 on an early close), minute index k = 0 … N−1 for 09:30 … 15:59 (12:59), at
// global offsets start[s] … start[s] + N[s] − 1 of dense arrays; a minute without a trade has present = 0 (no bar is ever
// manufactured). The closing print (the open of the scheduled close minute's bar, the canonical convention of
// src/lib/session.ts) is cp[s]; when the feed has no close-minute bar the canonical fallback is the last bar's close
// (cpMissing = 1). Session-level states use only strictly earlier sessions (causal).
import type { MarketSession } from '#types';

export interface Panel {
  nSess: number;
  date: string[];
  year: Int16Array;
  week: Int32Array; // ISO week id, yyyy*100 + ww (cluster for the bootstrap)
  dayNumber: Int32Array; // days since 1970-01-01 of the session date (calendar-night financing)
  N: Int16Array;
  start: Int32Array; // start[nSess] = total minutes
  openTime: Float64Array; // Unix seconds of 09:30 New York
  closeTime: Float64Array;
  early: Uint8Array;
  cp: Float64Array; // closing print (canonical fallback when missing)
  cpMissing: Uint8Array;
  sessOpen: Float64Array; // the opening trade: the open of the first present bar
  sessClose: Float64Array; // the canonical session close (= cp)
  vol20: Float64Array; // annualized σ (√252) of the 20 previous close-to-close log returns (NaN in warm-up)
  trend20: Float64Array; // close(s−1) ÷ close(s−21) − 1 (NaN in warm-up)
  // minute arrays (length start[nSess])
  o: Float64Array;
  h: Float64Array;
  l: Float64Array;
  c: Float64Array;
  v: Float64Array;
  present: Uint8Array;
  sessionOf: Int32Array; // session of each global minute
}

export const WARMUP_SESSIONS = 21; // 20 close-to-close returns need 21 earlier sessions

const isoWeek = (date: string) => {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(d.getTime() + (3 - day) * 86_400_000);
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week =
    1 + Math.round((thursday.getTime() - jan4.getTime()) / 86_400_000 / 7 - (((jan4.getUTCDay() + 6) % 7) - 3) / 7);

  return year * 100 + week;
};

export const buildPanel = (sessions: readonly MarketSession[]): Panel => {
  const nSess = sessions.length;
  const N = new Int16Array(nSess);
  const start = new Int32Array(nSess + 1);

  for (let s = 0; s < nSess; s++) {
    const se = sessions[s]!;

    N[s] = Math.round((se.closeTime - se.openTime) / 60);
    if (N[s] !== (se.isEarlyClose ? 210 : 390)) throw new Error(`${se.date}: ${N[s]} scheduled minutes`);
    start[s + 1] = start[s]! + N[s]!;
  }

  const total = start[nSess]!;
  const p: Panel = {
    nSess,
    date: sessions.map((x) => x.date),
    year: new Int16Array(nSess),
    week: new Int32Array(nSess),
    dayNumber: new Int32Array(nSess),
    N,
    start,
    openTime: new Float64Array(nSess),
    closeTime: new Float64Array(nSess),
    early: new Uint8Array(nSess),
    cp: new Float64Array(nSess),
    cpMissing: new Uint8Array(nSess),
    sessOpen: new Float64Array(nSess),
    sessClose: new Float64Array(nSess),
    vol20: new Float64Array(nSess).fill(Number.NaN),
    trend20: new Float64Array(nSess).fill(Number.NaN),
    o: new Float64Array(total).fill(Number.NaN),
    h: new Float64Array(total).fill(Number.NaN),
    l: new Float64Array(total).fill(Number.NaN),
    c: new Float64Array(total).fill(Number.NaN),
    v: new Float64Array(total),
    present: new Uint8Array(total),
    sessionOf: new Int32Array(total)
  };

  for (let s = 0; s < nSess; s++) {
    const se = sessions[s]!;

    p.year[s] = Number(se.date.slice(0, 4));
    p.week[s] = isoWeek(se.date);
    p.dayNumber[s] = Math.round(Date.parse(`${se.date}T00:00:00Z`) / 86_400_000);
    p.openTime[s] = se.openTime;
    p.closeTime[s] = se.closeTime;
    p.early[s] = se.isEarlyClose ? 1 : 0;
    p.cp[s] = se.close; // closingPrint ?? last bar close (src/lib/session.ts)
    p.cpMissing[s] = se.closingPrint === undefined ? 1 : 0;
    p.sessClose[s] = se.close;
    p.sessOpen[s] = se.bars[0]!.open;
    p.sessionOf.fill(s, start[s]!, start[s + 1]!);

    for (const b of se.bars) {
      const k = (b.time - se.openTime) / 60;

      if (!Number.isInteger(k) || k < 0 || k >= N[s]!) throw new Error(`${se.date}: a bar at minute ${k}`);

      const g = start[s]! + k;

      if (p.present[g]) throw new Error(`${se.date}: two bars at minute ${k}`);
      p.present[g] = 1;
      p.o[g] = b.open;
      p.h[g] = b.high;
      p.l[g] = b.low;
      p.c[g] = b.close;
      p.v[g] = b.volume;
    }
  }

  // causal session states from strictly earlier sessions: the 20 close-to-close log returns of sessions s−20 … s−1 (each
  // against its previous session), so the first analysable session is s = 21 (WARMUP_SESSIONS)
  for (let s = WARMUP_SESSIONS; s < nSess; s++) {
    let sum = 0;
    let sum2 = 0;

    for (let i = s - 20; i < s; i++) {
      const r = Math.log(p.sessClose[i]! / p.sessClose[i - 1]!);

      sum += r;
      sum2 += r * r;
    }
    p.vol20[s] = Math.sqrt(Math.max(0, (sum2 - (sum * sum) / 20) / 19) * 252);
    p.trend20[s] = p.sessClose[s - 1]! / p.sessClose[s - 21]! - 1;
  }
  return p;
};

// The last observed price at or before global minute g within its session (the close of the latest present bar), or
// NaN when the session has no bar yet. Causal at the end of minute g.
export const lastPrice = (p: Panel, g: number) => {
  const s0 = p.start[p.sessionOf[g]!]!;

  for (let x = g; x >= s0; x--) if (p.present[x]) return p.c[x]!;
  return Number.NaN;
};
