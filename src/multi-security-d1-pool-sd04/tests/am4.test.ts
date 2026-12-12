// MSD1-SD04 AM4 / code amendment A3 tests (CPU, data-safe: the sealed SD04 JSON records — pilot, timing, sizing-AM3 — and
// synthetic fixtures; no price row is read). GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types \
//   --test src/multi-security-d1-pool-sd04/tests/am4.test.ts
import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  AM3_PLAN_GPU_JOB_HOURS,
  AMENDMENT_AM3,
  AMENDMENT_ID,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_AM3_VERSION,
  PROTOCOL_BASE_VERSION,
  PROTOCOL_VERSION,
  freezeAm4File,
  repoRoot,
  sizingAm3File,
  sizingAm4File
} from '../context.ts';
import {
  type Am3Freeze,
  type Am4Context,
  type Am4Freeze,
  type Sizing,
  am4Problems,
  readSizing,
  studyDocs,
  validateSizingAm4
} from '../stages.ts';
import { AM3_BOUNDS, AM4_BOUNDS, loadMeasurements, project, sizingModelOf, worstCounts } from '../am3.ts';
import { reconcileWithAm3 } from '../am4.ts';
import { sha256File } from '../records.ts';

const F = (c: string) => c.repeat(64);

describe('AM4 constants (PROTOCOL-1.2.0.md §2)', () => {
  it('raises only the GPU-job planning bound to 53.0 h; the hard ceilings and the evaluation bound are unchanged', () => {
    assert.equal(PLAN_GPU_JOB_HOURS, 53);
    assert.equal(AM3_PLAN_GPU_JOB_HOURS, 49.5);
    assert.equal(CEILING_GPU_JOB_HOURS, 55);
    assert.equal(PLAN_EVALUATIONS, 36_000_000);
    assert.equal(CEILING_EVALUATIONS, 40_000_000);
    assert.equal(PROTOCOL_BASE_VERSION, '1.0.0');
    assert.equal(PROTOCOL_AM3_VERSION, '1.1.0');
    assert.equal(PROTOCOL_VERSION, '1.2.0');
    assert.equal(AMENDMENT_AM3, 'AM3');
    assert.equal(AMENDMENT_ID, 'AM4');
    assert.deepEqual(AM4_BOUNDS, { gpuJobHours: 53, evaluations: 36_000_000 });
    assert.deepEqual(AM3_BOUNDS, { gpuJobHours: 49.5, evaluations: 36_000_000 });
    assert.ok(
      studyDocs.some((d) => d.endsWith('PROTOCOL-1.2.0.md')),
      'PROTOCOL-1.2.0.md is a guarded study document'
    );
  });
});

