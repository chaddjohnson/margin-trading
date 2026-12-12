// MSD1-SD04 AM3 (PROTOCOL-1.1.0.md; the owner-authorized O1 continuation; code amendment A2). Four parts, no new science:
//
//   freeze-am3        the AM3 link of the amendment chain: results/protocol-freeze-AM3.json, sealed beside (never
//                     replacing) the original 1.0.0 freeze; it pins the original freeze's sha256, PROTOCOL.md 1.0.0
//                     (unchanged), PROTOCOL-1.1.0.md, the continuation brief, the code digest and the code amendments.
//   pilot-am3 timing --door D   the SUPPLEMENTAL TIMING CONFIRMATION (PROTOCOL-1.1.0.md §3; timing only, namespace
//                     results/pilot-am3/): in ONE process per door (the campaign's one-process-per-round pattern) four
//                     sequential official jobs on predeclared superset doors — J1 cold (first in the process: parses its
//                     five symbols), J2 cold (five more symbols, XBI's door first), J3 cold with every symbol memoized, J4
//                     the J1 door again on its cached dataset — with the campaign's call shapes: the door's real census
//                     (its assigned subsets at the door's cutoff), a round-A P1 call (12 five-book centres × 256), a P2
//                     call (3 centres × 394), the slice-detail call of the door's assigned subsets (legacy + flat, detail,
//                     the previous cutoff's configurations; D21/D23/D24) and one 256-draw slice-diagnostic call; J4 a
//                     round-B P1 call (36 centres × 257) and P2 calls of 3 + 1 centres. Records hold counts, timings and
//                     storage bytes ONLY (no net, risk or rank is stored); no stage ever reads them except `size-am3`.
//   size-am3          the AMENDED SIZING RULE (PROTOCOL-1.1.0.md §4): shape-specific seconds per evaluation (nominal, P1,
//                     P2) and per-call seconds (slice detail, slice diagnostics) per door, the per-job overhead measured
//                     in-process, the 11-symbol parse and the first-job surplus per round process, the exact worst-case
//                     counts; three scenarios (expected; evaluation elapsed × 1.25; evaluation AND overhead elapsed ×
//                     1.25 = BINDING), + 1 % interrupted-work allowance on the forecast, + the actual spend. GO only if the
//                     binding total ≤ 49.5 GPU-job hours AND ≤ 36,000,000 requested. Sealed results/plan/sizing-AM3.json.
//   (A3 / AM4: the AM3 commands above keep their AM3 identity and 49.5 h bound — their records are sealed history; the
//   decision in force is am4.ts size-am4 against 53.0 h; reproject below checks the AM4 freeze and GO record.)
//   reproject         actual use (ledger) + the conservative remaining forecast (exact remaining counts where plans are
//                     sealed, worst case otherwise) at max(1.25, the observed drift) on evaluation and overhead, + 1 %;
//                     appended to results/plan/reprojections.jsonl; `fits` false (exit 3) stops the chain at a safe point.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  type CutoffKey,
  type DoorName,
  AM3_PLAN_GPU_JOB_HOURS,
  AMENDMENT_AM3,
  AMENDMENT_ID,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_AM3_VERSION,
  PROTOCOL_BASE_VERSION,
  PROTOCOL_ID,
  SLICE_DIAGNOSTICS_PER_FOLD,
  TIMING_PILOT_LIMITS,
  amendedProtocolFile,
  cacheDir,
  cutoffKeys,
  cutoffs,
  datasetCacheOf,
  freezeAm3File,
  freezeFile,
  log,
  repoRoot,
  reprojectionsFile,
  resultsDir,
  sd04Dir,
  sizingAm3File
} from './context.ts';
import { banksOf } from './banks.ts';
import { configAt, configCount, configKey, subsetByName, subsetsOfDoor } from './enumerate.ts';
import { confirmFamilies, poolCandidate, selectFamilies } from './candidate.ts';
import {
  BASE,
  P2_PER_CENTRE,
  type PRec,
  censusRow,
  p1Items,
  p2EvidenceOf,
  p2Items,
  selectStatsOf
} from './evidence.ts';
import { controlSample, roundAStrata } from './strata.ts';
import { DRAWS_PER_P1_CENTRE, RUNNER_UPS, cutoffCounts, doorAssignment } from './plan.ts';
import {
  ARCHIVE_BYTES_PER_EVAL,
  GATE_CHARGE,
  type LedgerRow,
  datasetBytesOf,
  dropDatasetOf,
  readLedger,
  sha256OfFile,
  usage,
  withSd4Job
} from './jobs.ts';
import { doorNameOf, doorPinsSha } from './doors.ts';
import {
  type Sizing,
  allowedCodeDigests,
  campaignGuards,
  codeAmendments,
  configOf,
  continuationBriefFile,
  detailHashOf,
  jobTimingFile,
  officialGuards,
  pendingDoors,
  planFile,
  sliceOptions,
  recordFile,
  selectionFile,
  studyDocs
} from './stages.ts';
import {
  assertCommitted,
  branchName,
  codeDigest,
  dirtyCode,
  headCommit,
  isSealed,
  readJson,
  readSealed,
  rel,
  seal,
  sha256File
} from './records.ts';

export const pilotAm3Dir = path.join(resultsDir, 'pilot-am3');
export const timingFile = (d: DoorName) => path.join(pilotAm3Dir, `timing-${d}.json`);
export const TIMING_DOORS: readonly DoorName[] = ['D19', 'D21', 'D23', 'D24'];
export const TIMING = { p1Cold: 12, p1Cached: 36, p2: 3, p2RunnerUp: 1, diagnosticDraws: 256 } as const;
export const MULTIPLIER = 1.25; // the binding stress: 25 % LONGER elapsed time (= throughput × 0.8, a 20 % decrease)
export const ALLOWANCE = 0.01; // the original +1 % interrupted-work allowance (on the forecast only)
const cutoffOfDoor = (d: DoorName): CutoffKey => cutoffKeys.find((c) => cutoffs[c].door === d)!;

// ----- freeze-am3 -----

