// MSD1-SD04 stages (PROTOCOL.md §6–§10, §13). Per cutoff, in causal order C19 → C21 → C23 → C24:
//   A   one job per superset door: [the previous fold's slice rows and slice diagnostics of the subsets assigned to the door]
//       → the P0 census of its subsets → the round-A P1 strata (S1 single-pair, S3 promising, S4 plain, S7 control) with
//       2 × 128 selection draws each. Sealed results/<C>/A/<door>.json.gz.
//   plan-B (no evaluation): the global P1 strata (S2 top-nominal, S5 de-ewa, S6 rescue) from the complete census, minus the
//       centres already assessed, assigned to their doors. Sealed results/<C>/plan-B.json.
//   B   one job per superset door: the P1 remainder; then per subset its BAND-CHOICE (robust order over its complete P1
//       set) qualified with SD03's Q1–Q6 instrument, and one runner-up when it fails. Sealed results/<C>/B/<door>.json.gz.
//   plan-C (no evaluation): the first 600 of the robust order over every P1 centre plus protected centres (≥ 100), minus
//       the centres already qualified. Sealed results/<C>/plan-C.json.
//   C   one job per door with plan-C centres: their P2 qualification. Sealed results/<C>/C/<door>.json.gz.
//   select (no evaluation): per subset the first QUALIFIED centre of the robust order, or an abstention; the P2 ranking;
//       the next fold's 50 slice-diagnostic subjects (prior-only). Sealed results/<C>/selection.json — committed before the
//       next training door (which holds this fold's slice) is opened.
// Every job, record and plan is guarded: the protocol freeze (sealed, committed, hashes), the code digest, the acceptance
// record, the door pins, a clean tree; the fold order; a sealed record is never rewritten.
// AM3 (PROTOCOL-1.1.0.md; code amendment A2): the guard is an AMENDMENT CHAIN — the original 1.0.0 freeze (PROTOCOL.md
// unchanged, verified against its own record) AND the AM3 freeze record (sealed, committed, chained to the original freeze's
// sha256, pinning PROTOCOL-1.1.0.md, the continuation brief and the code digest) must both verify; the sizing record in force
// is results/plan/sizing-AM3.json (GO); the original sizing.json (STOP) stays history. Round records carry per-call timings;
// `round` tracks drift against the sealed model and stops between jobs when the conservative reprojection exceeds the plan.
import fs from 'node:fs';
import path from 'node:path';
import { canonHash } from '../gpu-backend/canon.ts';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import type { PoolEvalOptions } from '../d1-pools/config.ts';
import { activeInputs } from '../multi-security-d1-pool-sd03/space.ts';
import {
  AMENDMENT_AM3,
  AMENDMENT_ID,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  type CutoffKey,
  P1,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_AM3_VERSION,
  PROTOCOL_BASE_VERSION,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  type Round,
  SLICE_DIAGNOSTICS_PER_FOLD,
  amendedProtocolAm4File,
  amendedProtocolFile,
  ceiling,
  cutoffKeys,
  cutoffs,
  freezeAm3File,
  freezeAm4File,
  freezeFile,
  log,
  r2,
  repoRoot,
  resultsDir,
  sd04Dir,
  secondaryCeiling,
  sizingAm4File
} from './context.ts';
import { banksOf } from './banks.ts';
import {
  type Subset,
  configAt,
  configCount,
  configIndexOf,
  configKey,
  parseConfigKey,
  subsetByName,
  subsets,
  subsetsOfDoor
} from './enumerate.ts';
import { type Member, confirmFamilies, poolCandidate, selectFamilies } from './candidate.ts';
import {
  BASE,
  C,
  CENSUS_COLUMNS,
  type CensusRow,
  type P2Evidence,
  P2_PER_CENTRE,
  type PRec,
  type SelectStats,
  censusRow,
  p1Items,
  p2EvidenceOf,
  p2Items,
  selectStatsOf
} from './evidence.ts';
import {
  type Nominal,
  type Rankable,
  type Ref,
  controlSample,
  globalP2List,
  globalStrata,
  keyOfRef,
  robustOrder,
  roundAStrata
} from './strata.ts';
import { DRAWS_PER_P1_CENTRE, RUNNER_UPS, doorAssignment } from './plan.ts';
import { ARCHIVE_BYTES_PER_EVAL, GATE_CHARGE, datasetBytesOf, jobNameOf, usage, withSd4Job } from './jobs.ts';
import {
  assertCommitted,
  branchName,
  codeDigest,
  dirtyCode,
  headCommit,
  isCommitted,
  isSealed,
  readJson,
  readSealed,
  rel,
  seal,
  sha256File
} from './records.ts';
import { doorPinsSha } from './doors.ts';

// ----- paths -----

export const recordFile = (c: CutoffKey, round: Round, door: string) =>
  path.join(resultsDir, c, round, `${door.replace(/\+/g, '_')}.json.gz`);
export const planFile = (c: CutoffKey, round: 'B' | 'C') => path.join(resultsDir, c, `plan-${round}.json`);
export const selectionFile = (c: CutoffKey) => path.join(resultsDir, c, 'selection.json');
export const amendmentsDir = path.join(resultsDir, 'amendments');
export const studyDocs = [
  'research/multi-security-d1-pool/security-discovery04/PROTOCOL.md',
  'research/multi-security-d1-pool/security-discovery04/PROTOCOL-1.1.0.md',
  'research/multi-security-d1-pool/security-discovery04/PROTOCOL-1.2.0.md',
  'research/multi-security-d1-pool/security-discovery04/AMENDMENTS.md',
  'research/multi-security-d1-pool/security-discovery04/STANDARD_ADOPTION.json'
];
export const continuationBriefFile = path.join(sd04Dir, 'brief', 'CONTINUATION_O1_AM3.md');
export const am4BriefFile = path.join(sd04Dir, 'brief', 'CONTINUATION_AM4.md'); // the owner's AM4 brief (A3)

// ----- guards -----

interface Freeze {
  protocol: { sha256: string };
  codeDigest: string;
  acceptanceSha256: string;
  doorPinsSha256: string;
}

export const codeAmendments = () =>
  fs.existsSync(amendmentsDir)
    ? fs
        .readdirSync(amendmentsDir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => path.join(amendmentsDir, f))
    : [];
export const allowedCodeDigests = (frozen: string) => {
  const out = [frozen];

  for (const f of codeAmendments()) {
    if (!isSealed(f)) throw new Error(`${rel(f)} is not sealed`);
    assertCommitted(f);

    const a = readJson<{ from: string; to: string }>(f);

    if (a.from !== out.at(-1)) throw new Error(`${rel(f)} does not chain from ${out.at(-1)!.slice(0, 12)}`);
    out.push(a.to);
  }
  return out;
};

// the AM3 freeze record (sealed by `freeze-am3`): the chain link from the original freeze to the amended protocol
export interface Am3Freeze {
  kind: string;
  amendment: string;
  base: { freeze: string; freezeSha256: string; protocol: string; protocolSha256: string; version: string };
  amended: { protocol: string; protocolSha256: string; version: string };
  brief: { file: string; sha256: string };
  codeDigest: string;
  codeAmendments: { file: string; sha256: string }[];
  acceptanceSha256: string;
  doorPinsSha256: string;
  head: string;
  frozenAt: string;
}

// verifies the AM3 link of the chain; returns its record and sha256 (throws on any mismatch)
export const verifyAm3 = (stage: string, codeNow: string) => {
  if (!isSealed(freezeAm3File))
    throw new Error(`${stage}: the AM3 freeze is not sealed (results/protocol-freeze-AM3.json): run freeze-am3`);
  assertCommitted(freezeAm3File);

  const a = readJson<Am3Freeze>(freezeAm3File);
  const fz = readJson<Freeze>(freezeFile);
  const problems: string[] = [];

  if (a.amendment !== AMENDMENT_AM3) problems.push(`amendment ${a.amendment}`);
  if (a.base.freezeSha256 !== sha256File(freezeFile)) problems.push('the original freeze differs from the AM3 link');
  if (
    a.base.protocolSha256 !== fz.protocol.sha256 ||
    a.base.protocolSha256 !== sha256File(path.join(sd04Dir, 'PROTOCOL.md'))
  )
    problems.push('PROTOCOL.md 1.0.0 differs from the AM3 link');
  if (a.base.version !== PROTOCOL_BASE_VERSION || a.amended.version !== PROTOCOL_AM3_VERSION) problems.push('versions');
  if (!fs.existsSync(amendedProtocolFile) || a.amended.protocolSha256 !== sha256File(amendedProtocolFile))
    problems.push('PROTOCOL-1.1.0.md differs from the AM3 freeze');
  if (!fs.existsSync(continuationBriefFile) || a.brief.sha256 !== sha256File(continuationBriefFile))
    problems.push('the continuation brief differs from the AM3 freeze');
  if (a.acceptanceSha256 !== fz.acceptanceSha256) problems.push('acceptance');
  if (a.doorPinsSha256 !== fz.doorPinsSha256) problems.push('door pins');
  for (const x of a.codeAmendments)
    if (!fs.existsSync(path.join(repoRoot, x.file)) || sha256File(path.join(repoRoot, x.file)) !== x.sha256)
      problems.push(`code amendment ${x.file}`);
  // the code may move on only through sealed code amendments chained AFTER the AM3 freeze's digest
  const chain = allowedCodeDigests(fz.codeDigest);

  if (!chain.includes(a.codeDigest) || chain.indexOf(codeNow) < chain.indexOf(a.codeDigest))
    problems.push(
      `the code digest ${codeNow.slice(0, 12)} is not the AM3 digest ${a.codeDigest.slice(0, 12)} or a later amendment`
    );
  if (problems.length) throw new Error(`${stage}: the AM3 amendment chain does not verify: ${problems.join('; ')}`);
  return { record: a, sha256: sha256File(freezeAm3File) };
};

