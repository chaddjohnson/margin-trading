// MSD1-A05A arms (§4.1) as pool domains (src/d1-pools/genome.ts), and the genome helpers the search needs:
//   seeded / unseeded  every book searchable over Assignment 3's structures (families A–D × decline gate × activation) and
//                      boxes; per book emergency OFF/ON with the fixed policy AND 975/1/100 (one `on` gene); per book
//                      unconditional hold cap OFF or one of the 10 grid day counts (an `on` gene and a `days` gene);
//                      cooldown OFF (never in the domain)
//   plain              per book family A, no decline gate (activation, ordinal D1 genes and controls searchable); hold
//                      cap OFF, emergency OFF (no gene)
// Identity: the canonical genome (inactive genes at level 0) decodes to one canonical candidate whose `candidateId` is
// the evaluation identity (§5: duplicates are evaluated once per job).
import { type PoolCandidate, candidateId } from '../d1-pools/config.ts';
import {
  type PoolDomain,
  type PoolGene,
  canonicalPoolDomain,
  canonicalPoolGenes,
  decodePoolGenes,
  encodePoolGenes,
  poolDomainHash,
  poolGenes
} from '../d1-pools/genome.ts';
import { type PoolTopology, bookIdsOf, symbolsOf, topologyOf } from '../d1-pools/topology.ts';
import { d1Radius } from '../vg-d1-growth-joint/space.ts';
import { controlBox, controlKeys } from '../vg-l0-full-joint/space.ts';
import { ADOPTED_EM, type Arm, CANON, CAP_GRID, COLUMNS_PER_BOOK } from './context.ts';

export const compositionTopology = (books: readonly string[]): PoolTopology => {
  const order = [...books].sort((a, b) => CANON.indexOf(a as never) - CANON.indexOf(b as never));

  if (order.some((s) => !CANON.includes(s as never))) throw new Error(`${books.join('+')}: not in the frozen book list`);
  if (order.join() !== books.join())
    throw new Error(`${books.join('+')}: books must be in the canonical order ${CANON.join(', ')}`);
  if (new Set(books).size !== books.length || books.length < 1 || books.length > 5)
    throw new Error(`${books.join('+')}: one to five distinct books`);
  return topologyOf(order);
};

export const armDomain = (books: readonly string[], arm: Arm): PoolDomain => {
  const t = compositionTopology(books);
  const ids = bookIdsOf(t);

  if (arm === 'plain')
    return canonicalPoolDomain({
      version: 1,
      topology: t,
      books: Object.fromEntries(ids.map((b) => [b, { mode: 'search', families: ['A'], gates: [false] }])),
      emergency: null
    });
  return canonicalPoolDomain({
    version: 1,
    topology: t,
    books: Object.fromEntries(ids.map((b) => [b, { mode: 'search' }])),
    emergency: {
      version: 1,
      books: Object.fromEntries(
        ids.map((b) => [
          b,
          {
            mode: 'search',
            allowOff: true,
            families: [ADOPTED_EM.family],
            tBps: { min: ADOPTED_EM.tBps, max: ADOPTED_EM.tBps, step: 25 },
            n: { min: ADOPTED_EM.n, max: ADOPTED_EM.n, step: 1 },
            rBps: { min: ADOPTED_EM.rBps, max: ADOPTED_EM.rBps, step: 50 }
          }
        ])
      )
    },
    cap: {
      version: 1,
      books: Object.fromEntries(ids.map((b) => [b, { mode: 'search', allowOff: true, days: [...CAP_GRID] }]))
    }
  });
};

export interface Genome {
  genes: number[]; // canonical
  id: string; // candidateId of the decoded candidate
  cand: PoolCandidate;
}

export class Space {
  readonly genes: PoolGene[];
  readonly hash: string;
  readonly symbols: string[];
  readonly books: string[];

  constructor(
    readonly domain: PoolDomain,
    readonly arm: Arm
  ) {
    this.genes = poolGenes(domain);
    this.hash = poolDomainHash(domain);
    this.books = bookIdsOf(domain.topology);
    this.symbols = symbolsOf(domain.topology);
  }

  of(genes: readonly number[]): Genome {
    const g = canonicalPoolGenes(this.domain, genes);
    const cand = decodePoolGenes(this.domain, g);

    return { genes: g, id: candidateId(cand), cand };
  }

  // a candidate of this arm's domain → its canonical genome (throws when outside the domain)
  encode(cand: PoolCandidate): Genome {
    return this.of(encodePoolGenes(this.domain, cand));
  }

  // the ACTIVE genes of a canonical genome: changing an active gene changes the canonical genome (inactive ones are
  // canonicalized to 0). Probed through the domain's own canonicalization, so it is exactly the genome's rule.
  active(genes: readonly number[]): boolean[] {
    const g = canonicalPoolGenes(this.domain, genes);

    return this.genes.map((x, i) => {
      if (x.levels < 2) return false;

      const probe = [...g];

      probe[i] = g[i] === x.levels - 1 ? 0 : x.levels - 1;
      return canonicalPoolGenes(this.domain, probe)[i] !== g[i];
    });
  }

  activeInputs(genes: readonly number[]) {
    return this.active(genes).filter(Boolean).length;
  }

  // the instrument column of an ordinal D1 / control gene (§8.1: a fixed 14-column block per symbol in the canonical
  // 11-symbol order; D1 genes 0–7, control genes 8–13), its radius in grid units, or null (not perturbed)
  column(i: number): { col: number; radius: number } | null {
    const x = this.genes[i]!;
    const sym = x.book.replace(/^D1:/, '');
    const block = CANON.indexOf(sym as never) * COLUMNS_PER_BOOK;

    if (block < 0) return null;
    if (x.name in d1Radius) {
      const k = Object.keys(d1Radius).indexOf(x.name);

      return { col: block + k, radius: d1Radius[x.name as keyof typeof d1Radius] };
    }
    if (x.name.startsWith('ctl.')) {
      const key = x.name.slice(4) as (typeof controlKeys)[number];
      const j = controlKeys.indexOf(key);

      return j < 0 ? null : { col: block + 8 + j, radius: controlBox[key].radius };
    }
    return null; // categorical structure, emergency and cap genes stay at the centre's (§8.1)
  }
}

// normalized L∞ distance between two canonical genomes (promotion distinctness)
export const geneDistance = (s: Space, a: readonly number[], b: readonly number[]) => {
  let d = 0;

  s.genes.forEach((x, i) => {
    if (x.levels < 2) return;

    const v = x.kind === 'categorical' ? (a[i] === b[i] ? 0 : 1) : Math.abs(a[i]! - b[i]!) / (x.levels - 1);

    if (v > d) d = v;
  });
  return d;
};