export const freezeAm3 = () => {
  if (isSealed(freezeAm3File)) throw new Error('the AM3 freeze is sealed already');
  if (!isSealed(freezeFile)) throw new Error('the original 1.0.0 freeze is missing');
  assertCommitted(freezeFile);

  const dirty = dirtyCode([...studyDocs, rel(continuationBriefFile)]);

  if (dirty.length)
    throw new Error(`commit the AM3 code and documents before freeze-am3: ${dirty.slice(0, 5).join('; ')}`);

  const fz = readJson<{
    protocol: { sha256: string };
    codeDigest: string;
    acceptanceSha256: string;
    doorPinsSha256: string;
  }>(freezeFile);
  const protocolSha = sha256File(path.join(sd04Dir, 'PROTOCOL.md'));

  if (protocolSha !== fz.protocol.sha256) throw new Error('PROTOCOL.md 1.0.0 differs from its freeze');

  const chain = allowedCodeDigests(fz.codeDigest);
  const now = codeDigest();

  if (chain.at(-1) !== now) throw new Error(`seal the code amendment first (code ${now.slice(0, 12)} ≠ chain head)`);
  if (fz.acceptanceSha256 !== sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')))
    throw new Error('the acceptance record differs from the frozen one');
  if (fz.doorPinsSha256 !== doorPinsSha()) throw new Error('the door pins differ from the frozen ones');

  const record = {
    kind: 'MSD1-SD04 protocol amendment freeze (amendment chain link)',
    amendment: AMENDMENT_AM3,
    base: {
      freeze: rel(freezeFile),
      freezeSha256: sha256File(freezeFile),
      protocol: rel(path.join(sd04Dir, 'PROTOCOL.md')),
      protocolSha256: protocolSha,
      version: PROTOCOL_BASE_VERSION
    },
    amended: {
      protocol: rel(amendedProtocolFile),
      protocolSha256: sha256File(amendedProtocolFile),
      version: PROTOCOL_AM3_VERSION
    },
    brief: { file: rel(continuationBriefFile), sha256: sha256File(continuationBriefFile) },
    amendmentsLog: {
      file: rel(path.join(sd04Dir, 'AMENDMENTS.md')),
      sha256AtFreeze: sha256File(path.join(sd04Dir, 'AMENDMENTS.md'))
    },
    codeDigest: now,
    codeAmendments: codeAmendments().map((f) => ({ file: rel(f), sha256: sha256File(f) })),
    acceptanceSha256: fz.acceptanceSha256,
    doorPinsSha256: fz.doorPinsSha256,
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    planBounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: AM3_PLAN_GPU_JOB_HOURS },
    timingPilotLimits: TIMING_PILOT_LIMITS,
    head: headCommit(),
    branch: branchName(),
    frozenAt: new Date().toISOString()
  };

  seal(freezeAm3File, record, 'protocol freeze AM3');
  log(`AM3 frozen: amended protocol ${record.amended.protocolSha256.slice(0, 16)}, code ${now.slice(0, 16)}`);
  return record;
};

// ----- the supplemental timing confirmation (PROTOCOL-1.1.0.md §3) -----

// the predeclared jobs of a door group (deterministic; from the frozen door assignment only)
export const timingJobs = () => {
  const a = doorAssignment();
  const per = a.supersets.map((d) => ({ d, n: subsetsOfDoor(a, d.name).length }));
  const max = Math.max(...per.map((p) => p.n));
  const j1 = per.find((p) => p.n === max)!.d; // the first door with the most assigned subsets (the largest slice call)
  const rest = (s: typeof j1) => s.symbols.filter((x) => !j1.symbols.includes(x)).length;
  const j2 = [...a.supersets].sort((x, y) => rest(y) - rest(x) || x.index - y.index)[0]!; // most symbols not in J1
  const union = new Set([...j1.symbols, ...j2.symbols]);
  const j3 = a.supersets.find((s) => s !== j1 && s !== j2 && s.symbols.every((x) => union.has(x)))!; // fully memoized

  return [
    { id: 'J1', kind: 'cold-first', superset: j1.name },
    { id: 'J2', kind: 'cold-parse', superset: j2.name },
    { id: 'J3', kind: 'cold-memoized', superset: j3.name },
    { id: 'J4', kind: 'cached', superset: j1.name }
  ] as const;
};

const timingBudgetRefusal = (planned: number, plannedHours: number) => {
  const rows = readLedger();
  let requested = 0;
  let seconds = 0;

  for (const r of rows)
    if (r.stage === 'pilot-am3') {
      if (r.kind === 'end') {
        requested += (r.requested ?? 0) + (r.gateCharge ?? GATE_CHARGE);
        seconds += r.wallSeconds ?? 0;
      }
    }
  if (requested + planned + GATE_CHARGE > TIMING_PILOT_LIMITS.evaluations)
    return `timing pilot sublimit: ${requested} + ${planned + GATE_CHARGE} > ${TIMING_PILOT_LIMITS.evaluations} requested`;
  if (seconds / 3600 + plannedHours > TIMING_PILOT_LIMITS.gpuJobHours)
    return `timing pilot sublimit: ${(seconds / 3600).toFixed(3)} + ${plannedHours.toFixed(3)} > ${TIMING_PILOT_LIMITS.gpuJobHours} GPU-job h`;
  return null;
};

const archiveBytesOf = (job: string) => {
  let b = 0;

  for (const ext of ['archive.sqlite', 'archive.sqlite-wal', 'archive.sqlite.zst']) {
    const f = path.join(cacheDir, 'jobs', job, ext);

    if (fs.existsSync(f)) b += fs.statSync(f).size;
  }
  return b;
};

