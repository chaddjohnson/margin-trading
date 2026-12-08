// MSD1 SD01 — the bounded door reader and daily extractor (PROTOCOL.md §2). NOT an evaluation: no strategy, lot or P&L.
//
// For each symbol of inputs/DOORS.json (physically bounded D24 files; development 2016-01-04 → 2024-12-31 only):
//   1. size(doorFile) = bytes, sha256(doorFile) = sha256, last byte '\n'          (the door is exactly the pinned bytes)
//   2. sha256Prefix(canonicalFile, bytes) = sha256                                  (lineage; reads exactly `bytes` bytes)
//   3. loadCsvMinuteBacktestData(sym, doorFile, { maxBytes: bytes })               (never reads past the pin)
//   4. groupMarketSessions; every session date within [2016-01-04, devEnd]; last row's New York date ≤ devEnd
// then writes one daily row per regular session (raw OHLC, causal split factor, turnover and minute statistics) to
// <sd>/cache/daily/<SYM>.csv and per-symbol extraction facts to <sd>/results/data/extract/<SYM>.json, and appends the
// opening to <sd>/results/data/doors.jsonl. `verifyBytePin` is deliberately not used (it reads the line after a pin).
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types \
//     tools/multi-security-d1-pool/sd01/extract.ts <repoRoot> [SYM,SYM,...]
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sha256Prefix } from '../../../src/lib/canonicalPrefix.ts';
import { nyseHolidays } from '../../../src/lib/calendar.ts';
import { parseSplits, splitFactor, type SplitEvent } from '../../../src/lib/corporateActions.ts';
import { loadCsvMinuteBacktestData } from '../../../src/lib/csv.ts';
import { groupMarketSessions, newYorkOffset } from '../../../src/lib/session.ts';
import type { MarketSession } from '../../../src/types/index.ts';

export const DEV_START = '2016-01-04';
export const DEV_END = '2024-12-31';
export const SD_DIR = 'research/multi-security-d1-pool/security-discovery01';
const EXCLUDED = new Set(['COPX']);

export interface DoorSpec {
  symbol: string;
  doorFile: string;
  bytes: number;
  sha256: string;
  lastRowUtc: string;
  canonicalFile: string;
  devSplits: { effectiveDate: string; ratio: number }[];
}

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const nyDate = (t: number) => new Date((t + newYorkOffset(t)) * 1000).toISOString().slice(0, 10);

export const expectedSessions = (first: string, last: string): string[] => {
  const out: string[] = [];
  for (let t = Date.parse(`${first}T00:00:00Z`); t <= Date.parse(`${last}T00:00:00Z`); t += 86400000) {
    const d = new Date(t);
    const date = d.toISOString().slice(0, 10);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !nyseHolidays.has(date)) out.push(date);
  }
  return out;
};

const quantile = (sorted: ArrayLike<number>, p: number) => {
  const n = sorted.length;
  if (n === 0) return NaN;
  const q = (n - 1) * p;
  const lo = Math.floor(q);
  const hi = Math.ceil(q);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (q - lo);
};

export interface OpenedDoor {
  symbol: string;
  sessions: MarketSession[];
  ticks: number;
  firstRowUtc: string;
  lastRowUtc: string;
  lastRowNewYorkDate: string;
  lineage: boolean;
}

