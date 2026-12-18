// margin-replay — ONE deterministic historical replay of a sealed pooled VGT/GDX configuration, N/original or N/emergency,
// on the established manual-evaluation path that `npm run manual-eval` and Strategy Lab use (src/manual-eval/execute.ts:
// planManualRun → openPlanDoor → evaluatePlan, with the engine-reconciled ledger), with no rule or parameter changed:
//   N/original   src/vg-l0-risk-metrics/engine.ts replay (RC 2's runWithControls2 on Priority 3's books and pool) with
//                the subject's sealed options (src/vg-l0-full-joint/nl0.ts vOptions);
//   N/emergency  src/gdx-emergency-overlay/engine.ts overlayReplay (N/original + the sealed D1·GDX emergency overlay).
// The run is ONE continuous causal replay from the first common session (2016-01-04) to the inclusive end; nothing is
// reset, re-optimized or force-closed. Every non-research run is also proven equal, decision for decision, to the
// research-window (FULL, 2016-01-04 → 2026-10-30) run over their common span (report.ts compareTrajectories), and the FULL
// run to the sealed figures. Data after the research validation end are a MANUAL POST-VALIDATION EVALUATION.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { commonCompleteEndpoint } from '../../src/lib/canonicalPrefix.ts';
import { researchRange } from '../../src/lib/researchRanges.ts';
import {
  MANUAL_POST_VALIDATION_LABEL,
  type ManualEvaluation,
  compareTo,
  evaluatePlan,
  openPlanDoor,
  planManualRun,
  researchPlan,
  researchReference
} from '../../src/manual-eval/execute.ts';
import { bookStates, r2 } from '../../src/manual-eval/report.ts';
import type { Door } from '../../src/vg-d1-growth-joint/data.ts';
import { chronology, economics, repoRoot, symbols } from '../../src/vg-d1-growth-joint/context.ts';
import { cfgId } from '../../src/vg-l0-full-joint/space.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import { type Replay, replay } from '../../src/vg-l0-risk-metrics/engine.ts';
import { auditSubjects } from '../../src/vg-l0-risk-metrics/subjects.ts';
import { markedDrawdown, portfolioPath, realizedDrawdown } from '../../src/vg-l0-risk-metrics/metrics.ts';
import { formatNewYorkTime } from '../../src/lib/session.ts';
import { type OverlayReplay, overlayReplay } from '../../src/gdx-emergency-overlay/engine.ts';
import { type EmergencyLedger, emergencyLedgerOf } from '../../src/gdx-emergency-overlay/ledger.ts';
import { overlayPortfolios, studyRowFigures } from '../../src/gdx-emergency-overlay/portfolio.ts';
import { AccountingError, type Accounting, type Breakdown, account } from './accounting.ts';
import { EXIT, ReplayError, type ReplayArgs, type VariantName, sessionOnOrBefore } from './args.ts';

// The sealed identities the replay refuses to run without (src/vg-l0-risk-metrics/subjects.ts, the Assignment 3 frozen
// selection; src/gdx-emergency-overlay/portfolio.ts, the D1·GDX emergency study's selected row).
export const IDENTITIES = {
  'N/original': { id: 'rc1-f1a8b57cb02455c3', label: 'C24/informed/GD.VB/R2#1 profit', slug: 'n-original' },
  'N/emergency': { id: 'gep1-8776bac1b9faf51a', baseId: 'rc1-f1a8b57cb02455c3', studyRow: 'E-T0975-AND-n01-r0100', slug: 'n-emergency' }
} as const;

const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const sha256File = (file: string) => sha256(fs.readFileSync(file));

export interface Variant {
  key: VariantName;
  id: string;
  slug: string;
  label: string;
  provenance: string;
  status: string | null;
  baseId: string | null;
  overlay: unknown;
  studyRow: unknown;
  sealed: { through: string; net: number; dd: number; lots: number; [k: string]: unknown };
  run: (door: Door, boundaries: string[]) => Replay | OverlayReplay;
}

