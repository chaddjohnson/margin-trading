// MSD1-A04C selectors (PROTOCOL.md §8): PURE functions of training records (stage T, the cutoff's own door). They never
// read an outer (next-slice) record; `assertTrainingRecord` refuses a training record whose door is not the cutoff's
// training door. Abstention (no eligible candidate) is a legitimate cash decision: the fold is flat.
import { type Cut, FOLDS, ROLE_BANK } from './context.ts';
import type { TrainMetrics } from './replay.ts';

export interface TrainEntry {
  key: string; // config key
  cut: Cut;
  pool: string;
  bank: string; // role:<R> | cap:<N|OFF> | s3
  cap: number | null;
  id: string;
  size: number;
  members: { symbol: string; source: string; label: string; id: string; cell: string }[];
  metrics: TrainMetrics;
}

export interface Choice {
  arm: string;
  cut: Cut;
  pool: string; // the pool (for U: the chosen pool)
  chosen: TrainEntry | null; // null = abstain
  candidates: number; // available bank entries
  eligible: number; // passing G_T
  reason: string;
}

export const assertTrainingRecord = (cut: Cut, doorName: string) => {
  const f = FOLDS.find((x) => x.cut === cut)!;

  if (!doorName.startsWith(`MSD1-A04C-${f.train}-`))
    throw new Error(`${cut}: a selection input from ${doorName} (only the training door ${f.train} is allowed)`);
};

const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// the role order of S1's ties; the cap order of S4's ties (OFF, then the longer cap)
export const roleRank = (bank: string) => {
  const r = bank.startsWith('role:') ? bank.slice(5) : null;
  const i = r ? (ROLE_BANK as readonly string[]).indexOf(r) : -1;

  return i < 0 ? 99 : i;
};
export const capRank = (cap: number | null) => (cap === null ? 0 : 1000 - cap); // OFF first, then 180, 120, …, 5

const riskTies = (a: TrainEntry, b: TrainEntry) =>
  cmp(a.metrics.bankedDdLiq, b.metrics.bankedDdLiq) ||
  cmp(a.metrics.markedDd, b.metrics.markedDd) ||
  cmp(a.metrics.principalLossLiq, b.metrics.principalLossLiq);

export const s1Order = (xs: readonly TrainEntry[]) =>
  [...xs].sort(
    (a, b) =>
      cmp(b.metrics.net, a.metrics.net) ||
      riskTies(a, b) ||
      cmp(roleRank(a.bank), roleRank(b.bank)) ||
      cmpStr(a.id, b.id)
  );

export const s4Order = (xs: readonly TrainEntry[]) =>
  [...xs].sort(
    (a, b) =>
      cmp(b.metrics.net, a.metrics.net) || riskTies(a, b) || cmp(capRank(a.cap), capRank(b.cap)) || cmpStr(a.id, b.id)
  );

// U's bank order: S1's roles first (role order), then S4's caps (cap order)
const bankRank = (e: TrainEntry) =>
  e.bank.startsWith('role:') ? roleRank(e.bank) : 10 + (e.cap === null ? 0 : 1000 - e.cap);
export const uOrder = (xs: readonly TrainEntry[]) =>
  [...xs].sort(
    (a, b) =>
      cmp(b.metrics.net, a.metrics.net) ||
      riskTies(a, b) ||
      cmp(a.size, b.size) ||
      cmpStr(a.pool, b.pool) ||
      cmp(bankRank(a), bankRank(b)) ||
      cmpStr(a.id, b.id)
  );

const pick = (
  arm: string,
  cut: Cut,
  pool: string,
  bank: readonly TrainEntry[],
  order: (x: readonly TrainEntry[]) => TrainEntry[]
): Choice => {
  const eligible = bank.filter((e) => e.metrics.gate.pass);
  const chosen = order(eligible)[0] ?? null;

  return {
    arm,
    cut,
    pool,
    chosen,
    candidates: bank.length,
    eligible: eligible.length,
    reason: chosen
      ? `highest training net among ${eligible.length} G_T-eligible of ${bank.length}`
      : bank.length
        ? `abstain: none of ${bank.length} passes G_T`
        : 'abstain: no bank entry available'
  };
};

const single = (arm: string, cut: Cut, pool: string, e: TrainEntry | null, gated: boolean): Choice => {
  if (!e)
    return {
      arm,
      cut,
      pool,
      chosen: null,
      candidates: 0,
      eligible: 0,
      reason: 'abstain: unavailable (a member has no holder)'
    };
  if (gated && !e.metrics.gate.pass)
    return {
      arm,
      cut,
      pool,
      chosen: null,
      candidates: 1,
      eligible: 0,
      reason: `abstain: G_T fails (${e.metrics.gate.reasons.join('; ')})`
    };
  return {
    arm,
    cut,
    pool,
    chosen: e,
    candidates: 1,
    eligible: e.metrics.gate.pass ? 1 : 0,
    reason: gated
      ? 'passes G_T'
      : `ungated${e.metrics.gate.pass ? '' : ` (G_T would fail: ${e.metrics.gate.reasons.join('; ')})`}`
  };
};

// every arm of one pool at one cutoff (U is chosen across pools: uChoice)
export const poolChoices = (cut: Cut, pool: string, entries: readonly TrainEntry[]): Choice[] => {
  const mine = entries.filter((e) => e.pool === pool && e.cut === cut);
  const roles = mine.filter((e) => e.bank.startsWith('role:'));
  const caps = mine.filter((e) => e.bank.startsWith('cap:'));
  const s0 = caps.find((e) => e.cap === null) ?? null;
  const da = roles.find((e) => e.bank === 'role:DA-robust-profit') ?? null;
  const s3 = mine.find((e) => e.bank === 's3') ?? null;

  if (!s0) throw new Error(`${cut} ${pool}: no S0 training entry`);
  return [
    single('S0', cut, pool, s0, false),
    single('S0G', cut, pool, s0, true),
    pick('S1', cut, pool, roles, s1Order),
    single('S2', cut, pool, da, true),
    single('S2u', cut, pool, da, false),
    single('S3', cut, pool, s3, true),
    single('S3u', cut, pool, s3, false),
    pick('S4', cut, pool, caps, s4Order)
  ];
};

export const uChoice = (cut: Cut, entries: readonly TrainEntry[]): Choice => {
  const bank = entries.filter((e) => e.cut === cut && (e.bank.startsWith('role:') || e.bank.startsWith('cap:')));
  const c = pick('U', cut, '*', bank, uOrder);

  return { ...c, pool: c.chosen?.pool ?? '(abstain)' };
};
