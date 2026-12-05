// MSD1-A03 analysis tables (NON-OFFICIAL, report-only; reads sealed records only, evaluates nothing):
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/analyze.ts
// Writes assignment03/results/analysis/: configurations.csv (9,072 + 21 references), primary-leaderboard.csv, pools.csv,
// categories.json, gates.csv, role-sensitivity.csv, multiplicity.csv, priority-pools.csv, references.csv, by-size.csv,
// complementarity.csv, tie-order.csv, sensitivity.csv, chronology.csv, accounting.json, summary.json.
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { a03Dir, a03Results } from '../../../src/multi-security-d1-pool-a03/context.ts';
import { readSealedA03 } from '../../../src/multi-security-d1-pool-a03/records.ts';
import { ledgerLines } from '../../../src/multi-security-d1-pool-a03/records.ts';
import { type Row, diagnosticCmp, rankCmp } from '../../../src/multi-security-d1-pool-a03/select.ts';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { csvText, r2, r4 } from '../a02/common.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a03/analyze.ts');

const OUT = path.join(a03Results, 'analysis');
const LEX = ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'];
const GATES = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6'] as const;

fs.mkdirSync(OUT, { recursive: true });

type Ev = {
  key: string;
  id: string;
  roles: Record<string, string>;
  pool?: string;
  size?: number;
  category?: string;
  primaryOnly?: boolean;
  alternates?: number;
  tie?: string;
  centre: Record<string, unknown> & { net: number; realized: number; unrealized: number; dd: number; lots: number; wins: number; losses: number; interest: number; costs: number; timeInMarket: number; topEpisodeShare: number; years: Record<string, number>; books: Record<string, { lots: number; booked: number; refused: number; decisions: number; granted: number; principalDays: number }>; virtual: Record<string, { trades: number; net: number; dd: number }>; signature: string };
  envelope: { principalLossLiquidation: number; bankedDdLiquidation: number; principalLossMarked: number; bankedDdMarked: number };
  participation: Record<string, { status: string; principalDaysShare: number; refused: number; lots: number }>;
  s10: { net: number; dd: number };
  select: { robust: number; median: number; p10: number; p90Dd: number; breachShare: number; n: number };
  confirm: { robust: number; median: number; p10: number; p90Dd: number; n: number };
  confirmP10Unrounded: number;
  confirmEnvelopeP90: { markedDd: number; principalLossLiq: number; bankedDdLiq: number };
  gates: Record<string, boolean>;
  qualified: boolean;
  failed: string[];
  reasons: string[];
  secondary35: { qualified: boolean };
  policyTail: { confirm: { markedDd: { share: number }; principalLossLiq: { share: number }; bankedDdLiq: { share: number } } };
};
const recordsOf = (stage: string) => {
  const dir = path.join(a03Results, stage);

  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readSealedA03<{ key: string; job: string; configurations: Ev[] }>(path.join(dir, f))) : [];
};
const evs = [...recordsOf('S3'), ...recordsOf('S4')].flatMap((r) => r.configurations);
const refs = recordsOf('S3-REF').flatMap((r) => r.configurations);
const membersOf = (k: string) => k.split('+').map((x) => x.split(':')[0]!);
const rowOf = (e: Ev): Row => ({
  pool: e.pool ?? membersOf(e.key).join('+'),
  category: (e.category ?? 'reference') as Row['category'],
  size: e.size ?? membersOf(e.key).length,
  key: e.key,
  id: e.id,
  primaryOnly: Boolean(e.primaryOnly),
  alternates: e.alternates ?? 0,
  qualified: e.qualified,
  failed: e.failed,
  selectRobust: e.select.robust,
  selectP90Dd: e.select.p90Dd,
  confirmRobust: e.confirm.robust,
  centreNet: e.centre.net
});
const flat = (e: Ev) => {
  const books = Object.keys(e.centre.books);
  const shares = books.map((b) => e.participation[b]!.principalDaysShare);

  return {
    pool: e.pool ?? membersOf(e.key).join('+'),
    category: e.category ?? 'reference',
    size: e.size ?? books.length,
    configuration: e.key,
    id: e.id,
    primary_only: e.primaryOnly ? 1 : 0,
    alternates: e.alternates ?? 0,
    ...Object.fromEntries(LEX.map((s) => [`role_${s}`, e.roles[s] ?? ''])),
    centre_net: e.centre.net,
    centre_realized: e.centre.realized,
    centre_unrealized: e.centre.unrealized,
    centre_marked_dd: e.centre.dd,
    centre_pl_liq: r2(e.envelope.principalLossLiquidation),
    centre_bd_liq: r2(e.envelope.bankedDdLiquidation),
    centre_pl_marked: r2(e.envelope.principalLossMarked),
    centre_bd_marked: r2(e.envelope.bankedDdMarked),
    lots: e.centre.lots,
    wins: e.centre.wins,
    losses: e.centre.losses,
    interest: e.centre.interest,
    costs: e.centre.costs,
    time_in_market: e.centre.timeInMarket,
    top_episode_share: Number.isFinite(e.centre.topEpisodeShare) ? e.centre.topEpisodeShare : '',
    net_10bps: e.s10.net,
    dd_10bps: e.s10.dd,
    select_robust: e.select.robust,
    select_median: e.select.median,
    select_p10: e.select.p10,
    select_p90_dd: e.select.p90Dd,
    select_unique: e.select.n,
    confirm_robust: e.confirm.robust,
    confirm_median: e.confirm.median,
    confirm_p10: e.confirm.p10,
    confirm_p10_unrounded: r2(e.confirmP10Unrounded),
    confirm_p90_dd: r2(e.confirmEnvelopeP90.markedDd),
    confirm_p90_pl_liq: r2(e.confirmEnvelopeP90.principalLossLiq),
    confirm_p90_bd_liq: r2(e.confirmEnvelopeP90.bankedDdLiq),
    confirm_breach_share_dd40: r4(e.policyTail.confirm.markedDd.share),
    confirm_breach_share_pl25: r4(e.policyTail.confirm.principalLossLiq.share),
    confirm_breach_share_bd25: r4(e.policyTail.confirm.bankedDdLiq.share),
    ...Object.fromEntries(GATES.map((g) => [g, e.gates[g] ? 1 : 0])),
    qualified: e.qualified ? 1 : 0,
    failed: e.failed.join('|'),
    reasons: e.reasons.join(' | '),
    qualified_at_35k_secondary: e.secondary35.qualified ? 1 : 0,
    unfunded_members: books.filter((b) => e.participation[b]!.status === 'unfunded').map((b) => b.slice(3)).join('|'),
    token_members: books.filter((b) => e.participation[b]!.status === 'token').map((b) => b.slice(3)).join('|'),
    max_principal_days_share: shares.length ? Math.max(...shares) : '',
    refused_decisions: books.reduce((a, b) => a + e.centre.books[b]!.refused, 0),
    decisions: books.reduce((a, b) => a + e.centre.books[b]!.decisions, 0),
    ...Object.fromEntries(LEX.map((s) => [`booked_${s}`, e.centre.books[`D1:${s}`]?.booked ?? ''])),
    ...Object.fromEntries(LEX.map((s) => [`lots_${s}`, e.centre.books[`D1:${s}`]?.lots ?? ''])),
    ...Object.fromEntries(LEX.map((s) => [`standalone_net_${s}`, e.centre.virtual[`D1:${s}`]?.net ?? '']))
  };
};

