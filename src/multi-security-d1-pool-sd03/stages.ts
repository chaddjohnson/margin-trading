// MSD1-SD03 stages (PROTOCOL.md §7–§11). Official stages run only from a commit, after the sealed, committed protocol
// freeze, through jobs.ts (the official GPU gate). Per fold (C19 → C21 → C23 → C24), strictly in order:
//
//   symbol  <cut> <SYM>   ONE official job on the cutoff's door: broad lanes (9 cells × 8) → replicate rounds (≤ 2) →
//                         broad qualification → refinement plan → refinement lanes → refinement qualification → the
//                         symbol's bank; each part sealed as it completes (a rerun with --resume skips sealed parts and
//                         replays the interrupted one from the job's archive)
//   select  <cut>         (no evaluation) every symbol's bank → the cutoff selection record; COMMITTED before any later door
//   slice   <cut> <SYM>   (C19/C21/C23) one official job on the NEXT door: each bank member (and diagnostic seed) as one
//                         continuous run from 2016-01-04 with the cutoff close as boundary (the legacy chain row), the
//                         flat-start run (fundFrom = the slice's first session), and the 2 × 128 selection draws on the slice
//   slices  <cut>         (no evaluation) the aggregated slice record; COMMITTED before the next cutoff's symbol jobs
//   sequential            (no evaluation, after C23's slices) the chains (tools/…/sd03/replay.ts adds the CPU slice-window
//                         banked DD / principal loss and the GPU/CPU identity, diagnostic purpose)
//   pilot <SYM> <door>    the frozen pilot (timing only): one broad lane per cell (replicate R901) + their qualification
//   size                  (no evaluation) the sizing decision from the sealed pilot records (PROTOCOL.md §8.3)
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { fidelity } from '../vg-l0-risk-families/qualify.ts';
import type { DRec, SRec } from '../vg-l0-full-joint/evaluate.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import type { LaneResult, LaneSpec, Seed } from './search.ts';
import { runLanes, roundTrigger, unionState } from './lanes.ts';
import {
  type Kind,
  PILOT_REPLICATE,
  REFINE_LANE_OPTIONS,
  archiveBytesPerFresh,
  firstReplicate,
  laneCaps,
  perMemberMax,
  perSubject,
  refineLanes,
  refineQuotaFull,
  replicates,
  schedules
} from './budget.ts';
import {
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  type CutoffKey,
  type DoorName,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  SYMBOLS,
  type Sym,
  armOptions,
  armPolicy,
  ceiling,
  cutoffKeys,
  cutoffs,
  foldKeys,
  freezeFile,
  log,
  r2,
  repoRoot,
  resultsDir,
  sd03Dir,
  secondaryCeiling,
  effectiveSizingFile,
  sizingAm1File,
  sizingFile
} from './context.ts';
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
import { type Evidence, type Member, famOf, drawsOf, qualifyMembers, sealedEvidence, stresses } from './qualify.ts';
import { PLAIN_CELL, type Cfg, canonicalCfg, cellOf, cfgId, laneCells } from './space.ts';
import { bankOf, refineCells, robustOrder, selectionSummary } from './select.ts';
import { doorPinsSha } from './doors.ts';
import { jobNameOf, usage, withSd3Job } from './jobs.ts';
import { candidateOf, legacyOf, poolOptionsOf } from './adapter.ts';
import { canonHash } from '../gpu-backend/canon.ts';

// ----- paths -----

export const searchFile = (cut: CutoffKey, sym: Sym, part: string) =>
  path.join(resultsDir, 'search', cut, `${sym}-${part}.json`);
export const roundFile = (cut: CutoffKey, sym: Sym, k: number) =>
  path.join(resultsDir, 'rounds', cut, `${sym}-${k}.json`);
export type QStage = 'broad' | 'refine';
export const qualificationFile = (cut: CutoffKey, sym: Sym, stage: QStage) =>
  path.join(resultsDir, 'qualification', cut, `${sym}-${stage}.json`);
export const refinePlanFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'refine-plan', cut, `${sym}.json`);
export const symSelectionFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'selection', cut, `${sym}.json`);
export const selectionFile = (cut: CutoffKey) => path.join(resultsDir, 'selection', `${cut}.json`);
export const symSliceFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'slices', cut, `${sym}.json`);
export const sliceFile = (cut: CutoffKey) => path.join(resultsDir, 'slices', `${cut}.json`);
export const replayFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'replay', cut, `${sym}.json`);
export const pilotFile = (sym: Sym, door: DoorName) => path.join(resultsDir, 'pilot', `${sym}-${door}.json`);
export const matchedFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'matched', cut, `${sym}.json`);
export const lotRowsFile = (cut: CutoffKey, sym: Sym, stage: QStage) =>
  path.join(sd03Dir, 'cache', 'lot-rows', `${cut}-${sym}-${stage}.json`);
export const amendmentsDir = path.join(resultsDir, 'amendments');
export const studyDocs = [
  'research/multi-security-d1-pool/security-discovery03/PROTOCOL.md',
  'research/multi-security-d1-pool/security-discovery03/AMENDMENTS.md',
  'research/multi-security-d1-pool/security-discovery03/STANDARD_ADOPTION.json'
];

// ----- the pilot plan (PROTOCOL.md §8.2) -----

export const PILOT: { symbol: Sym; door: DoorName }[] = [
  { symbol: 'DE', door: 'D19' },
  { symbol: 'DE', door: 'D24' },
  { symbol: 'ITB', door: 'D19' },
  { symbol: 'ITB', door: 'D24' }
];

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

export const officialGuards = (stage: string) => {
  requireStandardAdoption(sd03Dir, { repoRoot });
  if (!isSealed(freezeFile)) throw new Error(`${stage}: the protocol is not frozen (results/protocol-freeze.json)`);
  assertCommitted(freezeFile);

  const fz = readJson<Freeze>(freezeFile);
  const protocolSha = sha256File(path.join(sd03Dir, 'PROTOCOL.md'));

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
  return { freeze: fz, head: headCommit(), branch: branchName() };
};

// the fold order: a cutoff's symbol jobs need the previous fold's aggregated slice record sealed and committed; no later
// cutoff may have started; the cutoff selection may not exist
export const foldGuard = (cut: CutoffKey, stage: string) => {
  const prev = cutoffs[cut].previous;

  if (prev && !(isSealed(sliceFile(prev)) && isCommitted(sliceFile(prev))))
    throw new Error(`${stage}: the ${prev} fold is not complete (its slice record is not sealed and committed)`);
  for (const later of cutoffKeys.slice(cutoffKeys.indexOf(cut) + 1))
    if (fs.existsSync(path.join(resultsDir, 'search', later)))
      throw new Error(`${stage}: the later ${later} cutoff has started`);
  if (fs.existsSync(selectionFile(cut))) throw new Error(`${stage}: the ${cut} selection exists`);
};

const definitionOf = (stage: string, extra: Record<string, unknown>) => ({
  study: 'MSD1-SD03',
  protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
  protocolSha256: readJson<Freeze>(freezeFile).protocol.sha256,
  frozenCodeDigest: readJson<Freeze>(freezeFile).codeDigest,
  stage,
  ...extra
});

