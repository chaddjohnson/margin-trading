// MSD1-SD04 diagnostic (NON-OFFICIAL, purpose diagnostic; no evaluation): the CPU time of opening a 5-symbol superset
// door in a fresh process (the per-symbol pinned prefix files parsed and verified) versus a later door in the same process
// (the per-symbol doors memoized, as in one campaign process), to decompose the pilot's per-job overhead (each pilot step
// ran in its own process). Reads only SD03's pinned training prefix files (≤ 2024-12-31). Writes analysis/door-timing.json.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd04/door_timing.ts
import fs from 'node:fs';
import path from 'node:path';
import { openSd04Door } from '../../../src/multi-security-d1-pool-sd04/doors.ts';
import { sd04Dir, type DoorName } from '../../../src/multi-security-d1-pool-sd04/context.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const rows: { door: DoorName; symbols: string; process: string; seconds: number }[] = [];
const time = async (door: DoorName, syms: string[], kind: string) => {
  const t = performance.now();

  await openSd04Door(door, syms, `door timing (diagnostic): ${kind}`);
  rows.push({ door, symbols: syms.join('+'), process: kind, seconds: (performance.now() - t) / 1000 });
};

for (const door of ['D19', 'D24'] as DoorName[]) {
  await time(door, ['DE', 'GDX', 'IBB', 'XME', 'XLB'], 'first (5 symbol files parsed)');
  await time(door, ['DE', 'GDX', 'IBB', 'XME', 'XLB'], 'repeat (memoized symbols)');
  await time(door, ['DE', 'GDX', 'IBB', 'XME', 'EWA'], 'one new symbol (EWA parsed)');
  await time(door, ['DE', 'GDX', 'IBB', 'XLB', 'EWA'], 'all memoized, other superset');
}
fs.mkdirSync(path.join(sd04Dir, 'analysis'), { recursive: true });
fs.writeFileSync(path.join(sd04Dir, 'analysis', 'door-timing.json'), `${JSON.stringify({ t: new Date().toISOString(), rows }, null, 1)}\n`);
for (const r of rows) console.log(r.door, r.symbols, r.process, r.seconds.toFixed(2), 's');
