// MSD1-A04B scenario matrix (PROTOCOL.md §6; brief §3.3) — frozen before any scored scenario. A scenario fixes the fill
// model and every book's execution parameters; the COPX size axis applies to the COPX book only (the other books keep the
// reference target $100,000); participation, latency, window, price proxy and cost rules apply to EVERY book alike (a
// COPX-only constraint would be an unfair comparison), except the COPX-only cost stresses (ST-CX*), which say so. For a
// COPX-free subject the size axis is void: only the $100,000 member of each size family runs.
import type { BookExec, ExecModel, Proxy } from './exec.ts';

export interface ScenarioDef {
  id: string;
  family: 'CANON' | 'LEG' | 'UNB' | 'CORE' | 'STRESS';
  mode: 'legacy' | 'causal';
  copxTarget: number; // the COPX book's target notional
  p: number; // entry participation (Infinity: unbounded comparator)
  px: number; // exit participation
  L: number; // entry latency, scheduled regular-session minutes
  Lx: number; // exit latency
  W: number | 'session';
  costCopx: number; // bps per side
  costOther: number;
  proxy: Proxy;
  minFill: number;
  note: string;
}

const SIZES = [25_000, 50_000, 75_000, 100_000] as const;
const k = (n: number) => `${n / 1000}k`;
const base = {
  p: 0.1,
  px: 0.1,
  L: 0,
  Lx: 0,
  W: 60 as number | 'session',
  costCopx: 10,
  costOther: 10,
  proxy: 'ohlc4' as Proxy,
  minFill: 0
};

const def = (id: string, family: ScenarioDef['family'], mode: ScenarioDef['mode'], copxTarget: number, o: Partial<ScenarioDef>, note: string): ScenarioDef => ({
  id,
  family,
  mode,
  copxTarget,
  ...base,
  ...o,
  note
});

// ----- the main matrix (every reference subject) -----
export const mainScenarios = (): ScenarioDef[] => {
  const out: ScenarioDef[] = [
    def('CANON', 'CANON', 'legacy', 100_000, { p: Infinity, px: Infinity, costCopx: 5, costOther: 5, W: 'session', proxy: 'open' }, 'canonical fills (identity with the official engine; $100k, 5 bps)')
  ];

  for (const s of SIZES)
    out.push(def(`LEG-c10-S${k(s)}`, 'LEG', 'legacy', s, { p: Infinity, px: Infinity, W: 'session', proxy: 'open' }, 'canonical timing and prices, 10 bps per side, COPX target s (no liquidity limit)'));
  for (const s of SIZES)
    out.push(def(`UNB-S${k(s)}`, 'UNB', 'causal', s, { p: Infinity, px: Infinity }, 'UNBOUNDED diagnostic comparator: causal timing + price proxy, no volume limit (never a realistic qualification)'));
  for (const s of SIZES)
    for (const p of [0.05, 0.1, 0.2])
      for (const L of [0, 5])
        out.push(def(`CORE-S${k(s)}-P${p * 100}-L${L}`, 'CORE', 'causal', s, { p, px: p, L, Lx: L }, 'core: 60-minute window, 10 bps, OHLC4 proxy, entry = exit participation and latency'));
  return out;
};

