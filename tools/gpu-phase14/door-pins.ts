// gpu-phase14 (engineering data pins; reads the canonical files READ-ONLY inside tools/n-emergency/sandbox.sh): the byte
// prefixes of the D19 / D21 / D23 / D24 development doors (through 2019-12-31, 2021-12-31, 2023-12-29, 2024-12-31: every
// row before the New York midnight after the door's last session) of seven symbols — the multi-security study's universe
// (COPX, ITB, DE, DIS, IYT, VGT, GDX), real data with a split (IYT 4-for-1 on 2024-03-07) and a thin symbol (COPX) — and
// the central split ledger's sha256 and its events inside the window. Computed independently here and compared with the
// sealed pins of research/multi-security-d1-pool/data/DOOR_PINS.json (read from its branch with git show, never
// checked out) and with Priority 3's GDX/VGT pins (src/vg-d1-growth-joint/context.ts doorSpecs). Development data only
// (R1's development window); nothing after 2024-12-31 is pinned or read. No market data is downloaded or appended.
//   tools/n-emergency/sandbox.sh node --experimental-transform-types tools/gpu-phase14/door-pins.ts \
//     --out research/gpu-phase14/data/POOL_DOOR_PINS.json
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { readSplits } from '../../src/lib/corporateActions.ts';
import { doorSpecs as p3Doors } from '../../src/vg-d1-growth-joint/context.ts';
import { repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1]! : 'research/gpu-phase14/data/POOL_DOOR_PINS.json';
// GPU Phase 14 (MSD1 A04D): COPX is excluded by the owner — the six eligible symbols only (no COPX data inside the sandbox)
const SYMBOLS = ['ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX'];
const DOORS = {
  D19: { last: '2019-12-31', capUtc: '2020-01-01T05:00:00Z' },
  D21: { last: '2021-12-31', capUtc: '2022-01-01T05:00:00Z' },
  D23: { last: '2023-12-29', capUtc: '2024-01-01T05:00:00Z' },
  D24: { last: '2024-12-31', capUtc: '2025-01-01T05:00:00Z' }
} as const;
const FIRST = '2016-01-04';
const ledgerFile = 'config/market-events/splits.json';
const rowTime = (line: string) => line.slice(0, line.indexOf(',')).replaceAll('"', '');
const msd1 = JSON.parse(
  execFileSync('git', ['show', 'research/multi-security-d1-pool:research/multi-security-d1-pool/data/DOOR_PINS.json'], { cwd: repoRoot }).toString()
) as { splitsLedger: { sha256: string }; symbols: Record<string, { doors: Record<string, { bytes: number; sha256: string; lastRowUtc: string; sessions: number }> }> };
const ledgerSha = createHash('sha256').update(fs.readFileSync(path.join(repoRoot, ledgerFile))).digest('hex');
const symbols: Record<string, unknown> = {};
const checks: { what: string; ok: boolean }[] = [];

checks.push({ what: `split ledger sha256 = MSD1's pin (${ledgerSha.slice(0, 16)})`, ok: ledgerSha === msd1.splitsLedger.sha256 });

for (const sym of SYMBOLS) {
  const file = `data/${sym}/data.csv`;
  const text = fs.readFileSync(path.join(repoRoot, file));
  const doors: Record<string, unknown> = {};

  for (const [d, spec] of Object.entries(DOORS)) {
    let start = 0;
    let rows = 0;
    let lastLine = '';

    while (start < text.length) {
      let end = text.indexOf(10, start);

      if (end < 0) end = text.length;

      const line = text.subarray(start, Math.min(end, start + 40)).toString('utf8');

      if (rowTime(line) >= spec.capUtc) break;
      rows++;
      lastLine = line;
      start = end + 1;
    }

    const sha256 = createHash('sha256').update(text.subarray(0, start)).digest('hex');
    const m = msd1.symbols[sym]!.doors[d]!;

    doors[d] = { bytes: start, rows, sha256, lastRowUtc: rowTime(lastLine), sessions: m.sessions };
    checks.push({ what: `${sym} ${d} prefix = MSD1's sealed pin`, ok: m.bytes === start && m.sha256 === sha256 && m.lastRowUtc === rowTime(lastLine) });

    const p3 = (p3Doors as Record<string, { pins: Record<string, { bytes: number; sha256: string }> }>)[d]?.pins[sym];

    if (p3) checks.push({ what: `${sym} ${d} prefix = Priority 3's pin`, ok: p3.bytes === start && p3.sha256 === sha256 });
  }

  const splits = readSplits(path.join(repoRoot, ledgerFile))
    .filter((x) => x.symbol === sym && x.effectiveDate >= FIRST && x.effectiveDate <= DOORS.D24.last)
    .map((x) => ({ effectiveDate: x.effectiveDate, ratio: x.ratio }));

  symbols[sym] = { file, splits, doors };
}

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 pool door pins (development doors; engineering)',
  t: new Date().toISOString(),
  first: FIRST,
  doors: DOORS,
  splitsLedger: { file: ledgerFile, sha256: ledgerSha },
  symbols,
  checks,
  allChecksPass: checks.every((c) => c.ok)
});
for (const c of checks) if (!c.ok) console.log(`FAIL ${c.what}`);
console.log(`${checks.filter((c) => c.ok).length}/${checks.length} checks pass`);
process.exit(checks.every((c) => c.ok) ? 0 : 1);
