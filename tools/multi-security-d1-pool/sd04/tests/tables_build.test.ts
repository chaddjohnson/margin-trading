// MSD1-SD04 operational tables fixtures (tools/multi-security-d1-pool/sd04/tables_build.ts): spend grouping from the job
// ledger, reprojection milestones, the CPU-cap accounting and its consistency checks, storage aggregation, comparators,
// the leader set and its detail tables.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type LeaderRow,
  type LedgerRow,
  type P2Detail,
  type ReprojRow,
  groupOfJob,
  leaderPicksOf,
  renderLeaders,
  reconOf,
  renderComparators,
  renderRecon,
  renderReproj,
  renderSpend,
  renderStorage,
  reprojOf,
  spendOf,
  storageOf
} from '../tables_build.ts';

const ledger: LedgerRow[] = [
  { t: '2026-12-12T16:00:00.000Z', kind: 'start', job: 'sd04-pilot-D19', stage: 'pilot' },
  { t: '2026-12-12T16:00:36.000Z', kind: 'end', job: 'sd04-pilot-D19', stage: 'pilot', outcome: 'complete', wallSeconds: 36, requested: 100, fresh: 96, hits: 4, gateCharge: 29 },
  { t: '2026-12-13T06:00:00.000Z', kind: 'start', job: 'sd04-C19-A-DE_GDX', stage: 'A' },
  { t: '2026-12-13T06:00:36.000Z', kind: 'end', job: 'sd04-C19-A-DE_GDX', stage: 'A', outcome: 'complete', wallSeconds: 36, requested: 200, fresh: 200, hits: 0, gateCharge: 29, phases: { session: 18, body: 18 } },
  { t: '2026-12-13T06:00:40.000Z', kind: 'start', job: 'sd04-C19-A-DE_IBB', stage: 'A' },
  { t: '2026-12-13T06:01:00.000Z', kind: 'start', job: 'sd04-C19-A-DE_IBB', stage: 'A' },
  { t: '2026-12-13T06:01:36.000Z', kind: 'end', job: 'sd04-C19-A-DE_IBB', stage: 'A', outcome: 'complete', wallSeconds: 36, requested: 300, fresh: 300, hits: 0, gateCharge: 29, phases: { session: 18, body: 18 } }
];

describe('spend', () => {
  it('groups campaign jobs by cutoff and round, others by stage', () => {
    assert.equal(groupOfJob('sd04-C21-B-DE_GDX_IBB', 'B'), 'C21 B');
    assert.equal(groupOfJob('sd04-am3t-D19-J1', 'pilot-am3'), 'pilot-am3');
    assert.equal(groupOfJob('x'), 'other');
  });
  it('sums the end rows, counts distinct jobs and interrupted attempts, measures the wall span', () => {
    const s = spendOf(ledger);
    const a = s.groups.find((g) => g.group === 'C19 A')!;

    assert.deepEqual(
      s.groups.map((g) => g.group),
      ['pilot', 'C19 A']
    );
    assert.equal(a.jobs, 2);
    assert.equal(a.starts, 3);
    assert.equal(a.ends, 2);
    assert.equal(a.open, 1);
    assert.equal(a.gpuJobHours, 72 / 3600);
    assert.equal(a.requested, 500);
    assert.equal(a.phaseHours.session, 36 / 3600);
    assert.equal(a.spanHours, 96 / 3600);
    assert.deepEqual(a.outcomes, { complete: 2 });
    assert.equal(s.total.jobs, 3);
    assert.equal(s.total.gpuJobHours, 108 / 3600);
    const md = renderSpend(s);

    assert.equal(md.length, 2 + 3);
    assert.match(md.at(-1)!, /^\| total \| 3 \| 3 \| 1 \| 0\.030 \|/);
  });
});

const rp = (t: string, note: string, h: number, fits = true, amendment = 'AM4'): ReprojRow => ({
  t,
  amendment,
  where: { cutoff: 'C19', round: 'A', note },
  drift: { jobs: 1, evaluation: 0.5, overhead: 1 },
  actual: { requested: 1, gpuJobHours: 0.1, jobs: 1 },
  projected: { evaluations: 32_000_000, gpuJobHours: h },
  bounds: { evaluations: 36_000_000, gpuJobHours: 53 },
  ceilings: { evaluations: 40_000_000, gpuJobHours: 55 },
  fits
});