describe('size-am4 on the sealed AM3 inputs (the same model, only the bound changes)', () => {
  const s3 = JSON.parse(fs.readFileSync(sizingAm3File, 'utf8'));
  const L = loadMeasurements();
  const spent = { requested: s3.spent.requested, gpuJobHours: s3.spent.gpuJobHours };

  it('recomputes the identical measurements, model and worst-case counts from the hash-pinned inputs', () => {
    for (const x of [...s3.inputs.originalPilot, ...s3.inputs.timing])
      assert.equal(sha256File(path.join(repoRoot, x.file)), x.sha256, x.file);
    assert.deepEqual(JSON.parse(JSON.stringify(L.measurements)), s3.measurements);
    assert.deepEqual(JSON.parse(JSON.stringify(sizingModelOf(L.measurements))), s3.model);
  });
  it('reproduces the sealed AM3 STOP at 49.5 h and decides GO at 53.0 h with the same totals', () => {
    const am3 = project(L.measurements, spent, worstCounts, AM3_BOUNDS);
    const am4 = project(L.measurements, spent, worstCounts, AM4_BOUNDS);

    assert.equal(am3.decision, 'STOP');
    assert.equal(am3.decision, s3.decision);
    assert.equal(am4.decision, 'GO');
    for (const k of ['expected', 'evaluation125', 'binding'] as const) {
      assert.equal(am3.scenarios[k].totalHours, s3.scenarios[k].totalHours, k);
      assert.equal(am4.scenarios[k].totalHours, s3.scenarios[k].totalHours, k);
    }
    assert.equal(am4.requested, s3.requested);
    // the brief's figures (rounded as published)
    assert.equal(am4.scenarios.expected.totalHours.toFixed(3), '40.439');
    assert.equal(am4.scenarios.evaluation125.totalHours.toFixed(3), '45.695');
    assert.equal(am4.scenarios.binding.totalHours.toFixed(3), '50.508');
    assert.equal(am4.requested, 32_945_057);
    assert.ok(am4.withinHardCeilings);
    assert.equal((PLAN_GPU_JOB_HOURS - am4.scenarios.binding.totalHours).toFixed(2), '2.49');
    assert.equal((CEILING_GPU_JOB_HOURS - am4.scenarios.binding.totalHours).toFixed(2), '4.49');
  });
  it('reconciles with sizing-AM3: no refusal on identical inputs; refuses a changed input, model, count or a GO basis', () => {
    const p = project(L.measurements, spent, worstCounts, AM4_BOUNDS);
    const now = () => ({
      inputShas: Object.fromEntries(
        [...s3.inputs.originalPilot, ...s3.inputs.timing].map((x: { file: string; sha256: string }) => [
          x.file,
          x.sha256
        ])
      ),
      ledgerSha256: s3.inputs.ledger.sha256,
      measurements: JSON.parse(JSON.stringify(L.measurements)),
      model: JSON.parse(JSON.stringify(sizingModelOf(L.measurements))),
      counts: JSON.parse(JSON.stringify(p.perCutoff)),
      forecastRequested: p.forecastRequested,
      requested: p.requested,
      scenarios: p.scenarios,
      spent
    });
    const ok = reconcileWithAm3(s3, now());

    assert.deepEqual(ok.refusals, []);
    assert.equal(ok.reconciliation.ledgerUnchanged, true);
    assert.equal(ok.reconciliation.modelIdentical, true);

    const cases: [string, (n: ReturnType<typeof now>, a: typeof s3) => void, RegExp][] = [
      ['timing input', (n) => (n.inputShas[s3.inputs.timing[2].file] = F('0')), /input .*timing-D23/],
      ['pilot input missing', (n) => (n.inputShas[s3.inputs.originalPilot[0].file] = null as never), /pilot-D19/],
      ['a rate', (n) => (n.model.secondsPerEvaluation['p1 D21'] *= 0.99), /model differs/],
      ['a measurement', (n) => n.measurements.jobOverhead.D24.push(1), /measurements differ/],
      ['a count', (n) => (n.counts[3].counts.jobs -= 1), /counts differ/],
      ['the request', (n) => (n.forecastRequested -= 1), /worst-case request/],
      ['the AM3 basis is GO', (_n, a) => (a.decision = 'GO'), /AM3 record is a STOP/],
      ['the AM3 basis amendment', (_n, a) => (a.amendment = 'AM4'), /amendment AM4/],
      ['unchanged ledger, other totals', (n) => (n.requested += 1), /requested/]
    ];

    for (const [name, mutate, re] of cases) {
      const n = now();
      const a = JSON.parse(JSON.stringify(s3));

      mutate(n, a);
      assert.match(reconcileWithAm3(a, n).refusals.join('; '), re, name);
    }

    // a later ledger (more spend) is reported, not refused: the totals then follow the actual spend
    const later = now();

    later.ledgerSha256 = F('9');
    later.spent = { requested: spent.requested + 100, gpuJobHours: spent.gpuJobHours + 0.01 };
    const r = reconcileWithAm3(s3, later);

    assert.deepEqual(r.refusals, []);
    assert.equal(r.reconciliation.ledgerUnchanged, false);
    assert.equal(r.reconciliation.spendDelta.requested, 100);
  });
});

