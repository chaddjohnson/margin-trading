// MSD1-SD03 data (PROTOCOL.md §3–§4; NOT an evaluation: no strategy, lot or P&L). Reads the canonical minute files
// data/<SYM>/data.csv READ-ONLY and never past the first row at or after 2025-01-01T05:00Z (the New York midnight after
// 2024-12-31): rows are scanned in order and the scan stops at the first row ≥ the D24 cap.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd03/data.ts pins
//     → security-discovery03/data/DOOR_PINS.json: per symbol the byte prefixes of the D19/D21/D23/D24 development doors
//       (every row before the New York midnight after the door's last session), sha256, rows, last row, sessions (the
//       pool door's own loader, split-adjusted by the pinned ledger), coverage against the NYSE calendar; each door then
//       opened through src/d1-pools/door.ts openPinnedPoolDoor (the official jobs' path) as a check.
//   … data.ts audit
//     → security-discovery03/results/data/{extract/<SYM>.json, liquidity.json} and cache/daily/<SYM>.csv: SD02's frozen
//       daily summary (tools/multi-security-d1-pool/sd02/extract.ts summarize, imported unchanged) of the D24 prefix, and
//       the PRIOR-ONLY liquidity eligibility of each cutoff (SD02 §8.1–§8.3 on the cohorts that end on or before it;
//       the first-hour ratio on every session of those cohorts — PROTOCOL.md §4.3).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readSplits } from '../../../src/lib/corporateActions.ts';
import { loadCsvMinuteBacktestData } from '../../../src/lib/csv.ts';
import { groupMarketSessions } from '../../../src/lib/session.ts';
import { nyseEarlyCloses } from '../../../src/lib/calendar.ts';
import { type PinnedDoorSpec, type PinnedSymbol, openPinnedPoolDoor, prefixFileOf } from '../../../src/d1-pools/door.ts';
import { expectedSessions, summarize } from '../sd02/extract.ts';
import { SYMBOLS, cacheDir, repoRoot, sd03Dir } from '../../../src/multi-security-d1-pool-sd03/context.ts';