const rows = evs.map(rowOf);
const flats = evs.map(flat);

fs.writeFileSync(path.join(OUT, 'configurations.csv'), csvText(flats));
fs.writeFileSync(path.join(OUT, 'references.csv'), csvText(refs.map(flat)));

// ----- primary leaderboard (112): qualified first by the frozen rule, then the research order -----
const prim = rows.filter((r) => r.primaryOnly);
const primSorted = [...prim.filter((r) => r.qualified).sort(rankCmp), ...prim.filter((r) => !r.qualified).sort(diagnosticCmp)];
const catRank = (r: Row, xs: Row[]) => xs.filter((x) => x.category === r.category).indexOf(r) + 1;

fs.writeFileSync(
  path.join(OUT, 'primary-leaderboard.csv'),
  csvText(primSorted.map((r, i) => ({ rank: i + 1, rank_in_category: catRank(r, primSorted), ...flats[evs.findIndex((e) => e.id === r.id)]! })))
);

// ----- the sealed selection -----
const selFile = path.join(a03Results, 'selection', 'selection.json');
const sel = fs.existsSync(selFile)
  ? readSealedA03<{ shortlist: string[]; categories: { category: string; ranking: { rank: number; pool: string }[]; advanced: string[]; shortfall: number; researchOnlyReferences: unknown[] }[]; pools: { pool: string; category: string; size: number; configurations: number; qualifiedConfigurations: number; selected: Row | null; roles: Record<string, string> | null; primary: Row | null; primaryRankAmongQualified: number | null; alternateWins: boolean; selectionGainOverPrimary: number | null; bestUnqualified: Row | null }[] }>(selFile)
  : null;