// the AM4 freeze record (sealed by `freeze-am4`; code amendment A3): the chain link from the AM3 freeze to PROTOCOL-1.2.0
export interface Am4Freeze {
  kind: string;
  amendment: string;
  base: { freeze: string; freezeSha256: string; protocol: string; protocolSha256: string; version: string };
  amended: { protocol: string; protocolSha256: string; version: string };
  brief: { file: string; sha256: string };
  codeDigest: string;
  codeAmendments: { file: string; sha256: string }[];
  acceptanceSha256: string;
  doorPinsSha256: string;
  ceilings: { evaluations: number; gpuJobHours: number };
  planBounds: { evaluations: number; gpuJobHours: number };
  head: string;
  frozenAt: string;
}
// what the AM4 link is checked against (pure; fixture-tested): the files on disk as hashed now, the sealed AM3 freeze,
// the original freeze's pins, the code-digest chain and the current digest
export interface Am4Context {
  am3FreezeSha256: string;
  am3ProtocolSha256: string | null; // PROTOCOL-1.1.0.md now (null: missing)
  am4ProtocolSha256: string | null; // PROTOCOL-1.2.0.md now
  am4BriefSha256: string | null; // brief/CONTINUATION_AM4.md now
  am3Record: { amended: { protocolSha256: string }; codeDigest: string };
  acceptanceSha256: string;
  doorPinsSha256: string;
  codeAmendmentShas: Record<string, string | null>; // repo-relative file → its sha256 now (null: missing)
  chain: readonly string[]; // allowedCodeDigests(original freeze digest)
  codeNow: string;
}
export const am4Problems = (a: Am4Freeze, x: Am4Context): string[] => {
  const p: string[] = [];
  const fin = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

  if (a.amendment !== AMENDMENT_ID) p.push(`amendment ${String(a.amendment)} ≠ ${AMENDMENT_ID}`);
  if (a.base?.freezeSha256 !== x.am3FreezeSha256) p.push('the AM3 freeze differs from the AM4 link');
  if (a.base?.protocolSha256 !== x.am3Record.amended.protocolSha256 || a.base?.protocolSha256 !== x.am3ProtocolSha256)
    p.push('PROTOCOL-1.1.0.md differs from the AM4 link');
  if (a.base?.version !== PROTOCOL_AM3_VERSION || a.amended?.version !== PROTOCOL_VERSION) p.push('versions');
  if (x.am4ProtocolSha256 === null || a.amended?.protocolSha256 !== x.am4ProtocolSha256)
    p.push('PROTOCOL-1.2.0.md differs from the AM4 freeze');
  if (x.am4BriefSha256 === null || a.brief?.sha256 !== x.am4BriefSha256)
    p.push('the AM4 brief differs from the AM4 freeze');
  if (a.acceptanceSha256 !== x.acceptanceSha256) p.push('acceptance');
  if (a.doorPinsSha256 !== x.doorPinsSha256) p.push('door pins');
  if (!Array.isArray(a.codeAmendments) || !a.codeAmendments.length) p.push('no code amendments pinned');
  else
    for (const c of a.codeAmendments)
      if (x.codeAmendmentShas[c.file] == null || x.codeAmendmentShas[c.file] !== c.sha256)
        p.push(`code amendment ${c.file}`);
  // the AM4 digest must be the chain head at the freeze and AFTER the AM3 digest; the code may move on only through
  // sealed code amendments chained after it
  const i3 = x.chain.indexOf(x.am3Record.codeDigest);
  const i4 = x.chain.indexOf(a.codeDigest);

  if (i3 < 0 || i4 <= i3)
    p.push(`the AM4 digest ${String(a.codeDigest).slice(0, 12)} is not chained after the AM3 digest`);
  if (i4 < 0 || x.chain.indexOf(x.codeNow) < i4)
    p.push(
      `the code digest ${x.codeNow.slice(0, 12)} is not the AM4 digest ${String(a.codeDigest).slice(0, 12)} or a later amendment`
    );
  if (
    !fin(a.planBounds?.gpuJobHours) ||
    !fin(a.planBounds?.evaluations) ||
    a.planBounds.gpuJobHours !== PLAN_GPU_JOB_HOURS ||
    a.planBounds.evaluations !== PLAN_EVALUATIONS
  )
    p.push(`planBounds ${JSON.stringify(a.planBounds)} ≠ ${PLAN_GPU_JOB_HOURS} h / ${PLAN_EVALUATIONS}`);
  if (
    !fin(a.ceilings?.gpuJobHours) ||
    !fin(a.ceilings?.evaluations) ||
    a.ceilings.gpuJobHours !== CEILING_GPU_JOB_HOURS ||
    a.ceilings.evaluations !== CEILING_EVALUATIONS
  )
    p.push(`ceilings ${JSON.stringify(a.ceilings)} ≠ ${CEILING_GPU_JOB_HOURS} h / ${CEILING_EVALUATIONS}`);
  return p;
};
const shaOrNull = (f: string) => (fs.existsSync(f) ? sha256File(f) : null);
// verifies the AM4 link of the chain (after the AM3 link); returns its record and sha256 (throws on any mismatch)
export const verifyAm4 = (stage: string, codeNow: string, am3: { record: Am3Freeze; sha256: string }) => {
  if (!isSealed(freezeAm4File))
    throw new Error(`${stage}: the AM4 freeze is not sealed (results/protocol-freeze-AM4.json): run freeze-am4`);
  assertCommitted(freezeAm4File);

  const a = readJson<Am4Freeze>(freezeAm4File);
  const fz = readJson<Freeze>(freezeFile);
  const problems = am4Problems(a, {
    am3FreezeSha256: am3.sha256,
    am3ProtocolSha256: shaOrNull(amendedProtocolFile),
    am4ProtocolSha256: shaOrNull(amendedProtocolAm4File),
    am4BriefSha256: shaOrNull(am4BriefFile),
    am3Record: am3.record,
    acceptanceSha256: fz.acceptanceSha256,
    doorPinsSha256: fz.doorPinsSha256,
    codeAmendmentShas: Object.fromEntries(
      (a.codeAmendments ?? []).map((c) => [c.file, shaOrNull(path.join(repoRoot, c.file))])
    ),
    chain: allowedCodeDigests(fz.codeDigest),
    codeNow
  });

  if (problems.length) throw new Error(`${stage}: the AM4 amendment chain does not verify: ${problems.join('; ')}`);
  return { record: a, sha256: sha256File(freezeAm4File) };
};