// the predeclared work of one door group's four jobs (pure: from the frozen door assignment and SD03's sealed banks only;
// tested for the 250,000-requested sublimit before any GPU run)
export const timingPlanOf = (d: DoorName) => {
  const c = cutoffOfDoor(d);
  const prev = cutoffs[c].previous ?? null;
  const banks = banksOf(c);
  const prevBanks = prev ? banksOf(prev) : null;
  const a = doorAssignment();

  return timingJobs().map((J) => {
    const sup = subsetByName(J.superset);
    const five = Array.from({ length: configCount(sup, banks) }, (_v, i) => configKey(sup, configAt(sup, banks, i)));
    const cold = J.kind !== 'cached';
    const assigned = subsetsOfDoor(a, J.superset);
    // the campaign's call shapes (built OUTSIDE the job, as the runner builds a round's items before each job)
    const census = cold
      ? assigned.flatMap((s) =>
          Array.from({ length: configCount(s, banks) }, (_v, i) => {
            const x = configOf(c, configKey(s, configAt(s, banks, i)));

            return { key: x.key, item: { pool: poolCandidate(x.members), options: BASE, risk: true as const } };
          })
        )
      : [];
    const p1Keys = five.slice(0, cold ? TIMING.p1Cold : TIMING.p1Cached);
    const p1Fams = p1Keys.map((k) => selectFamilies(configOf(c, k).members, c));
    const p2Keys = five.slice(0, TIMING.p2);
    const ruKeys = cold ? [] : five.slice(TIMING.p2, TIMING.p2 + TIMING.p2RunnerUp);
    const so = prev ? sliceOptions(prev) : null;
    const sliceItems =
      cold && prev && prevBanks && so
        ? assigned.flatMap((s) => {
            const pool = poolCandidate(configOf(prev, configKey(s, configAt(s, prevBanks, 0))).members);

            return [
              { pool, options: so.legacy, detail: true as const, risk: true as const },
              { pool, options: so.flat, detail: true as const, risk: true as const }
            ];
          })
        : [];
    const diagItems =
      cold && prev && prevBanks && so
        ? selectFamilies(configOf(prev, configKey(sup, configAt(sup, prevBanks, 0))).members, prev)
            .slice(0, TIMING.diagnosticDraws / 128)
            .flatMap((f) => f.draws.map((x) => ({ pool: x.candidate, options: so.legacy, risk: true as const })))
        : [];
    const p1Count = p1Fams.reduce((s, f) => s + (cold ? 0 : 1) + f.reduce((x, y) => x + y.draws.length, 0), 0);
    const planned =
      census.length + p1Count + (p2Keys.length + ruKeys.length) * P2_PER_CENTRE + sliceItems.length + diagItems.length;

    return {
      J,
      c,
      prev,
      sup,
      cold,
      assigned: assigned.length,
      census,
      p1Keys,
      p1Fams,
      p2Keys,
      ruKeys,
      sliceItems,
      diagItems,
      planned
    };
  });
};
export const TIMING_JOB_PLANNED_HOURS = 0.06; // the per-job launch bound of the timing pilot (216 s; measured ≤ 60 s expected)

export const runTimingPilot = async (d: DoorName) => {
  const out = timingFile(d);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: sealed`);

  const g = officialGuards(`pilot-am3 timing ${d}`);
  const plans = timingPlanOf(d);
  const ds = datasetCacheOf(d);
  const jobs: unknown[] = [];
  // the cold jobs must build their superset datasets: a dataset left by an earlier stage is removed first (the AM3 storage
  // rule; logged with its sha256) and its rebuilt bytes are compared with it (a byte-identity check of the rebuild)
  const preexisting: Record<string, { sha256: string; bytes: number } | null> = {};

  for (const P of plans.filter((x) => x.cold)) {
    const name = doorNameOf(d, P.sup.symbols);
    const f = path.join(ds, `${name}.gb3ds`);

    preexisting[name] = fs.existsSync(f) ? { sha256: sha256OfFile(f), bytes: fs.statSync(f).size } : null;
    if (preexisting[name]) dropDatasetOf(d, name, `sd04-am3t-${d}`, 'remove-before-timing-pilot');
  }

  for (const P of plans) {
    const { J, c, sup, cold, census, p1Keys, p1Fams, p2Keys, ruKeys, sliceItems, diagItems, planned } = P;
    const t0 = Date.now();
    const plannedHours = TIMING_JOB_PLANNED_HOURS;
    const refusal = timingBudgetRefusal(planned, plannedHours);

    if (refusal) throw new Error(refusal);

    const preSeconds = (Date.now() - t0) / 1000;
    const job = `sd04-am3t-${d}-${J.id}`;
    const body = await withSd4Job({
      stage: 'pilot-am3',
      job,
      resume: false,
      definition: {
        pilotAm3: 'timing',
        door: d,
        job: J.id,
        kind: J.kind,
        superset: J.superset,
        freeze: g.freezeSha256
      },
      door: d,
      symbols: sup.symbols,
      planned,
      plannedHours,
      diskBytes: planned * ARCHIVE_BYTES_PER_EVAL + datasetBytesOf(d),
      body: async (lab) => {
        const calls: Record<string, { n: number; fresh: number; ms: number }> = {};
        const post: Record<string, number> = {};
        const call = async (name: string, items: readonly unknown[]) => {
          const t = Date.now();
          const f0 = lab.fresh;
          const recs = (await lab.evalMany(items as never, `pilot-am3 ${name}`)) as unknown as PRec[];

          calls[name] = { n: items.length, fresh: lab.fresh - f0, ms: Date.now() - t };
          return recs;
        };
        const cpu = (name: string, f: () => void) => {
          const t = Date.now();

          f();
          post[name] = (Date.now() - t) / 1000;
        };
        const netOf = new Map<string, number>();

        // the census call (round A) and its record serialization (JSON + gzip level 9, in memory: NOT stored)
        if (census.length) {
          const recs = await call(
            'census',
            census.map((x) => x.item)
          );

          cpu('censusRowsAndSerialize', () => {
            const rows = census.map((x, i) => censusRow(x.key, x.item.pool, recs[i]!));

            recs.forEach((r, i) => netOf.set(census[i]!.key, r.net));
            post.gzBytes = zlib.gzipSync(Buffer.from(JSON.stringify(rows)), { level: 9 }).length;
          });
        }
        // the P1 call (round A: draws only, the census record is the centre; round B: centre + draws)
        {
          const items = p1Keys.flatMap((k, i) => [
            ...(cold ? [] : [{ pool: poolCandidate(configOf(c, k).members), options: BASE, risk: true as const }]),
            ...p1Items(p1Fams[i]!)
          ]);
          const recs = await call(cold ? 'p1RoundA' : 'p1RoundB', items);

          cpu('p1Stats', () => {
            let at = 0;

            p1Keys.forEach((k, i) => {
              const centre = cold ? null : recs[at++]!;
              const n = p1Fams[i]!.reduce((x, y) => x + y.draws.length, 0);

              if (centre) netOf.set(k, centre.net);
              if (centre) selectStatsOf(k, centre, p1Fams[i]!, recs.slice(at, at + n));
              at += n;
            });
          });
        }
        // the P2 calls (confirmation families built inside the job, as in the runner)
        const p2 = async (name: string, keys: readonly string[]) => {
          if (!keys.length) return;

          const t = Date.now();
          const fams = keys.map((k) => confirmFamilies(configOf(c, k).members, c));

          post[`${name}Families`] = (Date.now() - t) / 1000;

          const recs = await call(
            name,
            keys.flatMap((k, i) => p2Items(poolCandidate(configOf(c, k).members), fams[i]!))
          );

          cpu(`${name}Evidence`, () => {
            let at = 0;

            keys.forEach((k, i) => {
              const n = 2 + 8 + fams[i]!.reduce((x, y) => x + y.draws.length, 0);
              const r = recs.slice(at, at + n);

              p2EvidenceOf(k, poolCandidate(configOf(c, k).members), fams[i]!, r, netOf.get(k) ?? r[1]!.net);
              at += n;
            });
          });
        };

        await p2('p2', p2Keys);
        await p2('p2RunnerUp', ruKeys);
        // the slice-detail call (the door's assigned subsets, legacy + flat) and one slice-diagnostic call
        if (sliceItems.length) {
          const recs = await call('sliceDetail', sliceItems);

          cpu('sliceRows', () => recs.forEach((r) => detailHashOf(r as unknown as Record<string, unknown>)));
        }
        if (diagItems.length) await call('sliceDiagnostics', diagItems);
        return { calls, post };
      }
    });
    const end = [...readLedger()].reverse().find((r: LedgerRow) => r.kind === 'end' && r.job === job)!;
    const doorName = doorNameOf(d, sup.symbols);
    const doorFile = path.join(ds, `${doorName}.gb3ds`);
    const built = cold && fs.existsSync(doorFile) ? sha256OfFile(doorFile) : null;

    jobs.push({
      id: J.id,
      kind: J.kind,
      job,
      superset: J.superset,
      assignedSubsets: P.assigned,
      callShapes: {
        census: census.length,
        p1Centres: p1Keys.length,
        p2Centres: p2Keys.length,
        p2RunnerUps: ruKeys.length,
        sliceItems: sliceItems.length,
        diagnosticItems: diagItems.length
      },
      preSeconds,
      planned,
      ...body,
      ledger: {
        wallSeconds: end.wallSeconds,
        phases: end.phases,
        parsed: end.parsed,
        fresh: end.fresh,
        hits: end.hits
      },
      storage: {
        datasetBytes: fs.existsSync(doorFile) ? fs.statSync(doorFile).size : null,
        archiveBytes: archiveBytesOf(job),
        ...(cold
          ? {
              datasetSha256: built,
              preexisting: preexisting[doorName] ?? null,
              rebuildIdentical: preexisting[doorName] ? preexisting[doorName]!.sha256 === built : null
            }
          : {})
      }
    });
    if (global.gc) global.gc();
  }

  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_AM3_VERSION}`,
    stage: 'pilot-am3 timing',
    label:
      'SUPPLEMENTAL TIMING CONFIRMATION (AM3) — counts, timings and storage only; no net, risk or rank is stored; never a selection, ranking or design input',
    door: d,
    cutoffBanks: plans[0]!.c,
    previousCutoff: plans[0]!.prev,
    freeze: g.freezeSha256,
    head: g.head,
    jobs,
    finished: new Date().toISOString()
  };

  seal(out, record, `pilot-am3 timing ${d}`);
  return record;
};

