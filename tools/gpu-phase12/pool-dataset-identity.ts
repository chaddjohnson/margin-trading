// gpu-phase12 (PROTOCOL.md gate PD): THE POOL PATH'S GPU INPUT IS THE ACCEPTED ONE. For each development door D19, D21,
// D23, D24, the pool door of GDX and VGT built from this study's pins (src/d1-pools/door.ts openPinnedPoolDoor: verified
// byte prefixes, the canonical grouping, the central split ledger) must hold exactly Priority 3's door arrays (the door
// GPU Phases 7–11 accepted), and its v3 pool export (exportPoolDataset) must carry, slot for slot, exactly the per-symbol
// payload bytes of the legacy v2 export (exportDataset) of Priority 3's door; the data hashes must equal Priority 3's pins.
// Every other pinned symbol's arrays are built by the same verified path (their pins equal the multi-security study's
// sealed pins: tools/gpu-phase12/door-pins.ts). Read-only towards every study; writes one JSON.
//   tools/n-emergency/sandbox.sh node --no-maglev --experimental-transform-types tools/gpu-phase12/pool-dataset-identity.ts \
//     --out research/gpu-phase12/results/pool-dataset-identity.json
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase12/context.ts';
import { openPoolDoor } from '../../src/gpu-phase12/poolDoors.ts';
import { openPrefixDoor } from '../../src/vg-d1-growth-joint/data.ts';
import { doorSpecs } from '../../src/vg-d1-growth-joint/context.ts';
import { exportDataset, exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { DatasetHeader, DatasetHeader3 } from '../../src/gpu-backend/layout.ts';
import { doorDigest } from '../../src/gpu-backend/hostDoor.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1]! : 'research/gpu-phase12/results/pool-dataset-identity.json';
const dir = path.join(cacheDir, 'pool-dataset-identity');
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const rows: Record<string, unknown>[] = [];

for (const d of ['D19', 'D21', 'D23', 'D24'] as const) {
  const legacy = await openPrefixDoor(d, 'gpu-phase12 pool dataset identity', true);
  const pool = await openPoolDoor(d, ['GDX', 'VGT'], 'gpu-phase12 pool dataset identity');
  const v2 = fs.readFileSync(exportDataset(legacy, dir).file);
  const v3 = fs.readFileSync(exportPoolDataset(pool, dir).file);
  const p2 = v2.subarray(DatasetHeader.size);
  const p3 = v3.subarray(DatasetHeader3.size);
  const arrays = (['GDX', 'VGT'] as const).every((s) => {
    const a = legacy.sym[s].ds as unknown as Record<string, unknown>;
    const b = pool.sym[s]!.ds as unknown as Record<string, unknown>;

    return Object.keys(a).every((k) => (ArrayBuffer.isView(a[k]) ? Buffer.from((a[k] as Uint8Array).buffer, (a[k] as Uint8Array).byteOffset, (a[k] as Uint8Array).byteLength).equals(Buffer.from((b[k] as Uint8Array).buffer, (b[k] as Uint8Array).byteOffset, (b[k] as Uint8Array).byteLength)) : k === 'id' || JSON.stringify(a[k]) === JSON.stringify(b[k])));
  });
  const bars = (['GDX', 'VGT'] as const).every((s) => JSON.stringify(legacy.sym[s].bars) === JSON.stringify(pool.sym[s]!.bars));
  const pins = (['GDX', 'VGT'] as const).every((s) => pool.sym[s]!.dataSha256 === doorSpecs[d].pins[s].sha256);
  const calendar = JSON.stringify(legacy.dates) === JSON.stringify(pool.dates);

  rows.push({
    door: d,
    sessions: pool.sessions,
    v2: { sha256: sha(v2), payloadSha256: sha(p2), bytes: v2.length },
    v3: { sha256: sha(v3), payloadSha256: sha(p3), bytes: v3.length },
    payloadIdentical: p2.equals(p3),
    datasetArraysIdentical: arrays,
    signalBarsIdentical: bars,
    dataPinsArePriority3s: pins,
    calendarIdentical: calendar,
    doorDigests: { legacy: doorDigest(legacy), pool: doorDigest(pool) },
    pass: p2.equals(p3) && arrays && bars && pins && calendar
  });
  console.log(JSON.stringify(rows.at(-1)));
}

const pass = rows.every((r) => r.pass);

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase12 PD pool dataset identity (pool door + v3 export of GDX/VGT = Priority 3 door + v2 export)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  rows,
  pass
});
console.log(pass ? 'PASS' : 'FAIL');
process.exitCode = pass ? 0 : 2;