// Opens one door, fail closed. `canonicalCheck` = false only in tests without a canonical file.
export const openDoor = async (
  door: DoorSpec,
  { root = '.', devEnd = DEV_END, canonicalCheck = true, log }: { root?: string; devEnd?: string; canonicalCheck?: boolean; log?: string } = {}
): Promise<OpenedDoor> => {
  if (EXCLUDED.has(door.symbol)) throw new Error(`door refused: ${door.symbol} is excluded by owner decision`);
  if (!(devEnd <= DEV_END)) throw new Error(`door refused: end ${devEnd} is after the development end ${DEV_END}`);
  if (/FULL/i.test(path.basename(door.doorFile))) throw new Error(`door refused: ${door.doorFile} is a FULL door`);
  const file = path.join(root, door.doorFile);
  const size = fs.statSync(file).size;
  if (size !== door.bytes) throw new Error(`door refused: ${door.doorFile} has ${size} bytes, pinned ${door.bytes}`);
  const digest = sha256File(file);
  if (digest !== door.sha256) throw new Error(`door refused: ${door.doorFile} sha256 ${digest} ≠ pin ${door.sha256}`);
  const fd = fs.openSync(file, 'r');
  const last = Buffer.alloc(1);
  fs.readSync(fd, last, 0, 1, door.bytes - 1);
  fs.closeSync(fd);
  if (last[0] !== 0x0a) throw new Error(`door refused: ${door.doorFile} does not end at a row boundary`);
  let lineage = false;
  if (canonicalCheck) {
    const canonical = path.join(root, door.canonicalFile);
    if (fs.statSync(canonical).size < door.bytes) throw new Error(`lineage: ${door.canonicalFile} is shorter than the pin`);
    if (sha256Prefix(canonical, door.bytes) !== door.sha256)
      throw new Error(`lineage: the first ${door.bytes} bytes of ${door.canonicalFile} differ from the door`);
    lineage = true;
  }
  const ticks = await loadCsvMinuteBacktestData(door.symbol, file, { maxBytes: door.bytes });
  if (ticks.length === 0) throw new Error(`door: ${door.doorFile} is empty`);
  const lastTick = ticks[ticks.length - 1]!;
  const lastRowUtc = new Date(lastTick.time * 1000).toISOString().replace('.000Z', 'Z');
  const lastRowNewYorkDate = nyDate(lastTick.time);
  if (lastRowNewYorkDate > devEnd) throw new Error(`door: last row ${lastRowUtc} is after ${devEnd}`);
  if (lastRowUtc !== door.lastRowUtc) throw new Error(`door: last row ${lastRowUtc} ≠ pinned ${door.lastRowUtc}`);
  const sessions = groupMarketSessions(ticks);
  for (const s of sessions) {
    if (s.date < DEV_START || s.date > devEnd) throw new Error(`door: session ${s.date} outside ${DEV_START} → ${devEnd}`);
  }
  const opened: OpenedDoor = {
    symbol: door.symbol,
    sessions,
    ticks: ticks.length,
    firstRowUtc: new Date(ticks[0]!.time * 1000).toISOString().replace('.000Z', 'Z'),
    lastRowUtc,
    lastRowNewYorkDate,
    lineage
  };
  if (log) {
    fs.mkdirSync(path.dirname(log), { recursive: true });
    fs.appendFileSync(
      log,
      `${JSON.stringify({
        at: new Date().toISOString(),
        symbol: door.symbol,
        file: door.doorFile,
        bytes: door.bytes,
        sha256: door.sha256,
        lineage: lineage ? `sha256Prefix(${door.canonicalFile}, ${door.bytes}) = pin` : 'not checked',
        rows: ticks.length,
        sessions: sessions.length,
        firstSession: sessions[0]?.date,
        lastSession: sessions.at(-1)?.date,
        lastRowUtc,
        lastRowNewYorkDate,
        purpose: 'SD01 descriptive raw-price analysis (diagnostic, non-official)',
        pid: process.pid
      })}\n`
    );
  }
  return opened;
};

const FOLDS: [string, string, string][] = [
  ['F1', '2016-01-04', '2019-12-31'],
  ['F2', '2020-01-01', '2021-12-31'],
  ['F3', '2022-01-01', '2023-12-31'],
  ['F4', '2024-01-01', '2024-12-31']
];

export const DAILY_COLUMNS = [
  'date', 'open', 'high', 'low', 'close', 'split_factor', 'volume', 'dollar_volume', 'bars', 'scheduled_minutes',
  'zero_volume_bars', 'flat_bars', 'nonpositive_bars', 'distinct_closes', 'first_bar_offset_min', 'closing_print',
  'dv30', 'dv60', 'early_close'
] as const;

const fmt = (x: number) => (Number.isFinite(x) ? String(x) : '');

