// MSD1-A01 report-only exports and diagnostics (PROTOCOL.md §15) — NON-OFFICIAL (GPU_POLICY_PURPOSE=diagnostic), training
// data only (doors ≤ D24), run ONLY after the sealed, committed records they read (the door guard refuses D24 before the
// C24 selection). Never a selection, ranking or qualification input; every output is labelled report-only.
//   exports      CPU replays (the canonical engine; src/vg-l0-risk-metrics/engine.ts replay / toLedger / reconcile with arm
//                D's options) of every frozen candidate (frozen_candidates.json) on its symbol's D24 door: trades/, annual/,
//                signals/, metrics (results/diagnostics/exports.json). The replay must reconcile exactly with the engine and
//                equal the sealed GPU centre (net, DD, lots, envelope) or the export is withheld (fail closed).
//   references   N/original's D1·VGT and D1·GDX books, each standalone on its own symbol's D24 door (historical references;
//                labelled; AD8) → results/diagnostics/references.json and trades/REF-*.csv
//   tail         the D1 maximum-hold-window tail stress (standard §5.9; AD9) of every frozen candidate on pre-2016 daily
//                closes (cache/independent/yahoo-<SYM>-daily-pre2016.json) → results/diagnostics/tail-stress.json
// MSD1_DIAG_TEST=C19 — an engineering test of this tool only, during the chain: C19's sealed symbol selections stand in for
// frozen_candidates.json and D19 for D24; outputs go to cache/diag-test (git-ignored), never to a report.
//   GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports|references|tail
import fs from 'node:fs';
import path from 'node:path';
import type { Door } from '../../src/vg-d1-growth-joint/data.ts';
import type { SRec } from '../../src/vg-l0-full-joint/evaluate.ts';
import { quadOf } from '../../src/vg-l0-full-joint/space.ts';
import { cellOf as a3CellOf } from '../../src/vg-l0-full-joint/space.ts';
import { references } from '../../src/vg-l0-n-successor/incumbents.ts';
import { checkEnvelope } from '../../src/gpu-backend/lab.ts';
import { replay, toLedger, reconcile } from '../../src/vg-l0-risk-metrics/engine.ts';
import type { Ledger, LotLedger } from '../../src/vg-l0-risk-metrics/ledger.ts';
import { bankedDrawdown, losingStreaks, markedDrawdown, portfolioPath, realizedDrawdown, tail as tailOf, tradeRisk } from '../../src/vg-l0-risk-metrics/metrics.ts';
import { type CutoffKey, type DoorName, type Sym, C0, SYMBOLS, armOptions, bankedDdLimit, ceiling, chronology, principalLossLimit, researchDir, resultsDir, cacheDir, secondaryCeiling } from '../../src/multi-security-d1-pool/context.ts';
import * as S from '../../src/multi-security-d1-pool/space.ts';
import type { Cfg } from '../../src/multi-security-d1-pool/space.ts';
import type { Evidence } from '../../src/multi-security-d1-pool/qualify.ts';
import { frozenCandidatesFile, openStudyDoor, symSelectionFile } from '../../src/multi-security-d1-pool/doors.ts';
import { readSealed } from '../../src/multi-security-d1-pool/records.ts';
import { purposeOf, writeJson } from './common.ts';

purposeOf(['diagnostic']);

const args = process.argv.slice(2);
const cmd = args[0];
const test = process.env.MSD1_DIAG_TEST === 'C19';
const doorName: DoorName = test ? 'D19' : 'D24';
const outRoot = test ? path.join(cacheDir, 'diag-test') : researchDir;
const diagDir = test ? path.join(outRoot, 'diagnostics') : path.join(resultsDir, 'diagnostics');
const tag = test ? '[TEST C19/D19 — engineering test of the tool, not a report] ' : '';
const r2 = (x: number) => Math.round(x * 100) / 100;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