const FIRST = '2016-01-04';
export const DOORS = {
  D19: { last: '2019-12-31', capUtc: '2020-01-01T05:00:00Z' },
  D21: { last: '2021-12-31', capUtc: '2022-01-01T05:00:00Z' },
  D23: { last: '2023-12-29', capUtc: '2024-01-01T05:00:00Z' },
  D24: { last: '2024-12-31', capUtc: '2025-01-01T05:00:00Z' }
} as const;
type DoorKey = keyof typeof DOORS;
const LEDGER = 'config/market-events/splits.json';
const A01_LEDGER_SHA = 'e5bde427'; // A01's DOOR_PINS ledger pin prefix (reported, not required)
const pinsFile = path.join(sd03Dir, 'data', 'DOOR_PINS.json');
const rowTime = (line: string) => line.slice(0, line.indexOf(',')).replaceAll('"', '');
const sha256File = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const writeJson = (f: string, x: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(x, null, 1)}\n`);
};

// the byte offsets of each door's prefix: a sequential scan that stops at the first row ≥ the D24 cap
const scanPrefixes = (file: string) => {
  const fd = fs.openSync(file, 'r');
  const chunk = Buffer.alloc(1 << 22);
  const caps = Object.entries(DOORS) as [DoorKey, (typeof DOORS)[DoorKey]][];
  const out = {} as Record<DoorKey, { bytes: number; rows: number; lastRowUtc: string }>;
  let k = 0;
  let pos = 0; // file offset of buf[0]
  let buf = Buffer.alloc(0);
  let rows = 0;
  let last = '';
  let done = false;

  try {
    while (!done) {
      const n = fs.readSync(fd, chunk, 0, chunk.length, null);

      if (n <= 0) break;
      buf = Buffer.concat([buf, chunk.subarray(0, n)]);

      let start = 0;

      for (;;) {
        const end = buf.indexOf(10, start);

        if (end < 0) break;

        const t = rowTime(buf.subarray(start, Math.min(end, start + 40)).toString('utf8'));

        while (k < caps.length && t >= caps[k]![1].capUtc) {
          out[caps[k]![0]] = { bytes: pos + start, rows, lastRowUtc: last };
          k++;
        }
        if (k >= caps.length) {
          done = true;
          break;
        }
        rows++;
        last = t;
        start = end + 1;
      }
      pos += start;
      buf = buf.subarray(start);
    }
  } finally {
    fs.closeSync(fd);
  }
  // a file that ends before a cap: the whole file (no partial last line allowed)
  if (!done && buf.length) throw new Error(`${file}: a partial last line before the D24 cap`);
  for (; k < caps.length; k++) out[caps[k]![0]] = { bytes: pos, rows, lastRowUtc: last };
  return out;
};

const sha256Prefix = (file: string, bytes: number) => {
  const h = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1 << 22);
  let left = bytes;

  try {
    while (left > 0) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, left), null);

      if (n <= 0) throw new Error(`${file}: shorter than ${bytes}`);
      h.update(buf.subarray(0, n));
      left -= n;
    }
  } finally {
    fs.closeSync(fd);
  }
  return h.digest('hex');
};

export interface DoorPins {
  kind: string;
  first: string;
  doors: typeof DOORS;
  splitsLedger: { file: string; sha256: string };
  symbols: Record<string, { file: string; splits: { effectiveDate: string; ratio: number }[]; doors: Record<DoorKey, PinnedSymbol & { rows: number; missingSessions: string[]; extraSessions: string[]; earlyCloses: number }> }>;
}

const pins = async () => {
  const ledgerSha = sha256File(path.join(repoRoot, LEDGER));
  const out: DoorPins = {
    kind: 'MSD1-SD03 development door pins (byte prefixes of the canonical files; nothing after 2024-12-31)',
    first: FIRST,
    doors: DOORS,
    splitsLedger: { file: LEDGER, sha256: ledgerSha },
    symbols: {}
  };
  const checks: { what: string; ok: boolean }[] = [];

  for (const sym of SYMBOLS) {
    const file = `data/${sym}/data.csv`;
    const pre = scanPrefixes(path.join(repoRoot, file));
    const splits = readSplits(path.join(repoRoot, LEDGER))
      .filter((x) => x.symbol === sym && x.effectiveDate >= FIRST && x.effectiveDate <= DOORS.D24.last)
      .map((x) => ({ effectiveDate: x.effectiveDate, ratio: x.ratio }));
    const doors = {} as DoorPins['symbols'][string]['doors'];

    for (const d of Object.keys(DOORS) as DoorKey[]) {
      const p = pre[d];
      const sha256 = sha256Prefix(path.join(repoRoot, file), p.bytes);
      const inDoor = splits.filter((x) => x.effectiveDate <= DOORS[d].last);
      const pinned: PinnedSymbol = { symbol: sym, file, bytes: p.bytes, sha256, lastRowUtc: p.lastRowUtc, sessions: 0, splits: inDoor };
      const spec: PinnedDoorSpec = {
        name: `${sym}-${d}`,
        first: FIRST,
        last: DOORS[d].last,
        capUtc: DOORS[d].capUtc,
        symbols: [pinned],
        splitsLedger: { file: LEDGER, sha256: ledgerSha },
        cacheDir
      };
      const prefix = prefixFileOf(spec, pinned, repoRoot);
      const sessions = groupMarketSessions(await loadCsvMinuteBacktestData(sym, prefix)).filter(
        (s) => s.date >= FIRST && s.date <= DOORS[d].last
      );
      const dates = new Set(sessions.map((s) => s.date));
      const expected = expectedSessions(FIRST, DOORS[d].last);
      const expectedSet = new Set(expected);

      pinned.sessions = sessions.length;

      const door = await openPinnedPoolDoor(spec, repoRoot); // the official path (verifies bytes, sha, last row, splits, sessions)

      checks.push({ what: `${sym} ${d} opens through openPinnedPoolDoor (${door.dates.length} sessions)`, ok: door.dates.length === sessions.length });
      checks.push({ what: `${sym} ${d} last row < cap`, ok: p.lastRowUtc < DOORS[d].capUtc });
      doors[d] = {
        ...pinned,
        rows: p.rows,
        missingSessions: expected.filter((x) => !dates.has(x)),
        extraSessions: [...dates].filter((x) => !expectedSet.has(x)),
        earlyCloses: [...dates].filter((x) => nyseEarlyCloses.has(x)).length
      };
      console.log(`${sym} ${d}: ${p.bytes} bytes, ${p.rows} rows, ${sessions.length}/${expected.length} sessions, last ${p.lastRowUtc}`);
    }
    out.symbols[sym] = { file, splits, doors };
  }

  writeJson(pinsFile, {
    ...out,
    ledgerVsA01: { a01PinPrefix: A01_LEDGER_SHA, same: ledgerSha.startsWith(A01_LEDGER_SHA) },
    checks,
    allChecksPass: checks.every((c) => c.ok)
  });
  for (const c of checks) if (!c.ok) console.log(`FAIL ${c.what}`);
  console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks pass → ${path.relative(repoRoot, pinsFile)}`);
  if (!checks.every((c) => c.ok)) process.exit(1);
};

