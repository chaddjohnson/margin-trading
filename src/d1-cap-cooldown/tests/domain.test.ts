// The post-cap reentry cooldown's optimization interface (MSD1 A04D): domain validation (a non-OFF cooldown needs the
// book's cap domain), canonical form and hash; the genes after the cap genes, CONDITIONAL on the book's decoded cap (inactive
// at level 0 while the cap is OFF; the sessions gene inactive while the cooldown's own `on` gene is 0); decode → encode
// identity on sampled, mutated and crossed genomes; every decoded candidate valid (never a cooldown without its cap); the
// joint (cap, cooldown) count against an enumeration; neighbours; fixed domains carry no gene; a domain without a cooldown
// hashes, decodes and counts exactly as before.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Rng } from '../../optimizer/rng.ts';
import { searchPoolDomain } from '../../gpu-phase12/poolSubjects.ts';
import { topologyOf, bookIdsOf } from '../../d1-pools/topology.ts';
import { candidateErrors, candidateId } from '../../d1-pools/config.ts';
import {
  type PoolDomain,
  PoolDomainError,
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
import { A04_CAP_GRID } from '../../d1-hold-cap/domain.ts';
import {
  A04D_COOLDOWN_GRID,
  CooldownDomainError,
  canonicalCooldownDomain,
  capCooldownDomainCount,
  cooldownGenes
} from '../domain.ts';

const t3 = topologyOf(['AAA', 'BBB', 'CCC']);
const ids = bookIdsOf(t3);
const base = (): PoolDomain => searchPoolDomain(t3, 'off');

const withCd = (cap: PoolDomain['cap'], cooldown: PoolDomain['cooldown']): PoolDomain => ({
  ...base(),
  ...(cap ? { cap } : {}),
  ...(cooldown ? { cooldown } : {})
});

const CAP = {
  version: 1 as const,
  books: {
    'D1:AAA': { mode: 'search' as const, allowOff: true, days: [...A04_CAP_GRID] },
    'D1:BBB': { mode: 'fixed' as const, days: 30 },
    'D1:CCC': { mode: 'search' as const, allowOff: false, days: [5, 60] }
  }
};
const CD = {
  version: 1 as const,
  books: {
    'D1:AAA': { mode: 'search' as const, allowOff: true, sessions: [...A04D_COOLDOWN_GRID] },
    'D1:BBB': { mode: 'search' as const, allowOff: false, sessions: [10, 1, 3] },
    'D1:CCC': { mode: 'fixed' as const, sessions: 2 }
  }
};

describe('domain validation and canonical form', () => {
  it('a non-OFF cooldown needs a non-OFF cap domain; invalid grids refused', () => {
    assert.throws(() => canonicalPoolDomain(withCd(null, CD)), PoolDomainError);
    assert.throws(
      () =>
        canonicalPoolDomain(
          withCd({ version: 1, books: { 'D1:AAA': { mode: 'fixed', days: 10 } } }, CD) // BBB and CCC uncapped
        ),
      /needs the book's unconditional maximum hold/
    );
    for (const bad of [
      { version: 2, books: {} },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: false, sessions: [3] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: true, sessions: [] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'search', allowOff: true, sessions: [2, 2] } } },
      { version: 1, books: { 'D1:AAA': { mode: 'fixed', sessions: 0 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'fixed', sessions: 253 } } },
      { version: 1, books: { 'D1:ZZZ': { mode: 'fixed', sessions: 2 } } },
      { version: 1, books: { 'D1:AAA': { mode: 'fixed', sessions: 2, x: 1 } } }
    ])
      assert.throws(() => canonicalCooldownDomain(bad, ids), CooldownDomainError, JSON.stringify(bad));
    const c = canonicalPoolDomain(withCd(CAP, CD));

    assert.deepEqual(c.cooldown!.books['D1:BBB'], { mode: 'search', allowOff: false, sessions: [1, 3, 10] });
    // an all-OFF cooldown domain is no key at all
    assert.ok(!('cooldown' in canonicalPoolDomain(withCd(CAP, { version: 1, books: { 'D1:AAA': { mode: 'off' } } }))));
  });

  it('a domain without a cooldown is unchanged: canonical form, hash, genes and count', () => {
    for (const cap of [null, CAP]) {
      const d = withCd(cap, null);
      const d2 = { ...d, cooldown: null };

      assert.equal(JSON.stringify(canonicalPoolDomain(d2)), JSON.stringify(canonicalPoolDomain(d)));
      assert.equal(poolDomainHash(d2), poolDomainHash(d));
      assert.deepEqual(poolGenes(d2), poolGenes(d));
      assert.equal(poolDomainCount(d2), poolDomainCount(d));
    }
  });
});

