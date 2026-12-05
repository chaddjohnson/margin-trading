// MSD1-A02 S4 (assignment02/PROTOCOL.md §4) — NON-OFFICIAL diagnostic CPU replays on D24 (GPU_POLICY_PURPOSE=diagnostic):
//   L  every frozen candidate on the MERGED code through A01's legacy path (the symbol in the VGT-named slot), its trades and
//      signal trace formatted exactly as A01 exported them and compared with A01's sealed exports cell for cell;
//   P  the same candidate as a ONE-book Phase 12 D1 pool (D1:<SYM>, emergency OFF), compared with L field for field
//      (funded lots, virtual trades) and with the sealed GPU centre and envelope; evaluated twice (determinism).
// Also writes per-lot path and liquidity extras for S6/S7 (the cap path marks, entry/exit dollar volume) and the common
// session calendar (dates, open and close instants) of the seven D24 doors. Nothing here is official evidence; no pooled
// figure of a multi-book pool is computed.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/baseline.ts [SYM,…]
import fs from 'node:fs';
import path from 'node:path';
import { replay, toLedger, reconcile } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { tradeRisk } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import type { LotLedger } from '../../../src/vg-l0-risk-metrics/ledger.ts';
import { quadOf } from '../../../src/vg-l0-full-joint/space.ts';
import { armOptions } from '../../../src/multi-security-d1-pool/context.ts';
import { evaluatePool, envelopeOfPool, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { candidateId } from '../../../src/d1-pools/config.ts';
import { topologyId } from '../../../src/d1-pools/topology.ts';
import { secondsPerYear } from '../../../src/shared-margin-portfolio/strategy.ts';
import {
  type Sym,
  SYMBOLS,
  a02Results,
  csvText,
  et,
  frozenCandidates,
  openDoorA02,
  poolCandidateOf,
  poolDoorFrom,
  r2,
  r4,
  rel,
  requireDiagnostic,
  researchDir,
  sha256Text,
  tickerSymDoor,
  utc,
  writeCsv,
  writeJson
} from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/baseline.ts');

const only = process.argv[2] ? process.argv[2].split(',') : null;
const outDir = path.join(a02Results, 'baseline');
const CAPS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180];
const COST = 5 / 10_000;
const RATE = 0.11;
const BUDGET = 100_000;

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

// a lot or virtual trade without its book/symbol labels (the only intended difference between the two paths)
const unlabel = (x: unknown): unknown =>
  JSON.parse(JSON.stringify(x, (k, v) => (k === 'book' || k === 'symbol' || k === 'family' ? undefined : v)));
const same = (a: unknown, b: unknown) => JSON.stringify(unlabel(a)) === JSON.stringify(unlabel(b));
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const csvRows = (text: string) => text.trimEnd().split('\n');
const diffRows = (mine: string, theirs: string) => {
  const a = csvRows(mine);
  const b = csvRows(theirs);
  const n = Math.max(a.length, b.length);
  const diffs: { row: number; mine: string | null; a01: string | null }[] = [];

  for (let i = 0; i < n; i++) if (a[i] !== b[i]) diffs.push({ row: i, mine: a[i] ?? null, a01: b[i] ?? null });
  return { rows: a.length, a01Rows: b.length, differing: diffs.length, first: diffs.slice(0, 3) };
};

const calendars: Record<string, { dates: string[]; open: number[]; close: number[]; firstBar: number[] }> = {};
const results: unknown[] = [];
const extras: Record<string, unknown>[] = [];
const capRows: Record<string, unknown>[] = [];
const started = new Date().toISOString();

