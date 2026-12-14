// MSD1-SD04 operational tables (NON-OFFICIAL, report-only; PROTOCOL.md 1.0.0 §14: "throughput, GPU-job versus wall time,
// ledger, storage, archive hashes", real-data reconciliation, comparators like with like). Pure functions from the
// campaign's own append-only logs and sealed summaries to Markdown; `report.ts tables` does the I/O. No evaluation, no
// market data, never an input of any official stage. Fixture-tested in tests/tables_build.test.ts.
import { num, pct, table, usd } from './report_render.ts';

const DASH = '—';
const hours = (s: number) => s / 3600;
const h2 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? DASH : x.toFixed(2));
const h3 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? DASH : x.toFixed(3));
const gib = (b: number) => `${(b / 2 ** 30).toFixed(2)} GiB`;
const ms = (t: string) => Date.parse(t);

// ----- spend: results/ledger.jsonl (one start and one end row per job attempt) -----
export interface LedgerRow {
  t: string;
  kind: 'start' | 'end';
  job: string;
  stage?: string;
  outcome?: string;
  wallSeconds?: number;
  requested?: number;
  fresh?: number;
  hits?: number;
  gateCharge?: number;
  phases?: Record<string, number>;
}
export interface SpendRow {
  group: string;
  starts: number;
  ends: number;
  open: number; // starts without an end (an interrupted attempt)
  jobs: number; // distinct job names
  outcomes: Record<string, number>;
  gpuJobHours: number; // Σ wallSeconds of the end rows (the reprojection's "actual" basis)
  requested: number;
  fresh: number;
  hits: number;
  gateCharge: number;
  phaseHours: Record<string, number>;
  first: string; // first start
  last: string; // last end (or start)
  spanHours: number; // wall clock first start → last end (includes the gaps between jobs)
}
// a campaign job is sd04-<cutoff>-<round>-<superset>; everything else is grouped by its ledger stage
export const groupOfJob = (job: string, stage?: string) => {
  const m = /^sd04-(C\d\d)-([ABC])-/.exec(job);

  return m ? `${m[1]} ${m[2]}` : (stage ?? 'other');
};
const emptySpend = (group: string, t: string): SpendRow => ({
  group,
  starts: 0,
  ends: 0,
  open: 0,
  jobs: 0,
  outcomes: {},
  gpuJobHours: 0,
  requested: 0,
  fresh: 0,
  hits: 0,
  gateCharge: 0,
  phaseHours: {},
  first: t,
  last: t,
  spanHours: 0
});
const addSpend = (acc: SpendRow, r: LedgerRow) => {
  if (ms(r.t) < ms(acc.first)) acc.first = r.t;
  if (ms(r.t) > ms(acc.last)) acc.last = r.t;
  if (r.kind === 'start') {
    acc.starts++;
    return;
  }
  acc.ends++;
  const o = r.outcome ?? 'unknown';

  acc.outcomes[o] = (acc.outcomes[o] ?? 0) + 1;
  acc.gpuJobHours += hours(r.wallSeconds ?? 0);
  acc.requested += r.requested ?? 0;
  acc.fresh += r.fresh ?? 0;
  acc.hits += r.hits ?? 0;
  acc.gateCharge += r.gateCharge ?? 0;
  for (const [k, v] of Object.entries(r.phases ?? {})) acc.phaseHours[k] = (acc.phaseHours[k] ?? 0) + hours(v);
};
export const spendOf = (rows: readonly LedgerRow[]) => {
  const by = new Map<string, SpendRow>();
  const names = new Map<string, Set<string>>();
  const total = emptySpend('total', rows[0]?.t ?? new Date(0).toISOString());
  const totalNames = new Set<string>();

  for (const r of rows) {
    const g = groupOfJob(r.job, r.stage);

    if (!by.has(g)) {
      by.set(g, emptySpend(g, r.t));
      names.set(g, new Set());
    }
    addSpend(by.get(g)!, r);
    addSpend(total, r);
    names.get(g)!.add(r.job);
    totalNames.add(r.job);
  }
  const fin = (s: SpendRow, n: Set<string>) => {
    s.jobs = n.size;
    s.open = s.starts - s.ends;
    s.spanHours = hours((ms(s.last) - ms(s.first)) / 1000);
    return s;
  };
  const groups = [...by.values()].map((s) => fin(s, names.get(s.group)!)).sort((a, b) => ms(a.first) - ms(b.first));

  return { groups, total: fin(total, totalNames) };
};