// a complete AM4 GO record (validateSizing's fields + the AM4 identity)
const am4Sizing = (): Sizing => {
  const model: Sizing['model'] = {
    secondsPerEvaluation: {},
    sliceCallSeconds: {},
    overheadSeconds: {},
    parseSeconds: {},
    multipliers: { evaluation: 1.25, overhead: 1.25, allowance: 0.01 }
  };

  for (const d of ['D19', 'D21', 'D23', 'D24']) {
    model.secondsPerEvaluation[`nominal ${d}`] = 0.0016;
    model.secondsPerEvaluation[`p1 ${d}`] = 0.0025;
    model.secondsPerEvaluation[`p2 ${d}`] = 0.004;
    model.sliceCallSeconds[`slice-detail ${d}`] = d === 'D19' ? 0 : 2;
    model.sliceCallSeconds[`slice-diagnostics ${d}`] = d === 'D19' ? 0 : 3;
    model.overheadSeconds[`job ${d}`] = 20;
    model.overheadSeconds[`first ${d}`] = 5;
    model.parseSeconds[d] = 15;
  }
  return {
    amendment: 'AM4',
    freeze: F('a'),
    planBounds: { gpuJobHours: 53, evaluations: 36_000_000 },
    ceilings: { gpuJobHours: 55, evaluations: 40_000_000 },
    requested: 32_945_057,
    scenarios: { expected: { totalHours: 40.4 }, evaluation125: { totalHours: 45.7 }, binding: { totalHours: 50.508 } },
    decision: 'GO',
    plan: 'A',
    runnerUps: 1,
    diagnosticDraws: 256,
    model
  };
};

describe('the AM4 sizing record is validated field by field and fails closed (A3)', () => {
  it('accepts the complete AM4 GO record bound to its freeze', () =>
    assert.deepEqual(validateSizingAm4(am4Sizing(), F('a')), []));
  it('refuses a missing, stale, mismatched or non-finite field', () => {
    const cases: [string, (s: Sizing) => void, RegExp][] = [
      ['the AM3 record', (s) => (s.amendment = 'AM3'), /amendment AM3/],
      ['amendment missing', (s) => delete s.amendment, /amendment undefined/],
      ['another freeze', (s) => (s.freeze = F('b')), /freeze/],
      ['freeze missing', (s) => delete s.freeze, /freeze/],
      ['the AM3 bound', (s) => (s.planBounds = { gpuJobHours: 49.5, evaluations: 36_000_000 }), /planBounds/],
      ['a raised evaluation bound', (s) => (s.planBounds = { gpuJobHours: 53, evaluations: 40_000_000 }), /planBounds/],
      ['bounds missing', (s) => delete s.planBounds, /planBounds/],
      ['a raised ceiling', (s) => (s.ceilings = { gpuJobHours: 60, evaluations: 40_000_000 }), /ceilings/],
      ['ceiling NaN', (s) => (s.ceilings = { gpuJobHours: Number.NaN, evaluations: 40_000_000 }), /ceilings/],
      ['binding NaN', (s) => (s.scenarios!.binding!.totalHours = Number.NaN), /binding total/],
      ['binding over the bound', (s) => (s.scenarios!.binding!.totalHours = 53.0001), /binding total/],
      ['binding missing', (s) => delete s.scenarios!.binding, /binding total/],
      ['requested over the bound', (s) => (s.requested = 36_000_001), /requested/],
      ['requested fractional', (s) => (s.requested = 1.5), /requested/],
      ['requested missing', (s) => delete s.requested, /requested/],
      ['STOP', (s) => (s.decision = 'STOP'), /decision STOP/],
      ['a model rate NaN', (s) => (s.model.secondsPerEvaluation['p2 D24'] = Number.NaN), /p2 D24/],
      ['K = 0', (s) => (s.runnerUps = 0), /runnerUps/]
    ];

    for (const [name, mutate, re] of cases) {
      const s = am4Sizing();

      mutate(s);
      assert.match(validateSizingAm4(s, F('a')).join('; '), re, name);
    }
  });
  it('readSizing reads only sizing-AM4.json: refuses before it exists, returns the GO bound to the AM4 freeze after', () => {
    if (!fs.existsSync(sizingAm4File)) assert.throws(() => readSizing(), /no sealed AM4 sizing decision/);
    else {
      const s = readSizing();

      assert.equal(s.decision, 'GO');
      assert.equal(s.amendment, 'AM4');
      assert.equal(s.freeze, sha256File(freezeAm4File));
    }
  });
});

