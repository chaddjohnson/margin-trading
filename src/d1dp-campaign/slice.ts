// The FOLD SLICE runner (PROTOCOL_R2.md §11; standard §1.8, §5.9; R11): after a cutoff's selection is sealed AND
// committed, its subjects are replayed on the NEXT development slice through the authorized slice door — C19 → D21
// (2020-01-02 → 2021-12-31), C21 → D23 (2022-01-03 → 2023-12-29), C23 → D24 (2024-01-02 → 2024-12-31) — in ONE official
// job, sealed results/slices/<C>.json, committed before the next cutoff's training door opens (doors.ts).
//
// CONVENTIONS (P5-NS's, unchanged): one CONTINUOUS causal run per subject from 2016-01-04 on the slice door with the
// cutoff close as its period boundary — state, open lots, setups, restrictions, the allocator and interest carried
// through; never a cold start or a reset position at the boundary; slice P&L = the marked net's change from the boundary
// close; slice DD = the strict minute tracker restarted at the boundary close; whole-run figures beside them; the
// marked net at every session close of the slice from 16-boundary period evaluations of the same run (checked equal to the
// centre); the frozen stresses; the subject's own SELECTION family (2 × 128, regenerated with the qualification's labels
// ('select', rep, cutoff)) replayed on the slice (the training neighbourhood on the next slice, §5.9). Every evaluation
// requests the risk envelope and the per-book D1 risk outputs; nothing is CPU-scored.
//
// SUBJECTS: the selection record's subjects (every track's primary and role holders, T0's primary, roles and both T0
// references, N/original) and New L0 literal (descriptive control, its own Growth). D1 per-book figures on the slice
// (report-only): funded D1 lots entered in the slice or carried over the boundary, the worst marked principal loss
// max(0, −MAE) of a D1 lot whose MAE falls after the boundary (marked basis — the device returns the liquidation basis only
// per book over the whole run, reported beside it), the worst realized D1 loss closed in the slice, per book.
// The C24 'slice' is the formal validation (FULL): never run here (validation.ts; Assignment 4).
import fs from 'node:fs';
import path from 'node:path';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import type { DRec, SRec } from '../vg-l0-full-joint/evaluate.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { checkEnvelope, type EvalLab } from '../gpu-backend/lab.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { stresses } from '../vg-l0-n-successor/qualify.ts';
import { type CutoffKey, type CutoffSpec, cutoffSpecs, economics, resultsDir } from './context.ts';
import { type Cfg, canonicalCfg, cfgId } from './space.ts';
import { drawsOf, famOf, fidelity, type QEvidence } from './qualify.ts';
import { d1RiskOf } from './fitness.ts';
import { isSealed, readJson, rel, seal, sha256File } from './records.ts';
import { selectionFile } from './doors.ts';
import { assertCampaignAuthorized, assertLedger, definitionOf, withOfficialJob } from './stages.ts';
import { type Subject, newL0Cfg } from './fold.ts';

export const sliceRecordFile = (c: CutoffKey, root = resultsDir) => path.join(root, 'slices', `${c}.json`);
const r2 = (x: number) => Math.round(x * 100) / 100;
const D1_BOOKS = ['D1:GDX', 'D1:VGT'] as const;

export interface SliceSubject {
  id: string;
  label: string;
  track: string;
  roles: string[];
  kind: 'selected' | 'control';
  cfg: Cfg;
}

type Item = { cfg: Cfg; options: EvalOptions; detail?: boolean; risk?: true; d1Risk?: true };

export const chunks = <T>(xs: readonly T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_v, i) => xs.slice(i * n, i * n + n));

// every evaluation of the slice job, per subject, in a fixed order (pure; the row builder consumes them in this order)
export const slicePlan = (
  subjects: readonly SliceSubject[],
  cut: string,
  spec: Pick<CutoffSpec, 'end'>,
  sliceDates: readonly string[],
  nbN = fidelity.n
) => {
  const opts = { ...vOptions, boundaries: [spec.end] };
  const closeChunks = chunks(sliceDates, 16);

  return subjects.map((s) => {
    const draws = [1, 2].flatMap((rep) => drawsOf(s.cfg, { ...famOf('select', ['select', rep, cut]), n: nbN }));
    const seen = new Set<string>();
    const unique = draws.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
    const items: Item[] = [
      { cfg: s.cfg, options: opts, detail: true, risk: true, d1Risk: true },
      { cfg: s.cfg, options: opts, risk: true, d1Risk: true },
      ...Object.values(stresses).map((f) => ({
        cfg: s.cfg,
        options: { ...opts, friction: { ...f } },
        risk: true as const,
        d1Risk: true as const
      })),
      ...unique.map((d) => ({ cfg: d.cfg, options: opts, risk: true as const, d1Risk: true as const })),
      ...closeChunks.map((ch) => ({ cfg: s.cfg, options: { ...vOptions, boundaries: ch } }))
    ];

    return { s, unique, closeChunks, items };
  });
};

