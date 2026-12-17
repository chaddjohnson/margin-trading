// margin-replay — the human-readable report and the CSV files of one replay summary (pure).
import type { ClosedTrade, OpenPosition } from './accounting.ts';
import type { Summary } from './run.ts';

export const usd = (x: number | null | undefined) =>
  x === null || x === undefined || !Number.isFinite(x)
    ? '—'
    : `${x < 0 ? '-' : ''}$${Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (x: number, d: number) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x: number) => `${x >= 0 ? '' : '-'}${Math.abs(x).toFixed(2)}%`;

type Align = 'l' | 'r';

// A plain-text table: every cell in full (no truncation), columns as wide as their longest cell.
export const table = (head: string[], rows: string[][], align: Align[]) => {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (align[i] === 'r' ? c.padStart(w[i]!) : c.padEnd(w[i]!))).join('  ').trimEnd();

  return [line(head), w.map((x) => '-'.repeat(x)).join('  '), ...rows.map(line)].join('\n');
};

export const closedTable = (ts: readonly ClosedTrade[]) =>
  table(
    ['Trade', 'Book', 'Sym', 'Entry (ET)', 'Entry px', 'Exit (ET)', 'Exit px', 'Shares', 'Days', 'Sess', 'Exit reason', 'Gross P&L', 'Financing', 'Costs', 'Net P&L', 'Return', 'MAE', 'Cum. realized net'],
    ts.map((t) => [
      String(t.trade),
      t.book,
      t.symbol,
      t.entryEt.replace(' ET', ''),
      num(t.entryRaw, 4),
      t.exitEt.replace(' ET', ''),
      num(t.exitRaw, 4),
      num(t.shares, 4),
      num(t.holdingDays, 2),
      String(t.holdingSessions),
      `${t.emergencyExit ? 'EMERGENCY: ' : ''}${t.exitReason}${t.exitFills > 1 ? ` (${t.exitFills} fills)` : ''}`,
      usd(t.grossPnl),
      usd(-t.financing),
      usd(-t.costs),
      usd(t.netPnl),
      pct(t.returnPct),
      usd(t.mae),
      usd(t.cumulativeRealizedNet)
    ]),
    ['r', 'l', 'l', 'l', 'r', 'l', 'r', 'r', 'r', 'r', 'l', 'r', 'r', 'r', 'r', 'r', 'r', 'r']
  );

export const openTable = (ps: readonly OpenPosition[]) =>
  ps.length === 0
    ? '(none: the run ends flat)'
    : table(
        ['Trade', 'Book', 'Sym', 'Entry (ET)', 'Entry px', 'Shares', 'Notional', 'Mark (ET)', 'Mark px', 'Last bar (ET)', 'Days', 'Sess', 'Gross unrealized', 'Accrued fin.', 'Entry cost', 'Net unrealized', 'Stale'],
        ps.map((p) => [
          String(p.trade),
          p.book,
          p.symbol,
          p.entryEt.replace(' ET', ''),
          num(p.entryRaw, 4),
          num(p.shares, 4),
          usd(p.notional),
          p.markEt.replace(' ET', ''),
          num(p.markPrice, 4),
          (p.lastBarEt ?? '—').replace(' ET', ''),
          num(p.holdingDays, 2),
          String(p.holdingSessions),
          usd(p.grossUnrealized),
          usd(-p.accruedFinancing),
          usd(-p.entryCostOpenShares),
          usd(p.netUnrealized),
          p.staleMark ? `STALE: ${p.staleNote}` : 'no'
        ]),
        ['r', 'l', 'l', 'l', 'r', 'r', 'r', 'l', 'r', 'l', 'r', 'r', 'r', 'r', 'r', 'r', 'l']
      );

export const reportText = (s: Summary) => {
  const T = s.totals as Record<string, number>;
  const lines: string[] = [];
  const p = (x = '') => lines.push(x);
  const bd = (rows: { key: string; [k: string]: number | string }[]) =>
    table(
      ['', 'Closed', 'Open', 'Realized gross', 'Realized fin.', 'Realized costs', 'Realized net', 'Net unrealized', 'Combined net'],
      rows.map((r) => [
        r.key,
        String(r.closedTrades),
        String(r.openPositions),
        usd(r.realizedGross as number),
        usd(-(r.realizedFinancing as number)),
        usd(-(r.realizedCosts as number)),
        usd(r.realizedNet as number),
        usd(r.netUnrealized as number),
        usd(r.combinedNet as number)
      ]),
      ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r']
    );

  p(`margin-replay ${s.variant.key} — ${s.variant.id}${s.variant.baseId ? ` (base ${s.variant.baseId})` : ''}`);
  p(s.variant.label);
  if (s.variant.status) p(`STATUS: ${s.variant.status}`);
  p(`Evidence: ${s.evidence}`);
  p();
  p('DATA');
  p(`  dataset            ${s.data.dataset.id ?? '(the checkout’s own data/, unpinned)'}${s.data.dataset.manifestSha256 ? ` (manifest sha256 ${s.data.dataset.manifestSha256.slice(0, 16)}…)` : ''}`);
  for (const [sym, f] of Object.entries(s.data.files)) p(`  ${sym.padEnd(4)} file          ${f.file}  ${f.bytes} bytes  sha256 ${f.sha256}`);
  p(`  first data row     ${Object.entries(s.data.firstDataRowUtc).map(([k, v]) => `${k} ${v}`).join(', ')} (UTC)`);
  p(`  simulation start   ${s.data.simulationStart} (first common session; one continuous causal run; ${s.data.warmUp})`);
  p(`  requested end      ${s.data.requestedEnd ?? '(none: the latest complete common session held locally)'}`);
  p(`  last included      ${s.data.lastIncludedSession} (${s.data.sessions} sessions); latest complete common session held locally ${s.data.latestCompleteCommonSession} (limited by ${s.data.limitedBy.join(', ')})`);
  for (const [sym, b] of Object.entries(s.data.lastBars))
    p(`  ${sym.padEnd(4)} last used     regular-session bar ${b.lastRegularBarUtc} UTC; session close ${b.lastSessionCloseUtc} UTC at ${b.lastSessionClose}`);
  p();
  p('CAPITAL AND COSTS (the sealed configuration, unchanged)');
  p(`  notional           ${usd(s.capital.fixedNotionalPerPosition)} per position, ${s.capital.exclusiveSlots} exclusive slot, no compounding`);
  p(`  costs              ${s.capital.costBpsPerSide} bps per executed side, commission $0; ${s.capital.fills}`);
  p(`  financing          ${s.capital.financing}`);
  p(`  dividends          ${s.capital.dividends}; ${s.capital.corporateActions}`);
  p(`  open positions     ${s.capital.openPositions}`);
  p(`  allocation         ${s.capital.allocation}`);
  p();
  p(`CLOSED TRADES (${s.counts.closedTrades}, chronological; prices raw, before the 5 bps cost; Financing and Costs are deducted from Gross; MAE = the lot's lowest marked P&L, or its final net if lower)`);
  p(closedTable(s.closedTrades as ClosedTrade[]));
  p();
  p(`OPEN REAL POSITIONS AT THE END OF THE DATA (${s.counts.openPositions}; marked, not closed; no hypothetical exit cost)`);
  p(openTable(s.openPositions as OpenPosition[]));
  for (const o of s.openPositions as OpenPosition[])
    p(
      `  trade ${o.trade}: mark basis ${o.markBasis}; liquidation-equivalent net unrealized ${usd(o.liquidationNetUnrealized)} (after a hypothetical ${usd(o.hypotheticalExitCost)} sale cost, informational only); MAE to date ${usd(o.maeToDate)}`
    );
  if (s.emergency) {
    const c = s.emergency.counts;

    p();
    p(`D1·GDX EMERGENCY EVENTS (${c.emergencyExits} emergency exits: ${c.funded} FUNDED = real trades above, ${c.virtualOnly} VIRTUAL ONLY = shadow, not trades or P&L; ${c.restrictionActivations} restrictions, ${c.refusedSessions} sessions of refused D1·GDX entries, open at the end: ${c.openAtEnd ? 'yes' : 'no'})`);
    p(
      table(
        ['Exit session', 'Scope', 'Trade', 'Kind', 'Fill (ET)', 'Fill px', 'Level', 'Loss at fill', 'Funded net', 'Virtual net'],
        s.emergency.exits.map((x) => [
          x.session,
          x.scope === 'funded' ? `FUNDED (trade ${x.lot})` : 'VIRTUAL ONLY',
          `v${x.trade}`,
          x.reason,
          (x.fillEt ?? '—').replace(' ET', ''),
          num(x.fillRaw, 4),
          num(x.level, 4),
          pct(x.lossAtFill * 100),
          usd(x.fundedNet),
          usd(x.virtualNet)
        ]),
        ['l', 'l', 'r', 'l', 'l', 'r', 'r', 'r', 'r', 'r']
      )
    );
    p(
      table(
        ['Restriction armed', 'Source', 'Refused sessions', 'New lows', 'Released', 'Eligible from', 'Open at end'],
        s.emergency.episodes.map((e) => [
          `${e.armed.date} (v${e.armed.trade})`,
          e.armed.scope === 'funded' ? `FUNDED trade ${e.armed.lot}` : 'VIRTUAL ONLY',
          String(e.refusals.length),
          String(e.newLows),
          e.released ? `${e.released.date} (${e.released.reason})` : '—',
          e.released?.eligibleFrom ?? '—',
          e.openAtEnd ? `yes, since ${e.armed.date}` : 'no'
        ]),
        ['l', 'l', 'r', 'r', 'l', 'l', 'l']
      )
    );
  }
  p();
  p(`SHADOW / VIRTUAL (diagnostic only, never trades or P&L): ${s.shadow.books.map((b) => `${b.book} ${b.virtualTrades} virtual trades`).join(', ')}; pool funding decisions ${s.shadow.fundingDecisions.granted} granted, ${s.shadow.fundingDecisions.refused} refused (slot busy)`);
  p();
  p('SUMMARY');
  p(`  closed trades                         ${s.counts.closedTrades}`);
  p(`  open real positions                   ${s.counts.openPositions}`);
  p(`  realized gross P&L                    ${usd(T.realizedGross)}`);
  p(`  realized financing                    ${usd(-T.realizedFinancing!)}`);
  p(`  realized transaction costs            ${usd(-T.realizedCosts!)}`);
  p(`  REALIZED NET P&L                      ${usd(T.realizedNet)}`);
  p(`  unrealized gross P&L                  ${usd(T.unrealizedGross)}`);
  p(`  accrued financing (open)              ${usd(-T.unrealizedFinancing!)}`);
  p(`  entry costs of open shares            ${usd(-T.unrealizedEntryCosts!)}`);
  p(`  NET UNREALIZED P&L                    ${usd(T.netUnrealized)}`);
  p(`  COMBINED NET P&L                      ${usd(T.combinedNet)}   (= realized net + net unrealized)`);
  p(`  ending marked value                   ${usd(s.endingMarkedToMarket.cumulativeMarkedNet)} cumulative marked net on the fixed $100,000 notional (no compounding account)`);
  p(`  max marked-to-market drawdown         ${usd(s.drawdowns.maxMarkedDrawdown.max)} (${s.drawdowns.maxMarkedDrawdown.peakEt} → ${s.drawdowns.maxMarkedDrawdown.troughEt})`);
  p(`  max liquidation-basis drawdown        ${usd(s.drawdowns.maxLiquidationBasisDrawdown.max)} (${s.drawdowns.maxLiquidationBasisDrawdown.peakEt} → ${s.drawdowns.maxLiquidationBasisDrawdown.troughEt})`);
  p(`  max realized-equity drawdown (RDD)    ${usd(s.drawdowns.maxRealizedEquityDrawdown.max)} (${s.drawdowns.maxRealizedEquityDrawdown.peakEt} → ${s.drawdowns.maxRealizedEquityDrawdown.troughEt})`);
  p(`  max banked-capital drawdown (BD)      ${usd(s.drawdowns.maxBankedCapitalDrawdown.max)} (banked high ${s.drawdowns.maxBankedCapitalDrawdown.highDate} → trough ${s.drawdowns.maxBankedCapitalDrawdown.troughDate})`);
  p();
  p('By symbol');
  p(bd(s.breakdowns.bySymbol as never));
  p('By book');
  p(bd(s.breakdowns.byBook as never));
  p('By book and symbol');
  p(bd(s.breakdowns.byBookAndSymbol as never));
  p();
  p('Definitions:');
  p(`  marked-to-market drawdown — ${s.drawdowns.maxMarkedDrawdown.definition}`);
  p(`  liquidation-basis drawdown — ${s.drawdowns.maxLiquidationBasisDrawdown.definition}`);
  p(`  realized-equity drawdown — ${s.drawdowns.maxRealizedEquityDrawdown.definition}`);
  p(`  banked-capital drawdown — ${s.drawdowns.maxBankedCapitalDrawdown.definition}`);
  p('Totals are sums of unrounded values; displayed rows may differ from a displayed total by rounding (≤ $0.005 per row).');
  p();
  p('VERIFICATION');
  p(`  engine ledger reconciled             ${s.reconciliation.engineLedger.marksChecked} minute-mark changes, ${s.reconciliation.engineLedger.lots} lots, DD ${usd(s.reconciliation.engineLedger.ddMax)}`);
  p(`  accounting                           ${s.reconciliation.accounting.split(':')[0]}`);
  if (s.sealedReference.researchWindowReplay)
    p(
      `  sealed ${s.variant.key} through ${s.sealedReference.through}   net ${usd(s.sealedReference.sealed.net)}, DD ${usd(s.sealedReference.sealed.dd)}, ${s.sealedReference.sealed.lots} lots = research-window replay (${usd(s.sealedReference.researchWindowReplay.net)}, ${usd(s.sealedReference.researchWindowReplay.dd)}, ${s.sealedReference.researchWindowReplay.lots}): yes`
    );
  if (s.sealedReference.trajectory)
    p(`  equal to the sealed run, decision for decision, through ${s.sealedReference.trajectory.comparedThrough?.slice(0, 10)}: yes`);
  return `${lines.join('\n')}\n`;
};

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : typeof v === 'number' ? String(v) : String(v);

  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

