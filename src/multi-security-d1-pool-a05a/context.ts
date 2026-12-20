// MSD1-A05A — the official joint optimizer of the frozen 60 (PROTOCOL.md 1.0.0 + AMENDMENTS A1/O1/O2; engineering
// completion brief 2026-12-19). Constants only: the namespace, the frozen schedule (§7.1, §7.2), the folds (§3, §9), the
// arms (§4.1), the instrument (§8.1) and the qualification policy (§8.4). Every underspecified choice this core resolves is
// recorded prospectively in research/multi-security-d1-pool/assignment05a/engineering/ENGINEERING_RESOLUTIONS.md (ER-n).
import { deriveSeed, Rng } from '../optimizer/rng.ts';
import { RE_EXPERIMENTAL, limitOf } from '../risk-envelope/policy.ts';

export const STUDY = 'research/multi-security-d1-pool'; // the job namespace root (openJob refuses nested study paths)
export const STUDY_DIR = 'research/multi-security-d1-pool/assignment05a';
export const PROTOCOL_VERSION = 'MSD1-A05A 1.0.0';
export const NS = 'msd1-a05a';
export const CORE_VERSION = 'msd1-a05a-core/1.0.0';

// canonical book order (§5): the tie order and the instrument's fixed column blocks (§8.1, SD04 AD4: 14 per symbol)
export const CANON = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB'] as const;
export const COLUMNS_PER_BOOK = 14;
export const COLUMNS = CANON.length * COLUMNS_PER_BOOK; // 154

export type Cutoff = 'C19' | 'C21' | 'C23' | 'C24';
export type Arm = 'seeded' | 'unseeded' | 'plain';
export const CUTOFFS: readonly Cutoff[] = ['C19', 'C21', 'C23', 'C24'];
export const ARMS: readonly Arm[] = ['seeded', 'unseeded', 'plain'];
export const DOOR_OF: Record<Cutoff, string> = { C19: 'D19', C21: 'D21', C23: 'D23', C24: 'D24' };
export const DOOR_END: Record<string, string> = {
  D19: '2019-12-31',
  D21: '2021-12-31',
  D23: '2023-12-29',
  D24: '2024-12-31'
};
export const R1_FIRST = '2016-01-04';
export const R1_DEVELOPMENT_END = '2024-12-31';

// forward slices (§3): the fold of cutoff C is evaluated on the NEXT cutoff's door; C24 has none
export interface Fold {
  cut: Cutoff;
  next: Cutoff;
  boundary: string;
  slice: [string, string];
}
export const FOLDS: readonly Fold[] = [
  { cut: 'C19', next: 'C21', boundary: '2019-12-31', slice: ['2020-01-02', '2021-12-31'] },
  { cut: 'C21', next: 'C23', boundary: '2021-12-31', slice: ['2022-01-03', '2023-12-29'] },
  { cut: 'C23', next: 'C24', boundary: '2023-12-29', slice: ['2024-01-02', '2024-12-31'] }
];
export const prevCutoff = (c: Cutoff): Cutoff | null => (c === 'C19' ? null : CUTOFFS[CUTOFFS.indexOf(c) - 1]!);

// §7.1 — one search job; `calls` × `size` requested evaluations per stage (E = 50,000; selection 2,560; gate 29)
export interface Schedule {
  screen: { calls: number; size: number };
  rung1: { centres: number; n: number };
  nsga: { islands: number; population: number; generations: number };
  rung2: { centres: number; n: number };
  rung3: { centres: number; n: number };
  refine: { starts: number; moves: number; calls: number };
  shortlist: { size: number; profitSlots: number };
  selection: { families: number; n: number };
  confirmation: { families: number; n: number };
  nbhd: { families: number; n: number };
  maxSeeds: number;
  pooledK: number; // the pooled confirmation list's length (§8.3: ten; MINI: four) — the runner reserves exactly this
}
export const SCHEDULE: Schedule = {
  screen: { calls: 3, size: 4096 },
  rung1: { centres: 64, n: 16 },
  nsga: { islands: 8, population: 128, generations: 30 },
  rung2: { centres: 16, n: 64 },
  rung3: { centres: 8, n: 128 },
  refine: { starts: 4, moves: 980, calls: 8 },
  shortlist: { size: 10, profitSlots: 3 },
  selection: { families: 2, n: 128 },
  confirmation: { families: 3, n: 128 },
  nbhd: { families: 2, n: 128 },
  maxSeeds: 64,
  pooledK: 10
};
// the miniature schedule (engineering resolution ER-10, versioned `msd1-a05a-mini/1`): the SAME control flow with small
// stage sizes, for the fixture acceptance and — only if the owner approves it — the bounded real engineering acceptance
// (CPU/GPU mini-optimization). Never used by a pilot or campaign job.
export const MINI_VERSION = 'msd1-a05a-mini/1';
export const MINI: Schedule = {
  screen: { calls: 1, size: 96 },
  rung1: { centres: 8, n: 8 },
  nsga: { islands: 2, population: 16, generations: 3 },
  rung2: { centres: 4, n: 8 },
  rung3: { centres: 2, n: 16 },
  refine: { starts: 1, moves: 32, calls: 2 },
  shortlist: { size: 4, profitSlots: 1 },
  selection: { families: 2, n: 8 },
  confirmation: { families: 3, n: 8 },
  nbhd: { families: 2, n: 8 },
  maxSeeds: 8,
  pooledK: 4
};
export const FULL_VERSION = 'msd1-a05a-full/1';
export const SCHEDULES: Record<'full' | 'mini', { schedule: Schedule; version: string }> = {
  full: { schedule: SCHEDULE, version: FULL_VERSION },
  mini: { schedule: MINI, version: MINI_VERSION }
};