type Lot = {
  book: string;
  entry: string;
  exit: string | null;
  net: number;
  mae: number;
  maeAt: string | null;
  reason: string;
  days: number;
  entryRaw?: number;
};

// the D1 per-book slice figures of one run's funded lots (pure)
export const d1SliceStats = (lots: readonly Lot[], boundary: string) => {
  const after = (d: string | null) => d !== null && d > boundary;
  const byBook = Object.fromEntries(
    D1_BOOKS.map((b) => {
      const mine = lots.filter((l) => l.book === b);
      const entered = mine.filter((l) => after(l.entry));
      const carried = mine.filter((l) => !after(l.entry) && (l.exit === null || after(l.exit)));
      const inside = mine.filter((l) => after(l.entry) || ((l.exit === null || after(l.exit)) && after(l.maeAt)));
      const closedInSlice = mine.filter((l) => l.exit !== null && after(l.exit));
      const losses = inside.map((l) => Math.max(0, -l.mae));

      return [
        b,
        {
          entered: entered.length,
          carried: carried.length,
          worstPrincipalLossMarked: losses.length ? r2(Math.max(...losses)) : null,
          worstMae: inside.length ? r2(Math.min(...inside.map((l) => l.mae))) : null,
          worstRealized: closedInSlice.length ? r2(Math.min(...closedInSlice.map((l) => l.net))) : null,
          losing: closedInSlice.filter((l) => l.net < 0).length,
          exitReasons: closedInSlice.reduce<Record<string, number>>(
            (a, l) => ((a[l.reason] = (a[l.reason] ?? 0) + 1), a),
            {}
          )
        }
      ];
    })
  ) as Record<
    (typeof D1_BOOKS)[number],
    {
      entered: number;
      carried: number;
      worstPrincipalLossMarked: number | null;
      worstMae: number | null;
      worstRealized: number | null;
      losing: number;
      exitReasons: Record<string, number>;
    }
  >;
  const all = D1_BOOKS.map((b) => byBook[b].worstPrincipalLossMarked).filter((x): x is number => x !== null);
  const realized = D1_BOOKS.map((b) => byBook[b].worstRealized).filter((x): x is number => x !== null);

  return {
    byBook,
    worstD1PrincipalLossMarked: all.length ? Math.max(...all) : null,
    worstD1Realized: realized.length ? Math.min(...realized) : null,
    d1Lots: D1_BOOKS.reduce((a, b) => a + byBook[b].entered + byBook[b].carried, 0)
  };
};

