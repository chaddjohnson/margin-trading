// MSD1-SD04 quantified options after the sizing STOP (NON-OFFICIAL, purpose diagnostic; no evaluation, no data rows).
// Reads the sealed pilot records, the sealed sizing decision and the door-timing diagnostic; recomputes the exact
// worst-case counts of the frozen design and of bounded alternatives with the SAME frozen strata, quotas and per-centre
// costs restricted to a subset scope; projects GPU-job hours under three models:
//   frozen    — the frozen sizing rule itself (PROTOCOL.md §11.3; the decision rule in force): the worst observed shape per
//               mode (the census rate of a latency-bound 25-item call) and the pilot's per-job overheads, each measured in
//               a fresh process (door parse + gate);
//   realistic — the runner as built: `round` runs every door of a round in ONE process (stages.ts runRound; symbol doors
//               memoized, doors.ts), so a job pays the gate only (pilot overhead − the fresh 5-symbol door parse of
//               door-timing.json) plus one 11-symbol parse per round process; evaluation at the measured batched 5-book
//               rates of the pilot's large calls (each round submits a door's census, P1 and P2 work in batched calls);
//   slow25    — realistic with evaluation 25 % slower.
// E2 models one 11-symbol dataset per cutoff (NOT available: POOL_MAX_BOOKS = 5 symbols per pool door; a GPU capability).
// Writes security-discovery04/analysis/options.json.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd04/options.ts
import fs from 'node:fs';
import path from 'node:path';
import {
  P1,
  P2,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  SLICE_DIAGNOSTICS_PER_FOLD,
  type CutoffKey,
  type DoorName,
  cutoffKeys,
  cutoffs,
  sd04Dir
} from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { banksOf } from '../../../src/multi-security-d1-pool-sd04/banks.ts';
import { configCount, subsets, type Subset } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { controlSample, frameOf, plainConfigs } from '../../../src/multi-security-d1-pool-sd04/strata.ts';
import { P2_PER_CENTRE } from '../../../src/multi-security-d1-pool-sd04/evidence.ts';
import { GATE_CHARGE } from '../../../src/multi-security-d1-pool-sd04/jobs.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const results = path.join(sd04Dir, 'results');
const sizing = JSON.parse(fs.readFileSync(path.join(results, 'plan', 'sizing.json'), 'utf8'));
const doorTiming = JSON.parse(fs.readFileSync(path.join(sd04Dir, 'analysis', 'door-timing.json'), 'utf8')) as {
  rows: { door: DoorName; process: string; seconds: number }[];
};
const pilot = (n: string) => JSON.parse(fs.readFileSync(path.join(results, 'pilot', `${n}.json`), 'utf8'));
// the actual session counts (SD03's door log: D19 1,006, D21 1,511, D23 2,012, D24 2,264)
const SESSIONS: Record<DoorName, number> = { D19: 1006, D21: 1511, D23: 2012, D24: 2264 };
const ALLOWANCE = 0.01;
const DRAWS = 256; // P1 draws per centre (fidelity.selectReps × n); + the centre = 257 requested

type Model = 'frozen' | 'realistic' | 'slow25';
type Overhead = 'measured' | 'memoized-doors' | 'single-dataset';
type Mode = 'nominal' | 'p1' | 'p2' | 'slice' | 'diag';