describe('reprojections', () => {
  it('lists milestones, summarizes drift checks, separates earlier amendments', () => {
    const r = reprojOf([
      rp('2026-12-12T20:00:00Z', 'sizing', 70, false, 'AM3'),
      rp('2026-12-12T22:05:00Z', 'after round A (1 jobs this process)', 60.17, false),
      rp('2026-12-13T06:36:00Z', 'drift check after 25/461 jobs', 50.43),
      rp('2026-12-13T06:42:00Z', 'drift check after 50/461 jobs', 50.35),
      rp('2026-12-13T08:15:00Z', 'after round A (461 jobs this process)', 49.33)
    ]);

    assert.equal(r.milestones.length, 2);
    assert.equal(r.drift.count, 2);
    assert.equal(r.drift.minHours, 50.35);
    assert.equal(r.drift.maxHours, 50.43);
    assert.equal(r.drift.notFitting, 0);
    assert.equal(r.earlier, 1);
    assert.equal(r.last!.projected.gpuJobHours, 49.33);
    const md = renderReproj(r);

    assert.match(md[2]!, /\*\*no\*\*/);
    assert.match(md[3]!, /\| yes \|$/);
    assert.match(md.at(-1)!, /Drift checks .*: 2, projected 50\.35–50\.43 GPU-job h, 0 not fitting\. Rows of earlier amendments \(not listed\): 1\./);
  });
});

describe('reconciliation', () => {
  const base = {
    recon: [
      { t: 't', check: 'R1a', cutoff: 'C19', subjects: 48, engineRuns: 96, seconds: 15, ok: true },
      { t: 't', check: 'R2', fold: 'C19', subjects: 10, engineRuns: 0, ok: true }
    ],
    replay: [
      { t: 't', fold: 'C19', file: 'a', subjects: 6, engineRuns: 18, seconds: 3600, blocked: 0 },
      { t: 't', fold: 'C19', file: 'b', subjects: 4, engineRuns: 12, seconds: 0, blocked: 0 }
    ],
    folds: [{ fold: 'C19', subjects: 10, engineRuns: 30, reconciled: 10, blocked: [] as unknown[], semanticsFailures: 0 }], // the sealed form: a list
    records: [{ file: 'results/recon/R1a-C19-X.json', sha256: 'f'.repeat(64), check: 'R1a', cutoff: 'C19', subjects: 48, engineRuns: 96, ok: true, fieldsCompared: 1095, fieldsBitIdentical: 1095, maxDollarDelta: 0 }],
    cap: 5000
  };

  it('accounts the cap like export_replay.ts and sums engine runs and CPU time', () => {
    const r = reconOf(base);

    assert.equal(r.capUsed, 10 + 48 + 10);
    assert.equal(r.capUsedProtocol, 10 + 48);
    assert.equal(r.engineRuns, 96 + 30);
    assert.equal(r.cpuHours, (15 + 3600) / 3600);
    assert.deepEqual(r.problems, []);
    const md = renderRecon(r).join('\n');

    assert.match(md, /\| R1a \| C19 \| `results\/recon\/R1a-C19-X\.json` \(`ffffffffffffffff…`\) \| 48 \| 96 \| 1,095 \| 1,095 \| \$0\.00 \| yes \|/);
    assert.match(md, /\| C19 \| 2 \| 10 \| 10 \| 30 \| 10 \| 0 \| 0 \| 1\.000 \|/);
    assert.match(md, /58 of 5,000 as PROTOCOL-1\.2\.0 counts them .* conservatively: 68\. .* No problems\./);
  });
  it('reports a ledger/summary disagreement and a failed record', () => {
    const r = reconOf({ ...base, folds: [{ ...base.folds[0]!, subjects: 11 }], records: [{ ...base.records[0]!, ok: false }] });

    assert.equal(r.problems.length, 2);
    assert.match(r.problems[0]!, /ledger subjects 10 ≠ sealed summary 11/);
    assert.match(renderRecon(r).join('\n'), /\*\*Problems:\*\*/);
  });
});

