// MSD1-A03 report-only exports (PROTOCOL.md §10, §12; NON-OFFICIAL: GPU_POLICY_PURPOSE=diagnostic). Each exported
// configuration is replayed with the canonical CPU reference (src/d1-pools/evaluate.ts runPoolCandidate with detail, on the
// D24 training door only) and RECONCILED with its sealed official GPU centre (net, realized, unrealized, DD, lots,
// signature: exactly) — otherwise the export is withheld and reported. Outputs per configuration: per-trade ledger (entry
// and exit times UTC and ET, raw and fill prices, shares, principal, costs, interest, net, reason, calendar days and
// sessions held, MAE and best mark with times, open flag), the funding log (every decision: granted / refused, reason,
// occupant; same-instant collisions), annual marked and realized net, and a summary (occupancy, time in cash, refusals by
// occupant, collisions, hold durations, concentration, per-symbol P&L/occupancy/trades/losses, risk metrics, realized-equity
// DD, surviving refused opportunities — descriptive only, never summed as achievable profit). COPX's funded entries get the
// training-only liquidity proxy (A02's definition: $100,000 ÷ the fill minute's close × volume; the session's dollar volume).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/exports.ts
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { envelopeOfPool, evaluatePool, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import type { LotN, PoolResultN, VBookN } from '../../../src/d1-pools/pool.ts';
import { type Role, configurationOf, poolOf, referenceTopology } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import { openA03PoolDoor } from '../../../src/multi-security-d1-pool-a03/doors.ts';
import { a03Results } from '../../../src/multi-security-d1-pool-a03/context.ts';
import { readSealedA03 } from '../../../src/multi-security-d1-pool-a03/records.ts';
import { quantile } from '../../../src/vg-d1-growth-joint/fitness.ts';
import { csvText, et, r2, r4, utc } from '../a02/common.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a03/exports.ts');

const OUT = path.join(a03Results, 'exports');
const BUDGET = 100_000;

type Centre = { net: number; realized: number; unrealized: number; dd: number; lots: number; signature: string };
const centres = new Map<string, { centre: Centre; pool: string; category: string; size: number; qualified: boolean; robust: number }>();

for (const stage of ['S3', 'S4', 'S3-REF']) {
  const dir = path.join(a03Results, stage);

  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    const r = readSealedA03<{ configurations: { key: string; pool?: string; category?: string; size?: number; centre: Centre; qualified: boolean; select: { robust: number } }[] }>(path.join(dir, f));

    for (const c of r.configurations) centres.set(c.key, { centre: c.centre, pool: c.pool ?? c.key.split(':')[0]!, category: c.category ?? 'reference', size: c.size ?? 1, qualified: c.qualified, robust: c.select.robust });
  }
}

const sel = readSealedA03<{
  shortlist: string[];
  pools: { pool: string; category: string; size: number; selected: { key: string } | null; primary: { key: string } | null }[];
  copxReferences: { size: number; row: { key: string } | null }[];
}>(path.join(a03Results, 'selection', 'selection.json'));

// the export set (frozen rule, PROTOCOL.md §12): shortlist selections and their primary-only configurations; per category
// × size the top-ranked selection (category/size references); VGT+GDX; the COPX references; the seven one-book primaries
const want: { key: string; why: string }[] = [];
const add = (key: string | undefined | null, why: string) => {
  if (key && !want.some((w) => w.key === key)) want.push({ key, why });
};