// ----- the prior-only liquidity eligibility (SD02 §8 on the cohorts ≤ the cutoff) -----

export const COHORTS: [string, string, string][] = [
  ['F1', '2016-01-01', '2019-12-31'],
  ['F2', '2020-01-01', '2021-12-31'],
  ['F3', '2022-01-01', '2023-12-31'],
  ['F4', '2024-01-01', '2024-12-31']
];
export const CUTOFF_COHORTS: Record<string, string[]> = {
  C19: ['F1'],
  C21: ['F1', 'F2'],
  C23: ['F1', 'F2', 'F3'],
  C24: ['F1', 'F2', 'F3', 'F4']
};
const q = (sorted: number[], p: number) => {
  if (!sorted.length) return NaN;

  const x = (sorted.length - 1) * p;
  const lo = Math.floor(x);
  const hi = Math.ceil(x);

  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (x - lo);
};

export const liquidityOf = (rows: { date: string; dv: number; dv60: number }[], cohorts: string[]) => {
  const cohort = cohorts.map((c) => {
    const [, a, b] = COHORTS.find((x) => x[0] === c)!;
    const expected = expectedSessions(a < FIRST ? FIRST : a, b);
    const xs = rows.filter((r) => r.date >= a && r.date <= b);
    const dv = xs.map((r) => r.dv).sort((m, n) => m - n);
    const covered = xs.length >= 0.9 * expected.length;

    return {
      cohort: c,
      expected: expected.length,
      present: xs.length,
      status: covered ? 'covered' : 'insufficient',
      median: q(dv, 0.5),
      p10: q(dv, 0.1)
    };
  });
  const evaluated = cohort.filter((c) => c.status === 'covered');
  const windows = rows.filter((r) => cohorts.some((c) => {
    const [, a, b] = COHORTS.find((x) => x[0] === c)!;

    return r.date >= a && r.date <= b;
  }));
  const ratios = windows.map((r) => (r.dv60 > 0 ? 100_000 / r.dv60 : Infinity));
  const over10 = ratios.filter((x) => x > 0.1).length;
  const minflag = windows.length >= 10 && over10 / windows.length > 0.25;
  const fail = evaluated.some((c) => c.median < 10e6);
  const pass =
    !cohort.some((c) => c.status === 'insufficient') &&
    evaluated.length > 0 &&
    evaluated.every((c) => c.median >= 30e6 && c.p10 >= 5e6) &&
    windows.length >= 10 &&
    !minflag;

  return {
    cohorts: cohort,
    firstHour: {
      windows: windows.length,
      over10pct: over10,
      share: windows.length ? over10 / windows.length : null,
      medianRatio60: q([...ratios].sort((m, n) => m - n), 0.5),
      p90Ratio60: q([...ratios].sort((m, n) => m - n), 0.9),
      minflag
    },
    label: fail ? 'CLEAR FAIL' : pass ? 'CLEAR PASS' : 'REVIEW',
    eligible: pass
  };
};