describe('storage', () => {
  it('aggregates archives by round, dataset actions by kind and door, free space', () => {
    const s = storageOf({
      jobs: [
        { t: 't', action: 'zstd', job: 'sd04-pilot-D19', bytes: 2 ** 30, zstBytes: 2 ** 27 },
        { t: 't', action: 'zstd', job: 'sd04-C19-A-DE', bytes: 2 ** 31, zstBytes: 2 ** 28 },
        { t: 't', action: 'other', job: 'sd04-C19-A-DE', bytes: 1 }
      ],
      datasets: [
        { t: 't', action: 'remove', door: 'D19', bytes: 2 ** 30 },
        { t: 't', action: 'remove', door: 'D19', bytes: 2 ** 30 }
      ],
      free: [
        { t: 'a', step: 'storage C19 A', freeBytes: 3 * 2 ** 30 },
        { t: 'b', step: 'storage C19 B', freeBytes: 2 * 2 ** 30 }
      ]
    });

    assert.deepEqual(
      s.archives.map((a) => [a.group, a.archives]),
      [
        ['pilot', 1],
        ['C19 A', 1]
      ]
    );
    assert.deepEqual(s.archiveTotal, { archives: 2, bytes: 3 * 2 ** 30, zstBytes: 3 * 2 ** 27 });
    assert.deepEqual(s.datasets, [{ action: 'remove D19', files: 2, bytes: 2 ** 31 }]);
    assert.equal(s.free.min, 2 * 2 ** 30);
    const md = renderStorage(s).join('\n');

    assert.match(md, /\| total \| 2 \| 3\.00 GiB \| 0\.38 GiB \| 8\.0× \|/);
    assert.match(md, /minimum 2\.00 GiB, last 2\.00 GiB at b \(storage C19 B\)/);
  });
});

describe('comparators', () => {
  it('renders nominal figures with dashes for what a source does not give', () => {
    const md = renderComparators([
      { label: 'N/original', basis: 'nominal marked net, development', net: 388_031.02, markedDd: 19_459.83, bankedDd: 10_335.73, principalLoss: 8_092.81, lots: 32, source: 'VERIFICATION.md' },
      { label: 'SD03 DE robust leader', basis: 'nominal centre', net: 187_294, markedDd: 31_717, source: 'banksOf' }
    ]);

    assert.equal(md.length, 4);
    assert.match(md[2]!, /\| N\/original \| nominal marked net, development \| \$388,031 \| \$19,460 \| \$10,336 \| \$8,093 \| — \| 32 \| VERIFICATION\.md \|/);
    assert.match(md[3]!, /\| \$187,294 \| \$31,717 \| — \| — \| — \| — \|/);
  });
});

describe('chains and stability', () => {
  it('renders counts, label quantiles, sizes, slice attribution and fold stability', async () => {
    const { renderChains } = await import('../tables_build.ts');
    const q = { n: 2, min: 1, p10: 1, p50: 2, p90: 3, max: 3 };
    const z = { n: 0, min: null, p10: null, p50: null, p90: null, max: null };
    const md = renderChains(
      {
        counts: { subsets: 1023, strict: 2, legacyOnly: 1, unsupported: 0, incomplete: 1020, blocked: 0 },
        legacy: { strict: { count: 2, net: q, markedDd: q }, incomplete: { count: 1020, net: z, markedDd: z } },
        flat: { strict: { count: 1, net: q, markedDd: q }, incomplete: { count: 1020, net: z, markedDd: z } },
        bySize: { 1: { strict: 1, incomplete: 10 }, 2: { strict: 1, incomplete: 54 } },
        within35: 2,
        continuousBankedDdOver25k: 0,
        attribution: [{ fold: 'C19', slice: '2020–2021', chains: 3, negative: 1, sliceNet: q, sliceDd: q, maxDdHere: 2, bankedDdOver25k: 0, principalLossOver25k: 0 }]
      },
      [{ from: 'C19', to: 'C21', bothSelected: 4, robustSpearman: 0.5, sameMembers: 2 }]
    ).join('\n');

    assert.match(md, /subsets 1,023, strict 2, legacyOnly 1/);
    assert.match(md, /\| strict \| 2 \| \$1 \/ \$2 \/ \$3 \| \$1 \/ \$2 \/ \$3 \| 1 \|/);
    assert.match(md, /\| incomplete \| 1,020 \| — \| — \| 1,020 \| — \| — \|/);
    assert.match(md, /\| 2 \| 1 \| 54 \|/);
    assert.match(md, /\| C19 \| 2020–2021 \| 3 \| 1 \| \$1 \/ \$2 \/ \$3 \| \$1 \/ \$2 \/ \$3 \| 2 \| 0 \| 0 \|/);
    assert.match(md, /\| C19 → C21 \| 4 \| 0\.500 \| 2 \(50 %\) \|/);
  });
});

