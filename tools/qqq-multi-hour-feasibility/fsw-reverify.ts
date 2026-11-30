// Re-verification after formatting (PROTOCOL.md §12): the committed FSW CPU reference recomputes the 4,096 parity
// configurations on D24 and must reproduce the sealed recordsDigestCpu of results/gpu/fsw-parity-real.json (which equals
// the GPU digest). Writes results/gpu/fsw-reverify.json.
import fs from 'node:fs';
import path from 'node:path';
import { FIRST_SESSION } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { runOnWorkers, sharedDataset } from '../../src/qqq-multi-hour-feasibility/bench/cpuRun.ts';
import { datasetOf, type FswConfig } from '../../src/qqq-multi-hour-feasibility/bench/fsw.ts';
import { recordsDigest } from '../../src/qqq-multi-hour-feasibility/bench/io.ts';
import { mulberry32, seedOf } from '../../src/qqq-multi-hour-feasibility/stats.ts';

guardRunner('qqq-multi-hour-feasibility fsw re-verify');

const sealed = JSON.parse(fs.readFileSync(path.join(resultsDir, 'gpu', 'fsw-parity-real.json'), 'utf8')) as { recordsDigestCpu: string; recordsDigestGpu: string };
const rnd = mulberry32(seedOf('qqq-multi-hour-feasibility|fsw|parity|v1'));
const configs: FswConfig[] = [];

for (let i = 0; i < 4096; i++)
  configs.push({ family: rnd() < 0.5 ? 0 : 1, d: 0.0025 + rnd() * 0.0275, r: 0.001 + rnd() * 0.009, wIdx: Math.floor(rnd() * 3), T: rnd() < 0.25 ? 0 : 0.002 + rnd() * 0.028, S: 0.002 + rnd() * 0.028, H: 15 + Math.floor(rnd() * 466), carry: rnd() < 0.5 ? 0 : 1, c: rnd() * 0.002, rate: 0.11 });

const ds = datasetOf(buildPanel(await openDoorSessions('D24', 'fsw re-verify after formatting')), FIRST_SESSION);
const recs = await runOnWorkers(sharedDataset(ds), configs, 12);
const digest = recordsDigest(recs);
const out = { at: new Date().toISOString(), digest, sealedCpu: sealed.recordsDigestCpu, sealedGpu: sealed.recordsDigestGpu, pass: digest === sealed.recordsDigestCpu && digest === sealed.recordsDigestGpu };

fs.writeFileSync(path.join(resultsDir, 'gpu', 'fsw-reverify.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out));
process.exitCode = out.pass ? 0 : 1;