// ----- the stress matrix (the representative subset only; STRESS_SUBJECTS) -----
export const stressScenarios = (): ScenarioDef[] => {
  const out: ScenarioDef[] = [];
  const two = [100_000, 50_000];

  for (const s of SIZES) out.push(def(`ST-P1-S${k(s)}`, 'STRESS', 'causal', s, { p: 0.01, px: 0.01 }, '1 % participation (entry and exit)'));
  for (const s of two)
    for (const L of [1, 15]) out.push(def(`ST-L${L}-S${k(s)}`, 'STRESS', 'causal', s, { L, Lx: L }, `latency ${L} minutes (entry and exit)`));
  for (const s of two)
    for (const W of [15, 30, 'session'] as const)
      out.push(def(`ST-W${W === 'session' ? 'SES' : W}-S${k(s)}`, 'STRESS', 'causal', s, { W }, `entry window ${W === 'session' ? 'the rest of the session' : `${W} minutes`}`));
  for (const s of two) {
    out.push(def(`ST-C5-S${k(s)}`, 'STRESS', 'causal', s, { costCopx: 5, costOther: 5 }, 'cost 5 bps every book'));
    out.push(def(`ST-CX20-S${k(s)}`, 'STRESS', 'causal', s, { costCopx: 20 }, 'cost COPX 20 bps, others 10'));
    out.push(def(`ST-CX50-S${k(s)}`, 'STRESS', 'causal', s, { costCopx: 50 }, 'cost COPX 50 bps, others 10'));
    out.push(def(`ST-C20-S${k(s)}`, 'STRESS', 'causal', s, { costCopx: 20, costOther: 20 }, 'cost 20 bps every book'));
    out.push(def(`ST-C50-S${k(s)}`, 'STRESS', 'causal', s, { costCopx: 50, costOther: 50 }, 'cost 50 bps every book'));
  }
  for (const s of two) {
    out.push(def(`ST-XP1-S${k(s)}`, 'STRESS', 'causal', s, { px: 0.01 }, 'exit participation 1 % (entry 10 %)'));
    out.push(def(`ST-XL15-S${k(s)}`, 'STRESS', 'causal', s, { Lx: 15 }, 'exit latency 15 minutes (entry 0)'));
  }
  for (const s of two) {
    out.push(def(`ST-ADV-S${k(s)}`, 'STRESS', 'causal', s, { proxy: 'adverse' }, 'adverse proxy: buys at the bar high, sells at the bar low'));
    out.push(def(`ST-OPEN-S${k(s)}`, 'STRESS', 'causal', s, { proxy: 'open' }, 'open proxy: the bar open'));
  }
  for (const W of [60, 15] as const)
    for (const s of two)
      out.push(def(`ST-MF50-W${W}-S${k(s)}`, 'STRESS', 'causal', s, { minFill: 0.5, W }, `minimum fill 50 % of target at the ${W}-minute deadline, else liquidate the partial position`));
  for (const s of SIZES)
    out.push(def(`ST-JOINT-S${k(s)}`, 'STRESS', 'causal', s, { p: 0.05, px: 0.05, L: 15, Lx: 15, W: 15, costCopx: 20, costOther: 20, proxy: 'adverse' }, 'adverse joint stress: 5 %, latency 15, window 15, 20 bps, adverse proxy'));
  return out;
};

// ----- the fold matrix (A03 fold-primary chains) -----
export const FOLD_SCENARIOS = ['CANON', 'CORE-S100k-P10-L0', 'CORE-S50k-P10-L0', 'CORE-S100k-P5-L5'] as const;

// a scenario is void for a COPX-free subject when it differs from another only by the COPX target or the COPX-only cost
export const appliesTo = (sc: ScenarioDef, copx: boolean) =>
  copx || (sc.copxTarget === 100_000 && !sc.id.startsWith('ST-CX'));

export const modelOf = (sc: ScenarioDef): ExecModel => ({
  id: sc.id,
  mode: sc.mode,
  book: (_b: string, symbol: string): BookExec => ({
    target: symbol === 'COPX' ? sc.copxTarget : 100_000,
    costBps: symbol === 'COPX' ? sc.costCopx : sc.costOther,
    participation: sc.p,
    exitParticipation: sc.px,
    latency: sc.L,
    exitLatency: sc.Lx,
    window: sc.W,
    proxy: sc.proxy,
    minFill: sc.minFill
  })
});

export const allScenarioDefs = () => [...mainScenarios(), ...stressScenarios()];
export const scenarioById = (id: string) => {
  const s = allScenarioDefs().find((x) => x.id === id);

  if (!s) throw new Error(`unknown scenario ${id}`);
  return s;
};
