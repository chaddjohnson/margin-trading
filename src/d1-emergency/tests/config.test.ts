// The versioned per-book configuration (src/d1-emergency/config.ts): fail-closed validation, canonical form, OFF, the
// em1- identity and the archive-key suffix, the supported domain = the sealed grid, and the lossless mapping of the
// adopted N/emergency overlay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grid } from '../../d1-gdx-emergency-protection/policy.ts';
import { canonicalOverlay } from '../../gdx-emergency-overlay/overlay.ts';
import { nEmergencyOverlay } from '../../gdx-emergency-overlay/portfolio.ts';
import {
  EMERGENCY_DOMAIN_V1,
  EmergencyConfigError,
  canonicalEmergency,
  emergencyErrors,
  emergencyId,
  emergencyJson,
  emergencyKeySuffix,
  emergencyLabel,
  policyDomainErrors
} from '../config.ts';
import { emergencyOfOverlay, overlayOfEmergency } from '../overlay.ts';

const AND = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;

test('OFF: absent, null and an empty book set are OFF; the identity and the key are the legacy ones', () => {
  for (const x of [undefined, null, { version: 1, books: {} }, { version: 1, books: { 'D1:GDX': undefined } }]) {
    assert.equal(canonicalEmergency(x), null);
    assert.equal(emergencyKeySuffix(x), '');
    assert.equal(emergencyId('rc1-0123456789abcdef', x), 'rc1-0123456789abcdef');
    assert.equal(emergencyJson(x), 'OFF');
    assert.equal(emergencyLabel(x), 'OFF');
  }
});

test('canonical form: active parameters only, books in the fixed order, key order independent of the input', () => {
  const c = canonicalEmergency({
    books: { 'D1:VGT': { rBps: 200, family: 'REC', tBps: 800 }, 'D1:GDX': { n: 3, family: 'STAB', tBps: 700 } },
    version: 1
  });

  assert.equal(
    JSON.stringify(c),
    '{"version":1,"books":{"D1:GDX":{"family":"STAB","tBps":700,"n":3},"D1:VGT":{"family":"REC","tBps":800,"rBps":200}}}'
  );
  assert.equal(
    emergencyId('x', c),
    emergencyId('x', {
      version: 1,
      books: { 'D1:GDX': { family: 'STAB', n: 3, tBps: 700 }, 'D1:VGT': { tBps: 800, family: 'REC', rBps: 200 } }
    })
  );
  assert.equal(emergencyLabel(c), 'D1:GDX=E-T0700-STAB-n03 D1:VGT=E-T0800-REC-r0200');
  assert.equal(emergencyKeySuffix(c), `|em1:${JSON.stringify(c)}`);
});

test('fail closed: every malformed, off-domain or inapplicable input is refused with an explanation', () => {
  const cases: [unknown, string][] = [
    [42, 'must be an object'],
    [{ version: 1, books: {}, extra: 1 }, 'unknown key "extra"'],
    [{ version: 2, books: {} }, 'version 2 is not supported'],
    [{ version: 1, books: [] }, 'books must be an object'],
    [{ version: 1, books: { 'G:VGT': AND } }, 'is not a D1 book'],
    [{ version: 1, books: { 'D1:QQQ': AND } }, 'is not a D1 book'],
    [{ version: 1, books: { 'D1:GDX': null } }, 'the policy must be an object'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, family: 'XOR' } } }, 'unknown family'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, tBps: 990 } } }, 'outside the supported domain'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, tBps: 1025 } } }, 'outside the supported domain'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, tBps: 675 } } }, 'outside the supported domain'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, tBps: 975.5 } } }, 'tBps must be an integer'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, n: 11 } } }, 'n 11 is outside'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, n: 0 } } }, 'n must be a positive integer'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, n: 1.5 } } }, 'n must be a positive integer'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, rBps: 125 } } }, 'rBps 125 is outside'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, rBps: 850 } } }, 'rBps 850 is outside'],
    [{ version: 1, books: { 'D1:GDX': { family: 'REC', tBps: 800, rBps: 200, n: 2 } } }, 'n is not a parameter of REC'],
    [
      { version: 1, books: { 'D1:GDX': { family: 'STAB', tBps: 800, n: 2, rBps: 200 } } },
      'rBps is not a parameter of STAB'
    ],
    [{ version: 1, books: { 'D1:GDX': { family: 'NONE', tBps: 800, n: 1 } } }, 'n is not a parameter of NONE'],
    [{ version: 1, books: { 'D1:GDX': { family: 'AND', tBps: 800, n: 1 } } }, 'rBps must be a positive integer'],
    [{ version: 1, books: { 'D1:GDX': { family: 'OR', tBps: 800, rBps: 100 } } }, 'n must be a positive integer'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, extra: 1 } } }, 'unknown key extra'],
    [{ version: 1, books: { 'D1:GDX': { ...AND, tBps: '975' } } }, 'tBps must be an integer']
  ];

  for (const [x, want] of cases) {
    const e = emergencyErrors(x);

    assert.ok(
      e.some((m) => m.includes(want)),
      `${JSON.stringify(x)}: ${JSON.stringify(e)} lacks "${want}"`
    );
    assert.throws(() => canonicalEmergency(x), EmergencyConfigError);
    assert.throws(() => emergencyKeySuffix(x), EmergencyConfigError);
    assert.throws(() => emergencyId('x', x), EmergencyConfigError);
  }
});

test('the supported domain is exactly the sealed study grid (4,238 policies), every one valid and distinct', () => {
  const rows = grid().filter((r) => r.policy);
  const ids = new Set<string>();

  assert.equal(rows.length, 4238);
  assert.deepEqual(
    EMERGENCY_DOMAIN_V1.tBps,
    Array.from({ length: 13 }, (_, i) => 700 + 25 * i)
  );
  assert.deepEqual(
    EMERGENCY_DOMAIN_V1.n,
    Array.from({ length: 10 }, (_, i) => i + 1)
  );
  assert.deepEqual(
    EMERGENCY_DOMAIN_V1.rBps,
    Array.from({ length: 15 }, (_, i) => 100 + 50 * i)
  );
  for (const r of rows) {
    assert.deepEqual(policyDomainErrors(r.policy), []);
    for (const b of ['D1:GDX', 'D1:VGT']) ids.add(emergencyId('base', { version: 1, books: { [b]: r.policy } }));
  }
  assert.equal(ids.size, 2 * 4238, 'distinct effective policies have distinct identities');
});

test('the adopted N/emergency overlay maps losslessly to the generic configuration and back (all 4,238 policies)', () => {
  const ov = nEmergencyOverlay();
  const g = emergencyOfOverlay(ov);

  assert.deepEqual(g, { version: 1, books: { 'D1:GDX': AND } });
  assert.deepEqual(overlayOfEmergency(g), canonicalOverlay(ov));
  assert.equal(emergencyOfOverlay(null), null);
  assert.equal(overlayOfEmergency(null), null);
  for (const r of grid().filter((x) => x.policy)) {
    const o = canonicalOverlay({
      kind: 'd1-gdx-emergency-principal-loss',
      version: 1,
      book: 'D1:GDX',
      policy: r.policy
    });

    assert.deepEqual(overlayOfEmergency(emergencyOfOverlay(o)), o);
  }
  assert.throws(() => overlayOfEmergency({ version: 1, books: { 'D1:VGT': AND } }), EmergencyConfigError);
  assert.throws(
    () => overlayOfEmergency({ version: 1, books: { 'D1:GDX': AND, 'D1:VGT': AND } }),
    EmergencyConfigError
  );
});