const computeOf = (lab: EvalLab, fresh0: number, hits0: number, t0: number) => ({
  fresh: lab.fresh - fresh0,
  archiveHits: lab.hits - hits0,
  lab: lab.compute,
  wallSeconds: Math.round((Date.now() - t0) / 100) / 10
});

// ----- lane specs (seed key = the lane key WITHOUT the symbol: common random numbers across symbols) -----

export const replicateOf = (i: number) => firstReplicate + i;
export const broadSpec = (cut: string, laneCell: string, r: number): LaneSpec => {
  const key = `${cut}/D/broad/${laneCell}/R${r}`;

  return {
    key,
    seedKey: key,
    position: key,
    stage: 'broad',
    replicate: r,
    cutoff: cut,
    kind: 'indep',
    res: 'coarse',
    cell: cellOf(laneCell)
  };
};
const baseReplicates = () => Array.from({ length: replicates.base }, (_v, i) => replicateOf(i));
export const broadSpecs = (cut: CutoffKey) =>
  laneCells().flatMap((c) => baseReplicates().map((r) => broadSpec(cut, c.laneCell, r)));

export const refineSpecs = (cut: CutoffKey, sym: Sym, L: number): LaneSpec[] => {
  const plan = readSealed<{ cells: { cell: string; seeds: string[]; focus: string[] }[] }>(refinePlanFile(cut, sym));
  const broad = readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, 'broad')).evidence;
  const byLabel = new Map(broad.map((e) => [e.label, e]));

  return plan.cells.flatMap((p) =>
    Array.from({ length: L }, (_v, i) => {
      const r = replicateOf(i);
      const key = `${cut}/D/refine/${p.cell}/R${r}`;
      const seeds: Seed[] = p.seeds.map((label) => ({
        label,
        cfg: canonicalCfg(byLabel.get(label)!.cfg as Cfg),
        focus: p.focus.includes(label)
      }));

      return {
        key,
        seedKey: key,
        position: key,
        stage: 'refine' as const,
        replicate: r,
        cutoff: cut,
        kind: 'refine' as const,
        res: 'fine' as const,
        cell: cellOf(p.cell),
        seeds
      };
    })
  );
};

// ----- members and qualification -----

const membersOfLanes = (lanes: readonly LaneResult[], sym: Sym): Member[] =>
  lanes.flatMap((l) =>
    l.shortlist.map((p, i) => {
      const label = `${sym}:${l.key}#${i + 1} ${p.pick}`;

      return {
        symbol: sym as never,
        label,
        arm: 'D' as const,
        lane: l.key,
        stage: l.stage as 'broad' | 'refine',
        replicate: l.replicate,
        cfg: canonicalCfg(p.cfg as Cfg),
        pick: p.pick,
        sources: [{ label, lane: l.key, pick: p.pick }]
      };
    })
  );

const dedupe = (
  members: Member[],
  duplicates: { label: string; sameAs: string }[],
  known = new Map<string, string>()
) => {
  const seen = new Map<string, Member>();

  return members.filter((m) => {
    const id = cfgId(m.cfg as Cfg);
    const k = known.get(id);

    if (k) {
      duplicates.push({ label: m.label, sameAs: k });
      return false;
    }

    const same = seen.get(id);

    if (same) {
      duplicates.push({ label: m.label, sameAs: same.label });
      same.sources.push(...m.sources);
      return false;
    }
    seen.set(id, m);
    return true;
  });
};

const qualifyPart = async (
  lab: EvalLab,
  cut: CutoffKey,
  sym: Sym,
  stage: QStage,
  lanes: readonly LaneResult[],
  ctx: { job: { id: string }; attestation: string; backend: string },
  head: string,
  known?: Map<string, string>
) => {
  const file = qualificationFile(cut, sym, stage);
  const duplicates: { label: string; sameAs: string }[] = [];
  const members = dedupe(membersOfLanes(lanes, sym), duplicates, known);
  const t0 = Date.now();
  const fresh0 = lab.fresh;
  const hits0 = lab.hits;
  const { evidence, requested } = members.length
    ? await qualifyMembers(lab, members, cut)
    : { evidence: [], requested: 0 };

  if (requested > members.length * perMemberMax) throw new Error(`qualify ${cut} ${sym} ${stage}: over the bound`);
  fs.mkdirSync(path.dirname(lotRowsFile(cut, sym, stage)), { recursive: true });
  fs.writeFileSync(
    lotRowsFile(cut, sym, stage),
    JSON.stringify(evidence.map((e) => ({ label: e.label, rows: e.risk.rows })))
  );

  const byLane: Record<string, { members: number; qualified: number; failed: Record<string, number> }> = {};

  for (const e of evidence) {
    const c = (byLane[e.laneCell ?? '-'] ??= { members: 0, qualified: 0, failed: {} });

    c.members++;
    if (e.qualified) c.qualified++;
    for (const f of e.failed) c.failed[f] = (c.failed[f] ?? 0) + 1;
  }

  const record = {
    stage: 'qualification',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbol: sym,
    qualificationStage: stage,
    door: cutoffs[cut].door,
    job: ctx.job.id,
    attestation: ctx.attestation,
    backend: ctx.backend,
    head,
    members: evidence.length,
    qualified: evidence.filter((e) => e.qualified).length,
    secondary35Qualified: evidence.filter((e) => e.secondary35.qualified).length,
    duplicates,
    byLane,
    evidence: evidence.map(sealedEvidence),
    lotRows: { file: rel(lotRowsFile(cut, sym, stage)), sha256: sha256File(lotRowsFile(cut, sym, stage)) },
    requested,
    compute: computeOf(lab, fresh0, hits0, t0),
    finished: new Date().toISOString()
  };

  seal(file, record, `qualify ${cut} ${sym} ${stage}`);
  log(`qualify ${cut} ${sym} ${stage}: ${record.qualified} of ${record.members} qualified`);
  return record;
};

// ----- the matched references: each bank pick with a feature ON re-qualified with each active feature OFF and both OFF -----
export const MATCHED_MAX = 5 * 3; // ≤ 5 picks × ≤ 3 variants
export const MATCHED_EXPECTED = 10; // planning only

export const matchedVariants = (c: Cfg): { tag: string; cfg: Cfg }[] => {
  const out: { tag: string; cfg: Cfg }[] = [];

  if (c.sd3.cap !== null) out.push({ tag: 'cap OFF', cfg: canonicalCfg({ ...c, sd3: { cap: null, em: c.sd3.em } }) });
  if (c.sd3.em) out.push({ tag: 'emergency OFF', cfg: canonicalCfg({ ...c, sd3: { cap: c.sd3.cap, em: false } }) });
  if (c.sd3.cap !== null && c.sd3.em)
    out.push({ tag: 'cap and emergency OFF', cfg: canonicalCfg({ ...c, sd3: { cap: null, em: false } }) });
  return out;
};