for (const k of sel.shortlist) {
  const p = sel.pools.find((x) => x.pool === k)!;

  add(p.selected?.key, `shortlisted (${p.category}) selection`);
  add(p.primary?.key, `shortlisted (${p.category}) primary-only`);
}
for (const cat of ['neither', 'VGT only', 'GDX only', 'both'])
  for (const size of [2, 3, 4, 5]) {
    const xs = sel.pools.filter((p) => p.category === cat && p.size === size && p.selected).map((p) => ({ p, c: centres.get(p.selected!.key)! }));

    xs.sort((a, b) => b.c.robust - a.c.robust);
    if (xs[0]) add(xs[0].p.selected!.key, `category/size reference: best ${cat} selection of size ${size}`);
  }
{
  const vg = sel.pools.find((p) => p.pool === 'GDX+VGT')!;

  add(vg.selected?.key, 'VGT+GDX selection');
  add(vg.primary?.key, 'VGT+GDX primary-only');
}
for (const c of sel.copxReferences) add(c.row?.key, `COPX reference (size ${c.size})`);
for (const s of ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT']) add(`${s}:P`, 'one-book standalone primary (reference)');

fs.mkdirSync(OUT, { recursive: true });

const index: Record<string, unknown>[] = [];
const liquidity: Record<string, unknown>[] = [];
const days = (a: number, b: number) => Math.round((b - a) / 86400);

for (const w of want) {
  const roles = Object.fromEntries(w.key.split('+').map((x) => x.split(':') as [string, Role]));
  const symbols = Object.keys(roles);
  const topology = symbols.length === 1 ? referenceTopology(symbols[0]!) : poolOf(symbols.join('+')).topology;
  const conf = configurationOf(topology, roles);
  const { door } = await openA03PoolDoor(symbols, 'D24', `A03 report-only export of ${w.key} (CPU diagnostic replay; training only)`);
  const x = runPoolCandidate(door, conf.candidate, {}, true, false, { cache: false }) as { books: VBookN[]; result: PoolResultN };
  const rec = evaluatePool(door, conf.candidate, {}, { cache: false });
  const env = envelopeOfPool(door, x, {});
  const sealed = centres.get(w.key);
  const checks = sealed
    ? {
        net: rec.net === sealed.centre.net,
        realized: rec.realized === sealed.centre.realized,
        unrealized: rec.unrealized === sealed.centre.unrealized,
        dd: rec.dd === sealed.centre.dd,
        lots: rec.lots === sealed.centre.lots,
        signature: rec.signature === sealed.centre.signature
      }
    : { sealedCentre: false };
  const reconciled = Object.values(checks).every(Boolean);
  const safe = w.key.replace(/:/g, '-').replace(/\+/g, '.');

  if (!reconciled) {
    index.push({ key: w.key, why: w.why, reconciled: false, checks, note: 'export withheld: the CPU replay does not reconcile with the sealed GPU centre' });
    console.log(`${w.key}: WITHHELD ${JSON.stringify(checks)}`);
    continue;
  }

  const r = x.result;
  const dates = door.dates;
  const symOf = (b: string) => b.slice(3);
  const hist = (sym: string) => door.sym[sym]!.history;
  const lotRows = r.lots.map((l: LotN) => {
    const last = l.fills.at(-1);
    const xT = l.open ? NaN : last!.t;
    const xS = l.open ? r.endIndex : last!.s;

    return {
      configuration: w.key,
      lot: l.id,
      symbol: l.symbol,
      role: roles[l.symbol],
      book: l.book,
      trade: l.trade.id,
      kind: l.trade.kind,
      decision_utc: utc(l.trade.dT),
      entry_utc: utc(l.entryT),
      entry_et: et(l.entryT),
      entry_date: dates[l.entryS],
      entry_raw: l.entryRaw,
      entry_fill: l.entryPrice,
      shares: l.shares0,
      principal_usd: r2(l.principal0),
      exit_utc: l.open ? '' : utc(xT),
      exit_et: l.open ? '' : et(xT),
      exit_date: l.open ? '' : dates[last!.s],
      exit_raw: l.open ? '' : last!.raw,
      exit_fill: l.open ? '' : last!.price,
      exit_reason: l.open ? 'open (marked at 2024-12-31)' : last!.reason,
      partial_fills: l.fills.filter((f) => f.partial).length,
      hold_calendar_days: days(dates[l.entryS] ? Date.parse(`${dates[l.entryS]}T00:00:00Z`) / 1000 : 0, Date.parse(`${dates[xS]}T00:00:00Z`) / 1000),
      hold_sessions: xS - l.entryS,
      costs_usd: r2(l.costs),
      interest_usd: r2(l.interest),
      net_usd: r2(l.net),
      mae_usd: r2(Math.min(l.worst, l.net)),
      mae_utc: Number.isFinite(l.worstT) ? utc(l.worstT) : '',
      best_mark_usd: r2(l.best),
      best_utc: Number.isFinite(l.bestT) ? utc(l.bestT) : '',
      open: l.open ? 1 : 0
    };
  });
  const funding = r.funding.map((f) => ({ configuration: w.key, t_utc: utc(f.t), date: dates[f.s], book: f.book, symbol: symOf(f.book), trade: f.trade, kind: f.kind, outcome: f.outcome, reason: f.reason, occupant_book: f.occupantBook ?? '' }));
  const sameInstant = new Map<number, string[]>();

  for (const f of r.funding) sameInstant.set(f.t, [...(sameInstant.get(f.t) ?? []), f.book]);

  const collisions = [...sameInstant.entries()].filter(([, bs]) => new Set(bs).size > 1).map(([t, bs]) => ({ t_utc: utc(t), books: bs }));
  // refusals by occupant, and refused virtual trades still open after their occupant's lot exited (descriptive only)
  const byOccupant: Record<string, Record<string, number>> = {};
  let surviving = 0;
  const vt = new Map(x.books.flatMap((b) => b.trades.map((t) => [`${b.book}#${t.id}`, t] as const)));

  for (const f of r.funding.filter((z) => z.outcome === 'refused')) {
    const o = f.occupantBook ?? 'none';

    byOccupant[f.book] ??= {};
    byOccupant[f.book]![o] = (byOccupant[f.book]![o] ?? 0) + 1;

    const occ = r.lots.find((l) => l.book === f.occupantBook && l.entryT <= f.t && (l.open || l.fills.at(-1)!.t >= f.t));
    const v = vt.get(`${f.book}#${f.trade}`);
    const vExit = v ? (v.open ? Infinity : (v.fills.at(-1)?.t ?? Infinity)) : NaN;

    if (occ && !occ.open && v && vExit > occ.fills.at(-1)!.t) surviving++;
  }

  // annual: marked (the record's calendar-year change of the marked net) and realized (closed lots by exit year)
  const years = Object.keys(rec.years).sort();
  const annual = years.map((y) => {
    const closed = r.lots.filter((l) => !l.open && dates[l.fills.at(-1)!.s]!.startsWith(y));

    return {
      configuration: w.key,
      year: y,
      marked_net_change_usd: rec.years[y],
      realized_net_usd: r2(closed.reduce((a, l) => a + l.net, 0)),
      lots_entered: r.lots.filter((l) => dates[l.entryS]!.startsWith(y)).length,
      lots_closed: closed.length,
      wins: closed.filter((l) => l.net > 0).length,
      losses: closed.filter((l) => l.net < 0).length,
      ...Object.fromEntries(symbols.map((s) => [`realized_${s}_usd`, r2(closed.filter((l) => l.symbol === s).reduce((a, l) => a + l.net, 0))]))
    };
  });
  // realized-equity DD (closed lots cumulated at their exit times)
  let cum = 0;
  let peak = 0;
  let rdd = 0;

  for (const l of [...r.lots].filter((z) => !z.open).sort((a, b) => a.fills.at(-1)!.t - b.fills.at(-1)!.t)) {
    cum += l.net;
    peak = Math.max(peak, cum);
    rdd = Math.max(rdd, peak - cum);
  }

  const holds = lotRows.map((l) => l.hold_calendar_days).sort((a, b) => a - b);
  const pd = Object.fromEntries(symbols.map((s) => [s, rec.books[`D1:${s}`]!.principalDays]));
  const pdTotal = Object.values(pd).reduce((a, b) => a + b, 0);
  const summary = {
    configuration: w.key,
    why: w.why,
    id: conf.id,
    reconciled: true,
    net: rec.net,
    realized: rec.realized,
    unrealized: rec.unrealized,
    markedDd: rec.dd,
    envelope: env,
    realizedEquityDd: r2(rdd),
    lots: rec.lots,
    wins: rec.wins,
    losses: rec.losses,
    sessions: rec.sessions,
    sessionsHeld: rec.sessionsHeld,
    occupancy: r4(rec.sessionsHeld / rec.sessions),
    timeInCash: r4(1 - rec.sessionsHeld / rec.sessions),
    decisions: r.funding.length,
    granted: r.funding.filter((f) => f.outcome === 'granted').length,
    refused: r.funding.filter((f) => f.outcome === 'refused').length,
    refusalsByOccupant: byOccupant,
    collisions: collisions.length,
    collisionInstants: collisions.slice(0, 50),
    survivingRefusedOpportunities: { count: surviving, note: 'refused virtual trades still open after their occupant lot exited — descriptive only; their standalone profits are never summed as achievable' },
    holdDays: { median: quantile(holds, 0.5), p90: quantile(holds, 0.9), max: holds.at(-1) ?? null, over30: holds.filter((h) => h > 30).length, over60: holds.filter((h) => h > 60).length, over90: holds.filter((h) => h > 90).length },
    concentration: {
      principalDaysShare: Object.fromEntries(symbols.map((s) => [s, pdTotal ? r4(pd[s]! / pdTotal) : 0])),
      herfindahl: pdTotal ? r4(symbols.reduce((a, s) => a + (pd[s]! / pdTotal) ** 2, 0)) : null,
      topEpisodeShare: rec.topEpisodeShare
    },
    perSymbol: Object.fromEntries(
      symbols.map((s) => {
        const b = rec.books[`D1:${s}`]!;

        return [s, { role: roles[s], lots: b.lots, booked: b.booked, wins: b.wins, losses: b.losses, open: b.open, principalDays: b.principalDays, decisions: b.decisions, granted: b.granted, refused: b.refused, standalone: rec.virtual[`D1:${s}`] }];
      })
    ),
    mae: { median: quantile(lotRows.map((l) => l.mae_usd).sort((a, b) => a - b), 0.5), worst: lotRows.length ? Math.min(...lotRows.map((l) => l.mae_usd)) : null },
    definitions: {
      marked: 'marked net = realized + Σ open lots (shares × last price − outstanding principal − accrued interest)',
      annualMarked: "the record's change of the marked net inside each calendar year",
      annualRealized: 'Σ net of the lots closed in the year',
      realizedEquityDd: 'the maximum decline of the cumulative realized net (closed lots at their exit times) from its running peak'
    }
  };

  fs.writeFileSync(path.join(OUT, `${safe}-trades.csv`), csvText(lotRows));
  fs.writeFileSync(path.join(OUT, `${safe}-funding.csv`), csvText(funding));
  fs.writeFileSync(path.join(OUT, `${safe}-annual.csv`), csvText(annual));
  fs.writeFileSync(path.join(OUT, `${safe}-summary.json`), `${JSON.stringify(summary, null, 1)}\n`);
  index.push({ key: w.key, why: w.why, reconciled: true, files: [`${safe}-trades.csv`, `${safe}-funding.csv`, `${safe}-annual.csv`, `${safe}-summary.json`] });

  // COPX liquidity (training rows only): funded COPX entries' fill minute and session dollar volume
  for (const l of r.lots.filter((z) => z.symbol === 'COPX')) {
    const h = hist('COPX');
    const bar = h[l.entryS]!.bars.find((b) => b.time === l.entryT);
    const dv = h[l.entryS]!.bars.reduce((a, b) => a + b.close * b.volume, 0);
    const mdv = bar ? bar.close * bar.volume : null;

    liquidity.push({
      configuration: w.key,
      lot: l.id,
      entry_utc: utc(l.entryT),
      entry_date: dates[l.entryS],
      order_usd: BUDGET,
      fill_minute_dollar_volume_usd: mdv === null ? '' : r2(mdv),
      order_over_fill_minute_dollar_volume: mdv ? r4(BUDGET / mdv) : '',
      exceeds_fill_minute_dollar_volume: mdv === null ? '' : BUDGET > mdv ? 1 : 0,
      session_dollar_volume_usd: r2(dv),
      order_over_session_dollar_volume: dv ? r4(BUDGET / dv) : '',
      fill_minute_without_regular_bar: bar ? 0 : 1,
      session_regular_bars: h[l.entryS]!.bars.length
    });
  }
  console.log(`${w.key}: exported (${lotRows.length} lots, ${funding.length} decisions, ${collisions.length} collisions)`);
}

fs.writeFileSync(path.join(OUT, 'copx-liquidity.csv'), csvText(liquidity));
fs.writeFileSync(path.join(OUT, 'index.json'), `${JSON.stringify({ kind: 'MSD1-A03 report-only exports (CPU canonical replays reconciled with the sealed GPU centres; NON-OFFICIAL)', purpose: process.env.GPU_POLICY_PURPOSE, generated: new Date().toISOString(), exports: index }, null, 1)}\n`);
console.log(`DONE: ${index.filter((i) => i.reconciled).length}/${index.length} reconciled`);