describe('genes: conditional on the cap; decode → encode identity', () => {
  it('cooldown genes follow the cap genes; fixed books carry none', () => {
    const d = withCd(CAP, CD);
    const g = poolGenes(d);
    const names = g
      .filter((x) => x.name.startsWith('cap.') || x.name.startsWith('cd.'))
      .map((x) => `${x.book}.${x.name}`);

    assert.deepEqual(names, [
      'D1:AAA.cap.on',
      'D1:AAA.cap.days',
      'D1:CCC.cap.days',
      'D1:AAA.cd.on',
      'D1:AAA.cd.sessions',
      'D1:BBB.cd.sessions'
    ]);
    assert.deepEqual(
      cooldownGenes(CD, ids).map((x) => [x.book, x.name, x.levels]),
      [
        ['D1:AAA', 'on', 2],
        ['D1:AAA', 'sessions', 5],
        ['D1:BBB', 'sessions', 3]
      ]
    );
  });

  it('sampled, mutated and crossed genomes: canonical, valid, decode → encode identity; a cap-OFF book never carries a cooldown and its cooldown genes are 0', () => {
    const d = withCd(CAP, CD);
    const genes = poolGenes(d);
    const capOn = genes.findIndex((x) => x.book === 'D1:AAA' && x.name === 'cap.on');
    const cdOn = genes.findIndex((x) => x.book === 'D1:AAA' && x.name === 'cd.on');
    const cdS = genes.findIndex((x) => x.book === 'D1:AAA' && x.name === 'cd.sessions');
    const rng = Rng.from('a04d-cooldown-domain-test', 42);
    let capOff = 0;
    let cdOffCapOn = 0;
    let cdOnAll = 0;
    const seen = new Set<string>();

    for (let i = 0; i < 1500; i++) {
      let g = samplePoolGenes(d, rng);

      if (i % 3 === 1) g = mutatePoolGenes(d, g, rng, 0.3);
      if (i % 3 === 2) g = crossoverPoolGenes(d, g, samplePoolGenes(d, rng), rng);

      const c = decodePoolGenes(d, g);

      assert.deepEqual(candidateErrors(c), []);
      assert.deepEqual(encodePoolGenes(d, c), g);
      if (g[capOn] === 0) {
        capOff++;
        assert.equal(g[cdOn], 0);
        assert.equal(g[cdS], 0);
        assert.ok(!c.cooldown?.books['D1:AAA']);
        assert.ok(!c.cap?.books['D1:AAA']);
      } else if (g[cdOn] === 0) {
        cdOffCapOn++;
        assert.equal(g[cdS], 0);
        assert.ok(!c.cooldown?.books['D1:AAA']);
      }
      // BBB (fixed cap, searchable cooldown without OFF) and CCC (fixed cooldown) always cooled
      assert.ok(c.cooldown?.books['D1:BBB']?.mode === 'on');
      assert.deepEqual(c.cooldown?.books['D1:CCC'], { mode: 'on', sessions: 2 });
      if (c.cooldown?.books['D1:AAA']) cdOnAll++;
      seen.add(candidateId(c));
    }
    assert.ok(capOff > 200 && cdOffCapOn > 100 && cdOnAll > 300, `${capOff} ${cdOffCapOn} ${cdOnAll}`);
    // two genomes differing only in inactive cooldown genes are one genome
    const g0 = samplePoolGenes(d, Rng.from('a04d-cooldown-domain-test', 7));

    g0[capOn] = 0;

    const a = [...g0];
    const b = [...g0];

    b[cdOn] = 1;
    b[cdS] = 4;
    assert.equal(JSON.stringify(decodePoolGenes(d, a)), JSON.stringify(decodePoolGenes(d, b)));
    assert.ok(seen.size > 1000);
  });

  it('encode refuses a candidate outside the domain: a cooldown on a book whose domain is OFF, a value off the grid, a missing fixed cooldown', () => {
    const d = withCd(CAP, CD);
    const c = decodePoolGenes(d, samplePoolGenes(d, Rng.from('a04d-cooldown-domain-test', 3)));
    const capped = { ...c, cap: { version: 1, books: { ...c.cap!.books, 'D1:AAA': { mode: 'on', days: 30 } } } };

    assert.throws(
      () =>
        encodePoolGenes(d, {
          ...capped,
          cooldown: { version: 1, books: { ...capped.cooldown?.books, 'D1:AAA': { mode: 'on', sessions: 4 } } }
        }),
      /not on the grid/
    );
    assert.throws(
      () =>
        encodePoolGenes(d, {
          ...capped,
          cooldown: {
            version: 1,
            books: { 'D1:AAA': { mode: 'on', sessions: 1 }, 'D1:BBB': { mode: 'on', sessions: 1 } }
          }
        }),
      /fixed cooldown/
    );
    const noCd = withCd(CAP, null);

    assert.throws(() => encodePoolGenes(noCd, c), /no post-cap reentry cooldown/);
  });

  it('the joint (cap, cooldown) count equals an enumeration of the distinct candidates', () => {
    const fixed = fixedPoolDomain(
      decodePoolGenes(base(), samplePoolGenes(base(), Rng.from('a04d-cooldown-domain-test', 11))),
      null,
      CAP,
      CD
    );
    const genes = poolGenes(fixed);
    const n = genes.reduce((a, x) => a * x.levels, 1);
    const distinct = new Set<string>();

    for (let i = 0; i < n; i++) {
      let r = i;
      const g = genes.map((x) => {
        const v = r % x.levels;

        r = Math.floor(r / x.levels);
        return v;
      });

      distinct.add(JSON.stringify(decodePoolGenes(fixed, g)));
    }
    // AAA: cap OFF (1) + 10 days × (5 + OFF); BBB: fixed cap × 3; CCC: 2 days × fixed cooldown
    assert.equal(capCooldownDomainCount(CAP, CD, ids), (1 + 10 * 6) * 3 * 2);
    assert.equal(poolDomainCount(fixed), distinct.size);
  });

  it("neighbours: the sessions gene moves only while the book's cap and cooldown are ON", () => {
    const fixed = fixedPoolDomain(
      decodePoolGenes(base(), samplePoolGenes(base(), Rng.from('a04d-cooldown-domain-test', 12))),
      null,
      CAP,
      CD
    );
    const genes = poolGenes(fixed);
    const at = (book: string, name: string) => genes.findIndex((x) => x.book === book && x.name === name);
    const g = samplePoolGenes(fixed, Rng.from('a04d-cooldown-domain-test', 5));

    g[at('D1:AAA', 'cap.on')] = 1;
    g[at('D1:AAA', 'cd.on')] = 1;
    g[at('D1:AAA', 'cd.sessions')] = 2;

    const c = decodePoolGenes(fixed, g);
    const moved = poolNeighbours(fixed, c).filter(
      (x) => x.cooldown?.books['D1:AAA']?.mode === 'on' && JSON.stringify(x.cap) === JSON.stringify(c.cap)
    );

    assert.deepEqual(
      moved
        .filter((x) => JSON.stringify(x.cooldown!.books['D1:BBB']) === JSON.stringify(c.cooldown!.books['D1:BBB']))
        .map((x) => (x.cooldown!.books['D1:AAA'] as { sessions: number }).sessions)
        .sort((u, v) => u - v),
      [2, 5]
    );
    const off = [...g];

    off[at('D1:AAA', 'cap.on')] = 0;

    const c2 = decodePoolGenes(fixed, encodePoolGenes(fixed, decodePoolGenes(fixed, off)));

    assert.ok(!c2.cooldown?.books['D1:AAA']);
    assert.ok(
      poolNeighbours(fixed, c2).every((x) => !x.cooldown?.books['D1:AAA'] || x.cap?.books['D1:AAA']?.mode === 'on')
    );
  });
});
