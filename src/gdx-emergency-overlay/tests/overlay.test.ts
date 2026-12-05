// The overlay's configuration contract and capability enforcement (brief §2, §3, §5): canonical identity, inactive
// parameters, versioning, serialization and identity separation; fail-closed refusals of untested or unsupported
// requests; official / GPU refusals; the overlay outside the GPU compatibility manifest and enforcement group.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { canonicalCfg, cfgId } from '../../vg-l0-full-joint/space.ts';
import { validateRiskConfig2 } from '../../d1-risk-controls-rc2/config.ts';
import { compatManifest, policySources } from '../../gpu-backend/compat.ts';
import { ENFORCEMENT_EXTRAS } from '../../gpu-backend/acceptance.ts';
import { fixtureDoorOf } from '../../vg-d1-growth-joint/data.ts';
import { crash, pathOf } from '../../d1-risk-controls/tests/scenarios.ts';
import { CAPABILITY, CapabilityError, refuseGpuEvaluation, requireOverlayCpuPurpose } from '../capability.ts';
import { overlayReplay, supportErrors } from '../engine.ts';
import {
  OVERLAY_KIND,
  OverlayError,
  canonicalOverlay,
  overlaidId,
  overlayErrors,
  overlayJson,
  parseOverlay,
  studyRowOf
} from '../overlay.ts';
import { N_EMERGENCY, nEmergency, nEmergencyOverlay, studyRowFigures } from '../portfolio.ts';

const syntheticDoor = (label: string) =>
  fixtureDoorOf(label, { GDX: pathOf(crash), VGT: pathOf(crash.map(() => [100, 100, 100])) });
const ov = (policy: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  kind: OVERLAY_KIND,
  version: 1,
  book: 'D1:GDX',
  policy,
  ...extra
});

test('N/emergency: the exact selected study row, identity derived from N/original, provenance and status', () => {
  const o = nEmergencyOverlay();

  assert.deepEqual(o, {
    kind: 'd1-gdx-emergency-principal-loss',
    version: 1,
    book: 'D1:GDX',
    policy: { family: 'AND', tBps: 975, n: 1, rBps: 100 }
  });
  assert.deepEqual(studyRowOf(o), {
    logicalId: 'E-T0975-AND-n01-r0100',
    effectiveHash: 'b0b75f91c315d1fa',
    effective: '{"family":"AND","tBps":975,"n":1,"rBps":100}'
  });

  const p = nEmergency();

  assert.equal(p.key, 'N/emergency');
  assert.equal(cfgId(p.base.cfg!), 'rc1-f1a8b57cb02455c3');
  assert.equal(p.id, overlaidId('rc1-f1a8b57cb02455c3', o));
  assert.match(p.id, /^gep1-[0-9a-f]{16}$/);
  assert.notEqual(p.id, 'rc1-f1a8b57cb02455c3');
  assert.match(p.status, /USER-SELECTED CAPITAL PROTECTION/);
  assert.match(p.status, /not statistically qualified/);
  assert.match(p.status, /not prospectively proven/);
  // the sealed study figures of the row (hash-checked reads)
  const f = studyRowFigures();

  assert.equal(f.final.effectiveHash, 'b0b75f91c315d1fa');
  assert.equal(f.final.full_net, '482155.86');
  assert.equal(f.validation.hist_net, '481378.6');
  assert.equal(f.development.dev_net, '388031.02');
  assert.equal(N_EMERGENCY.studyRow, f.final.id);
});

test('identity: OFF keeps the base identity; key order and serialization never change it; policies are separated', () => {
  const a = canonicalOverlay(ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }));
  const b = canonicalOverlay({
    policy: { rBps: 100, n: 1, tBps: 975, family: 'AND' },
    book: 'D1:GDX',
    version: 1,
    kind: OVERLAY_KIND
  });

  assert.equal(overlayJson(a), overlayJson(b));
  assert.equal(overlaidId('X', a), overlaidId('X', b));
  assert.deepEqual(parseOverlay(JSON.parse(JSON.stringify(a))), a); // round trip
  assert.equal(parseOverlay(null), null);
  assert.equal(parseOverlay(undefined), null);
  assert.equal(overlaidId('rc1-f1a8b57cb02455c3', null), 'rc1-f1a8b57cb02455c3'); // OFF: the base identity, unchanged
  const ids = new Set(
    [
      { family: 'AND', tBps: 975, n: 1, rBps: 100 },
      { family: 'AND', tBps: 1000, n: 1, rBps: 100 },
      { family: 'AND', tBps: 975, n: 2, rBps: 100 },
      { family: 'AND', tBps: 975, n: 1, rBps: 150 },
      { family: 'OR', tBps: 975, n: 1, rBps: 100 },
      { family: 'NONE', tBps: 975 }
    ].map((p) => overlaidId('rc1-f1a8b57cb02455c3', canonicalOverlay(ov(p))))
  );

  assert.equal(ids.size, 6);
});