// ----- reprojections: results/plan/reprojections.jsonl -----
export interface ReprojRow {
  t: string;
  amendment?: string;
  where: { cutoff?: string; round?: string; note?: string } | string;
  actual?: { requested: number; gpuJobHours: number; jobs: number };
  drift?: { jobs: number; evaluation: number; overhead: number };
  projected: { evaluations: number; gpuJobHours: number };
  bounds?: { evaluations: number; gpuJobHours: number };
  ceilings?: { evaluations: number; gpuJobHours: number };
  fits: boolean;
}
const noteOf = (r: ReprojRow) => (typeof r.where === 'string' ? r.where : (r.where.note ?? ''));
const whereOf = (r: ReprojRow) =>
  typeof r.where === 'string' ? r.where : [r.where.cutoff, r.where.round, r.where.note].filter(Boolean).join(' · ');
export const isDriftCheck = (r: ReprojRow) => /^drift check/.test(noteOf(r));
export const reprojOf = (rows: readonly ReprojRow[], amendment = 'AM4') => {
  const am = rows.filter((r) => (r.amendment ?? amendment) === amendment);
  const drift = am.filter(isDriftCheck);
  const hs = drift.map((r) => r.projected.gpuJobHours);

  return {
    milestones: am.filter((r) => !isDriftCheck(r)),
    drift: {
      count: drift.length,
      minHours: hs.length ? Math.min(...hs) : null,
      maxHours: hs.length ? Math.max(...hs) : null,
      notFitting: drift.filter((r) => !r.fits).length
    },
    last: am.at(-1) ?? null,
    earlier: rows.length - am.length
  };
};

// ----- reconciliation: the two CPU ledgers and the sealed summaries -----
export interface CpuRow {
  t: string;
  check?: string; // R1a | R1b | R2 | export (results/recon/cpu-ledger.jsonl)
  fold?: string; // a fold replay file (results/replay/cpu-ledger.jsonl)
  cutoff?: string;
  file?: string;
  subjects?: number;
  engineRuns?: number;
  seconds?: number;
  blocked?: number;
  ok?: boolean;
}
export interface FoldSummary {
  fold: string;
  subjects: number;
  engineRuns: number;
  reconciled?: number;
  blocked?: number | readonly unknown[]; // the sealed fold summaries hold the list of blocked subjects
  semanticsFailures?: number;
}
const countOf = (x: number | readonly unknown[] | undefined) => (Array.isArray(x) ? x.length : (x as number | undefined));
export interface CheckRecord {
  file: string;
  sha256: string;
  check: string; // R1a | R1b | R2 | export
  cutoff: string;
  subjects: number;
  engineRuns?: number;
  ok: boolean;
  fieldsCompared?: number;
  fieldsBitIdentical?: number;
  maxDollarDelta?: number;
}
export const reconOf = (x: { recon: readonly CpuRow[]; replay: readonly CpuRow[]; folds: readonly FoldSummary[]; records: readonly CheckRecord[]; cap: number }) => {
  const checks = x.recon.filter((r) => r.check);
  // the cap's accounting (export_replay.ts subjectsUsed): every fold summary's subjects + every checkpoint row's subjects
  // (R2 re-reads one replayed file: counted again, conservatively) + the export replay
  const foldSubjects = x.folds.reduce((a, f) => a + f.subjects, 0);
  const checkSubjects = checks.reduce((a, r) => a + (r.subjects ?? 0), 0);
  const engineRuns =
    checks.reduce((a, r) => a + (r.engineRuns ?? 0), 0) + x.replay.reduce((a, r) => a + (r.engineRuns ?? 0), 0);
  const seconds = [...checks, ...x.replay].reduce((a, r) => a + (r.seconds ?? 0), 0);
  const replayFiles = new Map<string, { files: number; subjects: number; engineRuns: number; seconds: number; blocked: number }>();

  for (const r of x.replay) {
    const k = r.fold ?? '?';
    const a = replayFiles.get(k) ?? { files: 0, subjects: 0, engineRuns: 0, seconds: 0, blocked: 0 };

    a.files++;
    a.subjects += r.subjects ?? 0;
    a.engineRuns += r.engineRuns ?? 0;
    a.seconds += r.seconds ?? 0;
    a.blocked += r.blocked ?? 0;
    replayFiles.set(k, a);
  }
  const problems: string[] = [];

  for (const f of x.folds) {
    const a = replayFiles.get(f.fold);

    if (a && a.subjects !== f.subjects) problems.push(`fold ${f.fold}: ledger subjects ${a.subjects} ≠ sealed summary ${f.subjects}`);
  }
  for (const r of x.records) if (!r.ok) problems.push(`${r.check} ${r.cutoff}: not ok (${r.file})`);
  for (const r of checks) if (r.ok === false) problems.push(`${r.check} ${r.cutoff ?? ''}: ledger row not ok`);
  return {
    checks,
    records: x.records,
    folds: x.folds,
    replayFiles: [...replayFiles.entries()].map(([fold, a]) => ({ fold, ...a })),
    capUsed: foldSubjects + checkSubjects,
    // PROTOCOL-1.2.0 "Budget": R2 counted once (the fold replay reuses its sealed per-door file)
    capUsedProtocol: foldSubjects + checks.filter((r) => r.check !== 'R2').reduce((a, r) => a + (r.subjects ?? 0), 0),
    cap: x.cap,
    engineRuns,
    cpuHours: hours(seconds),
    problems
  };
};

