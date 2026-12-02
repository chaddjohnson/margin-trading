// MSD1-A01 data tool (PROTOCOL.md §3; brief §4) — NON-OFFICIAL (GPU_POLICY_PURPOSE=diagnostic), no strategy evaluation.
//   pins    cut the byte-prefix doors D19–D24 of every symbol from its canonical file and write data/DOOR_PINS.json
//   audit   the per-symbol data audit → DATA_AUDIT.json and DATA_AUDIT.csv
// What is read (leakage discipline, brief §4.1): every PRICE the audit reads lies inside the development window (the D24
// door bytes, 2016-01-04 → 2024-12-31, and the independent Yahoo daily series requested for 2015-12-01 → 2024-12-31). The
// validation window (2025-01-02 → 2026-10-23) is audited from TIMESTAMPS only (session coverage, last row) and from the
// whole-file integrity counts `npm run datasets -- verify` wrote (data/<SYM>/dataset-report.json: duplicates,
// out-of-order, malformed, missing sessions — counts, never returns).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     --max-old-space-size=12288 tools/multi-security-d1-pool/data.ts pins|audit
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { scanMinuteFile } from '../../src/data-partition/scan.ts';
import { readPartitionConfig } from '../../src/lib/partitions.ts';
import { nyseEarlyCloses, nyseHolidays } from '../../src/lib/calendar.ts';
import { readSplits, splitsFile } from '../../src/lib/corporateActions.ts';
import { resolveDataset } from '../../src/lib/dataset.ts';
import { loadDatasetSessions } from '../../src/lib/evaluation.ts';
import { type DoorName, type Sym, SYMBOLS, cacheDir, chronology, researchDir, symExposure } from '../../src/multi-security-d1-pool/context.ts';
import { type DoorPins, canonicalFile, cutDoors, doorFile, doorNames, doorPinsFile, doorSessions, expectedSplits, sha256File } from '../../src/multi-security-d1-pool/doors.ts';
import { purposeOf, writeJson } from './common.ts';

purposeOf(['diagnostic']);

const cmd = process.argv[2];
const rel = (f: string) => path.relative(path.resolve(researchDir, '../..'), f);
const r4 = (x: number) => Math.round(x * 10000) / 10000;

// ----- pins -----

const pins = async () => {
  const out = { kind: 'MSD1-A01 door pins', splitsLedger: { file: rel(splitsFile), sha256: sha256File(splitsFile) }, symbols: {} } as DoorPins;

  for (const sym of SYMBOLS) {
    const c = cutDoors(sym);
    const doors = {} as DoorPins['symbols'][Sym]['doors'];

    for (const d of doorNames) {
      const { history } = await doorSessions(sym, d, null);

      doors[d] = { ...c.doors[d], sessions: history.length };
    }
    out.symbols[sym] = { canonical: c.canonical, splits: expectedSplits[sym], doors };
    console.log(`${sym}: ${c.canonical.rows} rows; D24 ${doors.D24.rows} rows, ${doors.D24.sessions} sessions`);
  }
  writeJson(doorPinsFile, out);
  console.log(`wrote ${rel(doorPinsFile)} (sha256 ${sha256File(doorPinsFile)})`);
};

// ----- audit -----

const nyseSessions = (from: string, to: string) => {
  const out: string[] = [];

  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) {
    const d = new Date(t);
    const iso = d.toISOString().slice(0, 10);
    const wd = d.getUTCDay();

    if (wd !== 0 && wd !== 6 && !nyseHolidays.has(iso)) out.push(iso);
  }
  return out;
};

// New York date and minute of a row's UTC time (the canonical session rule: 09:30–15:59 regular minutes)
const nyParts = (utc: string) => {
  const d = new Date(utc);
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));

  return { date: `${p.year}-${p.month}-${p.day}`, minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
};

