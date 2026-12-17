// margin-replay — the replay dataset of VGT and GDX: staging, validation and manifests (driven by margin-replay.sh).
//
// A replay dataset is ONE immutable directory <home>/datasets/<id>/ holding a complete copy of both canonical minute
// files (data/<SYM>/data.csv, the repository's canonical layout and conventions: Alpaca SIP one-minute bars, raw
// prices, extended hours stored, UTC timestamps), the repository's data/partitions.json (byte-identical), the vintage
// lineage (data/vintages.json), the downloads it was built from (source/) and MANIFEST.json + VALIDATION.json. It is
// built in a staging directory, validated, then published by margin-replay.sh with one rename (and the CURRENT link
// switched with another): a published dataset is never modified, and the repository's own data/ is never written.
//
// Every file is a byte-extension of the previous dataset (or, for the first one, of a recorded canonical vintage of
// config/market-data/vintages.json): new sessions are APPENDED by the repository's own tool (src/data-partition
// appendSymbol: the overlapping download rows must equal the existing rows byte for byte), never rewritten. A provider
// revision of an existing bar therefore fails the update (fail closed); the sealed history is never overwritten.
//
// Commands (paths explicit; this file never downloads and never publishes):
//   plan      --base <dataset dir> [--through YYYY-MM-DD] [--now ISO]   JSON: the overlap start and the through date
//   seed      --source <canonical data dir> --staging <dir>             copy a recorded canonical vintage as the base
//   copy-base --base <dataset dir> --staging <dir>                      copy a published dataset as the base
//   finalize  --staging <dir> --through YYYY-MM-DD                      trim, append, verify, validate, MANIFEST.json
//   check     --dir <dataset dir>                                       every file against MANIFEST.json
//   list      --home <data home>                                        the published datasets and CURRENT
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  commonCompleteEndpoint,
  fileFacts,
  newYorkDateMinute,
  readVintages,
  sha256Prefix,
  tailStatus,
  vintagesFile
} from '../../src/lib/canonicalPrefix.ts';
import { nyseCalendarCoverage, nyseEarlyCloses } from '../../src/lib/calendar.ts';
import { addDays, defaultThrough, isSession, sessionsBetween } from './calendar.ts';
import { groupMarketSessions } from '../../src/lib/session.ts';
import { readSplits, unexplainedSplitGaps } from '../../src/lib/corporateActions.ts';
import { loadCsvMinuteBacktestData } from '../../src/lib/csv.ts';
import { runDatasetsCli } from '../../src/data-partition/cli.ts';

export const SYMBOLS = ['VGT', 'GDX'] as const;
export const MANIFEST_KIND = 'margin-replay dataset';
export const SOURCE = {
  provider: 'Alpaca market data v2 (https://data.alpaca.markets/v2/stocks/<SYMBOL>/bars)',
  feed: 'sip',
  adjustment: 'raw',
  timeframe: '1Min',
  script: 'scripts/download.sh (paginated, curl --retry 5)',
  timestamps: 'UTC (ISO 8601, quoted), one row per minute with at least one trade; no synthetic bars',
  sessions:
    'every row is stored (extended hours included); the engine uses the regular session 09:30–16:00 ET (13:00 on early closes) and the closing print (src/lib/session.ts groupMarketSessions)',
  corporateActions:
    'raw prices; splits are forward-adjusted by the engine from config/market-events/splits.json; distributions are not modelled (price only)'
} as const;

const repoRoot = path.resolve(import.meta.dirname, '../..');
const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const sha256File = (file: string) => sha256(fs.readFileSync(file));
const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

export class DatasetError extends Error {}

// ----- rows -----

interface Row {
  t: number; // seconds
  line: string; // with its newline
}

const rowsOf = (file: string): Row[] => {
  const text = fs.readFileSync(file, 'utf8');
  const out: Row[] = [];

  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    out.push({ t: Date.parse(line.slice(0, line.indexOf(',')).replaceAll('"', '')) / 1000, line: `${line}\n` });
  }
  return out;
};

const fieldsOf = (line: string) => line.trim().split(',');