// ----- storage: storage/JOB_ACTIONS.jsonl, storage/DATASET_ACTIONS.jsonl, the controller's free-space measures -----
export interface ZstdRow {
  t: string;
  action: string;
  job: string;
  bytes?: number;
  zstBytes?: number;
}
export interface DatasetRow {
  t: string;
  action: string;
  door?: string;
  bytes?: number;
}
export interface FreeRow {
  t: string;
  step: string;
  freeBytes: number;
  cacheBytes?: number;
}
export const storageOf = (x: { jobs: readonly ZstdRow[]; datasets: readonly DatasetRow[]; free: readonly FreeRow[] }) => {
  const zs = new Map<string, { archives: number; bytes: number; zstBytes: number }>();

  for (const r of x.jobs.filter((r) => r.action === 'zstd')) {
    const g = groupOfJob(r.job, /pilot|am3t/.test(r.job) ? 'pilot' : 'other');
    const a = zs.get(g) ?? { archives: 0, bytes: 0, zstBytes: 0 };

    a.archives++;
    a.bytes += r.bytes ?? 0;
    a.zstBytes += r.zstBytes ?? 0;
    zs.set(g, a);
  }
  const ds = new Map<string, { files: number; bytes: number }>();

  for (const r of x.datasets) {
    const k = `${r.action}${r.door ? ` ${r.door}` : ''}`;
    const a = ds.get(k) ?? { files: 0, bytes: 0 };

    a.files++;
    a.bytes += r.bytes ?? 0;
    ds.set(k, a);
  }
  const fb = x.free.map((r) => r.freeBytes);

  return {
    archives: [...zs.entries()].map(([group, a]) => ({ group, ...a })),
    archiveTotal: [...zs.values()].reduce((a, b) => ({ archives: a.archives + b.archives, bytes: a.bytes + b.bytes, zstBytes: a.zstBytes + b.zstBytes }), { archives: 0, bytes: 0, zstBytes: 0 }),
    datasets: [...ds.entries()].map(([action, a]) => ({ action, ...a })),
    free: { measures: fb.length, min: fb.length ? Math.min(...fb) : null, last: x.free.at(-1) ?? null }
  };
};

// ----- comparators (report-only, like with like) -----
export interface ComparatorRow {
  label: string;
  basis: string; // what the figure is: e.g. "nominal marked net, development 2016-01-04 → 2024-12-31 (continuous run)"
  net: number | null;
  markedDd: number | null;
  bankedDd?: number | null;
  principalLoss?: number | null;
  robust?: number | null; // only under the same instrument as the other robust figures in the table
  lots?: number | null;
  source: string;
}

// ----- rendering -----
const outcomes = (o: Record<string, number>) =>
  Object.entries(o)
    .map(([k, v]) => `${k.length > 40 ? `${k.slice(0, 40)}…` : k} ×${v}`)
    .join('; ');