// ----- the amended sizing model (pure; tested on synthetic measurements) -----

export type Mode = 'nominal' | 'p1' | 'p2';
export interface Measurements {
  // seconds per FRESH evaluation of a batched call, by mode and door (several observations each)
  rates: Record<string, number[]>; // `${mode} ${door}`
  // the elapsed seconds of one call, slice modes, by door
  sliceCalls: Record<string, number[]>; // `slice-detail ${door}` | `slice-diagnostics ${door}`
  // per-job in-process overhead observations (job wall − evaluation calls − the job's own symbol parse), by door
  jobOverhead: Record<string, number[]>; // `${door}`
  // the first job's surplus in a process (beyond the per-job overhead, its parse excluded), by door
  firstJobSurplus: Record<string, number[]>;
  // the seconds to parse the eleven symbol-doors of a door once (per round process), by door
  parse11: Record<string, number[]>;
}
export interface Counts {
  census: number;
  p1Evaluations: number;
  p2Evaluations: number;
  sliceDetailCalls: number;
  sliceDiagnosticCalls: number;
  jobs: number;
  roundProcesses: number;
  gateCharges: number;
}

const maxOf = (xs: readonly number[] | undefined, what: string) => {
  if (!xs?.length || xs.some((x) => !Number.isFinite(x) || x < 0))
    throw new Error(`sizing: no valid measurement of ${what}`);
  return Math.max(...xs);
};

// the per-door model at its conservative point estimates (the maximum of the observations; never a proxy across modes)
export const doorModel = (m: Measurements, d: DoorName) => ({
  secondsPerEvaluation: {
    nominal: maxOf(m.rates[`nominal ${d}`], `nominal ${d}`),
    p1: maxOf(m.rates[`p1 ${d}`], `p1 ${d}`),
    p2: maxOf(m.rates[`p2 ${d}`], `p2 ${d}`)
  },
  sliceCallSeconds: {
    'slice-detail': d === 'D19' ? 0 : maxOf(m.sliceCalls[`slice-detail ${d}`], `slice-detail ${d}`),
    'slice-diagnostics': d === 'D19' ? 0 : maxOf(m.sliceCalls[`slice-diagnostics ${d}`], `slice-diagnostics ${d}`)
  },
  jobOverheadSeconds: maxOf(m.jobOverhead[d], `job overhead ${d}`),
  firstJobSurplusSeconds: maxOf(m.firstJobSurplus[d], `first-job surplus ${d}`),
  parse11Seconds: maxOf(m.parse11[d], `11-symbol parse ${d}`)
});

// the exact worst-case counts of one cutoff (PROTOCOL.md §11.3; Plan A: K = 1, 256 diagnostic draws; 462 jobs per round)
export const worstCounts = (c: CutoffKey): Counts => {
  const k = cutoffCounts(c);
  const jobs = 3 * 462;

  return {
    census: k.census.total,
    p1Evaluations: k.p1Evaluations,
    p2Evaluations: k.p2Evaluations,
    sliceDetailCalls: c === 'C19' ? 0 : 462,
    sliceDiagnosticCalls: c === 'C19' ? 0 : SLICE_DIAGNOSTICS_PER_FOLD,
    jobs,
    roundProcesses: 3,
    gateCharges: jobs * GATE_CHARGE
  };
};
// requested evaluations of a cutoff's work (slices 2 × 1,023 and diagnostics 50 × 256 per fold, as frozen)
export const requestedOf = (c: CutoffKey, n: Counts, sliceItems: number, diagnosticItems: number) =>
  n.census + n.p1Evaluations + n.p2Evaluations + sliceItems + diagnosticItems + n.gateCharges;

