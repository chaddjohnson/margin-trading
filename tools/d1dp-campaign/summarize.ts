// The campaign's RESULT SUMMARIES (Assignment 3 report; brief §11): reads ONLY sealed records of
// research/d1-downside-protection-campaign (search, rounds, refine plans, qualification, triggers, selections, slices, the
// sequential verdict, the frozen catalog) and writes machine-readable summaries (results/summary/*.json) and Markdown tables
// (reports/A3/*.md). No evaluation, no data door, no decision: it can be rerun at any time and overwrites its outputs.
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/summarize.ts
import fs from 'node:fs';
import path from 'node:path';
import { readJson } from '../../src/d1dp-campaign/records.ts';
import { unionState } from '../../src/d1dp-campaign/lanes.ts';
import type { LaneResult } from '../../src/d1dp-campaign/search.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STUDY = path.join(ROOT, 'research/d1-downside-protection-campaign');
const R = path.join(STUDY, 'results');
const OUT = path.join(R, 'summary');
const MD = path.join(STUDY, 'reports', 'A3');
const ls = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).sort() : []);
const n0 = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : '—');
const pct = (x: number) => `${(100 * x).toFixed(1)} %`;
const fin = (xs: unknown[]) => xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
const write = (name: string, json: unknown, md: string[]) => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(MD, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.json`), `${JSON.stringify(json, null, 1)}\n`);
  fs.writeFileSync(path.join(MD, `${name}.md`), `${md.join('\n')}\n`);
};

// ----- searches: compute, lanes, strata (convergence, diversity, replicate disagreement) -----

interface SearchRec {
  job: string;
  cutoff: string;
  track: string;
  searchKind: string;
  part: string;
  strata: string[];
  replicates: number[];
  lanes: LaneResult[];
  requested: number;
  cap: number;
  compute: { fresh?: number; archiveHits?: number; requested?: number };
  wallSeconds: number;
  provenance: unknown;
}
const searches = ls(path.join(R, 'search')).map((f) => readJson<SearchRec>(path.join(R, 'search', f)));
const laneRow = (s: SearchRec, l: LaneResult) => {
  const fe = l.r3.filter((x) => x.feasible);

  return {
    job: s.job,
    cutoff: s.cutoff,
    track: s.track,
    kind: s.searchKind,
    part: s.part,
    lane: l.key,
    stratum: l.structure,
    replicate: l.replicate,
    requested: l.requested,
    islands: l.islands.length,
    stop: l.extension?.stop ?? '',
    screenPlausible: l.failure?.screenPlausible ?? null,
    classes: Object.keys(l.byClass).length,
    mechanismPatterns: Object.keys(l.counts).filter((k) => k.startsWith('centres ')).length,
    ledgerCentres: l.ledgers.centres,
    ledgerFeasible: l.ledgers.feasible,
    r3Feasible: fe.length,
    bestRobust: fin(fe.map((x) => x.robust)).length ? Math.max(...fin(fe.map((x) => x.robust))) : null,
    bestNet: fin(fe.map((x) => x.net)).length ? Math.max(...fin(fe.map((x) => x.net))) : null,
    lowestP90D1: fin(fe.map((x) => x.p90d1)).length ? Math.min(...fin(fe.map((x) => x.p90d1))) : null,
    shortlist: l.shortlist.length,
    hvGainPer10k: l.islands.map((i) => i.hvGainPer10k)
  };
};
const lanes = searches.flatMap((s) => s.lanes.map((l) => laneRow(s, l)));
const compute = searches.map((s) => ({
  job: s.job,
  cutoff: s.cutoff,
  track: s.track,
  kind: s.searchKind,
  part: s.part,
  lanes: s.lanes.length,
  requested: s.requested,
  cap: s.cap,
  capShare: s.cap ? s.requested / s.cap : null,
  fresh: s.compute.fresh ?? null,
  hits: s.compute.archiveHits ?? null,
  wallSeconds: s.wallSeconds,
  requestedPerSecond: s.wallSeconds ? s.requested / s.wallSeconds : null
}));

// per (cutoff, kind, stratum): union state over all its lanes, replicate disagreement (best feasible robust > 10 % apart)
const strata = new Map<string, { cutoff: string; kind: string; track: string; stratum: string; lanes: LaneResult[] }>();

for (const s of searches)
  for (const l of s.lanes) {
    const k = `${s.cutoff}|${s.searchKind}|${l.structure}`;

    if (!strata.has(k)) strata.set(k, { cutoff: s.cutoff, kind: s.searchKind, track: s.track, stratum: l.structure, lanes: [] });
    strata.get(k)!.lanes.push(l);
  }

const stratumRows = [...strata.values()].map((x) => {
  const u = unionState(x.lanes);
  const best = x.lanes.map((l) => fin(l.r3.filter((f) => f.feasible).map((f) => f.robust))).map((xs) => (xs.length ? Math.max(...xs) : null));
  const bs = fin(best);
  const disagree = bs.length >= 2 ? (Math.max(...bs) - Math.min(...bs)) / Math.max(1, Math.abs(Math.max(...bs))) : null;

  return {
    cutoff: x.cutoff,
    kind: x.kind,
    track: x.track,
    stratum: x.stratum,
    lanes: x.lanes.length,
    replicates: [...new Set(x.lanes.map((l) => l.replicate))].sort(),
    unionPoints: u.points,
    unionHv: u.hv,
    unionBestRobust: Number.isFinite(u.robust) ? u.robust : null,
    unionBestNet: Number.isFinite(u.net) ? u.net : null,
    feasible: u.structures.length > 0,
    bestRobustByLane: best,
    replicateDisagreement: disagree,
    disagreementOver10pct: disagree !== null && disagree > 0.1,
    stops: x.lanes.reduce<Record<string, number>>((a, l) => ((a[l.extension?.stop ?? '?'] = (a[l.extension?.stop ?? '?'] ?? 0) + 1), a), {})
  };
});

write('searches', { compute, strata: stratumRows, lanes }, [
  '# Assignment 3 — searches (sealed search records)',
  '',
  'Requested = archive hits + device evaluations; cap = the jobs’ deterministic lane caps; a cap share near 100 % is budget-bound, not convergence.',
  '',
  '| Job | Lanes | Requested | Cap | Share | Fresh | Hits | Wall s | Req/s |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...compute.map((c) => `| ${c.job} | ${c.lanes} | ${n0(c.requested)} | ${n0(c.cap)} | ${c.capShare === null ? '—' : pct(c.capShare)} | ${n0(c.fresh)} | ${n0(c.hits)} | ${n0(c.wallSeconds)} | ${n0(c.requestedPerSecond)} |`),
  '',
  `Total requested: ${n0(compute.reduce((a, c) => a + c.requested, 0))} over ${compute.reduce((a, c) => a + c.lanes, 0)} lanes.`,
  '',
  '## Strata (union of every lane of the stratum at the cutoff and kind)',
  '',
  '| Cutoff | Kind | Stratum | Lanes | Union points | Union HV | Best robust | Best centre net | Replicate disagreement | Stops |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---|',
  ...stratumRows.map(
    (s) =>
      `| ${s.cutoff} | ${s.kind} | ${s.stratum} | ${s.lanes} | ${s.unionPoints} | ${n0(s.unionHv)} | ${n0(s.unionBestRobust)} | ${n0(s.unionBestNet)} | ${s.replicateDisagreement === null ? '—' : pct(s.replicateDisagreement)}${s.disagreementOver10pct ? ' (> 10 %)' : ''} | ${Object.entries(s.stops).map(([k, v]) => `${v}× ${k.split(' (')[0]}`).join('; ')} |`
  )
]);

// ----- matched control effort (T0 vs each challenger, per stratum and aggregate; brief §3.3) -----

const effort = new Map<string, { cutoff: string; kind: string; track: string; strata: Set<string>; lanes: number; requested: number }>();

for (const s of searches)
  for (const l of s.lanes) {
    const k = `${s.cutoff}|${s.searchKind}|${s.track}`;
    const e = effort.get(k) ?? { cutoff: s.cutoff, kind: s.searchKind, track: s.track, strata: new Set<string>(), lanes: 0, requested: 0 };

    e.strata.add(l.structure);
    e.lanes++;
    e.requested += l.requested;
    effort.set(k, e);
  }

const matching = [...effort.values()].map((e) => ({
  cutoff: e.cutoff,
  kind: e.kind,
  track: e.track,
  strata: e.strata.size,
  lanes: e.lanes,
  requested: e.requested,
  lanesPerStratum: e.lanes / Math.max(1, e.strata.size),
  requestedPerStratum: Math.round(e.requested / Math.max(1, e.strata.size))
}));

write('matching', matching, [
  '# Assignment 3 — matched control effort (T0 four strata ×3 vs each challenger track; actual requested, not caps)',
  '',
  '| Cutoff | Kind | Track | Strata | Lanes | Lanes / stratum | Requested | Requested / stratum |',
  '|---|---|---|---:|---:|---:|---:|---:|',
  ...matching
    .sort((a, b) => (a.cutoff + a.kind + a.track < b.cutoff + b.kind + b.track ? -1 : 1))
    .map((m) => `| ${m.cutoff} | ${m.kind} | ${m.track} | ${m.strata} | ${m.lanes} | ${m.lanesPerStratum.toFixed(1)} | ${n0(m.requested)} | ${n0(m.requestedPerStratum)} |`)
]);

// ----- round decisions -----

const rounds = ls(path.join(R, 'rounds')).map((f) => ({ file: f, ...readJson<{ cutoff: string; stage: string; phase: string; k: number; strata: { stratum: string; fired: boolean; ranPrevious: boolean; trigger: { hypervolume: number; robust: number; net: number; newStructures: string[] } | null }[]; t0: { runs: boolean; part: string | null; reason: string }; jobs: { track: string; part: string; strata: string[]; replicates: number[] }[] }>(path.join(R, 'rounds', f)) }));

write('rounds', rounds.map((r) => ({ ...r, strata: r.strata.filter((s) => s.ranPrevious) })), [
  '# Assignment 3 — replicate-round decisions (sealed)',
  '',
  '| Decision | Eligible strata | Fired | T0 | Jobs |',
  '|---|---:|---|---|---|',
  ...rounds.map((r) => `| ${r.cutoff} ${r.stage} ${r.phase} k=${r.k} | ${r.strata.filter((s) => s.ranPrevious).length} | ${r.strata.filter((s) => s.fired).map((s) => s.stratum).join(', ') || 'none'} | ${r.t0.runs ? `runs ${r.t0.part}` : 'no'} — ${r.t0.reason} | ${r.jobs.map((j) => `${j.track} ${j.part} (${j.strata.length} × ${j.replicates.join(',')})`).join('; ') || '—'} |`)
]);

// ----- qualification, triggers, selections -----

interface QE {
  id: string;
  label: string;
  track: string;
  stratum: string;
  stage: string;
  pick: string;
  qualified16: boolean;
  centre: { net: number; dd: number; books: Record<string, { lots: number; booked: number; principalDays: number; refused: number; granted: number }> };
  selectRobust: number;
  confirmRobust: number;
  d1: { centre: { principalLossLiquidation: number | null; principalLossMarked: number | null; fundedLots: number }; select: { p90: number }; confirm: { p90: number } };
  p0: { gates: Record<string, boolean> };
  mechanisms: string;
  participation: Record<string, string>;
}
const quals = ls(path.join(R, 'qualification')).map((f) => ({ file: f, ...readJson<{ cutoff: string; track: string; part: string; requested: number; evidence: QE[] }>(path.join(R, 'qualification', f)) }));
const triggers = ls(path.join(R, 't7v')).map((f) => readJson<{ cutoff: string; run: boolean; reason: string; preTriggerReference: { id: string; selectRobust: number; confirmP90D1: number } | null; t1v: unknown[]; t1BestSelectP90D1: number | null; firing: string[] }>(path.join(R, 't7v', f)));
const selections = ls(path.join(R, 'selection')).map((f) => readJson<Record<string, unknown> & { cutoff: string }>(path.join(R, 'selection', f)));

write(
  'qualification',
  quals.map((q) => ({
    file: q.file,
    cutoff: q.cutoff,
    track: q.track,
    part: q.part,
    requested: q.requested,
    members: q.evidence.length,
    q16: q.evidence.filter((e) => e.qualified16).length,
    rows: q.evidence.map((e) => ({
      id: e.id,
      label: e.label,
      track: e.track,
      stratum: e.stratum,
      stage: e.stage,
      q16: e.qualified16,
      gates: e.p0?.gates,
      centreNet: e.centre.net,
      centreDd: e.centre.dd,
      selectRobust: e.selectRobust,
      confirmRobust: e.confirmRobust,
      selectP90D1: e.d1.select.p90,
      confirmP90D1: e.d1.confirm.p90,
      centreD1Liq: e.d1.centre.principalLossLiquidation,
      centreD1Marked: e.d1.centre.principalLossMarked,
      fundedD1Lots: e.d1.centre.fundedLots,
      mechanisms: e.mechanisms,
      participation: e.participation,
      books: Object.fromEntries(Object.entries(e.centre.books ?? {}).map(([b, x]) => [b, { lots: x.lots, booked: x.booked, principalDays: x.principalDays, granted: x.granted, refused: x.refused }]))
    }))
  })),
  [
    '# Assignment 3 — qualification (sealed; Q1–Q6 per member; Q7 is applied by the selection against the final T0 reference)',
    '',
    '| Record | Members | Q1–Q6 pass | Requested |',
    '|---|---:|---:|---:|',
    ...quals.map((q) => `| ${q.file} | ${q.evidence.length} | ${q.evidence.filter((e) => e.qualified16).length} | ${n0(q.requested)} |`)
  ]
);

// the T2 (conventional protective stop) view inside T0, and informed vs independent members, from the qualification
const byGroup = (rows: QE[], key: (e: QE) => string) => {
  const out: Record<string, { members: number; q16: number; bestSelectRobust: number | null; lowestSelectP90D1AmongQ16: number | null }> = {};

  for (const e of rows) {
    const o = (out[key(e)] ??= { members: 0, q16: 0, bestSelectRobust: null, lowestSelectP90D1AmongQ16: null });

    o.members++;
    if (e.qualified16) {
      o.q16++;
      o.bestSelectRobust = o.bestSelectRobust === null ? e.selectRobust : Math.max(o.bestSelectRobust, e.selectRobust);
      o.lowestSelectP90D1AmongQ16 = o.lowestSelectP90D1AmongQ16 === null ? e.d1.select.p90 : Math.min(o.lowestSelectP90D1AmongQ16, e.d1.select.p90);
    }
  }
  return out;
};
const views = quals.map((q) => ({
  file: q.file,
  cutoff: q.cutoff,
  track: q.track,
  part: q.part,
  byStratum: byGroup(q.evidence.filter((e) => e.track !== 'control'), (e) => e.stratum),
  byStage: byGroup(q.evidence.filter((e) => e.track !== 'control'), (e) => e.stage)
}));

write('views', views, [
  '# Assignment 3 — qualification views: by stratum (T0: the T2 conventional-stop view = the three stop-bearing strata) and by stage (independent broad / refine vs informed)',
  '',
  '| Record | Group | Members | Q1–Q6 | Best selection robust (Q1–Q6) | Lowest selection p90 D1 (Q1–Q6) |',
  '|---|---|---:|---:|---:|---:|',
  ...views.flatMap((v) => [
    ...Object.entries(v.byStratum).map(([g, x]) => `| ${v.file} | stratum ${g}${v.track === 'T0' && g !== 'T0/r2-neither' ? ' (T2 view)' : ''} | ${x.members} | ${x.q16} | ${n0(x.bestSelectRobust)} | ${n0(x.lowestSelectP90D1AmongQ16)} |`),
    ...Object.entries(v.byStage).map(([g, x]) => `| ${v.file} | stage ${g} | ${x.members} | ${x.q16} | ${n0(x.bestSelectRobust)} | ${n0(x.lowestSelectP90D1AmongQ16)} |`)
  ])
]);

write('triggers', triggers, [
  '# Assignment 3 — T7V triggers (sealed, fold-local)',
  '',
  '| Cutoff | Runs | Pre-trigger T0 reference | T1V eligible / firing | Best Q1–Q7 T1 selection p90 D1 | Reason |',
  '|---|---|---|---|---:|---|',
  ...triggers.map((t) => `| ${t.cutoff} | ${t.run ? '**yes**' : 'no'} | ${t.preTriggerReference ? `\`${t.preTriggerReference.id}\` (robust ${n0(t.preTriggerReference.selectRobust)}, conf. p90 D1 ${n0(t.preTriggerReference.confirmP90D1)})` : 'none'} | ${(t.t1v as { eligible: boolean }[]).filter((x) => x.eligible).length} / ${t.firing.length} | ${n0(t.t1BestSelectP90D1)} | ${t.reason} |`)
]);

type Sel = { cutoff: string; t0Reference: { id: string; selectRobust: number; selectP90D1: number; confirmP90D1: number } | null; t0ReferencePreTrigger: { id: string } | null; nOriginal: { selectRobust: number; selectP90D1: number; confirmP90D1: number; confirmRobust: number }; primaries: Record<string, string | null>; tracks: Record<string, { members: number; qualified16: number; primary: { primary: { id: string; selectRobust: number; selectP90D1: number; confirmP90D1: number; centreNet: number } | null; reason: string; eligible?: number }; sensitivity: Record<string, { primary: { id: string } | null }>; roles: Record<string, { id: string } | null>; pareto: { conventional: string[]; risk: string[] }; material: Record<string, { material: boolean }> }>; trigger: { run: boolean } };

write('selections', selections, [
  '# Assignment 3 — selections (sealed; the precommitted rules, PROTOCOL_R2.md §10)',
  '',
  ...selections.flatMap((s0) => {
    const s = s0 as unknown as Sel;

    return [
      `## ${s.cutoff}`,
      '',
      `T0 reference (final): ${s.t0Reference ? `\`${s.t0Reference.id}\` — selection robust ${n0(s.t0Reference.selectRobust)}, selection p90 D1 ${n0(s.t0Reference.selectP90D1)}, confirmation p90 D1 ${n0(s.t0Reference.confirmP90D1)}` : 'none (no Q1–Q6-qualified T0 member)'}; pre-trigger ${s.t0ReferencePreTrigger?.id ?? 'none'}. N/original: selection robust ${n0(s.nOriginal.selectRobust)}, selection p90 D1 ${n0(s.nOriginal.selectP90D1)}, confirmation p90 D1 ${n0(s.nOriginal.confirmP90D1)}. T7V triggered: ${s.trigger.run ? 'yes' : 'no'}.`,
      '',
      '| Track | Members | Q1–Q6 | Primary (95 %) | Sel. robust | Sel. p90 D1 | Conf. p90 D1 | 90 % band | 100 % band | Material | Pareto conv. / risk |',
      '|---|---:|---:|---|---:|---:|---:|---|---|---:|---|',
      ...Object.entries(s.tracks).map(([t, x]) => {
        const p = x.primary.primary;

        return `| ${t} | ${x.members} | ${x.qualified16} | ${p ? `\`${p.id}\`` : `none — ${x.primary.reason}`} | ${n0(p?.selectRobust)} | ${n0(p?.selectP90D1)} | ${n0(p?.confirmP90D1)} | ${x.sensitivity['90%']?.primary?.id ?? '—'} | ${x.sensitivity['100%']?.primary?.id ?? '—'} | ${Object.values(x.material ?? {}).filter((m) => m.material).length} | ${x.pareto.conventional.length} / ${x.pareto.risk.length} |`;
      }),
      ''
    ];
  })
]);

// ----- slices, sequential, catalog -----

const slices = ls(path.join(R, 'slices')).map((f) => readJson<{ cutoff: string; slice: string[]; rows: { label: string; id: string; roles: string[]; sliceNet: number; sliceDd: number; wholeNet: number; d1: { worstD1PrincipalLossMarked: number | null; worstD1Realized: number | null; d1Lots: number }; neighbourhood: { breachShare: number; medianSliceNet: number } }[] }>(path.join(R, 'slices', f)));

write('slices', slices, [
  '# Assignment 3 — fold slices (sealed; development, retrospective, previously examined history)',
  '',
  ...slices.flatMap((s) => [
    `## ${s.cutoff} → ${s.slice.join(' … ')}`,
    '',
    '| Subject | Roles | Slice net | Slice DD | Worst D1 loss in slice (marked) | Worst realized D1 | D1 lots | Nbhd median slice net | Nbhd breach share |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|',
    ...s.rows.map((r) => `| ${r.label} | ${r.roles.join('; ').slice(0, 160)} | ${n0(r.sliceNet)} | ${n0(r.sliceDd)} | ${n0(r.d1.worstD1PrincipalLossMarked)} | ${n0(r.d1.worstD1Realized)} | ${r.d1.d1Lots} | ${n0(r.neighbourhood.medianSliceNet)} | ${pct(r.neighbourhood.breachShare)} |`),
    ''
  ])
]);

