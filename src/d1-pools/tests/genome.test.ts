// GPU Phase 12: the pool topology, candidate and genome interfaces (src/d1-pools/topology.ts, config.ts, genome.ts) and
// the Phase 11 emergency layer's explicit book lists (src/d1-emergency/config.ts, domain.ts): validation (fail closed),
// canonical forms, identities, conditional genes, decode ⇄ encode, sampling / mutation / crossover canonical, neighbours
// inside the domain, counts, and every legacy (two-book) identity, hash and genome unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng, deriveSeed } from '../../optimizer/rng.ts';
import {
  D1_BOOKS,
  canonicalEmergency,
  emergencyId,
  emergencyJson,
  emergencyKeySuffix,
  emergencyLabel
} from '../../d1-emergency/config.ts';
import {
  canonicalEmergencyGenes,
  crossoverEmergencyGenes,
  decodeEmergencyGenes,
  emergencyDomainCount,
  emergencyDomainHash,
  emergencyGenes,
  fullSearchDomain,
  mutateEmergencyGenes,
  sampleEmergencyGenes
} from '../../d1-emergency/domain.ts';
import { PoolTopologyError, canonicalTopology, topologyId, topologyOf } from '../topology.ts';
import { PoolConfigError, canonicalCandidate, candidateId, poolEvalKey, poolOptionsErrors } from '../config.ts';
import {
  PoolDomainError,
  canonicalPoolDomain,
  crossoverPoolGenes,
  decodePoolGenes,
  encodePoolGenes,
  fixedPoolDomain,
  inPoolDomain,
  mutatePoolGenes,
  poolDomainCount,
  poolDomainHash,
  poolGenes,
  poolNeighbours,
  samplePoolGenes
} from '../genome.ts';
import { searchPoolDomain, randomPoolSubjects } from '../../gpu-phase12/poolSubjects.ts';

const t5 = topologyOf(['AAA', 'BBB', 'CCC', 'DDD', 'EEE']);

test('topology: canonical, identities, and every malformed shape refused', () => {
  assert.deepEqual(t5.tieOrder, ['D1:AAA', 'D1:BBB', 'D1:CCC', 'D1:DDD', 'D1:EEE']);
  assert.match(topologyId(t5), /^tp1-[0-9a-f]{16}$/);
  assert.notEqual(topologyId(topologyOf(['AAA', 'BBB'], ['BBB', 'AAA'])), topologyId(topologyOf(['AAA', 'BBB'])));
  assert.notEqual(topologyId(topologyOf(['BBB', 'AAA'])), topologyId(topologyOf(['AAA', 'BBB'])));
  for (const bad of [
    null,
    { version: 2, books: [{ id: 'D1:A', symbol: 'A' }] },
    { version: 1, books: [] },
    { version: 1, books: ['A', 'B', 'C', 'D', 'E', 'F'].map((s) => ({ id: `D1:${s}`, symbol: s })) },
    { version: 1, books: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((s) => ({ id: `D1:${s}`, symbol: s })) },
    {
      version: 1,
      books: [
        { id: 'D1:A', symbol: 'A' },
        { id: 'D1:A', symbol: 'A' }
      ]
    },
    { version: 1, books: [{ id: 'G:A', symbol: 'A' }] },
    { version: 1, books: [{ id: 'D1:a', symbol: 'a' }] },
    { version: 1, books: [{ id: 'D1:A', symbol: 'A', extra: 1 }] },
    { version: 1, books: [{ id: 'D1:A', symbol: 'A' }], tieOrder: ['D1:B'] },
    {
      version: 1,
      books: [
        { id: 'D1:A', symbol: 'A' },
        { id: 'D1:B', symbol: 'B' }
      ],
      tieOrder: ['D1:A', 'D1:A']
    }
  ])
    assert.throws(() => canonicalTopology(bad), PoolTopologyError, JSON.stringify(bad));
});