const t = (d: DoorName) => Math.max(0, Math.min(1, (SESSIONS[d] - SESSIONS.D19) / (SESSIONS.D24 - SESSIONS.D19)));
const lerp = (a: number, b: number, d: DoorName) => a + (b - a) * t(d);
const five = (door: 'D19' | 'D24', mode: string) => {
  const m = pilot(door === 'D19' ? 'pilot-D19' : 'pilot-D24').modes[mode];

  return m.ms / 1000 / m.fresh;
};
const spe = (model: Model, mode: Mode, d: DoorName): number => {
  if (model === 'frozen') {
    const key = mode === 'slice' ? 'slice-detail' : mode === 'diag' ? 'slice-diagnostics' : mode;

    return sizing.secondsPerEvaluation[`${key} ${d}`];
  }
  const m = mode === 'slice' ? 'p2' : mode === 'diag' ? 'p1' : mode;
  const x = lerp(five('D19', `${m}-five`), five('D24', `${m}-five`), d);

  return model === 'slow25' ? x * 1.25 : x;
};
const parse = (d: DoorName) => {
  const f = (door: DoorName) => doorTiming.rows.find((r) => r.door === door && r.process.startsWith('first'))!.seconds;

  return lerp(f('D19'), f('D24'), d);
};
const ovh = (o: Overhead, kind: 'first-build' | 'cached', d: DoorName): number => {
  const measured = lerp(sizing.overheadPerDoor[`${kind} D19`], sizing.overheadPerDoor[`${kind} D24`], d);

  if (o === 'measured') return measured;
  if (o === 'memoized-doors') return measured - parse(d); // the gate remains per job; the door parse is amortized
  return measured - parse(d) + (11 / 5) * parse(d); // one 11-symbol dataset: the gate + an 11-symbol parse per job
};

// the 5-symbol supersets needed to hold every subset of size ≤ m (greedy cover; m = 5: all 462)
const cover = (m: number) => {
  const all = subsets();
  const byName = new Map(all.map((s) => [s.name, s]));
  const fives = all.filter((s) => s.size === 5);
  const need = new Set(all.filter((s) => s.size === m).map((s) => s.name));
  let chosen = 0;
  const inside = (s: Subset, f: Subset) => s.symbols.every((x) => f.symbols.includes(x));

  while (need.size) {
    let best: Subset | null = null;
    let bestN = -1;

    for (const f of fives) {
      const n = [...need].filter((x) => inside(byName.get(x)!, f)).length;

      if (n > bestN) {
        best = f;
        bestN = n;
      }
    }
    chosen++;
    for (const x of [...need]) if (inside(byName.get(x)!, best!)) need.delete(x);
  }
  return chosen;
};
const coverCache = new Map<number, number>();
const doorsFor = (m: number) => {
  if (!coverCache.has(m)) coverCache.set(m, m === 5 ? 462 : cover(m));
  return coverCache.get(m)!;
};

interface Scope {
  maxSize: number; // the P0–P2 subset scope (sizes 1 … maxSize)
  topPerSize: number; // P1 S2 quota per size
  runnerUps: number;
  diagnosticDraws: number;
}

// one cutoff's exact worst-case counts within a scope (the frozen strata and quotas restricted to subsets ≤ maxSize)
const counts = (c: CutoffKey, v: Scope) => {
  const banks = banksOf(c);
  const scope = subsets().filter((s) => s.size <= v.maxSize);
  const ranked = P1.rankedSizes.filter((k) => k <= v.maxSize);
  const census = scope.reduce((a, s) => a + configCount(s, banks), 0);
  const apriori = new Set<string>();

  for (const s of scope) {
    if (s.size <= 2) for (let i = 0; i < configCount(s, banks); i++) apriori.add(`${s.index}:${i}`);
    for (const r of plainConfigs(s, banks).refs) apriori.add(`${r.subset}:${r.config}`);
  }
  for (const [k, refs] of Object.entries(controlSample(c, banks)))
    if (Number(k) <= v.maxSize) for (const r of refs) apriori.add(`${r.subset}:${r.config}`);

  const frame = (k: number) => frameOf(k, banks).reduce((x, f) => x + f.count, 0);
  const s2 = ranked.reduce((a, k) => a + Math.min(v.topPerSize, frame(k)), 0);
  const s6 = ranked.reduce((a, k) => a + Math.min(P1.rescue, Math.max(0, frame(k) - v.topPerSize)), 0);
  const p1Centres = apriori.size + s2 + scope.length + 3 * v.maxSize + s6;
  const p2Centres = scope.length * (1 + v.runnerUps) + P2.top + P2.protectedMin + P2.profit;

  return {
    subsets: scope.length,
    census,
    p1Centres,
    p1Evaluations: p1Centres * (DRAWS + 1),
    p2Centres,
    p2Evaluations: p2Centres * P2_PER_CENTRE
  };
};