export const officialGuards = (stage: string) => {
  requireStandardAdoption(sd04Dir, { repoRoot });
  if (!isSealed(freezeFile)) throw new Error(`${stage}: the protocol is not frozen (results/protocol-freeze.json)`);
  assertCommitted(freezeFile);

  const fz = readJson<Freeze>(freezeFile);
  const protocolSha = sha256File(path.join(sd04Dir, 'PROTOCOL.md'));

  if (fz.protocol.sha256 !== protocolSha)
    throw new Error(
      `${stage}: PROTOCOL.md ${protocolSha.slice(0, 12)} ≠ the frozen ${fz.protocol.sha256.slice(0, 12)}`
    );
  if (!allowedCodeDigests(fz.codeDigest).includes(codeDigest()))
    throw new Error(
      `${stage}: the code closure changed since the freeze (digest ${codeDigest().slice(0, 12)}): record a code amendment`
    );
  if (fz.acceptanceSha256 !== sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')))
    throw new Error(`${stage}: the acceptance record differs from the frozen one`);
  if (fz.doorPinsSha256 !== doorPinsSha()) throw new Error(`${stage}: the door pins differ from the frozen ones`);

  const dirty = dirtyCode(studyDocs);

  if (dirty.length)
    throw new Error(`${stage}: uncommitted changes to the code or protocol: ${dirty.slice(0, 5).join('; ')}`);

  const now = codeDigest();
  const am3 = verifyAm3(stage, now);
  const am4 = verifyAm4(stage, now, am3);

  return {
    freeze: fz,
    baseFreezeSha256: sha256File(freezeFile),
    am3FreezeSha256: am3.sha256,
    // the identity of every AM4 (campaign) job and record: the AM4 freeze, chained to AM3's and through it to the original
    freezeSha256: am4.sha256,
    am3: am3.record,
    am4: am4.record,
    head: headCommit(),
    branch: branchName()
  };
};

// the sizing decision in force (AM4: results/plan/sizing-AM4.json) must be sealed, committed, GO and bound to the AM4 freeze
// before any campaign stage; the original results/plan/sizing.json (STOP under 1.0.0) and results/plan/sizing-AM3.json
// (STOP under AM3) are history and never read by a campaign stage
export interface Sizing {
  amendment?: string;
  freeze?: string;
  planBounds?: { evaluations: number; gpuJobHours: number };
  ceilings?: { evaluations: number; gpuJobHours: number };
  requested?: number;
  scenarios?: Record<string, { totalHours: number }>;
  decision: 'GO' | 'STOP';
  plan: string | null;
  runnerUps: number;
  diagnosticDraws: number;
  // the per-job planning figures of the binding (conservative) scenario: seconds per evaluation by mode and door, the
  // per-job overhead by door and kind, the per-call seconds of the slice modes (used for plannedHours and drift tracking)
  model: {
    secondsPerEvaluation: Record<string, number>; // `${mode} ${door}`: nominal, p1, p2
    sliceCallSeconds: Record<string, number>; // `${mode} ${door}`: slice-detail, slice-diagnostics (one call)
    overheadSeconds: Record<string, number>; // `${kind} ${door}`: job (first-build overhead, charged to every job)
    parseSeconds: Record<string, number>; // `${door}`: the 11-symbol parse charged once per round process
    multipliers: { evaluation: number; overhead: number; allowance: number };
  };
}
export { sizingFile } from './context.ts';
const SIZING_DOORS = ['D19', 'D21', 'D23', 'D24'] as const;
// the sizing record in force, validated field by field (A2, review finding 2: a missing or non-finite field must refuse,
// never turn a bound into NaN, drop runner-ups or empty the slice diagnostics)
export const validateSizing = (s: Sizing): string[] => {
  const bad: string[] = [];
  const pos = (x: unknown, k: string, zeroOk = false) => {
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || (!zeroOk && x === 0)) bad.push(`${k} = ${String(x)}`);
  };

  if (s.decision !== 'GO') bad.push(`decision ${s.decision}`);
  if (s.plan !== 'A') bad.push(`plan ${String(s.plan)} (only Plan A is authorized)`);
  if (s.runnerUps !== RUNNER_UPS) bad.push(`runnerUps ${String(s.runnerUps)} ≠ ${RUNNER_UPS}`);
  if (s.diagnosticDraws !== 256) bad.push(`diagnosticDraws ${String(s.diagnosticDraws)} ≠ 256`);

  const m = s.model;

  if (!m) return [...bad, 'model missing'];
  for (const d of SIZING_DOORS) {
    for (const mode of ['nominal', 'p1', 'p2'])
      pos(m.secondsPerEvaluation?.[`${mode} ${d}`], `secondsPerEvaluation ${mode} ${d}`);
    for (const mode of ['slice-detail', 'slice-diagnostics'])
      pos(m.sliceCallSeconds?.[`${mode} ${d}`], `sliceCallSeconds ${mode} ${d}`, d === 'D19');
    pos(m.overheadSeconds?.[`job ${d}`], `overheadSeconds job ${d}`);
    pos(m.overheadSeconds?.[`first ${d}`], `overheadSeconds first ${d}`, true);
    pos(m.parseSeconds?.[d], `parseSeconds ${d}`);
  }
  if (!(m.multipliers?.evaluation >= 1.25)) bad.push(`multipliers.evaluation ${m.multipliers?.evaluation}`);
  if (!(m.multipliers?.overhead >= 1.25)) bad.push(`multipliers.overhead ${m.multipliers?.overhead}`);
  if (m.multipliers?.allowance !== 0.01) bad.push(`multipliers.allowance ${m.multipliers?.allowance}`);
  return bad;
};
// the AM4 record on top of validateSizing (A3): the AM4 identity, the freeze it was decided under, the amended bounds and
// unchanged ceilings, and a finite binding total and request within the bounds (a GO that the bounds do not support refuses)
export const validateSizingAm4 = (s: Sizing, am4FreezeSha256: string): string[] => {
  const bad = validateSizing(s);
  const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const binding = s.scenarios?.binding?.totalHours;

  if (s.amendment !== AMENDMENT_ID) bad.push(`amendment ${String(s.amendment)} ≠ ${AMENDMENT_ID}`);
  if (s.freeze !== am4FreezeSha256)
    bad.push(`freeze ${String(s.freeze).slice(0, 12)} ≠ the AM4 freeze ${am4FreezeSha256.slice(0, 12)}`);
  if (s.planBounds?.gpuJobHours !== PLAN_GPU_JOB_HOURS || s.planBounds?.evaluations !== PLAN_EVALUATIONS)
    bad.push(`planBounds ${JSON.stringify(s.planBounds)}`);
  if (s.ceilings?.gpuJobHours !== CEILING_GPU_JOB_HOURS || s.ceilings?.evaluations !== CEILING_EVALUATIONS)
    bad.push(`ceilings ${JSON.stringify(s.ceilings)}`);
  if (!fin(binding) || binding <= 0 || binding > PLAN_GPU_JOB_HOURS) bad.push(`binding total ${String(binding)} h`);
  if (!fin(s.requested) || !Number.isInteger(s.requested) || s.requested <= 0 || s.requested > PLAN_EVALUATIONS)
    bad.push(`requested ${String(s.requested)}`);
  return bad;
};
export const readSizing = (): Sizing => {
  if (!isSealed(sizingAm4File))
    throw new Error('no sealed AM4 sizing decision (results/plan/sizing-AM4.json): run size-am4');
  assertCommitted(sizingAm4File);
  if (!isSealed(freezeAm4File)) throw new Error('the AM4 freeze is not sealed (results/protocol-freeze-AM4.json)');

  const s = readJson<Sizing>(sizingAm4File);
  const bad = validateSizingAm4(s, sha256File(freezeAm4File));

  if (s.decision !== 'GO') throw new Error(`the AM4 sizing decision is ${s.decision}: no campaign job runs`);
  if (bad.length) throw new Error(`the AM4 sizing record does not validate: ${bad.join('; ')}`);
  return s;
};
// every campaign stage (round A/B/C incl. --resume, plan-b, plan-c, select, reproject and the drift checks): the official
// guards with the AM3 and AM4 links of the chain, AND the sealed, committed, validated GO record of the AM4 freeze
export const campaignGuards = (stage: string) => {
  const g = officialGuards(stage);
  const sizing = readSizing();

  if (sizing.freeze !== g.freezeSha256) throw new Error(`${stage}: the sizing record is not bound to the AM4 freeze`);
  return { ...g, sizing };
};
// the planning hours of one job under the sealed binding model (the launch guard; drift tracking); throws on a non-finite
// result (a missing model entry) or a non-integer count
export const plannedHoursOf = (
  sz: Sizing,
  door: string,
  evals: { nominal?: number; p1?: number; p2?: number },
  calls: { sliceDetail?: number; sliceDiagnostics?: number } = {}
) => {
  const m = sz.model;
  const n = [evals.nominal ?? 0, evals.p1 ?? 0, evals.p2 ?? 0, calls.sliceDetail ?? 0, calls.sliceDiagnostics ?? 0];

  if (n.some((x) => !Number.isInteger(x) || x < 0)) throw new Error(`plannedHoursOf ${door}: counts ${n.join(', ')}`);

  const e =
    n[0]! * m.secondsPerEvaluation[`nominal ${door}`]! +
    n[1]! * m.secondsPerEvaluation[`p1 ${door}`]! +
    n[2]! * m.secondsPerEvaluation[`p2 ${door}`]! +
    (n[3] ? n[3] * m.sliceCallSeconds[`slice-detail ${door}`]! : 0) +
    (n[4] ? n[4] * m.sliceCallSeconds[`slice-diagnostics ${door}`]! : 0);
  const h =
    ((e * m.multipliers.evaluation + m.overheadSeconds[`job ${door}`]! * m.multipliers.overhead) *
      (1 + m.multipliers.allowance)) /
    3600;

  if (!Number.isFinite(h) || h <= 0) throw new Error(`plannedHoursOf ${door}: ${h} (a model entry is missing)`);
  return h;
};

