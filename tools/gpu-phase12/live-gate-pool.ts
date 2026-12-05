// gpu-phase12 POST-RECORD (not campaign evidence): the LIVE official gate for a D1-ONLY POOL domain, on the committed
// record — exactly as an official optimization of an N-book D1 pool would open it: a pinned pool door of the given
// symbols (development door, this study's verified pins), a PoolDomain with every book searchable over Assignment 3's
// structures and, per book, the emergency policy searchable over the whole supported domain with OFF (--policies search),
// N/emergency's adopted policy FIXED on the first book and OFF elsewhere (--policies fixed), or OFF everywhere
// (--policies off); the reachable features derived by encoding (domain.ts d1PoolDomain, risk envelope included). The gate
// checks the record's explicit pool capability, the server's slots, the v3 dataset and the precommitted pool parity
// subjects. It evaluates no search candidate; a study job of the preflight kind. Exit 0: open; 3: refused.
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types \
//     tools/gpu-phase12/live-gate-pool.ts --study research/gpu-phase12 --door D24 --symbols GDX,VGT,COPX,ITB,IYT \
//     --policies search|fixed|off [--batch 8192]
import path from 'node:path';
import { openOfficialGpuSession } from '../../src/gpu-backend/official.ts';
import { PolicyError } from '../../src/gpu-backend/purpose.ts';
import { d1PoolDomain } from '../../src/gpu-backend/domain.ts';
import { FEATURE } from '../../src/gpu-backend/layout.ts';
import { repoRoot } from '../../src/gpu-backend/toolchain.ts';
import { JobError, openJob } from '../../src/gpu-jobs/jobs.ts';
import { fullSearchDomain } from '../../src/d1-emergency/domain.ts';
import { canonicalPoolDomain, poolDomainCount, poolDomainHash } from '../../src/d1-pools/genome.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { type PoolDoorName, openPoolDoor } from '../../src/gpu-phase12/poolDoors.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const study = opt('study', '');
const policies = opt('policies', 'search');

if (!study || !['search', 'fixed', 'off'].includes(policies)) {
  console.error('usage: GPU_POLICY_PURPOSE=official-optimization live-gate-pool.ts --study research/<study> --door D24 --symbols A,B,C[,D[,E]] --policies search|fixed|off [--batch 8192]');
  process.exit(2);
}
const symbols = opt('symbols', 'GDX,VGT,COPX,ITB,IYT').split(',');
const doorName = opt('door', 'D24') as PoolDoorName;
const door = await openPoolDoor(doorName, symbols, `official live gate with a D1-pool domain for ${study}`);
const topology = topologyOf(door.symbols);
const ids = topology.books.map((b) => b.id);
const pd = canonicalPoolDomain({
  version: 1,
  topology,
  books: Object.fromEntries(ids.map((b) => [b, { mode: 'search' }])),
  emergency:
    policies === 'search'
      ? fullSearchDomain(ids, true)
      : policies === 'fixed'
        ? { version: 1, books: { [ids[0]!]: { mode: 'fixed', policy: { family: 'AND', tBps: 975, n: 1, rBps: 100 } } } }
        : null
});
const domain = d1PoolDomain(pd, { risk: true });

if ((domain.features & FEATURE.D1_POOL) === 0n) throw new Error('the pool domain reaches no D1-pool feature');
if (policies !== 'off' && (domain.features & FEATURE.D1_EMERGENCY) === 0n) throw new Error('the pool domain reaches no emergency feature');
console.log(`pool domain: ${ids.length} books [${ids.join(', ')}] on ${doorName}, policies ${policies}, hash ${poolDomainHash(pd)}, ${poolDomainCount(pd)} candidates`);

let job: ReturnType<typeof openJob> | null = null;

try {
  job = openJob({
    study,
    label: 'preflight',
    identity: { kind: 'official preflight', door: doorName, symbols: door.symbols, domain: poolDomainHash(pd), batch: Number(opt('batch', '8192')) },
    purpose: process.env.GPU_POLICY_PURPOSE ?? 'none',
    datasetCache: { shared: path.join(repoRoot, '.cache', 'gpu-backend', 'datasets') }
  });

  const s = await openOfficialGpuSession({
    study,
    job,
    purpose: process.env.GPU_POLICY_PURPOSE,
    door,
    domain,
    poolDomain: pd,
    plannedBatch: Number(opt('batch', '8192'))
  });

  for (const c of s.attestation.checks) console.log(`ok   ${c.name}: ${c.detail}`);
  console.log(`GATE OPEN — job ${job.id}, attestation ${path.relative(repoRoot, s.attestationFile)}`);
  await s.pipeline?.close();
  await s.server.close();
  job.complete({ attestation: path.relative(repoRoot, s.attestationFile) });
  job.release('gate open');
} catch (e) {
  job?.release(`refused: ${(e as Error).message.slice(0, 200)}`);
  if (e instanceof PolicyError || e instanceof JobError) {
    console.error(`REFUSED — ${e.message}`);
    process.exit(3);
  }
  throw e;
}