// The variant, rebuilt from its pinned sealed records and checked against its identity (fail closed: exit 5).
export const resolveVariant = (key: VariantName): Variant => {
  try {
    if (key === 'N/original') {
      const s = auditSubjects().find((x) => x.key === 'N/original');

      if (!s || !s.cfg) throw new Error('N/original is not among the sealed audit subjects');
      if (cfgId(s.cfg) !== IDENTITIES['N/original'].id) throw new Error(`N/original's identity is ${cfgId(s.cfg)}, not ${IDENTITIES['N/original'].id}`);
      if (s.label !== IDENTITIES['N/original'].label) throw new Error(`N/original's label is ${s.label}`);
      return {
        key,
        id: cfgId(s.cfg),
        slug: IDENTITIES['N/original'].slug,
        label: s.label,
        provenance: s.provenance,
        status: null,
        baseId: null,
        overlay: null,
        studyRow: null,
        sealed: { through: chronology.validationEnd, ...(s.target as { net: number; dd: number; lots: number }) },
        run: (door, boundaries) => replay(door, s.subject, vOptions, boundaries)
      };
    }

    const p = overlayPortfolios().find((x) => x.key === 'N/emergency');

    if (!p) throw new Error('N/emergency is not registered');
    if (p.id !== IDENTITIES['N/emergency'].id) throw new Error(`N/emergency's identity is ${p.id}, not ${IDENTITIES['N/emergency'].id}`);
    if (cfgId(p.base.cfg!) !== IDENTITIES['N/emergency'].baseId) throw new Error(`N/emergency's base is ${cfgId(p.base.cfg!)}`);
    if (p.studyRow.logicalId !== IDENTITIES['N/emergency'].studyRow) throw new Error(`N/emergency's overlay is ${p.studyRow.logicalId}`);

    const f = studyRowFigures();

    return {
      key,
      id: p.id,
      slug: IDENTITIES['N/emergency'].slug,
      label: p.label,
      provenance: p.provenance,
      status: p.status,
      baseId: cfgId(p.base.cfg!),
      overlay: p.overlay,
      studyRow: p.studyRow,
      // the sealed study figures through the research validation end (as tools/manual-eval/pooled.ts)
      sealed: {
        through: chronology.validationEnd,
        net: Number(f.validation.hist_net),
        dd: Number(f.validation.hist_dd),
        lots: Number(f.validation.hist_lots)
      },
      run: (door, boundaries) => overlayReplay(door, p.subject, { purpose: process.env.GPU_POLICY_PURPOSE ?? "", boundaries })
    };
  } catch (e) {
    throw new ReplayError(EXIT.config, `the canonical configuration of ${key} cannot be established: ${(e as Error).message}`);
  }
};

interface FileFacts {
  file: string;
  bytes: number;
  sha256: string;
}

const dataRoot = () => path.join(repoRoot, 'data');
const factsOf = (): Record<string, FileFacts> =>
  Object.fromEntries(
    symbols.map((s) => {
      const file = path.join(dataRoot(), s, 'data.csv');

      if (!fs.existsSync(file)) throw new ReplayError(EXIT.data, `${file} is missing: no local ${s} data`);
      return [s, { file: path.relative(repoRoot, file), bytes: fs.statSync(file).size, sha256: sha256File(file) }];
    })
  );

const firstRowUtc = (file: string) => {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(64);

  fs.readSync(fd, b, 0, 64, 0);
  fs.closeSync(fd);
  return b.toString('utf8').split(',')[0]!.replaceAll('"', '');
};

export interface DatasetPin {
  id: string | null;
  manifest: string | null;
  manifestSha256: string | null;
}