// the validation window from TIMESTAMPS only: the first field of every row (prices are never parsed)
const validationCoverage = (sym: Sym) => {
  const text = fs.readFileSync(canonicalFile(sym), 'utf8');
  const regular = new Map<string, { bars: number; last: number }>();
  let lastRow = '';
  let start = 0;

  while (start < text.length) {
    let end = text.indexOf('\n', start);

    if (end < 0) end = text.length;

    const comma = text.indexOf(',', start);
    const utc = text.slice(start, comma).replaceAll('"', '');

    start = end + 1;
    if (utc < '2025-01-02T00:00:00Z') continue;
    lastRow = utc;

    const { date, minute } = nyParts(utc);

    if (date < chronology.validationStart || date > chronology.validationEnd) continue;
    if (minute < 570 || minute > 959) continue;

    const s = regular.get(date) ?? { bars: 0, last: 0 };

    s.bars++;
    s.last = Math.max(s.last, minute);
    regular.set(date, s);
  }

  const expected = nyseSessions(chronology.validationStart, chronology.validationEnd);
  const missing = expected.filter((d) => !regular.has(d));
  const endSession = regular.get(chronology.validationEnd);

  return {
    window: `${chronology.validationStart} → ${chronology.validationEnd}`,
    basis: 'row timestamps only (no price parsed)',
    expectedSessions: expected.length,
    sessionsWithRegularBars: regular.size,
    missingSessions: missing,
    endpointSession: chronology.validationEnd,
    endpointComplete: Boolean(endSession && endSession.last >= 959),
    endpointLastRegularMinute: endSession ? `${String(Math.floor(endSession.last / 60)).padStart(2, '0')}:${String(endSession.last % 60).padStart(2, '0')}` : null,
    fileLastRowUtc: lastRow
  };
};

interface Yahoo {
  dates: string[];
  close: (number | null)[];
  splits: { date: string; ratio: number }[];
  dividends: { date: string; amount: number }[];
}
const readYahoo = (sym: Sym): Yahoo | null => {
  const f = path.join(cacheDir, 'independent', `yahoo-${sym}-daily-2015-12-2024.json`);

  if (!fs.existsSync(f)) return null;

  const r = JSON.parse(fs.readFileSync(f, 'utf8')).chart.result[0];
  const nyDate = (t: number) => nyParts(new Date(t * 1000).toISOString()).date;
  const ev = r.events ?? {};

  return {
    dates: (r.timestamp as number[]).map(nyDate),
    close: r.indicators.quote[0].close,
    splits: Object.values(ev.splits ?? {}).map((s) => ({ date: nyDate((s as { date: number }).date), ratio: (s as { numerator: number }).numerator / (s as { denominator: number }).denominator })),
    dividends: Object.values(ev.dividends ?? {}).map((d) => ({ date: nyDate((d as { date: number }).date), amount: (d as { amount: number }).amount }))
  };
};

