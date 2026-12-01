// gpu-backend: the capability set an optimization DOMAIN can reach (standard 3.0.0 §9.4: a preflight checks the
// whole reachable search space, not the starting seeds or the first batch). The features are derived by ENCODING
// every structural combination of the genome (with the encoder the GPU path uses) under every option set the
// optimizer's stages use — never declared by hand — so a feature the search could generate but the GPU lacks is found
// before any expensive work. The domain of the deferred risk-envelope pilot is Assignment 3's plus the risk inputs.
import type { Door } from '../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';
import { configOfGenome, levelCounts, structuralGenes } from '../growth140-vgt-s8m/space.ts';
import { type Family, families } from '../vg-l0-full-joint/space.ts';
import { vOptions } from '../vg-l0-full-joint/nl0.ts';
import { stresses } from '../vg-l0-full-joint/qualify.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import type { D1RiskControls3, RiskConfig3 } from '../d1-risk-controls-rc3/config.ts';
import { encodeD1, encodeGrowth } from './encode.ts';
import { FEATURE, featureNames } from './layout.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';

export interface DomainFeatures {
  name: string;
  features: bigint;
  growthStructures: number;
  d1Structures: number;
  optionSets: string[];
}

const window = { from: '2016-01-04', to: '2024-12-31' } as unknown as Door;

// every Growth 1.4.0 structure of the 8 structural genes (numeric genes at their middle level)
export const growthStructureFeatures = () => {
  let f = 0n;
  let n = 0;
  const nS = structuralGenes.length;
  const rec = (i: number, g: number[]) => {
    if (i === nS) {
      const genome = [...g, ...levelCounts.slice(nS).map((l) => Math.floor((l - 1) / 2))];
      let c;

      try {
        c = configOfGenome(genome);
      } catch {
        return; // an invalid structure is not reachable (the search's own decoder refuses it)
      }
      const quad = { g: { VGT: c, GDX: c } } as unknown as Quad;

      for (const o of [
        vOptions,
        { ...vOptions, friction: { stopFill: 'next-open' as const } },
        { ...vOptions, friction: { stopSlippageBps: 25 } }
      ])
        f |= encodeGrowth(window, quad, 'G:VGT', o).features;
      n++;
      return;
    }
    for (let v = 0; v < structuralGenes[i]!.options.length; v++) rec(i + 1, [...g, v]);
  };

  rec(0, []);
  return { features: f, structures: n };
};

// every D1 book structure of Assignment 3: families A–D × decline gate × activation, both symbols
const controlsOf = (fam: Family, gate: boolean, entryDay: boolean): RiskConfig2['books']['D1:VGT'] =>
  ({
    protectiveStop:
      fam === 'A'
        ? { mode: 'off' }
        : { mode: 'on', stopDistanceTenths: 80, activation: entryDay ? 'entry-day' : 'next-session' },
    hold:
      fam === 'C'
        ? { mode: 'disabled' }
        : fam === 'D'
          ? { mode: 'adaptive', extendedHoldDays: 30, progressTenths: 40 }
          : { mode: 'legacy' },
    declineGate: gate ? { mode: 'on', losses: 2, recoveryTenths: 500, maxBlockSessions: 60 } : { mode: 'off' }
  }) as never;

export const d1StructureFeatures = (grid: Quad['d1']['VGT']) => {
  let f = 0n;
  let n = 0;

  for (const fam of families)
    for (const gate of [false, true])
      for (const entryDay of fam === 'A' ? [false] : [false, true]) {
        const controls = {
          books: { 'D1:GDX': controlsOf(fam, gate, entryDay), 'D1:VGT': controlsOf(fam, gate, entryDay) }
        } as unknown as RiskConfig2;
        const quad = { d1: { GDX: grid, VGT: grid } } as unknown as Quad;

        for (const o of [
          vOptions,
          { ...vOptions, d1Arm: 'native' as const },
          { ...vOptions, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } }
        ])
          for (const b of ['D1:GDX', 'D1:VGT'] as const)
            f |= encodeD1({ ...window, dates: [] } as unknown as Door, quad, controls, b, o).features;
        n++;
      }
  return { features: f, structures: n };
};

// the pool options the optimizer's stages use: the V structure, removal reruns, stresses, fold/validation boundaries,
// detailed records; plus the stress and report options of standard §2.6 / §5.1 (blackouts, whole shares, funding start,
// explicit tie order)
const POOL_OPTIONS =
  FEATURE.POOL |
  FEATURE.POOL_ENABLED |
  FEATURE.POOL_PERIODS |
  FEATURE.POOL_DETAIL |
  FEATURE.POOL_BLACKOUTS |
  FEATURE.POOL_WHOLE_SHARES |
  FEATURE.POOL_FUND_FROM |
  FEATURE.POOL_TIE_ORDER;

export const assignment3Domain = (grid: Quad['d1']['VGT']): DomainFeatures => {
  const g = growthStructureFeatures();
  const d = d1StructureFeatures(grid);

  return {
    name: 'assignment-3 (src/vg-l0-full-joint): D1·GDX + D1·VGT with RC 2 families A–D × gate × activation, Growth·VGT 1.4.0 (8 + 50 genes), L0 pool',
    features: g.features | d.features | POOL_OPTIONS,
    growthStructures: g.structures,
    d1Structures: d.structures,
    optionSets: [
      'V structure (Growth·GDX disabled)',
      ...Object.keys(stresses).map((s) => `stress: ${s}`),
      'removal reruns',
      'fold/validation boundaries',
      'detailed record',
      'blackouts',
      'whole shares',
      'funding start',
      'tie order'
    ]
  };
};