export const checkManifest = (manifestFile: string, facts: Record<string, FileFacts>) => {
  let m: { kind?: string; id?: string; symbols?: Record<string, { bytes: number; sha256: string }> };

  try {
    m = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  } catch (e) {
    throw new ReplayError(EXIT.data, `cannot read the dataset manifest ${manifestFile}: ${(e as Error).message}`);
  }
  if (m.kind !== 'margin-replay dataset' || !m.symbols) throw new ReplayError(EXIT.data, `${manifestFile} is not a margin-replay dataset manifest`);
  for (const s of symbols) {
    const want = m.symbols[s];

    if (!want || want.sha256 !== facts[s]!.sha256 || want.bytes !== facts[s]!.bytes)
      throw new ReplayError(EXIT.data, `${facts[s]!.file} (${facts[s]!.bytes} bytes, ${facts[s]!.sha256}) is not the file of dataset ${m.id}`);
  }
  return { id: m.id ?? null, manifestSha256: sha256File(manifestFile) };
};

export interface ReplayResult {
  variant: Variant;
  pin: DatasetPin;
  facts: Record<string, FileFacts>;
  requestedEnd: string | null;
  effectiveEnd: string;
  commonComplete: { endpoint: string; limitedBy: string[]; files: { symbol: string; lastRowUtc: string; latestCompleteSession: string | null }[] };
  main: ManualEvaluation;
  full: ManualEvaluation | null;
  trajectory: ReturnType<typeof compareTo> | null;
  emergency: EmergencyLedger | null;
  accounting: Accounting;
  seconds: number;
}