export const renderSpend = (s: ReturnType<typeof spendOf>) => {
  const row = (g: SpendRow) => [
    g.group,
    num(g.jobs),
    num(g.ends),
    num(g.open),
    h3(g.gpuJobHours),
    h2(g.spanHours),
    num(g.requested),
    num(g.fresh),
    num(g.hits),
    num(g.gateCharge),
    h3(g.phaseHours.session),
    h3(g.phaseHours.body),
    outcomes(g.outcomes)
  ];

  return table(
    [
      ['Group', 'l'],
      ['Jobs', 'r'],
      ['Attempts ended', 'r'],
      ['Open', 'r'],
      ['GPU-job h', 'r'],
      ['Ledger span h', 'r'],
      ['Requested', 'r'],
      ['Fresh', 'r'],
      ['Hits', 'r'],
      ['Gate charge', 'r'],
      ['Session h', 'r'],
      ['Body h', 'r'],
      ['Outcomes', 'l']
    ],
    [...s.groups.map(row), row(s.total)]
  );
};
export const renderReproj = (r: ReturnType<typeof reprojOf>) => [
  ...table(
    [
      ['Time (UTC)', 'l'],
      ['Where', 'l'],
      ['Actual GPU-job h', 'r'],
      ['Actual requested', 'r'],
      ['Drift eval', 'r'],
      ['Drift overhead', 'r'],
      ['Projected h', 'r'],
      ['Projected evaluations', 'r'],
      ['Bounds', 'l'],
      ['Ceilings', 'l'],
      ['Fits', 'l']
    ],
    r.milestones.map((m) => [
      m.t.slice(0, 19),
      whereOf(m),
      h3(m.actual?.gpuJobHours),
      num(m.actual?.requested),
      h3(m.drift?.evaluation),
      h3(m.drift?.overhead),
      h2(m.projected.gpuJobHours),
      num(m.projected.evaluations),
      m.bounds ? `${m.bounds.gpuJobHours} h / ${num(m.bounds.evaluations)}` : DASH,
      m.ceilings ? `${m.ceilings.gpuJobHours} h / ${num(m.ceilings.evaluations)}` : DASH,
      m.fits ? 'yes' : '**no**'
    ])
  ),
  '',
  `Drift checks (every 25 jobs, not listed): ${r.drift.count}, projected ${h2(r.drift.minHours)}–${h2(r.drift.maxHours)} GPU-job h, ${r.drift.notFitting} not fitting. Rows of earlier amendments (not listed): ${r.earlier}.`
];
export const renderRecon = (r: ReturnType<typeof reconOf>) => [
  ...table(
    [
      ['Check', 'l'],
      ['Cutoff', 'l'],
      ['Record', 'l'],
      ['Subjects', 'r'],
      ['Engine runs', 'r'],
      ['Fields compared', 'r'],
      ['Bit-identical', 'r'],
      ['Max $ delta', 'r'],
      ['OK', 'l']
    ],
    r.records.map((c) => [
      c.check,
      c.cutoff,
      `\`${c.file}\` (\`${c.sha256.slice(0, 16)}…\`)`,
      num(c.subjects),
      num(c.engineRuns),
      num(c.fieldsCompared),
      num(c.fieldsBitIdentical),
      c.maxDollarDelta === undefined ? DASH : `$${c.maxDollarDelta.toFixed(2)}`,
      c.ok ? 'yes' : '**no**'
    ])
  ),
  '',
  ...table(
    [
      ['Fold replay', 'l'],
      ['Files', 'r'],
      ['Subjects (ledger)', 'r'],
      ['Subjects (sealed summary)', 'r'],
      ['Engine runs', 'r'],
      ['Reconciled', 'r'],
      ['Blocked', 'r'],
      ['Semantics failures', 'r'],
      ['CPU h', 'r']
    ],
    r.folds.map((f) => {
      const a = r.replayFiles.find((x) => x.fold === f.fold);

      return [f.fold, num(a?.files), num(a?.subjects), num(f.subjects), num(f.engineRuns), num(f.reconciled), num(countOf(f.blocked)), num(f.semanticsFailures), h3(a ? hours(a.seconds) : null)];
    })
  ),
  '',
  `CPU subjects against the cap: ${num(r.capUsedProtocol)} of ${num(r.cap)} as PROTOCOL-1.2.0 counts them (fold summaries + checkpoint rows, R2 once: it re-reads one sealed fold-replay file); the tools’ own guard counts R2 again, conservatively: ${num(r.capUsed)}. Engine runs: ${num(r.engineRuns)}; CPU time ${h2(r.cpuHours)} h.${r.problems.length ? ` **Problems:** ${r.problems.join('; ')}.` : ' No problems.'}`
];
export const renderStorage = (s: ReturnType<typeof storageOf>) => [
  ...table(
    [
      ['Archives (zstd)', 'l'],
      ['Count', 'r'],
      ['SQLite', 'r'],
      ['zstd', 'r'],
      ['Ratio', 'r']
    ],
    [...s.archives.map((a) => ({ ...a })), { group: 'total', ...s.archiveTotal }].map((a) => [
      a.group,
      num(a.archives),
      gib(a.bytes),
      gib(a.zstBytes),
      a.zstBytes > 0 ? `${(a.bytes / a.zstBytes).toFixed(1)}×` : DASH
    ])
  ),
  '',
  ...table(
    [
      ['Dataset action', 'l'],
      ['Files', 'r'],
      ['Bytes', 'r']
    ],
    s.datasets.map((d) => [d.action, num(d.files), gib(d.bytes)])
  ),
  '',
  `Free space (controller measures): ${num(s.free.measures)} measures, minimum ${s.free.min === null ? DASH : gib(s.free.min)}, last ${s.free.last ? `${gib(s.free.last.freeBytes)} at ${s.free.last.t} (${s.free.last.step})` : DASH}.`
];
export const renderComparators = (rows: readonly ComparatorRow[]) =>
  table(
    [
      ['Comparator', 'l'],
      ['Basis', 'l'],
      ['Net', 'r'],
      ['Marked DD', 'r'],
      ['Banked DD', 'r'],
      ['Principal loss', 'r'],
      ['Robust', 'r'],
      ['Lots', 'r'],
      ['Source', 'l']
    ],
    rows.map((r) => [r.label, r.basis, usd(r.net), usd(r.markedDd), usd(r.bankedDd), usd(r.principalLoss), usd(r.robust), num(r.lots), r.source])
  );