const chronoFile = path.join(a03Results, 'chronology', 'chronology.json');
const chrono = fs.existsSync(chronoFile) ? readSealedA03<{ pools: { pool: string; supported: boolean; net: number; drawdown: number; verdict: string; parts: { fold: string; sliceNet: number; sliceDd: number; charge: number }[] }[]; roleMatched: { pool: string; supported: boolean; net: number; drawdown: number; unavailable: string[]; verdict: string }[] }>(chronoFile) : null;
const groups = new Map(
  fs
    .readFileSync(path.join(a03Dir, '..', 'assignment02', 'results', 'complementarity', 'groups.csv'), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(','))
    .map((c) => [c[1]!, { original_priority: c[5]!, complementarity_index: Number(c[11]), union_active_share: Number(c[9]), emulated_refused_share: Number(c[17]) }])
);
const PRIORITY: string[] = ['COPX+DIS+ITB', 'COPX+ITB', 'DIS+GDX+ITB', 'COPX+ITB+VGT', 'DE+DIS+ITB', 'COPX+DE+ITB', 'COPX+DE+DIS+ITB+IYT', 'DIS+ITB+VGT', 'COPX+ITB+IYT', 'COPX+GDX+ITB', 'COPX+DIS+IYT', 'COPX+GDX+ITB+VGT', 'DE+ITB', 'DIS+GDX+VGT'];
const evOf = (key: string | undefined) => (key ? evs.find((e) => e.key === key) : undefined);