test('candidate: validation, canonical form, key and the options refusals', () => {
  const [s] = randomPoolSubjects(t5, 1, 'P12-GEN', 'mixed');
  const c = s!.cand;

  assert.deepEqual(canonicalCandidate(JSON.parse(JSON.stringify(c))), c);
  assert.match(
    poolEvalKey('D24', c, {}),
    /^D1POOL\|D24\|tp1-[0-9a-f]{16}\|c5\|r0\.11\|sstop\|sl0\|armharmonized\|ff-\|en11111\|ws0\|bo\|bd\|dp1-[0-9a-f]{16}$/
  );
  for (const bad of [
    { ...c, extra: 1 },
    { ...c, d1: { ...c.d1, 'D1:ZZZ': c.d1['D1:AAA'] } },
    { ...c, d1: { ...c.d1, 'D1:AAA': { ...c.d1['D1:AAA']!, tickWindowSize: 301 } } },
    { ...c, d1: { ...c.d1, 'D1:AAA': { ...c.d1['D1:AAA']!, pullback: 1.5 } } },
    { ...c, controls: { 'D1:AAA': { protectiveStop: { mode: 'on', stopDistanceTenths: 0 } } } },
    { ...c, controls: { 'G:AAA': {} } },
    { ...c, emergency: { version: 1, books: { 'D1:AAA': { family: 'AND', tBps: 960, n: 1, rBps: 100 } } } },
    { ...c, emergency: { version: 1, books: { 'D1:AAA': { family: 'STAB', tBps: 975, n: 1, rBps: 100 } } } },
    { ...c, emergency: { version: 1, books: { 'G:AAA': { family: 'NONE', tBps: 700 } } } }
  ])
    assert.throws(() => canonicalCandidate(bad), PoolConfigError);
  assert.ok(poolOptionsErrors({ tieOrder: ['D1:AAA'] }, t5).length > 0);
  assert.ok(poolOptionsErrors({ enabled: Object.fromEntries(t5.books.map((b) => [b.id, false])) }, t5).length > 0);
  assert.ok(poolOptionsErrors({ friction: { costBps: 10, bogus: 1 } }, t5).length > 0);
  assert.equal(poolOptionsErrors({ enabled: { 'D1:AAA': false }, wholeShares: true, d1Arm: 'native' }, t5).length, 0);
});

test('genome: decode ⇄ encode, canonical sampling / mutation / crossover, neighbours inside the domain', () => {
  for (const mode of ['off', 'mixed', 'all', 'first', 'fixedN'] as const) {
    const d = searchPoolDomain(t5, mode);
    const rng = new Rng(deriveSeed('p12-genome-test', 7));
    const seen = new Set<string>();

    for (let i = 0; i < 200; i++) {
      const g = samplePoolGenes(d, rng);
      const c = decodePoolGenes(d, g);

      assert.deepEqual(encodePoolGenes(d, c), g);
      assert.ok(inPoolDomain(d, c));
      seen.add(candidateId(c));

      const m = mutatePoolGenes(d, g, rng, 0.2);

      assert.deepEqual(encodePoolGenes(d, decodePoolGenes(d, m)), m);

      const x = crossoverPoolGenes(d, g, m, rng);

      assert.deepEqual(encodePoolGenes(d, decodePoolGenes(d, x)), x);
      if (i < 5) for (const n of poolNeighbours(d, c)) assert.ok(inPoolDomain(d, n));
    }
    assert.ok(seen.size > 190, `${mode}: ${seen.size} distinct`);
  }
});

test('genome: inactive genes canonicalize; fixed books never change; OFF books carry no emergency gene', () => {
  const d = searchPoolDomain(t5, 'off');
  const genes = poolGenes(d);

  assert.equal(genes.length, 5 * (3 + 8 + 6));

  const rng = new Rng(deriveSeed('p12-genome-test', 11));
  let checked = 0;

  for (let i = 0; i < 300; i++) {
    const g = samplePoolGenes(d, rng);
    const c = decodePoolGenes(d, g);

    for (const b of t5.books) {
      const k = c.controls?.[b.id];
      const fam = !k?.protectiveStop
        ? 'A'
        : k.hold?.mode === 'disabled'
          ? 'C'
          : k.hold?.mode === 'adaptive'
            ? 'D'
            : 'B';
      const at = genes.findIndex((x) => x.book === b.id && x.name === 'ctl.d');

      if (fam === 'A') {
        assert.equal(g[at], 0); // the stop distance gene is inactive and canonical
        checked++;
      }
    }
  }
  assert.ok(checked > 50);

  const [s] = randomPoolSubjects(t5, 1, 'P12-GEN-F', 'off');
  const fixed = fixedPoolDomain(
    s!.cand,
    fullSearchDomain(
      t5.books.map((b) => b.id),
      true
    )
  );
  const fr = new Rng(deriveSeed('p12-genome-test', 3));

  assert.equal(poolGenes(fixed).filter((x) => !x.name.startsWith('em.')).length, 0);
  for (let i = 0; i < 50; i++) {
    const c = decodePoolGenes(fixed, samplePoolGenes(fixed, fr));

    assert.deepEqual(c.d1, s!.cand.d1);
    assert.deepEqual(c.controls, s!.cand.controls);
  }
  assert.ok(
    poolDomainCount(fixed) ===
      Math.pow(1 + 5 * 13 * (1 + 10 + 15) + 0, 0) *
        emergencyDomainCount(
          fullSearchDomain(
            t5.books.map((b) => b.id),
            true
          ),
          t5.books.map((b) => b.id)
        )
  );
  assert.throws(
    () =>
      encodePoolGenes(fixed, {
        ...s!.cand,
        d1: { ...s!.cand.d1, 'D1:AAA': { ...s!.cand.d1['D1:AAA']!, pullback: s!.cand.d1['D1:AAA']!.pullback + 1 } }
      }),
    PoolDomainError
  );
  assert.notEqual(poolDomainHash(fixed), poolDomainHash(searchPoolDomain(t5, 'mixed')));
  assert.deepEqual(canonicalPoolDomain(JSON.parse(JSON.stringify(fixed))), fixed);
});