interface Variant extends Scope {
  id: string;
  title: string;
  screened: { cutoff: CutoffKey; maxSize: number }[]; // P0–P2 per cutoff with its scope
  chainMaxSize: number; // fixed-subset chain scope (slices of C19/C21/C23 selections); 0: none
  censusOnly?: { cutoff: CutoffKey; size: number }[]; // a nominal census of one size (report-only)
  overhead: Overhead;
  requires: string;
}

const project = (v0: Variant, model: Model) => {
  const v: Variant = { ...v0, overhead: v0.overhead === 'single-dataset' ? 'single-dataset' : model === 'frozen' ? 'measured' : 'memoized-doors' };
  let evals = 0;
  let seconds = 0;
  let overheadSeconds = 0;
  let jobs = 0;
  const per: Record<string, unknown>[] = [];

  for (const c of cutoffKeys) {
    const d = cutoffs[c].door;
    const prev = cutoffs[c].previous;
    const sc = v.screened.find((x) => x.cutoff === c);
    const chainSubsets = prev && cutoffs[prev].slice ? subsets().filter((s) => s.size <= v.chainMaxSize).length : 0;
    const slices = 2 * chainSubsets;
    const diag = chainSubsets ? SLICE_DIAGNOSTICS_PER_FOLD * v.diagnosticDraws : 0;
    let e = slices + diag;
    let s = slices * spe(model, 'slice', d) + diag * spe(model, 'diag', d);
    let j = 0;
    let o = 0;
    let k: ReturnType<typeof counts> | null = null;

    if (sc) {
      k = counts(c, { ...v, maxSize: sc.maxSize });
      const n = v.overhead === 'single-dataset' ? 1 : doorsFor(sc.maxSize);

      j = 3 * n;
      o = n * ovh(v.overhead, 'first-build', d) + 2 * n * ovh(v.overhead, 'cached', d);
      e += k.census + k.p1Evaluations + k.p2Evaluations;
      s += k.census * spe(model, 'nominal', d) + k.p1Evaluations * spe(model, 'p1', d) + k.p2Evaluations * spe(model, 'p2', d);
    } else if (slices) {
      // slices only: one cached job per cover door of the chain scope
      j = v.overhead === 'single-dataset' ? 1 : doorsFor(v.chainMaxSize);
      o = j * ovh(v.overhead, 'cached', d);
    }
    for (const x of v.censusOnly?.filter((y) => y.cutoff === c) ?? []) {
      const n5 = subsets()
        .filter((y) => y.size === x.size)
        .reduce((a, y) => a + configCount(y, banksOf(c)), 0);
      const nj = v.overhead === 'single-dataset' ? 1 : x.size === 5 ? 462 : doorsFor(x.size);

      j += nj;
      o += nj * ovh(v.overhead, 'first-build', d);
      e += n5;
      s += n5 * spe(model, 'nominal', d);
      per.push({ cutoff: c, kind: `census only (size ${x.size})`, census: n5, jobs: nj });
    }
    // the runner as built parses the 11 symbol doors once per round process (memoized afterwards)
    if (v.overhead === 'memoized-doors' && j > 0) o += (sc ? 3 : 1) * (11 / 5) * parse(d);
    e += j * GATE_CHARGE;
    s += o;
    per.push({ cutoff: c, kind: sc ? `P0–P2 scope ≤ ${sc.maxSize}` : slices ? 'slices only' : 'none', ...(k ?? {}), slices, diagnostics: diag, jobs: j, overheadHours: o / 3600, hours: s / 3600 });
    evals += e;
    seconds += s;
    overheadSeconds += o;
    jobs += j;
  }

  const requested = Math.ceil(evals * (1 + ALLOWANCE)) + sizing.pilotSpend.requested;
  const gpuJobHours = (seconds * (1 + ALLOWANCE)) / 3600 + sizing.pilotSpend.gpuJobHours;

  return {
    jobs,
    overheadHours: overheadSeconds / 3600,
    requested,
    gpuJobHours,
    fitsPlan: requested <= PLAN_EVALUATIONS && gpuJobHours <= PLAN_GPU_JOB_HOURS,
    fitsCeiling: requested <= CEILING_EVALUATIONS && gpuJobHours <= CEILING_GPU_JOB_HOURS,
    perCutoff: per
  };
};

