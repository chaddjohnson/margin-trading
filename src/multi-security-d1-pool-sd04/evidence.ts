// MSD1-SD04 evidence (PROTOCOL.md §6–§8). Every figure is the actual pooled replay of the configuration on the official GPU
// (standalone sums are never used).
//
// P0 CENSUS ROW (one exact centre per configuration, baseline options, risk envelope): net, marked DD, the envelope
// (principal loss and banked DD, liquidation and marked), lots / wins / losses, interest, costs, sessions held / sessions,
// per member book (subset order) its funded lots and principal-days; `riskPass` = net > 0 AND the centre envelope passes
// re-40-25-25@1.0.0 (Q1 ∧ Q2, assessArm with the study policy); `allFunded` = every member book funded ≥ 1 lot (Q6).
// Stored columnar (CENSUS_COLUMNS) in the sealed per-door records.
//
// P1 SELECTION STATISTICS (2 × 128 selection draws, unique identities, ranking only): A03/SD03 pooledStats — R = ½ P50 +
// ½ P10, P10, P90 marked DD, breaches; the selection p90 of the liquidation principal loss and banked DD (report-only).
//
// P2 EVIDENCE (SD03's Q1–Q6 instrument, unchanged, with A03's pool Q6): the DETAILED centre, the centre, SD03's eight
// stresses (A3's six + cost 2 bps + stop slippage +10 bps; Q5 = cost 10 bps), the INDEPENDENT confirmation 3 × 128 (Q3,
// Q4) — 394 requested per centre; the selection 2 × 128 = 256 of P1 are reused by identity (same candidate, options, door
// and seeds), so a qualified centre's instrument is SD03's 650. Verdict: A03 poolVerdict (pilot EXP arm Q1–Q5 under
// re-40-25-25@1.0.0, unrounded confirmation p90 per gated metric and unrounded p10; pool Q6); the $35,000 CTRL verdict
// on the same evaluations is report-only.
import { canonHash } from '../gpu-backend/canon.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { pooledStats } from '../vg-l0-risk-families/qualify.ts';
import { arms as pilotArms } from '../vg-l0-risk-envelope-pilot/context.ts';
import { assessArm } from '../vg-l0-risk-envelope-pilot/fitness.ts';
import { envNbStats } from '../vg-l0-risk-envelope-pilot/fitness.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import type { Envelope } from '../gpu-backend/batch.ts';
import { type PoolCandidate, type PoolEvalOptions, candidateId } from '../d1-pools/config.ts';
import type { PoolRec } from '../d1-pools/evaluate.ts';
import { participationOf, poolVerdict } from '../multi-security-d1-pool-a03/evidence.ts';
import { policyTailOf } from '../multi-security-d1-pool/qualify.ts';
import { stresses as sd03Stresses } from '../multi-security-d1-pool-sd03/qualify.ts';
import { C0, armPolicy, ceiling, r2 } from './context.ts';
import type { Draw, Family } from './candidate.ts';

export type PRec = PoolRec & { error?: string; envelope?: Envelope; risk?: { rows: RiskRow[] } };
export interface RiskRow {
  book: string;
  entry: string;
  exit: string | null;
  net: number;
  mae: number;
  reason: string;
  days: number;
}

export const BASE: PoolEvalOptions = {}; // SD03 arm D's pool options (A03 baseOptions): 5 bps / side, 11 %, canonical fills
export const STRESSES: Record<string, PoolEvalOptions> = Object.fromEntries(
  Object.entries(sd03Stresses).map(([k, f]) => [k, { friction: { ...f } } as PoolEvalOptions])
);
if (Object.keys(STRESSES).length !== 8 || !STRESSES['cost 10 bps'])
  throw new Error('SD03 has eight stresses with cost 10 bps');
export const P2_PER_CENTRE = 2 + Object.keys(STRESSES).length + 3 * 128; // 394 (+ 256 reused selection draws = 650)

const envOf = (r: PRec, where: string) => checkEnvelope(r.envelope, where);
const failOf = (r: PRec, where: string) => {
  if (r.error) throw new Error(`${where}: ${r.error}`);
  return r;
};

