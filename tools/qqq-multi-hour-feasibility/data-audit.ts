// Priority 1A data audit (DATA_AUDIT.md). Two parts with different access:
//  1. DEVELOPMENT (door D24, 2016-01-04 → 2024-12-31): full integrity and quality detail, including price-based checks
//     (OHLC consistency, minute outliers, overnight gaps, split-sized moves, closing-print convention).
//  2. VALIDATION-PERIOD METADATA (canonical rows after the D24 byte prefix, 2025-01-02 → 2026-10-30): TIMESTAMPS ONLY — row,
//     session and minute counts against the NYSE calendar. No price, volume or return field of these rows is parsed.
// Also a cross-check of every development intra-session gap ≥ 5 minutes against IWM's canonical minute TIMESTAMPS (is the
// gap market-wide / feed-wide?). Writes results/data/data-audit.json.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/data-audit.ts
import fs from 'node:fs';
import path from 'node:path';
import { nyseEarlyCloses, nyseHolidays } from '../../src/lib/calendar.ts';
import { newYorkDateMinute } from '../../src/lib/canonicalPrefix.ts';
import { canonicalFile, chronology, rel, repoRoot, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions, readPins, sha256File } from '../../src/qqq-multi-hour-feasibility/doors.ts';

const out = path.join(resultsDir, 'data', 'data-audit.json');
const pins = readPins();