export const coreRequested = (s: Schedule) =>
  s.screen.calls * s.screen.size +
  s.rung1.centres * s.rung1.n +
  s.nsga.islands * s.nsga.population * s.nsga.generations +
  s.rung2.centres * s.rung2.n +
  s.rung3.centres * s.rung3.n +
  s.refine.starts * s.refine.moves;
export const selectionRequested = (s: Schedule) => s.shortlist.size * s.selection.families * s.selection.n;
export const GATE_CHARGE = 29; // 28 parity subjects + 1 smoke (official.ts; SD04 jobs.ts)
// per confirmed centre: detail centre, centre, the eight stresses, families × n confirmation draws
export const perConfirmedOf = (s: Schedule) => 1 + 1 + 8 + s.confirmation.families * s.confirmation.n;
// a job's planned bound under a schedule (the runner's reservation without the §5 supplement; PROTOCOL §7.2 lines)
// gate: the job's session gate charge (GATE_CHARGE on the GPU; 0 for a CPU-reference job, which opens no GPU session)
export const plannedBoundOf = (s: Schedule, kind: 'search' | 'confirmation', size: number, carry: boolean, gate = GATE_CHARGE) =>
  kind === 'search'
    ? coreRequested(s) + selectionRequested(s) + gate
    : s.pooledK * perConfirmedOf(s) + (carry ? 8 + s.nbhd.families * s.nbhd.n : 0) + size + 1 + gate;
export const PER_CONFIRMED = 1 + 1 + 8 + SCHEDULE.confirmation.families * SCHEDULE.confirmation.n; // 394
if (coreRequested(SCHEDULE) !== 50_000) throw new Error('the frozen schedule must request 50,000 core evaluations');
if (selectionRequested(SCHEDULE) !== 2_560) throw new Error('the frozen selection line must request 2,560 evaluations');
if (PER_CONFIRMED !== 394) throw new Error('a confirmed centre must cost 394 requested evaluations');

// §5 — economics and controls
export const C0 = 100_000;
export const ADOPTED_EM = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;
export const CAP_GRID = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180] as const; // the pool domain's 10 levels (SD03 CAP_DAYS)

// §8.4 — re-40-25-25@1.0.0 (imported, never copied): a value equal to its limit passes
export const POLICY = RE_EXPERIMENTAL;
export const LIMITS = {
  markedDd: limitOf(POLICY.markedDd.pct, C0),
  principalLoss: limitOf(POLICY.principalLoss!.pct, C0),
  bankedDd: limitOf(POLICY.bankedDd!.pct, C0),
  secondaryMarkedDd: 35_000
};
if (LIMITS.markedDd !== 40_000 || LIMITS.principalLoss !== 25_000 || LIMITS.bankedDd !== 25_000)
  throw new Error('re-40-25-25@1.0.0 limits changed');

// the eight stresses (§8.4; SD03/SD04 order), as pool options
export const STRESSES: readonly { name: string; friction: Record<string, number | string> }[] = [
  { name: 'cost 0 bps', friction: { costBps: 0 } },
  { name: 'cost 10 bps', friction: { costBps: 10 } },
  { name: 'cost 20 bps', friction: { costBps: 20 } },
  { name: 'interest 14%', friction: { rate: 0.14 } },
  { name: 'stop slippage +25 bps', friction: { stopSlippageBps: 25 } },
  { name: 'next-open stops', friction: { stopFill: 'next-open' } },
  { name: 'cost 2 bps', friction: { costBps: 2 } },
  { name: 'stop slippage +10 bps', friction: { stopSlippageBps: 10 } }
];
export const Q5_STRESS = 'cost 10 bps';

// RNG (§4.2): deriveSeed with namespace msd1-a05a; the job matrix carries the hex words — both directions are checked
export const seedOf = (...labels: (string | number)[]) => deriveSeed(NS, ...labels);
export const hexOf = (w: readonly number[]) => w.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('-');
export const wordsOf = (hex: string) => {
  const w = hex.split('-').map((x) => Number.parseInt(x, 16));

  if (w.length !== 4 || w.some((x) => !Number.isInteger(x) || x < 0 || x > 0xffffffff))
    throw new Error(`seed ${hex}: four 32-bit hex words are required`);
  return w;
};

// exact RNG state (the sfc32 words) for checkpoints: a restored generator continues the identical sequence
interface RngFields {
  a: number;
  b: number;
  c: number;
  d: number;
}
export const rngState = (r: Rng): [number, number, number, number] => {
  const x = r as unknown as RngFields;

  return [x.a, x.b, x.c, x.d];
};
export const rngRestore = (s: readonly number[]): Rng => {
  if (s.length !== 4 || s.some((v) => !Number.isInteger(v))) throw new Error('an RNG state is four integers');

  const r = new Rng([1, 2, 3, 4]);
  const x = r as unknown as RngFields;

  [x.a, x.b, x.c, x.d] = s as [number, number, number, number];
  return r;
};

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
