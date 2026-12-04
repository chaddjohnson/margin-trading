// Optional per-book DIAGNOSTICS of the emergency protection (brief §4: inspect emergency exits, funded / virtual status,
// restriction activations and releases, refused opportunities, stop levels and fill reasons, per-book and final state).
// A pure reduction of a CPU-reference run (src/d1-emergency/evaluate.ts runWithEmergency): the sealed engine's own logs
// (EmergencyLog) joined with the pooled replay's lots. It is outside the evaluation closure (nothing official imports it)
// and reconciles with the search record's counters (`em`, which the GPU returns): tests assert counts = emLite.
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { VBook } from '../vg-d1-growth-joint/books.ts';
import type { PoolResult } from '../vg-d1-growth-joint/pool.ts';
import type { EmergencyLog, EmergencyVBook, RestrictionEvent } from '../d1-gdx-emergency-protection/book.ts';
import { type EmLite, emLite } from './evaluate.ts';
import type { D1Book } from './config.ts';

export interface ExitRow {
  trade: number;
  date: string; // the exit session
  reason: 'emergency stop' | 'emergency stop gap';
  kind: string; // gap | open | low
  entrySession: boolean;
  level: number; // L_e(s)
  incumbentLevel: number | null;
  fillRaw: number;
  execution: string;
  lossAtFill: number; // fraction of the principal at the raw fill
  ageDays: number;
  holdDays: number | null;
  scope: 'funded' | 'virtual'; // a lot was sold by this exit, or the trade was an unfunded (refused) virtual trade
  lot: number | null;
}

export interface Episode {
  armed: { date: string; trade: number; exitRaw: number; scope: 'funded' | 'virtual' };
  newLows: number;
  refusals: { date: string; minutes: number; kind: string }[];
  released: { date: string; reason: string; close: number; low: number; S: number; eligibleFrom: string | null } | null;
  openAtEnd: { date: string; ageSessions: number; low: number } | null;
}

export interface BookDiagnostics {
  book: D1Book;
  counts: EmLite; // = the record's `em` entry (the GPU's counters)
  exits: ExitRow[];
  episodes: Episode[];
}

const ofType = <T extends RestrictionEvent['type']>(
  e: RestrictionEvent,
  t: T
): e is Extract<RestrictionEvent, { type: T }> => e.type === t;

export const emergencyDiagnostics = (door: Door, x: { books: VBook[]; result: PoolResult }): BookDiagnostics[] => {
  const out: BookDiagnostics[] = [];

  for (const b of x.books) {
    const log = (b as unknown as EmergencyVBook).em as EmergencyLog | undefined;

    if (!log) continue;

    const book = b.book as D1Book;
    const fundedLot = new Map<number, number>();

    for (const l of x.result.lots) if (l.book === book && l.trade) fundedLot.set(l.trade.id, l.id);

    const exits: ExitRow[] = log.trades
      .filter((t) => t.trigger)
      .map((t) => {
        const g = t.trigger!;
        const lot = fundedLot.get(t.trade) ?? null;
        const p = log.provenance.find((y) => y.id === t.trade)!;

        return {
          trade: t.trade,
          date: g.session,
          reason: p.exitReason as ExitRow['reason'],
          kind: g.kind,
          entrySession: g.entrySession,
          level: g.level,
          incumbentLevel: g.incumbentLevel,
          fillRaw: g.fillRaw,
          execution: g.execution,
          lossAtFill: g.lossAtFill,
          ageDays: g.age,
          holdDays: g.hold,
          scope: lot === null ? 'virtual' : 'funded',
          lot
        };
      });
    const episodes: Episode[] = [];
    let cur: Episode | null = null;

    for (const e of log.restriction) {
      if (ofType(e, 'restriction armed')) {
        cur = {
          armed: {
            date: e.date,
            trade: e.trade,
            exitRaw: e.exitRaw,
            scope: fundedLot.has(e.trade) ? 'funded' : 'virtual'
          },
          newLows: 0,
          refusals: [],
          released: null,
          openAtEnd: null
        };
        episodes.push(cur);
      } else if (!cur) continue;
      else if (ofType(e, 'new low')) cur.newLows++;
      else if (ofType(e, 'arming refused (restriction)'))
        cur.refusals.push({ date: e.date, minutes: e.minutes, kind: e.kind });
      else if (ofType(e, 'restriction released')) {
        const i = door.dates.indexOf(e.date);

        cur.released = {
          date: e.date,
          reason: e.reason,
          close: e.close,
          low: e.low,
          S: e.S,
          eligibleFrom: i >= 0 && i + 1 < door.dates.length ? door.dates[i + 1]! : null
        };
      } else if (ofType(e, 'restriction open at end')) cur.openAtEnd = { date: e.date, ageSessions: e.age, low: e.low };
    }
    out.push({ book, counts: emLite(log), exits, episodes });
  }
  return out;
};