describe('controller steps', () => {
  it('pairs start/end rows across controller runs and sets round wall time against GPU-job hours', async () => {
    const { roundGroupOfStep, stepsOf, renderSteps } = await import('../tables_build.ts');

    assert.equal(roundGroupOfStep('A C19'), 'C19 A');
    assert.equal(roundGroupOfStep('B1 C21'), 'C21 B');
    assert.equal(roundGroupOfStep('A1+ C21 (R2)'), 'C21 A');
    assert.equal(roundGroupOfStep('plan-b C19'), null);
    const steps = stepsOf([
      { t: '2026-12-12T22:00:00Z', step: 'A C19', state: 'start' },
      { t: '2026-12-12T22:00:36Z', step: 'A C19', state: 'end', exit: 3 },
      { t: '2026-12-12T22:00:37Z', step: 'commit: x', state: 'ok' },
      { t: '2026-12-13T06:00:00Z', step: 'A C19', state: 'start' },
      { t: '2026-12-13T06:00:36Z', step: 'A C19', state: 'end', exit: 0 },
      { t: '2026-12-13T06:00:40Z', step: 'plan-b C19', state: 'start' }
    ]);

    assert.equal(steps.length, 2);
    assert.deepEqual(steps[0], { step: 'A C19', attempts: 2, ended: 2, wallHours: 72 / 3600, exits: { 3: 1, 0: 1 }, first: '2026-12-12T22:00:00Z' });
    assert.equal(steps[1]!.ended, 0);
    const md = renderSteps(steps, spendOf(ledger)).join('\n');

    assert.match(md, /\| A C19 \| 2 \| 2 \| 0\.020 \| 0×1 3×1 \|/);
    assert.match(md, /\| C19 A \| 0\.020 \| 0\.020 \| 100 % \|/);
  });
});