// one subject's slice row from its records (pure; throws on any inconsistency of the run's own records)
export const sliceRowOf = (
  p: ReturnType<typeof slicePlan>[number],
  recs: readonly SRec[],
  spec: Pick<CutoffSpec, 'end'>,
  training: QEvidence | null
) => {
  let at = 0;
  const detail = recs[at++]! as DRec;
  const centre = recs[at++]!;
  const st: Record<string, { sliceNet: number; sliceDd: number; wholeNet: number; wholeDd: number }> = {};

  for (const name of Object.keys(stresses)) {
    const r = recs[at++]!;

    st[name] = { sliceNet: r.periods[0]!.after, sliceDd: r.periods[0]!.dd, wholeNet: r.net, wholeDd: r.dd };
  }

  const nb = p.unique.map(() => recs[at++]!);
  const closes: { date: string; equity: number }[] = [];

  for (const ch of p.closeChunks) {
    const r = recs[at++]!;

    if (r.periods.length !== ch.length)
      throw new Error(`${p.s.label}: ${r.periods.length} periods for ${ch.length} boundaries`);
    r.periods.forEach((x, i) => {
      if (x.boundary !== ch[i]) throw new Error(`${p.s.label}: period ${x.boundary} ≠ ${ch[i]}`);
      closes.push({ date: x.boundary, equity: x.equity });
    });
    if (r.net !== centre.net || r.signature !== centre.signature)
      throw new Error(`${p.s.label}: a close-series run differs from the centre`);
  }
  if (at !== recs.length) throw new Error(`${p.s.label}: ${recs.length - at} records unconsumed`);
  if (centre.net !== detail.net || centre.signature !== detail.signature)
    throw new Error(`${p.s.label}: detailed centre differs`);
  if (centre.periods.length !== 1 || centre.periods[0]!.boundary !== spec.end)
    throw new Error(`${p.s.label}: the boundary period is missing`);

  const period = centre.periods[0]!;
  const lots = detail.risk.rows as Lot[];
  const after = (d: string) => d > spec.end;
  const nextLots = lots.filter((x) => after(x.entry));
  const carried = lots.filter((x) => !after(x.entry) && (x.exit === null || after(x.exit)));
  const realizedBefore = lots.filter((x) => x.exit !== null && !after(x.exit)).reduce((a, x) => a + x.net, 0);
  const maes = nextLots.map((x) => x.mae).sort((a, c) => a - c);
  const env = checkEnvelope((centre as SRec & { envelope?: unknown }).envelope, `${p.s.label} centre`);
  const whole = d1RiskOf(centre, `${p.s.label} centre`);
  const sliceDds = nb.map((r) => r.periods[0]!.dd).sort((a, c) => a - c);
  const sliceNets = nb.map((r) => r.periods[0]!.after).sort((a, c) => a - c);
  const k = sliceDds.filter((d) => d > economics.ceiling).length;
  const openMark = period.equity - realizedBefore; // one exclusive slot: the open lot's mark at the boundary close

  return {
    label: p.s.label,
    id: p.s.id,
    track: p.s.track,
    kind: p.s.kind,
    roles: p.s.roles,
    cell: p.s.cfg.cell,
    boundary: spec.end,
    boundaryEquity: period.equity,
    sliceNet: period.after,
    sliceDd: period.dd,
    wholeNet: centre.net,
    wholeDd: centre.dd,
    wholeEnvelope: env,
    wholeD1Risk: {
      fundedLots: whole.fundedLots,
      principalLossMarked: whole.principalLossMarked,
      principalLossLiquidation: whole.principalLossLiquidation,
      byBook: whole.byBook
    },
    years: (centre as SRec & { years?: unknown }).years ?? null,
    lotsCount: centre.lots,
    closes,
    lots: lots.map((x) => ({
      book: x.book,
      entry: x.entry,
      exit: x.exit,
      net: x.net,
      mae: x.mae,
      maeAt: x.maeAt,
      reason: x.reason,
      days: x.days
    })),
    exposure: {
      label:
        'standard §5.9 (report-only): the open lot at the cutoff close (training) and its give-back on the next slice',
      openAtBoundary: carried.map((x) => ({
        book: x.book,
        entry: x.entry,
        exit: x.exit,
        reason: x.reason,
        lotNet: x.net,
        mae: x.mae,
        maeAt: x.maeAt
      })),
      openMarkAtBoundary: carried.length ? r2(openMark) : 0,
      openShareOfTrainingNet: carried.length
        ? period.equity > 0
          ? openMark / period.equity
          : 'undefined (training net ≤ 0)'
        : 0,
      giveBack: carried.length
        ? carried.map((x) => ({
            book: x.book,
            entry: x.entry,
            exit: x.exit,
            reason: x.reason,
            markAtBoundary: r2(openMark),
            changeToExitOrEnd: r2(x.net - openMark)
          }))
        : 'none open',
      trainingOpenLot: training ? ((training.risk as { openLot?: unknown } | undefined)?.openLot ?? null) : null,
      trainingOpenShare: training ? ((training.risk as { openShare?: unknown } | undefined)?.openShare ?? null) : null
    },
    d1: d1SliceStats(lots, spec.end),
    nextSlice: {
      lots: nextLots.length,
      byBook: Object.fromEntries(
        ['D1:GDX', 'D1:VGT', 'G:VGT'].map((bk) => [bk, nextLots.filter((x) => x.book === bk).length])
      ),
      worstLotMae: maes.length ? maes[0]! : null,
      maeMedian: maes.length ? r2(quantile(maes, 0.5)) : null,
      maeP90: maes.length ? r2(quantile(maes, 0.1)) : null,
      worstRealized: nextLots
        .filter((x) => x.exit !== null)
        .reduce<number | null>((a, x) => (a === null || x.net < a ? x.net : a), null),
      losing: nextLots.filter((x) => x.exit !== null && x.net < 0).length,
      exitReasons: nextLots.reduce<Record<string, number>>((a, x) => ((a[x.reason] = (a[x.reason] ?? 0) + 1), a), {})
    },
    stresses: st,
    neighbourhood: {
      label:
        'the training selection family (2 × 128, regenerated) replayed on the next slice — describes the training-selected region on the following slice, not prospective robustness',
      draws: p.unique.length,
      medianSliceDd: r2(quantile(sliceDds, 0.5)),
      p90SliceDd: r2(quantile(sliceDds, 0.9)),
      worstSliceDd: r2(sliceDds.at(-1) ?? 0),
      medianSliceNet: r2(quantile(sliceNets, 0.5)),
      p10SliceNet: r2(quantile(sliceNets, 0.1)),
      breaches: k,
      breachShare: k / Math.max(1, sliceDds.length),
      wilson95: wilson(k, sliceDds.length)
    }
  };
};
export type SliceRow = ReturnType<typeof sliceRowOf>;