test('the Phase 11 emergency layer with an explicit book list: legacy outputs unchanged, N books supported', () => {
  const two = {
    version: 1,
    books: {
      'D1:VGT': { family: 'OR', tBps: 900, n: 3, rBps: 200 },
      'D1:GDX': { family: 'AND', tBps: 975, n: 1, rBps: 100 }
    }
  };

  // the default list is the two engine slots: identical canonical JSON, id, key suffix, label
  assert.deepEqual(canonicalEmergency(two), canonicalEmergency(two, D1_BOOKS));
  assert.equal(emergencyJson(two), JSON.stringify(canonicalEmergency(two)));
  assert.equal(emergencyId('rc2-0123456789abcdef', two), emergencyId('rc2-0123456789abcdef', two, D1_BOOKS));
  assert.equal(emergencyKeySuffix(two), emergencyKeySuffix(two, D1_BOOKS));
  assert.equal(emergencyLabel(two), 'D1:GDX=E-T0975-AND-n01-r0100 D1:VGT=E-T0900-OR-n03-r0200');
  assert.equal(Object.keys(canonicalEmergency(two)!.books).join(), 'D1:GDX,D1:VGT');
  assert.throws(() => canonicalEmergency({ version: 1, books: { 'D1:AAA': { family: 'NONE', tBps: 700 } } }));

  const legacy = fullSearchDomain();
  const r1 = new Rng(deriveSeed('p12-genome-test', 5));
  const r2 = new Rng(deriveSeed('p12-genome-test', 5));

  assert.equal(emergencyDomainHash(legacy), emergencyDomainHash(legacy, D1_BOOKS));
  for (let i = 0; i < 50; i++) {
    const a = sampleEmergencyGenes(legacy, r1);
    const b = sampleEmergencyGenes(legacy, r2, D1_BOOKS);

    assert.deepEqual(a, b);
    assert.deepEqual(
      mutateEmergencyGenes(legacy, a, new Rng(deriveSeed('p12-genome-test', i)), 0.3),
      mutateEmergencyGenes(legacy, a, new Rng(deriveSeed('p12-genome-test', i)), 0.3, D1_BOOKS)
    );
    assert.deepEqual(
      crossoverEmergencyGenes(legacy, a, b, new Rng(deriveSeed('p12-genome-test', i))),
      crossoverEmergencyGenes(legacy, a, b, new Rng(deriveSeed('p12-genome-test', i)), D1_BOOKS)
    );
  }

  // five books: genes in the list's order, canonical, every book independent
  const ids = t5.books.map((b) => b.id);
  const d = fullSearchDomain(ids, true);
  const rng = new Rng(deriveSeed('p12-genome-test', 9));

  assert.equal(emergencyGenes(d, ids).length, 5 * 5);
  for (let i = 0; i < 100; i++) {
    const g = sampleEmergencyGenes(d, rng, ids);

    assert.deepEqual(canonicalEmergencyGenes(d, g, ids), g);

    const c = decodeEmergencyGenes(d, g, ids);

    if (c)
      assert.deepEqual(
        Object.keys(c.books),
        ids.filter((b) => c.books[b])
      );
  }
});