for (const sym of SYMBOLS as readonly Sym[]) {
  if (only && !only.includes(sym)) continue;

  const door = await openDoorA02(sym, 'D24', 'S4 disabled-mode baseline + Phase 12 one-book mapping (CPU diagnostic replays of frozen candidates)');
  const sd = door.sym.VGT;
  const ds = sd.ds;
  const hist = sd.history;
  const idx = new Map(door.dates.map((d, i) => [d, i]));
  const tsd = tickerSymDoor(sym, door);
  const pdoor = poolDoorFrom(`MSD1-A02:${sym}:D24`, [tsd], door);

  calendars[sym] = {
    dates: [...door.dates],
    open: hist.map((h) => h.openTime),
    close: hist.map((h) => h.closeTime),
    firstBar: Array.from({ length: ds.sessionCount }, (_, s) => ds.bTime[ds.sBarStart[s]!]!)
  };

  const dollarVolume = (s: number) => hist[s]!.bars.reduce((a, b) => a + b.close * b.volume, 0);
  const minuteDollarVolume = (s: number, t: number) => {
    const b = hist[s]!.bars.find((x) => x.time === t);

    return b ? b.close * b.volume : null;
  };

  for (const f of frozenCandidates().filter((c) => c.symbol === sym)) {
    const t0 = Date.now();
    // ---------- L: the legacy path on the merged code (A01's replay, ledger and reconciliation) ----------
    const rp = replay(door, { quad: quadOf(f.cfg as never), controls: f.cfg.controls }, armOptions.D);
    const L = toLedger(rp);

    reconcile(rp, L);

    const rec = rp.rec as unknown as { net: number; dd: number; lots: number };
    const lots = L.lots;
    const endT = L.endT;
    const risks = lots.map((l) => tradeRisk(l, endT));
    const exitDate = (l: LotLedger) => (l.open ? L.endDate : l.fills.at(-1)!.date);
    const sessionsHeld = (l: LotLedger) => idx.get(exitDate(l))! - idx.get(l.entryDate)!;
    const tradeRows = lots.map((l, i) => {
      const r = risks[i]!;
      const engineLot = rp.result.lots[i]!;
      const last = l.fills.at(-1);
      const worstMark = l.marks.reduce((a, k) => (k.pnl < a.pnl ? k : a), l.marks[0] ?? { pnl: Infinity, t: NaN });
      const maeT = !l.open && l.net < worstMark.pnl ? last!.t : worstMark.t;
      const gross = l.net + l.costs + l.interest;

      return {
        symbol: f.symbol,
        candidate_role: f.role,
        candidate_status: f.status,
        phenotype_id: f.id,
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
    const book = rp.books.find((b) => b.book === 'D1:VGT')!;
    const eventRows = book.trades.flatMap((v) => [
      { symbol: f.symbol, candidate_role: f.role, phenotype_id: f.id, trade: v.id, kind: v.kind, event: 'decision', utc: utc(v.dT), et: et(v.dT), price: v.dPrice, reason: v.kind === 'deep' ? 'deep-dip trailing-buy trigger' : 'post-exit continuation trigger', funded: v.eS >= 0 ? 1 : 0 },
      ...(v.eS >= 0 ? [{ symbol: f.symbol, candidate_role: f.role, phenotype_id: f.id, trade: v.id, kind: v.kind, event: 'entry_fill', utc: utc(v.eT), et: et(v.eT), price: v.eRaw, reason: 'entry fill (raw price; cost inside the fill price)', funded: 1 }] : []),
      ...v.fills.map((x) => ({ symbol: f.symbol, candidate_role: f.role, phenotype_id: f.id, trade: v.id, kind: v.kind, event: x.partial ? 'partial_exit_fill' : 'exit_fill', utc: utc(x.t), et: et(x.t), price: x.raw, reason: x.reason, funded: 1 })),
      ...(v.open ? [{ symbol: f.symbol, candidate_role: f.role, phenotype_id: f.id, trade: v.id, kind: v.kind, event: 'open_at_window_end', utc: utc(endT), et: et(endT), price: '', reason: 'still open at the door end (marked)', funded: 1 }] : [])
    ]);
    const tag = `${f.symbol}-${f.role}`;
    const mineTrades = csvText(tradeRows);
    const mineEvents = csvText(eventRows);
    const a01Trades = fs.readFileSync(path.join(researchDir, 'trades', `${tag}.csv`), 'utf8');
    const a01Events = fs.readFileSync(path.join(researchDir, 'signals', `${tag}.csv`), 'utf8');
    const legacy = {
      tradesCsv: { equal: mineTrades === a01Trades, sha256Mine: sha256Text(mineTrades), sha256A01: sha256Text(a01Trades), ...diffRows(mineTrades, a01Trades) },
      signalsCsv: { equal: mineEvents === a01Events, sha256Mine: sha256Text(mineEvents), sha256A01: sha256Text(a01Events), ...diffRows(mineEvents, a01Events) },
      sealedCentre: { net: rec.net === f.sealed.net, dd: rec.dd === f.sealed.dd, lots: rec.lots === f.sealed.lots, values: { net: rec.net, dd: rec.dd, lots: rec.lots } }
    };

    // ---------- P: the Phase 12 one-book pool (D1:<SYM>, emergency OFF) ----------
    const cand = poolCandidateOf([f]);
    const x = runPoolCandidate(pdoor, cand, {}, true, false, { cache: false });
    const prec = evaluatePool(pdoor, cand, {}, { cache: false });
    const prec2 = evaluatePool(pdoor, cand, {}, { cache: false });
    const env = envelopeOfPool(pdoor, x, {});
    const vLegacy = book.trades;
    const vPool = x.books[0]!.trades;
    const lotMismatch = x.result.lots.length !== rp.result.lots.length ? -1 : x.result.lots.filter((l, i) => !same(l, rp.result.lots[i])).length;
    const vMismatch = vPool.length !== vLegacy.length ? -1 : vPool.filter((v, i) => !same(v, vLegacy[i])).length;
    const dec = x.result.decisions[`D1:${sym}`]!;
    const pool = {
      candidateId: candidateId(cand),
      topologyId: topologyId(cand.topology),
      book: `D1:${sym}`,
      lotsEqualLegacy: lotMismatch === 0,
      lotMismatch,
      virtualTradesEqualLegacy: vMismatch === 0,
      virtualMismatch: vMismatch,
      decisions: dec,
      sealedCentre: { net: prec.net === f.sealed.net, dd: prec.dd === f.sealed.dd, lots: prec.lots === f.sealed.lots },
      envelope: {
        bankedDdLiquidation: close(env.bankedDdLiquidation, f.sealed.envelope.bankedDdLiquidation),
        principalLossLiquidation: close(env.principalLossLiquidation, f.sealed.envelope.principalLossLiquidation),
        bankedDdMarked: close(env.bankedDdMarked, f.sealed.envelope.bankedDdMarked),
        principalLossMarked: close(env.principalLossMarked, f.sealed.envelope.principalLossMarked)
      },
      deterministic: JSON.stringify(prec) === JSON.stringify(prec2),
      recordSha256: sha256Text(JSON.stringify(prec))
    };
    const ok =
      legacy.tradesCsv.equal &&
      legacy.signalsCsv.equal &&
      Object.values(legacy.sealedCentre).slice(0, 3).every((v) => v === true) &&
      pool.lotsEqualLegacy &&
      pool.virtualTradesEqualLegacy &&
      dec.refused === 0 &&
      Object.values(pool.sealedCentre).every(Boolean) &&
      Object.values(pool.envelope).every(Boolean) &&
      pool.deterministic;

    results.push({ symbol: f.symbol, role: f.role, id: f.id, label: f.label, legacy, pool, ok, seconds: (Date.now() - t0) / 1000 });
    console.log(`${tag} ${ok ? 'OK' : 'DIFFERS'} (legacy csv ${legacy.tradesCsv.equal}/${legacy.signalsCsv.equal}; pool lots ${pool.lotsEqualLegacy}, virtual ${pool.virtualTradesEqualLegacy}, sealed ${JSON.stringify(pool.sealedCentre)}, envelope ${Object.values(pool.envelope).every(Boolean)}, det ${pool.deterministic}) ${((Date.now() - t0) / 1000).toFixed(1)} s`);

    // ---------- per-lot extras (S6 cap path marks, S7 liquidity) from the legacy ledger ----------
    for (const [i, l] of lots.entries()) {
      const s0 = idx.get(l.entryDate)!;
      const s1 = idx.get(exitDate(l))!;
      const xT = l.open ? endT : l.fills.at(-1)!.t;
      const entryMin = minuteDollarVolume(s0, l.entryT);
      const exitMin = l.open ? null : minuteDollarVolume(s1, xT);
      const dv0 = dollarVolume(s0);
      const dv1 = dollarVolume(s1);

      extras.push({
        symbol: f.symbol,
        candidate_role: f.role,
        phenotype_id: f.id,
        lot: l.id,
        open: l.open ? 1 : 0,
        entry_date: l.entryDate,
        exit_date: exitDate(l),
        entry_session: s0,
        exit_session: s1,
        hold_calendar_days: risks[i]!.days,
        net_usd: r2(l.net),
        partial_fills: l.fills.filter((z) => z.partial).length,
        entry_session_dollar_volume: r2(dv0),
        exit_session_dollar_volume: r2(dv1),
        entry_participation_session: r4(BUDGET / dv0),
        exit_participation_session: r4(BUDGET / dv1),
        entry_minute_dollar_volume: entryMin === null ? '' : r2(entryMin),
        exit_minute_dollar_volume: exitMin === null ? '' : r2(exitMin),
        entry_minute_participation: entryMin ? r4(BUDGET / entryMin) : '',
        exit_minute_participation: exitMin ? r4(BUDGET / exitMin) : '',
        entry_at_closing_print: entryMin === null ? 1 : 0,
        exit_at_closing_print: !l.open && exitMin === null ? 1 : 0
      });

      for (const C of CAPS) {
        const capDate = addDays(l.entryDate, C);
        const sc = door.dates.findIndex((d) => d >= capDate);
        const base = { symbol: f.symbol, candidate_role: f.role, phenotype_id: f.id, lot: l.id, cap_days: C, entry_date: l.entryDate, exit_date: exitDate(l), censored: l.open ? 1 : 0, original_net_usd: r2(l.net), hold_calendar_days: risks[i]!.days };

        if (sc < 0) {
          capRows.push({ ...base, cap_session: '', beyond_cap: l.open ? 'censored: the cap date is after 2024-12-31' : 0, remaining_days: '', remaining_sessions: '', cap_open_raw: '', cap_path_net_usd: '', delta_vs_original_usd: '', partial_before_cap: '' });
          continue;
        }

        const openT = ds.bTime[ds.sBarStart[sc]!]!;
        const beyond = xT > openT && (l.open || l.fills.at(-1)!.t > openT);

        if (!beyond) {
          capRows.push({ ...base, cap_session: door.dates[sc], beyond_cap: 0, remaining_days: '', remaining_sessions: '', cap_open_raw: '', cap_path_net_usd: '', delta_vs_original_usd: '', partial_before_cap: '' });
          continue;
        }

        const partialBefore = l.fills.filter((z) => z.t <= openT).length;
        const raw = ds.bOpen[ds.sBarStart[sc]!]!;
        const interest = l.principal0 * RATE * ((ds.sTime[sc]! - ds.sTime[s0]!) / secondsPerYear);
        const capNet = l.shares0 * raw * (1 - COST) - l.principal0 - interest;

        capRows.push({
          ...base,
          cap_session: door.dates[sc],
          beyond_cap: 1,
          remaining_days: dayDiff(door.dates[sc]!, exitDate(l)),
          remaining_sessions: s1 - sc,
          cap_open_raw: raw,
          cap_path_net_usd: partialBefore ? '' : r2(capNet),
          delta_vs_original_usd: partialBefore ? '' : r2(capNet - l.net),
          partial_before_cap: partialBefore
        });
      }
    }
  }
}

// the common calendar (brief §5: identical session calendar, session times and close times; never aligned or mutated)
const syms = Object.keys(calendars);
const ref = calendars[syms[0]!]!;
const calendarCheck = Object.fromEntries(
  syms.map((s) => {
    const c = calendars[s]!;

    return [s, { dates: JSON.stringify(c.dates) === JSON.stringify(ref.dates), open: JSON.stringify(c.open) === JSON.stringify(ref.open), close: JSON.stringify(c.close) === JSON.stringify(ref.close), sessions: c.dates.length }];
  })
);

fs.mkdirSync(outDir, { recursive: true });
writeJson(path.join(outDir, only ? `baseline-${only.join('_')}.json` : 'baseline.json'), {
  kind: 'MSD1-A02 S4 disabled-mode baseline and Phase 12 one-book mapping (NON-OFFICIAL CPU diagnostic, D24)',
  started,
  finished: new Date().toISOString(),
  purpose: process.env.GPU_POLICY_PURPOSE,
  node: process.version,
  execArgv: process.execArgv,
  comparisons: 'legacy path: A01-format trades and signal CSV text equal to the sealed A01 exports (cell for cell); record net/DD/lots equal to the sealed GPU centre. Pool path: funded lots and virtual trades equal to the legacy path (IEEE-754, labels excepted), record net/DD/lots equal to the sealed centre, envelope within relative 1e-9, two evaluations identical.',
  calendarCheck,
  calendarIdentical: Object.values(calendarCheck).every((c) => c.dates && c.open && c.close),
  candidates: results.length,
  ok: results.every((r) => (r as { ok: boolean }).ok),
  results
});
if (!only) {
  writeCsv(path.join(outDir, 'lots-extra.csv'), extras);
  writeCsv(path.join(a02Results, 'hold', 'cap-path-marks.csv'), capRows);
  writeJson(path.join(outDir, 'calendar.json'), { kind: 'the common D24 session calendar (development only)', symbols: syms, identical: Object.values(calendarCheck).every((c) => c.dates && c.open && c.close), dates: ref.dates, openTime: ref.open, closeTime: ref.close, firstBarTime: ref.firstBar });
}
console.log(`DONE ${results.length} candidates, ok=${results.every((r) => (r as { ok: boolean }).ok)} → ${rel(outDir)}`);
