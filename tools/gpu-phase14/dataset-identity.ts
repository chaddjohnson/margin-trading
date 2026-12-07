// gpu-phase14: Phase 11's tool on this study's campaign (the pool runs excluded by their kind). gpu-phase11 (PROTOCOL.md §6 gate D1): tools/gpu-phase9/dataset-identity.ts against GPU Phase 9's sealed campaign (the record
// in force; its datasets are Phase 7's, its own gate D1): every real-data run that Phase 9 ran under the same name must
// deliver the identical GPU dataset (38 runs), and every additional real-data run of this study (the emergency runs) must
// deliver, for its door, the dataset Phase 9 accepted for that door. dataset.ts and the loaders are unchanged; this
// proves the GPU input of the emergency evidence is the accepted one. Synthetic doors are outside this gate, as in Phase 9:
// the fixtures S0–S7 and (amendment A1) the one-ulp boundary doors B0–B7 (src/gpu-phase14/boundary.ts: seeded
// modifications of the Phase 5 fixtures, this study's own); they are listed under `synthetic` with their datasets and do
// not enter the verdict. Phase 9's header follows.
// gpu-phase9 (PROTOCOL.md §6 gate D1): THE GPU INPUT IS THE ACCEPTED ONE. For every real-data run of this study's parity
// campaign (results/parity/final/<run>.json: D19, D21, D23, D24, FULL, the regime windows W-* and the episodes E-*), the
// exported GPU dataset (build.dataset: the sha256 of the .gb2ds file the server loaded), the door's per-symbol data hashes
// (dataSha256), its sessions and its first and last session must equal the same run of GPU Phase 7's sealed campaign
// (research/gpu-phase7/results/parity/final/<run>.json). This is what the research-date-boundaries change must preserve:
// the FULL door now reads a verified byte prefix of the appended canonical files, and every door must still deliver to
// the GPU exactly the bytes Phase 7 accepted. The synthetic fixtures (S0–S7) are excluded: their seeds are each study's own.
// Read-only towards Phase 7; writes only results/dataset-identity.json (sealed).
//   node --no-maglev --experimental-transform-types tools/gpu-phase14/dataset-identity.ts
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { repoRoot, resultsDir, writeJson } from '../../src/gpu-phase14/context.ts';
import { ENGINE_FLAG, engineRuntime } from '../../src/gpu-backend/runtime.ts';

type Run = {
  door: string;
  sessions: number;
  first: string;
  last: string;
  dataSha256: unknown;
  build: { binarySha256: string; dataset: string };
};
const mine = path.join(resultsDir, 'parity', 'final');
const theirs = path.join(repoRoot, 'research', 'gpu-phase9', 'results', 'parity', 'final');
const out = path.join(resultsDir, 'dataset-identity.json');
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8')) as Run;
// synthetic doors: the fixtures S0–S7 and the boundary doors B0–B7 (amendment A1)
const synthetic = (f: string) => /^[SB]\d-/.test(f);
// GPU Phase 12: the D1-only pool runs (tools/gpu-phase14/pool-parity.ts) share the directory; their datasets are the v3
// pool exports (gate PD: tools/gpu-phase14/pool-dataset-identity.ts), never compared with Phase 9's legacy runs here
const isPoolRun = (f: string) =>
  (JSON.parse(fs.readFileSync(path.join(mine, f), 'utf8')) as { kind?: string }).kind === 'gpu-phase14 D1-pool parity run';
const runFiles = fs
  .readdirSync(mine)
  .filter((f) => f.endsWith('.json') && f !== 'SUMMARY.json' && f !== 'POOL-SUMMARY.json' && f !== 'CAP-SUMMARY.json' && f !== 'COOLDOWN-SUMMARY.json' && !isPoolRun(f))
  .sort();
const runs = runFiles.filter((f) => !synthetic(f));
const syntheticRuns = runFiles
  .filter((f) => /^B\d-/.test(f))
  .map((f) => {
    const a = read(path.join(mine, f));

    return { run: f.replace(/\.json$/, ''), door: a.door, dataset: a.build.dataset, binarySha256: a.build.binarySha256 };
  });
