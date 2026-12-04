// The optimization interface (src/d1-emergency/domain.ts): per-book off / fixed / search modes, the conditional genes and
// their canonicalization (inactive genes never make a distinct genome), decode ⇄ encode, sampling, mutation, crossover,
// neighbours, enumeration and counts, validation (a protocol may narrow, never widen) and the domain hash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../../optimizer/rng.ts';
import { grid } from '../../d1-gdx-emergency-protection/policy.ts';
import { EmergencyConfigError, canonicalEmergency } from '../config.ts';
import {
  type EmergencyDomain,
  canReachEmergency,
  canonicalEmergencyGenes,
  crossoverEmergencyGenes,
  decodeEmergencyGenes,
  emergencyDomainCount,
  emergencyDomainErrors,
  emergencyDomainHash,
  emergencyGenes,
  emergencyNeighbours,
  encodeEmergencyGenes,
  enumerateEmergency,
  fixedDomain,
  fullSearchDomain,
  inEmergencyDomain,
  mutateEmergencyGenes,
  sampleEmergencyGenes
} from '../domain.ts';

const AND = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;
const gdxFull = fullSearchDomain(['D1:GDX'], true);
const both = fullSearchDomain();

test('genes of a full searchable book: on, family, t, n, r with the grid level counts', () => {
  assert.deepEqual(
    emergencyGenes(gdxFull).map((g) => [g.book, g.name, g.levels, g.kind]),
    [
      ['D1:GDX', 'on', 2, 'categorical'],
      ['D1:GDX', 'family', 5, 'categorical'],
      ['D1:GDX', 't', 13, 'ordinal'],
      ['D1:GDX', 'n', 10, 'ordinal'],
      ['D1:GDX', 'r', 15, 'ordinal']
    ]
  );
  assert.equal(emergencyGenes(both).length, 10);
  assert.equal(emergencyGenes(fixedDomain({ version: 1, books: { 'D1:GDX': AND } })).length, 0);
});

test('enumeration of a full book = OFF + the 4,238 sealed policies, decode ⇄ encode the identity', () => {
  const all = enumerateEmergency(gdxFull);
  const keys = new Set(all.map((c) => JSON.stringify(c)));

  assert.equal(emergencyDomainCount(gdxFull), 4239);
  assert.equal(all.length, 4239);
  assert.equal(keys.size, 4239);
  assert.ok(keys.has('null'));
  for (const r of grid().filter((x) => x.policy))
    assert.ok(keys.has(JSON.stringify(canonicalEmergency({ version: 1, books: { 'D1:GDX': r.policy } }))));
  for (const c of all) assert.deepEqual(decodeEmergencyGenes(gdxFull, encodeEmergencyGenes(gdxFull, c)), c);
  assert.equal(emergencyDomainCount(both), 4239 * 4239);
  assert.throws(() => enumerateEmergency(both), /configurations/);
});

test('inactive genes are canonical: OFF books, n outside STAB/AND/OR, r outside REC/AND/OR', () => {
  // [on, family, t, n, r]: families NONE, STAB, REC, AND, OR
  assert.deepEqual(canonicalEmergencyGenes(gdxFull, [0, 3, 5, 4, 7]), [0, 0, 0, 0, 0]);
  assert.deepEqual(canonicalEmergencyGenes(gdxFull, [1, 0, 5, 4, 7]), [1, 0, 5, 0, 0]); // NONE
  assert.deepEqual(canonicalEmergencyGenes(gdxFull, [1, 1, 5, 4, 7]), [1, 1, 5, 4, 0]); // STAB
  assert.deepEqual(canonicalEmergencyGenes(gdxFull, [1, 2, 5, 4, 7]), [1, 2, 5, 0, 7]); // REC
  assert.deepEqual(canonicalEmergencyGenes(gdxFull, [1, 3, 5, 4, 7]), [1, 3, 5, 4, 7]); // AND
  // genomes differing only in inactive genes decode to the same configuration (no distinct evaluation)
  assert.deepEqual(decodeEmergencyGenes(gdxFull, [1, 2, 5, 9, 7]), decodeEmergencyGenes(gdxFull, [1, 2, 5, 0, 7]));
  assert.equal(decodeEmergencyGenes(gdxFull, [0, 4, 12, 9, 14]), null);
  assert.throws(() => decodeEmergencyGenes(gdxFull, [1, 5, 0, 0, 0]), /outside/);
  assert.throws(() => decodeEmergencyGenes(gdxFull, [1, 1, 0, 0]), /genes/);
});