if (sel) {
  const poolRows = sel.pools.map((p) => {
    const s = evOf(p.selected?.key);
    const pr = evOf(p.primary?.key)!;
    const ch = chrono?.pools.find((x) => x.pool === p.pool);
    const g = groups.get(p.pool);
    const standalone = membersOf(pr.key).map((m) => pr.centre.virtual[`D1:${m}`]!.net);
    const catOrder = sel.categories.find((c) => c.category === p.category)!.ranking.find((x) => x.pool === p.pool)?.rank ?? '';

    return {
      pool: p.pool,
      category: p.category,
      size: p.size,
      category_rank: catOrder,
      shortlisted: sel.shortlist.includes(p.pool) ? 1 : 0,
      qualified_configurations: p.qualifiedConfigurations,
      configurations: p.configurations,
      selected: p.selected?.key ?? '',
      selected_select_robust: s?.select.robust ?? '',
      selected_confirm_robust: s?.confirm.robust ?? '',
      selected_centre_net: s?.centre.net ?? '',
      selected_marked_dd: s?.centre.dd ?? '',
      selected_select_p90_dd: s?.select.p90Dd ?? '',
      selected_confirm_p90_dd: s ? r2(s.confirmEnvelopeP90.markedDd) : '',
      selected_pl_liq: s ? r2(s.envelope.principalLossLiquidation) : '',
      selected_bd_liq: s ? r2(s.envelope.bankedDdLiquidation) : '',
      selected_net_10bps: s?.s10.net ?? '',
      selected_lots: s?.centre.lots ?? '',
      selected_time_in_market: s?.centre.timeInMarket ?? '',
      selected_token_members: s ? Object.keys(s.participation).filter((b) => s.participation[b]!.status === 'token').map((b) => b.slice(3)).join('|') : '',
      selected_max_principal_days_share: s ? Math.max(...Object.values(s.participation).map((x) => x.principalDaysShare)) : '',
      alternate_wins: p.alternateWins ? 1 : 0,
      role_actual_profit: p.roles?.actualProfit ?? '',
      role_balanced: p.roles?.balanced ?? '',
      role_lower_drawdown: p.roles?.lowerDrawdown ?? '',
      primary_qualified: pr.qualified ? 1 : 0,
      primary_failed: pr.failed.join('|'),
      primary_select_robust: pr.select.robust,
      primary_centre_net: pr.centre.net,
      primary_rank_among_qualified: p.primaryRankAmongQualified ?? '',
      selection_gain_over_primary: p.selectionGainOverPrimary ?? '',
      primary_best_member_standalone_net: r2(Math.max(...standalone)),
      primary_mean_member_standalone_net: r2(standalone.reduce((a, b) => a + b, 0) / standalone.length),
      primary_pooled_minus_best_standalone: r2(pr.centre.net - Math.max(...standalone)),
      best_unqualified: p.bestUnqualified?.key ?? '',
      best_unqualified_failed: p.bestUnqualified?.failed.join('|') ?? '',
      chronology: ch ? (ch.supported ? 'supported' : 'unsupported') : '',
      chain_net: ch ? r2(ch.net) : '',
      chain_marked_dd: ch ? r2(ch.drawdown) : '',
      ...Object.fromEntries((ch?.parts ?? []).flatMap((x) => [[`${x.fold}_slice_net`, r2(x.sliceNet)], [`${x.fold}_slice_dd`, r2(x.sliceDd)]])),
      a01_brief_priority: PRIORITY.indexOf(p.pool) + 1 || '',
      a02_complementarity_index: g?.complementarity_index ?? '',
      a02_union_active_share: g?.union_active_share ?? '',
      a02_emulated_refused_share: g?.emulated_refused_share ?? ''
    };
  });

  fs.writeFileSync(path.join(OUT, 'pools.csv'), csvText(poolRows));
  fs.writeFileSync(path.join(OUT, 'categories.json'), `${JSON.stringify({ shortlist: sel.shortlist, categories: sel.categories }, null, 1)}\n`);
  fs.writeFileSync(path.join(OUT, 'priority-pools.csv'), csvText(PRIORITY.map((k, i) => ({ priority: i + 1, ...poolRows.find((r) => r.pool === k)! }))));

  // best by size (diagnostic; no quota) and VGT+GDX
  const bySize = [2, 3, 4, 5].flatMap((k) =>
    ['all', 'neither', 'VGT only', 'GDX only', 'both'].map((c) => {
      const xs = sel.pools.filter((p) => p.size === k && (c === 'all' || p.category === c) && p.selected).sort((a, b) => rankCmp(a.selected!, b.selected!));

      return { size: k, category: c, qualified_pools: xs.length, best_pool: xs[0]?.pool ?? '', best_configuration: xs[0]?.selected?.key ?? '', best_select_robust: xs[0]?.selected?.selectRobust ?? '' };
    })
  );

  fs.writeFileSync(path.join(OUT, 'by-size.csv'), csvText(bySize));

  // multiplicity: the selected configuration's selection vs independent confirmation robust net
  const mult = sel.pools
    .filter((p) => p.selected)
    .map((p) => {
      const s = evOf(p.selected!.key)!;
      const pr = evOf(p.primary!.key)!;

      return { pool: p.pool, configurations: p.configurations, selected: s.key, select_robust: s.select.robust, confirm_robust: s.confirm.robust, select_minus_confirm: r2(s.select.robust - s.confirm.robust), primary_select_robust: pr.select.robust, primary_confirm_robust: pr.confirm.robust, primary_select_minus_confirm: r2(pr.select.robust - pr.confirm.robust) };
    });

  fs.writeFileSync(path.join(OUT, 'multiplicity.csv'), csvText(mult));

  // complementarity vs actual pooled outcomes (Spearman rank correlation, primary-only, per size and overall)
  const spearman = (xs: number[], ys: number[]) => {
    const rk = (v: number[]) => {
      const o = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
      const r = new Array<number>(v.length);

      for (let i = 0; i < o.length; ) {
        let j = i;

        while (j + 1 < o.length && o[j + 1]![0] === o[i]![0]) j++;
        for (let k = i; k <= j; k++) r[o[k]![1]] = (i + j) / 2 + 1;
        i = j + 1;
      }
      return r;
    };
    const a = rk(xs);
    const b = rk(ys);
    const ma = a.reduce((s, x) => s + x, 0) / a.length;
    const mb = b.reduce((s, x) => s + x, 0) / b.length;
    const cov = a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0);
    const va = a.reduce((s, x) => s + (x - ma) ** 2, 0);
    const vb = b.reduce((s, x) => s + (x - mb) ** 2, 0);

    return va && vb ? r4(cov / Math.sqrt(va * vb)) : null;
  };
  const comp = ['all', 2, 3, 4, 5].flatMap((k) => {
    const xs = poolRows.filter((r) => k === 'all' || r.size === k);

    return ['primary_centre_net', 'primary_select_robust'].flatMap((y) =>
      ['a02_complementarity_index', 'a02_union_active_share', 'a02_emulated_refused_share'].map((x) => ({
        size: k,
        a02_metric: x,
        a03_outcome: y,
        pools: xs.length,
        spearman: spearman(
          xs.map((r) => Number(r[x as keyof typeof r])),
          xs.map((r) => Number(r[y as keyof typeof r]))
        )
      }))
    );
  });

  fs.writeFileSync(path.join(OUT, 'complementarity.csv'), csvText(comp));
}