const runMatched = async (
  lab: EvalLab,
  cut: CutoffKey,
  sym: Sym,
  ctx: { job: { id: string }; attestation: string; backend: string },
  head: string
) => {
  const all = symEvidence(cut, sym);
  const byLabel = new Map(all.map((e) => [e.label, e]));
  const byId = new Map(all.map((e) => [e.id, e]));
  const bank = readSealed<{ bank: ReturnType<typeof bankOf> }>(symSelectionFile(cut, sym)).bank;
  const pairs: { pick: string; role: string; tag: string; label: string; id: string; reusedFrom: string | null }[] = [];
  const members: Member[] = [];

  for (const p of bank.picks) {
    const e = byLabel.get(p.label)!;

    for (const v of matchedVariants(e.cfg as Cfg)) {
      const id = cfgId(v.cfg);
      const known = byId.get(id);
      const label = `${p.label} ~${v.tag}`;

      pairs.push({
        pick: p.label,
        role: p.role,
        tag: v.tag,
        label: known ? known.label : label,
        id,
        reusedFrom: known ? known.label : null
      });
      if (known || members.some((m) => cfgId(m.cfg as Cfg) === id)) continue;
      members.push({
        symbol: sym as never,
        label,
        arm: 'D',
        lane: e.lane,
        stage: e.stage as never,
        replicate: e.replicate ?? null,
        cfg: v.cfg as never,
        pick: `matched ${v.tag}`,
        sources: [{ label, lane: e.lane, pick: `matched reference of ${p.label}` }]
      } as Member);
    }
  }
  if (members.length > MATCHED_MAX) throw new Error(`matched ${cut} ${sym}: ${members.length} > ${MATCHED_MAX}`);

  const t0 = Date.now();
  const fresh0 = lab.fresh;
  const hits0 = lab.hits;
  const { evidence, requested } = members.length
    ? await qualifyMembers(lab, members, cut)
    : { evidence: [], requested: 0 };

  seal(
    matchedFile(cut, sym),
    {
      stage: 'matched references (report-only)',
      protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
      cutoff: cut,
      symbol: sym,
      rule: 'PROTOCOL.md §10.4: each bank pick whose cap or emergency is ON, re-qualified (Q1–Q6, the same draws) with each active feature OFF and with both OFF; an identical configuration already qualified at this cutoff is reused; never a selection, ranking or bank input',
      job: ctx.job.id,
      attestation: ctx.attestation,
      backend: ctx.backend,
      head,
      pairs,
      evidence: evidence.map(sealedEvidence),
      requested,
      compute: computeOf(lab, fresh0, hits0, t0),
      finished: new Date().toISOString()
    },
    `matched ${cut} ${sym}`
  );
};

// ----- planning bounds of a symbol job (frozen formulas; the measured sizing record supplies L and the rates) -----

interface Sizing {
  decision: { refineLanes: number | null };
  rates: Record<DoorName, { requestedPerSecond: number }>;
  jobOverheadSeconds: number;
  perLane: Record<DoorName, { broad: number }>;
  refinePerBroadLane: number;
}
const readSizing = () => readJson<Sizing>(effectiveSizingFile()); // AM1's record once it exists

export const symbolBound = (L: number) => {
  const broadLanes = laneCells().length * (replicates.base + replicates.maxRounds);
  const qBroad = broadLanes * schedules.broad.shortlist * perMemberMax;
  const refineLanesN = (refineQuotaFull + 1) * L;
  const qRefine = refineLanesN * schedules.refine.shortlist * perMemberMax;

  return broadLanes * laneCaps.broad + qBroad + refineLanesN * laneCaps.refine + qRefine + MATCHED_MAX * perMemberMax;
};
// base: the broad replicates per cell (frozen 1.0.0: 8; AM1: 6 = replicates.base); rounds: the replicate rounds assumed
// (the planning case 1; AM1's worst case 2 = replicates.maxRounds)
export const symbolExpected = (
  door: DoorName,
  L: number,
  s = readSizing(),
  o: { base?: number; rounds?: number } = {}
) => {
  const base = o.base ?? replicates.base;
  const rounds = o.rounds ?? 1;
  const b = s.perLane[door].broad;
  const lanes = laneCells().length;
  const broad = lanes * (base + rounds) * b; // one replicate round expected (planning), two in AM1's worst case
  const q = (lanes * (base + rounds) + (refineQuotaFull + 1) * L) * schedules.broad.shortlist * perMemberMax * 0.9;
  const refine = (refineQuotaFull + 1) * L * b * s.refinePerBroadLane;
  const requested = broad + q + refine + MATCHED_EXPECTED * perMemberMax;

  return { requested, hours: (requested / s.rates[door].requestedPerSecond + s.jobOverheadSeconds) / 3600 };
};

// ----- THE symbol job -----

const sealedLanes = (f: string) => readSealed<{ lanes: LaneResult[] }>(f).lanes;

