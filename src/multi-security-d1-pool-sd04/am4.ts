// MSD1-SD04 AM4 (PROTOCOL-1.2.0.md; the owner-authorized planning-bound amendment; code amendment A3). No evaluation:
//
//   freeze-am4   the AM4 link of the amendment chain: results/protocol-freeze-AM4.json, sealed beside (never replacing) the
//                original and AM3 freezes; it pins the AM3 freeze's sha256, PROTOCOL-1.1.0.md (unchanged), PROTOCOL-1.2.0.md,
//                the AM4 brief, the A3 code digest (chained after the AM3 digest), the code amendments, the acceptance and
//                door pins, and the bounds (planning 53.0 h / 36,000,000; hard 55 h / 40,000,000).
//   size-am4     the AM4 sizing decision: the SAME sealed inputs as size-am3 (the 1.0.0 pilot's D19/D24 records and the four
//                AM3 timing records, each hash-checked against sizing-AM3.json's `inputs`), the UNCHANGED model (recomputed
//                and refused unless identical to sizing-AM3.json's measurements, model and worst-case counts), the actual
//                spend (ledger); GO only if the binding total ≤ 53.0 GPU-job hours AND requested ≤ 36,000,000. Sealed
//                results/plan/sizing-AM4.json, the decision in force for every campaign stage (stages.ts readSizing).
import fs from 'node:fs';
import path from 'node:path';
import { canonHash } from '../gpu-backend/canon.ts';
import {
  AMENDMENT_ID,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_AM3_VERSION,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  amendedProtocolAm4File,
  amendedProtocolFile,
  freezeAm3File,
  freezeAm4File,
  freezeFile,
  log,
  repoRoot,
  resultsDir,
  sd04Dir,
  sizingAm3File,
  sizingAm4File
} from './context.ts';
import { RUNNER_UPS } from './plan.ts';
import { usage } from './jobs.ts';
import { doorPinsSha } from './doors.ts';
import {
  type Am4Freeze,
  allowedCodeDigests,
  am4BriefFile,
  am4Problems,
  codeAmendments,
  continuationBriefFile,
  officialGuards,
  studyDocs,
  validateSizingAm4,
  verifyAm3
} from './stages.ts';
import {
  AM4_BOUNDS,
  ALLOWANCE,
  MULTIPLIER,
  dispersionOf,
  loadMeasurements,
  project,
  sizingModelOf,
  timingSpendOf,
  worstCounts
} from './am3.ts';
import {
  assertCommitted,
  branchName,
  codeDigest,
  dirtyCode,
  headCommit,
  isSealed,
  readJson,
  rel,
  seal,
  sha256File
} from './records.ts';

// ----- freeze-am4 -----