// seconds of a cutoff's work under a model: evaluation and overhead parts kept apart (the multipliers apply to each)
export const secondsOf = (dm: ReturnType<typeof doorModel>, n: Counts) => {
  const evaluation =
    n.census * dm.secondsPerEvaluation.nominal +
    n.p1Evaluations * dm.secondsPerEvaluation.p1 +
    n.p2Evaluations * dm.secondsPerEvaluation.p2 +
    n.sliceDetailCalls * dm.sliceCallSeconds['slice-detail'] +
    n.sliceDiagnosticCalls * dm.sliceCallSeconds['slice-diagnostics'];
  const overhead = n.jobs * dm.jobOverheadSeconds + n.roundProcesses * (dm.parse11Seconds + dm.firstJobSurplusSeconds);

  return { evaluation, overhead };
};

export const SCENARIOS = {
  expected: { evaluation: 1, overhead: 1 },
  evaluation125: { evaluation: MULTIPLIER, overhead: 1 },
  binding: { evaluation: MULTIPLIER, overhead: MULTIPLIER }
} as const;

// the whole-campaign projection: actual spend + the forecast at each scenario's multipliers + 1 % on the forecast
export const AM3_BOUNDS = { gpuJobHours: AM3_PLAN_GPU_JOB_HOURS, evaluations: PLAN_EVALUATIONS } as const;
export const AM4_BOUNDS = { gpuJobHours: PLAN_GPU_JOB_HOURS, evaluations: PLAN_EVALUATIONS } as const;
export const project = (
  m: Measurements,
  spent: { requested: number; gpuJobHours: number },
  countsOf: (c: CutoffKey) => Counts = worstCounts,
  bounds: { gpuJobHours: number; evaluations: number } = AM4_BOUNDS
) => {
  const perCutoff = cutoffKeys.map((c) => {
    const d = cutoffs[c].door;
    const n = countsOf(c);
    const s = secondsOf(doorModel(m, d), n);
    const slices = c === 'C19' ? 0 : 2 * 1023;
    const diags = c === 'C19' ? 0 : SLICE_DIAGNOSTICS_PER_FOLD * 2 * 128;

    return { cutoff: c, door: d, counts: n, requested: requestedOf(c, n, slices, diags), seconds: s };
  });
  const forecastRequested = perCutoff.reduce((a, x) => a + x.requested, 0);
  const requested = spent.requested + Math.ceil(forecastRequested * (1 + ALLOWANCE));
  const scenarios = Object.fromEntries(
    Object.entries(SCENARIOS).map(([k, mul]) => {
      const ev = perCutoff.reduce((a, x) => a + x.seconds.evaluation, 0) * mul.evaluation;
      const ov = perCutoff.reduce((a, x) => a + x.seconds.overhead, 0) * mul.overhead;
      const forecastHours = ((ev + ov) * (1 + ALLOWANCE)) / 3600;

      return [
        k,
        {
          multipliers: mul,
          evaluationHours: ev / 3600,
          overheadHours: ov / 3600,
          forecastHours,
          totalHours: spent.gpuJobHours + forecastHours
        }
      ];
    })
  ) as Record<
    keyof typeof SCENARIOS,
    {
      multipliers: { evaluation: number; overhead: number };
      evaluationHours: number;
      overheadHours: number;
      forecastHours: number;
      totalHours: number;
    }
  >;
  const b = scenarios.binding;

  return {
    perCutoff,
    forecastRequested,
    requested,
    scenarios,
    bounds,
    decision: (b.totalHours <= bounds.gpuJobHours && requested <= bounds.evaluations ? 'GO' : 'STOP') as 'GO' | 'STOP',
    withinHardCeilings: b.totalHours <= CEILING_GPU_JOB_HOURS && requested <= CEILING_EVALUATIONS
  };
};

// ----- measurements from the sealed pilots (original 1.0.0 pilot + AM3 timing records) -----

interface TimingJob {
  id: string;
  kind: string;
  calls: Record<string, { n: number; fresh: number; ms: number }>;
  ledger: {
    wallSeconds: number;
    phases: { door: number; session: number; lab: number; body: number; close: number };
    parsed: string[];
  };
}
const BATCHED_ORIGINAL: Record<Mode, string[]> = {
  nominal: ['nominal-five'], // the 25-item and 5-item calls are latency-bound and not the census shape (reported only)
  p1: ['p1-two', 'p1-five'],
  p2: ['p2-two', 'p2-five']
};
const AM3_CALLS: Record<Mode, string[]> = {
  nominal: ['census'],
  p1: ['p1RoundA', 'p1RoundB'],
  p2: ['p2', 'p2RunnerUp']
};

export const measurementsOf = (
  original: Partial<Record<DoorName, Record<string, { n: number; fresh: number; ms: number }>>>,
  timing: Partial<Record<DoorName, TimingJob[]>>
): Measurements => {
  const m: Measurements = { rates: {}, sliceCalls: {}, jobOverhead: {}, firstJobSurplus: {}, parse11: {} };
  const push = (o: Record<string, number[]>, k: string, v: number) => (o[k] ??= []).push(v);

  for (const d of TIMING_DOORS) {
    const orig = original[d];

    if (orig)
      for (const mode of Object.keys(BATCHED_ORIGINAL) as Mode[])
        for (const k of BATCHED_ORIGINAL[mode]) {
          const x = orig[k];

          if (x && x.fresh > 0) push(m.rates, `${mode} ${d}`, x.ms / 1000 / x.fresh);
        }
    if (orig?.['slice-detail']) push(m.sliceCalls, `slice-detail ${d}`, orig['slice-detail'].ms / 1000);
    if (orig?.['slice-diagnostics']) push(m.sliceCalls, `slice-diagnostics ${d}`, orig['slice-diagnostics'].ms / 1000);

    const js = timing[d];

    if (!js) continue;
    for (const j of js) {
      for (const mode of Object.keys(AM3_CALLS) as Mode[])
        for (const k of AM3_CALLS[mode]) {
          const x = j.calls[k];

          if (x && x.fresh > 0) push(m.rates, `${mode} ${d}`, x.ms / 1000 / x.fresh);
        }
      if (j.calls.sliceDetail) push(m.sliceCalls, `slice-detail ${d}`, j.calls.sliceDetail.ms / 1000);
      if (j.calls.sliceDiagnostics) push(m.sliceCalls, `slice-diagnostics ${d}`, j.calls.sliceDiagnostics.ms / 1000);
    }

    const by = (id: string) => js.find((j) => j.id === id)!;
    const evalSec = (j: TimingJob) => Object.values(j.calls).reduce((a, x) => a + x.ms, 0) / 1000;
    const memoDoor = by('J3').ledger.phases.door; // the door phase with every symbol memoized (combine + pin only)
    const parseOf = (j: TimingJob) => Math.max(0, j.ledger.phases.door - memoDoor);
    const oh = (j: TimingJob) => j.ledger.wallSeconds - evalSec(j) - parseOf(j);
    const perJob = Math.max(oh(by('J2')), oh(by('J3')), oh(by('J4')));

    for (const id of ['J2', 'J3', 'J4']) push(m.jobOverhead, d, oh(by(id)));
    push(m.firstJobSurplus, d, Math.max(0, oh(by('J1')) - perJob));
    // J1 and J2 parse ten distinct symbols between them; the eleventh is charged at their mean
    push(m.parse11, d, ((parseOf(by('J1')) + parseOf(by('J2'))) * 11) / 10);
  }
  return m;
};