const audit = async () => {
  const P = JSON.parse(fs.readFileSync(pinsFile, 'utf8')) as DoorPins;
  const outDaily = path.join(cacheDir, 'daily');
  const outFacts = path.join(sd03Dir, 'results', 'data', 'extract');
  const liquidity: Record<string, unknown> = {};

  fs.mkdirSync(outDaily, { recursive: true });
  for (const sym of SYMBOLS) {
    const p = P.symbols[sym]!.doors.D24;
    const spec: PinnedDoorSpec = {
      name: `${sym}-D24`,
      first: FIRST,
      last: DOORS.D24.last,
      capUtc: DOORS.D24.capUtc,
      symbols: [p],
      splitsLedger: P.splitsLedger,
      cacheDir
    };
    const prefix = prefixFileOf(spec, p, repoRoot); // verified bytes and sha256
    const sessions = groupMarketSessions(await loadCsvMinuteBacktestData(sym, prefix)).filter(
      (s) => s.date >= FIRST && s.date <= DOORS.D24.last
    );
    const splits = readSplits(path.join(repoRoot, LEDGER)).filter(
      (x) => x.symbol === sym && x.effectiveDate <= DOORS.D24.last
    );
    const { csv, facts } = summarize(sym, sessions, splits, DOORS.D24.last);

    fs.writeFileSync(path.join(outDaily, `${sym}.csv`), csv);
    writeJson(path.join(outFacts, `${sym}.json`), { ...facts, prefix: { bytes: p.bytes, sha256: p.sha256, lastRowUtc: p.lastRowUtc } });

    const lines = csv.trim().split('\n');
    const head = lines[0]!.split(',');
    const iDate = head.indexOf('date');
    const iDv = head.indexOf('dollar_volume');
    const iDv60 = head.indexOf('dv60');
    const rows = lines.slice(1).map((l) => {
      const c = l.split(',');

      return { date: c[iDate]!, dv: Number(c[iDv]), dv60: Number(c[iDv60]) };
    });

    liquidity[sym] = Object.fromEntries(
      Object.entries(CUTOFF_COHORTS).map(([cut, cs]) => [cut, liquidityOf(rows, cs)])
    );
    console.log(`${sym}: ${Object.entries(liquidity[sym] as Record<string, { label: string }>).map(([c, v]) => `${c} ${v.label}`).join(', ')}`);
  }
  writeJson(path.join(sd03Dir, 'results', 'data', 'liquidity.json'), {
    kind: 'MSD1-SD03 prior-only liquidity eligibility (PROTOCOL.md §4.3)',
    rule: 'SD02 §8.1–§8.3 on the cohorts F1 2016–19, F2 2020–21, F3 2022–23, F4 2024 that end on or before the cutoff: CLEAR FAIL if an evaluated cohort median turnover < $10M; CLEAR PASS (eligible) if every cohort covered (≥ 90 % of NYSE sessions), every cohort median ≥ $30M and P10 ≥ $5M, and no MINFLAG (ratio60 = $100,000 ÷ the 09:30–10:29 regular turnover > 10 % on > 25 % of the cohorts’ sessions, ≥ 10 sessions); REVIEW otherwise (not eligible without an owner decision)',
    turnover: 'Σ regular-session minute bars (O+H+L+C)/4 × volume (closing print excluded), SD02 §4.2',
    pins: { file: path.relative(repoRoot, pinsFile), sha256: sha256File(pinsFile) },
    liquidity
  });
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const cmd = process.argv[2];

  if (cmd === 'pins') await pins();
  else if (cmd === 'audit') await audit();
  else throw new Error('usage: data.ts pins | audit');
}
