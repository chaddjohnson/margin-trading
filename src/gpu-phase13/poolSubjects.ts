// gpu-phase13: seeded D1-only POOL subjects (precommitted seeds of this study's namespace; never chosen by an outcome).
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

// ----- GPU Phase 13: the unconditional maximum hold per book (precommitted seeds; never chosen by an outcome) -----
//   off     no cap on any book
//   mixed   each book independently OFF (35 %) or ON
//   all     every book ON
//   first   only the topology's first book ON
//   common  every book ON with ONE common day count from the A04 grid (MSD1 A04's common arms)
//   single  exactly one (seeded) book ON with a day count from the A04 grid (MSD1 A04's one-book arms)
// An ON book's day count: half from the A04 grid {5, 10, 15, 20, 30, 45, 60, 90, 120, 180}, half a uniform integer in
// 1 … 400 (every weekday/weekend/holiday position of the day N, short and long caps); 'common' and 'single' use the grid.
import { A04_CAP_GRID } from '../d1-hold-cap/domain.ts';
import type { CapConfigOf } from '../d1-hold-cap/config.ts';
import { canonicalCandidate } from '../d1-pools/config.ts';

export type PoolCapMode = 'off' | 'mixed' | 'all' | 'first' | 'common' | 'single';
export const poolCapModes: PoolCapMode[] = ['off', 'mixed', 'all', 'first', 'common', 'single'];

export const capOfMode = (t: PoolTopology, mode: PoolCapMode, label: string, i: number): CapConfigOf | null => {
  if (mode === 'off') return null;

  const ids = bookIdsOf(t);
  const rng = new Rng(seedOf('pool-cap', label, mode, ids.join(','), t.tieOrder.join(','), i));
  const grid = () => A04_CAP_GRID[rng.int(A04_CAP_GRID.length)]!;
  const days = () => (rng.next() < 0.5 ? grid() : 1 + rng.int(400));
  const books: CapConfigOf['books'] = {};

  if (mode === 'common') {
    const n = grid();

    for (const b of ids) books[b] = { mode: 'on', days: n };
  } else if (mode === 'single') books[ids[rng.int(ids.length)]!] = { mode: 'on', days: grid() };
  else if (mode === 'first') books[ids[0]!] = { mode: 'on', days: days() };
  else for (const b of ids) if (mode === 'all' || rng.next() >= 0.35) books[b] = { mode: 'on', days: days() };
  return Object.keys(books).length ? { version: 1, books } : null;
};

// the subjects of randomPoolSubjects with their caps (the same phenotypes and policies for a given label and index)
export const randomCappedPoolSubjects = (
  t: PoolTopology,
  n: number,
  label: string,
  mode: PoolEmMode = 'off',
  capMode: PoolCapMode = 'off',
  from = 0
): PoolSubject[] =>
  randomPoolSubjects(t, n, label, mode, from).map((s, j) => {
    const cap = capOfMode(t, capMode, label, from + j);

    return cap ? { key: `${s.key}:cap-${capMode}`, cand: canonicalCandidate({ ...s.cand, cap }) } : s;
  });