export const runSymbol = async (cut: CutoffKey, sym: Sym, resume = false) => {
  const name = `symbol ${cut} ${sym}`;
  const g = officialGuards(name);

  foldGuard(cut, name);
  if (fs.existsSync(matchedFile(cut, sym))) throw new Error(`${name}: complete (its matched references are sealed)`);

  const sizingInForce = effectiveSizingFile(); // AM1: results/plan/sizing-AM1.json once it exists

  if (!isSealed(sizingInForce)) throw new Error(`${name}: the sizing record ${rel(sizingInForce)} is not sealed`);
  assertCommitted(sizingInForce);

  const L = refineLanes();

  if (L === null) throw new Error(`${name}: the sizing rule stopped the study (no allocation fits)`);

  const spec = cutoffs[cut];
  const bound = symbolBound(L);
  const exp = symbolExpected(spec.door, L);

  return withSd3Job({
    stage: 'symbol',
    job: jobNameOf(cut, sym),
    resume,
    definition: definitionOf('symbol', {
      cutoff: cut,
      symbol: sym,
      door: spec.door,
      broadLanes: broadSpecs(cut).map((s) => s.key),
      refineLanesPerCell: L,
      schedules,
      laneCaps
    }),
    symbol: sym,
    door: spec.door,
    planned: bound,
    plannedHours: exp.hours,
    diskBytes: exp.requested * archiveBytesPerFresh,
    body: async (lab, ctx) => {
      const arm = armPolicy('D');
      const searchPart = async (part: string, kind: Kind, specs: LaneSpec[], extra: Record<string, unknown>) => {
        const file = searchFile(cut, sym, part);

        if (isSealed(file)) return sealedLanes(file);

        const t0 = Date.now();
        const fresh0 = lab.fresh;
        const hits0 = lab.hits;
        const { results, rounds, cap } = await runLanes(lab, arm, specs, kind, `search ${cut} ${sym} ${part}`);
        const record = {
          stage: 'search',
          protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
          cutoff: cut,
          symbol: sym,
          part,
          kind,
          door: spec.door,
          job: ctx.job.id,
          attestation: ctx.attestation,
          backend: ctx.backend,
          head: g.head,
          lanesCount: specs.length,
          schedule: schedules[kind],
          laneCap: laneCaps[kind],
          cap,
          ...extra,
          seeds:
            kind !== 'broad'
              ? Object.fromEntries(
                  specs.map((s) => [
                    s.key,
                    s.seeds!.map((x) => ({ label: x.label, id: cfgId(x.cfg as Cfg), focus: !!x.focus }))
                  ])
                )
              : null,
          extensionRounds: rounds,
          lanes: results,
          requested: results.reduce((a, r) => a + r.requested, 0),
          compute: computeOf(lab, fresh0, hits0, t0),
          finished: new Date().toISOString()
        };

        seal(file, record, `search ${cut} ${sym} ${part}`);
        log(
          `search ${cut} ${sym} ${part}: ${record.requested} requested (${record.compute.fresh} fresh, ${record.compute.wallSeconds} s)`
        );
        return results;
      };

      // 1. broad
      const lanes = [...(await searchPart('broad', 'broad', broadSpecs(cut), {}))];

      // 2. replicate rounds (A01's rule, ≤ 2)
      for (let k = 1; k <= replicates.maxRounds; k++) {
        const file = roundFile(cut, sym, k);
        const lastReplicate = Math.max(...lanes.map((l) => l.replicate));

        if (!fs.existsSync(file)) {
          const before = unionState(lanes.filter((l) => l.replicate < lastReplicate));
          const after = unionState(lanes);
          const t = roundTrigger(before, after, replicates.roundThreshold);

          seal(
            file,
            {
              stage: 'replicate round decision',
              protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
              cutoff: cut,
              symbol: sym,
              k,
              rule: `one more replicate of every lane cell iff the last replicate (R${lastReplicate}) raised the union hypervolume (reference (0, $${ceiling})), best robust net or best centre net of feasible rung-3 and shortlist fits by > ${replicates.roundThreshold * 100} % or gave a structure its first feasible fit; ≤ ${replicates.maxRounds} rounds`,
              lastReplicate,
              before,
              after,
              trigger: t,
              fired: t.fired,
              nextReplicate: t.fired ? lastReplicate + 1 : null,
              finished: new Date().toISOString()
            },
            `round ${cut} ${sym} ${k}`
          );
        }

        const d = readSealed<{ fired: boolean; nextReplicate: number | null }>(file);

        if (!d.fired) break;
        lanes.push(
          ...(await searchPart(
            `rx${k}`,
            'broad',
            laneCells().map((c) => broadSpec(cut, c.laneCell, d.nextReplicate!)),
            { round: k, replicate: d.nextReplicate }
          ))
        );
      }

      // 3. broad qualification
      if (!isSealed(qualificationFile(cut, sym, 'broad')))
        await qualifyPart(lab, cut, sym, 'broad', lanes, ctx, g.head);

      const broadEv = readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, 'broad')).evidence;

      // 4. refinement plan
      if (!isSealed(refinePlanFile(cut, sym))) {
        const plan = refineCells(broadEv);

        seal(
          refinePlanFile(cut, sym),
          {
            stage: 'refinement plan',
            protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
            cutoff: cut,
            symbol: sym,
            rule: 'select.ts refineCells (PROTOCOL.md §7.4): the plain cell always + ≤ 5 full cells (A01 rule, quota 5)',
            refineLanesPerCell: L,
            ...plan,
            finished: new Date().toISOString()
          },
          `refine plan ${cut} ${sym}`
        );
      }

      // 5. refinement
      const rSpecs = refineSpecs(cut, sym, L);
      const rLanes = rSpecs.length ? await searchPart('refine', 'refine', rSpecs, { refineLanesPerCell: L }) : [];

      // 6. refinement qualification (a configuration already qualified at this cutoff keeps its broad evidence)
      if (!isSealed(qualificationFile(cut, sym, 'refine')))
        await qualifyPart(lab, cut, sym, 'refine', rLanes, ctx, g.head, new Map(broadEv.map((e) => [e.id, e.label])));

      // 7. the bank
      const bankRecord = runBank(cut, sym);

      // 8. the matched references (report-only; PROTOCOL.md §10.4)
      if (!isSealed(matchedFile(cut, sym))) await runMatched(lab, cut, sym, ctx, g.head);
      return bankRecord;
    }
  });
};

export const symEvidence = (cut: CutoffKey, sym: Sym): Evidence[] => {
  const out: Evidence[] = [];
  const seen = new Set<string>();

  for (const st of ['broad', 'refine'] as const)
    for (const e of readSealed<{ evidence: Evidence[] }>(qualificationFile(cut, sym, st)).evidence)
      if (!seen.has(e.label)) {
        seen.add(e.label);
        out.push(e);
      }
  return out;
};

export const runBank = (cut: CutoffKey, sym: Sym) => {
  const file = symSelectionFile(cut, sym);

  if (fs.existsSync(file)) return readSealed<Record<string, unknown>>(file);

  const all = symEvidence(cut, sym);
  const bank = bankOf(all);
  const plain = all.filter((e) => e.plainPhenotype);
  const labels = new Set([...bank.picks.map((p) => p.label), ...bank.diagnostic.map((d) => d.label)]);
  const record = {
    stage: 'symbol bank',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbol: sym,
    rule: 'select.ts (PROTOCOL.md §10): the robust leader by the 2 % band rule (selection P10 inside the band); the bank roles; the diagnostic seed bank; confirmation never ranks',
    qualification: (['broad', 'refine'] as const).map((st) => ({
      file: rel(qualificationFile(cut, sym, st)),
      sha256: sha256File(qualificationFile(cut, sym, st))
    })),
    counts: {
      members: all.length,
      qualified: all.filter((e) => e.qualified).length,
      plainMembers: plain.length,
      plainQualified: plain.filter((e) => e.qualified).length,
      capOn: all.filter((e) => e.cap !== null).length,
      capOnQualified: all.filter((e) => e.cap !== null && e.qualified).length,
      emOn: all.filter((e) => e.emergency).length,
      emOnQualified: all.filter((e) => e.emergency && e.qualified).length,
      secondary35Qualified: all.filter((e) => e.secondary35.qualified).length
    },
    bank,
    ranking: robustOrder(all.filter((e) => e.qualified))
      .slice(0, 20)
      .map(selectionSummary),
    plainRanking: robustOrder(plain.filter((e) => e.qualified))
      .slice(0, 5)
      .map(selectionSummary),
    subjects: all.filter((e) => labels.has(e.label)).map(sealedEvidence),
    finished: new Date().toISOString()
  };

  seal(file, record, `bank ${cut} ${sym}`);
  log(`bank ${cut} ${sym}: ${bank.abstain ? 'ABSTAIN' : `${bank.picks.length} picks (leader ${bank.leader})`}`);
  return record;
};

// ----- the cutoff selection (no evaluation): committed before any later door -----

export const runSelect = (cut: CutoffKey) => {
  const file = selectionFile(cut);

  officialGuards(`select ${cut}`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const s of SYMBOLS)
    if (!isSealed(symSelectionFile(cut, s)) || !isSealed(matchedFile(cut, s)))
      throw new Error(`select ${cut}: ${s} is not complete`);

  const syms = SYMBOLS.map((s) => ({
    symbol: s,
    file: rel(symSelectionFile(cut, s)),
    sha256: sha256File(symSelectionFile(cut, s)),
    ...readSealed<{ bank: ReturnType<typeof bankOf>; counts: unknown }>(symSelectionFile(cut, s))
  }));
  const record = {
    stage: 'selection',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbols: syms.map((s) => ({ symbol: s.symbol, file: s.file, sha256: s.sha256 })),
    leaders: Object.fromEntries(syms.map((s) => [s.symbol, s.bank.leader])),
    banks: Object.fromEntries(syms.map((s) => [s.symbol, s.bank])),
    counts: Object.fromEntries(syms.map((s) => [s.symbol, s.counts])),
    abstentions: syms.filter((s) => s.bank.abstain).map((s) => s.symbol),
    finished: new Date().toISOString()
  };

  seal(file, record, `selection ${cut}`);
  log(`selection ${cut}: ${JSON.stringify(record.leaders)}`);
  return record;
};