// causal order: a cutoff's round A needs the previous selection sealed AND committed; no later cutoff has started
export const foldGuard = (c: CutoffKey, round: Round | 'select', stage: string) => {
  const prev = cutoffs[c].previous;

  if (prev && !(isSealed(selectionFile(prev)) && isCommitted(selectionFile(prev))))
    throw new Error(
      `${stage}: the ${prev} selection is not sealed and committed (its slice door is ${cutoffs[c].door})`
    );
  for (const later of cutoffKeys.slice(cutoffKeys.indexOf(c) + 1))
    if (fs.existsSync(path.join(resultsDir, later))) throw new Error(`${stage}: the later ${later} cutoff has started`);
  if (fs.existsSync(selectionFile(c))) throw new Error(`${stage}: the ${c} selection exists (the cutoff is closed)`);
  if (round === 'A' && fs.existsSync(planFile(c, 'B'))) throw new Error(`${stage}: plan-B exists (round A is closed)`);
  if (round === 'B') {
    if (!(isSealed(planFile(c, 'B')) && isCommitted(planFile(c, 'B'))))
      throw new Error(`${stage}: plan-B is not sealed and committed`);
    if (fs.existsSync(planFile(c, 'C'))) throw new Error(`${stage}: plan-C exists (round B is closed)`);
  }
  if (round === 'C' && !(isSealed(planFile(c, 'C')) && isCommitted(planFile(c, 'C'))))
    throw new Error(`${stage}: plan-C is not sealed and committed`);
};

// every Lab call of this study returns pool records (PRec)
export const evalP = async (lab: EvalLab, items: readonly unknown[], tag: string) =>
  (await lab.evalMany(items as never, tag)) as unknown as PRec[];

// ----- configurations -----

export interface ConfigObj {
  key: string;
  subset: Subset;
  tuple: number[];
  members: Member[];
}
export const configOf = (c: CutoffKey, key: string): ConfigObj => {
  const { subset, tuple } = parseConfigKey(key);
  const banks = banksOf(c);

  return {
    key,
    subset,
    tuple,
    members: tuple.map((m, j) => ({ symbol: subset.symbols[j]!, cfg: banks[subset.symbols[j]!][m]!.cfg }))
  };
};
export const configAtRef = (c: CutoffKey, r: Ref) => {
  const s = subsets()[r.subset]!;

  return configOf(c, configKey(s, configAt(s, banksOf(c), r.config)));
};
export const activeOf = (members: readonly Member[]) => members.reduce((a, m) => a + activeInputs(m.cfg), 0);
export const isAllPlain = (c: CutoffKey, key: string) => {
  const { subset, tuple } = parseConfigKey(key);

  return tuple.every((m, j) => banksOf(c)[subset.symbols[j]!][m]!.plain);
};
export const memberIds = (c: CutoffKey, x: ConfigObj) => x.tuple.map((m, j) => banksOf(c)[x.subset.symbols[j]!][m]!.id);

const doors = () => doorAssignment().supersets;
const doorSubsets = (door: string) => subsetsOfDoor(doorAssignment(), door);
export const doorOfSubset = (name: string) => doorAssignment().doorOf[name]!;
const fileNameOf = (door: string) => door.replace(/\+/g, '_');

// ----- record readers -----

export interface ARecord {
  cutoff: CutoffKey;
  superset: string;
  subsets: string[];
  census: { columns: string[]; rows: CensusRow[] };
  p1: { key: string; strata: string[]; stats: SelectStats }[];
  shortfalls: { subset: string; missingPlain: string[] }[];
  slices: SliceRow[];
  sliceDiagnostics: unknown[];
}
export interface BRecord {
  p1: { key: string; strata: string[]; stats: SelectStats }[];
  p2: (P2Evidence & { subset: string; role: string; strata: string[] })[];
  bandChoice: Record<string, string>;
}
export interface CRecord {
  p2: (P2Evidence & { subset: string; role: string; strata: string[] })[];
}
const cacheA = new Map<string, ARecord>();
export const readA = (c: CutoffKey, door: string): ARecord => {
  const k = `${c}|${door}`;
  let x = cacheA.get(k);

  if (!x) {
    x = readSealed<ARecord>(recordFile(c, 'A', door));
    cacheA.set(k, x);
  }
  return x;
};
export const dropACache = () => cacheA.clear();

const statsRankable = (
  c: CutoffKey,
  key: string,
  stats: SelectStats,
  row: CensusRow,
  strata: readonly string[]
): Rankable & { strata: string[] } => ({
  key,
  id: stats.id,
  robust: stats.robust,
  p10: stats.p10,
  p90Dd: stats.p90Dd,
  bdLiq: row[C.bdLiq] as number,
  dd: row[C.dd] as number,
  plLiq: row[C.plLiq] as number,
  activeInputs: activeOf(configOf(c, key).members),
  strata: [...strata]
});

// ----- slices (P3: the previous fold's selections on this training door, which holds their slice) -----

export interface SliceRow {
  fold: CutoffKey;
  subset: string;
  key: string;
  id: string;
  boundary: string;
  slice: [string, string];
  legacy: SliceRun;
  flat: SliceRun;
}
interface SliceRun {
  sliceNet: number;
  sliceDd: number;
  boundaryEquity: number;
  wholeNet: number;
  wholeDd: number;
  envelope: ReturnType<typeof checkEnvelope>;
  lots: number;
  detailHash: string;
}
export const detailHashOf = (r: Record<string, unknown>) => {
  const x = { ...r };

  delete x.envelope;
  return canonHash(x);
};
export const sliceOptions = (fold: CutoffKey): { legacy: PoolEvalOptions; flat: PoolEvalOptions } => {
  const f = cutoffs[fold];

  if (!f.slice) throw new Error(`${fold} has no slice`);
  return { legacy: { ...BASE, boundaries: [f.end] }, flat: { ...BASE, boundaries: [f.end], fundFrom: f.slice[0] } };
};
const sliceRunOf = (r: PRec, where: string): SliceRun => {
  if (r.error) throw new Error(`${where}: ${r.error}`);

  const p = r.periods[0]!;

  return {
    sliceNet: p.after,
    sliceDd: p.dd,
    boundaryEquity: p.equity,
    wholeNet: r.net,
    wholeDd: r.dd,
    envelope: checkEnvelope(r.envelope, where),
    lots: r.lots,
    detailHash: detailHashOf(r as unknown as Record<string, unknown>)
  };
};

interface Selection {
  cutoff: CutoffKey;
  subsets: { subset: string; selected: { key: string; id: string } | null }[];
  diagnostics: { subset: string; key: string }[];
}

// ----- round A -----

// the round process options (A2): the AM3 storage rule (remove a complete job's superset dataset after its record is sealed)
export const roundOptions = { dropDatasets: false };
// the per-job timing log (A2; drift tracking reads this small file, never the sealed round records): appended after each
// round record is sealed; joined to the ledger's end row by job name
export const jobTimingFile = path.join(resultsDir, 'plan', 'job-timing.jsonl');
const appendJobTiming = (row: {
  cutoff: CutoffKey;
  round: Round;
  superset: string;
  job: string;
  timing: Record<string, { n: number; ms: number }>;
  plannedHours: number;
}) => {
  fs.mkdirSync(path.dirname(jobTimingFile), { recursive: true });
  fs.appendFileSync(jobTimingFile, `${JSON.stringify({ t: new Date().toISOString(), ...row })}\n`);
};

const roundAPlan = (c: CutoffKey, door: string) => {
  const banks = banksOf(c);
  const subs = doorSubsets(door);
  const prev = cutoffs[c].previous;
  const census = subs.flatMap((s) =>
    Array.from({ length: configCount(s, banks) }, (_v, i) => {
      const x = configOf(c, configKey(s, configAt(s, banks, i)));

      return { x, item: { pool: poolCandidate(x.members), options: BASE, risk: true as const } };
    })
  );
  const control = controlSample(c, banks);
  let slices: { fold: CutoffKey; x: ConfigObj }[] = [];
  let diags: { fold: CutoffKey; x: ConfigObj }[] = [];

  if (prev && cutoffs[prev].slice) {
    const sel = readSealed<Selection>(selectionFile(prev));
    const mine = new Set(subs.map((s) => s.name));

    slices = sel.subsets
      .filter((s) => s.selected && mine.has(s.subset))
      .map((s) => ({ fold: prev, x: configOf(prev, s.selected!.key) }));
    diags = sel.diagnostics.filter((d) => mine.has(d.subset)).map((d) => ({ fold: prev, x: configOf(prev, d.key) }));
  }
  return { banks, subs, census, control, slices, diags, prev };
};