export const loadMeasurements = () => {
  const original: Partial<Record<DoorName, Record<string, { n: number; fresh: number; ms: number }>>> = {};

  for (const [d, n] of [
    ['D19', 'pilot-D19'],
    ['D24', 'pilot-D24']
  ] as const)
    original[d] = readJson<{ modes: Record<string, { n: number; fresh: number; ms: number }> }>(
      path.join(resultsDir, 'pilot', `${n}.json`)
    ).modes;

  const timing: Partial<Record<DoorName, TimingJob[]>> = {};

  for (const d of TIMING_DOORS) timing[d] = readSealed<{ jobs: TimingJob[] }>(timingFile(d)).jobs;
  return { original, timing, measurements: measurementsOf(original, timing) };
};

// the dispersion of every measured quantity (PROTOCOL-1.1.0.md §4.6): a max/min ratio above 1.25 is flagged
export const dispersionOf = (m: Measurements) => {
  const out: Record<string, { n: number; min: number; max: number; ratio: number; flagged: boolean }> = {};

  for (const [group, o] of Object.entries(m) as [string, Record<string, number[]>][])
    for (const [k, xs] of Object.entries(o)) {
      const min = Math.min(...xs);
      const max = Math.max(...xs);
      const ratio = min > 0 ? max / min : xs.length > 1 && max > 0 ? Number.POSITIVE_INFINITY : 1;

      out[`${group} ${k}`] = { n: xs.length, min, max, ratio, flagged: ratio > MULTIPLIER };
    }
  return out;
};

// ----- size-am3 -----

// the binding model of a sizing record (the per-door maxima under the binding multipliers; shared by size-am3 and size-am4)
export const sizingModelOf = (m: Measurements): Sizing['model'] => {
  const B = SCENARIOS.binding;
  const model: Sizing['model'] = {
    secondsPerEvaluation: {},
    sliceCallSeconds: {},
    overheadSeconds: {},
    parseSeconds: {},
    multipliers: { evaluation: B.evaluation, overhead: B.overhead, allowance: ALLOWANCE }
  };

  for (const d of TIMING_DOORS) {
    const dm = doorModel(m, d);

    for (const mode of ['nominal', 'p1', 'p2'] as const)
      model.secondsPerEvaluation[`${mode} ${d}`] = dm.secondsPerEvaluation[mode];
    for (const mode of ['slice-detail', 'slice-diagnostics'] as const)
      model.sliceCallSeconds[`${mode} ${d}`] = dm.sliceCallSeconds[mode];
    model.overheadSeconds[`job ${d}`] = dm.jobOverheadSeconds;
    model.overheadSeconds[`first ${d}`] = dm.firstJobSurplusSeconds;
    model.parseSeconds[d] = dm.parse11Seconds;
  }
  return model;
};
// the timing confirmation's own spend (ledger end rows of stage pilot-am3; gate charges included)
export const timingSpendOf = () =>
  readLedger()
    .filter((r) => r.stage === 'pilot-am3' && r.kind === 'end')
    .reduce(
      (a, r) => ({
        requested: a.requested + (r.requested ?? 0) + (r.gateCharge ?? GATE_CHARGE),
        hours: a.hours + (r.wallSeconds ?? 0) / 3600
      }),
      { requested: 0, hours: 0 }
    );

export const runSizeAm3 = () => {
  const g = officialGuards('size-am3');

  if (fs.existsSync(sizingAm3File)) throw new Error('size-am3: the AM3 sizing record exists (sealed)');
  for (const d of TIMING_DOORS)
    if (!isSealed(timingFile(d))) throw new Error(`size-am3: ${rel(timingFile(d))} is not sealed`);

  const L = loadMeasurements();
  const u = usage();

  if (u.unpaired.length) throw new Error(`size-am3: unpaired jobs ${u.unpaired.join(', ')}`);

  const p = project(L.measurements, u, worstCounts, AM3_BOUNDS);
  const timingSpend = timingSpendOf();
  const model = sizingModelOf(L.measurements);

  const record = {
    study: 'MSD1-SD04',
    protocol: `${PROTOCOL_ID} ${PROTOCOL_AM3_VERSION}`,
    stage: 'size-am3',
    amendment: AMENDMENT_AM3,
    freeze: g.freezeSha256,
    head: g.head,
    rule: 'PROTOCOL-1.1.0.md §4 (frozen before the timing confirmation ran): per door the maximum observed seconds per fresh evaluation of the batched nominal (census), P1 and P2 call shapes (original pilot batched calls + AM3 timing calls; never a proxy across modes), the maximum observed elapsed seconds of one slice-detail call (charged to every round-A door of C21/C23/C24) and of one 256-draw slice-diagnostic call (charged 50 times per fold), the per-job in-process overhead (maximum over the non-first jobs; the job’s own symbol parse excluded) charged to EVERY job of every round, and per round process the 11-symbol parse plus the first-job surplus; exact worst-case counts (Plan A: K = 1, 256 diagnostic draws, 462 jobs per round, 29 gate charges per job); scenarios expected, evaluation elapsed × 1.25, and evaluation AND overhead elapsed × 1.25 (BINDING; 25 % longer elapsed time = throughput × 0.8); + 1 % interrupted-work allowance on the forecast; + the actual spend (ledger). GO only if the binding total ≤ 49.5 GPU-job hours AND requested ≤ 36,000,000.',
    inputs: {
      originalPilot: ['pilot-D19', 'pilot-D24'].map((n) => ({
        file: rel(path.join(resultsDir, 'pilot', `${n}.json`)),
        sha256: sha256File(path.join(resultsDir, 'pilot', `${n}.json`))
      })),
      timing: TIMING_DOORS.map((d) => ({ file: rel(timingFile(d)), sha256: sha256File(timingFile(d)) })),
      ledger: {
        file: rel(path.join(resultsDir, 'ledger.jsonl')),
        sha256: sha256File(path.join(resultsDir, 'ledger.jsonl'))
      }
    },
    measurements: L.measurements,
    dispersion: dispersionOf(L.measurements),
    model,
    spent: { ...u, timingPilot: timingSpend },
    counts: p.perCutoff,
    worstCaseRequestedBeforeAllowance: p.forecastRequested,
    requested: p.requested,
    scenarios: p.scenarios,
    planBounds: { evaluations: AM3_BOUNDS.evaluations, gpuJobHours: AM3_BOUNDS.gpuJobHours },
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    decision: p.decision,
    plan: p.decision === 'GO' ? 'A' : null,
    runnerUps: p.decision === 'GO' ? RUNNER_UPS : 0,
    diagnosticDraws: p.decision === 'GO' ? 256 : 0,
    withinHardCeilings: p.withinHardCeilings,
    finished: new Date().toISOString()
  };

  seal(sizingAm3File, record, 'size-am3');
  log(
    `size-am3: ${record.decision} — binding ${p.scenarios.binding.totalHours.toFixed(2)} h, requested ${p.requested} (expected ${p.scenarios.expected.totalHours.toFixed(2)} h)`
  );
  return record;
};