test('inactive parameters can never alter an identity: the family’s inactive keys are refused, not carried', () => {
  // NONE has neither n nor r, STAB no r, REC no n
  assert.ok(overlayErrors(ov({ family: 'NONE', tBps: 975, n: 1 })).some((e) => /n is not a parameter of NONE/.test(e)));
  assert.ok(
    overlayErrors(ov({ family: 'STAB', tBps: 975, n: 1, rBps: 100 })).some((e) =>
      /rBps is not a parameter of STAB/.test(e)
    )
  );
  assert.ok(
    overlayErrors(ov({ family: 'REC', tBps: 975, n: 1, rBps: 100 })).some((e) => /n is not a parameter of REC/.test(e))
  );
  assert.deepEqual(canonicalOverlay(ov({ family: 'REC', tBps: 975, rBps: 100 })).policy, {
    family: 'REC',
    tBps: 975,
    rBps: 100
  });
});

test('fail closed: unknown keys, other books, versions, kinds and untested parameter values are refused', () => {
  const refused = (x: unknown, re: RegExp) => {
    assert.ok(
      overlayErrors(x).some((e) => re.test(e)),
      `${JSON.stringify(x)} should be refused (${overlayErrors(x).join('; ')})`
    );
    assert.throws(() => canonicalOverlay(x), OverlayError);
  };

  refused(ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }, { expiry: 10 }), /unknown overlay key "expiry"/);
  refused(ov({ family: 'AND', tBps: 975, n: 1, rBps: 100, x: 1 }), /unknown key x/);
  refused({ ...ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }), book: 'D1:VGT' }, /applies to D1:GDX only/);
  refused({ ...ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }), book: 'G:GDX' }, /applies to D1:GDX only/);
  refused({ ...ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }), version: 2 }, /version 2 is not supported/);
  refused({ ...ov({ family: 'AND', tBps: 975, n: 1, rBps: 100 }), kind: 'stop' }, /overlay kind/);
  refused(ov({ family: 'AND', tBps: 960, n: 1, rBps: 100 }), /was not evaluated/); // T off the 25-bps grid
  refused(ov({ family: 'AND', tBps: 1025, n: 1, rBps: 100 }), /was not evaluated/); // T above 10 %
  refused(ov({ family: 'AND', tBps: 975, n: 11, rBps: 100 }), /was not evaluated/);
  refused(ov({ family: 'AND', tBps: 975, n: 1, rBps: 120 }), /was not evaluated/);
  refused(ov({ family: 'AND', tBps: 975.5, n: 1, rBps: 100 }), /tBps must be an integer/);
  refused(ov({ family: 'XOR', tBps: 975 }), /unknown family/);
  refused([], /must be an object/);
});

test('unsupported evaluation combinations are explained and refused before any evaluation', () => {
  const base = nEmergency().subject.base;
  const errs = (o: Record<string, unknown>) => supportErrors(base, o as never);

  assert.deepEqual(errs({ enabled: { 'G:GDX': false } }), []);
  assert.deepEqual(errs({ enabled: { 'G:GDX': false }, boundaries: ['2024-12-31'], d1Arm: 'harmonized' }), []);
  assert.ok(errs({ enabled: { 'G:GDX': false }, friction: { costBps: 10 } }).some((e) => /friction overrides/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false }, wholeShares: true }).some((e) => /whole shares/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false }, fundFrom: '2020-01-02' }).some((e) => /fundFrom/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false }, blackouts: [] }).some((e) => /blackouts/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false }, tieOrder: ['D1:VGT'] }).some((e) => /tieOrder/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false }, d1Arm: 'native' }).some((e) => /harmonized/.test(e)));
  assert.ok(errs({}).some((e) => /Growth·GDX must stay disabled/.test(e)));
  assert.ok(errs({ enabled: { 'G:GDX': false, 'D1:GDX': false } }).some((e) => /needs the D1·GDX book/.test(e)));

  const door = syntheticDoor('nem-support');

  assert.throws(
    () =>
      overlayReplay(door, nEmergency().subject, {
        purpose: 'parity-test',
        options: { enabled: { 'G:GDX': false }, wholeShares: true }
      }),
    /unsupported combination: whole shares/
  );
});

