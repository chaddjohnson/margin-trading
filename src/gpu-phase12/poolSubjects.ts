// gpu-phase12: seeded D1-only POOL subjects (precommitted seeds of this study's namespace; never chosen by an outcome).
// A subject is a canonical pool candidate decoded from a uniformly sampled genome of a pool domain
// (src/d1-pools/genome.ts): every book searchable over Assignment 3's structures (families A–D × gate × activation) and
// boxes, and the emergency policies of the requested mode:
//   off      no policy on any book (the incumbent behaviour)
//   mixed    each book independently OFF or any policy of the supported domain (Phase 11's whole grid)
//   all      every book ON (independent policies of the whole grid)
//   first    only the first book of the topology ON
//   fixedN   N/emergency's adopted policy (AND, 975 bps, n 1, r 100 bps) fixed on every book (a frozen policy)
import { Rng } from '../optimizer/rng.ts';
import { type EmergencyDomainOf, fullSearchDomain } from '../d1-emergency/domain.ts';
import type { PoolCandidate } from '../d1-pools/config.ts';
import { type PoolDomain, canonicalPoolDomain, decodePoolGenes, samplePoolGenes } from '../d1-pools/genome.ts';
import { type PoolTopology, bookIdsOf } from '../d1-pools/topology.ts';
import { seedOf } from './context.ts';

export type PoolEmMode = 'off' | 'mixed' | 'all' | 'first' | 'fixedN';
export const poolEmModes: PoolEmMode[] = ['off', 'mixed', 'all', 'first', 'fixedN'];
export const ADOPTED = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;

export const emergencyDomainOfMode = (t: PoolTopology, mode: PoolEmMode): EmergencyDomainOf | null => {
  const ids = bookIdsOf(t);

  if (mode === 'off') return null;
  if (mode === 'mixed') return fullSearchDomain(ids, true);
  if (mode === 'all') return fullSearchDomain(ids, false);
  if (mode === 'first') return fullSearchDomain([ids[0]!], false);
  return { version: 1, books: Object.fromEntries(ids.map((b) => [b, { mode: 'fixed', policy: ADOPTED }])) };
};

export const searchPoolDomain = (t: PoolTopology, mode: PoolEmMode = 'off'): PoolDomain =>
  canonicalPoolDomain({
    version: 1,
    topology: t,
    books: Object.fromEntries(bookIdsOf(t).map((b) => [b, { mode: 'search' }])),
    emergency: emergencyDomainOfMode(t, mode)
  });

export interface PoolSubject {
  key: string;
  cand: PoolCandidate;
}

export const randomPoolSubjects = (
  t: PoolTopology,
  n: number,
  label: string,
  mode: PoolEmMode = 'off',
  from = 0
): PoolSubject[] => {
  const d = searchPoolDomain(t, mode);
  const out: PoolSubject[] = [];

  for (let i = from; i < from + n; i++) {
    const rng = new Rng(seedOf('pool', label, mode, bookIdsOf(t).join(','), t.tieOrder.join(','), i));

    out.push({ key: `${label}:${mode}:${t.books.length}:${i}`, cand: decodePoolGenes(d, samplePoolGenes(d, rng)) });
  }
  return out;
};
