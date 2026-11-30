// A screening worker thread (screen.ts): opens the development door D24 once, replays each assigned configuration through
// the RC 3 runner (replay3 → risk-metrics toLedger → reconcile), and returns its summary, its comparison with the subject's
// unchanged benchmark and its complete ledgers. Worker threads inherit the process's --no-maglev.
import { parentPort, workerData } from 'node:worker_threads';
import { openPrefixDoor } from '../vg-d1-growth-joint/data.ts';
import { reconcile, toLedger } from '../vg-l0-risk-metrics/engine.ts';
import type { Ledger } from '../vg-l0-risk-metrics/ledger.ts';
import { replay3 } from '../d1-risk-controls-rc3/run.ts';
import { riskId3 } from '../d1-risk-controls-rc3/config.ts';
import type { RcLog3 } from '../d1-risk-controls-rc3/book.ts';
import { type LotRow, lotRows, summarize } from './analysis.ts';
import { developmentDoor, r2 } from './context.ts';
import type { ScreenConfig } from './grid.ts';
import { type BenchmarkKey, benchmarks, evalOptions } from './subjects.ts';

const door = await openPrefixDoor(developmentDoor, `d1-downside-protection screening worker ${workerData.index}`, true);
const bm = benchmarks();
const baseOf = new Map<BenchmarkKey, { L: Ledger; rows: LotRow[] }>();

for (const k of ['N/original', 'New L0'] as const) {
  const r = replay3(door, bm[k].subject, evalOptions);
  const L = toLedger(r);

  baseOf.set(k, { L, rows: lotRows(door, L, r) });
}

const keyOf = (book: string, t: number) => `${book}@${t}`;
const protective = new Set(['decline exit', 'early stop', 'early stop gap', 'protective stop', 'protective stop gap']);

const compare = (subject: BenchmarkKey, L: Ledger) => {
  const base = baseOf.get(subject)!.L;
  const b = new Map(base.lots.map((l) => [keyOf(l.book, l.entryT), l]));
  const v = new Map(L.lots.map((l) => [keyOf(l.book, l.entryT), l]));
  const missed = base.lots.filter((l) => !v.has(keyOf(l.book, l.entryT)));
  const added = L.lots.filter((l) => !b.has(keyOf(l.book, l.entryT)));
  const exitOf = (l: (typeof L.lots)[number]) => (l.open ? 'open' : `${l.fills.at(-1)!.t}|${l.fills.at(-1)!.reason}`);
  const changed = L.lots.filter((l) => b.has(keyOf(l.book, l.entryT)) && exitOf(l) !== exitOf(b.get(keyOf(l.book, l.entryT))!));
  const winnersCut = changed.filter((l) => {
    const o = b.get(keyOf(l.book, l.entryT))!;

    return o.net > 0 && l.net < o.net && !l.open && protective.has(l.fills.at(-1)!.reason);
  });
  const sum = (xs: { net: number }[]) => r2(xs.reduce((a, x) => a + x.net, 0));

  return {
    missed: { n: missed.length, baseNet: sum(missed), winners: missed.filter((l) => l.net > 0).length, ids: missed.map((l) => `${l.book} ${l.entryDate}`) },
    added: { n: added.length, net: sum(added), ids: added.map((l) => `${l.book} ${l.entryDate}`) },
    interrupted: {
      n: changed.length,
      netChange: r2(changed.reduce((a, l) => a + l.net - b.get(keyOf(l.book, l.entryT))!.net, 0)),
      list: changed.map((l) => {
        const o = b.get(keyOf(l.book, l.entryT))!;

        return { book: l.book, entry: l.entryDate, baseExit: o.open ? 'open' : `${o.fills.at(-1)!.date} ${o.fills.at(-1)!.reason}`, baseNet: r2(o.net), exit: l.open ? 'open' : `${l.fills.at(-1)!.date} ${l.fills.at(-1)!.reason}`, net: r2(l.net) };
      })
    },
    recoveredWinnersLost: { n: winnersCut.length, baseNet: sum(winnersCut.map((l) => b.get(keyOf(l.book, l.entryT))!)), net: sum(winnersCut) }
  };
};

parentPort!.on('message', (cfgs: ScreenConfig[] | null) => {
  if (cfgs === null) {
    parentPort!.close();
    return;
  }

  const out = cfgs.map((c) => {
    const t0 = performance.now();

    try {
      const subject = { quad: bm[c.subject].subject.quad, controls: c.controls };
      const r = replay3(door, subject, evalOptions);
      const L = toLedger(r);
      const rc = reconcile(r, L);
      const summary = summarize(door, r, L);
      const id = riskId3(subject.quad, c.controls);

      if (id !== c.canonicalId) throw new Error(`identity ${id} ≠ ${c.canonicalId}`);

      const d1 = Object.fromEntries(
        r.books
          .filter((x) => x.book.startsWith('D1'))
          .map((x) => {
            const log = (x as unknown as { rc: RcLog3 }).rc;

            return [x.book, { standalone: { net: r2(x.standalone.net), minuteDd: r2(x.standalone.minuteDd) }, virtualTrades: x.trades.length, rc: log.summary }];
          })
      );
      const ledgers = {
        lots: lotRows(door, L, r),
        virtual: Object.fromEntries(
          r.books
            .filter((x) => x.book.startsWith('D1'))
            .map((x) => {
              const log = (x as unknown as { rc: RcLog3 }).rc;

              return [
                x.book,
                {
                  trades: x.trades.map((t, i) => {
                    const e = t.fills.at(-1);
                    const rt = log.trades[i];

                    return {
                      id: t.id,
                      kind: t.kind,
                      decision: door.dates[t.dS],
                      entry: t.eS >= 0 ? door.dates[t.eS] : null,
                      entryRaw: t.eRaw,
                      exit: e ? door.dates[e.s] : null,
                      exitRaw: e?.raw ?? null,
                      reason: e?.reason ?? (t.open ? 'open' : 'pending'),
                      vNet: r2(t.vNet),
                      funded: r.result.lots.some((l) => l.book === x.book && l.trade.id === t.id),
                      gate: rt?.gate ?? null,
                      protectiveLevel: rt?.protectiveLevel ?? null,
                      earlyLevel: (rt as { earlyLevel?: number | null } | undefined)?.earlyLevel ?? null,
                      decline: (rt as { decline?: unknown } | undefined)?.decline ?? null
                    };
                  }),
                  events: log.events3 ?? [],
                  gateEvents: log.events
                }
              ];
            })
        )
      };

      return {
        ok: true,
        id: c.id,
        canonicalId: id,
        signature: r.rec.signature,
        reconciliation: { marksChecked: rc.marksChecked, lots: rc.lots },
        summary,
        d1,
        comparison: compare(c.subject, L),
        ledgers,
        ms: performance.now() - t0
      };
    } catch (e) {
      return { ok: false, id: c.id, error: (e as Error).stack ?? String(e), ms: performance.now() - t0 };
    }
  });

  parentPort!.postMessage(out);
});

parentPort!.postMessage('ready');