// ----- reprojection (every round and every cutoff boundary) -----

export interface JobTimingRow {
  cutoff: CutoffKey;
  round: string;
  superset: string;
  job: string;
  timing: Record<string, { n: number; ms: number }>;
  plannedHours: number;
}
export const readJobTiming = (): JobTimingRow[] =>
  fs.existsSync(jobTimingFile)
    ? fs
        .readFileSync(jobTimingFile, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as JobTimingRow)
    : [];

// the observed drift of completed campaign jobs against the sealed EXPECTED model (factor 1 = as modelled): the per-job
// timing log (stages.ts jobTimingFile, written after each sealed round record) joined to the ledger's end rows
export const driftOf = (
  sz: Sizing,
  timingRows: readonly JobTimingRow[] = readJobTiming(),
  ledger: readonly LedgerRow[] = readLedger()
) => {
  const M = sz.model;
  let expEval = 0;
  let actEval = 0;
  let expOv = 0;
  let actOv = 0;
  let jobs = 0;
  const ends = new Map(ledger.filter((r) => r.kind === 'end' && r.outcome === 'complete').map((r) => [r.job, r]));

  for (const r of timingRows) {
    const e = ends.get(r.job);

    if (!e) continue;

    const d = cutoffs[r.cutoff].door;
    const t = r.timing;
    const ms = Object.values(t).reduce((a, x) => a + x.ms, 0) / 1000;
    const ex =
      (t.census?.n ?? 0) * M.secondsPerEvaluation[`nominal ${d}`]! +
      (t.p1?.n ?? 0) * M.secondsPerEvaluation[`p1 ${d}`]! +
      ((t.p2?.n ?? 0) + (t.p2RunnerUps?.n ?? 0)) * M.secondsPerEvaluation[`p2 ${d}`]! +
      (t.slices ? M.sliceCallSeconds[`slice-detail ${d}`]! : 0) +
      (t.sliceDiagnostics ? M.sliceCallSeconds[`slice-diagnostics ${d}`]! : 0);

    jobs++;
    expEval += ex;
    actEval += ms;
    expOv += M.overheadSeconds[`job ${d}`]!;
    actOv += Math.max(0, (e.wallSeconds ?? 0) - ms);
  }
  return {
    jobs,
    evaluation: expEval ? actEval / expEval : 1,
    overhead: expOv ? actOv / expOv : 1,
    total: expEval + expOv ? (actEval + actOv) / (expEval + expOv) : 1,
    expectedSeconds: { evaluation: expEval, overhead: expOv },
    actualSeconds: { evaluation: actEval, overhead: actOv }
  };
};
// the remaining work of a cutoff (exact where its plans and the previous selection are sealed, worst case otherwise)
export const remainingOf = (c: CutoffKey): Counts & { requested: number } => {
  const W = worstCounts(c);
  const k = cutoffCounts(c);
  const banks = banksOf(c);
  const a = doorAssignment();
  const all = a.supersets.map((s) => s.name);
  const done = (round: 'A' | 'B' | 'C', door: string) => fs.existsSync(recordFile(c, round, door));

  if (isSealed(selectionFile(c)))
    return {
      census: 0,
      p1Evaluations: 0,
      p2Evaluations: 0,
      sliceDetailCalls: 0,
      sliceDiagnosticCalls: 0,
      jobs: 0,
      roundProcesses: 0,
      gateCharges: 0,
      requested: 0
    };

  const started = fs.existsSync(path.join(resultsDir, c));
  const pendA = started ? all.filter((d) => !done('A', d)) : all;
  const control = controlSample(c, banks);
  const prev = cutoffs[c].previous;
  const sel =
    prev && isSealed(selectionFile(prev))
      ? readSealed<{ subsets: { subset: string; selected: unknown }[]; diagnostics: { subset: string }[] }>(
          selectionFile(prev)
        )
      : null;
  let census = 0;
  let p1 = 0;
  let sliceCalls = 0;
  let sliceItems = 0;
  const diagDoors = new Set<string>();

  for (const d of pendA) {
    const subs = subsetsOfDoor(a, d);

    census += subs.reduce((x, s) => x + configCount(s, banks), 0);
    p1 += (roundAStrata(subs, null, banks, control).items.length + subs.length) * DRAWS_PER_P1_CENTRE;
    if (prev) {
      const mine = new Set(subs.map((s) => s.name));
      const nSel = sel ? sel.subsets.filter((s) => s.selected && mine.has(s.subset)).length : subs.length;

      if (nSel) sliceCalls++;
      sliceItems += 2 * nSel;
      if (sel) for (const x of sel.diagnostics) if (mine.has(x.subset)) diagDoors.add(d);
    }
  }

  const diagCalls = prev ? (sel ? diagDoors.size : Math.min(SLICE_DIAGNOSTICS_PER_FOLD, pendA.length)) : 0;
  const diagItems = prev
    ? (sel ? sel.diagnostics.filter((x) => pendA.includes(a.doorOf[x.subset]!)).length : SLICE_DIAGNOSTICS_PER_FOLD) *
      256
    : 0;
  // round B: exact P1 remainder once plan-B is sealed; otherwise the worst global strata (S2 + S5 + S6) × 257
  let p2 = 0;
  let jobsB = 462;

  if (isSealed(planFile(c, 'B'))) {
    const pb = readSealed<{ remainder: Record<string, unknown[]> }>(planFile(c, 'B'));
    const pendB = all.filter((d) => !done('B', d));

    jobsB = pendB.length;
    for (const d of pendB) {
      p1 += (pb.remainder[d]?.length ?? 0) * (DRAWS_PER_P1_CENTRE + 1);
      p2 += subsetsOfDoor(a, d).length * (1 + RUNNER_UPS) * P2_PER_CENTRE;
    }
  } else {
    p1 += (k.strata.S2 + k.strata.S5 + k.strata.S6) * (DRAWS_PER_P1_CENTRE + 1);
    p2 += 1023 * (1 + RUNNER_UPS) * P2_PER_CENTRE;
  }
  // round C: exact once plan-C is sealed; otherwise the worst (950 centres on up to 462 doors)
  let jobsC = 462;

  if (isSealed(planFile(c, 'C'))) {
    const pendC = pendingDoors(c, 'C');
    const pc = readSealed<{ remainder: Record<string, unknown[]> }>(planFile(c, 'C'));

    jobsC = pendC.length;
    for (const d of pendC) p2 += (pc.remainder[d]?.length ?? 0) * P2_PER_CENTRE;
  } else p2 += 950 * P2_PER_CENTRE;

  const jobs = pendA.length + jobsB + jobsC;
  const roundProcesses = (pendA.length ? 1 : 0) + (jobsB ? 1 : 0) + (jobsC ? 1 : 0);
  const n: Counts = {
    census,
    p1Evaluations: p1,
    p2Evaluations: p2,
    sliceDetailCalls: sliceCalls,
    sliceDiagnosticCalls: diagCalls,
    jobs,
    roundProcesses,
    gateCharges: jobs * GATE_CHARGE
  };

  void W;
  return { ...n, requested: census + p1 + p2 + sliceItems + diagItems + n.gateCharges };
};