// ----- chains and fold stability (from the rankings document, analysis.ts final) -----
type Q = { n: number; min: number | null; p10: number | null; p50: number | null; p90: number | null; max: number | null };
export interface ChainsView {
  counts: Record<string, number>;
  legacy: Record<string, { count: number; net: Q; markedDd: Q }>;
  flat: Record<string, { count: number; net: Q; markedDd: Q }>;
  bySize: Record<string, Record<string, number>>;
  within35: number;
  continuousBankedDdOver25k: number;
  attribution: { fold: string; slice: string | undefined; chains: number; negative: number; sliceNet: Q; sliceDd: Q; maxDdHere: number; bankedDdOver25k: number; principalLossOver25k: number }[];
}
export interface StabilityView {
  from: string;
  to: string;
  bothSelected: number;
  robustSpearman: number | null;
  sameMembers: number;
}
const q3 = (q: Q) => (q.n ? `${usd(q.p10)} / ${usd(q.p50)} / ${usd(q.p90)}` : DASH);
export const renderChains = (c: ChainsView, stability: readonly StabilityView[]) => {
  const statuses = Object.keys(c.legacy);

  return [
    `Chain counts (sealed chains record): ${Object.entries(c.counts)
      .map(([k, v]) => `${k} ${num(v)}`)
      .join(', ')}. Complete legacy chains within the $35,000 marked-DD line: ${num(c.within35)}; with a continuous banked DD above $25,000: ${num(c.continuousBankedDdOver25k)}.`,
    '',
    ...table(
      [
        ['Label', 'l'],
        ['Legacy chains', 'r'],
        ['Legacy net P10 / P50 / P90', 'r'],
        ['Legacy marked DD P10 / P50 / P90', 'r'],
        ['Flat chains', 'r'],
        ['Flat net P10 / P50 / P90', 'r'],
        ['Flat marked DD P10 / P50 / P90', 'r']
      ],
      statuses.map((s) => [s, num(c.legacy[s]!.count), q3(c.legacy[s]!.net), q3(c.legacy[s]!.markedDd), num(c.flat[s]?.count), c.flat[s] ? q3(c.flat[s].net) : DASH, c.flat[s] ? q3(c.flat[s].markedDd) : DASH])
    ),
    '',
    ...table(
      [['Size', 'r'], ...statuses.map((s) => [s, 'r'] as const)],
      Object.entries(c.bySize).map(([k, v]) => [k, ...statuses.map((s) => num(v[s] ?? 0))])
    ),
    '',
    ...table(
      [
        ['Fold', 'l'],
        ['Slice', 'l'],
        ['Complete chains', 'r'],
        ['Negative slice', 'r'],
        ['Slice net P10 / P50 / P90', 'r'],
        ['Slice marked DD P10 / P50 / P90', 'r'],
        ['Chain max DD here', 'r'],
        ['Banked DD > $25k', 'r'],
        ['Principal loss > $25k', 'r']
      ],
      c.attribution.map((a) => [a.fold, a.slice ?? DASH, num(a.chains), num(a.negative), q3(a.sliceNet), q3(a.sliceDd), num(a.maxDdHere), num(a.bankedDdOver25k), num(a.principalLossOver25k)])
    ),
    '',
    ...table(
      [
        ['Fold step', 'l'],
        ['Selected at both', 'r'],
        ['Spearman of robust net', 'r'],
        ['Identical members', 'r']
      ],
      stability.map((s) => [`${s.from} → ${s.to}`, num(s.bothSelected), s.robustSpearman === null ? DASH : s.robustSpearman.toFixed(3), `${num(s.sameMembers)}${s.bothSelected ? ` (${pct(s.sameMembers / s.bothSelected, 0)})` : ''}`])
    )
  ];
};