const rows = runs.map((f) => {
  const a = read(path.join(mine, f));
  const pf = path.join(theirs, f);
  const b = fs.existsSync(pf) ? read(pf) : null;
  const same = (k: keyof Run) => !!b && JSON.stringify(a[k]) === JSON.stringify(b[k]);

  return {
    run: f.replace(/\.json$/, ''),
    door: a.door,
    dataset: a.build.dataset,
    phase7Dataset: b?.build.dataset ?? null,
    binarySha256: a.build.binarySha256,
    identical: !!b && a.build.dataset === b.build.dataset && same('dataSha256') && same('sessions') && same('first') && same('last'),
    detail: { dataSha256: same('dataSha256'), sessions: same('sessions'), first: same('first'), last: same('last') }
  };
});
// the door → dataset map of Phase 9's runs (one dataset per door; a door with two would be a defect)
const accepted = new Map<string, Set<string>>();

for (const f of fs.readdirSync(theirs).filter((f) => f.endsWith('.json') && f !== 'SUMMARY.json' && !/^S\d-/.test(f))) {
  const b = read(path.join(theirs, f));

  (accepted.get(b.door) ?? accepted.set(b.door, new Set()).get(b.door)!).add(b.build.dataset);
}

const named = rows.filter((r) => r.phase7Dataset !== null);
const extra = rows
  .filter((r) => r.phase7Dataset === null)
  .map((r) => ({ ...r, acceptedForDoor: [...(accepted.get(r.door) ?? [])], identical: accepted.get(r.door)?.size === 1 && accepted.get(r.door)!.has(r.dataset) }));
const binaries = [...new Set([...rows, ...syntheticRuns].map((r) => r.binarySha256))];
// gpu-phase14 amendment A2: PROTOCOL.md §6 gate D1's counts — 31 named legacy real-data runs and 29 emergency real-data
// runs, no FULL (AD3: Phase 12's 38 and 34 included FULL-* and E-2025*, which this study does not run); = accept.ts's D1 gate
const pass =
  named.length === 31 &&
  named.every((r) => r.identical) &&
  extra.length === 29 &&
  extra.every((r) => r.identical) &&
  !rows.some((r) => r.door === 'FULL') &&
  binaries.length === 1 &&
  engineRuntime().maglev === 'disabled';

if (fs.existsSync(out)) throw new Error(`${path.relative(repoRoot, out)} exists: the identity check is sealed once`);
writeJson(out, {
  kind: 'gpu-phase14 D1 GPU dataset identity with GPU Phase 9 (= Phase 7)',
  t: new Date().toISOString(),
  runtime: { ...engineRuntime(), requiredOptions: [ENGINE_FLAG] },
  binarySha256: binaries.length === 1 ? binaries[0] : binaries,
  compared: named.length,
  identical: named.filter((r) => r.identical).length,
  emergencyRuns: { compared: extra.length, identical: extra.filter((r) => r.identical).length },
  doors: [...new Set(rows.map((r) => r.door))].sort(),
  phase9Records: path.relative(repoRoot, theirs),
  rows: named,
  emergencyRows: extra,
  synthetic: { note: 'boundary doors B0–B7: synthetic, outside gate D1 (amendment A1); same binary; their parity is gate A1', rows: syntheticRuns },
  pass
});
fs.chmodSync(out, 0o444);
fs.appendFileSync(
  path.join(resultsDir, 'seals.jsonl'),
  `${JSON.stringify({ t: new Date().toISOString(), file: path.relative(repoRoot, out), sha256: createHash('sha256').update(fs.readFileSync(out)).digest('hex') })}\n`
);
console.log(`${named.filter((r) => r.identical).length}/${named.length} named real-data runs and ${extra.filter((r) => r.identical).length}/${extra.length} emergency runs: dataset identical to GPU Phase 9 — ${pass ? 'PASS' : 'FAIL'}`);
process.exitCode = pass ? 0 : 2;