const audit = async () => {
  const pinsJson = JSON.parse(fs.readFileSync(doorPinsFile, 'utf8')) as DoorPins;
  const partitions = await readPartitionConfig();
  const ledger = readSplits(splitsFile);
  const devSessions = nyseSessions(chronology.firstSession, chronology.developmentEnd);
  const rows: Record<string, unknown>[] = [];

  for (const sym of SYMBOLS) {
    const p = pinsJson.symbols[sym];
    const report = JSON.parse(fs.readFileSync(path.join(path.dirname(canonicalFile(sym)), 'dataset-report.json'), 'utf8'));
    const whole = report.scan ?? report.after ?? {};
    // development scan of the D24 door bytes (2016-01-04 → 2024-12-31 only)
    const scan = await scanMinuteFile(doorFile(sym, 'D24'), partitions);
    // raw development sessions (canonical grouping, NO split adjustment) and the adjusted ones the doors use
    const raw = (await loadDatasetSessions({ dataset: resolveDataset(sym, doorFile(sym, 'D24')), startDate: chronology.firstSession, endDate: chronology.developmentEnd, warmupSessions: 0 })).history;
    const adj = (await doorSessions(sym, 'D24' as DoorName, pinsJson)).history;
    const gaps = (h: typeof raw) =>
      h.slice(1).map((s, i) => {
        const prev = h[i]!;
        const prevClose = prev.closingPrint ?? prev.close;

        return { date: s.date, from: prev.date, move: s.open / prevClose - 1 };
      });
    const rawGaps = gaps(raw);
    const adjGaps = gaps(adj);
    const big = (g: ReturnType<typeof gaps>) => g.filter((x) => Math.abs(x.move) >= 0.15).map((x) => ({ date: x.date, from: x.from, move: r4(x.move) }));
    let minuteMoves = 0;
    const vols: number[] = [];
    const dollars: number[] = [];
    const barsPer: number[] = [];

    for (const s of adj) {
      let prev: number | null = null;

      for (const b of s.bars) {
        if (prev !== null && Math.abs(b.close / prev - 1) > 0.05) minuteMoves++;
        prev = b.close;
      }
      vols.push(s.volume);
      dollars.push(s.volume * (s.closingPrint ?? s.close));
      barsPer.push(s.bars.length);
    }

    const median = (xs: number[]) => {
      const t = [...xs].sort((a, b) => a - b);

      return t.length ? (t.length % 2 ? t[(t.length - 1) / 2]! : (t[t.length / 2 - 1]! + t[t.length / 2]!) / 2) : NaN;
    };
    const presentDev = new Set(raw.map((s) => s.date));
    const earlyDev = [...nyseEarlyCloses].filter((d) => d >= chronology.firstSession && d <= chronology.developmentEnd);
    // independent close check (development): ratio of the canonical closing print (raw) to Yahoo's split-adjusted close
    const y = readYahoo(sym);
    let independent: Record<string, unknown> = { available: false };

    if (y) {
      const yByDate = new Map(y.dates.map((d, i) => [d, y.close[i]]));
      const ratios = raw
        .map((s) => ({ date: s.date, r: (s.closingPrint ?? s.close) / (yByDate.get(s.date) ?? NaN) }))
        .filter((x) => Number.isFinite(x.r));
      // ratio levels (a split or a later split adjustment of the independent series shows as a level change)
      const levels: { from: string; to: string; level: number; n: number }[] = [];

      for (const x of ratios) {
        const lv = Math.round(x.r * 4) / 4;
        const last = levels.at(-1);

        if (last && Math.abs(last.level - lv) < 0.2) {
          last.to = x.date;
          last.n++;
        } else levels.push({ from: x.date, to: x.date, level: lv, n: 1 });
      }

      const major = levels.filter((l) => l.n >= 5);
      const dev = ratios.map((x) => {
        const lv = major.find((l) => x.date >= l.from && x.date <= l.to)?.level ?? NaN;

        return { date: x.date, dev: Math.abs(x.r / lv - 1) };
      });
      const devs = dev.map((d) => d.dev).filter(Number.isFinite).sort((a, b) => a - b);
      const worst = dev.filter((d) => Number.isFinite(d.dev)).sort((a, b) => b.dev - a.dev)[0];
      const devDivs = y.dividends.filter((d) => d.date >= chronology.firstSession && d.date <= chronology.developmentEnd);

      independent = {
        available: true,
        source: `Yahoo Finance chart API v8 daily (cache/independent/yahoo-${sym}-daily-2015-12-2024.json; requested 2015-12-01 → 2024-12-31; split-adjusted closes)`,
        sessionsCompared: ratios.length,
        ratioLevels: major.map((l) => ({ ...l, level: l.level })),
        levelChanges: major.slice(1).map((l, i) => ({ at: l.from, from: major[i]!.level, to: l.level })),
        closeDeviation: { median: r4(median(devs)), p99: r4(devs[Math.floor(0.99 * (devs.length - 1))] ?? NaN), max: r4(worst?.dev ?? NaN), maxAt: worst?.date ?? null },
        splits: y.splits,
        dividendsDevelopment: { count: devDivs.length, sumPerShareSplitAdjusted: r4(devDivs.reduce((a, d) => a + d.amount, 0)), first: devDivs[0]?.date ?? null, last: devDivs.at(-1)?.date ?? null }
      };
    }

    const ledgerEvents = ledger.filter((e) => e.symbol === sym).map((e) => ({ effectiveDate: e.effectiveDate, ratio: e.ratio, inDevelopment: e.effectiveDate >= chronology.firstSession && e.effectiveDate <= chronology.developmentEnd }));
    const vc = validationCoverage(sym);
    const blockers: string[] = [];

    if (presentDev.size !== devSessions.length) blockers.push(`development sessions ${presentDev.size} ≠ NYSE ${devSessions.length}`);
    if (raw[0]?.date !== chronology.firstSession) blockers.push(`first development session ${raw[0]?.date}`);
    if (big(adjGaps).some((g) => Math.abs(g.move) >= 0.4)) blockers.push('a split-sized overnight move remains after adjustment');
    if (vc.missingSessions.length) blockers.push(`validation window: ${vc.missingSessions.length} missing sessions (coverage only)`);

    rows.push({
      symbol: sym,
      exposure: symExposure[sym],
      source: 'Alpaca Markets Data API v2 /v2/stocks/<SYM>/bars, feed SIP, timeframe 1Min, adjustment raw (scripts/download.sh; the user’s existing entitlement)',
      granularity: '1-minute OHLCV bars (UTC bar-start times), extended hours included in the file; the engine keeps regular-session minutes 09:30–15:59 New York (to 12:59 on early-close days) and the closing-print proxy (src/lib/session.ts)',
      file: p.canonical.file,
      format: 'headerless CSV: "ISO-UTC",open,high,low,close,volume (src/lib/csv.ts)',
      canonical: p.canonical,
      firstTimestampUtc: p.canonical.firstRowUtc,
      lastTimestampUtc: p.canonical.lastRowUtc,
      timezone: 'UTC in the file; sessions are New York dates (America/New_York, daylight saving by the tz database)',
      datasetVerify: { status: report.status, duplicates: whole.duplicates?.count ?? null, outOfOrder: whole.outOfOrder?.count ?? null, malformed: whole.malformed?.count ?? null, outOfRange: whole.outOfRange?.count ?? null, inconsistentPrices: whole.inconsistentPrices?.count ?? null, partitionsRows: Object.fromEntries(Object.entries(whole.partitions ?? {}).map(([k, v]) => [k, (v as { rows: number }).rows])) },
      development: {
        window: `${chronology.firstSession} → ${chronology.developmentEnd}`,
        door: 'D24',
        doorPin: p.doors.D24,
        nyseSessions: devSessions.length,
        sessionsPresent: presentDev.size,
        missingSessions: devSessions.filter((d) => !presentDev.has(d)),
        firstSession: raw[0]?.date,
        lastSession: raw.at(-1)?.date,
        earlyClosesInCalendar: earlyDev.length,
        earlyCloseSessionsPresent: earlyDev.filter((d) => presentDev.has(d)).length,
        scan: { duplicates: scan.duplicates.count, outOfOrder: scan.outOfOrder.count, malformed: scan.malformed.count, inconsistentPrices: scan.inconsistentPrices.count, extendedHoursBars: scan.audit.extendedHoursBars, sessionsOnClosedDays: scan.audit.sessionsOnClosedDays.length, earlyCloseLateBars: scan.audit.earlyCloseLateBars, regularMinuteCoverage: { median: r4(scan.audit.coverage.median), sessionsBelow50pct: scan.audit.coverage.below50, sessionsBelow90pct: scan.audit.coverage.below90 }, largestGaps: scan.audit.largestGaps },
        regularBarsPerSessionMedian: median(barsPer),
        sessionsWithoutClosingPrintBar: { count: adj.filter((x) => x.closingPrint === undefined).length, note: 'no trade in the 16:00 minute: the session closes at its last regular trade (the canonical MarketSession rule, src/types/session.ts)' },
        minuteCloseMovesAbove5pct: minuteMoves,
        liquidity: { medianDailyRegularVolumeShares: Math.round(median(vols)), medianDailyDollarVolume: Math.round(median(dollars)), note: 'dollar volume = regular-session volume × closing print (split-adjusted units); report-only' }
      },
      corporateActions: {
        ledger: ledgerEvents,
        expectedInDevelopment: expectedSplits[sym],
        rawOvernightMovesAtLeast15pct: big(rawGaps),
        adjustedOvernightMovesAtLeast15pct: big(adjGaps),
        dividends: 'price-only convention of every strategy of the program: no dividend credited to a trading lot; the raw ex-date drop is part of the lot P&L (independent dividend counts below, report-only)',
        executionPrices: 'the engine executes on the RAW minute prices of the door, forward split-adjusted at a recorded split (prices from the effective date × ratio, volumes ÷ ratio, fractional shares): a split moves nothing and makes no signal; reported prices after a split are in first-session units'
      },
      independent,
      validationReadiness: vc,
      commonWindowEligible: blockers.filter((b) => !b.startsWith('validation window')).length === 0,
      blockers
    });
    console.log(`${sym}: dev sessions ${presentDev.size}/${devSessions.length}; coverage median ${r4(scan.audit.coverage.median)}; raw gaps ≥15% ${big(rawGaps).length}; adjusted ${big(adjGaps).length}; validation ${vc.sessionsWithRegularBars}/${vc.expectedSessions} endpoint ${vc.endpointComplete}; blockers ${blockers.length}`);
  }

  const out = {
    kind: 'MSD1-A01 data audit',
    generatedAt: new Date().toISOString(),
    developmentWindow: `${chronology.firstSession} → ${chronology.developmentEnd}`,
    validationWindow: `${chronology.validationStart} → ${chronology.validationEnd} (timestamps only; sealed)`,
    commonEffectiveInterval: { start: chronology.firstSession, end: chronology.developmentEnd, warmup: 'none before 2016-01-04 for any symbol (every canonical file starts on 2016-01-04): the same cold start for all seven (D1 arming harmonized from 2016-01-04; the L-session reference high fills from the first session); no symbol-specific extra history' },
    splitsLedger: pinsJson.splitsLedger,
    doorPins: { file: rel(doorPinsFile), sha256: sha256File(doorPinsFile) },
    symbols: rows
  };

  writeJson(path.join(researchDir, 'DATA_AUDIT.json'), out);

  const csvRows = rows.map((r) => {
    const x = r as {
      symbol: string;
      canonical: { sha256: string; rows: number; firstRowUtc: string; lastRowUtc: string };
      development: { sessionsPresent: number; nyseSessions: number; missingSessions: string[]; scan: { duplicates: number; outOfOrder: number; inconsistentPrices: number; extendedHoursBars: number; regularMinuteCoverage: { median: number; sessionsBelow50pct: number } }; earlyCloseSessionsPresent: number; earlyClosesInCalendar: number; minuteCloseMovesAbove5pct: number; liquidity: { medianDailyRegularVolumeShares: number; medianDailyDollarVolume: number } };
      corporateActions: { expectedInDevelopment: unknown[]; rawOvernightMovesAtLeast15pct: unknown[]; adjustedOvernightMovesAtLeast15pct: unknown[] };
      independent: { closeDeviation?: { median: number; p99: number; max: number; maxAt: string } };
      validationReadiness: { sessionsWithRegularBars: number; expectedSessions: number; endpointComplete: boolean };
      commonWindowEligible: boolean;
      blockers: string[];
    };

    return [
      x.symbol,
      x.canonical.sha256,
      x.canonical.rows,
      x.canonical.firstRowUtc,
      x.canonical.lastRowUtc,
      x.development.sessionsPresent,
      x.development.nyseSessions,
      x.development.missingSessions.length,
      x.development.scan.duplicates,
      x.development.scan.outOfOrder,
      x.development.scan.inconsistentPrices,
      x.development.scan.extendedHoursBars,
      `${x.development.earlyCloseSessionsPresent}/${x.development.earlyClosesInCalendar}`,
      x.development.scan.regularMinuteCoverage.median,
      x.development.scan.regularMinuteCoverage.sessionsBelow50pct,
      x.development.minuteCloseMovesAbove5pct,
      x.development.liquidity.medianDailyRegularVolumeShares,
      x.development.liquidity.medianDailyDollarVolume,
      x.corporateActions.expectedInDevelopment.length,
      x.corporateActions.rawOvernightMovesAtLeast15pct.length,
      x.corporateActions.adjustedOvernightMovesAtLeast15pct.length,
      x.independent.closeDeviation?.median ?? '',
      x.independent.closeDeviation?.max ?? '',
      x.independent.closeDeviation?.maxAt ?? '',
      `${x.validationReadiness.sessionsWithRegularBars}/${x.validationReadiness.expectedSessions}`,
      x.validationReadiness.endpointComplete,
      x.commonWindowEligible,
      x.blockers.join(' | ')
    ].join(',');
  });
  const header =
    'symbol,canonical_sha256,rows,first_row_utc,last_row_utc,dev_sessions_present,dev_nyse_sessions,dev_missing_sessions,dev_duplicates,dev_out_of_order,dev_inconsistent_ohlc,dev_extended_hours_bars,dev_early_closes_present,dev_regular_minute_coverage_median,dev_sessions_below_50pct_minutes,dev_minute_moves_gt5pct,dev_median_daily_volume_shares,dev_median_daily_dollar_volume_usd,dev_splits_expected,dev_raw_overnight_moves_ge15pct,dev_adjusted_overnight_moves_ge15pct,indep_close_dev_median,indep_close_dev_max,indep_close_dev_max_at,validation_sessions_present_of_expected,validation_endpoint_2026_10_23_complete,common_window_eligible,blockers';

  fs.writeFileSync(path.join(researchDir, 'DATA_AUDIT.csv'), `${header}\n${csvRows.join('\n')}\n`);
  console.log(`wrote DATA_AUDIT.json (${createHash('sha256').update(fs.readFileSync(path.join(researchDir, 'DATA_AUDIT.json'))).digest('hex').slice(0, 16)}) and DATA_AUDIT.csv`);
};

if (cmd === 'pins') await pins();
else if (cmd === 'audit') await audit();
else throw new Error('data.ts pins|audit');