// ----- gates: failure counts by size, category, primary-only vs alternates -----
const gateRows = ['all', 2, 3, 4, 5].flatMap((k) =>
  ['all', 'neither', 'VGT only', 'GDX only', 'both'].flatMap((c) =>
    ['all', 'primary-only', 'with alternates'].map((t) => {
      const xs = evs.filter((e) => (k === 'all' || e.size === k) && (c === 'all' || e.category === c) && (t === 'all' || (t === 'primary-only') === Boolean(e.primaryOnly)));

      return { size: k, category: c, set: t, configurations: xs.length, qualified: xs.filter((e) => e.qualified).length, ...Object.fromEntries(GATES.map((g) => [`fail_${g}`, xs.filter((e) => !e.gates[g]).length])), qualified_35k_secondary: xs.filter((e) => e.secondary35.qualified).length };
    })
  )
);

fs.writeFileSync(path.join(OUT, 'gates.csv'), csvText(gateRows));

// ----- role sensitivity: one member's role changed from P (every other member fixed), paired over all pools -----
const byKey = new Map(evs.map((e) => [e.key, e]));
const roleRows = LEX.flatMap((s) =>
  ['A1', 'A2'].map((role) => {
    const pairs = evs
      .filter((e) => e.roles[s] === role)
      .map((e) => {
        const base = byKey.get(membersOf(e.key).map((m) => `${m}:${m === s ? 'P' : e.roles[m]}`).join('+'))!;

        return { d: e.select.robust - base.select.robust, dn: e.centre.net - base.centre.net, q: Number(e.qualified) - Number(base.qualified) };
      });
    const ds = pairs.map((p) => p.d).sort((a, b) => a - b);

    return {
      symbol: s,
      role,
      pairs: pairs.length,
      median_delta_select_robust: r2(quantile(ds, 0.5)),
      p10_delta: r2(quantile(ds, 0.1)),
      p90_delta: r2(quantile(ds, 0.9)),
      share_better_robust: r4(pairs.filter((p) => p.d > 0).length / pairs.length),
      median_delta_centre_net: r2(quantile(pairs.map((p) => p.dn).sort((a, b) => a - b), 0.5)),
      qualification_gained: pairs.filter((p) => p.q > 0).length,
      qualification_lost: pairs.filter((p) => p.q < 0).length
    };
  })
);

fs.writeFileSync(path.join(OUT, 'role-sensitivity.csv'), csvText(roleRows));

// ----- tie order, sensitivity and chronology tables (when sealed) -----
const tie = recordsOf('S5-TIE').flatMap((r) =>
  r.configurations.map((e) => {
    const base = byKey.get(e.key)!;

    return { pool: e.pool, tie: e.tie, configuration: e.key, centre_net: e.centre.net, base_centre_net: base.centre.net, delta_net: r2(e.centre.net - base.centre.net), marked_dd: e.centre.dd, base_marked_dd: base.centre.dd, select_robust: e.select.robust, base_select_robust: base.select.robust, qualified: e.qualified ? 1 : 0, base_qualified: base.qualified ? 1 : 0, same_funded_ledger: e.centre.signature === base.centre.signature ? 1 : 0, ...Object.fromEntries(Object.keys(e.centre.books).flatMap((b) => [[`lots_${b.slice(3)}`, e.centre.books[b]!.lots], [`base_lots_${b.slice(3)}`, base.centre.books[b]!.lots], [`refused_${b.slice(3)}`, e.centre.books[b]!.refused], [`base_refused_${b.slice(3)}`, base.centre.books[b]!.refused]])) };
  })
);

fs.writeFileSync(path.join(OUT, 'tie-order.csv'), csvText(tie));