export const runRoundA = async (c: CutoffKey, door: string, resume: boolean) => {
  const file = recordFile(c, 'A', door);
  const stage = `A ${c} ${door}`;
  const g = campaignGuards(stage);
  const sz = g.sizing;

  foldGuard(c, 'A', stage);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed`);

  const P = roundAPlan(c, door);
  // the a-priori strata (S1, S4, S7) before the job; S3 needs the census (inside the job)
  const apriori = roundAStrata(P.subs, null, P.banks, P.control).items;
  const sliceItems = P.slices.flatMap((s) => {
    const o = sliceOptions(s.fold);
    const pool = poolCandidate(s.x.members);

    return [
      { pool, options: o.legacy, detail: true as const, risk: true as const },
      { pool, options: o.flat, detail: true as const, risk: true as const }
    ];
  });
  const diagFams = P.diags.map((d) => ({
    d,
    fams: selectFamilies(d.x.members, d.fold).slice(0, sz.diagnosticDraws / 128)
  }));
  const famCache = new Map<string, ReturnType<typeof selectFamilies>>();
  const famsOf = (x: ConfigObj) => {
    let f = famCache.get(x.key);

    if (!f) {
      f = selectFamilies(x.members, c);
      famCache.set(x.key, f);
    }
    return f;
  };

  for (const a of apriori) famsOf(configAtRef(c, a.ref));

  const diagEvals = diagFams.reduce((a, d) => a + d.fams.reduce((x, f) => x + f.draws.length, 0), 0);
  const p1Bound = (apriori.length + P.subs.length) * DRAWS_PER_P1_CENTRE;
  const planned = P.census.length + sliceItems.length + diagEvals + p1Bound;
  const plannedHours = plannedHoursOf(
    sz,
    cutoffs[c].door,
    { nominal: P.census.length, p1: p1Bound },
    { sliceDetail: sliceItems.length ? 1 : 0, sliceDiagnostics: diagEvals ? 1 : 0 }
  );

  return withSd4Job({
    stage: 'A',
    job: jobNameOf(c, 'A', fileNameOf(door)),
    resume,
    definition: {
      cutoff: c,
      round: 'A',
      superset: door,
      freeze: g.freezeSha256,
      subsets: P.subs.map((s) => s.name),
      slices: P.slices.map((s) => s.x.key),
      diagnostics: P.diags.map((d) => d.x.key)
    },
    door: cutoffs[c].door,
    symbols: subsetByName(door).symbols,
    planned,
    plannedHours,
    diskBytes: planned * ARCHIVE_BYTES_PER_EVAL + datasetBytesOf(cutoffs[c].door),
    dropDataset: roundOptions.dropDatasets,
    body: async (lab) => {
      const t0 = Date.now();
      const timing: Record<string, { n: number; ms: number }> = {};
      const timed = async <T>(k: string, n: number, f: () => Promise<T>) => {
        const t = Date.now();
        const out = await f();

        timing[k] = { n, ms: Date.now() - t };
        return out;
      };

      // 1. slices and slice diagnostics of the previous fold (their records never enter this cutoff's selection)
      const sliceRecs = sliceItems.length
        ? await timed('slices', sliceItems.length, () => evalP(lab, sliceItems, `slices ${P.prev}`))
        : [];
      const slices: SliceRow[] = P.slices.map((s, i) => {
        const f = cutoffs[s.fold];

        return {
          fold: s.fold,
          subset: s.x.subset.name,
          key: s.x.key,
          id: sliceRecs[2 * i]!.id,
          boundary: f.end,
          slice: f.slice as [string, string],
          legacy: sliceRunOf(sliceRecs[2 * i]!, `${s.x.key} legacy`),
          flat: sliceRunOf(sliceRecs[2 * i + 1]!, `${s.x.key} flat`)
        };
      });
      const diagItems = diagFams.flatMap(({ d, fams }) =>
        fams.flatMap((f) =>
          f.draws.map((x) => ({ pool: x.candidate, options: sliceOptions(d.fold).legacy, risk: true as const }))
        )
      );
      const diagRecs = diagItems.length
        ? await timed('sliceDiagnostics', diagItems.length, () => evalP(lab, diagItems, `slice diagnostics ${P.prev}`))
        : [];
      let at = 0;
      const sliceDiagnostics = diagFams.map(({ d, fams }) => {
        const seen = new Set<string>();
        const recs: PRec[] = [];

        for (const f of fams)
          for (const x of f.draws) {
            const r = diagRecs[at++]!;

            if (!seen.has(x.id)) {
              seen.add(x.id);
              recs.push(r);
            }
          }

        const ok = recs.filter((r) => !r.error);
        const dds = ok.map((r) => r.periods[0]!.dd).sort((a, b) => a - b);
        const nets = ok.map((r) => r.periods[0]!.after).sort((a, b) => a - b);
        const k = dds.filter((x) => x > ceiling).length + (recs.length - ok.length);

        return {
          fold: d.fold,
          subset: d.x.subset.name,
          key: d.x.key,
          draws: recs.length,
          failed: recs.length - ok.length,
          medianSliceNet: r2(quantile(nets, 0.5)),
          p10SliceNet: r2(quantile(nets, 0.1)),
          medianSliceDd: r2(quantile(dds, 0.5)),
          p90SliceDd: r2(quantile(dds, 0.9)),
          breaches: k,
          breachShare: k / Math.max(1, recs.length),
          wilson95: wilson(k, recs.length),
          breaches35: dds.filter((x) => x > secondaryCeiling).length
        };
      });

      // 2. the census
      const censusRecs = await timed('census', P.census.length, () =>
        evalP(
          lab,
          P.census.map((x) => x.item),
          `census ${c}`
        )
      );
      const rows = P.census.map((x, i) => censusRow(x.x.key, x.item.pool, censusRecs[i]!));
      const recByKey = new Map(P.census.map((x, i) => [x.x.key, censusRecs[i]!]));
      const rowByKey = new Map(rows.map((r) => [r[C.key] as string, r]));
      const nominalOf = (s: Subset): Nominal[] =>
        Array.from({ length: configCount(s, P.banks) }, (_v, i) => {
          const row = rowByKey.get(configKey(s, configAt(s, P.banks, i)))!;

          return { subset: s.index, config: i, net: row[C.net] as number, riskPass: row[C.riskPass] === 1 };
        });

      // 3. the round-A strata (S3 now known) and their selection draws
      const strata = roundAStrata(P.subs, nominalOf, P.banks, P.control);
      const centres = strata.items.map((x) => ({ x: configAtRef(c, x.ref), strata: x.strata }));
      const p1Fams = centres.map((e) => famsOf(e.x));
      const p1Recs = await timed(
        'p1',
        p1Fams.reduce((a, f) => a + f.reduce((x, y) => x + y.draws.length, 0), 0),
        () =>
          evalP(
            lab,
            p1Fams.flatMap((f) => p1Items(f)),
            `P1 ${c}`
          )
      );

      at = 0;

      const p1 = centres.map((e, i) => {
        const n = p1Fams[i]!.reduce((a, f) => a + f.draws.length, 0);
        const recs = p1Recs.slice(at, at + n);

        at += n;
        return {
          key: e.x.key,
          strata: e.strata,
          stats: selectStatsOf(e.x.key, recByKey.get(e.x.key)!, p1Fams[i]!, recs)
        };
      });
      const tSeal = Date.now();
      const record = {
        study: 'MSD1-SD04',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        stage: 'A',
        cutoff: c,
        trainingDoor: cutoffs[c].door,
        superset: door,
        subsets: P.subs.map((s) => s.name),
        freeze: g.freezeSha256,
        head: g.head,
        previousSelection: P.prev
          ? { file: rel(selectionFile(P.prev)), sha256: sha256File(selectionFile(P.prev)) }
          : null,
        census: { columns: [...CENSUS_COLUMNS], rows },
        p1,
        shortfalls: strata.shortfalls,
        slices,
        sliceDiagnostics,
        requested: { fresh: lab.fresh, hits: lab.hits, planned },
        timing,
        plannedHours,
        bodySeconds: (Date.now() - t0) / 1000,
        finished: new Date().toISOString()
      };

      seal(file, record, stage);
      appendJobTiming({
        cutoff: c,
        round: 'A',
        superset: door,
        job: jobNameOf(c, 'A', fileNameOf(door)),
        timing,
        plannedHours
      });
      log(`${stage}: sealed (record ${((Date.now() - tSeal) / 1000).toFixed(1)} s)`);
      return record;
    }
  });
};

// ----- plan-B -----

export const runPlanB = (c: CutoffKey) => {
  const stage = `plan-B ${c}`;
  const g = campaignGuards(stage);

  foldGuard(c, 'A', stage);

  const banks = banksOf(c);
  const inputs: { file: string; sha256: string }[] = [];
  const all: Nominal[] = [];
  const assessed = new Set<string>();

  for (const d of doors()) {
    const f = recordFile(c, 'A', d.name);

    if (!isSealed(f)) throw new Error(`${stage}: ${rel(f)} is not sealed (round A incomplete)`);
    inputs.push({ file: rel(f), sha256: sha256File(f) });

    const a = readA(c, d.name);

    for (const row of a.census.rows) {
      const { subset, tuple } = parseConfigKey(row[C.key] as string);

      all.push({
        subset: subset.index,
        config: configIndexOf(subset, banks, tuple),
        net: row[C.net] as number,
        riskPass: row[C.riskPass] === 1
      });
    }
    for (const p of a.p1) assessed.add(p.key);
  }

  const census = subsets().reduce((a, s) => a + configCount(s, banks), 0);

  if (all.length !== census) throw new Error(`${stage}: ${all.length} census rows for ${census} configurations`);

  // the superset-door identity (PROTOCOL.md §4.3): every 1-book census row equals SD03's sealed centre (net and marked DD)
  const singles: { key: string; net: number; sd03Net: number; dd: number; sd03Dd: number }[] = [];

  for (const d of doors())
    for (const row of readA(c, d.name).census.rows) {
      const { subset, tuple } = parseConfigKey(row[C.key] as string);

      if (subset.size !== 1) continue;

      const m = banks[subset.symbols[0]!][tuple[0]!]!;

      singles.push({
        key: row[C.key] as string,
        net: row[C.net] as number,
        sd03Net: m.centreNet,
        dd: row[C.dd] as number,
        sd03Dd: m.centreDd
      });
    }

  const differ = singles.filter((x) => x.net !== x.sd03Net || x.dd !== x.sd03Dd);
  const expectedSingles = subsets()
    .filter((s) => s.size === 1)
    .reduce((a, s) => a + configCount(s, banks), 0);

  if (singles.length !== expectedSingles || differ.length)
    throw new Error(
      `${stage}: superset-door identity failed (${singles.length}/${expectedSingles} singles; ${differ.length} differ from SD03): ${JSON.stringify(differ.slice(0, 3))}`
    );

  const gs = globalStrata(c, all, banks);
  const remainder = gs.items
    .map((x) => ({ key: keyOfRef(x.ref, banks), strata: x.strata }))
    .filter((x) => !assessed.has(x.key));
  const byDoor: Record<string, { key: string; strata: string[] }[]> = {};

  for (const x of remainder) (byDoor[doorOfSubset(parseConfigKey(x.key).subset.name)] ??= []).push(x);
  dropACache();

  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    stage: 'plan-B',
    cutoff: c,
    freeze: g.freezeSha256,
    head: g.head,
    inputs,
    rule: 'PROTOCOL.md §7: S2 top-nominal (5,000 per size 3–5), S5 de-ewa (per size 1–5: DE, EWA, neither; promising order), S6 rescue (500 per size 3–5 below the cut; seeds rescue|cutoff|size); a centre already assessed in round A keeps its round-A statistics (no re-evaluation); the strata of every global centre are recorded here',
    supersetIdentity: { singles: singles.length, equalToSd03: singles.length - differ.length },
    cuts: gs.cuts,
    protection: gs.protection,
    globalStrata: gs.items.map((x) => ({ key: keyOfRef(x.ref, banks), strata: x.strata })),
    remainder: byDoor,
    counts: {
      global: gs.items.length,
      alreadyAssessed: gs.items.length - remainder.length,
      remainder: remainder.length,
      doors: Object.keys(byDoor).length
    },
    finished: new Date().toISOString()
  };

  seal(planFile(c, 'B'), record, stage);
  log(`${stage}: ${record.counts.remainder} remainder centres on ${record.counts.doors} doors`);
  return record;
};

// ----- round B -----

interface PlanB {
  globalStrata: { key: string; strata: string[] }[];
  remainder: Record<string, { key: string; strata: string[] }[]>;
}

const p2Of = async (
  lab: EvalLab,
  c: CutoffKey,
  list: { x: ConfigObj; role: string; strata: string[]; censusNet: number }[],
  tag: string
) => {
  if (!list.length) return [];

  const fams = list.map((e) => confirmFamilies(e.x.members, c));
  const items = list.flatMap((e, i) => p2Items(poolCandidate(e.x.members), fams[i]!));
  const recs = await evalP(lab, items, tag);
  let at = 0;

  return list.map((e, i) => {
    const n = 2 + 8 + fams[i]!.reduce((a, f) => a + f.draws.length, 0);
    const ev = p2EvidenceOf(e.x.key, poolCandidate(e.x.members), fams[i]!, recs.slice(at, at + n), e.censusNet);

    at += n;
    return { ...ev, subset: e.x.subset.name, role: e.role, strata: e.strata };
  });
};

// the largest round-B P1 call (≈ 128 centres × 257); a whole door's remainder can reach 4,375 × 257 ≈ 1.12M items
export const P1_CHUNK_ITEMS = 32_896;
export const runRoundB = async (c: CutoffKey, door: string, resume: boolean) => {
  const file = recordFile(c, 'B', door);
  const stage = `B ${c} ${door}`;
  const g = campaignGuards(stage);
  const sz = g.sizing;

  foldGuard(c, 'B', stage);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed`);

  const plan = readSealed<PlanB>(planFile(c, 'B'));
  const globalOf = new Map(plan.globalStrata.map((x) => [x.key, x.strata]));
  const a = readA(c, door);
  const rowOf = new Map(a.census.rows.map((r) => [r[C.key] as string, r]));
  const todo = (plan.remainder[door] ?? []).map((x) => ({ x: configOf(c, x.key), strata: x.strata }));
  const fams = todo.map((e) => selectFamilies(e.x.members, c));
  const subs = doorSubsets(door);
  const p1Planned = fams.reduce((s, f) => s + 1 + f.reduce((x, y) => x + y.draws.length, 0), 0);
  const p2Planned = subs.length * (1 + sz.runnerUps) * P2_PER_CENTRE;
  const planned = p1Planned + p2Planned;
  const plannedHours = plannedHoursOf(sz, cutoffs[c].door, { p1: p1Planned, p2: p2Planned });

  return withSd4Job({
    stage: 'B',
    job: jobNameOf(c, 'B', fileNameOf(door)),
    resume,
    definition: {
      cutoff: c,
      round: 'B',
      superset: door,
      freeze: g.freezeSha256,
      planB: sha256File(planFile(c, 'B')),
      runnerUps: sz.runnerUps
    },
    door: cutoffs[c].door,
    symbols: subsetByName(door).symbols,
    planned,
    plannedHours,
    diskBytes: planned * ARCHIVE_BYTES_PER_EVAL + datasetBytesOf(cutoffs[c].door),
    dropDataset: roundOptions.dropDatasets,
    body: async (lab) => {
      const t0 = Date.now();
      const timing: Record<string, { n: number; ms: number }> = {};
      const timed = async <T>(k: string, n: number, f: () => Promise<T>) => {
        const t = Date.now();
        const out = await f();

        timing[k] = { n, ms: Date.now() - t };
        return out;
      };
      // 1. the P1 remainder (the centre re-requested: identity with the census, then the 2 × 128 draws)
      const items = todo.flatMap((e, i) => [
        { pool: poolCandidate(e.x.members), options: BASE, risk: true as const },
        ...p1Items(fams[i]!)
      ]);
      // chunked in canonical order (A2, review finding 4): at most P1_CHUNK_ITEMS items per call; identical records
      const recs: PRec[] = [];

      if (items.length)
        await timed('p1', items.length, async () => {
          for (let k = 0; k < items.length; k += P1_CHUNK_ITEMS)
            for (const r of await evalP(lab, items.slice(k, k + P1_CHUNK_ITEMS), `P1 ${c} [${k}]`)) recs.push(r);
        });
      let at = 0;
      const p1 = todo.map((e, i) => {
        const centre = recs[at++]!;
        const n = fams[i]!.reduce((x, y) => x + y.draws.length, 0);
        const r = recs.slice(at, at + n);

        at += n;
        if (centre.error || centre.net !== (rowOf.get(e.x.key)![C.net] as number))
          throw new Error(`${e.x.key}: the P1 centre differs from its census record (identity)`);
        return { key: e.x.key, strata: e.strata, stats: selectStatsOf(e.x.key, centre, fams[i]!, r) };
      });
      // 2. per subset the band-choice over its complete P1 set (round A ∪ round B), then one runner-up when it fails
      const allP1 = [...a.p1, ...p1];
      const order: Record<string, (Rankable & { strata: string[] })[]> = {};

      for (const p of allP1) {
        const s = parseConfigKey(p.key).subset.name;
        const strata = [...new Set([...p.strata, ...(globalOf.get(p.key) ?? [])])].sort();

        (order[s] ??= []).push(statsRankable(c, p.key, p.stats, rowOf.get(p.key)!, strata));
      }

      const bandChoice: Record<string, string> = {};
      const first = subs.map((s) => {
        const o = robustOrder(order[s.name] ?? []);

        if (!o.length) throw new Error(`${s.name}: no P1 centre`);
        order[s.name] = o;
        bandChoice[s.name] = o[0]!.key;
        return {
          x: configOf(c, o[0]!.key),
          role: 'band-choice',
          strata: o[0]!.strata,
          censusNet: rowOf.get(o[0]!.key)![C.net] as number
        };
      });
      const p2 = await timed('p2', first.length * P2_PER_CENTRE, () => p2Of(lab, c, first, `P2 band-choice ${c}`));
      const runners = sz.runnerUps
        ? p2
            .filter((e) => !e.qualified)
            .flatMap((e) => {
              const o = order[e.subset]!.slice(1, 1 + sz.runnerUps);

              return o.map((x) => ({
                x: configOf(c, x.key),
                role: 'runner-up',
                strata: x.strata,
                censusNet: rowOf.get(x.key)![C.net] as number
              }));
            })
        : [];

      if (runners.length)
        p2.push(
          ...(await timed('p2RunnerUps', runners.length * P2_PER_CENTRE, () =>
            p2Of(lab, c, runners, `P2 runner-up ${c}`)
          ))
        );

      const record = {
        study: 'MSD1-SD04',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        stage: 'B',
        cutoff: c,
        trainingDoor: cutoffs[c].door,
        superset: door,
        freeze: g.freezeSha256,
        head: g.head,
        planB: { file: rel(planFile(c, 'B')), sha256: sha256File(planFile(c, 'B')) },
        roundA: { file: rel(recordFile(c, 'A', door)), sha256: sha256File(recordFile(c, 'A', door)) },
        p1,
        bandChoice,
        p2,
        requested: { fresh: lab.fresh, hits: lab.hits, planned },
        timing,
        plannedHours,
        bodySeconds: (Date.now() - t0) / 1000,
        finished: new Date().toISOString()
      };

      seal(file, record, stage);
      appendJobTiming({
        cutoff: c,
        round: 'B',
        superset: door,
        job: jobNameOf(c, 'B', fileNameOf(door)),
        timing,
        plannedHours
      });
      return record;
    }
  });
};

