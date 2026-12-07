// MSD1-A04D per-arm figures (PROTOCOL.md §7): reductions of ONE official detail record (the pooled replay's compact record,
// its lot rows and its risk envelope; nothing else) and the matched comparison of a cooldown arm (C) with its exact B arm
// in the same job. Every figure is the actual pooled replay; standalone sums are never used; a matched-lot sum is never a
// causal profit. Nothing here evaluates.
//
// Definitions (frozen; A04's metrics.ts armFigures unchanged, plus):
//   cooldown counters      the record's cooldown[book] = { sessions, refused }: the book's decisions refused by the cooldown
//   windows                every funded cap exit of a cooled book (lot rows whose reason is the cap, the book cooled):
//                          S = the exit session, the window S … S + N − 1; per window the next funded lot (any book), its
//                          book (same / other), its gap in sessions after S (0 = same session; ≤ 1, ≤ 5, ≤ 10, later,
//                          none) and net; the next funded lot of the SAME book (its gap ≥ N by the rule) and net; the idle
//                          sessions from S to the next funded entry (any book)
//   matched C vs B         lots keyed (book, entry date, raw entry price) = the same virtual trade funded in both; B-only
//                          lots (displaced or blocked by the cooldown: the cooled book's re-entries and every later change)
//                          and C-only lots (redeployments), each by book (a cooled book or another) and sign: "avoided
//                          losing" = B-only lots with net < 0, "forgone winning" = B-only lots with net > 0; the residual of
//                          Δnet not explained by matched Δ + C-only − B-only (0 up to rounding); Δ principal-days, granted,
//                          refused, interest, costs, lots, occupancy, the three risk metrics; the B-only and C-only lot
//                          lists (book, entry, exit, reason, net) for the episode analyses (2020, 2022)
import { CAP_REASON } from '../d1-hold-cap/config.ts';
import type { LotRow } from '../vg-l0-risk-families/evaluate.ts';
import { type DRec, armFigures, versusOff } from '../multi-security-d1-pool-a04/metrics.ts';
import type { ArmD } from './population.ts';

export type { DRec };

const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const bucket = (g: number | null) =>
  g === null ? 'none' : g === 0 ? 'same session' : g <= 1 ? '≤ 1' : g <= 5 ? '≤ 5' : g <= 10 ? '≤ 10' : '> 10';

export const cooldownFigures = (a: ArmD, r: DRec, sessionIndex: (d: string) => number) => {
  if (r.error) return null;

  const cooled = new Map(Object.entries(a.cd?.books ?? {}).map(([b, v]) => [b, (v as { sessions: number }).sessions]));
  const rows = r.risk.rows;
  const windows = rows.flatMap((x, i) => {
    if (x.exit === null || x.reason !== CAP_REASON || !cooled.has(x.book)) return [];

    const s = sessionIndex(x.exit);
    const next = rows[i + 1] ?? null;
    const nextSame = rows.slice(i + 1).find((y) => y.book === x.book) ?? null;
    const gap = next ? sessionIndex(next.entry) - s : null;

    return [
      {
        book: x.book,
        exit: x.exit,
        n: cooled.get(x.book)!,
        lotNet: r2(x.net),
        nextBook: next?.book ?? null,
        same: next ? next.book === x.book : null,
        gap,
        nextNet: next ? r2(next.net) : null,
        nextSameGap: nextSame ? sessionIndex(nextSame.entry) - s : null,
        nextSameNet: nextSame ? r2(nextSame.net) : null,
        idleSessions: gap
      }
    ];
  });
  const redeploy: Record<string, { same: number; other: number }> = {};

  for (const w of windows) {
    const v = (redeploy[bucket(w.gap)] ??= { same: 0, other: 0 });

    if (w.same === true) v.same++;
    else if (w.same === false) v.other++;
  }

  const refused = Object.fromEntries([...cooled.keys()].map((b) => [b, r.cooldown?.[b]?.refused ?? 0]));

  return {
    sessions: Object.fromEntries(cooled),
    refused,
    refusedTotal: Object.values(refused).reduce((u, x) => u + x, 0),
    armed: windows.length,
    windowsWithSameBookReentryBelowN: windows.filter((w) => w.nextSameGap !== null && w.nextSameGap < w.n).length, // must be 0
    redeployment: redeploy,
    idle: {
      n: windows.length,
      mean: windows.filter((w) => w.idleSessions !== null).length
        ? r2(windows.filter((w) => w.idleSessions !== null).reduce((u, w) => u + w.idleSessions!, 0) / windows.filter((w) => w.idleSessions !== null).length)
        : null,
      none: windows.filter((w) => w.idleSessions === null).length
    },
    windows
  };
};

export const armFiguresD = (a: ArmD, r: DRec, sessionIndex: (d: string) => number) => {
  const f = armFigures(a as never, r, sessionIndex);

  return r.error ? f : { ...f, cooldown: a.cd ? cooldownFigures(a, r, sessionIndex) : null };
};

const lite = (l: LotRow) => ({ book: l.book, entry: l.entry, exit: l.exit, reason: l.reason, net: r2(l.net) });

// the matched comparison of a C arm with its exact B arm (the same row, the same job)
export const versusB = (b: DRec, c: DRec, cooled: readonly string[]) => {
  if (b.error || c.error) return null;

  const base = versusOff(b, c)!; // A04's matched comparison, with the B arm as the baseline
  const key = (l: LotRow) => `${l.book}|${l.entry}|${l.entryRaw}`;
  const inB = new Map(b.risk.rows.map((l) => [key(l), l]));
  const inC = new Map(c.risk.rows.map((l) => [key(l), l]));
  const bOnly = [...inB].filter(([k]) => !inC.has(k)).map(([, l]) => l);
  const cOnly = [...inC].filter(([k]) => !inB.has(k)).map(([, l]) => l);
  const split = (ls: LotRow[]) => {
    const own = ls.filter((l) => cooled.includes(l.book));
    const other = ls.filter((l) => !cooled.includes(l.book));
    const s = (xs: LotRow[]) => ({
      lots: xs.length,
      net: r2(xs.reduce((u, l) => u + l.net, 0)),
      losing: xs.filter((l) => l.net < 0).length,
      losingNet: r2(xs.filter((l) => l.net < 0).reduce((u, l) => u + l.net, 0)),
      winning: xs.filter((l) => l.net > 0).length,
      winningNet: r2(xs.filter((l) => l.net > 0).reduce((u, l) => u + l.net, 0))
    });

    return { cooledBooks: s(own), otherBooks: s(other) };
  };
  const env = (x: DRec) => x.envelope ?? null;

  return {
    ...base,
    bOnly: split(bOnly), // displaced or blocked (avoided losing = losing; forgone winning = winning)
    cOnly: split(cOnly), // redeployments
    risk: {
      markedDdDelta: r2(c.dd - b.dd),
      principalLossLiqDelta: env(b) && env(c) ? r2(env(c)!.principalLossLiquidation - env(b)!.principalLossLiquidation) : null,
      bankedDdLiqDelta: env(b) && env(c) ? r2(env(c)!.bankedDdLiquidation - env(b)!.bankedDdLiquidation) : null
    },
    occupancy: { b: b.sessions ? r4(b.sessionsHeld / b.sessions) : null, c: c.sessions ? r4(c.sessionsHeld / c.sessions) : null },
    bOnlyLots: bOnly.map(lite),
    cOnlyLots: cOnly.map(lite)
  };
};