const sensDir = path.join(a03Results, 'S5-SENS');
const sens = fs.existsSync(sensDir)
  ? fs.readdirSync(sensDir).flatMap((f) => {
      const r = readSealedA03<{ configuration: string; results: Record<string, { net: number; dd: number; lots: number; envelope: { principalLossLiquidation: number; bankedDdLiquidation: number }; sessionsHeld?: number; timeInMarket?: number | null }> }>(path.join(sensDir, f));
      const base = byKey.get(r.configuration)!;

      return Object.entries(r.results).map(([name, x]) => ({ configuration: r.configuration, item: name, net: x.net, delta_net_vs_centre: r2(x.net - base.centre.net), marked_dd: x.dd, pl_liq: r2(x.envelope.principalLossLiquidation), bd_liq: r2(x.envelope.bankedDdLiquidation), lots: x.lots, time_in_market: x.timeInMarket ?? '', within_caps: x.dd <= 40000 && x.envelope.principalLossLiquidation <= 25000 && x.envelope.bankedDdLiquidation <= 25000 ? 1 : 0 }));
    })
  : [];

fs.writeFileSync(path.join(OUT, 'sensitivity.csv'), csvText(sens));

if (chrono) {
  const chRows = chrono.pools.map((p) => ({ pool: p.pool, verdict: p.verdict, supported: p.supported ? 1 : 0, chain_net: r2(p.net), chain_marked_dd: r2(p.drawdown), ...Object.fromEntries(p.parts.flatMap((x) => [[`${x.fold}_slice_net`, r2(x.sliceNet)], [`${x.fold}_slice_dd`, r2(x.sliceDd)], [`${x.fold}_switch_charge`, r2(x.charge)]])) }));

  fs.writeFileSync(path.join(OUT, 'chronology.csv'), csvText(chRows));
  fs.writeFileSync(path.join(OUT, 'chronology-role-matched.csv'), csvText(chrono.roleMatched.map((p) => ({ pool: p.pool, verdict: p.verdict, supported: p.supported ? 1 : 0, chain_net: r2(p.net), chain_marked_dd: r2(p.drawdown), unavailable: p.unavailable.join('|') }))));
}

// ----- accounting -----
const L = ledgerLines();
const byStage: Record<string, { jobs: number; requested: number; fresh: number; archiveHits: number; paritySubjects: number; smoke: number; wallSeconds: number }> = {};

for (const l of L) {
  const s = (byStage[l.stage] ??= { jobs: 0, requested: 0, fresh: 0, archiveHits: 0, paritySubjects: 0, smoke: 0, wallSeconds: 0 });

  s.jobs++;
  s.requested += l.requested;
  s.fresh += l.fresh;
  s.archiveHits += l.archiveHits;
  s.paritySubjects += l.paritySubjects;
  s.smoke += l.smoke;
  s.wallSeconds = r2(s.wallSeconds + l.wallSeconds);
}

const byBooks = [1, 2, 3, 4, 5].map((k) => {
  const xs = L.filter((l) => l.books === k && l.fresh > 1000);
  const fresh = xs.reduce((a, l) => a + l.fresh, 0);
  const wall = xs.reduce((a, l) => a + l.wallSeconds, 0);

  return { books: k, jobs: xs.length, fresh, wallSeconds: r2(wall), freshPerSecond: wall ? r2(fresh / wall) : null };
});
const total = Object.values(byStage).reduce((a, s) => ({ requested: a.requested + s.requested, fresh: a.fresh + s.fresh, archiveHits: a.archiveHits + s.archiveHits, paritySubjects: a.paritySubjects + s.paritySubjects, smoke: a.smoke + s.smoke }), { requested: 0, fresh: 0, archiveHits: 0, paritySubjects: 0, smoke: 0 });

fs.writeFileSync(path.join(OUT, 'accounting.json'), `${JSON.stringify({ ceiling: 18_000_000, countedAgainstCeiling: total.requested + total.paritySubjects + total.smoke, total, byStage, throughputByBooks: byBooks, note: 'wallSeconds = the job body (evaluation, encode/decode, evidence); the gate and dataset export are outside it' }, null, 1)}\n`);

const summary = {
  configurations: evs.length,
  distinctIds: new Set(evs.map((e) => e.id)).size,
  qualified: evs.filter((e) => e.qualified).length,
  qualifiedPrimaryOnly: prim.filter((r) => r.qualified).length,
  poolsWithQualifiedConfiguration: sel ? sel.pools.filter((p) => p.selected).length : null,
  shortlist: sel?.shortlist ?? null,
  chronologySupported: chrono ? chrono.pools.filter((p) => p.supported).length : null
};

fs.writeFileSync(path.join(OUT, 'summary.json'), `${JSON.stringify(summary, null, 1)}\n`);
console.log(JSON.stringify(summary));
