// MSD1 SD02 — discovery data access for local minute files (PROTOCOL.md §4). NOT an evaluation: no strategy, lot or P&L.
//
// SD02 discovery policy (brief §1): the canonical minute files data/<SYM>/data.csv are READ ONLY, as snapshot byte-prefix
// pins (size, sha256 at the snapshot); they are never written, appended or truncated. Sessions after a canonical file's
// last row come from a separately stored Alpaca SIP minute tail (the same source and format, downloaded by
// scripts/download.sh into security-discovery02/cache/data/<vintage>/minute-tail/). Every opening is logged.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types \
//     tools/multi-security-d1-pool/sd02/extract.ts pin      <repoRoot> <SYM,SYM,...>   (snapshot pins → inputs/staging)
//     tools/multi-security-d1-pool/sd02/extract.ts calendar <repoRoot>                 (NYSE sessions → inputs/calendar.json)
//     tools/multi-security-d1-pool/sd02/extract.ts extract  <repoRoot> [SYM,SYM,...]   (daily tables from DATA_MANIFEST)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sha256Prefix } from '../../../src/lib/canonicalPrefix.ts';
import { nyseCalendarCoverage, nyseEarlyCloses, nyseHolidays } from '../../../src/lib/calendar.ts';
import { parseSplits, splitFactor, type SplitEvent } from '../../../src/lib/corporateActions.ts';
import { loadCsvMinuteBacktestData } from '../../../src/lib/csv.ts';
import { groupMarketSessions, newYorkOffset } from '../../../src/lib/session.ts';
import type { MarketSession, Tick } from '../../../src/types/index.ts';

export const SD_DIR = 'research/multi-security-d1-pool/security-discovery02';
export const START = '2016-01-04';
const EXCLUDED = new Set(['COPX', 'BTCUSDT']);

export const FOLDS: [string, string, string][] = [
  ['F1', '2016-01-01', '2019-12-31'],
  ['F2', '2020-01-01', '2021-12-31'],
  ['F3', '2022-01-01', '2023-12-31'],
  ['F4', '2024-01-01', '2024-12-31'],
  ['F5', '2025-01-01', '2025-12-31'],
  ['F6', '2026-01-01', '2026-12-31']
];

const sha256File = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const nyDate = (t: number) => new Date((t + newYorkOffset(t)) * 1000).toISOString().slice(0, 10);
const iso = (t: number) => new Date(t * 1000).toISOString().replace('.000Z', 'Z');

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

const logAccess = (root: string, rec: Record<string, unknown>) => {
  const log = path.join(root, SD_DIR, 'results', 'data', 'access.jsonl');
  fs.mkdirSync(path.dirname(log), { recursive: true });
  fs.appendFileSync(log, `${JSON.stringify({ at: new Date().toISOString(), pid: process.pid, ...rec })}\n`);
};

// The last complete line of a file (reads at most the final 4 KiB).
const lastLine = (file: string, size: number) => {
  const fd = fs.openSync(file, 'r');
  const n = Math.min(4096, size);
  const buf = Buffer.alloc(n);
  fs.readSync(fd, buf, 0, n, size - n);
  fs.closeSync(fd);
  const lines = buf.toString('utf8').split('\n').filter((l) => l.length > 0);
  return lines.at(-1)!;
};

// ---------------------------------------------------------------------------------------------------------------------
// pin: the snapshot of canonical files (read only)