const all = (m: number) => (['C19', 'C21', 'C23', 'C24'] as CutoffKey[]).map((cutoff) => ({ cutoff, maxSize: m }));
const cohort = (m: number) => [
  ...(['C19', 'C21', 'C23'] as CutoffKey[]).map((cutoff) => ({ cutoff, maxSize: m })),
  { cutoff: 'C24' as CutoffKey, maxSize: 5 }
];
const A = { topPerSize: 5000, runnerUps: 1, diagnosticDraws: 256 };
const C = { topPerSize: 5000, runnerUps: 0, diagnosticDraws: 128 };
const none = 'an owner-approved protocol amendment (scope change); current capability and runner';
const variants: Variant[] = [
  { id: 'O1', title: 'Frozen design, Plan A (1,023 subsets, four cutoffs, K = 1, 256 diagnostics)', ...A, maxSize: 5, screened: all(5), chainMaxSize: 5, overhead: 'measured', requires: 'nothing (the frozen design)' },
  { id: 'O2', title: 'Frozen design, Plan C (K = 0, 128 diagnostics)', ...C, maxSize: 5, screened: all(5), chainMaxSize: 5, overhead: 'measured', requires: 'nothing (the frozen ladder)' },
  { id: 'O3', title: 'Plan C with P1 S2 top 1,000 per size (instead of 5,000)', ...C, topPerSize: 1000, maxSize: 5, screened: all(5), chainMaxSize: 5, overhead: 'measured', requires: none },
  { id: 'O4', title: 'Scope ≤ 4 securities (561 subsets) at all four cutoffs; chains for all 561', ...A, maxSize: 4, screened: all(4), chainMaxSize: 4, overhead: 'measured', requires: none },
  { id: 'O5', title: 'Scope ≤ 3 securities (231 subsets) at all four cutoffs; chains for all 231', ...A, maxSize: 3, screened: all(3), chainMaxSize: 3, overhead: 'measured', requires: none },
  { id: 'O6', title: 'C24 full (1,023 subsets); C19/C21/C23 scope ≤ 3 (231-subset chain cohort)', ...A, maxSize: 5, screened: cohort(3), chainMaxSize: 3, overhead: 'measured', requires: none },
  { id: 'O7', title: 'C24 full (1,023 subsets); C19/C21/C23 scope ≤ 4 (561-subset chain cohort)', ...A, maxSize: 5, screened: cohort(4), chainMaxSize: 4, overhead: 'measured', requires: none },
  { id: 'O8', title: 'O4 + the C24 nominal census of the 462 five-security subsets (report-only)', ...A, maxSize: 4, screened: all(4), chainMaxSize: 4, censusOnly: [{ cutoff: 'C24', size: 5 }], overhead: 'measured', requires: none },
  { id: 'O9', title: 'Full census of all 1,023 subsets at all four cutoffs (size 5 nominal only, report-only) + P1/P2/chains for scope ≤ 4', ...A, maxSize: 4, screened: all(4), chainMaxSize: 4, censusOnly: (['C19', 'C21', 'C23', 'C24'] as CutoffKey[]).map((cutoff) => ({ cutoff, size: 5 })), overhead: 'measured', requires: none + ' (counted conservatively: the size-5 census as separate jobs, not inside the 87 round-A cover-door jobs)' },
  { id: 'E2', title: 'Frozen design Plan A on one 11-symbol dataset per cutoff (pools of ≤ 5 books)', ...A, maxSize: 5, screened: all(5), chainMaxSize: 5, overhead: 'single-dataset', requires: 'a NEW GPU capability (pool doors of 6–11 symbols with ≤ 5 books; POOL_MAX_BOOKS = 5 symbols today) and its acceptance phase — not authorized; per-evaluation rates on an 11-symbol dataset are unmeasured' },
  { id: 'E2-C', title: 'E2 with Plan C (K = 0, 128 diagnostics)', ...C, maxSize: 5, screened: all(5), chainMaxSize: 5, overhead: 'single-dataset', requires: 'as E2' }
];