// ----- plan-C -----

export const runPlanC = (c: CutoffKey) => {
  const stage = `plan-C ${c}`;
  const g = campaignGuards(stage);

  foldGuard(c, 'B', stage);

  const plan = readSealed<PlanB>(planFile(c, 'B'));
  const globalOf = new Map(plan.globalStrata.map((x) => [x.key, x.strata]));
  const inputs: { file: string; sha256: string }[] = [];
  const all: (Rankable & { strata: string[]; centreNet: number; riskPass: boolean })[] = [];
  const qualifiedAlready = new Set<string>();

  for (const d of doors()) {
    const fb = recordFile(c, 'B', d.name);

    if (!isSealed(fb)) throw new Error(`${stage}: ${rel(fb)} is not sealed (round B incomplete)`);
    inputs.push({ file: rel(fb), sha256: sha256File(fb) });

    const a = readA(c, d.name);
    const b = readSealed<BRecord>(fb);
    const rowOf = new Map(a.census.rows.map((r) => [r[C.key] as string, r]));

    for (const p of [...a.p1, ...b.p1]) {
      const row = rowOf.get(p.key)!;

      all.push({
        ...statsRankable(c, p.key, p.stats, row, [...new Set([...p.strata, ...(globalOf.get(p.key) ?? [])])].sort()),
        centreNet: row[C.net] as number,
        riskPass: row[C.riskPass] === 1
      });
    }
    for (const e of b.p2) qualifiedAlready.add(e.key);
    dropACache();
  }

  const L = globalP2List(all);
  const list = [
    ...L.top.map((x, i) => ({ key: x.key, strata: x.strata, rank: i + 1, why: 'top-600' })),
    ...L.added.map((x) => ({ key: x.key, strata: x.strata, rank: all.length, why: 'protected' })),
    ...L.profit.map((x) => ({ key: x.key, strata: x.strata, rank: all.length, why: 'centre-profit' }))
  ];
  const remainder: Record<string, { key: string; strata: string[]; why: string }[]> = {};

  for (const x of list.filter((x) => !qualifiedAlready.has(x.key)))
    (remainder[doorOfSubset(parseConfigKey(x.key).subset.name)] ??= []).push({
      key: x.key,
      strata: x.strata,
      why: x.why
    });

  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    stage: 'plan-C',
    cutoff: c,
    freeze: g.freezeSha256,
    head: g.head,
    inputs,
    rule: 'PROTOCOL.md §8.3: the first 600 of the robust order over every P1 centre of the cutoff, then protected (S4 plain, S6 rescue, S7 control) centres in robust order until ≥ 100 protected are listed, then the first 250 not yet listed of the centre-profit order (risk-pass centres by centre net; standard §2.4 promotion guard); centres already P2-tested in round B are not repeated',
    p1Centres: all.length,
    list,
    protectedListed: L.protectedListed,
    remainder,
    counts: {
      listed: list.length,
      alreadyQualified: list.filter((x) => qualifiedAlready.has(x.key)).length,
      remainder: Object.values(remainder).flat().length,
      doors: Object.keys(remainder).length
    },
    finished: new Date().toISOString()
  };

  seal(planFile(c, 'C'), record, stage);
  log(`${stage}: ${record.counts.remainder} centres on ${record.counts.doors} doors`);
  return record;
};