describe('leader detail', () => {
  const part = (fold: string, net: number) => ({ fold, sliceNet: net, sliceDd: 1000, slicePrincipalLossLiq: 500, sliceBankedDdLiq: 600 });
  const side = (status: string) => ({ status, net: 3000, markedDd: 2000, charges: 50, continuousBankedDdLiq: 700, within35: true, parts: [part('C19', 1000), part('C21', 2000), part('C23', 0)] });
  const rows: LeaderRow[] = [
    { rank: 1, subset: 'DE+GDX', size: 2, status: 'unsupported', selected: { key: 'DE+GDX#0.1' }, trades: { capExits: 3, reentryAfterCap: { count: 3, reentered: 2, medianGapDays: 40 } }, chain: { legacy: side('unsupported'), flat: side('unsupported') } },
    { rank: 2, subset: 'DE', size: 1, status: 'qualified', selected: { key: 'DE#0' }, trades: { capExits: 0 }, chain: { legacy: side('strict'), flat: side('strict') } },
    { rank: 3, subset: 'GDX', size: 1, status: 'unsupported', selected: { key: 'GDX#1' }, trades: null, chain: { legacy: side('legacy'), flat: side('unsupported') } },
    { rank: 4, subset: 'XME', size: 1, status: 'nominal-only', selected: null, trades: null, chain: null }
  ];
  const roles = { 'robust-profit': { key: 'DE+GDX#0.1', subset: 'DE+GDX' }, 'actual-profit': { key: 'DE+GDX#2.2', subset: 'DE+GDX' }, balanced: null };
  const det = (key: string, subset: string): P2Detail => ({
    key,
    subset,
    centre: { net: 10000, dd: 4000, envelope: { bankedDdLiquidation: 3000, principalLossLiquidation: 2000 }, lots: 4, wins: 3, losses: 1, interest: 500, costs: 100, sessionsHeld: 100, sessions: 400, years: { '2016': 6000, '2017': -1000, '2018': 5000 }, topEpisodeShare: 0.4 },
    stress: { 'cost 10 bps': { net: 9000, dd: 4100 } },
    participation: { 'D1:DE': { lots: 4, bookedShareOfPooledBooked: 1, principalDaysShare: 1, decisions: 5, granted: 4, refused: 1, wins: 3, losses: 1, status: 'funded' } },
    detailLots: [
      { book: 'D1:DE', net: 4000, mae: -500, reason: 'unconditional maximum hold', days: 15 },
      { book: 'D1:DE', net: -1000, mae: -1200, reason: 'protective stop', days: 3 },
      { book: 'D1:DE', net: 3000, mae: -100, reason: 'unconditional maximum hold', days: 15 },
      { book: 'D1:DE', net: 4000, mae: -300, reason: 'trailing stop', days: 31 }
    ]
  });

  it('picks role holders, the top 10, strict and legacy-only chains and the best of each size once, reasons joined', () => {
    const p = leaderPicksOf(rows, roles);

    assert.deepEqual(p.map((x) => x.key), ['DE+GDX#0.1', 'DE+GDX#2.2', 'DE#0', 'GDX#1']);
    assert.deepEqual(p[0]!.why, ['robust-profit', 'top 10 (#1)', 'best of size 2']);
    assert.deepEqual(p[2]!.why, ['top 10 (#2)', 'strict chain', 'best of size 1']);
    assert.deepEqual(p[3]!.why, ['top 10 (#3)', 'legacy-only chain']);
    assert.equal(p[0]!.capExits, 3);
    assert.equal(p[1]!.capExits, undefined); // a role holder that is not its subset's selection has no ranking trades
  });
  it('renders economics, stresses, annual net, books, holds and the supported chains', () => {
    const p = leaderPicksOf(rows, roles);
    const details = new Map(['DE+GDX#0.1', 'DE#0', 'GDX#1'].map((k) => [k, det(k, k.split('#')[0]!)]));
    const md = renderLeaders(p, details, rows).join('\n');

    for (const l of md.split('\n').filter((x) => x.startsWith('|'))) assert.ok(!l.includes('undefined') && !l.includes('NaN'), l);
    assert.match(md, /\*\*Missing P2 records:\*\* DE\+GDX#2\.2\./);
    assert.match(md, /\| `DE#0` \| top 10 \(#2\); strict chain; best of size 1 \| \$10,000 \| \$500 \| \$100 \| \$4,000 \| \$2,000 \| \$3,000 \| 4 \(3 \/ 1\) \| 100 \/ 400 \| 25\.0 % \| \$100 \| 40\.0 % \|/);
    assert.match(md, /\| `DE#0` \| \$6,000 \| −\$1,000 \| \$5,000 \| 60\.0 % \| 1 \|/);
    assert.match(md, /\| `DE#0` \| D1:DE \| funded \| 4 \| 3 \/ 1 \| 100\.0 % \| 100\.0 % \| 5 \| 4 \| 1 \| 2 \| −\$1,200 \|/);
    assert.match(md, /\| `DE\+GDX#0\.1` \| 4 \| 15\.0 \/ 16\.0 \/ 31 \| −\$400 \| −\$1,200 \| −\$1,000 \| 3 \| 2 of 3 \(40\) \| unconditional maximum hold ×2; protective stop ×1; trailing stop ×1 \|/);
    assert.match(md, /\| DE \| strict \/ strict \| C23 \| \$0 \| \$1,000 \| \$500 \| \$600 \| \$0 \/ \$1,000 \|/);
    assert.match(md, /\| GDX \| 3 \| \$3,000 \/ \$2,000 \| \$3,000 \/ \$2,000 \| \$50 \| \$700 \| yes \|/);
    assert.ok(!md.includes('| DE+GDX | unsupported'), 'unsupported chains are not in the supported-chain tables');
  });
});