export const freezeAm4 = () => {
  if (isSealed(freezeAm4File)) throw new Error('the AM4 freeze is sealed already');
  if (!isSealed(freezeFile) || !isSealed(freezeAm3File)) throw new Error('the original or the AM3 freeze is missing');
  assertCommitted(freezeFile);
  assertCommitted(freezeAm3File);

  const dirty = dirtyCode([...studyDocs, rel(continuationBriefFile), rel(am4BriefFile)]);

  if (dirty.length)
    throw new Error(`commit the AM4 code and documents before freeze-am4: ${dirty.slice(0, 5).join('; ')}`);

  const now = codeDigest();
  const am3 = verifyAm3('freeze-am4', now); // the AM3 link must verify unchanged first
  const fz = readJson<{ codeDigest: string; acceptanceSha256: string; doorPinsSha256: string }>(freezeFile);
  const chain = allowedCodeDigests(fz.codeDigest);

  if (chain.at(-1) !== now) throw new Error(`seal code amendment A3 first (code ${now.slice(0, 12)} ≠ chain head)`);
  if (chain.indexOf(now) <= chain.indexOf(am3.record.codeDigest))
    throw new Error('the code digest is not chained after the AM3 digest: seal code amendment A3 first');
  if (fz.acceptanceSha256 !== sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')))
    throw new Error('the acceptance record differs from the frozen one');
  if (fz.doorPinsSha256 !== doorPinsSha()) throw new Error('the door pins differ from the frozen ones');
  if (!fs.existsSync(amendedProtocolAm4File)) throw new Error('PROTOCOL-1.2.0.md is missing');
  if (!fs.existsSync(am4BriefFile)) throw new Error('the AM4 brief is missing (brief/CONTINUATION_AM4.md)');

  const record: Am4Freeze & Record<string, unknown> = {
    kind: 'MSD1-SD04 protocol amendment freeze (amendment chain link)',
    amendment: AMENDMENT_ID,
    base: {
      freeze: rel(freezeAm3File),
      freezeSha256: am3.sha256,
      protocol: rel(amendedProtocolFile),
      protocolSha256: sha256File(amendedProtocolFile),
      version: PROTOCOL_AM3_VERSION
    },
    original: { freeze: rel(freezeFile), freezeSha256: sha256File(freezeFile) },
    amended: {
      protocol: rel(amendedProtocolAm4File),
      protocolSha256: sha256File(amendedProtocolAm4File),
      version: PROTOCOL_VERSION
    },
    brief: { file: rel(am4BriefFile), sha256: sha256File(am4BriefFile) },
    amendmentsLog: {
      file: rel(path.join(sd04Dir, 'AMENDMENTS.md')),
      sha256AtFreeze: sha256File(path.join(sd04Dir, 'AMENDMENTS.md'))
    },
    codeDigest: now,
    codeAmendments: codeAmendments().map((f) => ({ file: rel(f), sha256: sha256File(f) })),
    acceptanceSha256: fz.acceptanceSha256,
    doorPinsSha256: fz.doorPinsSha256,
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    planBounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS },
    head: headCommit(),
    branch: branchName(),
    frozenAt: new Date().toISOString()
  };
  // the record must verify under the same pure check every official stage applies (never seal a link that would refuse)
  const problems = am4Problems(record, {
    am3FreezeSha256: am3.sha256,
    am3ProtocolSha256: sha256File(amendedProtocolFile),
    am4ProtocolSha256: sha256File(amendedProtocolAm4File),
    am4BriefSha256: sha256File(am4BriefFile),
    am3Record: am3.record,
    acceptanceSha256: fz.acceptanceSha256,
    doorPinsSha256: fz.doorPinsSha256,
    codeAmendmentShas: Object.fromEntries(record.codeAmendments.map((c) => [c.file, c.sha256])),
    chain,
    codeNow: now
  });

  if (problems.length) throw new Error(`freeze-am4: the link would not verify: ${problems.join('; ')}`);
  seal(freezeAm4File, record, 'protocol freeze AM4');
  log(`AM4 frozen: PROTOCOL-1.2.0 ${record.amended.protocolSha256.slice(0, 16)}, code ${now.slice(0, 16)}`);
  return record;
};

// ----- size-am4 -----

interface SizingAm3Record {
  amendment: string;
  decision: string;
  inputs: {
    originalPilot: { file: string; sha256: string }[];
    timing: { file: string; sha256: string }[];
    ledger: { file: string; sha256: string };
  };
  measurements: unknown;
  model: unknown;
  counts: { cutoff: string; counts: unknown; requested: number }[];
  worstCaseRequestedBeforeAllowance: number;
  requested: number;
  scenarios: Record<string, { totalHours: number; forecastHours: number }>;
  spent: { requested: number; gpuJobHours: number };
  planBounds: { gpuJobHours: number; evaluations: number };
}