// ----- controller steps: evidence/am4/campaign-status.jsonl (start/end pairs; every controller run, stops included) -----
export interface StatusRow {
  t: string;
  step: string;
  state: string;
  exit?: number;
}
export interface StepRow {
  step: string;
  attempts: number; // start rows
  ended: number;
  wallHours: number; // Σ (end − start) over the paired attempts
  exits: Record<string, number>;
  first: string;
}
// the round steps' GPU-job hours (spend group "C19 A") against the controller's wall time of "A C19" (+ "A1 C19", "B1 C19")
export const roundGroupOfStep = (step: string) => {
  const m = /^([ABC])1?\+? (C\d\d)\b/.exec(step);

  return m ? `${m[2]} ${m[1]}` : null;
};
export const stepsOf = (rows: readonly StatusRow[]) => {
  const by = new Map<string, StepRow>();
  const open = new Map<string, string>();

  for (const r of rows) {
    if (r.state !== 'start' && r.state !== 'end') continue;
    const s = by.get(r.step) ?? { step: r.step, attempts: 0, ended: 0, wallHours: 0, exits: {}, first: r.t };

    by.set(r.step, s);
    if (r.state === 'start') {
      s.attempts++;
      open.set(r.step, r.t);
    } else {
      const t0 = open.get(r.step);

      s.ended++;
      if (t0) s.wallHours += hours((ms(r.t) - ms(t0)) / 1000);
      open.delete(r.step);
      const e = String(r.exit ?? '?');

      s.exits[e] = (s.exits[e] ?? 0) + 1;
    }
  }
  return [...by.values()].sort((a, b) => ms(a.first) - ms(b.first));
};
export const renderSteps = (steps: readonly StepRow[], spend: ReturnType<typeof spendOf>) => {
  const roundWall = new Map<string, number>();

  for (const s of steps) {
    const g = roundGroupOfStep(s.step);

    if (g) roundWall.set(g, (roundWall.get(g) ?? 0) + s.wallHours);
  }
  return [
    ...table(
      [
        ['Controller step', 'l'],
        ['Attempts', 'r'],
        ['Ended', 'r'],
        ['Wall h', 'r'],
        ['Exits', 'l']
      ],
      steps.map((s) => [
        s.step,
        num(s.attempts),
        num(s.ended),
        h3(s.wallHours),
        Object.entries(s.exits)
          .map(([k, v]) => `${k}×${v}`)
          .join(' ')
      ])
    ),
    '',
    ...table(
      [
        ['Round', 'l'],
        ['GPU-job h', 'r'],
        ['Controller wall h', 'r'],
        ['GPU-job share of wall', 'r']
      ],
      spend.groups
        .filter((g) => roundWall.has(g.group))
        .map((g) => [g.group, h3(g.gpuJobHours), h3(roundWall.get(g.group)!), pct(g.gpuJobHours / roundWall.get(g.group)!, 0)])
    )
  ];
};

// ----- leader and representative detail (C24 P2 records of the sealed rounds B/C; the sealed chains) -----

export interface P2Detail {
  key: string;
  subset: string;
  centre: {
    net: number;
    dd: number;
    envelope: { bankedDdLiquidation: number; principalLossLiquidation: number };
    lots: number;
    wins: number;
    losses: number;
    interest: number;
    costs: number;
    sessionsHeld: number;
    sessions: number;
    years: Record<string, number>;
    topEpisodeShare: number | null;
  };
  stress: Record<string, { net: number; dd: number }>;
  participation: Record<
    string,
    {
      lots: number;
      bookedShareOfPooledBooked: number | null;
      principalDaysShare: number | null;
      decisions: number;
      granted: number;
      refused: number;
      wins: number;
      losses: number;
      status: string;
    }
  >;
  detailLots: readonly { book: string; net: number; mae: number; reason: string; days: number }[];
}
interface ChainPart {
  fold: string;
  sliceNet: number;
  sliceDd: number;
  slicePrincipalLossLiq?: number;
  sliceBankedDdLiq?: number;
}
interface ChainSide {
  status: string;
  net: number | null;
  markedDd: number | null;
  charges?: number;
  continuousBankedDdLiq?: number | null;
  within35?: boolean;
  parts: readonly ChainPart[];
}
export interface LeaderRow {
  rank: number;
  subset: string;
  size: number;
  status: string;
  selected: { key: string } | null;
  trades?: { capExits?: number; reentryAfterCap?: { count: number; reentered: number; medianGapDays: number | null } } | null;
  chain?: { legacy: ChainSide; flat: ChainSide } | null;
}
export interface LeaderPick {
  key: string;
  subset: string;
  why: string[];
  capExits?: number;
  reentry?: { count: number; reentered: number; medianGapDays: number | null };
}