test('capability: official optimization and GPU requests are refused explicitly; CPU needs a supported non-official purpose', () => {
  const env = (p?: string) => (p === undefined ? {} : { GPU_POLICY_PURPOSE: p });
  const code = (f: () => unknown) => {
    try {
      f();
    } catch (e) {
      assert.ok(e instanceof CapabilityError, String(e));
      return e.code;
    }
    return 'accepted';
  };

  assert.equal(
    code(() => requireOverlayCpuPurpose('official-optimization', env())),
    'OVERLAY_OFFICIAL_REFUSED'
  );
  assert.equal(
    code(() => requireOverlayCpuPurpose('strategy-lab', env('official-optimization'))),
    'OVERLAY_OFFICIAL_REFUSED'
  );
  assert.equal(
    code(() => requireOverlayCpuPurpose(undefined, env())),
    'OVERLAY_PURPOSE_REQUIRED'
  );
  assert.equal(
    code(() => requireOverlayCpuPurpose('benchmark', env())),
    'OVERLAY_PURPOSE_REFUSED'
  );
  for (const p of ['strategy-lab', 'cpu-reference', 'diagnostic', 'parity-test'])
    assert.equal(requireOverlayCpuPurpose(p, env()), p);
  assert.equal(requireOverlayCpuPurpose(undefined, env('cpu-reference')), 'cpu-reference');
  assert.equal(
    code(() => refuseGpuEvaluation(nEmergencyOverlay(), 'an EvalLab item')),
    'OVERLAY_GPU_UNSUPPORTED'
  );
  assert.doesNotThrow(() => refuseGpuEvaluation(null));
  assert.equal(CAPABILITY.gpu.status, 'refused');
  assert.equal(CAPABILITY.officialOptimization.status, 'refused');

  // the replay itself refuses an official purpose before reading anything
  const door = syntheticDoor('nem-official');

  assert.throws(
    () => overlayReplay(door, nEmergency().subject, { purpose: 'official-optimization' }),
    /OVERLAY_OFFICIAL_REFUSED/
  );
  assert.throws(() => overlayReplay(door, nEmergency().subject, { purpose: '' }), /OVERLAY_PURPOSE_REQUIRED/);
});

test('the overlay cannot be smuggled into the official configuration forms: RC 2 and the Assignment 3 Cfg', () => {
  const n = nEmergency();
  const controls = n.base.cfg!.controls!;
  const smuggled = {
    ...controls,
    books: { ...controls.books, 'D1:GDX': { ...controls.books['D1:GDX'], emergency: { tBps: 975 } } }
  };

  assert.throws(() => validateRiskConfig2(smuggled), /unknown key "emergency"/);
  assert.throws(() => validateRiskConfig2({ ...controls, emergency: n.overlay }), /unknown key "emergency"/);
  // the genome's canonical configuration has no place for it: canonicalCfg rebuilds a Cfg from its genes only, so a
  // configuration claiming an overlay would be N/original — which is why every GPU request with an overlay is refused
  // (refuseGpuEvaluation) instead of being converted.
  const c = canonicalCfg({ ...n.base.cfg!, emergency: n.overlay } as never);

  assert.equal('emergency' in c, false);
  assert.equal(cfgId(c), 'rc1-f1a8b57cb02455c3');
});

// GPU Phase 11 (2026-12-03, docs/integrations/2026-12-03-d1-emergency-gpu/): the policy became an official GPU capability
// through the generic per-D1-book configuration (src/d1-emergency/), whose CPU reference reuses the sealed study engine.
// The invariant is now: the overlay module, the manual-eval path and Strategy Lab stay outside the GPU manifest and the
// enforcement group (the overlay object is never an official task); the sealed study's engine files are in the CPU
// closure exactly as sealed (byte-identical to the study commit d6d4a7cc), its analysis, runner and doors outside it.
test('the overlay stays outside the GPU manifest and the enforcement group; the sealed study engine is in the CPU closure unchanged', () => {
  const m = compatManifest();
  const pinned = [...m.cpu.files, ...m.cuda.files, ...m.host.files, ...policySources(ENFORCEMENT_EXTRAS).files].map(
    (f) => f.path
  );
  const studyEngine = ['book.ts', 'level.ts', 'policy.ts'].map((f) => `src/d1-gdx-emergency-protection/${f}`);

  for (const f of pinned) {
    assert.ok(!f.startsWith('src/gdx-emergency-overlay/'), f);
    assert.ok(!f.startsWith('src/d1-gdx-emergency-protection/') || studyEngine.includes(f), f);
    assert.ok(!f.startsWith('src/manual-eval/'), f);
    assert.ok(!f.startsWith('apps/strategy-lab/server/'), f);
  }
  for (const f of studyEngine) {
    assert.ok(
      m.cpu.files.some((x) => x.path === f),
      `${f} is in the CPU closure`
    );
    assert.equal(
      spawnSync('git', ['diff', '--quiet', 'd6d4a7cc157fa620191b82fc241619a22021c29f', '--', f]).status,
      0,
      `${f} differs from the sealed study commit`
    );
  }
  assert.ok(!pinned.includes('apps/strategy-lab/runner/portfolio-bridge.ts'));
  assert.ok(!pinned.includes('apps/strategy-lab/runner/portfolio-catalog.ts'));
  assert.ok(!pinned.includes('apps/strategy-lab/shared/portfolio.ts'));
});