// the comparison with sizing-AM3 (pure; fixture-tested): the inputs, measurements, model and counts must be identical;
// the spend may differ only by later ledger rows (reported); returns the refusals and the reconciliation
export const reconcileWithAm3 = (
  s3: SizingAm3Record,
  now: {
    inputShas: Record<string, string | null>; // file → sha256 now
    ledgerSha256: string;
    measurements: unknown;
    model: unknown;
    counts: { cutoff: string; counts: unknown; requested: number }[];
    forecastRequested: number;
    requested: number;
    scenarios: Record<string, { totalHours: number; forecastHours: number }>;
    spent: { requested: number; gpuJobHours: number };
  }
) => {
  const refusals: string[] = [];

  if (s3.amendment !== 'AM3') refusals.push(`sizing-AM3 amendment ${s3.amendment}`);
  if (s3.decision !== 'STOP') refusals.push(`sizing-AM3 decision ${s3.decision} (the AM3 record is a STOP)`);
  for (const x of [...s3.inputs.originalPilot, ...s3.inputs.timing])
    if (now.inputShas[x.file] !== x.sha256) refusals.push(`input ${x.file} differs from the sealed AM3 input`);
  if (canonHash(now.measurements) !== canonHash(s3.measurements)) refusals.push('the measurements differ from AM3’s');
  if (canonHash(now.model) !== canonHash(s3.model)) refusals.push('the model differs from AM3’s (no post-hoc change)');
  if (canonHash(now.counts) !== canonHash(s3.counts)) refusals.push('the worst-case counts differ from AM3’s');
  if (now.forecastRequested !== s3.worstCaseRequestedBeforeAllowance) refusals.push('the worst-case request differs');

  const ledgerUnchanged = now.ledgerSha256 === s3.inputs.ledger.sha256;
  const spendDelta = {
    requested: now.spent.requested - s3.spent.requested,
    gpuJobHours: now.spent.gpuJobHours - s3.spent.gpuJobHours
  };

  // with an unchanged ledger every total must equal AM3's exactly (same arithmetic, same inputs)
  if (ledgerUnchanged) {
    if (spendDelta.requested !== 0 || spendDelta.gpuJobHours !== 0) refusals.push('unchanged ledger, different spend');
    if (now.requested !== s3.requested) refusals.push(`requested ${now.requested} ≠ AM3 ${s3.requested}`);
    for (const k of Object.keys(s3.scenarios))
      if (now.scenarios[k]?.totalHours !== s3.scenarios[k]!.totalHours)
        refusals.push(`scenario ${k} differs from AM3’s`);
  }
  return {
    refusals,
    reconciliation: {
      inputsIdentical: !refusals.some((r) => r.startsWith('input ')),
      measurementsIdentical: canonHash(now.measurements) === canonHash(s3.measurements),
      modelIdentical: canonHash(now.model) === canonHash(s3.model),
      countsIdentical: canonHash(now.counts) === canonHash(s3.counts),
      ledgerUnchanged,
      spendDelta,
      scenarios: Object.fromEntries(
        Object.keys(s3.scenarios).map((k) => [
          k,
          { am3: s3.scenarios[k]!.totalHours, am4: now.scenarios[k]?.totalHours ?? Number.NaN }
        ])
      ),
      requested: { am3: s3.requested, am4: now.requested }
    }
  };
};