// ----- P0 census rows -----

export const CENSUS_COLUMNS = [
  'key',
  'id',
  'net',
  'dd',
  'plLiq',
  'bdLiq',
  'plMarked',
  'bdMarked',
  'lots',
  'wins',
  'losses',
  'interest',
  'costs',
  'held',
  'sessions',
  'riskPass',
  'allFunded',
  'bookLots',
  'bookPrincipalDays'
] as const;
export type CensusRow = [
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  0 | 1,
  0 | 1,
  number[],
  number[]
];
export const C = Object.fromEntries(CENSUS_COLUMNS.map((k, i) => [k, i])) as Record<
  (typeof CENSUS_COLUMNS)[number],
  number
>;

export const centrePass = (r: PRec) => !r.error && r.net > 0 && assessArm(r as never, armPolicy('D'), 'census').pass;

export const censusRow = (key: string, cand: PoolCandidate, r: PRec): CensusRow => {
  failOf(r, key);
  if (r.id !== candidateId(cand)) throw new Error(`${key}: record ${r.id} is not ${candidateId(cand)}`);

  const e = envOf(r, key);
  const books = cand.topology.books.map((b) => b.id);

  return [
    key,
    r.id,
    r.net,
    r.dd,
    e.principalLossLiquidation,
    e.bankedDdLiquidation,
    e.principalLossMarked,
    e.bankedDdMarked,
    r.lots,
    r.wins,
    r.losses,
    r.interest,
    r.costs,
    r.sessionsHeld,
    r.sessions,
    centrePass(r) ? 1 : 0,
    books.every((b) => (r.books[b]?.lots ?? 0) > 0) ? 1 : 0,
    books.map((b) => r.books[b]!.lots),
    books.map((b) => r.books[b]!.principalDays)
  ];
};

// ----- P1 selection statistics -----

export interface SelectStats {
  key: string;
  id: string;
  robust: number;
  median: number;
  p10: number;
  p90Net: number;
  p90Dd: number;
  worstDd: number;
  breaches: number;
  breachShare: number;
  drawn: number;
  unique: number;
  invalid: number;
  duplicates: number;
  p90PlLiq: number;
  p90BdLiq: number;
}

export const p1Items = (fams: readonly Family[]) =>
  fams.flatMap((f) => f.draws.map((d) => ({ pool: d.candidate, options: BASE, risk: true as const })));

export const selectStatsOf = (
  key: string,
  centre: PRec,
  fams: readonly Family[],
  recs: readonly PRec[]
): SelectStats => {
  let at = 0;
  const per = fams.map((f) => ({
    draws: f.draws.map((d: Draw) => ({ id: d.id, clipped: d.clipped })),
    recs: f.draws.map(() => recs[at++]!)
  }));

  if (at !== recs.length) throw new Error(`${key}: ${recs.length} selection records for ${at} draws`);

  const s = pooledStats(centre as never, per as never);
  const env = envNbStats(s.recs as never);

  return {
    key,
    id: centre.id,
    robust: s.nb.robust,
    median: s.nb.median,
    p10: s.nb.p10,
    p90Net: s.nb.p90Net,
    p90Dd: s.nb.p90Dd,
    worstDd: s.nb.worstDd,
    breaches: s.nb.breaches,
    breachShare: s.nb.breachShare,
    drawn: fams.reduce((a, f) => a + f.drawn, 0),
    unique: s.unique,
    invalid: fams.reduce((a, f) => a + f.invalid, 0),
    duplicates: fams.reduce((a, f) => a + f.duplicates, 0),
    p90PlLiq: env.principalLoss.liquidation.p90,
    p90BdLiq: env.bankedDd.liquidation.p90
  };
};

// ----- P2 evidence -----

export const p2Items = (centre: PoolCandidate, confirm: readonly Family[]) => [
  { pool: centre, options: BASE, detail: true as const, risk: true as const },
  { pool: centre, options: BASE, risk: true as const },
  ...Object.values(STRESSES).map((o) => ({ pool: centre, options: o, risk: true as const })),
  ...confirm.flatMap((f) => f.draws.map((d) => ({ pool: d.candidate, options: BASE, risk: true as const })))
];

