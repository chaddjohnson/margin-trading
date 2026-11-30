// RC 3 configuration: validation (shape, units, version, method parameters), canonical form (defaults and inert settings
// dropped; RC 2-expressible configurations keep RC 2's canonical form, identity and evaluation key byte for byte), distinct
// identities for distinct behaviour. No market data is read.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Quad } from '../../vg-d1-growth-joint/space.ts';
import { d1Placeholder } from '../../vg-d1-growth-joint/space.ts';
import { placeholder } from '../../vg-lifecycle-matched-optimization/config.ts';
import { canonicalConfig2, riskEvalKey2, riskId2, type RiskConfig2 } from '../../d1-risk-controls-rc2/config.ts';
import {
  type RiskConfig3,
  canonicalConfig3,
  configErrors3,
  parseRiskConfig3,
  resolve3,
  riskEvalKey3,
  riskId3,
  usesRc3
} from '../config.ts';

const quad: Quad = { d1: { GDX: { ...d1Placeholder, maximumHoldDays: 13 }, VGT: { ...d1Placeholder, maximumHoldDays: 15 } }, g: { GDX: placeholder, VGT: placeholder }, first: 'D1' };
const nOrigControls: RiskConfig2 = {
  version: 1,
  books: {
    'D1:GDX': {
      protectiveStop: { mode: 'on', stopDistanceTenths: 159 },
      hold: { mode: 'adaptive', extendedHoldDays: 28, progressTenths: 70 },
      declineGate: { mode: 'on', losses: 3, recoveryTenths: 700, maxBlockSessions: 60 }
    },
    'D1:VGT': { protectiveStop: { mode: 'on', stopDistanceTenths: 120 } }
  }
};
const A1 = { mode: 'on', lossTenths: 50, declineTenths: 60, lookbackSessions: 2, reference: 'clamp' } as const;