// a verifying AM4 link and its context (the chain: original → A1 → A2 (AM3) → A3 (AM4))
const link = (): { a: Am4Freeze; x: Am4Context } => {
  const a: Am4Freeze = {
    kind: 'MSD1-SD04 protocol amendment freeze (amendment chain link)',
    amendment: 'AM4',
    base: {
      freeze: 'r/protocol-freeze-AM3.json',
      freezeSha256: F('3'),
      protocol: 'PROTOCOL-1.1.0.md',
      protocolSha256: F('b'),
      version: '1.1.0'
    },
    amended: { protocol: 'PROTOCOL-1.2.0.md', protocolSha256: F('c'), version: '1.2.0' },
    brief: { file: 'brief/CONTINUATION_AM4.md', sha256: F('d') },
    codeDigest: 'digest-A3',
    codeAmendments: [
      { file: 'A1.json', sha256: F('1') },
      { file: 'A2.json', sha256: F('2') },
      { file: 'A3.json', sha256: F('4') }
    ],
    acceptanceSha256: F('e'),
    doorPinsSha256: F('f'),
    ceilings: { evaluations: 40_000_000, gpuJobHours: 55 },
    planBounds: { evaluations: 36_000_000, gpuJobHours: 53 },
    head: 'h',
    frozenAt: 't'
  };
  const x: Am4Context = {
    am3FreezeSha256: F('3'),
    am3ProtocolSha256: F('b'),
    am4ProtocolSha256: F('c'),
    am4BriefSha256: F('d'),
    am3Record: { amended: { protocolSha256: F('b') }, codeDigest: 'digest-A2' } as Am3Freeze,
    acceptanceSha256: F('e'),
    doorPinsSha256: F('f'),
    codeAmendmentShas: { 'A1.json': F('1'), 'A2.json': F('2'), 'A3.json': F('4') },
    chain: ['digest-0', 'digest-A1', 'digest-A2', 'digest-A3'],
    codeNow: 'digest-A3'
  };

  return { a, x };
};