// ----- the slice (C19 → D21, C21 → D23, C23 → D24), per symbol, after the committed cutoff selection -----

type Subject = { label: string; id: string; roles: string[]; cfg: Cfg; selectBreachShare: number };

export const subjectsOf = (cut: CutoffKey, sym: Sym): Subject[] => {
  const s = readSealed<{ bank: ReturnType<typeof bankOf>; subjects: Evidence[] }>(symSelectionFile(cut, sym));
  const byLabel = new Map(s.subjects.map((e) => [e.label, e]));
  const out = new Map<string, Subject>();
  const add = (label: string, role: string) => {
    const e = byLabel.get(label)!;
    const x = out.get(e.id);

    if (x) x.roles.push(role);
    else
      out.set(e.id, {
        label,
        id: e.id,
        roles: [role],
        cfg: canonicalCfg(e.cfg as Cfg),
        selectBreachShare: e.policyTail.select.markedDd.share
      });
  };

  for (const p of s.bank.picks) add(p.label, p.role);
  for (const d of s.bank.diagnostic) add(d.label, 'diagnostic (non-qualified)');
  return [...out.values()];
};

export const runSlice = async (cut: CutoffKey, sym: Sym, resume = false) => {
  const file = symSliceFile(cut, sym);
  const spec = cutoffs[cut];
  const name = `slice ${cut} ${sym}`;

  if (!spec.sliceDoor || !spec.slice) throw new Error(`${cut} has no slice`);

  const slice = spec.slice;
  const g = officialGuards(name);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed`);
  assertCommitted(selectionFile(cut));

  const subjects = subjectsOf(cut, sym);
  const base = {
    stage: 'slice',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    symbol: sym,
    door: spec.sliceDoor,
    slice,
    boundary: spec.end,
    selection: { file: rel(selectionFile(cut)), sha256: sha256File(selectionFile(cut)) }
  };

  if (!subjects.length) {
    const record = {
      ...base,
      head: g.head,
      requested: 0,
      rows: [],
      note: 'no subject (abstention)',
      finished: new Date().toISOString()
    };

    seal(file, record, name);
    return record;
  }

  const s = readSizing();
  const planned = subjects.length * perSubject;

  return withSd3Job({
    stage: 'slice',
    job: jobNameOf(cut, sym, 'slice'),
    resume,
    definition: definitionOf('slice', {
      cutoff: cut,
      symbol: sym,
      door: spec.sliceDoor,
      slice,
      subjects: subjects.map((x) => x.id)
    }),
    symbol: sym,
    door: spec.sliceDoor,
    planned,
    plannedHours: (planned / s.rates[spec.sliceDoor].requestedPerSecond + s.jobOverheadSeconds) / 3600,
    diskBytes: planned * archiveBytesPerFresh,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dates = ctx.door.dates.filter((d) => d > spec.end);

      if (dates[0] !== slice[0] || dates.at(-1) !== slice[1])
        throw new Error(`${cut}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${slice.join('…')}`);

      const o = { ...armOptions.D, boundaries: [spec.end] };
      const flat = { ...o, fundFrom: slice[0] };
      type It = { cfg: Cfg; options: typeof o; risk: true };
      const plans = subjects.map((x) => {
        const draws = [1, 2].flatMap((rep) => drawsOf(x.cfg, famOf('select', ['select', rep, cut], 1, fidelity.n)));
        const seen = new Set<string>();
        const unique = draws.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
        const items: It[] = unique.map((d) => ({ cfg: d.cfg as Cfg, options: o, risk: true as const }));

        return { x, unique, items };
      });
      const items = plans.flatMap((p) => p.items);

      if (items.length + 2 * plans.length > planned)
        throw new Error(`${name}: ${items.length + 2 * plans.length} requested > the bound ${planned}`);

      // the two detail runs of each subject on the raw pool Lab (their canonical detail hashes are what the CPU replay
      // must reproduce: tools/multi-security-d1-pool/sd03/replay.ts), mapped to the legacy record shape afterwards
      const rawItems = plans.flatMap((p) => [
        { pool: candidateOf(sym, p.x.cfg), options: poolOptionsOf(o), detail: true, risk: true },
        { pool: candidateOf(sym, p.x.cfg), options: poolOptionsOf(flat), detail: true, risk: true }
      ]);
      const raws = (await ctx.raw.evalMany(rawItems as never, `slice ${cut} ${sym} detail`)) as unknown as Record<
        string,
        unknown
      >[];
      const hashOf = (r: Record<string, unknown>) => {
        const x = { ...r };

        delete x.envelope;
        return canonHash(x);
      };
      const recs = await lab.evalMany<SRec>(items as never, `slice ${cut} ${sym}`);
      let at = 0;
      const rows = plans.map((p, i) => {
        const rawDetail = raws[2 * i]!;
        const rawFlat = raws[2 * i + 1]!;

        if (rawDetail.error || rawFlat.error)
          throw new Error(`${p.x.label}: ${String(rawDetail.error ?? rawFlat.error)}`);

        const detail = legacyOf(sym, rawDetail as never) as unknown as DRec;
        const centre = detail;
        const fl = legacyOf(sym, rawFlat as never) as unknown as SRec;
        const nb = p.unique.map(() => recs[at++]!);

        const period = centre.periods[0]!;
        const lots = detail.risk.rows;
        const after = (d: string) => d > spec.end;
        const nextLots = lots.filter((x) => after(x.entry));
        const carried = lots.filter((x) => !after(x.entry) && (x.exit === null || after(x.exit)));
        const sliceDds = nb.map((r) => r.periods[0]!.dd).sort((a, c) => a - c);
        const sliceNets = nb.map((r) => r.periods[0]!.after).sort((a, c) => a - c);
        const k = sliceDds.filter((d) => d > ceiling).length;
        const k35 = sliceDds.filter((d) => d > secondaryCeiling).length;

        return {
          label: p.x.label,
          id: p.x.id,
          symbol: sym,
          roles: p.x.roles,
          cell: p.x.cfg.cell,
          cap: p.x.cfg.sd3.cap,
          emergency: p.x.cfg.sd3.em,
          boundary: spec.end,
          boundaryEquity: period.equity,
          sliceNet: period.after,
          sliceDd: period.dd,
          wholeNet: centre.net,
          wholeDd: centre.dd,
          wholeEnvelope: checkEnvelope((centre as SRec & { envelope?: unknown }).envelope, `${p.x.label} centre`),
          years: centre.years,
          lotsCount: centre.lots,
          detailHash: hashOf(rawDetail),
          interest: centre.interest,
          costs: centre.costs,
          closes: [] as { date: string; equity: number }[],
          lots: lots.map((x) => ({
            book: x.book,
            entry: x.entry,
            exit: x.exit,
            net: x.net,
            mae: x.mae,
            maeAt: x.maeAt,
            reason: x.reason,
            days: x.days
          })),
          openAtBoundary: carried.map((x) => ({
            entry: x.entry,
            exit: x.exit,
            reason: x.reason,
            net: x.net,
            mae: x.mae
          })),
          nextSlice: {
            lots: nextLots.length,
            losing: nextLots.filter((x) => x.exit !== null && x.net < 0).length,
            exitReasons: nextLots.reduce<Record<string, number>>(
              (a, x) => ((a[x.reason] = (a[x.reason] ?? 0) + 1), a),
              {}
            )
          },
          flatStart: {
            fundFrom: slice[0],
            sliceNet: fl.periods[0]!.after,
            sliceDd: fl.periods[0]!.dd,
            wholeNet: fl.net,
            envelope: checkEnvelope((fl as SRec & { envelope?: unknown }).envelope, `${p.x.label} flat`),
            lots: fl.lots,
            detailHash: hashOf(rawFlat)
          },
          neighbourhood: {
            draws: p.unique.length,
            medianSliceDd: r2(quantile(sliceDds, 0.5)),
            p90SliceDd: r2(quantile(sliceDds, 0.9)),
            medianSliceNet: r2(quantile(sliceNets, 0.5)),
            p10SliceNet: r2(quantile(sliceNets, 0.1)),
            breaches: k,
            breachShare: k / Math.max(1, sliceDds.length),
            wilson95: wilson(k, sliceDds.length),
            breaches35: k35,
            trainingBreachShare: p.x.selectBreachShare
          }
        };
      });
      const record = {
        ...base,
        basis:
          'one continuous run from 2016-01-04 on the next door (state, open lots and marks preserved; the legacy chain row): slice P&L = the change of the marked net from the boundary close; slice DD = the strict tracker restarted at the boundary; the flat start = the same run funded only from the slice’s first session (fundFrom)',
        label:
          'a chronological fold slice INSIDE the development window (2020–2024): conditional, discovery-informed — never a holdout',
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        head: g.head,
        requested: items.length + rawItems.length,
        rows,
        compute: computeOf(lab, fresh0, hits0, t0),
        finished: new Date().toISOString()
      };

      seal(file, record, name);
      log(`${name}: ${rows.length} rows sealed (${items.length} requested)`);
      return record;
    }
  });
};

export const runSlices = (cut: CutoffKey) => {
  const file = sliceFile(cut);

  officialGuards(`slices ${cut}`);
  if (!foldKeys.includes(cut)) throw new Error(`${cut} has no slices`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const s of SYMBOLS) {
    if (!isSealed(symSliceFile(cut, s))) throw new Error(`slices ${cut}: ${s} has no slice record`);
    if (!isSealed(replayFile(cut, s))) throw new Error(`slices ${cut}: ${s} has no CPU replay record`);
  }

  const record = {
    stage: 'slices',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    cutoff: cut,
    slice: cutoffs[cut].slice,
    symbols: SYMBOLS.map((s) => ({
      symbol: s,
      file: rel(symSliceFile(cut, s)),
      sha256: sha256File(symSliceFile(cut, s)),
      replay: { file: rel(replayFile(cut, s)), sha256: sha256File(replayFile(cut, s)) },
      rows: readSealed<{ rows: unknown[] }>(symSliceFile(cut, s)).rows.length
    })),
    finished: new Date().toISOString()
  };

  seal(file, record, `slices ${cut}`);
  return record;
};

// ----- the pilot (PROTOCOL.md §8.2): timing only; never a study lane, seed, selection or ranking input -----

export const runPilot = async (sym: Sym, door: DoorName, resume = false) => {
  const name = `pilot ${sym} ${door}`;
  const g = officialGuards(name);
  const file = pilotFile(sym, door);

  if (!PILOT.some((p) => p.symbol === sym && p.door === door)) throw new Error(`${name}: not a frozen pilot cell`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists`);
  for (const c of cutoffKeys)
    if (fs.existsSync(path.join(resultsDir, 'search', c))) throw new Error(`${name}: the campaign has started`);

  const specs = laneCells().map((c) => broadSpec(`PILOT-${door}`, c.laneCell, PILOT_REPLICATE));
  const planned = specs.length * laneCaps.broad + specs.length * schedules.broad.shortlist * perMemberMax;

  return withSd3Job({
    stage: 'pilot',
    job: jobNameOf('pilot', sym, door),
    resume,
    definition: definitionOf('pilot', { symbol: sym, door, lanes: specs.map((s) => s.key) }),
    symbol: sym,
    door,
    planned,
    plannedHours: 1,
    diskBytes: planned * archiveBytesPerFresh,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const tSession = ctx.job ? t0 : t0;
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const { results } = await runLanes(lab, armPolicy('D'), specs, 'broad', name);
      const tSearch = Date.now();
      const searchRequested = results.reduce((a, r) => a + r.requested, 0);
      const duplicates: { label: string; sameAs: string }[] = [];
      const members = dedupe(membersOfLanes(results, sym), duplicates);
      const q = members.length ? await qualifyMembers(lab, members, `PILOT-${door}`) : { evidence: [], requested: 0 };
      const tEnd = Date.now();
      const record = {
        stage: 'pilot',
        protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
        symbol: sym,
        door,
        purpose:
          'timing, overhead and storage only (PROTOCOL.md §8.2): never a study lane, seed, selection, ranking or tuning input',
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        head: g.head,
        lanes: results.map((r) => ({ key: r.key, requested: r.requested, islands: r.islands.length })),
        search: { requested: searchRequested, seconds: (tSearch - t0) / 1000 },
        qualification: {
          members: members.length,
          duplicates: duplicates.length,
          requested: q.requested,
          seconds: (tEnd - tSearch) / 1000
        },
        requested: searchRequested + q.requested,
        compute: computeOf(lab, fresh0, hits0, tSession),
        finished: new Date().toISOString()
      };

      seal(file, record, name);
      log(`${name}: ${record.requested} requested in ${((tEnd - t0) / 1000).toFixed(0)} s`);
      return record;
    }
  });
};