describe('RC 3 configuration', () => {
  it('RC 2-expressible configurations keep RC 2’s canonical form, identity and evaluation key byte for byte', () => {
    for (const c of [null, nOrigControls, { version: 2, books: { 'D1:VGT': { protectiveStop: { mode: 'on', stopDistanceTenths: 80, activation: 'entry-day' } } } } as RiskConfig2]) {
      assert.deepEqual(canonicalConfig3(c), canonicalConfig2(c));
      assert.equal(riskId3(quad, c), riskId2(quad, c));
      assert.equal(riskEvalKey3('D24', quad, {}, c), riskEvalKey2('D24', quad, {}, c));
      // explicit OFF RC 3 controls (version 3) are RC 2 as well
      const off: RiskConfig3 = { version: 3, books: { 'D1:GDX': { ...(c?.books['D1:GDX'] ?? {}), declineExit: { mode: 'off' }, earlyStop: { mode: 'off' }, reentry: { mode: 'off' } } } };

      if (c) off.books['D1:VGT'] = c.books['D1:VGT'];
      assert.equal(usesRc3(off), false);
      assert.equal(riskId3(quad, off), riskId2(quad, c));
    }
  });

  it('an RC 3 control gives a versioned rc3 identity and key; distinct settings give distinct identities', () => {
    const a: RiskConfig3 = { version: 3, books: { ...nOrigControls.books, 'D1:GDX': { ...nOrigControls.books['D1:GDX'], declineExit: A1 } } };
    const b: RiskConfig3 = { version: 3, books: { ...nOrigControls.books, 'D1:GDX': { ...nOrigControls.books['D1:GDX'], declineExit: { ...A1, declineTenths: 61 } } } };

    assert.match(riskId3(quad, a), /^rc3-[0-9a-f]{16}$/);
    assert.notEqual(riskId3(quad, a), riskId3(quad, b));
    assert.match(riskEvalKey3('D24', quad, {}, a), /\|rc3:\{"version":3/);
    assert.equal(canonicalConfig3(a)!.version, 3);
    // the RC 1 / RC 2 controls survive canonically next to the RC 3 one
    assert.deepEqual(canonicalConfig3(a)!.books['D1:GDX']!.declineGate, nOrigControls.books['D1:GDX']!.declineGate);
  });

  it('validation refuses unknown keys, out-of-range values, unknown methods, RC 3 keys in a version 1/2 configuration and method-foreign parameters', () => {
    const bad = (books: unknown, version = 3) => configErrors3({ version, books });

    assert.ok(bad({ 'D1:GDX': { declineExit: { ...A1, lossTenths: 0 } } }).length);
    assert.ok(bad({ 'D1:GDX': { declineExit: { ...A1, lookbackSessions: 21 } } }).length);
    assert.ok(bad({ 'D1:GDX': { declineExit: { ...A1, reference: 'pre' } } }).length);
    assert.ok(bad({ 'D1:GDX': { declineExit: { ...A1, activation: 'same-day' } } }).length);
    assert.ok(bad({ 'D1:GDX': { earlyStop: { mode: 'on', stopTenths: 50 } } }).length);
    assert.ok(bad({ 'D1:GDX': { reentry: { mode: 'on', severityTenths: 20, method: 'lower' } } }).length);
    assert.ok(bad({ 'D1:GDX': { reentry: { mode: 'on', severityTenths: 20, method: 'cooldown', cooldownSessions: 5, maxSessions: 10 } } }).length);
    assert.ok(bad({ 'D1:GDX': { reentry: { mode: 'on', severityTenths: 20, method: 'sma', smaSessions: 10, reboundTenths: 30 } } }).length);
    assert.ok(bad({ 'D1:GDX': { reentry: { mode: 'on', severityTenths: 20, method: 'adaptive', deeperTenths: 30 } } }).length);
    assert.ok(bad({ 'D1:GDX': { declineExit: A1 } }, 2).length);
    assert.ok(bad({ 'G:VGT': { declineExit: A1 } }).length);
    assert.ok(bad({ 'D1:GDX': { declineExit: A1, extra: 1 } }).length);
    assert.deepEqual(bad({ 'D1:GDX': { declineExit: A1, reentry: { mode: 'on', severityTenths: 5, method: 'adaptive', deeperTenths: 30, reboundTenths: 30, maxSessions: 60 } } }), []);
  });

  it('canonicalization: an early stop no tighter than an always-on protective stop of equal or broader activation is inert; a tighter one or an extra entry-day activation is not', () => {
    const withEarly = (stopTenths: number, early: 'entry-day' | undefined, prot: 'entry-day' | undefined): RiskConfig3 => ({
      version: 3,
      books: { 'D1:VGT': { protectiveStop: { mode: 'on', stopDistanceTenths: 120, ...(prot ? { activation: prot } : {}) }, earlyStop: { mode: 'on', stopTenths, sessions: 3, ...(early ? { activation: early } : {}) } } }
    });

    assert.equal(usesRc3(withEarly(120, undefined, undefined)), false); // as tight: inert
    assert.equal(usesRc3(withEarly(150, undefined, undefined)), false); // broader: inert
    assert.equal(usesRc3(withEarly(150, 'entry-day', 'entry-day')), false); // entry-day covered by an entry-day protective
    assert.equal(usesRc3(withEarly(150, 'entry-day', undefined)), true); // adds an entry-day stop the protective lacks
    assert.equal(usesRc3(withEarly(119, undefined, undefined)), true); // tighter
    // without a protective stop the early stop always acts
    assert.equal(usesRc3({ version: 3, books: { 'D1:VGT': { earlyStop: { mode: 'on', stopTenths: 300, sessions: 1 } } } }), true);
  });

  it('canonicalization: a full-window decline exit drops its (inert) entry-day activation; next-session is the dropped default', () => {
    const full = parseRiskConfig3({ version: 3, books: { 'D1:GDX': { declineExit: { ...A1, reference: 'full', activation: 'entry-day' } } } });
    const ns = parseRiskConfig3({ version: 3, books: { 'D1:GDX': { declineExit: { ...A1, reference: 'full', activation: 'next-session' } } } });
    const clampEd = parseRiskConfig3({ version: 3, books: { 'D1:GDX': { declineExit: { ...A1, activation: 'entry-day' } } } });

    assert.deepEqual(full, ns);
    assert.equal(JSON.stringify(full).includes('activation'), false);
    assert.equal(clampEd!.books['D1:GDX']!.declineExit!.mode === 'on' && clampEd!.books['D1:GDX']!.declineExit!.activation, 'entry-day');
  });

  it('resolve3 exposes exactly the active parameters of each method', () => {
    const r = resolve3({ reentry: { mode: 'on', severityTenths: 20, method: 'cooldown', cooldownSessions: 4 } });

    assert.deepEqual(r.reentry, { severity: 20, method: 'cooldown', deeper: null, rebound: null, upCloses: null, sma: null, cooldown: 4, maxSessions: null });
    assert.equal(resolve3(undefined).decline, null);
    assert.deepEqual(resolve3({ declineExit: { ...A1, activation: 'entry-day' } }).decline, { L: 50, Q: 60, k: 2, reference: 'clamp', entryDay: true });
  });
});