describe('the AM4 link of the amendment chain (verifyAm4 → am4Problems; every official stage)', () => {
  it('verifies the complete link, and a later sealed code amendment after it', () => {
    const { a, x } = link();

    assert.deepEqual(am4Problems(a, x), []);
    assert.deepEqual(am4Problems(a, { ...x, chain: [...x.chain, 'digest-A4'], codeNow: 'digest-A4' }), []);
  });
  it('refuses every missing, stale or mismatched element', () => {
    const cases: [string, (l: ReturnType<typeof link>) => void, RegExp][] = [
      ['amendment', (l) => (l.a.amendment = 'AM3'), /amendment AM3/],
      ['the AM3 freeze changed', (l) => (l.x.am3FreezeSha256 = F('9')), /AM3 freeze differs/],
      ['PROTOCOL-1.1.0 changed', (l) => (l.x.am3ProtocolSha256 = F('9')), /PROTOCOL-1.1.0/],
      ['PROTOCOL-1.1.0 missing', (l) => (l.x.am3ProtocolSha256 = null), /PROTOCOL-1.1.0/],
      ['the AM3 record pins another 1.1.0', (l) => (l.x.am3Record.amended.protocolSha256 = F('9')), /PROTOCOL-1.1.0/],
      ['version', (l) => (l.a.amended.version = '1.1.0'), /versions/],
      ['base version', (l) => (l.a.base.version = '1.0.0'), /versions/],
      ['PROTOCOL-1.2.0 edited', (l) => (l.x.am4ProtocolSha256 = F('9')), /PROTOCOL-1.2.0/],
      ['PROTOCOL-1.2.0 missing', (l) => (l.x.am4ProtocolSha256 = null), /PROTOCOL-1.2.0/],
      ['the brief edited', (l) => (l.x.am4BriefSha256 = F('9')), /AM4 brief/],
      ['acceptance', (l) => (l.x.acceptanceSha256 = F('9')), /acceptance/],
      ['door pins', (l) => (l.x.doorPinsSha256 = F('9')), /door pins/],
      ['A2 edited', (l) => (l.x.codeAmendmentShas['A2.json'] = F('9')), /code amendment A2/],
      ['A3 missing', (l) => (l.x.codeAmendmentShas['A3.json'] = null), /code amendment A3/],
      ['no code amendments pinned', (l) => (l.a.codeAmendments = []), /no code amendments/],
      ['the AM4 digest is the AM3 digest', (l) => (l.a.codeDigest = 'digest-A2'), /not chained after the AM3 digest/],
      ['the AM4 digest is not in the chain', (l) => (l.a.codeDigest = 'digest-X'), /not chained after/],
      ['the code went back to AM3', (l) => (l.x.codeNow = 'digest-A2'), /is not the AM4 digest/],
      ['an unchained code change', (l) => (l.x.codeNow = 'digest-dirty'), /is not the AM4 digest/],
      ['the AM3 bound', (l) => (l.a.planBounds = { evaluations: 36_000_000, gpuJobHours: 49.5 }), /planBounds/],
      ['bound NaN', (l) => (l.a.planBounds = { evaluations: 36_000_000, gpuJobHours: Number.NaN }), /planBounds/],
      ['bounds missing', (l) => delete (l.a as Partial<Am4Freeze>).planBounds, /planBounds/],
      ['a raised ceiling', (l) => (l.a.ceilings = { evaluations: 40_000_000, gpuJobHours: 56 }), /ceilings/]
    ];

    for (const [name, mutate] of cases) {
      const l = link();

      mutate(l);
      assert.ok(am4Problems(l.a, l.x).length > 0, name);
    }
    for (const [name, mutate, re] of cases) {
      const l = link();

      mutate(l);
      assert.match(am4Problems(l.a, l.x).join('; '), re, name);
    }
  });
});

describe('every campaign stage goes through campaignGuards (the AM4 freeze AND the GO record)', () => {
  const src = (f: string) => fs.readFileSync(path.join(import.meta.dirname, '..', f), 'utf8');
  const body = (text: string, name: string) => {
    const i = text.indexOf(`export const ${name} = `);

    assert.ok(i >= 0, name);
    const j = text.indexOf('\nexport const ', i + 10);

    return text.slice(i, j < 0 ? undefined : j);
  };

  it('round A/B/C (incl. --resume), plan-b, plan-c, select and reproject call campaignGuards, never officialGuards alone', () => {
    const stages = src('stages.ts');

    for (const fn of ['runRoundA', 'runPlanB', 'runRoundB', 'runPlanC', 'runRoundC', 'runSelect']) {
      const b = body(stages, fn);

      assert.match(b, /campaignGuards\(stage\)/, fn);
      assert.doesNotMatch(b, /officialGuards\(/, fn);
    }
    assert.match(body(stages, 'campaignGuards'), /officialGuards\(stage\)[\s\S]*readSizing\(\)/);
    assert.match(body(src('am3.ts'), 'reprojectAm3'), /campaignGuards\(/);
    assert.doesNotMatch(body(src('am3.ts'), 'reprojectAm3'), /readSizing\(/);
    // the round command's drift check and post-round reprojection go through reprojectAm3
    assert.match(src('main.ts'), /check: \(w\) =>\s*reprojectAm3\(/);
  });
  it('officialGuards verifies the AM3 link, then the AM4 link, and keys every job by the AM4 freeze', () => {
    const b = body(src('stages.ts'), 'officialGuards');

    assert.match(b, /verifyAm3\(stage, now\)[\s\S]*verifyAm4\(stage, now, am3\)/);
    assert.match(b, /freezeSha256: am4\.sha256/);
  });
});