test('sampling, mutation and crossover stay canonical and inside the domain (deterministic seeds)', () => {
  const rng = Rng.from('d1-emergency', 'domain-test');
  let prev = sampleEmergencyGenes(both, rng);
  let on = 0;

  for (let i = 0; i < 3000; i++) {
    const a = sampleEmergencyGenes(both, rng);
    const m = mutateEmergencyGenes(both, a, rng, 0.3);
    const x = crossoverEmergencyGenes(both, a, prev, rng);

    for (const g of [a, m, x]) {
      assert.deepEqual(canonicalEmergencyGenes(both, g), g);

      const c = decodeEmergencyGenes(both, g);

      assert.ok(inEmergencyDomain(both, c));
      assert.deepEqual(encodeEmergencyGenes(both, c), g);
      if (c) on++;
    }
    prev = m;
  }
  assert.ok(on > 3000, 'policies are drawn ON as well as OFF');
  // determinism
  const r1 = Rng.from('x');
  const r2 = Rng.from('x');

  assert.deepEqual(sampleEmergencyGenes(both, r1), sampleEmergencyGenes(both, r2));
});

test('fixed policies never mutate and are never disabled; off books carry nothing', () => {
  const d: EmergencyDomain = {
    version: 1,
    books: { 'D1:GDX': { mode: 'fixed', policy: AND }, 'D1:VGT': { mode: 'off' } }
  };
  const rng = Rng.from('fixed');

  assert.deepEqual(emergencyGenes(d), []);
  assert.deepEqual(decodeEmergencyGenes(d, []), { version: 1, books: { 'D1:GDX': AND } });
  assert.deepEqual(mutateEmergencyGenes(d, [], rng, 1), []);
  assert.deepEqual(encodeEmergencyGenes(d, { version: 1, books: { 'D1:GDX': AND } }), []);
  assert.throws(() => encodeEmergencyGenes(d, null), EmergencyConfigError);
  assert.throws(
    () => encodeEmergencyGenes(d, { version: 1, books: { 'D1:GDX': { ...AND, tBps: 1000 } } }),
    EmergencyConfigError
  );
  assert.throws(
    () => encodeEmergencyGenes(d, { version: 1, books: { 'D1:GDX': AND, 'D1:VGT': AND } }),
    EmergencyConfigError
  );
  assert.equal(emergencyDomainCount(d), 1);
  assert.ok(canReachEmergency(d));
  assert.ok(!canReachEmergency({ version: 1, books: { 'D1:GDX': { mode: 'off' } } }));
});

test('a narrowed domain (only the approved AND policy, optionally OFF) has exactly its configurations', () => {
  const only: EmergencyDomain = {
    version: 1,
    books: {
      'D1:GDX': {
        mode: 'search',
        families: ['AND'],
        tBps: { min: 975, max: 975, step: 25 },
        n: { min: 1, max: 1, step: 1 },
        rBps: { min: 100, max: 100, step: 50 }
      }
    }
  };

  assert.equal(emergencyDomainCount(only), 1);
  assert.deepEqual(enumerateEmergency(only), [{ version: 1, books: { 'D1:GDX': AND } }]);

  const withOff = { ...only, books: { 'D1:GDX': { ...only.books['D1:GDX']!, allowOff: true } } } as EmergencyDomain;

  assert.equal(emergencyDomainCount(withOff), 2);
  assert.deepEqual(enumerateEmergency(withOff), [null, { version: 1, books: { 'D1:GDX': AND } }]);
  assert.ok(!inEmergencyDomain(only, { version: 1, books: { 'D1:GDX': { ...AND, tBps: 950 } } }));
});