// New York wall time of a Unix second (the engine's exchange-local convention)
const nyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' });
const et = (t: number) => {
  if (!Number.isFinite(t)) return '';
  const p = Object.fromEntries(nyFmt.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));

  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}:${p.second} ${p.timeZoneName}`;
};
const utc = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString().replace('.000Z', 'Z') : '');
const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : String(v)) : String(v);

  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
const writeCsv = (file: string, rows: Record<string, unknown>[]) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const cols = rows.length ? Object.keys(rows[0]!) : [];

  fs.writeFileSync(file, `${cols.join(',')}\n${rows.map((r) => cols.map((c) => csvCell(r[c])).join(',')).join('\n')}${rows.length ? '\n' : ''}`);
};

// ----- the subjects -----

interface Subject {
  symbol: Sym;
  role: string; // P | A1 | A2 | DIAG | REF-…
  status: string;
  label: string;
  id: string;
  cfg: Cfg;
  sealed: { net: number; dd: number; lots: number; envelope: { bankedDdLiquidation: number; principalLossLiquidation: number; bankedDdMarked: number; principalLossMarked: number } } | null;
}

const subjects = (): Subject[] => {
  if (test) {
    return SYMBOLS.filter((sym) => fs.existsSync(symSelectionFile('C19' as CutoffKey, sym))).flatMap((sym) => {
      const sel = readSealed<{ finalists: { key: string; label: string }[]; diagnostics: Record<string, string | null>; primaries: Record<string, string | null>; subjects: Evidence[] }>(symSelectionFile('C19' as CutoffKey, sym));
      const byLabel = new Map(sel.subjects.map((e) => [e.label, e]));
      const picks = sel.finalists.length ? sel.finalists : sel.diagnostics.D ? [{ key: 'DIAG', label: sel.diagnostics.D }] : [];

      return picks.map((f) => {
        const e = byLabel.get(f.label)!;

        return { symbol: sym, role: f.key, status: f.key === 'DIAG' ? 'diagnostic' : f.key === 'P' ? 'primary' : 'alternate', label: e.label, id: e.id, cfg: S.canonicalCfg(e.cfg), sealed: { net: e.centre.net, dd: e.centre.dd, lots: e.centre.lots, envelope: e.envelope.centre } };
      });
    });
  }

  const fc = readSealed<{ symbols: { symbol: Sym; candidates: { role: string; status: string; label: string; id: string; cfg: Cfg; training: { centreNet: number; centreDd: number; lots: number; centreEnvelope: Subject['sealed'] extends infer T ? (T extends { envelope: infer E } ? E : never) : never } }[] }[] }>(frozenCandidatesFile);

  return fc.symbols.flatMap((s) =>
    s.candidates.map((c) => ({ symbol: s.symbol, role: c.role, status: c.status, label: c.label, id: c.id, cfg: S.canonicalCfg(c.cfg), sealed: { net: c.training.centreNet, dd: c.training.centreDd, lots: c.training.lots, envelope: c.training.centreEnvelope } }))
  );
};

// ----- one replay and its ledger, metrics, trades, annual table and signal trace -----

const doors = new Map<Sym, Door>();
const doorOf = async (sym: Sym) => {
  const d = doors.get(sym) ?? (await openStudyDoor(sym, doorName, 'diagnostic', `${tag}report-only CPU replays of frozen candidates (exports)`));

  doors.set(sym, d);
  return d;
};

const sessionIndex = (door: Door) => new Map(door.dates.map((d, i) => [d, i]));

const analyse = async (s: Subject) => {
  const door = await doorOf(s.symbol);
  const rp = replay(door, { quad: quadOf(s.cfg as never), controls: s.cfg.controls }, armOptions.D);
  const L: Ledger = toLedger(rp);

  reconcile(rp, L); // throws on any discrepancy with the engine (fail closed)

  const rec = rp.rec as unknown as SRec;
  const pts = portfolioPath(L);
  const endT = L.endT;
  const idx = sessionIndex(door);
  const lots = L.lots;
  const risks = lots.map((l) => tradeRisk(l, endT));
  const closed = lots.filter((l) => !l.open);
  const wins = closed.filter((l) => l.net > 0);
  const losses = closed.filter((l) => l.net < 0);
  const sumWin = wins.reduce((a, l) => a + l.net, 0);
  const sumLoss = losses.reduce((a, l) => a + l.net, 0);
  const costs = lots.reduce((a, l) => a + l.costs, 0);
  const interest = lots.reduce((a, l) => a + l.interest, 0);
  const net = pts.at(-1)!.m;
  const realized = pts.at(-1)!.r;
  const openLot = lots.find((l) => l.open) ?? null;
  const exitDate = (l: LotLedger) => (l.open ? L.endDate : l.fills.at(-1)!.date);
  const sessionsHeld = (l: LotLedger) => idx.get(exitDate(l))! - idx.get(l.entryDate)!;
  const days = risks.map((r) => r.days);
  const sess = lots.map(sessionsHeld);
  // invested sessions: a lot held at any time during the session (entry date ≤ d ≤ exit date, or the door's end)
  const invested = new Set<string>();

  for (const l of lots) for (let i = idx.get(l.entryDate)!; i <= idx.get(exitDate(l))!; i++) invested.add(door.dates[i]!);

  const mdd = markedDrawdown(pts, 'marked');
  const mddLiq = markedDrawdown(pts, 'liquidation');
  const bdLiq = bankedDrawdown(pts, 'liquidation');
  const bdMarked = bankedDrawdown(pts, 'marked');
  const rdd = realizedDrawdown(pts);
  const worstPl = risks.reduce((a, r) => (r.principalLossLiq > a.v ? { v: r.principalLossLiq, id: r.id, date: r.principalLossDate } : a), { v: 0, id: null as number | null, date: null as string | null });
  const worstPlMarked = Math.max(0, ...risks.map((r) => r.principalLossMarked));
  const maes = lots.map((l) => l.canonicalMae!).filter(Number.isFinite);
  // the sealed GPU centre and envelope must be reproduced (CPU = GPU, gate E4): net, DD and lots exactly; the envelope's
  // liquidation BD / PL against the ledger's own computation (relative 1e-9)
  const env = rec && (rec as SRec & { envelope?: unknown }).envelope ? checkEnvelope((rec as SRec & { envelope?: unknown }).envelope, s.label) : null;
  const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const check = {
    sealedNet: s.sealed ? rec.net === s.sealed.net : null,
    sealedDd: s.sealed ? rec.dd === s.sealed.dd : null,
    sealedLots: s.sealed ? rec.lots === s.sealed.lots : null,
    // the record's net and DD are cent-rounded (recordOf); the ledger's are exact: compare in cents
    ledgerNet: r2(net) === rec.net,
    ledgerDd: r2(mdd.max) === rec.dd,
    ledgerBdLiqVsSealed: s.sealed ? close(bdLiq.max, s.sealed.envelope.bankedDdLiquidation) : null,
    ledgerPlLiqVsSealed: s.sealed ? close(worstPl.v, s.sealed.envelope.principalLossLiquidation) : null,
    ledgerBdMarkedVsSealed: s.sealed ? close(bdMarked.max, s.sealed.envelope.bankedDdMarked) : null,
    ledgerPlMarkedVsSealed: s.sealed ? close(worstPlMarked, s.sealed.envelope.principalLossMarked) : null,
    envelopeOnReplay: env
  };
  const ok = Object.entries(check).every(([k, v]) => k === 'envelopeOnReplay' || v === null || v === true);

  // trades
  const trades = lots.map((l, i) => {
    const r = risks[i]!;
    const engineLot = rp.result.lots[i]!;
    const last = l.fills.at(-1);
    const worstMark = l.marks.reduce((a, k) => (k.pnl < a.pnl ? k : a), l.marks[0] ?? { pnl: Infinity, t: NaN });
    const maeT = !l.open && l.net < worstMark.pnl ? last!.t : worstMark.t;
    const gross = l.net + l.costs + l.interest;

    return {
      symbol: s.symbol,
      candidate_role: s.role,
      candidate_status: s.status,
      phenotype_id: s.id,
      lot: l.id,
      kind: l.kind,
      status: l.open ? 'open_at_window_end_marked' : 'closed',
      decision_utc: utc(engineLot.trade.dT),
      decision_et: et(engineLot.trade.dT),
      decision_price: engineLot.trade.dPrice,
      entry_utc: utc(l.entryT),
      entry_et: et(l.entryT),
      entry_raw_price: l.entryRaw,
      entry_fill_price_after_cost: l.entryPrice,
      shares: l.shares0,
      notional_usd: l.principal0,
      exit_utc: l.open ? '' : utc(last!.t),
      exit_et: l.open ? '' : et(last!.t),
      exit_raw_price: l.open ? '' : last!.raw,
      exit_fill_price_after_cost: l.open ? '' : last!.price,
      mark_price_at_window_end: l.open ? l.marks.at(-1)!.price : '',
      exit_reason: l.open ? 'open (marked at the window end; exit cost not charged)' : last!.reason,
      exit_fills: l.fills.length,
      hold_calendar_days: r.days,
      hold_sessions: sessionsHeld(l),
      gross_pnl_usd: r2(gross),
      costs_usd: r2(l.costs),
      interest_usd: r2(l.interest),
      net_pnl_usd: r2(l.net),
      net_pct_of_notional: r4(l.net / l.principal0),
      mae_usd: r2(l.canonicalMae!),
      mae_pct_of_notional: r4(l.canonicalMae! / l.principal0),
      mae_utc: utc(maeT),
      mae_et: et(maeT),
      principal_loss_liq_usd: r2(r.principalLossLiq),
      principal_loss_marked_usd: r2(r.principalLossMarked),
      peak_profit_usd: r2(r.peakProfit),
      peak_profit_date: r.peakDate ?? '',
      peak_to_trough_usd: r2(r.maxDeclineFromPeak),
      giveback_above_breakeven_usd: r2(r.maxGivebackAboveBreakeven),
      giveback_to_exit_usd: r.givebackToExit === null ? '' : r2(r.givebackToExit)
    };
  });

  // annual table (calendar years of the window; zero-trade years included); net change of the marked net between year-end
  // marks, realized net of the fills dated in the year
  const years: number[] = [];

  for (let y = Number(door.dates[0]!.slice(0, 4)); y <= Number(L.endDate.slice(0, 4)); y++) years.push(y);

  const markAtYearEnd = (y: number) => {
    let v = 0;

    for (const p of pts) if (p.date <= `${y}-12-31`) v = p.m;
    return v;
  };
  const annual = years.map((y) => {
    const inY = (d: string) => d.startsWith(`${y}-`);
    const entered = lots.filter((l) => inY(l.entryDate));
    const exited = closed.filter((l) => inY(l.fills.at(-1)!.date));
    const realizedY = lots.reduce((a, l) => a + l.fills.filter((f) => inY(f.date)).reduce((b, f) => b + f.net, 0), 0);
    const change = markAtYearEnd(y) - (y === years[0] ? 0 : markAtYearEnd(y - 1));

    return {
      symbol: s.symbol,
      candidate_role: s.role,
      phenotype_id: s.id,
      year: y,
      marked_net_change_usd: r2(change),
      net_return_pct_of_100k: r4(change / C0),
      realized_net_usd: r2(realizedY),
      trades_entered: entered.length,
      trades_exited: exited.length,
      winners_exited: exited.filter((l) => l.net > 0).length,
      losers_exited: exited.filter((l) => l.net < 0).length,
      open_at_year_end: lots.some((l) => l.entryDate <= `${y}-12-31` && (l.open || l.fills.at(-1)!.date > `${y}-12-31`)) ? 1 : 0,
      zero_trade_year: entered.length === 0 && exited.length === 0 ? 1 : 0
    };
  });

  // the D1 signal/eligibility trace (event format): the book's virtual trades — decision (the entry opportunity the
  // standalone state machine generated), fill (the actual entry), exit fills — and the book's own counters
  const book = rp.books.find((b) => b.book === 'D1:VGT')!;
  const events = book.trades.flatMap((v) => [
    { symbol: s.symbol, candidate_role: s.role, phenotype_id: s.id, trade: v.id, kind: v.kind, event: 'decision', utc: utc(v.dT), et: et(v.dT), price: v.dPrice, reason: v.kind === 'deep' ? 'deep-dip trailing-buy trigger' : 'post-exit continuation trigger', funded: v.eS >= 0 ? 1 : 0 },
    ...(v.eS >= 0 ? [{ symbol: s.symbol, candidate_role: s.role, phenotype_id: s.id, trade: v.id, kind: v.kind, event: 'entry_fill', utc: utc(v.eT), et: et(v.eT), price: v.eRaw, reason: 'entry fill (raw price; cost inside the fill price)', funded: 1 }] : []),
    ...v.fills.map((f) => ({ symbol: s.symbol, candidate_role: s.role, phenotype_id: s.id, trade: v.id, kind: v.kind, event: (f as { partial?: boolean }).partial ? 'partial_exit_fill' : 'exit_fill', utc: utc((f as { t: number }).t), et: et((f as { t: number }).t), price: (f as { raw: number }).raw, reason: (f as { reason: string }).reason, funded: 1 })),
    ...(v.open ? [{ symbol: s.symbol, candidate_role: s.role, phenotype_id: s.id, trade: v.id, kind: v.kind, event: 'open_at_window_end', utc: utc(endT), et: et(endT), price: '', reason: 'still open at the door end (marked)', funded: 1 }] : [])
  ]);
  const unfunded = book.trades.filter((v) => v.eS < 0).length;

  const metrics = {
    symbol: s.symbol,
    role: s.role,
    status: s.status,
    label: s.label,
    id: s.id,
    cell: s.cfg.cell,
    window: `${door.dates[0]} → ${L.endDate} (${door.dates.length} sessions; door ${doorName})`,
    reconciliation: { engine: 'exact (reconcile(): every engine minute-mark change, the DD and its instants, every lot net, MAE and best mark)', check, ok },
    pnl: { grossUsd: r2(net + costs + interest), costsUsd: r2(costs), interestUsd: r2(interest), netUsd: r2(net), realizedUsd: r2(realized), unrealizedUsd: r2(net - realized), totalReturnPctOf100k: r4(net / C0), denominator: 'the fixed $100,000 per-trade notional C0 (not peak equity)' },
    endOfWindow: openLot ? { open: true, lot: openLot.id, entry: openLot.entryDate, markedValueUsd: r2(openLot.net), shares: openLot.marks.at(-1)!.shares, markPrice: openLot.marks.at(-1)!.price, marketValueMultiple: r4((openLot.marks.at(-1)!.shares * openLot.marks.at(-1)!.price) / openLot.principal0), shareOfNet: net > 0 ? r4(openLot.net / net) : 'undefined (net ≤ 0)' } : { open: false },
    activity: {
      trades: lots.length,
      closed: closed.length,
      open: lots.length - closed.length,
      winRate: closed.length ? r4(wins.length / closed.length) : 'undefined (no closed trade)',
      meanTradeUsd: closed.length ? r2(closed.reduce((a, l) => a + l.net, 0) / closed.length) : 'undefined (no closed trade)',
      medianTradeUsd: closed.length ? r2(tailOf(closed.map((l) => l.net)).median) : 'undefined (no closed trade)',
      profitFactor: losses.length ? r4(sumWin / -sumLoss) : wins.length ? 'undefined (no losing trade)' : 'undefined (no closed trade)',
      largestWinUsd: wins.length ? r2(Math.max(...wins.map((l) => l.net))) : null,
      largestLossUsd: losses.length ? r2(Math.min(...losses.map((l) => l.net))) : null,
      holdCalendarDays: lots.length ? { mean: r2(days.reduce((a, b) => a + b, 0) / days.length), max: Math.max(...days) } : null,
      holdSessions: lots.length ? { mean: r2(sess.reduce((a, b) => a + b, 0) / sess.length), max: Math.max(...sess) } : null,
      investedSessions: invested.size,
      sessions: door.dates.length,
      timeInvestedShare: r4(invested.size / door.dates.length),
      idleShare: r4(1 - invested.size / door.dates.length),
      yearsWithEntries: new Set(lots.map((l) => l.entryDate.slice(0, 4))).size,
      bookDecisions: book.trades.length,
      bookSignals: book.signals,
      unfundedDecisions: unfunded
    },
    risk: {
      markedDd: { usd: r2(mdd.max), pctOf100k: r4(mdd.max / C0), peak: mdd.peakDate, peakUtc: utc(mdd.peakT), trough: mdd.troughDate, troughUtc: utc(mdd.troughT), recovery: mdd.recoveryDate, limit: ceiling, pass: mdd.max <= ceiling, pass35k: mdd.max <= secondaryCeiling, sampling: 'every regular-session minute close while a lot is held and every session close (strict tracker)' },
      markedDdLiquidationTwin: { usd: r2(mddLiq.max), peak: mddLiq.peakDate, trough: mddLiq.troughDate },
      bankedDdLiquidation: { usd: r2(bdLiq.max), pctOf100k: r4(bdLiq.max / C0), high: bdLiq.highDate, trough: bdLiq.troughDate, limit: bankedDdLimit, pass: bdLiq.max <= bankedDdLimit },
      bankedDdMarked: { usd: r2(bdMarked.max), high: bdMarked.highDate, trough: bdMarked.troughDate },
      principalLossLiquidation: { usd: r2(worstPl.v), pctOfPrincipal: r4(worstPl.v / C0), lot: worstPl.id, date: worstPl.date, limit: principalLossLimit, pass: worstPl.v <= principalLossLimit },
      principalLossMarked: { usd: r2(worstPlMarked) },
      realizedEquityDd: { usd: r2(rdd.max), peak: rdd.peakDate, trough: rdd.troughDate, note: 'the strict drawdown of the banked (realized) net; distinct from banked-capital DD and principal loss' },
      losingStreaks: losingStreaks(L),
      worstTrade: closed.length ? (() => {
        const w = closed.reduce((a, l) => (l.net < a.net ? l : a));

        return { lot: w.id, entry: w.entryDate, exit: w.fills.at(-1)!.date, netUsd: r2(w.net), reason: w.fills.at(-1)!.reason };
      })() : null,
      maeDistributionUsd: maes.length ? { n: maes.length, median: r2(tailOf(maes).median), p10Worst: r2(-tailOf(maes.map((x) => -x)).p90), worst: r2(Math.min(...maes)) } : null
    },
    files: {}
  };

  return { metrics, trades, annual, events, ok };
};

const exportsCmd = async () => {
  const subs = subjects();
  const rows: Record<string, unknown>[] = [];
  const allTrades: Record<string, unknown>[] = [];
  const allAnnual: Record<string, unknown>[] = [];
  const allEvents: Record<string, unknown>[] = [];
  let failed = 0;

  for (const s of subs) {
    const a = await analyse(s);
    const base = `${s.symbol}-${s.role}`;

    if (!a.ok) {
      failed++;
      console.error(`${s.symbol} ${s.role} ${s.id}: reconciliation / cross-check FAILED ${JSON.stringify(a.metrics.reconciliation.check)}`);
    }
    writeCsv(path.join(outRoot, 'trades', `${base}.csv`), a.trades);
    writeCsv(path.join(outRoot, 'annual', `${base}.csv`), a.annual);
    writeCsv(path.join(outRoot, 'signals', `${base}.csv`), a.events);
    a.metrics.files = { trades: `trades/${base}.csv`, annual: `annual/${base}.csv`, signals: `signals/${base}.csv` };
    rows.push(a.metrics);
    allTrades.push(...a.trades);
    allAnnual.push(...a.annual);
    allEvents.push(...a.events);
    console.log(`${s.symbol} ${s.role}: net ${a.metrics.pnl.netUsd}, ${a.trades.length} trades, reconciliation ${a.ok ? 'ok' : 'FAILED'}`);
  }

  writeCsv(path.join(outRoot, 'trades', 'ALL_TRADES.csv'), allTrades);
  writeCsv(path.join(outRoot, 'annual', 'ALL_ANNUAL.csv'), allAnnual);
  writeCsv(path.join(outRoot, 'signals', 'ALL_EVENTS.csv'), allEvents);
  writeJson(path.join(diagDir, 'exports.json'), {
    kind: `${tag}MSD1-A01 training exports of the frozen candidates (report-only; canonical CPU engine, purpose diagnostic)`,
    window: test ? 'D19 (test)' : `${chronology.firstSession} → ${chronology.developmentEnd} (D24)`,
    basis: 'each candidate’s continuous standalone run on its symbol’s door from 2016-01-04, arm D options (D1 of the symbol only), 5 bps per side inside the fill prices, 11 % simple interest by calendar day; the ledger re-marked from the raw minute bars (src/vg-l0-risk-metrics) and reconciled exactly with the engine; a lot open at the window end is marked, never closed',
    eventTrace: 'signals/<SYM>-<role>.csv: the D1 book’s virtual trades in the standalone run — decision = the entry opportunity the standalone state machine generated (a deep-dip trailing-buy trigger or a post-exit continuation trigger; the dip arming before it is not exposed), entry_fill = the actual entry, exit fills with their reasons. In a standalone run every decision is funded (one book, one slot). The book arms only while flat, so opportunities that would have arisen while a lot was held are NOT generated: an independent eligibility trace needs instrumentation (NEXT.md)',
    candidates: rows,
    failed,
    finished: new Date().toISOString()
  });
  if (failed) process.exitCode = 1;
};

// ----- historical references: N/original's two D1 books standalone on their own symbol (AD8) -----

const referencesCmd = async () => {
  const ref = references().NORIG;
  const cell = a3CellOf(ref.cfg.cell);
  const out: Record<string, unknown>[] = [];

  for (const slot of ['VGT', 'GDX'] as const) {
    const sym: Sym = slot;
    const st = cell[slot];
    const cfg = S.cfgOf(S.cellOf(S.cellIdOf('D', { d1: st })), { ...ref.cfg.d1[slot] }, S.controlValuesOf(ref.cfg, slot), S.entryDayOf(ref.cfg, slot), S.growthOff);
    const a = await analyse({ symbol: sym, role: `REF-NORIG-D1${slot}`, status: 'historical reference', label: `N/original D1·${slot} book (standalone on ${sym})`, id: S.cfgId(cfg), cfg, sealed: null });

    writeCsv(path.join(outRoot, 'trades', `REF-NORIG-D1${slot}.csv`), a.trades);
    writeCsv(path.join(outRoot, 'annual', `REF-NORIG-D1${slot}.csv`), a.annual);
    out.push({ ...a.metrics, files: { trades: `trades/REF-NORIG-D1${slot}.csv`, annual: `annual/REF-NORIG-D1${slot}.csv` } });
    console.log(`REF N/original D1·${slot} on ${sym}: net ${a.metrics.pnl.netUsd}, DD ${a.metrics.risk.markedDd.usd}, ${a.trades.length} trades`);
  }
  writeJson(path.join(diagDir, 'references.json'), {
    kind: `${tag}historical references (report-only; AD8)`,
    source: ref.source,
    selectionHistory: 'N/original = Assignment 3 C24 informed lane (GD.VB R2#1 profit), selected on 2016–2024 development data from a lane seeded by incumbents (VG #2 Balanced, New L0 lineage) that were chosen with 2025–2026 in view at earlier stages; its two D1 books are evaluated here standalone (each without the other and without Growth) — never members, seeds, ranks or candidates of this study',
    references: out,
    finished: new Date().toISOString()
  });
};

// ----- the D1 maximum-hold-window tail stress on pre-2016 daily data (standard §5.9; AD9) -----

const tailCmd = async () => {
  const subs = subjects();
  const rows: Record<string, unknown>[] = [];

  for (const s of subs) {
    const f = path.join(cacheDir, 'independent', `yahoo-${s.symbol}-daily-pre2016.json`);

    if (!fs.existsSync(f)) {
      rows.push({ symbol: s.symbol, role: s.role, available: false });
      continue;
    }

    const r = JSON.parse(fs.readFileSync(f, 'utf8')).chart.result[0];
    const ts: number[] = r.timestamp;
    const close: (number | null)[] = r.indicators.quote[0].close;
    const low: (number | null)[] = r.indicators.quote[0].low;
    const series = ts.map((t, i) => ({ date: new Date(t * 1000).toISOString().slice(0, 10), close: close[i], low: low[i] })).filter((x) => x.close && x.low && x.date < '2016-01-01') as { date: string; close: number; low: number }[];
    const p = S.partsOf(s.cfg);
    const hold = p.d1.maximumHoldDays; // calendar days (Study 8's box 3–30)
    const ctl = s.cfg.controls?.books?.['D1:VGT'];
    const mode = ctl?.hold?.mode ?? 'legacy';
    // the declared upper bound of the hold: the configured calendar days (legacy), the adaptive extension (adaptive), or —
    // when the hold is disabled (family C) — 60 calendar days, the top of Assignment 2's extended-hold box (declared bound)
    const bound = mode === 'adaptive' ? Math.max(hold, (ctl!.hold as { extendedHoldDays: number }).extendedHoldDays) : mode === 'disabled' ? 60 : hold;
    const losses: { date: string; loss: number; lossAtWorstLow: number }[] = [];

    for (let i = 0; i < series.length; i++) {
      const end = Date.parse(`${series[i]!.date}T00:00:00Z`) + bound * 86_400_000;
      let j = i;
      let worstLow = series[i]!.close;

      while (j + 1 < series.length && Date.parse(`${series[j + 1]!.date}T00:00:00Z`) <= end) {
        j++;
        worstLow = Math.min(worstLow, series[j]!.low);
      }

      const days = (Date.parse(`${series[j]!.date}T00:00:00Z`) - Date.parse(`${series[i]!.date}T00:00:00Z`)) / 86_400_000;
      const sh = C0 / (series[i]!.close * 1.0005);
      const interestCost = (C0 * 0.11 * days) / 365;
      const atEnd = sh * series[j]!.close * 0.9995 - C0 - interestCost;
      const atLow = sh * worstLow * 0.9995 - C0 - interestCost;

      losses.push({ date: series[i]!.date, loss: Math.max(0, -atEnd), lossAtWorstLow: Math.max(0, -atLow) });
    }

    const lv = losses.map((x) => x.loss).sort((a, b) => a - b);
    const worst = losses.reduce((a, x) => (x.loss > a.loss ? x : a), losses[0]!);
    const worstLow = losses.reduce((a, x) => (x.lossAtWorstLow > a.lossAtWorstLow ? x : a), losses[0]!);

    rows.push({
      symbol: s.symbol,
      role: s.role,
      id: s.id,
      available: true,
      reference: `${series[0]!.date} → ${series.at(-1)!.date} daily (Yahoo split-adjusted closes and lows; disjoint from every door; daily resolution)`,
      holdBoundCalendarDays: bound,
      holdMode: mode,
      entries: losses.length,
      lossAtHoldEnd: { p95: r2(lv[Math.floor(0.95 * (lv.length - 1))]!), worst: r2(worst.loss), worstDate: worst.date },
      lossAtWorstDailyLowInsideWindow: { worst: r2(worstLow.lossAtWorstLow), worstDate: worstLow.date },
      note: 'a $100,000 lot bought at each session close (+5 bps) and held over the book’s maximum-hold window (or its declared upper bound), 11 % simple interest; price-only; ignores the book’s own stops and entry rule (a stress path, not a backtest)'
    });
    console.log(`${s.symbol} ${s.role}: tail p95 ${rows.at(-1)!.lossAtHoldEnd ? (rows.at(-1)!.lossAtHoldEnd as { p95: number }).p95 : ''}`);
  }
  writeJson(path.join(diagDir, 'tail-stress.json'), { kind: `${tag}D1 maximum-hold-window tail stress (standard §5.9; report-only; AD9)`, rows, finished: new Date().toISOString() });
};

switch (cmd) {
  case 'exports':
    await exportsCmd();
    break;
  case 'references':
    await referencesCmd();
    break;
  case 'tail':
    await tailCmd();
    break;
  default:
    throw new Error('diagnostics.ts exports|references|tail');
}