export const p2EvidenceOf = (
  key: string,
  centreCand: PoolCandidate,
  confirm: readonly Family[],
  recs: readonly PRec[],
  censusNet: number
) => {
  let at = 0;
  const detail = failOf(recs[at++]!, `${key} detail`);
  const centre = failOf(recs[at++]!, `${key} centre`);
  const stress: Record<string, PRec> = {};

  for (const k of Object.keys(STRESSES)) stress[k] = recs[at++]!;

  const per = confirm.map((f) => ({
    draws: f.draws.map((d) => ({ id: d.id, clipped: d.clipped })),
    recs: f.draws.map(() => recs[at++]!)
  }));

  if (at !== recs.length) throw new Error(`${key}: ${recs.length} records for ${at} P2 items`);
  if (centre.id !== candidateId(centreCand)) throw new Error(`${key}: centre ${centre.id} is not the candidate`);
  if (detail.net !== centre.net || detail.signature !== centre.signature)
    throw new Error(`${key}: the detailed centre differs`);
  if (centre.net !== censusNet)
    throw new Error(`${key}: the P2 centre net ${centre.net} ≠ the census ${censusNet} (identity)`);

  const c = pooledStats(centre as never, per as never);
  const confirmRecs = c.recs as unknown as PRec[];
  const p10 = quantile(
    confirmRecs.map((r) => (r.error ? -C0 : r.net)).sort((a, b) => a - b),
    0.1
  );
  const s10 = stress['cost 10 bps']!;
  const v = poolVerdict(centre, { nb: c.nb, recs: confirmRecs }, s10, p10);
  const s35 = poolVerdict(centre, { nb: c.nb, recs: confirmRecs }, s10, p10, pilotArms.CTRL);
  const env = envNbStats(c.recs as never);
  const lots = (detail.risk?.rows ?? []).map((x) => ({
    book: x.book,
    entry: x.entry,
    exit: x.exit,
    net: x.net,
    mae: x.mae,
    reason: x.reason,
    days: x.days
  }));

  return {
    key,
    id: centre.id,
    centre: {
      net: centre.net,
      dd: centre.dd,
      envelope: envOf(centre, `${key} centre`),
      lots: centre.lots,
      wins: centre.wins,
      losses: centre.losses,
      interest: centre.interest,
      costs: centre.costs,
      sessionsHeld: centre.sessionsHeld,
      sessions: centre.sessions,
      years: centre.years,
      topEpisodeShare: centre.topEpisodeShare,
      signature: centre.signature,
      funded: centre.funded
    },
    participation: participationOf(centre),
    stress: Object.fromEntries(
      Object.entries(stress).map(([k, r]) => [
        k,
        r.error ? { error: r.error } : { net: r.net, dd: r.dd, envelope: envOf(r, `${key} ${k}`) }
      ])
    ),
    confirm: c.nb,
    confirmDraws: { drawn: confirm.reduce((a, f) => a + f.drawn, 0), unique: c.unique },
    confirmEnvelopeP90: {
      markedDd: env.markedDd.p90,
      principalLossLiq: env.principalLoss.liquidation.p90,
      bankedDdLiq: env.bankedDd.liquidation.p90
    },
    confirmP10Unrounded: p10,
    gates: v.gates,
    qualified: v.qualified,
    failed: v.failed,
    severity: v.severity,
    reasons: v.reasons,
    secondary35: { qualified: s35.qualified, failed: s35.failed },
    policyTail: policyTailOf(confirmRecs as never),
    detailLots: lots,
    // the canonical hash of the detailed centre record without its envelope (the CPU replay identity of exports, §11.4)
    detailHash: (() => {
      const x = { ...(detail as unknown as Record<string, unknown>) };

      delete x.envelope;
      return canonHash(x);
    })(),
    ceiling
  };
};
export type P2Evidence = ReturnType<typeof p2EvidenceOf>;

export const roundCents = r2;
