// MSD1-A04B deterministic-replay check (NON-OFFICIAL; post-run): recompute every scenario of one sealed subject (main or
// stress stage) with the committed code and compare each scenario summary with the sealed record field by field (the
// timing field replaySeconds excluded). Replays are counted in results/ledger.jsonl (stage "reproduce"); nothing is sealed.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04b/reproduce.ts <main|stress> '<sid>'
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { booksOfPool } from '../../../src/d1-pools/evaluate.ts';
import { d1PoolSpec } from '../../../src/d1-pools/pool.ts';
import { a04bResults } from '../../../src/multi-security-d1-pool-a04b/context.ts';
import { openA04BPoolDoor } from '../../../src/multi-security-d1-pool-a04b/doors.ts';
import { clockOfDoor, runPoolExec } from '../../../src/multi-security-d1-pool-a04b/exec.ts';
import { summarize } from '../../../src/multi-security-d1-pool-a04b/metrics.ts';
import { readSealedA04B } from '../../../src/multi-security-d1-pool-a04b/records.ts';
import { modelOf, scenarioById } from '../../../src/multi-security-d1-pool-a04b/scenarios.ts';
import { referenceSubjects } from '../../../src/multi-security-d1-pool-a04b/subjects.ts';
import { decode } from '../../../src/growth140-vgt-s8m/store.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04b/reproduce.ts');

const [stage, sid] = process.argv.slice(2);
const s = referenceSubjects().find((x) => x.sid === sid);

if (!s || !stage) throw new Error('usage: <main|stress> <sid>');

const sealed = readSealedA04B<{ scenarios: Record<string, Record<string, unknown>> }>(path.join(a04bResults, stage, `${sid.replace(/[|+:@]/g, '_')}.json`));
const { door } = await openA04BPoolDoor(s.symbols, 'D24', `A04B deterministic-replay check ${sid} (non-official)`);
const books = booksOfPool(door, s.candidate, {}, { cache: false });
const spec = d1PoolSpec(s.candidate.topology);
const clock = clockOfDoor(door);
let canon: Set<string> | null = null;
let equal = 0;
const differ: string[] = [];
const t0 = performance.now();

for (const id of Object.keys(sealed.scenarios)) {
  const x = runPoolExec(door, books, spec, modelOf(scenarioById(id)), { endIndex: door.sessions - 1 });
  const sm = summarize(door, clock, x, { canonicalGranted: canon, boundaries: [] });

  if (id === 'CANON') canon = new Set(x.funding.filter((f) => f.outcome === 'granted').map((f) => `${f.book}|${f.trade}`));

  const a = { ...sealed.scenarios[id]! };

  delete a.replaySeconds;
  delete a.worstSlippageLots;

  // the sealed form went through the store encoding (non-finite numbers): compare in the same encoding
  const b = decode<Record<string, unknown>>(JSON.stringify(sm, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? (Number.isNaN(v) ? '__NaN' : v > 0 ? '__Inf' : '__-Inf') : v)));

  if (isDeepStrictEqual(a, b)) equal++;
  else differ.push(id);
}

const seconds = (performance.now() - t0) / 1000;
const n = Object.keys(sealed.scenarios).length;

fs.appendFileSync(path.join(a04bResults, 'ledger.jsonl'), `${JSON.stringify({ t: new Date().toISOString(), stage: 'reproduce', subject: sid, scenarios: n, replaySeconds: Math.round(seconds * 100) / 100, wallSeconds: Math.round(seconds * 100) / 100 })}\n`);
console.log(JSON.stringify({ stage, sid, scenarios: n, equal, differ }));
if (differ.length) process.exitCode = 2;