// Schema and sanity of one row: "ISO",o,h,l,c,v with positive prices, l ≤ o,c ≤ h, integer volume ≥ 0.
export const rowProblems = (line: string): string[] => {
  const f = fieldsOf(line);
  const p: string[] = [];

  if (f.length !== 6) return [`${f.length} fields`];
  if (!/^"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z"$/.test(f[0]!)) p.push(`timestamp ${f[0]}`);

  const [o, h, l, c, v] = f.slice(1).map(Number) as [number, number, number, number, number];

  if (![o, h, l, c, v].every(Number.isFinite)) return [...p, 'non-numeric field'];
  if (!(o > 0 && h > 0 && l > 0 && c > 0)) p.push('non-positive price');
  if (h < Math.max(o, c, l) || l > Math.min(o, c, h)) p.push('high/low inconsistent with open/close');
  if (!(v >= 0) || !Number.isInteger(v)) p.push(`volume ${f[5]}`);
  return p;
};

// ----- base copies -----

const copyReadOnlySource = (from: string, to: string) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
  fs.chmodSync(to, 0o644);
};

const vintageSubset = (registry: ReturnType<typeof readVintages>) => ({
  kind: 'canonical data vintages' as const,
  schema: 1 as const,
  description:
    'The vintage lineage of this replay dataset: the recorded canonical vintages of the repository (config/market-data/vintages.json) up to the base, then each append of the replay dataset (src/data-partition appendSymbol). Every entry is a byte prefix of the files here.',
  symbols: Object.fromEntries(SYMBOLS.map((s) => [s, registry.symbols[s] ?? []]))
});

// The first dataset: a recorded canonical vintage, copied (never linked) from the repository's data directory.
export const seed = (source: string, staging: string) => {
  const registry = readVintages(vintagesFile);
  const base: Record<string, unknown> = {};

  for (const s of SYMBOLS) {
    const file = path.join(source, s, 'data.csv');
    const bytes = fs.statSync(file).size;
    const sha = sha256File(file);
    const list = registry.symbols[s] ?? [];
    const index = list.findIndex((v) => v.sha256 === sha && v.bytes === bytes);

    if (index < 0)
      throw new DatasetError(
        `${file} (sha256 ${sha}) is not a recorded vintage in ${path.relative(repoRoot, vintagesFile)}: refusing an unverified seed`
      );
    copyReadOnlySource(file, path.join(staging, 'data', s, 'data.csv'));
    if (sha256File(path.join(staging, 'data', s, 'data.csv')) !== sha) throw new DatasetError(`${s}: the seed copy differs from its source`);
    base[s] = { kind: 'canonical vintage', vintage: list[index], source: file };
    // the registry of the dataset holds the lineage up to the base only
    registry.symbols[s] = list.slice(0, index + 1);
  }

  const partitions = path.join(source, 'partitions.json');
  const repoPartitions = path.join(repoRoot, 'data', 'partitions.json');

  if (sha256File(partitions) !== sha256File(repoPartitions))
    throw new DatasetError(`${partitions} differs from the repository's ${repoPartitions}`);
  copyReadOnlySource(partitions, path.join(staging, 'data', 'partitions.json'));
  fs.writeFileSync(path.join(staging, 'data', 'vintages.json'), `${JSON.stringify(vintageSubset(registry), null, 1)}\n`);
  fs.writeFileSync(path.join(staging, 'BASE.json'), `${JSON.stringify({ kind: 'seed', symbols: base }, null, 1)}\n`);
  return base;
};

// A later dataset: the published base, checked against its manifest, copied.
export const copyBase = (baseDir: string, staging: string) => {
  const manifest = check(baseDir);

  for (const s of SYMBOLS) copyReadOnlySource(path.join(baseDir, 'data', s, 'data.csv'), path.join(staging, 'data', s, 'data.csv'));
  copyReadOnlySource(path.join(baseDir, 'data', 'partitions.json'), path.join(staging, 'data', 'partitions.json'));
  copyReadOnlySource(path.join(baseDir, 'data', 'vintages.json'), path.join(staging, 'data', 'vintages.json'));
  fs.writeFileSync(
    path.join(staging, 'BASE.json'),
    `${JSON.stringify(
      {
        kind: 'dataset',
        id: manifest.id,
        manifestSha256: sha256File(path.join(baseDir, 'MANIFEST.json')),
        symbols: Object.fromEntries(
          SYMBOLS.map((s) => [
            s,
            {
              kind: 'replay dataset',
              vintage: {
                bytes: manifest.symbols[s].bytes,
                rows: manifest.symbols[s].rows,
                sha256: manifest.symbols[s].sha256,
                lastRowUtc: manifest.symbols[s].lastRowUtc,
                latestCompleteSession: manifest.symbols[s].latestCompleteSession
              }
            }
          ])
        )
      },
      null,
      1
    )}\n`
  );
  return manifest;
};