const out = variants.map((v) => {
  const m = Object.fromEntries((['frozen', 'realistic', 'slow25'] as Model[]).map((x) => [x, project(v, x)])) as Record<Model, ReturnType<typeof project>>;

  return {
    id: v.id,
    title: v.title,
    requires: v.requires,
    scope: { screened: v.screened, chainMaxSize: v.chainMaxSize, censusOnly: v.censusOnly ?? [], topPerSize: v.topPerSize, runnerUps: v.runnerUps, diagnosticDraws: v.diagnosticDraws, overhead: v.overhead },
    jobs: m.realistic.jobs,
    overheadHours: { frozen: m.frozen.overheadHours, realistic: m.realistic.overheadHours },
    requested: m.realistic.requested,
    gpuJobHours: { frozen: m.frozen.gpuJobHours, realistic: m.realistic.gpuJobHours, slow25: m.slow25.gpuJobHours },
    fitsPlan: { frozen: m.frozen.fitsPlan, realistic: m.realistic.fitsPlan, slow25: m.slow25.fitsPlan },
    fitsCeiling: { frozen: m.frozen.fitsCeiling, realistic: m.realistic.fitsCeiling, slow25: m.slow25.fitsCeiling },
    perCutoff: { frozen: m.frozen.perCutoff, realistic: m.realistic.perCutoff }
  };
});
const record = {
  kind: 'MSD1-SD04 quantified options (diagnostic; no evaluation; throughput and counts only, no profitability)',
  t: new Date().toISOString(),
  sizing: {
    decision: sizing.decision,
    frozenRuleProjections: sizing.projections.map((p: { plan: string; evaluations: number; gpuJobHours: number }) => ({ plan: p.plan, evaluations: p.evaluations, gpuJobHours: p.gpuJobHours }))
  },
  model: {
    sessions: SESSIONS,
    allowance: ALLOWANCE,
    pilotSpend: sizing.pilotSpend,
    overheadPerDoorMeasured: sizing.overheadPerDoor,
    doorParseSeconds: Object.fromEntries((['D19', 'D21', 'D23', 'D24'] as DoorName[]).map((d) => [d, parse(d)])),
    secondsPerEvaluation: Object.fromEntries(
      (['frozen', 'realistic'] as Model[]).flatMap((x) =>
        (['nominal', 'p1', 'p2'] as Mode[]).flatMap((m) => (['D19', 'D21', 'D23', 'D24'] as DoorName[]).map((d) => [`${x} ${m} ${d}`, spe(x, m, d)]))
      )
    ),
    coverDoors: { 3: doorsFor(3), 4: doorsFor(4), 5: doorsFor(5) },
    e1Check:
      'job sd04-pilot-D19-stop-r2 (events.jsonl): a second official session in the same process (door memoized) reached its attestation 6.31 s after open (16:10:07.749 → 16:10:14.054Z) versus 11.46 s for the first (fresh door parse); the per-job gate of the realistic model at D19 is 11.46 − 4.70 = 6.76 s'
  },
  bounds: { plan: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS }, ceiling: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS } },
  options: out
};

fs.writeFileSync(path.join(sd04Dir, 'analysis', 'options.json'), `${JSON.stringify(record, null, 1)}\n`);
const h = (x: number) => x.toFixed(2);
const f = (b: boolean) => (b ? 'Y' : '-');

console.log('id | jobs | ovh h f/r | requested | h frozen | h realistic | h slow25 | plan f/r/s | ceiling f/r/s');
for (const o of out)
  console.log(
    `${o.id} | ${o.jobs} | ${h(o.overheadHours.frozen)}/${h(o.overheadHours.realistic)} | ${o.requested} | ${h(o.gpuJobHours.frozen)} | ${h(o.gpuJobHours.realistic)} | ${h(o.gpuJobHours.slow25)} | ${f(o.fitsPlan.frozen)}${f(o.fitsPlan.realistic)}${f(o.fitsPlan.slow25)} | ${f(o.fitsCeiling.frozen)}${f(o.fitsCeiling.realistic)}${f(o.fitsCeiling.slow25)}`
  );
console.log('cover doors', record.model.coverDoors, 'door parse s', record.model.doorParseSeconds);