test('domain validation: ranges inside the supported domain and on its grid, used parameters only', () => {
  const s = (m: Record<string, unknown>) => ({
    version: 1,
    books: {
      'D1:GDX': {
        mode: 'search',
        families: ['AND'],
        tBps: { min: 700, max: 1000, step: 25 },
        n: { min: 1, max: 10, step: 1 },
        rBps: { min: 100, max: 800, step: 50 },
        ...m
      }
    }
  });
  const cases: [unknown, string][] = [
    [s({ tBps: { min: 675, max: 1000, step: 25 } }), 'must lie inside'],
    [s({ tBps: { min: 700, max: 1050, step: 25 } }), 'must lie inside'],
    [s({ tBps: { min: 710, max: 960, step: 25 } }), 'not on the supported grid'],
    [s({ tBps: { min: 700, max: 1000, step: 30 } }), 'positive multiple of 25'],
    [s({ tBps: { min: 700, max: 990, step: 50 } }), 'multiple of step'],
    [s({ families: ['AND', 'XOR'] }), 'unknown family'],
    [s({ families: [] }), 'non-empty'],
    [s({ families: ['NONE'] }), 'n is given but no family'],
    [
      {
        version: 1,
        books: { 'D1:GDX': { mode: 'search', families: ['REC'], tBps: { min: 700, max: 1000, step: 25 } } }
      },
      'rBps must be'
    ],
    [{ version: 1, books: { 'D1:GDX': { mode: 'sometimes' } } }, 'unknown mode'],
    [
      { version: 1, books: { 'D1:GDX': { mode: 'fixed', policy: { ...AND, tBps: 990 } } } },
      'outside the supported domain'
    ],
    [{ version: 1, books: { 'G:GDX': { mode: 'off' } } }, 'is not a D1 book'],
    [{ version: 3, books: {} }, 'version 3'],
    [{ version: 1, books: {}, x: 1 }, 'unknown key']
  ];

  for (const [d, want] of cases) {
    const e = emergencyDomainErrors(d);

    assert.ok(
      e.some((m) => m.includes(want)),
      `${JSON.stringify(d)}: ${JSON.stringify(e)} lacks "${want}"`
    );
  }
  assert.deepEqual(emergencyDomainErrors(both), []);
});

test('neighbours: ±1 step of the active ordinal parameters, alone and jointly, inside the domain', () => {
  const nb = emergencyNeighbours(gdxFull, { version: 1, books: { 'D1:GDX': AND } });

  // t 975 → 950 / 1000; n 1 → 2; r 100 → 150: 4 single moves; (3 × 2 × 2 − 1 − 4) = 7 joint moves
  assert.equal(nb.single.length, 4);
  assert.equal(nb.joint.length, 7);
  for (const c of [...nb.single, ...nb.joint]) {
    assert.ok(inEmergencyDomain(gdxFull, c));
    assert.equal(c.books['D1:GDX']!.family, 'AND');
  }

  const rec = emergencyNeighbours(gdxFull, {
    version: 1,
    books: { 'D1:GDX': { family: 'REC', tBps: 700, rBps: 800 } }
  });

  assert.deepEqual(rec.single.map((c) => [c.books['D1:GDX']!.tBps, c.books['D1:GDX']!.rBps]).sort(), [
    [700, 750],
    [725, 800]
  ]);
  assert.deepEqual(emergencyNeighbours(gdxFull, null), { single: [], joint: [] });
});

test('the domain hash is canonical (family order, off books) and distinguishes different domains', () => {
  const a: EmergencyDomain = {
    version: 1,
    books: {
      'D1:GDX': {
        mode: 'search',
        families: ['OR', 'AND'],
        tBps: { min: 700, max: 800, step: 25 },
        n: { min: 1, max: 3, step: 1 },
        rBps: { min: 100, max: 200, step: 50 }
      },
      'D1:VGT': { mode: 'off' }
    }
  };
  const b: EmergencyDomain = {
    version: 1,
    books: {
      'D1:GDX': {
        mode: 'search',
        families: ['AND', 'OR'],
        tBps: { min: 700, max: 800, step: 25 },
        n: { min: 1, max: 3, step: 1 },
        rBps: { min: 100, max: 200, step: 50 }
      }
    }
  };

  assert.equal(emergencyDomainHash(a), emergencyDomainHash(b));
  assert.notEqual(emergencyDomainHash(a), emergencyDomainHash(both));
  assert.notEqual(
    emergencyDomainHash(fullSearchDomain(['D1:GDX'], true)),
    emergencyDomainHash(fullSearchDomain(['D1:GDX'], false))
  );
});