// ----- plan -----

export const plan = (baseLatest: string, through: string | undefined, now: Date) => {
  const t = through ?? defaultThrough(now);

  if (!isDate(t)) throw new DatasetError(`--through ${t} is not a YYYY-MM-DD date`);
  if (t > nyseCalendarCoverage.last)
    throw new DatasetError(`--through ${t} is past the NYSE calendar coverage (${nyseCalendarCoverage.last}); extend src/lib/calendar.ts first`);
  if (!isSession(t)) throw new DatasetError(`--through ${t} is not an NYSE session`);
  if (t > defaultThrough(now))
    throw new DatasetError(`--through ${t}: that session's data are not final yet (latest final session ${defaultThrough(now)})`);
  // one complete overlapping session, which the append proves unchanged
  return { start: baseLatest, through: t, newSessions: sessionsBetween(baseLatest, t) };
};

// ----- validation -----

interface SessionCoverage {
  date: string;
  regularBars: number;
  firstRegularEt: string | null;
  lastRegularEt: string | null;
  closingPrint: boolean;
  firstRowEt: string;
  lastRowEt: string;
  rows: number;
  earlyClose: boolean;
}

const et = (t: number) => {
  const { date, minute } = newYorkDateMinute(t);

  return `${date} ${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')} ET`;
};

export const coverageOf = (rows: readonly Row[], dates: readonly string[]): SessionCoverage[] => {
  const by = new Map<string, Row[]>();

  for (const r of rows) {
    const d = newYorkDateMinute(r.t).date;

    if (!by.has(d)) by.set(d, []);
    by.get(d)!.push(r);
  }
  return dates.map((date) => {
    const rs = by.get(date) ?? [];
    const close = nyseEarlyCloses.has(date) ? 13 * 60 : 16 * 60;
    const regular = rs.filter((r) => {
      const m = newYorkDateMinute(r.t).minute;

      return m >= 9 * 60 + 30 && m < close;
    });

    return {
      date,
      regularBars: regular.length,
      firstRegularEt: regular.length ? et(regular[0]!.t) : null,
      lastRegularEt: regular.length ? et(regular.at(-1)!.t) : null,
      closingPrint: rs.some((r) => newYorkDateMinute(r.t).minute === close),
      firstRowEt: rs.length ? et(rs[0]!.t) : '',
      lastRowEt: rs.length ? et(rs.at(-1)!.t) : '',
      rows: rs.length,
      earlyClose: nyseEarlyCloses.has(date)
    };
  });
};

const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length ? s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))]! : NaN;
};

export interface SymbolValidation {
  symbol: string;
  basePrefix: { bytes: number; sha256: string; isBytePrefix: boolean };
  appended: { rows: number; bytes: number; firstUtc: string | null; lastUtc: string | null; rowProblems: string[]; ascending: boolean };
  overlap: {
    window: { fromUtc: string | null; toUtc: string | null };
    downloadRowsInOverlap: number;
    canonicalRowsInOverlap: number;
    downloadRowsDifferent: number; // a revised bar: the append refuses it (would fail the update)
    canonicalRowsMissingInDownload: string[]; // kept from the sealed history, reported
  };
  sessions: SessionCoverage[];
  history: { sessions: number; regularBarsMin: number; regularBarsP05: number; regularBarsMedian: number };
  anomalies: string[]; // reported, not fatal
  errors: string[]; // fatal
  latestCompleteSession: string | null;
  incomplete: { date: string; lastRowUtc: string } | null;
  unexplainedSplitGaps: { date: string; previousClose: number; open: number; ratio: number }[];
  maxIntradayMinuteMove: { pct: number; at: string | null };
  outsideStoredHours: { appended: number; byDate: Record<string, number>; inEarlierFile: number; nonSessionDates: Record<string, number> };
}