// the deferred risk-envelope pilot (NL0-R 0.1.0): Assignment 3's domain plus the risk-envelope inputs
export const riskEnvelopePilotDomain = (grid: Quad['d1']['VGT']): DomainFeatures => {
  const a = assignment3Domain(grid);

  return {
    ...a,
    name: `risk-envelope pilot (NL0-R 0.1.0): ${a.name} + risk-envelope inputs`,
    features: a.features | FEATURE.RISK_METRICS,
    optionSets: [...a.optionSets, 'risk-envelope inputs']
  };
};

export const describeFeatures = (f: bigint) => featureNames(f);
export type { EvalOptions };

// ----- the D1 downside-protection campaign (research/d1-downside-protection-campaign/, src/d1dp-campaign/) -----
// Assignment 3's D1 structures (families A–D × gate × activation) × every RC 3 mechanism variant a campaign genome can
// reach on a book — the raw decline exit (A1) with each reference and activation, the volatility-normalized decline exit
// (T1V) with each method and activation, the early stop (A3) with each activation, the re-entry restriction with each
// method and expiry — each variant alone and every combination (A1|T1V × A3 × restriction), on both books, under the
// campaign's option sets; Growth·VGT's structures (a superset: the campaign fixes Growth·VGT at N/original's phenotype);
// the pool options; the risk envelope and the per-book (D1-only) risk outputs (RISK_METRICS).
const rc3Variants = (): Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'>[] => {
  const a1: D1RiskControls3['declineExit'][] = [undefined as never];

  for (const reference of ['clamp', 'full', 'market'] as const)
    for (const entryDay of [false, true])
      a1.push({
        mode: 'on',
        lossTenths: 50,
        declineTenths: 50,
        lookbackSessions: 2,
        reference,
        ...(entryDay ? { activation: 'entry-day' as const } : {})
      });
  for (const method of ['ret', 'atr'] as const)
    for (const entryDay of [false, true])
      a1.push({
        mode: 'on',
        lossTenths: 50,
        lookbackSessions: 2,
        reference: 'clamp',
        scale: { method, sessions: 20, zTenths: 20 },
        ...(entryDay ? { activation: 'entry-day' as const } : {})
      });

  const a3: D1RiskControls3['earlyStop'][] = [
    undefined as never,
    { mode: 'on', stopTenths: 50, sessions: 3 },
    { mode: 'on', stopTenths: 50, sessions: 3, activation: 'entry-day' }
  ];
  const re: D1RiskControls3['reentry'][] = [undefined as never];

  for (const method of ['adaptive', 'upCloses', 'sma', 'rebound', 'cooldown'] as const)
    for (const expiry of method === 'cooldown' ? [false] : [false, true])
      re.push({
        mode: 'on',
        severityTenths: 20,
        method,
        ...(method === 'adaptive' ? { deeperTenths: 30, reboundTenths: 30 } : {}),
        ...(method === 'rebound' ? { reboundTenths: 30 } : {}),
        ...(method === 'upCloses' ? { upCloses: 2 } : {}),
        ...(method === 'sma' ? { smaSessions: 10 } : {}),
        ...(method === 'cooldown' ? { cooldownSessions: 5 } : {}),
        ...(expiry ? { maxSessions: 60 } : {})
      } as D1RiskControls3['reentry']);

  const out: Pick<D1RiskControls3, 'declineExit' | 'earlyStop' | 'reentry'>[] = [];

  for (const d of a1)
    for (const e of a3)
      for (const r of re)
        out.push({ ...(d ? { declineExit: d } : {}), ...(e ? { earlyStop: e } : {}), ...(r ? { reentry: r } : {}) });
  return out;
};

export const d1dpCampaignDomain = (grid: Quad['d1']['VGT']): DomainFeatures => {
  const g = growthStructureFeatures();
  const a3 = d1StructureFeatures(grid);
  const variants = rc3Variants();
  let f = 0n;
  let n = 0;

  for (const fam of families)
    for (const gate of [false, true])
      for (const entryDay of fam === 'A' ? [false] : [false, true])
        for (const v of variants) {
          const book = { ...(controlsOf(fam, gate, entryDay) as object), ...v } as D1RiskControls3;
          const controls = { version: 3, books: { 'D1:GDX': book, 'D1:VGT': book } } as RiskConfig3;
          const quad = { d1: { GDX: grid, VGT: grid } } as unknown as Quad;

          for (const o of [
            vOptions,
            { ...vOptions, d1Arm: 'native' as const },
            { ...vOptions, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } }
          ])
            for (const b of ['D1:GDX', 'D1:VGT'] as const)
              f |= encodeD1({ ...window, dates: [] } as unknown as Door, quad, controls as never, b, o).features;
          n++;
        }

  return {
    name: 'D1 downside-protection campaign (src/d1dp-campaign): D1·GDX + D1·VGT with RC 2 families A–D × gate × activation and every RC 3 variant (A1 raw × reference × activation, T1V × method × activation, A3 × activation, re-entry restriction × method × expiry, all combinations), Growth·VGT 1.4.0 (fixed at N/original; every structure covered), L0 pool, risk envelope and per-book risk outputs',
    features: g.features | a3.features | f | POOL_OPTIONS | FEATURE.RISK_METRICS,
    growthStructures: g.structures,
    d1Structures: a3.structures + n,
    optionSets: [...assignment3Domain(grid).optionSets, 'risk-envelope inputs', 'per-book (D1-only) risk outputs']
  };
};
