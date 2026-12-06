// The cap's optimization interface: domains (off / fixed / search per book), validation, canonical form, genes, decode ↔
// encode, counts; and its integration into the pool domain (src/d1-pools/genome.ts): a domain without a cap keeps its
// canonical form and hash; cap genes follow the emergency genes; sampling, mutation, crossover and neighbours stay
// canonical; fixed cap domains (MSD1 A04's arms) have no gene and decode to their candidate.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Rng } from '../../optimizer/rng.ts';
import { topologyOf, bookIdsOf } from '../../d1-pools/topology.ts';
import {
  canonicalPoolDomain,
  crossoverPoolGenes,
  decodePoolGenes,
  encodePoolGenes,
  fixedPoolDomain,
  mutatePoolGenes,
  poolDomainCount,
  poolDomainHash,
  poolGenes,
  poolNeighbours,
  samplePoolGenes
} from '../../d1-pools/genome.ts';
import { searchPoolDomain } from '../../gpu-phase12/poolSubjects.ts';
import { canonicalCandidate, candidateId } from '../../d1-pools/config.ts';
import {
  A04_CAP_GRID,
  CapDomainError,
  canonicalCapDomain,
  capDomainCount,
  capDomainErrors,
  capGenes,
  decodeCapGenes,
  encodeCapGenes,
  fixedCapDomain
} from '../domain.ts';

const ids = ['D1:AAA', 'D1:BBB', 'D1:CCC'];
const grid = [...A04_CAP_GRID];

describe('cap domains', () => {
  it('validation refuses malformed domains', () => {
    for (const bad of [
      { version: 2, books: {} },
      { version: 1, books: { 'D1:ZZZ': { mode: 'fixed', days: 5 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'fixed', days: 0 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'fixed', days: 2.5 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: true, days: [] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: true, days: [5, 5] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: false, days: [5] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: 'yes', days: [5, 10] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: true, days: [5, -10] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'other' } } }
    ])
      assert.ok(capDomainErrors(bad, ids).length > 0, JSON.stringify(bad));
    assert.throws(
      () => canonicalCapDomain({ version: 1, books: { 'D1:AAA': { mode: 'fixed', days: 0 } } }, ids),
      CapDomainError
    );
  });

  it('canonical form, genes, decode ↔ encode over every configuration of a mixed domain', () => {
    const d = canonicalCapDomain(
      {
        version: 1,
        books: {
          'D1:CCC': { mode: 'search', allowOff: true, days: [30, 5, 180] },
          'D1:AAA': { mode: 'fixed', days: 45 },
          'D1:BBB': { mode: 'off' }
        }
      },
      ids
    )!;

    assert.deepEqual(d, {
      version: 1,
      books: { 'D1:AAA': { mode: 'fixed', days: 45 }, 'D1:CCC': { mode: 'search', allowOff: true, days: [5, 30, 180] } }
    });
    assert.deepEqual(
      capGenes(d, ids).map((g) => `${g.book}.${g.name}:${g.levels}:${g.kind}`),
      ['D1:CCC.on:2:categorical', 'D1:CCC.days:3:ordinal']
    );
    assert.equal(capDomainCount(d, ids), 4);

    const seen = new Set<string>();

    for (let on = 0; on < 2; on++)
      for (let k = 0; k < 3; k++) {
        const cap = decodeCapGenes(d, [on, k], ids);

        assert.equal(cap!.books['D1:AAA']!.mode, 'on');
        assert.deepEqual(encodeCapGenes(d, cap, ids), on === 0 ? [0, 0] : [1, k]);
        seen.add(JSON.stringify(cap));
      }
    assert.equal(seen.size, 4);
    assert.throws(() =>
      encodeCapGenes(
        d,
        { version: 1, books: { 'D1:AAA': { mode: 'on', days: 45 }, 'D1:CCC': { mode: 'on', days: 7 } } },
        ids
      )
    );
    assert.throws(() => encodeCapGenes(d, { version: 1, books: { 'D1:CCC': { mode: 'on', days: 5 } } }, ids)); // AAA must be fixed
    assert.equal(canonicalCapDomain({ version: 1, books: { 'D1:AAA': { mode: 'off' } } }, ids), null);
  });
});