// the predeclared report set (report-only): the cutoff's role holders, the top 10 overall, every strict and every
// legacy-only chain subset's C24 selection, then the first of each size; one entry per centre, reasons joined
export const leaderPicksOf = (rows: readonly LeaderRow[], roles: Readonly<Record<string, { key: string; subset: string } | null | undefined>>) => {
  const m = new Map<string, LeaderPick>();
  const add = (key: string, subset: string, why: string, r?: LeaderRow) => {
    const p = m.get(key) ?? { key, subset, why: [] };

    if (r?.trades) {
      p.capExits = r.trades.capExits;
      p.reentry = r.trades.reentryAfterCap ?? undefined;
    }
    if (!p.why.includes(why)) p.why.push(why);
    m.set(key, p);
  };
  const bySel = new Map(rows.filter((r) => r.selected).map((r) => [r.selected!.key, r]));

  for (const [role, e] of Object.entries(roles)) if (e) add(e.key, e.subset, role, bySel.get(e.key));
  for (const r of rows.filter((x) => x.selected).slice(0, 10)) add(r.selected!.key, r.subset, `top 10 (#${r.rank})`, r);
  for (const r of rows) if (r.selected && r.chain?.legacy.status === 'strict') add(r.selected.key, r.subset, 'strict chain', r);
  for (const r of rows) if (r.selected && r.chain?.legacy.status === 'legacy') add(r.selected.key, r.subset, 'legacy-only chain', r);
  for (let k = 1; k <= 5; k++) {
    const r = rows.find((x) => x.selected && x.size === k);

    if (r) add(r.selected!.key, r.subset, `best of size ${k}`, r);
  }
  return [...m.values()];
};

const STRESS_ORDER = ['cost 0 bps', 'cost 2 bps', 'cost 10 bps', 'cost 20 bps', 'interest 14%', 'stop slippage +10 bps', 'stop slippage +25 bps', 'next-open stops'];
const median = (xs: readonly number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);

  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
};
const nd = (a: number | null | undefined, b: number | null | undefined) => `${usd(a)} / ${usd(b)}`;