export const runReplay = async (args: ReplayArgs): Promise<ReplayResult> => {
  const t0 = Date.now();
  const variant = resolveVariant(args.variant);
  const facts = factsOf();
  const pin: DatasetPin = { id: process.env.MARGIN_REPLAY_DATASET_ID ?? null, manifest: args.manifest, manifestSha256: null };

  if (args.manifest) {
    const c = checkManifest(args.manifest, facts);

    pin.id = c.id;
    pin.manifestSha256 = c.manifestSha256;
  }

  let cc: ReturnType<typeof commonCompleteEndpoint>;

  try {
    cc = commonCompleteEndpoint(symbols, dataRoot());
  } catch (e) {
    throw new ReplayError(EXIT.data, `the local data hold no complete common session: ${(e as Error).message}`);
  }
  if (args.to !== null && args.to < chronology.firstSession)
    throw new ReplayError(EXIT.usage, `--to ${args.to} is before the first common session ${chronology.firstSession}`);
  let effectiveEnd = cc.endpoint;

  if (args.to !== null) {
    effectiveEnd = sessionOnOrBefore(args.to); // a usage error outside the calendar
    if (effectiveEnd > cc.endpoint)
      throw new ReplayError(
        EXIT.data,
        `--to ${args.to} is after the latest complete session both local files hold (${cc.endpoint}, limited by ${cc.limitedBy.join(', ')}); nothing is downloaded by a replay — update the data first (margin-replay update-data)`
      );
  }
  const plan = planManualRun(
    args.to === null ? { mode: 'all' } : { mode: 'custom', to: effectiveEnd, execution: 'continuous' },
    'continuous'
  );
  const purpose = `margin-replay ${variant.key} 2016-01-04 → ${effectiveEnd}: manual (non-formal) replay, report-only; never optimization, selection or validation evidence`;
  const overlayRuns: OverlayReplay[] = [];
  const engine = (door: Door, boundaries: string[]) => {
    const r = variant.run(door, boundaries);

    if (variant.key === 'N/emergency') overlayRuns.push(r as OverlayReplay);
    return r as Replay;
  };
  const open = async (p: typeof plan) => {
    try {
      return await openPlanDoor(p, purpose);
    } catch (e) {
      throw new ReplayError(EXIT.data, `the data cannot be opened for ${p.simulation.from} → ${p.simulation.to}: ${(e as Error).message}`);
    }
  };
  const main = evaluatePlan(plan, await open(plan), engine);

  if (main.door.dates.at(-1) !== effectiveEnd) throw new ReplayError(EXIT.data, `the run ends ${main.door.dates.at(-1)}, not ${effectiveEnd}`);

  // the research-window (FULL) run: equal to the sealed figures, and the run equal to it over their common span
  let full: ManualEvaluation | null = null;
  let trajectory: ReturnType<typeof compareTo> | null = null;

  if (researchReference(plan)) {
    const rp = researchPlan();

    full = evaluatePlan(rp, await open(rp), engine);
    trajectory = compareTo(full, main);
    if (!trajectory.identical)
      throw new ReplayError(EXIT.verification, `the run differs from the sealed research-window run over their common span: ${trajectory.differences.join('; ')}`);
    if (r2(full.r.rec.net) !== variant.sealed.net || r2(full.r.rec.dd) !== variant.sealed.dd || full.r.rec.lots !== variant.sealed.lots)
      throw new ReplayError(
        EXIT.verification,
        `the research-window replay (net ${r2(full.r.rec.net)}, DD ${r2(full.r.rec.dd)}, ${full.r.rec.lots} lots) differs from the sealed ${variant.key} figures (net ${variant.sealed.net}, DD ${variant.sealed.dd}, ${variant.sealed.lots} lots)`
      );
  }

  const emergency = variant.key === 'N/emergency' ? emergencyLedgerOf(overlayRuns.find((r) => r.door === main.door)!) : null;
  const C = main.periods.find((p) => p.key === 'C')!;
  const ds = (s: string) => main.door.sym[s as 'VGT' | 'GDX'].ds;
  let accounting: Accounting;

  try {
    accounting = account({
      ledger: main.L,
      dates: main.door.dates,
      engine: { net: main.r.rec.net, realized: main.r.rec.realized, unrealized: main.r.rec.unrealized, dd: main.r.rec.dd },
      period: C,
      lastBarOf: (symbol, date) => {
        const d = ds(symbol);
        const i = main.door.dates.indexOf(date);
        const n = d.sBarCount[i]!;

        return i >= 0 && n > 0 ? d.bTime[d.sBarStart[i]! + n - 1]! : null;
      },
      emergencyFundedExits: emergency
        ? emergency.exits.filter((x) => x.scope === 'funded').map((x) => ({ lot: x.lot, session: x.session, reason: x.reason }))
        : undefined
    });
  } catch (e) {
    if (e instanceof AccountingError) throw new ReplayError(EXIT.verification, `inconsistent accounting: ${e.message}`);
    throw e;
  }
  if (r2(C.drawdownReset.max) !== r2(main.r.rec.dd))
    throw new ReplayError(EXIT.verification, `the rebuilt drawdown ${C.drawdownReset.max} differs from the engine's ${r2(main.r.rec.dd)}`);

  // the files read are the ones pinned at the start (no concurrent change), and are the door's data
  const after = factsOf();

  for (const s of symbols) {
    if (after[s]!.sha256 !== facts[s]!.sha256) throw new ReplayError(EXIT.data, `${facts[s]!.file} changed during the run`);
    if (main.door.sym[s].dataSha256 !== facts[s]!.sha256)
      throw new ReplayError(EXIT.data, `${s}: the door read ${main.door.sym[s].dataSha256}, not the pinned file ${facts[s]!.sha256}`);
  }

  return {
    variant,
    pin,
    facts,
    requestedEnd: args.to,
    effectiveEnd,
    commonComplete: {
      endpoint: cc.endpoint,
      limitedBy: cc.limitedBy,
      files: cc.files.map((f) => ({ symbol: f.symbol, lastRowUtc: f.lastRowUtc, latestCompleteSession: f.latestCompleteSession }))
    },
    main,
    full,
    trajectory,
    emergency,
    accounting,
    seconds: (Date.now() - t0) / 1000
  };
};

// ----- the run's deterministic summary (no clock, no host) -----

const round = <T>(x: T): T =>
  JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v))) as T;
const money = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number.isInteger(v) ? v : r2(v)]));
const breakdownRow = ({ key, ...rest }: Breakdown) => ({ key, ...money({ ...rest }) });