// The daily table and the extraction facts of one opened door (raw prices; the causal split factor in a column).
export const summarize = (opened: OpenedDoor, splits: readonly SplitEvent[], devEnd = DEV_END) => {
  const { sessions, symbol } = opened;
  const first = sessions[0]!.date;
  const rows: string[] = [DAILY_COLUMNS.join(',')];
  const barDollars: Record<string, number[]> = { ALL: [], F1: [], F2: [], F3: [], F4: [] };
  const schedZeroes: Record<string, number> = { ALL: 0, F1: 0, F2: 0, F3: 0, F4: 0 };
  const foldOf = (date: string) => FOLDS.find(([, a, b]) => date >= a && date <= b)![0];
  let regularBars = 0;
  let closingPrints = 0;
  let zeroVolumeBars = 0;
  let nonPositiveBars = 0;
  let flatBars = 0;
  let staleSessions = 0;
  let sparseSessions = 0;
  let firstBarAt0930 = 0;
  let scheduledMinutes = 0;
  for (const s of sessions) {
    const sched = s.isEarlyClose ? 210 : 390;
    let dv = 0;
    let dv30 = 0;
    let dv60 = 0;
    let zero = 0;
    let flat = 0;
    let nonpos = 0;
    const closes = new Set<number>();
    const fold = foldOf(s.date);
    for (const b of s.bars) {
      const d = ((b.open + b.high + b.low + b.close) / 4) * b.volume;
      dv += d;
      if (b.time < s.openTime + 1800) dv30 += d;
      if (b.time < s.openTime + 3600) dv60 += d;
      if (b.volume === 0) zero++;
      if (b.open === b.high && b.high === b.low && b.low === b.close) flat++;
      if (!(b.open > 0 && b.high > 0 && b.low > 0 && b.close > 0)) nonpos++;
      closes.add(b.close);
      barDollars.ALL!.push(d);
      barDollars[fold]!.push(d);
    }
    if (s.closingPrint !== undefined && !(s.closingPrint > 0)) nonpos++;
    const missing = Math.max(0, sched - s.bars.length);
    schedZeroes.ALL! += missing;
    schedZeroes[fold]! += missing;
    regularBars += s.bars.length;
    scheduledMinutes += sched;
    if (s.closingPrint !== undefined) closingPrints++;
    zeroVolumeBars += zero;
    nonPositiveBars += nonpos;
    flatBars += flat;
    if (s.bars.length >= 30 && closes.size === 1) staleSessions++;
    if (s.bars.length < 0.5 * sched) sparseSessions++;
    const offset = (s.bars[0]!.time - s.openTime) / 60;
    if (offset === 0) firstBarAt0930++;
    const factor = splitFactor(splits, symbol, first, s.date);
    rows.push(
      [
        s.date, s.open, s.high, s.low, s.close, factor, s.volume, dv, s.bars.length, sched, zero, flat, nonpos,
        closes.size, offset, s.closingPrint === undefined ? 0 : 1, dv30, dv60, s.isEarlyClose ? 1 : 0
      ].map((v) => (typeof v === 'number' ? fmt(v) : v)).join(',')
    );
  }
  const minute: Record<string, unknown> = {};
  for (const key of Object.keys(barDollars)) {
    const arr = Float64Array.from(barDollars[key]!).sort();
    const traded = arr.length;
    const sched = traded + schedZeroes[key]!;
    const withZeros = new Float64Array(sched);
    withZeros.set(arr, schedZeroes[key]!); // zeros first (missing scheduled minutes), then the sorted traded minutes
    minute[key] = {
      tradedBars: traded,
      scheduledMinutes: sched,
      missingScheduledMinutes: schedZeroes[key],
      medianTradedBarDollar: quantile(arr, 0.5),
      p10TradedBarDollar: quantile(arr, 0.1),
      medianScheduledMinuteDollar: quantile(withZeros, 0.5),
      p10ScheduledMinuteDollar: quantile(withZeros, 0.1)
    };
  }
  const expected = expectedSessions(DEV_START, devEnd);
  const present = new Set(sessions.map((s) => s.date));
  const expectedSet = new Set(expected);
  const facts = {
    symbol,
    rows: opened.ticks,
    firstRowUtc: opened.firstRowUtc,
    lastRowUtc: opened.lastRowUtc,
    lastRowNewYorkDate: opened.lastRowNewYorkDate,
    lineageVerified: opened.lineage,
    sessions: sessions.length,
    firstSession: sessions[0]!.date,
    lastSession: sessions.at(-1)!.date,
    expectedSessions: expected.length,
    missingSessions: expected.filter((d) => !present.has(d)),
    sessionsOnClosedDays: [...present].filter((d) => !expectedSet.has(d)),
    regularBars,
    scheduledMinutes,
    extendedHoursBars: opened.ticks - regularBars - closingPrints,
    closingPrints,
    sessionsWithoutClosingPrint: sessions.length - closingPrints,
    zeroVolumeBars,
    nonPositiveBars,
    flatBars,
    staleSessions,
    sparseSessions,
    firstBarAt0930Share: firstBarAt0930 / sessions.length,
    splitsApplied: splits
      .filter((x) => x.symbol === symbol && x.effectiveDate > first && x.effectiveDate <= devEnd)
      .map(({ effectiveDate, ratio }) => ({ effectiveDate, ratio })),
    minute
  };
  return { csv: `${rows.join('\n')}\n`, facts };
};

export const readDevSplits = (root: string, door: DoorSpec): SplitEvent[] => {
  // The ledgers are filtered to effective dates ≤ DEV_END before use (PROTOCOL.md §2).
  const files = door.symbol === 'TSLA' ? ['research/tsla-d1-growth/data/TSLA-splits.json'] : ['config/market-events/splits.json'];
  const all = files.flatMap((f) => parseSplits(fs.readFileSync(path.join(root, f), 'utf8'), f));
  return all.filter((x) => x.effectiveDate <= DEV_END);
};

const main = async () => {
  const root = path.resolve(process.argv[2] ?? '.');
  const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
  const manifest = JSON.parse(fs.readFileSync(path.join(root, SD_DIR, 'inputs', 'DOORS.json'), 'utf8')) as {
    doors: Record<string, DoorSpec>;
  };
  const outDaily = path.join(root, SD_DIR, 'cache', 'daily');
  const outFacts = path.join(root, SD_DIR, 'results', 'data', 'extract');
  const log = path.join(root, SD_DIR, 'results', 'data', 'doors.jsonl');
  fs.mkdirSync(outDaily, { recursive: true });
  fs.mkdirSync(outFacts, { recursive: true });
  const started = Date.now();
  for (const [symbol, door] of Object.entries(manifest.doors)) {
    if (only && !only.has(symbol)) continue;
    const t0 = Date.now();
    const splits = readDevSplits(root, door);
    const opened = await openDoor(door, { root, log });
    const { csv, facts } = summarize(opened, splits);
    fs.writeFileSync(path.join(outDaily, `${symbol}.csv`), csv);
    fs.writeFileSync(path.join(outFacts, `${symbol}.json`), `${JSON.stringify(facts, null, 1)}\n`);
    console.log(`${symbol}: ${opened.ticks} rows, ${opened.sessions.length} sessions, last ${opened.lastRowUtc} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
};

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