// ----- the sizing decision (PROTOCOL.md §8.3; no evaluation) -----

export const PLANNING = { evaluations: 165_000_000, gpuJobHours: 30 };
export const A01_REFINE_PER_BROAD_LANE = 3.05; // A01's sealed search records: mean requested per refinement lane (43,318; 1,792 lanes) ÷ per broad lane (14,214; 1,848 lanes) = 3.048 (PROTOCOL.md §8.3)
const SESSIONS: Record<DoorName, number> = { D19: 1006, D21: 1511, D23: 2012, D24: 2264 };

// the pilot measurements (PROTOCOL.md §8.3): requested/s per door (seconds per evaluation interpolated linearly in sessions
// between D19 and D24), mean broad requested per lane, job overhead (ledger wall − work) — shared by the frozen sizing and
// AM1's sizing (identical inputs: the four sealed pilot records and the ledger's complete pilot jobs)
const measurePilot = () => {
  for (const p of PILOT)
    if (!isSealed(pilotFile(p.symbol, p.door))) throw new Error(`size: pilot ${p.symbol} ${p.door} missing`);

  const pilots = PILOT.map((p) => ({
    ...p,
    r: readSealed<{
      requested: number;
      lanes: { requested: number }[];
      search: { requested: number; seconds: number };
      qualification: { requested: number; seconds: number };
    }>(pilotFile(p.symbol, p.door))
  }));
  const ledgerJobs = (() => {
    const L = fs
      .readFileSync(path.join(resultsDir, 'ledger.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .map(
        (l) =>
          JSON.parse(l) as { kind: string; job: string; wallSeconds?: number; requested?: number; outcome?: string }
      );

    return L.filter((x) => x.kind === 'end' && x.job.startsWith('sd03-pilot-') && x.outcome === 'complete');
  })();
  const byDoor = (door: 'D19' | 'D24') => {
    const xs = pilots.filter((p) => p.door === door);
    const req = xs.reduce((a, p) => a + p.r.requested, 0);
    const sec = xs.reduce((a, p) => a + p.r.search.seconds + p.r.qualification.seconds, 0);
    const lanes = xs.flatMap((p) => p.r.lanes.map((l) => l.requested));

    return { requestedPerSecond: req / sec, broadPerLane: lanes.reduce((a, b) => a + b, 0) / lanes.length };
  };
  const d19 = byDoor('D19');
  const d24 = byDoor('D24');
  const interp = (door: DoorName, f: (x: typeof d19) => number) => {
    const w = (SESSIONS[door] - SESSIONS.D19) / (SESSIONS.D24 - SESSIONS.D19);

    return f(d19) + w * (f(d24) - f(d19));
  };
  // throughput scales ~1/sessions: interpolate seconds per evaluation linearly in sessions
  const spe = (door: DoorName) => interp(door, (x) => 1 / x.requestedPerSecond);
  const rates = Object.fromEntries(
    (Object.keys(SESSIONS) as DoorName[]).map((d) => [d, { requestedPerSecond: 1 / spe(d) }])
  ) as Sizing['rates'];
  const perLane = Object.fromEntries(
    (Object.keys(SESSIONS) as DoorName[]).map((d) => [d, { broad: interp(d, (x) => x.broadPerLane) }])
  ) as Sizing['perLane'];
  const wallTotal = ledgerJobs.reduce((a, x) => a + (x.wallSeconds ?? 0), 0);
  const workTotal = pilots.reduce((a, p) => a + p.r.search.seconds + p.r.qualification.seconds, 0);
  const jobOverheadSeconds = Math.max(0, (wallTotal - workTotal) / Math.max(1, ledgerJobs.length));
  const sizing: Sizing = {
    decision: { refineLanes: null },
    rates,
    jobOverheadSeconds,
    perLane,
    refinePerBroadLane: A01_REFINE_PER_BROAD_LANE
  };

  return { pilots, ledgerJobs, d19, d24, wallTotal, workTotal, sizing };
};

// the projected campaign (pilot and every ledger row included): 44 symbol jobs + 33 slice jobs (≈ 6 subjects × 259)
export const projectCampaign = (
  sizing: Sizing,
  used: { requested: number; gpuJobHours: number },
  L: number,
  o: { base?: number; rounds?: number } = {}
) => {
  let requested = used.requested;
  let hours = used.gpuJobHours;

  for (const c of cutoffKeys)
    for (const _s of SYMBOLS) {
      const e = symbolExpected(cutoffs[c].door, L, sizing, o);

      requested += e.requested;
      hours += e.hours;
    }
  for (const c of foldKeys) {
    const n = SYMBOLS.length * 6 * perSubject; // ≤ 5 bank members + diagnostics ≈ 6 subjects
    const d = cutoffs[c].sliceDoor!;

    requested += n;
    hours += (n / sizing.rates[d].requestedPerSecond + SYMBOLS.length * sizing.jobOverheadSeconds) / 3600;
  }
  return { requested, hours };
};

export const FROZEN_BASE_REPLICATES = 8; // PROTOCOL.md 1.0.0 §7.1 (the frozen sizing's projection; AM1 changed it to 6)

export const runSize = () => {
  officialGuards('size');
  if (fs.existsSync(sizingFile)) throw new Error(`${rel(sizingFile)} exists`);

  const { pilots, ledgerJobs, d19, d24, wallTotal, workTotal, sizing } = measurePilot();
  const used = usage();
  const projections = REFINE_LANE_OPTIONS.map((L) => {
    const { requested, hours } = projectCampaign(sizing, used, L, { base: FROZEN_BASE_REPLICATES, rounds: 1 });

    return {
      L,
      requested: Math.round(requested),
      gpuJobHours: Math.round(hours * 100) / 100,
      fits: requested <= PLANNING.evaluations && hours <= PLANNING.gpuJobHours
    };
  });
  const pick = projections.find((p) => p.fits) ?? null;

  sizing.decision.refineLanes = pick?.L ?? null;

  const record = {
    stage: 'sizing',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    rule: `the largest refinement lane count L in {${REFINE_LANE_OPTIONS.join(', ')}} whose projected campaign (pilot included; one replicate round expected; qualification at 90 % of the shortlist bound; slices) stays within ${PLANNING.evaluations.toLocaleString('en-US')} requested evaluations and ${PLANNING.gpuJobHours} GPU-job hours (75 % of the hard ceilings ${CEILING_EVALUATIONS.toLocaleString('en-US')} / ${CEILING_GPU_JOB_HOURS} h); none fits → STOP with a proposal`,
    pilots: pilots.map((p) => ({
      symbol: p.symbol,
      door: p.door,
      file: rel(pilotFile(p.symbol, p.door)),
      sha256: sha256File(pilotFile(p.symbol, p.door))
    })),
    measured: { D19: d19, D24: d24, pilotJobs: ledgerJobs.length, wallTotal, workTotal },
    ...sizing,
    used,
    projections,
    decision: {
      refineLanes: pick?.L ?? null,
      stop: pick ? null : 'no allocation fits the planning bounds: the study stops with a proposal (brief §4)'
    },
    finished: new Date().toISOString()
  };

  seal(sizingFile, record, 'sizing');
  log(`sizing: ${JSON.stringify(projections)} → L = ${pick?.L ?? 'STOP'}`);
  return record;
};

// ----- AM1: the sizing under the owner's P1 decision (AMENDMENTS.md AM1; no evaluation; a NEW sealed record) -----
// P1: 6 broad replicates per cell (54 base lanes; ≤ 2 rounds → ≤ 18 more), L = 3. The planning bound: ≤ 165,000,000
// requested AND the GPU-job hours, at the reported one-decimal precision, ≤ 32.1 h — the documented P1 worst case (both
// rounds firing for every symbol and cutoff) — replacing the frozen 30 h planning bound for this approved allocation only.
// The hard ceilings (40 h, 220 M, pilot included) and the per-job launch guards are unchanged. Both the one-round planning
// case and the two-round worst case must fit, and neither may exceed the owner-approved projection (NEXT.md §2:
// 90.6 M / 97.7 M requested, 29.8 / 32.1 h); otherwise the decision is STOP (refineLanes null) with the discrepancy.
export const ORIGINAL_SIZING_SHA256 = 'e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204';
export const AM1 = {
  baseReplicates: 6,
  maxRounds: 2,
  refineLanes: 3,
  planning: { evaluations: 165_000_000, gpuJobHours: 32.1 },
  approved: { oneRound: { requestedM: 90.6, gpuJobHours: 29.8 }, twoRounds: { requestedM: 97.7, gpuJobHours: 32.1 } }
} as const;
export const oneDecimal = (x: number) => Math.round(x * 10) / 10;
export const am1Check = (
  p: { requested: number; hours: number },
  approved: { requestedM: number; gpuJobHours: number }
) => ({
  requested: Math.round(p.requested),
  gpuJobHours: Math.round(p.hours * 100) / 100,
  gpuJobHoursOneDecimal: oneDecimal(p.hours),
  requestedMOneDecimal: oneDecimal(p.requested / 1e6),
  fitsPlanning: p.requested <= AM1.planning.evaluations && oneDecimal(p.hours) <= AM1.planning.gpuJobHours,
  withinApproved: oneDecimal(p.requested / 1e6) <= approved.requestedM && oneDecimal(p.hours) <= approved.gpuJobHours,
  withinCeilings: p.requested <= CEILING_EVALUATIONS && p.hours <= CEILING_GPU_JOB_HOURS
});
export const am1Decision = (checks: ReturnType<typeof am1Check>[]) => {
  const bad = checks.filter((c) => !(c.fitsPlanning && c.withinApproved && c.withinCeilings));

  return bad.length
    ? {
        refineLanes: null,
        stop: `AM1 sizing does not fit: ${JSON.stringify(bad)} — the study stops with the exact discrepancy and a proposal`
      }
    : { refineLanes: AM1.refineLanes as number, stop: null };
};

const sameNumbers = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export const runSizeAm1 = () => {
  officialGuards('size AM1');
  if (fs.existsSync(sizingAm1File)) throw new Error(`${rel(sizingAm1File)} exists`);
  if (replicates.base !== AM1.baseReplicates || replicates.maxRounds !== AM1.maxRounds)
    throw new Error(
      `size AM1: the code's allocation (${replicates.base} replicates, ${replicates.maxRounds} rounds) ≠ AM1`
    );
  if (!isSealed(sizingFile)) throw new Error('size AM1: the original sizing record is not sealed');
  assertCommitted(sizingFile);
  if (sha256File(sizingFile) !== ORIGINAL_SIZING_SHA256)
    throw new Error(
      `size AM1: ${rel(sizingFile)} is not the original STOP record ${ORIGINAL_SIZING_SHA256.slice(0, 12)}`
    );

  const original = readJson<Sizing & { decision: { refineLanes: number | null }; measured: unknown }>(sizingFile);

  if (original.decision.refineLanes !== null) throw new Error('size AM1: the original sizing record is not a STOP');

  const a1 = path.join(amendmentsDir, 'A1.json');

  if (!isSealed(a1)) throw new Error('size AM1: the sealed code amendment A1 (results/amendments/A1.json) is missing');
  assertCommitted(a1);
  if (!fs.readFileSync(path.join(sd03Dir, 'AMENDMENTS.md'), 'utf8').includes('## AM1'))
    throw new Error('size AM1: AMENDMENTS.md has no AM1 entry');

  const { pilots, ledgerJobs, d19, d24, wallTotal, workTotal, sizing } = measurePilot();
  const measured = { D19: d19, D24: d24, pilotJobs: ledgerJobs.length, wallTotal, workTotal };

  // the same pilot inputs must give the same measurements as the sealed original (nothing re-measured or tuned)
  if (
    !sameNumbers(measured, original.measured) ||
    !sameNumbers(sizing.rates, original.rates) ||
    !sameNumbers(sizing.perLane, original.perLane) ||
    sizing.jobOverheadSeconds !== original.jobOverheadSeconds ||
    sizing.refinePerBroadLane !== original.refinePerBroadLane
  )
    throw new Error('size AM1: the pilot measurements differ from the sealed original sizing record');

  const used = usage();
  const L = AM1.refineLanes;
  const one = projectCampaign(sizing, used, L, { base: AM1.baseReplicates, rounds: 1 });
  const two = projectCampaign(sizing, used, L, { base: AM1.baseReplicates, rounds: AM1.maxRounds });
  const projections = {
    oneRound: am1Check(one, AM1.approved.oneRound),
    twoRounds: am1Check(two, AM1.approved.twoRounds)
  };
  const decision = am1Decision([projections.oneRound, projections.twoRounds]);

  sizing.decision.refineLanes = decision.refineLanes;

  const reserveHours = CEILING_GPU_JOB_HOURS - two.hours;
  const record = {
    stage: 'sizing (AM1)',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION} + AM1`,
    amendment: 'AM1',
    rule: `AM1 (the owner's P1 decision): ${AM1.baseReplicates} broad replicates per lane cell (${laneCells().length * AM1.baseReplicates} base lanes; ≤ ${AM1.maxRounds} rounds, ≤ ${laneCells().length * AM1.maxRounds} more), L = ${L}; the projected campaign (pilot included; qualification at 90 % of the shortlist bound; slices) must stay within ${AM1.planning.evaluations.toLocaleString('en-US')} requested evaluations and, at one-decimal precision, ${AM1.planning.gpuJobHours} GPU-job hours (the documented P1 worst case; replaces the frozen 30 h planning bound for this allocation only) in both the one-round and the two-round (worst) case, and must not exceed the approved P1 projection (90.6 M / 97.7 M; 29.8 / 32.1 h); hard ceilings ${CEILING_EVALUATIONS.toLocaleString('en-US')} / ${CEILING_GPU_JOB_HOURS} h unchanged; otherwise STOP with the discrepancy`,
    original: { file: rel(sizingFile), sha256: ORIGINAL_SIZING_SHA256, decision: original.decision },
    codeAmendment: { file: rel(a1), sha256: sha256File(a1) },
    pilots: pilots.map((p) => ({
      symbol: p.symbol,
      door: p.door,
      file: rel(pilotFile(p.symbol, p.door)),
      sha256: sha256File(pilotFile(p.symbol, p.door))
    })),
    measured,
    measurementsEqualOriginal: true,
    ...sizing,
    used,
    allocation: {
      baseReplicates: AM1.baseReplicates,
      baseLanesPerSymbolCutoff: laneCells().length * AM1.baseReplicates,
      maxRounds: AM1.maxRounds,
      maxRoundLanesPerSymbolCutoff: laneCells().length * AM1.maxRounds,
      refineLanesPerCell: L,
      refinedCellsMax: refineQuotaFull + 1,
      symbolJobBound: symbolBound(L)
    },
    planning: AM1.planning,
    approved: AM1.approved,
    projections,
    reserve: {
      worstCaseHoursToCeiling: Math.round(reserveHours * 100) / 100,
      shareOfCeiling: Math.round((reserveHours / CEILING_GPU_JOB_HOURS) * 10000) / 10000,
      note: 'the worst-case margin to the 40 h ceiling (≈ 19.7 %), not a 25 % reserve (AM1 correction of NEXT.md §2)'
    },
    decision,
    finished: new Date().toISOString()
  };

  seal(sizingAm1File, record, 'sizing AM1');
  log(`sizing AM1: ${JSON.stringify(projections)} → L = ${decision.refineLanes ?? 'STOP'}`);
  return record;
};

export { selectionSummary };