export const summaryOf = (x: ReplayResult) => {
  const { main, accounting: A, variant } = x;
  const C = main.periods.find((p) => p.key === 'C')!;
  const range = researchRange();
  const postValidation = x.effectiveEnd > range.validation.to;
  const lastBars = Object.fromEntries(
    symbols.map((s) => {
      const d = main.door.sym[s].ds;
      const i = main.door.dates.length - 1;
      const n = d.sBarCount[i]!;

      return [
        s,
        {
          lastRegularBarUtc: n > 0 ? new Date(d.bTime[d.sBarStart[i]! + n - 1]! * 1000).toISOString() : null,
          lastSessionCloseUtc: new Date(d.sCloseTime[i]! * 1000).toISOString(),
          lastSessionClose: d.sClose[i]!
        }
      ];
    })
  );
  const em = x.emergency;
  const pts = portfolioPath(main.L);
  const rdd = realizedDrawdown(pts);
  const liq = markedDrawdown(pts, 'liquidation');
  const et = (t: number) => (Number.isFinite(t) ? formatNewYorkTime(t) : null);

  return {
    kind: 'margin-replay run',
    schema: 1,
    variant: {
      key: variant.key,
      id: variant.id,
      baseId: variant.baseId,
      label: variant.label,
      status: variant.status,
      provenance: variant.provenance,
      overlay: variant.overlay,
      studyRow: variant.studyRow
    },
    evidence: postValidation
      ? `${MANUAL_POST_VALIDATION_LABEL}: sessions after ${range.validation.to} are forward-extension evidence only — never optimization, selection, qualification or validation evidence, and not a forecast`
      : `historical replay inside the research date range ${range.id} (sealed history)`,
    data: {
      dataset: { id: x.pin.id, manifestSha256: x.pin.manifestSha256 },
      files: x.facts,
      firstDataRowUtc: Object.fromEntries(symbols.map((s) => [s, firstRowUtc(path.join(repoRoot, x.facts[s]!.file))])),
      latestCompleteCommonSession: x.commonComplete.endpoint,
      limitedBy: x.commonComplete.limitedBy,
      perFile: x.commonComplete.files,
      requestedEnd: x.requestedEnd,
      effectiveEnd: x.effectiveEnd,
      firstSession: main.door.dates[0],
      simulationStart: main.effective.simulation.from,
      lastIncludedSession: main.door.dates.at(-1),
      sessions: main.door.sessions,
      lastBars,
      warmUp:
        'none separate: the canonical run starts flat at the first common session (warmupSessions 0, as every sealed evaluation); each book arms its own setups from its history inside the run'
    },
    capital: {
      fixedNotionalPerPosition: economics.budget,
      exclusiveSlots: 1,
      compounding: false,
      costBpsPerSide: economics.costBps,
      commission: 0,
      financing: `${economics.rate * 100}% simple annual interest on the outstanding funded principal, by calendar day ÷ 365, paid with each exit (accrued while open)`,
      fills: 'stops fill at the stop or the gapped open; no slippage beyond the per-side cost',
      dividends: 'not modelled (price only)',
      corporateActions: 'raw SIP prices; splits forward-adjusted from config/market-events/splits.json',
      openPositions: 'valued at their last canonical mark (session close); no hypothetical exit cost charged; never force-closed',
      allocation: 'one exclusive $100,000 slot shared by the books (D1 first); a book signal arriving while the slot is busy stays a virtual (shadow) trade and is never counted'
    },
    counts: { closedTrades: A.totals.closedTrades, openPositions: A.totals.openPositions, fundedLots: main.L.lots.length },
    totals: money({ ...A.totals }),
    breakdowns: {
      bySymbol: A.breakdowns.bySymbol.map(breakdownRow),
      byBook: A.breakdowns.byBook.map(breakdownRow),
      byBookAndSymbol: A.breakdowns.byBookAndSymbol.map(breakdownRow)
    },
    endingMarkedToMarket: {
      cumulativeMarkedNet: r2(A.totals.combinedNet),
      note: 'The canonical accounting has no cash/equity account: every position is a fixed $100,000 notional financed at 11 % with no compounding, so the meaningful end value is the cumulative marked net P&L of the fixed-notional strategy (= combined net), not a compounding account balance.'
    },
    drawdowns: {
      maxMarkedDrawdown: {
        max: C.drawdownReset.max,
        peakEt: C.drawdownReset.peak,
        troughEt: C.drawdownReset.trough,
        definition:
          'the largest fall of the marked net M(t) (realized net + open lots marked at every minute and close, accrued interest included, no exit cost) from its running peak (starting at 0), measured at every minute of the run (the engine’s strict minute drawdown)'
      },
      maxLiquidationBasisDrawdown: {
        max: r2(liq.max),
        peakEt: et(liq.peakT),
        troughEt: et(liq.troughT),
        definition: 'the same minute drawdown of the liquidation-equivalent net (the marked net less the 5 bps sale cost of open shares); informational'
      },
      maxRealizedEquityDrawdown: {
        max: r2(rdd.max),
        peakEt: et(rdd.peakT),
        troughEt: et(rdd.troughT),
        definition:
          'RDD (research/vg-l0-risk-metrics/METRIC_SPECIFICATION.md §5): the strict drawdown of the realized (banked) net R(t) from 0; it moves only at exit fills, so open losses count only once realized'
      },
      maxBankedCapitalDrawdown: {
        max: C.bankedCapitalDrawdown.max,
        highDate: C.bankedCapitalDrawdown.high,
        troughDate: C.bankedCapitalDrawdown.trough,
        definition:
          'BD (METRIC_SPECIFICATION.md §5): max over t of H(t) − M(t), H(t) = max(0, the best realized net so far): the marked equity’s shortfall below the best banked level — realized erosion plus open losses below it; the trough is the first instant of the deepest shortfall'
      },
      maxTradePrincipalLoss: C.maxTradePrincipalLoss
    },
    engine: {
      net: r2(main.r.rec.net),
      realized: r2(main.r.rec.realized),
      unrealized: r2(main.r.rec.unrealized),
      dd: r2(main.r.rec.dd),
      lots: main.r.rec.lots,
      signature: main.r.rec.signature
    },
    reconciliation: {
      engineLedger: main.reconciliation,
      accounting:
        'passed: every fill (proceeds, principal, net), every lot (Σ fills = lot net, interest, costs, gross − costs − financing = net), every open mark (= engine lot net, unrealized split), the totals against the engine record and the whole-run period, and every breakdown against the totals'
    },
    sealedReference: {
      through: variant.sealed.through,
      sealed: { net: variant.sealed.net, dd: variant.sealed.dd, lots: variant.sealed.lots },
      researchWindowReplay: x.full ? { net: r2(x.full.r.rec.net), dd: r2(x.full.r.rec.dd), lots: x.full.r.rec.lots } : null,
      equal: x.full ? true : null,
      trajectory: x.trajectory
    },
    emergency: em
      ? {
          note: 'D1·GDX emergency overlay events. VIRTUAL ONLY exits belong to unfunded shadow trades: they restrict new D1·GDX entries but are never trades or P&L.',
          counts: em.counts,
          exits: em.exits,
          episodes: em.episodes
        }
      : null,
    shadow: {
      note: 'diagnostic only (never trades, never P&L): each book’s own virtual trade stream, and the pool’s funding decisions',
      books: bookStates(main.r).map((b) => ({ book: b.book, virtualTrades: b.trades, openOrPending: b.openOrPending })),
      fundingDecisions: {
        granted: main.r.result.funding.filter((f) => f.outcome === 'granted').length,
        refused: main.r.result.funding.filter((f) => f.outcome === 'refused').length
      }
    },
    closedTrades: round(A.closed),
    openPositions: round(A.open)
  };
};

export type Summary = ReturnType<typeof summaryOf>;
