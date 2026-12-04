// docs/gpu/D1_POOLS.md §4 — the verified adoption example for a D1-only shared-capital pool of four or five books
// (GPU Phase 12). It builds the two domains the guide shows, checks the genome machinery on them, derives the official
// gate's reachable features and evaluates sampled candidates on the CPU reference (NON-OFFICIAL, purpose cpu-reference)
// on a synthetic door with the same symbols. The official-gate half (the same domains through openOfficialGpuSession on
// pinned D24 doors) is tools/gpu-phase12/live-gate-pool.ts, run after the acceptance record (research/gpu-phase12/
// results/post-record/). Run from the repository root:
//   GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types docs/gpu/examples/d1-pool-adoption.example.ts
import { Rng, deriveSeed } from '../../../src/optimizer/rng.ts';
import { incumbents } from '../../../src/vg-l0-full-joint/nl0.ts';
import { fullSearchDomain } from '../../../src/d1-emergency/domain.ts';
import { topologyOf, topologyId, bookIdsOf } from '../../../src/d1-pools/topology.ts';
import { candidateId, poolEvalKey, type PoolCandidate } from '../../../src/d1-pools/config.ts';
import {
  type PoolDomain,
  canonicalPoolDomain,
  decodePoolGenes,
  encodePoolGenes,
  poolDomainCount,
  poolDomainHash,
  poolGenes,
  samplePoolGenes,
  mutatePoolGenes,
  crossoverPoolGenes,
  poolNeighbours
} from '../../../src/d1-pools/genome.ts';
import { evaluatePool } from '../../../src/d1-pools/evaluate.ts';
import { d1PoolDomain } from '../../../src/gpu-backend/domain.ts';
import { featureNames } from '../../../src/gpu-backend/layout.ts';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { poolFixtureDoor } from '../../../src/gpu-phase12/fixtures.ts';

assertNonOfficialCpuRun('docs/gpu/examples/d1-pool-adoption.example.ts');

const ADOPTED = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const; // N/emergency's approved policy (on GDX there)
const nl0 = incumbents().NL0.quad;

// ----- (A) FIVE books, heterogeneous: fixed and searchable phenotypes, fixed / searchable / OFF policies per book -----
// book order = the door's symbols (slot j = book j); the same-instant tie order is explicit and differs from it
const five = topologyOf(['GDX', 'VGT', 'COPX', 'ITB', 'IYT'], ['VGT', 'GDX', 'IYT', 'ITB', 'COPX']);
const A: PoolDomain = canonicalPoolDomain({
  version: 1,
  topology: five,
  books: {
    'D1:GDX': { mode: 'fixed', d1: nl0.d1.GDX, controls: null }, // a frozen phenotype: never mutated, no genes
    'D1:VGT': { mode: 'fixed', d1: nl0.d1.VGT, controls: null },
    'D1:COPX': { mode: 'search', families: ['A', 'B'] }, // Assignment 3's structures, narrowed to families A and B
    'D1:ITB': { mode: 'search' },
    'D1:IYT': { mode: 'search', families: ['D'], gates: [true] }
  },
  emergency: {
    version: 1,
    books: {
      'D1:GDX': { mode: 'fixed', policy: ADOPTED }, // the N/emergency-style FIXED policy
      'D1:COPX': fullSearchDomain(['D1:COPX'], true).books['D1:COPX']!, // the whole supported domain, OFF allowed
      'D1:ITB': { mode: 'search', allowOff: false, families: ['AND', 'OR'], tBps: { min: 850, max: 1000, step: 25 }, n: { min: 1, max: 3, step: 1 }, rBps: { min: 100, max: 300, step: 50 } }
      // D1:VGT and D1:IYT: no entry = emergency OFF (no genes)
    }
  }
});

// ----- (B) FOUR books, every book searchable, every policy searchable over the whole supported domain (OFF allowed) -----
const four = topologyOf(['DE', 'DIS', 'GDX', 'VGT']);
const B: PoolDomain = canonicalPoolDomain({
  version: 1,
  topology: four,
  books: Object.fromEntries(bookIdsOf(four).map((b) => [b, { mode: 'search' }])),
  emergency: fullSearchDomain(bookIdsOf(four), true)
});

const out: Record<string, unknown> = {};

for (const [name, d] of [['A five books, heterogeneous', A], ['B four books, all searchable', B]] as const) {
  const rng = new Rng(deriveSeed('docs', 'd1-pool-adoption', name));
  const genes = poolGenes(d);
  const g1 = samplePoolGenes(d, rng);
  const g2 = samplePoolGenes(d, rng);
  const c1: PoolCandidate = decodePoolGenes(d, g1);
  const child = mutatePoolGenes(d, crossoverPoolGenes(d, g1, g2, rng), rng, 0.12);
  const features = d1PoolDomain(d, { risk: true });

  // canonical genomes round-trip; the identity and the archive key are stable and topology-bound
  if (JSON.stringify(encodePoolGenes(d, c1)) !== JSON.stringify(g1)) throw new Error(`${name}: decode → encode is not the identity`);
  if (candidateId(decodePoolGenes(d, encodePoolGenes(d, c1))) !== candidateId(c1)) throw new Error(`${name}: identity not stable`);
  out[name] = {
    topology: topologyId(d.topology),
    domainHash: poolDomainHash(d),
    genes: genes.length,
    candidates: poolDomainCount(d).toString(),
    sampled: candidateId(c1),
    child: candidateId(decodePoolGenes(d, child)),
    neighbours: poolNeighbours(d, c1).length,
    key: poolEvalKey('D24', c1, {}).slice(0, 80) + '…',
    features: featureNames(features.features).join(' '),
    emergencyBooks: c1.emergency ? Object.keys(c1.emergency.books) : []
  };

  // the CPU reference on a synthetic door holding the topology's symbols (NON-OFFICIAL; never research evidence)
  const door = poolFixtureDoor(7, { symbols: d.topology.books.map((b) => b.symbol), sessions: 300 });
  const rec = evaluatePool(door, c1, {}, { cache: false }) as { id: string; net: number; lots: number; em?: Record<string, unknown> };

  (out[name] as Record<string, unknown>).cpuFixture = { id: rec.id, idIsCandidate: rec.id === candidateId(c1), lots: rec.lots, emBooks: Object.keys(rec.em ?? {}) };
}
console.log(JSON.stringify(out, null, 1));