// the subjects of a cutoff's slice: the sealed selection's subjects, then New L0 literal (descriptive control)
export const sliceSubjectsOf = (sel: { subjects: Subject[] }): SliceSubject[] => {
  const out: SliceSubject[] = sel.subjects.map((s) => ({
    id: s.id,
    label: s.label,
    track: s.track,
    roles: s.roles,
    kind: s.kind,
    cfg: canonicalCfg(s.cfg)
  }));
  const nl0 = newL0Cfg();
  const id = cfgId(nl0);

  if (!out.some((s) => s.id === id))
    out.push({
      id,
      label: 'control New L0 (literal, its own Growth; descriptive)',
      track: 'control',
      roles: ['control New L0'],
      kind: 'control',
      cfg: nl0
    });
  return out;
};

const sessionsAfter = (dates: readonly string[], end: string) => dates.filter((d) => d > end);

export const runSlice = async (c: CutoffKey, resume = false) => {
  if (c === 'C24')
    throw new Error('the C24 "slice" is the formal validation on FULL: Assignment 4 only (validation.ts)');

  const spec = cutoffSpecs[c];
  const g = assertCampaignAuthorized('slice', { name: spec.sliceDoor, use: 'slice' });
  const file = sliceRecordFile(c);

  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: the ${c} slice is sealed (never repeated)`);
  if (!isSealed(selectionFile(c))) throw new Error(`${c}: the selection is not sealed`);

  const sel = readJson<{ subjects: Subject[]; qualification: { file: string; sha256: string }[] }>(selectionFile(c));
  const subjects = sliceSubjectsOf(sel);
  const training = new Map<string, QEvidence>();

  for (const q of sel.qualification) {
    const f = path.join(resultsDir, '..', '..', '..', q.file);

    if (sha256File(f) !== q.sha256) throw new Error(`${q.file}: differs from the selection's hash`);
    for (const e of readJson<{ evidence: QEvidence[] }>(f).evidence) if (!training.has(e.id)) training.set(e.id, e);
  }

  const maxFresh = subjects.length * (2 + Object.keys(stresses).length + 2 * fidelity.n + 64);

  assertLedger(g.authorization.budget.ceilingRequested, maxFresh, `slice ${c}`);

  const t0 = Date.now();

  return withOfficialJob({
    job: `${c}-slice`,
    resume,
    identity: definitionOf('slice', {
      cutoff: c,
      door: spec.sliceDoor,
      slice: spec.slice,
      boundary: spec.end,
      subjects: subjects.map((s) => s.id)
    }),
    door: spec.sliceDoor as 'D21' | 'D23' | 'D24',
    use: 'slice',
    doorPurpose: `official slice ${c} → ${spec.slice.join('…')} (D1DP-C revision 2)`,
    maxFresh,
    body: async (lab: EvalLab, ctx) => {
      const dates = sessionsAfter(ctx.door.dates, spec.end);

      if (dates[0] !== spec.slice[0] || dates.at(-1) !== spec.slice[1])
        throw new Error(`${c}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${spec.slice.join('…')}`);

      const plans = slicePlan(subjects, c, spec, dates);
      const items = plans.flatMap((p) => p.items);

      if (items.length > maxFresh) throw new Error(`${c}: ${items.length} requested > the bound ${maxFresh}`);

      const recs = await lab.evalMany<SRec>(items, `slice ${c}`);
      let at = 0;
      const rows = plans.map((p) => {
        const mine = recs.slice(at, at + p.items.length);

        at += p.items.length;
        return sliceRowOf(p, mine, spec, training.get(p.s.id) ?? null);
      });
      const record = {
        kind: 'd1dp-campaign fold slice',
        protocol: 'D1DP-C revision 2 (PROTOCOL_R2.md §11)',
        cutoff: c,
        door: spec.sliceDoor,
        slice: spec.slice,
        boundary: spec.end,
        basis:
          'one continuous causal run from 2016-01-04 per subject (state, open lots, setups, restrictions, allocator and marks preserved; no cold start, no reset at the boundary); slice P&L = the change of the marked net from the boundary close; slice DD = the strict minute tracker restarted at the boundary close; whole-run figures beside it; session-close equities from 16-boundary period evaluations of the same run',
        label:
          'development slice, retrospective conditional D1 procedure test (Growth·VGT fixed at N/original, selected with 2016–2024 in view; previously examined history) — never a pristine holdout',
        selection: { file: rel(selectionFile(c)), sha256: sha256File(selectionFile(c)) },
        freeze: { revision: g.freeze.revision, sha256: g.freeze.sha256 },
        head: g.head,
        job: ctx.job.id,
        attestation: ctx.attestation,
        backend: ctx.backend,
        requested: items.length,
        rows,
        compute: lab.compute,
        wallSeconds: (Date.now() - t0) / 1000,
        finished: new Date().toISOString()
      };

      seal(file, record, `slice ${c}`);
      return { rows: rows.length, requested: items.length };
    }
  });
};