describe('pool domains with a cap', () => {
  const t = topologyOf(['AAA', 'BBB', 'CCC', 'DDD']);
  const tids = bookIdsOf(t);
  const plain = searchPoolDomain(t, 'mixed');

  it('a domain without a cap (absent, null, all OFF) keeps its canonical form and hash', () => {
    const ref = poolDomainHash(plain);

    assert.ok(!('cap' in canonicalPoolDomain(plain)));
    for (const cap of [
      null,
      undefined,
      { version: 1, books: {} },
      { version: 1, books: { [tids[0]!]: { mode: 'off' } } }
    ])
      assert.equal(poolDomainHash({ ...plain, cap } as never), ref);
  });

  it('cap genes follow the emergency genes; sampling, mutation, crossover, neighbours stay canonical; decode → encode is the identity', () => {
    const d = canonicalPoolDomain({
      ...plain,
      cap: {
        version: 1,
        books: {
          [tids[0]!]: { mode: 'search', allowOff: true, days: grid },
          [tids[1]!]: { mode: 'search', allowOff: false, days: grid },
          [tids[2]!]: { mode: 'fixed', days: 30 }
        }
      }
    });
    const genes = poolGenes(d);
    const firstCap = genes.findIndex((g) => g.name.startsWith('cap.'));

    assert.ok(genes.slice(0, firstCap).every((g) => !g.name.startsWith('cap.')));
    assert.deepEqual(
      genes.slice(firstCap).map((g) => `${g.book}.${g.name}`),
      [`${tids[0]}.cap.on`, `${tids[0]}.cap.days`, `${tids[1]}.cap.days`]
    );
    assert.equal(poolDomainCount(d), poolDomainCount(plain) * 11 * 10);

    const rng = Rng.from('a04-cap-domain-test', 1);
    const ids2 = new Set<string>();

    for (let i = 0; i < 300; i++) {
      const g = samplePoolGenes(d, rng);
      const c = decodePoolGenes(d, g);

      assert.deepEqual(encodePoolGenes(d, c), g);
      assert.equal(c.cap!.books[tids[2]!]!.mode, 'on');
      assert.equal((c.cap!.books[tids[2]!] as { days: number }).days, 30);
      ids2.add(candidateId(c));

      const m = mutatePoolGenes(d, g, rng, 0.3);

      assert.deepEqual(encodePoolGenes(d, decodePoolGenes(d, m)), m);

      const x = crossoverPoolGenes(d, g, samplePoolGenes(d, rng), rng);

      assert.deepEqual(encodePoolGenes(d, decodePoolGenes(d, x)), x);
    }
    assert.ok(ids2.size > 290);

    // the neighbours of a candidate whose first book's cap is ON include ±1 grid step of its days
    const g = samplePoolGenes(d, Rng.from('a04-cap-domain-test', 5));
    const at = genes.findIndex((x) => x.name === 'cap.on');

    g[at] = 1;
    g[at + 1] = 4;

    const c = decodePoolGenes(d, g);
    const near = poolNeighbours(d, c).map((n) => (n.cap?.books[tids[0]!] as { days: number } | undefined)?.days);

    assert.ok(near.includes(grid[3]) && near.includes(grid[5]));
  });

  it('fixed cap domains (A04 arms) carry no gene and decode to their candidate', () => {
    const d0 = searchPoolDomain(t, 'off');
    const base = decodePoolGenes(d0, samplePoolGenes(d0, Rng.from('a04-cap-domain-test', 11)));

    for (const days of A04_CAP_GRID) {
      const cap = {
        version: 1 as const,
        books: Object.fromEntries(tids.map((b) => [b, { mode: 'on' as const, days }]))
      };
      const cand = canonicalCandidate({ ...base, cap });
      const d = fixedPoolDomain(cand, null, fixedCapDomain(cand.cap!));

      assert.equal(poolGenes(d).length, 0);
      assert.equal(candidateId(decodePoolGenes(d, [])), candidateId(cand));
    }
    // an OFF candidate's fixed domain is the existing one (no cap key)
    assert.ok(!('cap' in fixedPoolDomain(base)));
  });
});