// ----- round C -----

export const runRoundC = async (c: CutoffKey, door: string, resume: boolean) => {
  const file = recordFile(c, 'C', door);
  const stage = `C ${c} ${door}`;
  const g = campaignGuards(stage);
  const sz = g.sizing;

  foldGuard(c, 'C', stage);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed`);

  const plan = readSealed<{ remainder: Record<string, { key: string; strata: string[]; why: string }[]> }>(
    planFile(c, 'C')
  );
  const todo = plan.remainder[door] ?? [];

  if (!todo.length) throw new Error(`${stage}: no plan-C centre on this door`);

  const a = readA(c, door);
  const rowOf = new Map(a.census.rows.map((r) => [r[C.key] as string, r]));
  const planned = todo.length * P2_PER_CENTRE;
  const plannedHours = plannedHoursOf(sz, cutoffs[c].door, { p2: planned });

  return withSd4Job({
    stage: 'C',
    job: jobNameOf(c, 'C', fileNameOf(door)),
    resume,
    definition: { cutoff: c, round: 'C', superset: door, freeze: g.freezeSha256, planC: sha256File(planFile(c, 'C')) },
    door: cutoffs[c].door,
    symbols: subsetByName(door).symbols,
    planned,
    plannedHours,
    diskBytes: planned * ARCHIVE_BYTES_PER_EVAL + datasetBytesOf(cutoffs[c].door),
    dropDataset: roundOptions.dropDatasets,
    body: async (lab) => {
      const t0 = Date.now();
      const tP2 = Date.now();
      const p2 = await p2Of(
        lab,
        c,
        todo.map((x) => ({
          x: configOf(c, x.key),
          role: x.why,
          strata: x.strata,
          censusNet: rowOf.get(x.key)![C.net] as number
        })),
        `P2 ${c}`
      );
      const timing = { p2: { n: planned, ms: Date.now() - tP2 } };
      const record = {
        study: 'MSD1-SD04',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        stage: 'C',
        cutoff: c,
        trainingDoor: cutoffs[c].door,
        superset: door,
        freeze: g.freezeSha256,
        head: g.head,
        planC: { file: rel(planFile(c, 'C')), sha256: sha256File(planFile(c, 'C')) },
        p2,
        requested: { fresh: lab.fresh, hits: lab.hits, planned },
        timing,
        plannedHours,
        bodySeconds: (Date.now() - t0) / 1000,
        finished: new Date().toISOString()
      };

      seal(file, record, stage);
      appendJobTiming({
        cutoff: c,
        round: 'C',
        superset: door,
        job: jobNameOf(c, 'C', fileNameOf(door)),
        timing,
        plannedHours
      });
      return record;
    }
  });
};

// ----- select -----

export const runSelect = (c: CutoffKey) => {
  const stage = `select ${c}`;
  const g = campaignGuards(stage);

  foldGuard(c, 'select', stage);

  const plan = readSealed<PlanB>(planFile(c, 'B'));
  const globalOf = new Map(plan.globalStrata.map((x) => [x.key, x.strata]));
  const inputs: { file: string; sha256: string }[] = [];
  const evidence: Record<
    string,
    (Rankable & { strata: string[]; qualified: boolean; role: string; failed: string[]; secondary35: boolean })[]
  > = {};
  const p1Count: Record<string, number> = {};
  assertCommitted(planFile(c, 'C'));

  const planC = readSealed<{ remainder: Record<string, unknown[]> }>(planFile(c, 'C'));

  for (const d of doors()) {
    const fb = recordFile(c, 'B', d.name);
    const fc = recordFile(c, 'C', d.name);

    if (!isSealed(fb)) throw new Error(`${stage}: ${rel(fb)} is not sealed`);
    if ((planC.remainder[d.name]?.length ?? 0) > 0 && !isSealed(fc))
      throw new Error(`${stage}: ${rel(fc)} is not sealed`);
    inputs.push({ file: rel(fb), sha256: sha256File(fb) });

    const a = readA(c, d.name);
    const b = readSealed<BRecord>(fb);
    const cc = isSealed(fc) ? readSealed<CRecord>(fc) : { p2: [] };

    if (isSealed(fc)) inputs.push({ file: rel(fc), sha256: sha256File(fc) });

    const rowOf = new Map(a.census.rows.map((r) => [r[C.key] as string, r]));
    const statsOf = new Map([...a.p1, ...b.p1].map((p) => [p.key, p]));

    for (const p of [...a.p1, ...b.p1]) {
      const s = parseConfigKey(p.key).subset.name;

      p1Count[s] = (p1Count[s] ?? 0) + 1;
    }
    for (const e of [...b.p2, ...cc.p2]) {
      const p = statsOf.get(e.key);

      if (!p) throw new Error(`${e.key}: a P2 centre without P1 statistics`);
      (evidence[e.subset] ??= []).push({
        ...statsRankable(
          c,
          e.key,
          p.stats,
          rowOf.get(e.key)!,
          [...new Set([...p.strata, ...(globalOf.get(e.key) ?? [])])].sort()
        ),
        qualified: e.qualified,
        role: e.role,
        failed: e.failed,
        secondary35: e.secondary35.qualified
      });
    }
    dropACache();
  }

  const rows = subsets().map((s) => {
    const ev = evidence[s.name] ?? [];
    const q = robustOrder(ev.filter((e) => e.qualified));
    const chosen = q[0] ?? null;

    return {
      subset: s.name,
      size: s.size,
      p1Centres: p1Count[s.name] ?? 0,
      tested: ev.map((e) => ({ key: e.key, role: e.role, qualified: e.qualified, failed: e.failed })),
      qualified: q.length,
      selected: chosen
        ? {
            key: chosen.key,
            id: chosen.id,
            members: memberIds(c, configOf(c, chosen.key)),
            robust: chosen.robust,
            p10: chosen.p10,
            p90Dd: chosen.p90Dd,
            strata: chosen.strata,
            secondary35: chosen.secondary35
          }
        : null,
      abstention: chosen ? null : ev.length ? 'no tested centre passed Q1–Q6' : 'no centre tested'
    };
  });
  // the P2 ranking: every qualified centre of the cutoff in the robust order (selection statistics only)
  const qualifiedAll = robustOrder(
    Object.values(evidence)
      .flat()
      .filter((e) => e.qualified)
  ).map((e, i) => ({
    rank: i + 1,
    key: e.key,
    subset: parseConfigKey(e.key).subset.name,
    robust: e.robust,
    p10: e.p10
  }));
  // the next fold's slice diagnostics (prior-only): protected groups first, then the robust order of selected centres
  const sel = rows.filter((r) => r.selected);
  const selOrder = robustOrder(sel.map((r) => evidence[r.subset]!.find((e) => e.key === r.selected!.key)!));
  const diag: { subset: string; key: string; why: string }[] = [];
  const addDiag = (e: (typeof selOrder)[number] | undefined, why: string) => {
    if (e && !diag.some((d) => d.key === e.key) && diag.length < SLICE_DIAGNOSTICS_PER_FOLD)
      diag.push({ subset: parseConfigKey(e.key).subset.name, key: e.key, why });
  };
  const has = (e: (typeof selOrder)[number], sym: string) =>
    parseConfigKey(e.key).subset.symbols.includes(sym as never);

  if (cutoffs[c].slice) {
    addDiag(
      selOrder.find((e) => has(e, 'DE')),
      'protected: best DE-containing'
    );
    addDiag(
      selOrder.find((e) => has(e, 'EWA')),
      'protected: best EWA-containing'
    );
    addDiag(
      selOrder.find((e) => !has(e, 'DE') && !has(e, 'EWA')),
      'protected: best neither'
    );
    addDiag(
      selOrder.find((e) => isAllPlain(c, e.key)),
      'protected: best all-plain'
    );
    for (let k = 1; k <= 5; k++)
      addDiag(
        selOrder.find((e) => parseConfigKey(e.key).subset.size === k),
        `protected: best size ${k}`
      );
    for (const e of selOrder) addDiag(e, 'robust order');
  }

  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    stage: 'select',
    cutoff: c,
    freeze: g.freezeSha256,
    head: g.head,
    rule: 'PROTOCOL.md §8.4: per subset the first QUALIFIED P2 centre of the robust order (selection statistics only; confirmation never ranks); none = abstention. Diagnostics (§9.3): protected groups then the robust order of the selected centres, 50 per fold, report-only',
    inputs,
    subsets: rows,
    counts: { selected: sel.length, abstained: rows.length - sel.length, qualifiedCentres: qualifiedAll.length },
    ranking: qualifiedAll,
    diagnostics: diag,
    finished: new Date().toISOString()
  };

  seal(selectionFile(c), record, stage);
  log(`${stage}: ${record.counts.selected} selected, ${record.counts.abstained} abstained`);
  return record;
};

// ----- round sweeps (one process; one job at a time; fail fast) -----

export const pendingDoors = (c: CutoffKey, round: Round) => {
  if (round === 'C') {
    const plan = readSealed<{ remainder: Record<string, unknown[]> }>(planFile(c, 'C'));

    return doors()
      .map((d) => d.name)
      .filter((d) => (plan.remainder[d]?.length ?? 0) > 0 && !fs.existsSync(recordFile(c, 'C', d)));
  }
  return doors()
    .map((d) => d.name)
    .filter((d) => !fs.existsSync(recordFile(c, round, d)));
};

// the drift check reprojects the campaign every CHECK_EVERY jobs and after the round; a `false` answer stops the round
// between jobs
export const CHECK_EVERY = 25;
export const runRound = async (
  c: CutoffKey,
  round: Round,
  o: {
    resume: boolean;
    limit?: number;
    dropDatasets?: boolean;
    check?: (where: { cutoff: CutoffKey; round: Round; done: number; of: number }) => boolean;
  }
) => {
  const todo = pendingDoors(c, round).slice(0, o.limit ?? Infinity);
  const run = round === 'A' ? runRoundA : round === 'B' ? runRoundB : runRoundC;
  let n = 0;
  let stopped = false;

  roundOptions.dropDatasets = o.dropDatasets ?? false;
  for (const door of todo) {
    const job = jobNameOf(c, round, fileNameOf(door));
    const exists = fs.existsSync(path.join(resultsDir, 'jobs', job, 'job.json'));

    if (exists && !o.resume) throw new Error(`${job} exists without a sealed record: rerun with --resume`);
    await run(c, door, exists);
    n++;
    if (round !== 'A') dropACache(); // A2 (review finding 6): one door's round-A record per job, never the whole round
    if (global.gc) global.gc();
    if (n % CHECK_EVERY === 0) {
      const u = usage();

      log(`${c} ${round}: ${n}/${todo.length} doors; ledger ${u.gpuJobHours.toFixed(3)} h, ${u.requested} requested`);
      if (o.check && n < todo.length && !o.check({ cutoff: c, round, done: n, of: todo.length })) {
        stopped = true;
        break;
      }
    }
  }
  log(
    `${c} ${round}: ${n} doors done; ${pendingDoors(c, round).length} pending${stopped ? ' (STOPPED by the drift check)' : ''}`
  );
  return { n, stopped };
};

export const gateChargeOf = () => GATE_CHARGE;
export const p1Quota = () => P1;
export const runnerUpsDefault = RUNNER_UPS;