// the reprojection arithmetic (pure; fixture-tested): the actual spend unmultiplied + the remaining forecast at
// max(1.25, the observed drift) per part (evaluation, overhead) + 1 % on the forecast (PROTOCOL-1.1.0.md §5); NaN fails
export const forecastOf = (
  M: Sizing['model'],
  remaining: readonly { cutoff: CutoffKey; counts: Counts & { requested: number } }[],
  drift: { evaluation: number; overhead: number },
  spent: { requested: number; gpuJobHours: number }
) => {
  const mE = Math.max(MULTIPLIER, drift.evaluation);
  const mO = Math.max(MULTIPLIER, drift.overhead);
  let evalSec = 0;
  let ovSec = 0;
  let requested = 0;
  const per: unknown[] = [];

  for (const { cutoff: c, counts: n } of remaining) {
    const d = cutoffs[c].door;
    const e =
      n.census * M.secondsPerEvaluation[`nominal ${d}`]! +
      n.p1Evaluations * M.secondsPerEvaluation[`p1 ${d}`]! +
      n.p2Evaluations * M.secondsPerEvaluation[`p2 ${d}`]! +
      (n.sliceDetailCalls ? n.sliceDetailCalls * M.sliceCallSeconds[`slice-detail ${d}`]! : 0) +
      (n.sliceDiagnosticCalls ? n.sliceDiagnosticCalls * M.sliceCallSeconds[`slice-diagnostics ${d}`]! : 0);
    const o =
      n.jobs * M.overheadSeconds[`job ${d}`]! +
      (n.roundProcesses ? n.roundProcesses * (M.parseSeconds[d]! + M.overheadSeconds[`first ${d}`]!) : 0);

    evalSec += e;
    ovSec += o;
    requested += n.requested;
    per.push({ cutoff: c, ...n, evaluationHours: e / 3600, overheadHours: o / 3600 });
  }

  const forecastHours = ((evalSec * mE + ovSec * mO) * (1 + ALLOWANCE)) / 3600;
  const H = spent.gpuJobHours + forecastHours;
  const E = spent.requested + Math.ceil(requested * (1 + ALLOWANCE));

  return {
    multipliers: { evaluation: mE, overhead: mO, allowance: ALLOWANCE },
    remaining: per,
    forecast: { requested, gpuJobHours: forecastHours },
    projected: { evaluations: E, gpuJobHours: H },
    fits: E <= PLAN_EVALUATIONS && H <= PLAN_GPU_JOB_HOURS
  };
};

export const reprojectAm3 = (where: { cutoff: CutoffKey; round?: string; note?: string }) => {
  // A3: the AM3 and AM4 chain links, the code digest, the acceptance, and the sealed, committed, validated AM4 GO record
  const sz = campaignGuards(`reproject ${where.cutoff}${where.round ? ` ${where.round}` : ''}`).sizing;
  const u = usage();
  const drift = driftOf(sz);
  const f = forecastOf(
    sz.model,
    cutoffKeys.map((c) => ({ cutoff: c, counts: remainingOf(c) })),
    drift,
    u
  );
  const H = f.projected.gpuJobHours;
  const E = f.projected.evaluations;
  const out = {
    t: new Date().toISOString(),
    amendment: AMENDMENT_ID,
    where,
    actual: { requested: u.requested, gpuJobHours: u.gpuJobHours, jobs: u.jobs, unpaired: u.unpaired },
    drift,
    multipliers: f.multipliers,
    remaining: f.remaining,
    forecast: f.forecast,
    projected: f.projected,
    bounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS },
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    fits: f.fits
  };

  fs.mkdirSync(path.dirname(reprojectionsFile), { recursive: true });
  fs.appendFileSync(reprojectionsFile, `${JSON.stringify(out)}\n`);
  log(
    `reproject ${where.cutoff}${where.round ? ` ${where.round}` : ''}: ${H.toFixed(2)} h, ${E} requested (bounds ${PLAN_GPU_JOB_HOURS} h, ${PLAN_EVALUATIONS}); drift eval ${drift.evaluation.toFixed(3)} overhead ${drift.overhead.toFixed(3)} → ${out.fits ? 'fits' : 'EXCEEDS THE PLAN'}`
  );
  return out;
};