export const validateSymbol = async (
  dataDir: string,
  symbol: string,
  base: { bytes: number; sha256: string; latestCompleteSession: string },
  download: string,
  through: string
): Promise<SymbolValidation> => {
  const file = path.join(dataDir, symbol, 'data.csv');
  const errors: string[] = [];
  const anomalies: string[] = [];
  const isBytePrefix = fs.statSync(file).size >= base.bytes && sha256Prefix(file, base.bytes) === base.sha256;

  if (!isBytePrefix) errors.push(`the base file (${base.bytes} bytes, ${base.sha256}) is not a byte prefix of ${file}`);

  const all = rowsOf(file);
  const text = fs.readFileSync(file);
  const appendedText = text.subarray(base.bytes).toString('utf8');
  const appended = appendedText.split('\n').filter((l) => l.trim());
  const appendedRows: Row[] = appended.map((l) => ({ t: Date.parse(l.slice(0, l.indexOf(',')).replaceAll('"', '')) / 1000, line: `${l}\n` }));
  const problems = appended.flatMap((l) => rowProblems(l).map((p) => `${l.slice(0, 24)}: ${p}`));
  let ascending = true;

  for (let i = 1; i < all.length; i++)
    if (!(all[i]!.t > all[i - 1]!.t)) {
      ascending = false;
      errors.push(`row ${i + 1} (${all[i]!.line.trim().slice(0, 24)}) is not after the previous row`);
      break;
    }
  if (problems.length) errors.push(...problems.slice(0, 20).map((p) => `appended row ${p}`));

  const beyond = appendedRows.filter((r) => newYorkDateMinute(r.t).date > through);

  if (beyond.length) errors.push(`${beyond.length} appended rows are dated after --through ${through}`);

  // the overlap, both ways: the append already proved every download row in it equal to the file
  const dl = rowsOf(download);
  const baseLastT = all.filter((r, i) => i < all.length - appendedRows.length).at(-1)?.t ?? -Infinity;
  const firstDl = dl[0]?.t ?? Infinity;
  const canonicalInOverlap = all.filter((r) => r.t >= firstDl && r.t <= baseLastT);
  const dlInOverlap = dl.filter((r) => r.t <= baseLastT);
  const dlByT = new Map(dl.map((r) => [r.t, r.line]));
  const canByT = new Map(canonicalInOverlap.map((r) => [r.t, r.line]));
  const different = dlInOverlap.filter((r) => canByT.get(r.t) !== r.line).length;
  const missing = canonicalInOverlap.filter((r) => !dlByT.has(r.t)).map((r) => r.line.trim());

  if (different) errors.push(`${different} downloaded rows in the overlap differ from (or are absent in) the existing file`);
  if (missing.length)
    anomalies.push(
      `${missing.length} existing rows in the overlap are absent from the new download (kept; the existing history is never rewritten)`
    );
  if (dlInOverlap.length === 0) errors.push('the download does not overlap the existing file (no continuity proof)');

  // calendar coverage of the new sessions and of the overlap session
  const newSessions = sessionsBetween(base.latestCompleteSession, through);
  const sessions = coverageOf(all.filter((r) => newYorkDateMinute(r.t).date >= base.latestCompleteSession), [
    base.latestCompleteSession,
    ...newSessions
  ]);
  const histDates = (() => {
    const ds: string[] = [];

    for (let d = base.latestCompleteSession; ds.length < 250 && d >= '2016-01-04'; d = addDays(d, -1)) if (isSession(d)) ds.push(d);
    return ds;
  })();
  const hist = coverageOf(
    all.filter((r) => {
      const d = newYorkDateMinute(r.t).date;

      return d >= histDates.at(-1)! && d <= base.latestCompleteSession;
    }),
    histDates
  )
    // sessions the file holds (a shorter history, e.g. a symbol listed later, simply has fewer)
    .filter((c) => !c.earlyClose && c.regularBars > 0)
    .map((c) => c.regularBars);
  // with too little history to form norms, the full session (390 regular minutes) is the norm, disclosed
  const thinHistory = hist.length < 20;
  const history = {
    sessions: hist.length,
    regularBarsMin: thinHistory ? 390 : Math.min(...hist),
    regularBarsP05: thinHistory ? 390 : quantile(hist, 0.05),
    regularBarsMedian: thinHistory ? 390 : quantile(hist, 0.5)
  };

  if (thinHistory) anomalies.push(`only ${hist.length} earlier full sessions in the file: the session-coverage norms use 390 regular minutes`);

  for (const c of sessions) {
    const full = c.earlyClose ? 210 : 390;

    if (c.regularBars === 0) errors.push(`${c.date}: an NYSE session with no regular-session bars (missing session)`);
    else if (c.regularBars < 0.5 * (c.earlyClose ? (history.regularBarsMedian * 210) / 390 : history.regularBarsMedian))
      errors.push(`${c.date}: ${c.regularBars} regular-session bars, under half the recent median ${history.regularBarsMedian} (incomplete download?)`);
    else if (!c.earlyClose && c.regularBars < history.regularBarsP05)
      anomalies.push(`${c.date}: ${c.regularBars} of ${full} regular-session minutes, below the recent 5th percentile ${history.regularBarsP05} (feed gaps)`);
    if (c.regularBars && c.regularBars < full && !anomalies.some((a) => a.startsWith(c.date)))
      anomalies.push(`${c.date}: ${full - c.regularBars} of ${full} regular-session minutes without a bar (no trade printed in that minute)`);
    if (c.regularBars && !c.closingPrint) anomalies.push(`${c.date}: no closing-print bar at the close minute`);
  }
  // rows outside 04:00–20:00 ET (the overnight session some venues now trade) and rows dated on non-session days: stored
  // as the SIP feed returns them (the established download keeps every bar), never read by the engine (regular session
  // only, src/lib/session.ts groupMarketSessions); reported, with the base history's count for comparison
  const outside = (r: Row) => {
    const m = newYorkDateMinute(r.t).minute;

    return m < 4 * 60 || m >= 20 * 60;
  };
  const overnightByDate: Record<string, number> = {};

  for (const r of appendedRows.filter(outside)) {
    const d = newYorkDateMinute(r.t).date;

    overnightByDate[d] = (overnightByDate[d] ?? 0) + 1;
  }
  const nonSessionRows: Record<string, number> = {};

  for (const r of appendedRows) {
    const d = newYorkDateMinute(r.t).date;

    if (!isSession(d)) nonSessionRows[d] = (nonSessionRows[d] ?? 0) + 1;
  }
  const overnightAppended = Object.values(overnightByDate).reduce((a, b) => a + b, 0);
  const overnightInBase = all.slice(0, all.length - appendedRows.length).filter(outside).length;

  if (overnightAppended)
    anomalies.push(
      `${overnightAppended} appended rows lie outside 04:00–20:00 ET (overnight session; by New York date ${Object.entries(overnightByDate).map(([d, n]) => `${d} ${n}`).join(', ')}), against ${overnightInBase} in the whole earlier file: stored as returned by the SIP feed, never read by the engine (regular session only)`
    );
  if (Object.keys(nonSessionRows).length)
    anomalies.push(
      `appended rows dated on non-session days (${Object.entries(nonSessionRows).map(([d, n]) => `${d} ${n}`).join(', ')}): overnight-session prints before a session, outside regular hours, never read by the engine`
    );

  // no regular-session bars on a non-session date inside the appended range
  const nonSession = [...new Set(appendedRows.map((r) => newYorkDateMinute(r.t)).filter((x) => !isSession(x.date) && x.minute >= 570 && x.minute < 960).map((x) => x.date))];

  if (nonSession.length) errors.push(`regular-hours bars on non-session dates ${nonSession.join(', ')}`);

  const tail = tailStatus(file);

  if (tail.latestCompleteSession !== through)
    errors.push(`the latest complete session is ${tail.latestCompleteSession}, not --through ${through}`);

  // splits: a split-sized overnight move no recorded split explains (as `npm run market-events -- verify`)
  const ticks = await loadCsvMinuteBacktestData(symbol, file, { fromTime: Date.parse(`${histDates.at(-1)}T00:00:00Z`) / 1000 });
  const regular = groupMarketSessions(ticks);
  const gaps = unexplainedSplitGaps(regular, symbol, readSplits()).filter((g) => g.date > base.latestCompleteSession);

  if (gaps.length) errors.push(`split-sized overnight move(s) without a recorded split: ${gaps.map((g) => `${g.date} ×${g.ratio.toFixed(4)}`).join(', ')}`);

  // the largest minute-to-minute close move inside a new session's regular hours (reported)
  let maxMove = { pct: 0, at: null as string | null };

  for (const s of regular.filter((x) => x.date > base.latestCompleteSession))
    for (let i = 1; i < s.bars.length; i++) {
      const pct = Math.abs(s.bars[i]!.close / s.bars[i - 1]!.close - 1) * 100;

      if (pct > maxMove.pct) maxMove = { pct: Math.round(pct * 1000) / 1000, at: et(s.bars[i]!.time) };
    }
  if (maxMove.pct > 10) anomalies.push(`a ${maxMove.pct}% minute-to-minute move at ${maxMove.at}`);

  return {
    symbol,
    basePrefix: { bytes: base.bytes, sha256: base.sha256, isBytePrefix },
    appended: {
      rows: appendedRows.length,
      bytes: text.length - base.bytes,
      firstUtc: appendedRows[0] ? new Date(appendedRows[0].t * 1000).toISOString() : null,
      lastUtc: appendedRows.at(-1) ? new Date(appendedRows.at(-1)!.t * 1000).toISOString() : null,
      rowProblems: problems,
      ascending
    },
    overlap: {
      window: {
        fromUtc: Number.isFinite(firstDl) ? new Date(firstDl * 1000).toISOString() : null,
        toUtc: Number.isFinite(baseLastT) ? new Date(baseLastT * 1000).toISOString() : null
      },
      downloadRowsInOverlap: dlInOverlap.length,
      canonicalRowsInOverlap: canonicalInOverlap.length,
      downloadRowsDifferent: different,
      canonicalRowsMissingInDownload: missing
    },
    sessions,
    history,
    anomalies,
    errors,
    latestCompleteSession: tail.latestCompleteSession,
    incomplete: tail.incomplete,
    unexplainedSplitGaps: gaps,
    maxIntradayMinuteMove: maxMove,
    outsideStoredHours: { appended: overnightAppended, byDate: overnightByDate, inEarlierFile: overnightInBase, nonSessionDates: nonSessionRows }
  };
};