const pin = (root: string, symbols: string[]) => {
  const out: Record<string, unknown> = {};
  for (const sym of symbols) {
    if (EXCLUDED.has(sym)) throw new Error(`refused: ${sym} is excluded`);
    const file = path.join('data', sym, 'data.csv');
    const abs = path.join(root, file);
    const bytes = fs.statSync(abs).size;
    const sha256 = sha256File(abs);
    const last = lastLine(abs, bytes);
    const tsText = last.split(',')[0]!.replace(/"/g, '');
    if (!tsText.endsWith('Z')) throw new Error(`${sym}: last row timestamp ${tsText} is not UTC`);
    const t = Date.parse(tsText) / 1000;
    out[sym] = { canonicalFile: file, bytes, sha256, lastRowUtc: iso(t), lastRowNewYorkDate: nyDate(t) };
    logAccess(root, { kind: 'snapshot-pin', symbol: sym, file, bytes, sha256, lastRowUtc: iso(t),
      classification: 'SD02 discovery (full-history raw-price discovery; read-only)' });
  }
  const dst = path.join(root, SD_DIR, 'inputs', 'staging', 'canonical-pins.json');
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, `${JSON.stringify({ takenAt: new Date().toISOString(), pins: out }, null, 1)}\n`);
  console.log(`pinned ${symbols.length} files → ${dst}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// calendar: expected NYSE sessions with early closes (src/lib/calendar.ts), for the Python tools

const calendar = (root: string) => {
  const sessions = expectedSessions(START, nyseCalendarCoverage.last).map((d) => ({ date: d, early: nyseEarlyCloses.has(d) }));
  const dst = path.join(root, SD_DIR, 'inputs', 'calendar.json');
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, `${JSON.stringify({ source: 'src/lib/calendar.ts (nyseHolidays, nyseEarlyCloses)', coverage: nyseCalendarCoverage, sessions })}\n`);
  console.log(`calendar: ${sessions.length} sessions → ${dst}`);
};

// ---------------------------------------------------------------------------------------------------------------------
// extract: canonical prefix + verified minute tail → regular sessions → daily table and facts

export interface MinuteSpec {
  canonicalFile: string;
  bytes: number;
  sha256: string;
  lastRowUtc: string;
  lastRowNewYorkDate: string;
  tailFile: string | null;
  tailBytes: number | null;
  tailSha256: string | null;
  splitFiles: string[];
}

export interface Manifest {
  snapshot: { latestCompletedSession: string };
  minute: Record<string, MinuteSpec>;
}

export const openDiscovery = async (root: string, sym: string, spec: MinuteSpec, end: string) => {
  if (EXCLUDED.has(sym)) throw new Error(`refused: ${sym} is excluded`);
  const canon = path.join(root, spec.canonicalFile);
  const size = fs.statSync(canon).size;
  if (size < spec.bytes) throw new Error(`${sym}: canonical file shorter (${size}) than the snapshot pin ${spec.bytes}`);
  if (sha256Prefix(canon, spec.bytes) !== spec.sha256) throw new Error(`${sym}: canonical prefix differs from the snapshot pin`);
  const ticks = await loadCsvMinuteBacktestData(sym, canon, { maxBytes: spec.bytes });
  const lastCanon = ticks.at(-1)!.time;
  if (iso(lastCanon) !== spec.lastRowUtc) throw new Error(`${sym}: last canonical row ${iso(lastCanon)} ≠ pin ${spec.lastRowUtc}`);
  const overlap = { date: spec.lastRowNewYorkDate, canonicalRows: 0, tailRows: 0, identical: 0, differing: 0, onlyCanonical: 0, onlyTail: 0 };
  let tailRows = 0;
  let merged: Tick[] = ticks;
  if (spec.tailFile) {
    const tf = path.join(root, spec.tailFile);
    if (fs.statSync(tf).size !== spec.tailBytes || sha256File(tf) !== spec.tailSha256) throw new Error(`${sym}: tail file differs from manifest`);
    const tail = await loadCsvMinuteBacktestData(sym, tf);
    const key = (t: Tick) => `${t.open},${t.high},${t.low},${t.close},${t.volume}`;
    const canonOverlap = new Map(ticks.filter((t) => nyDate(t.time) === spec.lastRowNewYorkDate).map((t) => [t.time, key(t)]));
    const tailOverlap = new Map(tail.filter((t) => nyDate(t.time) === spec.lastRowNewYorkDate).map((t) => [t.time, key(t)]));
    overlap.canonicalRows = canonOverlap.size;
    overlap.tailRows = tailOverlap.size;
    for (const [t, k] of canonOverlap) {
      const o = tailOverlap.get(t);
      if (o === undefined) overlap.onlyCanonical++;
      else if (o === k) overlap.identical++;
      else overlap.differing++;
    }
    for (const t of tailOverlap.keys()) if (!canonOverlap.has(t)) overlap.onlyTail++;
    const after = tail.filter((t) => t.time > lastCanon && nyDate(t.time) <= end);
    if (tail.some((t) => nyDate(t.time) > end)) throw new Error(`${sym}: tail holds rows after ${end}`);
    tailRows = after.length;
    merged = ticks.concat(after);
    logAccess(root, { kind: 'open-tail', symbol: sym, file: spec.tailFile, bytes: spec.tailBytes, sha256: spec.tailSha256,
      rowsAfterCanonical: tailRows, overlap, classification: 'SD02 discovery' });
  }
  const sessions = groupMarketSessions(merged);
  for (const s of sessions) if (s.date < START || s.date > end) throw new Error(`${sym}: session ${s.date} outside ${START} → ${end}`);
  logAccess(root, { kind: 'open-canonical-prefix', symbol: sym, file: spec.canonicalFile, bytes: spec.bytes, sha256: spec.sha256,
    rows: ticks.length, tailRows, sessions: sessions.length, firstSession: sessions[0]?.date, lastSession: sessions.at(-1)?.date,
    lastRowUtc: iso(merged.at(-1)!.time), classification: 'SD02 discovery (full-history raw-price discovery; read-only)' });
  return { sessions, ticks: merged.length, canonicalRows: ticks.length, tailRows, overlap, firstRowUtc: iso(merged[0]!.time), lastRowUtc: iso(merged.at(-1)!.time) };
};

export const DAILY_COLUMNS = [
  'date', 'open', 'high', 'low', 'close', 'split_factor', 'volume', 'dollar_volume', 'bars', 'scheduled_minutes',
  'zero_volume_bars', 'flat_bars', 'nonpositive_bars', 'distinct_closes', 'first_bar_offset_min', 'closing_print',
  'dv30', 'dv60', 'early_close'
] as const;

const fmt = (x: number) => (Number.isFinite(x) ? String(x) : '');

export const summarize = (sym: string, sessions: MarketSession[], splits: readonly SplitEvent[], end: string) => {
  const first = sessions[0]!.date;
  const rows: string[] = [DAILY_COLUMNS.join(',')];
  const foldOf = (date: string) => FOLDS.find(([, a, b]) => date >= a && date <= b)![0];
  const barDollars: Record<string, number[]> = { ALL: [] };
  const schedZeroes: Record<string, number> = { ALL: 0 };
  for (const [f] of FOLDS) { barDollars[f] = []; schedZeroes[f] = 0; }
  let regularBars = 0, closingPrints = 0, zeroVolumeBars = 0, nonPositiveBars = 0, flatBars = 0, staleSessions = 0,
    sparseSessions = 0, firstBarAt0930 = 0, scheduledMinutes = 0;
  for (const s of sessions) {
    const sched = s.isEarlyClose ? 210 : 390;
    let dv = 0, dv30 = 0, dv60 = 0, zero = 0, flat = 0, nonpos = 0;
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
    const factor = splitFactor(splits, sym, first, s.date);
    rows.push([s.date, s.open, s.high, s.low, s.close, factor, s.volume, dv, s.bars.length, sched, zero, flat, nonpos,
      closes.size, offset, s.closingPrint === undefined ? 0 : 1, dv30, dv60, s.isEarlyClose ? 1 : 0]
      .map((v) => (typeof v === 'number' ? fmt(v) : v)).join(','));
  }
  const minute: Record<string, unknown> = {};
  for (const key of Object.keys(barDollars)) {
    const arr = Float64Array.from(barDollars[key]!).sort();
    const sched = arr.length + schedZeroes[key]!;
    const withZeros = new Float64Array(sched);
    withZeros.set(arr, schedZeroes[key]!);
    minute[key] = { tradedBars: arr.length, scheduledMinutes: sched, missingScheduledMinutes: schedZeroes[key],
      medianTradedBarDollar: quantile(arr, 0.5), p10TradedBarDollar: quantile(arr, 0.1),
      medianScheduledMinuteDollar: quantile(withZeros, 0.5), p10ScheduledMinuteDollar: quantile(withZeros, 0.1) };
  }
  const expected = expectedSessions(first, end);
  const present = new Set(sessions.map((s) => s.date));
  const expectedSet = new Set(expected);
  const facts = {
    symbol: sym, source: 'MINUTE-LOCAL', sessions: sessions.length, firstSession: first, lastSession: sessions.at(-1)!.date,
    expectedSessions: expected.length, missingSessions: expected.filter((d) => !present.has(d)),
    sessionsOnClosedDays: [...present].filter((d) => !expectedSet.has(d)), regularBars, scheduledMinutes, closingPrints,
    sessionsWithoutClosingPrint: sessions.length - closingPrints, zeroVolumeBars, nonPositiveBars, flatBars, staleSessions,
    sparseSessions, firstBarAt0930Share: firstBarAt0930 / sessions.length,
    splitsApplied: splits.filter((x) => x.symbol === sym && x.effectiveDate > first && x.effectiveDate <= end)
      .map(({ effectiveDate, ratio }) => ({ effectiveDate, ratio })),
    minute
  };
  return { csv: `${rows.join('\n')}\n`, facts };
};

export const readSplits = (root: string, files: string[], sym: string, end: string): SplitEvent[] =>
  files.flatMap((f) => parseSplits(fs.readFileSync(path.join(root, f), 'utf8'), f)).filter((x) => x.symbol === sym && x.effectiveDate <= end);

const extract = async (root: string, only: Set<string> | null) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, SD_DIR, 'inputs', 'DATA_MANIFEST.json'), 'utf8')) as Manifest;
  const end = manifest.snapshot.latestCompletedSession;
  const outDaily = path.join(root, SD_DIR, 'cache', 'daily');
  const outFacts = path.join(root, SD_DIR, 'results', 'data', 'extract');
  fs.mkdirSync(outDaily, { recursive: true });
  fs.mkdirSync(outFacts, { recursive: true });
  const started = Date.now();
  for (const [sym, spec] of Object.entries(manifest.minute)) {
    if (only && !only.has(sym)) continue;
    const t0 = Date.now();
    const splits = readSplits(root, spec.splitFiles, sym, end);
    const o = await openDiscovery(root, sym, spec, end);
    const { csv, facts } = summarize(sym, o.sessions, splits, end);
    const full = { ...facts, rows: o.ticks, canonicalRows: o.canonicalRows, tailRows: o.tailRows, overlap: o.overlap,
      firstRowUtc: o.firstRowUtc, lastRowUtc: o.lastRowUtc, extendedHoursBars: o.ticks - facts.regularBars - facts.closingPrints };
    fs.writeFileSync(path.join(outDaily, `${sym}.csv`), csv);
    fs.writeFileSync(path.join(outFacts, `${sym}.json`), `${JSON.stringify(full, null, 1)}\n`);
    console.log(`${sym}: ${o.ticks} rows (${o.tailRows} tail), ${o.sessions.length} sessions ${facts.firstSession} → ${facts.lastSession} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
};

const main = async () => {
  const [cmd, rootArg, list] = process.argv.slice(2);
  const root = path.resolve(rootArg ?? '.');
  if (cmd === 'pin') pin(root, list!.split(','));
  else if (cmd === 'calendar') calendar(root);
  else if (cmd === 'extract') await extract(root, list ? new Set(list.split(',')) : null);
  else throw new Error('usage: extract.ts pin|calendar|extract <root> [symbols]');
};

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