const seqFile = path.join(R, 'sequential.json');

if (fs.existsSync(seqFile)) {
  const seq = readJson<{ procedures: { track: string; verdict: string; label: string; net: number; drawdown: number; ids: (string | null)[]; d1: { sequentialWorstPrincipalLossMarked: number | null }; d1VsT0: { fold: string; difference: number | null }[] }[] }>(seqFile);

  write('sequential', seq, [
    '# Assignment 3 — sequential verdicts (sealed; frozen rule; GPU-observable drawdown)',
    '',
    '| Track | Verdict | Label | Sequential net | Sequential DD | Fold primaries | Sequential worst D1 loss (marked) | D1 vs T0 per fold |',
    '|---|---|---|---:|---:|---|---:|---|',
    ...seq.procedures.map((p) => `| ${p.track} | ${p.verdict} | ${p.label} | ${n0(p.net)} | ${n0(p.drawdown)} | ${p.ids.map((x) => x ?? 'flat').join(' → ')} | ${n0(p.d1.sequentialWorstPrincipalLossMarked)} | ${p.d1VsT0.map((x) => `${x.fold}: ${n0(x.difference)}`).join('; ')} |`)
  ]);
}

const catFile = path.join(STUDY, 'FROZEN_CATALOG.json');

if (fs.existsSync(catFile)) {
  const cat = readJson<{ members: { id: string; label: string; roles: string[]; parameters: { mechanisms: string; cell: string } }[]; ablations: { rows: { of: string; which: string; id: string; equalsCatalogMember: string | null }[] }; counts: unknown }>(catFile);

  write('catalog', { counts: cat.counts, members: cat.members.map((m) => ({ id: m.id, label: m.label, roles: m.roles, mechanisms: m.parameters.mechanisms, cell: m.parameters.cell })), ablations: cat.ablations.rows.map((a) => ({ of: a.of, which: a.which, id: a.id, equals: a.equalsCatalogMember })) }, [
    '# Assignment 3 — the frozen catalog (sealed before any validation)',
    '',
    `Counts: ${JSON.stringify(cat.counts)}`,
    '',
    '| Id | Label | Cell | Mechanisms | Roles |',
    '|---|---|---|---|---|',
    ...cat.members.map((m) => `| \`${m.id}\` | ${m.label} | ${m.parameters.cell} | ${m.parameters.mechanisms} | ${m.roles.join('; ')} |`)
  ]);
}

console.log(JSON.stringify({ searches: searches.length, lanes: lanes.length, rounds: rounds.length, qualification: quals.length, triggers: triggers.length, selections: selections.length, slices: slices.length }));