// ----- finalize: trim → append (the repository's tool) → verify → validate → manifest -----

const gitHead = () => {
  try {
    return execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};

export const finalize = async (staging: string, through: string, log: (s: string) => void = console.info) => {
  const dataDir = path.join(staging, 'data');
  const sourceDir = path.join(staging, 'source');
  const baseInfo = JSON.parse(fs.readFileSync(path.join(staging, 'BASE.json'), 'utf8')) as {
    kind: string;
    id?: string;
    manifestSha256?: string;
    symbols: Record<string, { vintage: { bytes: number; rows: number; sha256: string; lastRowUtc: string; latestCompleteSession: string } }>;
  };
  const downloads: Record<string, { file: string; rows: number; trimmedAfterThrough: number; sha256: string; firstUtc: string | null; lastUtc: string | null }> = {};

  fs.mkdirSync(sourceDir, { recursive: true });
  // 1. keep each download (evidence) and give the append only its rows through --through
  for (const s of SYMBOLS) {
    const raw = path.join(dataDir, `${s}.csv`);

    if (!fs.existsSync(raw)) throw new DatasetError(`${raw} (the download) is missing`);
    const kept = path.join(sourceDir, `${s}.download.csv`);

    fs.renameSync(raw, kept);

    const rows = rowsOf(kept);
    const inRange = rows.filter((r) => newYorkDateMinute(r.t).date <= through);

    if (rows.length === 0) throw new DatasetError(`${s}: the download holds no rows`);
    fs.writeFileSync(raw, inRange.map((r) => r.line).join(''));
    downloads[s] = {
      file: path.relative(staging, kept),
      rows: rows.length,
      trimmedAfterThrough: rows.length - inRange.length,
      sha256: sha256File(kept),
      firstUtc: new Date(rows[0]!.t * 1000).toISOString(),
      lastUtc: new Date(rows.at(-1)!.t * 1000).toISOString()
    };
  }

  // 2. the repository's append (overlap equality, byte-prefix growth, partition checks, the vintage record); its
  //    printed report goes to stderr (stdout carries only this command's result)
  const info = console.info;

  console.info = (...a: unknown[]) => log(a.map(String).join(' '));
  try {
    log(`append ${SYMBOLS.join(' ')} → ${dataDir}`);
    if (!(await runDatasetsCli(['append', ...SYMBOLS], dataDir))) throw new DatasetError('datasets append failed');
    for (const s of SYMBOLS) if (fs.existsSync(path.join(dataDir, `${s}.csv`))) fs.rmSync(path.join(dataDir, `${s}.csv`));
    log('verify');
    if (!(await runDatasetsCli(['verify', ...SYMBOLS], dataDir))) throw new DatasetError('datasets verify failed');
    log('vintages');
    if (!(await runDatasetsCli(['vintages', ...SYMBOLS], dataDir))) throw new DatasetError('datasets vintages failed');
  } finally {
    console.info = info;
  }

  // 3. this tool's validation
  const validations: SymbolValidation[] = [];

  for (const s of SYMBOLS)
    validations.push(
      await validateSymbol(dataDir, s, baseInfo.symbols[s]!.vintage, path.join(sourceDir, `${s}.download.csv`), through)
    );

  const cc = commonCompleteEndpoint(SYMBOLS, dataDir);
  const commonErrors = cc.endpoint === through ? [] : [`the common complete session is ${cc.endpoint}, not ${through}`];
  const errors = [...validations.flatMap((v) => v.errors.map((e) => `${v.symbol}: ${e}`)), ...commonErrors];
  const validation = {
    kind: 'margin-replay dataset validation',
    through,
    commonCompleteSession: cc.endpoint,
    ok: errors.length === 0,
    errors,
    symbols: validations
  };

  fs.writeFileSync(path.join(staging, 'VALIDATION.json'), `${JSON.stringify(validation, null, 1)}\n`);
  if (!validation.ok) throw new DatasetError(`validation failed:\n  ${errors.join('\n  ')}`);

  // 4. the manifest
  const facts = Object.fromEntries(
    SYMBOLS.map((s) => {
      const file = path.join(dataDir, s, 'data.csv');
      const f = fileFacts(file);
      const v = validations.find((x) => x.symbol === s)!;

      return [
        s,
        {
          file: `data/${s}/data.csv`,
          bytes: f.bytes,
          rows: f.rows,
          sha256: f.sha256,
          firstRowUtc: f.firstRowUtc,
          lastRowUtc: f.lastRowUtc,
          latestCompleteSession: v.latestCompleteSession,
          base: baseInfo.symbols[s]!.vintage,
          appendedRows: v.appended.rows,
          appendedBytes: v.appended.bytes,
          newSessions: v.sessions.slice(1).map((c) => c.date),
          download: downloads[s]
        }
      ];
    })
  ) as Record<(typeof SYMBOLS)[number], ManifestSymbol>;
  const id = `vggdx-${through}-${sha256(SYMBOLS.map((s) => facts[s].sha256).join('\n')).slice(0, 10)}`;
  const manifest: Manifest = {
    kind: MANIFEST_KIND,
    schema: 1,
    id,
    created: new Date().toISOString(),
    through,
    commonCompleteSession: cc.endpoint,
    firstCommonSession: '2016-01-04',
    base: baseInfo.kind === 'seed' ? { kind: 'canonical vintage (seed)' } : { kind: 'replay dataset', id: baseInfo.id!, manifestSha256: baseInfo.manifestSha256! },
    source: SOURCE,
    symbols: facts,
    files: Object.fromEntries(
      listFiles(staging)
        .filter((f) => f !== 'MANIFEST.json')
        .map((f) => [f, sha256File(path.join(staging, f))])
    ),
    tool: { commit: gitHead(), file: 'tools/margin-replay/dataset.ts' }
  };

  fs.writeFileSync(path.join(staging, 'MANIFEST.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  return manifest;
};

interface ManifestSymbol {
  file: string;
  bytes: number;
  rows: number;
  sha256: string;
  firstRowUtc: string | null;
  lastRowUtc: string | null;
  latestCompleteSession: string | null;
  base: { bytes: number; rows: number; sha256: string; lastRowUtc: string; latestCompleteSession: string };
  appendedRows: number;
  appendedBytes: number;
  newSessions: string[];
  download: { file: string; rows: number; trimmedAfterThrough: number; sha256: string; firstUtc: string | null; lastUtc: string | null };
}

export interface Manifest {
  kind: typeof MANIFEST_KIND;
  schema: 1;
  id: string;
  created: string;
  through: string;
  commonCompleteSession: string;
  firstCommonSession: string;
  base: { kind: string; id?: string; manifestSha256?: string };
  source: typeof SOURCE;
  symbols: Record<(typeof SYMBOLS)[number], ManifestSymbol>;
  files: Record<string, string>;
  tool: { commit: string | null; file: string };
}

const listFiles = (dir: string, prefix = ''): string[] =>
  fs
    .readdirSync(path.join(dir, prefix), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? listFiles(dir, path.join(prefix, e.name)) : [path.join(prefix, e.name)]))
    .sort();

// Every file of a dataset against its manifest (no extra, none missing, every sha256 equal).
export const check = (dir: string): Manifest => {
  const file = path.join(dir, 'MANIFEST.json');

  if (!fs.existsSync(file)) throw new DatasetError(`${file} is missing: not a published replay dataset`);
  const m = JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest;

  if (m.kind !== MANIFEST_KIND || m.schema !== 1) throw new DatasetError(`${file} is not a ${MANIFEST_KIND} manifest`);
  const present = listFiles(dir).filter((f) => f !== 'MANIFEST.json');
  const listed = Object.keys(m.files).sort();

  if (JSON.stringify(present) !== JSON.stringify(listed))
    throw new DatasetError(`${dir}: files differ from the manifest (present ${present.join(', ')}; listed ${listed.join(', ')})`);
  for (const f of listed)
    if (sha256File(path.join(dir, f)) !== m.files[f]) throw new DatasetError(`${dir}/${f} does not match its manifest sha256`);
  for (const s of SYMBOLS) if (m.files[m.symbols[s].file] !== m.symbols[s].sha256) throw new DatasetError(`${s}: manifest inconsistent`);
  return m;
};

export const list = (home: string) => {
  const root = path.join(home, 'datasets');
  const current = fs.existsSync(path.join(home, 'CURRENT')) ? path.basename(fs.readlinkSync(path.join(home, 'CURRENT'))) : null;
  const out = fs.existsSync(root)
    ? fs
        .readdirSync(root)
        .filter((d) => fs.existsSync(path.join(root, d, 'MANIFEST.json')))
        .sort()
        .map((d) => {
          const m = JSON.parse(fs.readFileSync(path.join(root, d, 'MANIFEST.json'), 'utf8')) as Manifest;

          return { id: m.id, current: d === current, through: m.through, created: m.created, VGT: m.symbols.VGT.sha256, GDX: m.symbols.GDX.sha256 };
        })
    : [];

  return { home, current, datasets: out };
};

// ----- command line -----

const main = async (argv: string[]) => {
  const [command, ...rest] = argv;
  const opt = (name: string) => {
    const i = rest.indexOf(name);

    return i >= 0 ? rest[i + 1] : undefined;
  };
  const need = (name: string) => {
    const v = opt(name);

    if (!v) throw new DatasetError(`${command} needs ${name}`);
    return v;
  };

  switch (command) {
    case 'plan': {
      const base = check(need('--base'));
      const now = opt('--now') ? new Date(opt('--now')!) : new Date();

      console.info(JSON.stringify({ base: base.id, ...plan(base.commonCompleteSession, opt('--through'), now) }));
      return;
    }
    case 'plan-seed': {
      const source = need('--source');
      const now = opt('--now') ? new Date(opt('--now')!) : new Date();
      const cc = commonCompleteEndpoint(SYMBOLS, source);

      console.info(JSON.stringify({ base: 'seed', ...plan(cc.endpoint, opt('--through'), now) }));
      return;
    }
    case 'seed':
      console.info(JSON.stringify(seed(need('--source'), need('--staging'))));
      return;
    case 'copy-base':
      console.info(copyBase(need('--base'), need('--staging')).id);
      return;
    case 'finalize': {
      const m = await finalize(need('--staging'), need('--through'), (s) => console.error(s));

      console.info(m.id);
      return;
    }
    case 'check':
      console.info(`${check(need('--dir')).id}: every file matches MANIFEST.json`);
      return;
    case 'list':
      console.info(JSON.stringify(list(need('--home')), null, 1));
      return;
    default:
      throw new DatasetError(`unknown command '${command ?? ''}' (plan, plan-seed, seed, copy-base, finalize, check, list)`);
  }
};

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (e) {
    console.error(`margin-replay dataset: ${(e as Error).message}`);
    process.exit(e instanceof DatasetError ? 4 : 1);
  }
}
