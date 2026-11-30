// Stage S2 — development-only path diagnostics of the benchmarks' D1 trades (BRIEF §4). Non-official CPU diagnostic on
// D24. For every VIRTUAL D1 trade of each benchmark's two D1 books (the book's own canonical trades; the funded lots are a
// subset) it records the price path from the entry fill to the exit, as BASELINE PATH STATISTICS ONLY — no counterfactual
// exit, P&L or variant is computed here (those belong to the frozen screening protocol, stage S6):
//   E = the raw entry fill; P = a completed minute's close of the book's symbol; the session index s counts exchange
//   sessions of the door (holidays absent; early closes have fewer minutes);
//   entryLoss(t) = 1 − P/E;
//   windowDecline_k(t) = 1 − P/R_k(s) with R_k(s) = the completed close of session s − k
//     'clamp'  : R_k = E when s − k precedes the entry session (position-local, the shortened window labelled);
//     'market' : R_k = the close of s − k even before the entry (pre-entry history included);
//   jointSeverity_k = max over the trade's minutes of min(entryLoss, windowDecline_k) — the largest threshold pair L = Q at
//   which an entry-loss-AND-window-decline condition would have been met on that path (clamp and market references);
//   preEntryDecline_k = 1 − E / close(entry session − k) — the market context at the fill;
//   firstLoss_x = the first minute at which entryLoss ≥ x (x = 2, 3, 5, 8, 10, 12%), as sessions from the entry session.
// Outcome labels use the trade's own virtual net (winner: net > 0).
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/d1-downside-protection/paths.ts
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { openPrefixDoor } from '../vg-d1-growth-joint/data.ts';
import type { VTrade } from '../vg-d1-growth-joint/books.ts';
import { replay } from '../vg-l0-risk-metrics/engine.ts';
import { developmentDoor, log, logDoor, r2, resultsDir } from './context.ts';
import { sealJson } from './records.ts';
import { type BenchmarkKey, benchmarkKeys, benchmarks, evalOptions } from './subjects.ts';

assertNonOfficialCpuRun('d1-downside-protection S2 paths');
requireEngineRuntime('d1-downside-protection S2 paths');

const outFile = path.join(resultsDir, 'diagnostics', 'paths.json');

if (fs.existsSync(outFile)) throw new Error('S2 is sealed: results/diagnostics/paths.json exists');

const door = await openPrefixDoor(developmentDoor, 'd1-downside-protection S2 paths', true);

logDoor(developmentDoor, 'S2 path diagnostics (development only)', { sessions: door.sessions, last: door.dates.at(-1) });

const lossLevels = [0.02, 0.03, 0.05, 0.08, 0.1, 0.12];
const K = [1, 2, 3, 4, 5];

export interface TradePath {
  benchmark: BenchmarkKey;
  book: string;
  id: number;
  kind: string;
  entryDate: string;
  entryRaw: number;
  exitDate: string | null;
  reason: string;
  vNet: number;
  winner: boolean;
  funded: boolean;
  holdSessions: number;
  maxEntryLoss: number;
  maxEntryLossSession: number;
  maxEntryLossLow: number; // intraminute (lows)
  jointClamp: number[]; // k = 1…5
  jointMarket: number[];
  preEntryDecline: number[];
  firstLoss: Record<string, number | null>; // x → sessions from entry (null: never)
  entrySessionMaxLoss: number;
  minutesToFirst2pct: number | null;
}

const rows: TradePath[] = [];
const bms = benchmarks();

for (const key of benchmarkKeys) {
  const r = replay(door, bms[key].subject, evalOptions);
  const funded = new Set(r.result.lots.filter((l) => l.book.startsWith('D1')).map((l) => `${l.book}#${l.trade.id}`));

  for (const book of r.books.filter((b) => b.book.startsWith('D1'))) {
    const ds = door.sym[book.book.slice(3) as 'GDX' | 'VGT'].ds;

    for (const t of book.trades as VTrade[]) {
      if (t.eS < 0) continue;

      const E = t.eRaw;
      const exitS = t.open ? r.result.endIndex : t.fills.at(-1)!.s;
      const exitK = t.open ? ds.sBarCount[exitS]! : t.fills.at(-1)!.k;
      const jointClamp = K.map(() => 0);
      const jointMarket = K.map(() => 0);
      const firstLoss: Record<string, number | null> = Object.fromEntries(lossLevels.map((x) => [String(x), null]));
      let maxLoss = 0;
      let maxLossS = 0;
      let maxLow = 0;
      let entrySessionMax = 0;
      let minutesTo2: number | null = null;
      const fillT = ds.bTime[ds.sBarStart[t.eS]! + t.eK] ?? ds.sCloseTime[t.eS]!;

      for (let s = t.eS; s <= exitS; s++) {
        const start = ds.sBarStart[s]!;
        const count = ds.sBarCount[s]!;
        const k0 = s === t.eS ? t.eK : 0;
        const k1 = s === exitS ? Math.min(exitK, count) : count;

        for (let k = k0; k < k1; k++) {
          const P = ds.bClose[start + k]!;
          const loss = 1 - P / E;
          const lowLoss = 1 - ds.bLow[start + k]! / E;

          if (loss > maxLoss) {
            maxLoss = loss;
            maxLossS = s - t.eS;
          }
          if (lowLoss > maxLow) maxLow = lowLoss;
          if (s === t.eS && loss > entrySessionMax) entrySessionMax = loss;
          if (minutesTo2 === null && loss >= 0.02) minutesTo2 = Math.round((ds.bTime[start + k]! - fillT) / 60);
          for (const x of lossLevels) if (firstLoss[String(x)] === null && loss >= x) firstLoss[String(x)] = s - t.eS;
          K.forEach((kb, i) => {
            const Rm = s - kb >= 0 ? ds.sClose[s - kb]! : NaN;
            const Rc = s - kb >= t.eS ? Rm : E;
            const jc = Math.min(loss, 1 - P / Rc);
            const jm = Math.min(loss, 1 - P / Rm);

            if (jc > jointClamp[i]!) jointClamp[i] = jc;
            if (Number.isFinite(jm) && jm > jointMarket[i]!) jointMarket[i] = jm;
          });
        }
      }

      rows.push({
        benchmark: key,
        book: book.book,
        id: t.id,
        kind: t.kind,
        entryDate: door.dates[t.eS]!,
        entryRaw: E,
        exitDate: t.open ? null : door.dates[exitS]!,
        reason: t.open ? 'open' : t.fills.at(-1)!.reason,
        vNet: r2(t.vNet),
        winner: t.vNet > 0,
        funded: funded.has(`${book.book}#${t.id}`),
        holdSessions: exitS - t.eS,
        maxEntryLoss: maxLoss,
        maxEntryLossSession: maxLossS,
        maxEntryLossLow: maxLow,
        jointClamp,
        jointMarket,
        preEntryDecline: K.map((kb) => (t.eS - kb >= 0 ? 1 - E / ds.sClose[t.eS - kb]! : NaN)),
        firstLoss,
        entrySessionMaxLoss: entrySessionMax,
        minutesToFirst2pct: minutesTo2
      });
    }
  }
  log(`${key}: ${rows.filter((x) => x.benchmark === key).length} D1 virtual trades`);
}

sealJson(outFile, { kind: 'd1-downside-protection S2 D1 trade path statistics (baseline paths only; no variant)', door: developmentDoor, lossLevels, K, rows }, 'S2 D1 virtual-trade path statistics on D24');
log(`S2 sealed: ${rows.length} rows`);