export const renderLeaders = (picks: readonly LeaderPick[], details: ReadonlyMap<string, P2Detail>, rows: readonly LeaderRow[]) => {
  const ps = picks.filter((p) => details.has(p.key));
  const missing = picks.filter((p) => !details.has(p.key)).map((p) => p.key);
  const D = (p: LeaderPick) => details.get(p.key)!;
  const years = [...new Set(ps.flatMap((p) => Object.keys(D(p).centre.years)))].sort();
  const L: string[] = [
    `Leader set (predeclared report rule, \`leaderPicksOf\`): the C24 role holders, the top 10 overall, the C24 selection of every strict and every legacy-only chain subset, the best of each size — ${num(ps.length)} centres. Figures are the C24 P2 centre records (development 2016-01-04 → 2024-12-31, in-sample, nominal; continuous run on the D24 door) unless labelled otherwise; never validation.`,
    ''
  ];

  if (missing.length) L.push(`**Missing P2 records:** ${missing.join(', ')}.`, '');
  L.push(
    '### Economics (centre)',
    '',
    ...table(
      [['Centre (key)', 'l'], ['Why', 'l'], ['Net', 'r'], ['Interest charged', 'r'], ['Trading costs', 'r'], ['Marked DD', 'r'], ['Principal loss (liq.)', 'r'], ['Banked DD (liq.)', 'r'], ['Lots (W / L)', 'r'], ['Held / sessions', 'r'], ['Occupancy', 'r'], ['Net / held session', 'r'], ['Top episode share', 'r']],
      ps.map((p) => {
        const c = D(p).centre;

        return [`\`${p.key}\``, p.why.join('; '), usd(c.net), usd(c.interest), usd(c.costs), usd(c.dd), usd(c.envelope.principalLossLiquidation), usd(c.envelope.bankedDdLiquidation), `${num(c.lots)} (${num(c.wins)} / ${num(c.losses)})`, `${num(c.sessionsHeld)} / ${num(c.sessions)}`, pct(c.sessionsHeld / c.sessions), c.sessionsHeld ? usd(c.net / c.sessionsHeld) : DASH, pct(c.topEpisodeShare)];
      })
    ),
    '',
    '### Stresses (net / marked DD; the SD03 set; only cost 10 bps is a gate, Q5)',
    '',
    ...table(
      [['Centre (key)', 'l'], ...STRESS_ORDER.map((s) => [s, 'r'] as const)],
      ps.map((p) => [`\`${p.key}\``, ...STRESS_ORDER.map((s) => (D(p).stress[s] ? nd(D(p).stress[s]!.net, D(p).stress[s]!.dd) : DASH))])
    ),
    '',
    '### Annual marked net (calendar-year change of the daily marked equity) and concentration',
    '',
    ...table(
      [['Centre (key)', 'l'], ...years.map((y) => [y, 'r'] as const), ['Best year share', 'r'], ['Negative years', 'r']],
      ps.map((p) => {
        const y = D(p).centre.years;
        const vals = years.map((k) => y[k] ?? 0);
        const net = D(p).centre.net;

        return [`\`${p.key}\``, ...years.map((k) => usd(y[k] ?? null)), net > 0 ? pct(Math.max(...vals) / net) : DASH, num(vals.filter((v) => v < 0).length)];
      })
    ),
    '',
    '### Per-book contribution and contention (shares of the pooled booked net and of principal-days; refused = signals the shared capital could not fund)',
    '',
    ...table(
      [['Centre (key)', 'l'], ['Book', 'l'], ['Status', 'l'], ['Lots', 'r'], ['W / L', 'r'], ['Booked share', 'r'], ['Principal-days share', 'r'], ['Decisions', 'r'], ['Granted', 'r'], ['Refused', 'r'], ['Cap exits', 'r'], ['Worst MAE', 'r']],
      ps.flatMap((p) =>
        Object.entries(D(p).participation).map(([b, v]) => {
          const lots = D(p).detailLots.filter((l) => l.book === b);

          return [`\`${p.key}\``, b, v.status, num(v.lots), `${num(v.wins)} / ${num(v.losses)}`, pct(v.bookedShareOfPooledBooked), pct(v.principalDaysShare), num(v.decisions), num(v.granted), num(v.refused), num(lots.filter((l) => l.reason === 'unconditional maximum hold').length), lots.length ? usd(Math.min(...lots.map((l) => l.mae))) : DASH];
        })
      )
    ),
    '',
    '### Holds, adverse excursion and exits (detail lots; hold in calendar days)',
    '',
    ...table(
      [['Centre (key)', 'l'], ['Lots', 'r'], ['Median / mean / max hold (cal. d)', 'r'], ['Median MAE', 'r'], ['Worst MAE', 'r'], ['Worst lot', 'r'], ['Cap exits', 'r'], ['Re-entered after cap (median gap, cal. d)', 'r'], ['Exits by reason', 'l']],
      ps.map((p) => {
        const ls = D(p).detailLots;
        const days = ls.map((l) => l.days);
        const reasons = new Map<string, number>();

        for (const l of ls) reasons.set(l.reason, (reasons.get(l.reason) ?? 0) + 1);
        return [
          `\`${p.key}\``,
          num(ls.length),
          ls.length ? `${median(days)!.toFixed(1)} / ${(days.reduce((a, b) => a + b, 0) / days.length).toFixed(1)} / ${Math.max(...days)}` : DASH,
          usd(median(ls.map((l) => l.mae))),
          ls.length ? usd(Math.min(...ls.map((l) => l.mae))) : DASH,
          ls.length ? usd(Math.min(...ls.map((l) => l.net))) : DASH,
          num(p.capExits),
          p.reentry ? `${num(p.reentry.reentered)} of ${num(p.reentry.count)} (${p.reentry.medianGapDays ?? DASH})` : DASH,
          [...reasons.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ×${v}`).join('; ')
        ];
      })
    ),
    ''
  );

  const chained = rows.filter((r) => r.chain && (r.chain.legacy.status === 'strict' || r.chain.legacy.status === 'legacy'));

  L.push(
    '### Supported chains slice by slice (C19 → 2020–2021, C21 → 2022–2023, C23 → 2024; legacy rows, flat start alongside)',
    '',
    ...table(
      [['Subset', 'l'], ['Label (legacy / flat)', 'l'], ['Fold', 'l'], ['Slice net', 'r'], ['Slice marked DD', 'r'], ['Slice principal loss (liq.)', 'r'], ['Slice banked DD (liq., reset)', 'r'], ['Flat slice net / DD', 'r']],
      chained.flatMap((r) =>
        r.chain!.legacy.parts.map((p, i) => {
          const f = r.chain!.flat.parts[i];

          return [r.subset, `${r.chain!.legacy.status} / ${r.chain!.flat.status}`, p.fold, usd(p.sliceNet), usd(p.sliceDd), usd(p.slicePrincipalLossLiq), usd(p.sliceBankedDdLiq), f ? nd(f.sliceNet, f.sliceDd) : DASH];
        })
      )
    ),
    '',
    ...table(
      [['Subset', 'l'], ['Overall #', 'r'], ['Legacy chain net / marked DD', 'r'], ['Flat chain net / marked DD', 'r'], ['Switch charges', 'r'], ['Continuous banked DD (report-only)', 'r'], ['Within $35k', 'l']],
      chained.map((r) => [r.subset, num(r.rank), nd(r.chain!.legacy.net, r.chain!.legacy.markedDd), nd(r.chain!.flat.net, r.chain!.flat.markedDd), usd(r.chain!.legacy.charges), usd(r.chain!.legacy.continuousBankedDdLiq), r.chain!.legacy.within35 ? 'yes' : 'no'])
    ),
    ''
  );
  return L;
};