const calendarSessions = (from: string, to: string) => {
  const days: string[] = [];

  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    const d = new Date(t);
    const date = d.toISOString().slice(0, 10);
    const wd = d.getUTCDay();

    if (wd !== 0 && wd !== 6 && !nyseHolidays.has(date)) days.push(date);
  }
  return days;
};
const fmtMin = (k: number) => {
  const m = 570 + k;

  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

// ---------- 1. development ----------
const sessions = await openDoorSessions('D24', 'data audit (development integrity and quality)');
const p = buildPanel(sessions);
const expected = calendarSessions(chronology.developmentFirst, chronology.developmentLast);
const have = new Set(p.date);
const missingSessions = expected.filter((d) => !have.has(d));
const extraSessions = p.date.filter((d) => !expected.includes(d));
const earlyData = p.date.filter((_, s) => p.early[s]);
const earlyCal = [...nyseEarlyCloses].filter((d) => d >= chronology.developmentFirst && d <= chronology.developmentLast);
const byYear: Record<string, { sessions: number; scheduled: number; present: number; missing: number; sessionsMissingOver5: number; cpMissing: number; firstMinuteMissing: number; lastMinuteMissing: number; zeroVolumeBars: number }> = {};
const gaps: { date: string; from: string; to: string; minutes: number }[] = [];
const suspect: { date: string; missing: number; reason: string }[] = [];
let inconsistent = 0;
let nonPositive = 0;
const minuteMoves: { date: string; at: string; move: number }[] = [];
const overnight: { date: string; gap: number }[] = [];
const cpVsLast: number[] = [];

for (let s = 0; s < p.nSess; s++) {
  const y = String(p.year[s]);
  const Y = (byYear[y] ??= { sessions: 0, scheduled: 0, present: 0, missing: 0, sessionsMissingOver5: 0, cpMissing: 0, firstMinuteMissing: 0, lastMinuteMissing: 0, zeroVolumeBars: 0 });
  const N = p.N[s]!;
  const g0 = p.start[s]!;
  let present = 0;
  let run = 0;
  let prevC = Number.NaN;

  Y.sessions++;
  Y.scheduled += N;
  Y.cpMissing += p.cpMissing[s]!;
  if (!p.present[g0]) Y.firstMinuteMissing++;
  if (!p.present[g0 + N - 1]) Y.lastMinuteMissing++;
  for (let k = 0; k <= N; k++) {
    const g = g0 + k;

    if (k < N && p.present[g]) {
      present++;
      if (run >= 5) gaps.push({ date: p.date[s]!, from: fmtMin(k - run), to: fmtMin(k - 1), minutes: run });
      run = 0;

      const o = p.o[g]!, h = p.h[g]!, l = p.l[g]!, c = p.c[g]!;

      if (!(h >= Math.max(o, c) && l <= Math.min(o, c) && l <= h)) inconsistent++;
      if (!(o > 0 && h > 0 && l > 0 && c > 0)) nonPositive++;
      if (p.v[g]! <= 0) Y.zeroVolumeBars++;
      if (Number.isFinite(prevC)) {
        const mv = c / prevC - 1;

        if (Math.abs(mv) >= 0.01) minuteMoves.push({ date: p.date[s]!, at: fmtMin(k), move: mv });
      }
      prevC = c;
    } else if (k < N) run++;
    else if (run >= 5) gaps.push({ date: p.date[s]!, from: fmtMin(N - run), to: fmtMin(N - 1), minutes: run });
  }
  Y.present += present;
  Y.missing += N - present;
  if (N - present > 5) {
    Y.sessionsMissingOver5++;
    suspect.push({ date: p.date[s]!, missing: N - present, reason: 'more than 5 scheduled regular minutes without a bar' });
  }
  if (s > 0) overnight.push({ date: p.date[s]!, gap: p.sessOpen[s]! / p.sessClose[s - 1]! - 1 });
  if (!p.cpMissing[s]) {
    let last = Number.NaN;

    for (let k = N - 1; k >= 0; k--)
      if (p.present[g0 + k]) {
        last = p.c[g0 + k]!;
        break;
      }
    cpVsLast.push(p.cp[s]! / last - 1);
  }
}

// IWM timestamp cross-check of the ≥ 5-minute gaps (is a same-minute gap present in another very liquid ETF's feed?)
const iwmFile = path.join(repoRoot, 'data', 'IWM', 'data.csv');
const gapMinutes = new Map<string, number>(); // `${date} ${HH:MM}` → gap index

gaps.forEach((gp, i) => {
  const [fh, fm] = gp.from.split(':').map(Number);

  for (let j = 0; j < gp.minutes; j++) {
    const m = fh! * 60 + fm! + j;

    gapMinutes.set(`${gp.date} ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, i);
  }
});

const iwmPresent = new Array<number>(gaps.length).fill(0);
let iwmChecked = false;

if (fs.existsSync(iwmFile) && gaps.length) {
  const dates = new Set(gaps.map((g) => g.date));
  const text = fs.readFileSync(iwmFile, 'utf8');
  let i = 0;

  iwmChecked = true;
  while (i < text.length) {
    const e = text.indexOf('\n', i);
    const line = text.slice(i, e < 0 ? text.length : e);

    i = e < 0 ? text.length : e + 1;

    const t = line.slice(0, line.indexOf(',')).replaceAll('"', '');

    if (t.slice(0, 4) > chronology.developmentLast.slice(0, 4)) break; // timestamps only, development years only
    if (!dates.has(t.slice(0, 10)) && !dates.has(newYorkDateMinute(Date.parse(t) / 1000).date)) continue;

    const { date, minute } = newYorkDateMinute(Date.parse(t) / 1000);
    const key = `${date} ${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    const gi = gapMinutes.get(key);

    if (gi !== undefined) iwmPresent[gi]!++;
  }
}

const splitSized = overnight.filter((x) => x.gap + 1 < 0.6 || x.gap + 1 > 1.6);
const q = (xs: number[], f: number) => {
  const a = [...xs].sort((x, y) => x - y);
  const pos = (a.length - 1) * f;
  const lo = Math.floor(pos);

  return a[lo]! + (a[Math.min(lo + 1, a.length - 1)]! - a[lo]!) * (pos - lo);
};

// ---------- 2. validation-period metadata (timestamps only) ----------
const d24 = pins.doors.D24;
const fd = fs.openSync(canonicalFile, 'r');
const size = fs.statSync(canonicalFile).size;
const tail = Buffer.alloc(size - d24.bytes);

fs.readSync(fd, tail, 0, tail.length, d24.bytes);
fs.closeSync(fd);

const vMinutes = new Map<string, Set<number>>();
const vCloseBar = new Set<string>();
let vRows = 0;
let vExtended = 0;

for (const line of tail.toString('utf8').split('\n')) {
  if (!line) continue;
  vRows++;

  const t = line.slice(0, line.indexOf(',')).replaceAll('"', ''); // the timestamp field ONLY
  const { date, minute } = newYorkDateMinute(Date.parse(t) / 1000);
  const close = nyseEarlyCloses.has(date) ? 780 : 960;

  if (minute >= 570 && minute < close) (vMinutes.get(date) ?? vMinutes.set(date, new Set()).get(date)!).add(minute);
  else if (minute === close) vCloseBar.add(date);
  else vExtended++;
}

const vExpected = calendarSessions(chronology.validationFirst, chronology.validationEnd);
const vSessions = [...vMinutes.keys()].filter((d) => d <= chronology.validationEnd).sort();
const vMissingSessions = vExpected.filter((d) => !vMinutes.has(d));
const vByYear: Record<string, { sessions: number; scheduled: number; present: number; missing: number; sessionsMissingOver5: number; closeBarMissing: number }> = {};

for (const d of vSessions) {
  const Y = (vByYear[d.slice(0, 4)] ??= { sessions: 0, scheduled: 0, present: 0, missing: 0, sessionsMissingOver5: 0, closeBarMissing: 0 });
  const n = nyseEarlyCloses.has(d) ? 210 : 390;
  const have = vMinutes.get(d)!.size;

  Y.sessions++;
  Y.scheduled += n;
  Y.present += have;
  Y.missing += n - have;
  if (n - have > 5) Y.sessionsMissingOver5++;
  if (!vCloseBar.has(d)) Y.closeBarMissing++;
}

const latestComplete = [...vSessions].reverse().find((d) => vCloseBar.has(d) || vSessions.some((x) => x > d)) ?? null;

const audit = {
  kind: 'qqq-multi-hour-feasibility data audit',
  writtenAt: new Date().toISOString(),
  canonical: { file: rel(canonicalFile), bytes: size, sha256: sha256File(canonicalFile) },
  importReport: { file: 'data/QQQ/dataset-report.json', sha256: sha256File(path.join(repoRoot, 'data', 'QQQ', 'dataset-report.json')) },
  doorPins: { file: 'research/qqq-multi-hour-feasibility/data/DOOR_PINS.json', sha256: sha256File(path.join(repoRoot, 'research/qqq-multi-hour-feasibility/data/DOOR_PINS.json')) },
  development: {
    door: 'D24',
    window: `${chronology.developmentFirst} → ${chronology.developmentLast}`,
    sessions: p.nSess,
    calendarSessions: expected.length,
    missingSessions,
    extraSessions,
    earlyCloses: { data: earlyData.length, calendar: earlyCal.length, equal: JSON.stringify(earlyData) === JSON.stringify(earlyCal) },
    scheduledMinutes: p.start[p.nSess],
    presentMinutes: Object.values(byYear).reduce((a, b) => a + b.present, 0),
    byYear,
    gapsOf5OrMoreMinutes: gaps.map((g, i) => ({ ...g, iwmBarsInTheseMinutes: iwmChecked ? iwmPresent[i] : null })),
    suspectSessions: suspect,
    ohlcInconsistentBars: inconsistent,
    nonPositivePriceBars: nonPositive,
    minuteCloseMovesAtLeast1pct: { count: minuteMoves.length, largest: [...minuteMoves].sort((a, b) => Math.abs(b.move) - Math.abs(a.move)).slice(0, 15) },
    overnightGaps: {
      count: overnight.length,
      p01: q(overnight.map((x) => x.gap), 0.01),
      p99: q(overnight.map((x) => x.gap), 0.99),
      beyond3pct: overnight.filter((x) => Math.abs(x.gap) >= 0.03).length,
      largest: [...overnight].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).slice(0, 12)
    },
    splitSizedOvernightMoves: splitSized,
    closingPrint: {
      sessionsWithPrint: p.nSess - p.cpMissing.reduce((a, b) => a + b, 0),
      sessionsWithoutPrint: p.date.filter((_, s) => p.cpMissing[s]),
      printVsLastBarClose: { p01: q(cpVsLast, 0.01), p50: q(cpVsLast, 0.5), p99: q(cpVsLast, 0.99), maxAbs: Math.max(...cpVsLast.map(Math.abs)) }
    }
  },
  validationMetadata: {
    access: 'timestamps only of the canonical rows after the D24 byte prefix; no price, volume or return field parsed',
    window: `${chronology.validationFirst} → ${chronology.validationEnd}`,
    rows: vRows,
    calendarSessions: vExpected.length,
    sessionsWithRegularBars: vSessions.length,
    missingSessions: vMissingSessions,
    sessionsAfterValidationEnd: [...vMinutes.keys()].filter((d) => d > chronology.validationEnd).length,
    byYear: vByYear,
    extendedHoursOrOtherRows: vExtended,
    latestCompleteSession: latestComplete
  }
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(audit, null, 1)}\n`);
console.log(JSON.stringify({ ...audit, development: { ...audit.development, byYear: undefined }, validationMetadata: { ...audit.validationMetadata } }, null, 1).slice(0, 6000));