export const csv = <T extends object>(rows: readonly T[], columns: (keyof T & string)[]) =>
  `${[columns.join(','), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(','))].join('\n')}\n`;

export const TRADE_COLUMNS: (keyof ClosedTrade & string)[] = [
  'trade',
  'book',
  'bookKey',
  'symbol',
  'setup',
  'entryEt',
  'entryUtc',
  'entryRaw',
  'entryPrice',
  'exitEt',
  'exitUtc',
  'exitRaw',
  'exitFills',
  'shares',
  'notional',
  'holdingDays',
  'holdingSessions',
  'exitReason',
  'emergencyExit',
  'exitDetail',
  'grossPnl',
  'financing',
  'costs',
  'netPnl',
  'returnPct',
  'mae',
  'cumulativeRealizedNet'
];

export const OPEN_COLUMNS: (keyof OpenPosition & string)[] = [
  'trade',
  'book',
  'bookKey',
  'symbol',
  'setup',
  'entryEt',
  'entryUtc',
  'entryRaw',
  'entryPrice',
  'shares',
  'notional',
  'originalNotional',
  'markEt',
  'markUtc',
  'markPrice',
  'markBasis',
  'lastBarEt',
  'staleMark',
  'staleNote',
  'holdingDays',
  'holdingSessions',
  'grossUnrealized',
  'entryCostOpenShares',
  'accruedFinancing',
  'netUnrealized',
  'realizedFromPartialExits',
  'liquidationNetUnrealized',
  'hypotheticalExitCost',
  'maeToDate'
];