export const runSizeAm4 = () => {
  const g = officialGuards('size-am4'); // the original, AM3 and AM4 links; the code digest; the acceptance

  if (fs.existsSync(sizingAm4File)) throw new Error('size-am4: the AM4 sizing record exists (sealed)');
  if (!isSealed(sizingAm3File)) throw new Error('size-am4: sizing-AM3.json is not sealed');
  assertCommitted(sizingAm3File);

  const s3 = readJson<SizingAm3Record>(sizingAm3File);
  const L = loadMeasurements();
  const u = usage();

  if (u.unpaired.length) throw new Error(`size-am4: unpaired jobs ${u.unpaired.join(', ')}`);

  const p = project(L.measurements, u, worstCounts, AM4_BOUNDS);
  const model = sizingModelOf(L.measurements);
  const ledgerFile = path.join(resultsDir, 'ledger.jsonl');
  const inputShas = Object.fromEntries(
    [...s3.inputs.originalPilot, ...s3.inputs.timing].map((x) => {
      const f = path.join(repoRoot, x.file);

      return [x.file, fs.existsSync(f) ? sha256File(f) : null];
    })
  );
  const rec = reconcileWithAm3(s3, {
    inputShas,
    ledgerSha256: sha256File(ledgerFile),
    measurements: L.measurements,
    model,
    counts: p.perCutoff,
    forecastRequested: p.forecastRequested,
    requested: p.requested,
    scenarios: p.scenarios,
    spent: u
  });

  if (rec.refusals.length)
    throw new Error(`size-am4: not the same sealed inputs and model: ${rec.refusals.join('; ')}`);

  const b = p.scenarios.binding.totalHours;
  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    stage: 'size-am4',
    amendment: AMENDMENT_ID,
    freeze: g.freezeSha256,
    head: g.head,
    rule: `PROTOCOL-1.2.0.md §3: the AM3 sizing rule of PROTOCOL-1.1.0.md §4 UNCHANGED (per door the maximum observed seconds per fresh evaluation of the batched nominal, P1 and P2 shapes; per call the maximum elapsed seconds of one slice-detail and one 256-draw slice-diagnostic call; the per-job in-process overhead charged to every job; per round process the 11-symbol parse and the first-job surplus; the exact Plan A worst-case counts; scenarios expected, evaluation × ${MULTIPLIER}, BINDING evaluation AND overhead × ${MULTIPLIER}; + ${ALLOWANCE * 100} % on the forecast; + the actual spend), recomputed from the SAME sealed inputs as sizing-AM3.json (hash-checked) with an identical model; only the planning bound changes: GO only if the binding total ≤ ${PLAN_GPU_JOB_HOURS} GPU-job hours AND requested ≤ ${PLAN_EVALUATIONS.toLocaleString('en-US')} (hard ${CEILING_GPU_JOB_HOURS} h / ${CEILING_EVALUATIONS.toLocaleString('en-US')} unchanged).`,
    basis: {
      sizingAm3: {
        file: rel(sizingAm3File),
        sha256: sha256File(sizingAm3File),
        decision: s3.decision,
        planBound: s3.planBounds.gpuJobHours,
        binding: s3.scenarios.binding!.totalHours
      }
    },
    inputs: {
      originalPilot: s3.inputs.originalPilot,
      timing: s3.inputs.timing,
      ledger: { file: rel(ledgerFile), sha256: sha256File(ledgerFile) }
    },
    measurements: L.measurements,
    dispersion: dispersionOf(L.measurements),
    model,
    spent: { ...u, timingPilot: timingSpendOf() },
    counts: p.perCutoff,
    worstCaseRequestedBeforeAllowance: p.forecastRequested,
    requested: p.requested,
    scenarios: p.scenarios,
    planBounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS },
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    margins: {
      bindingToPlanBoundHours: PLAN_GPU_JOB_HOURS - b,
      bindingToHardCeilingHours: CEILING_GPU_JOB_HOURS - b,
      requestedToPlanBound: PLAN_EVALUATIONS - p.requested,
      requestedToHardCeiling: CEILING_EVALUATIONS - p.requested
    },
    reconciliationWithAm3: rec.reconciliation,
    decision: p.decision,
    plan: p.decision === 'GO' ? 'A' : null,
    runnerUps: p.decision === 'GO' ? RUNNER_UPS : 0,
    diagnosticDraws: p.decision === 'GO' ? 256 : 0,
    withinHardCeilings: p.withinHardCeilings,
    finished: new Date().toISOString()
  };

  // a GO must pass the same validation every campaign stage applies; a STOP is sealed as it is (never a manufactured GO)
  if (record.decision === 'GO') {
    const bad = validateSizingAm4(record as never, g.freezeSha256);

    if (bad.length) throw new Error(`size-am4: the GO record would not validate: ${bad.join('; ')}`);
  }
  seal(sizingAm4File, record, 'size-am4');
  log(
    `size-am4: ${record.decision} — binding ${b.toFixed(3)} h (bound ${PLAN_GPU_JOB_HOURS}), requested ${p.requested} (expected ${p.scenarios.expected.totalHours.toFixed(3)} h, evaluation × 1.25 ${p.scenarios.evaluation125.totalHours.toFixed(3)} h)`
  );
  return record;
};
