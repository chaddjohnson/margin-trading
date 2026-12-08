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
import { encodeD1, encodeD1Book, encodeGrowth, poolCooldownFeature } from './encode.ts';
import { d1Box } from '../vg-d1-growth-joint/space.ts';
import { type PoolDomain, canonicalPoolDomain, poolDomainHash } from '../d1-pools/genome.ts';
import { bookIdsOf, topologyId } from '../d1-pools/topology.ts';
import { D1_BOOKS, type EmergencyPolicy, families as emergencyFamilies, usesN, usesR } from '../d1-emergency/config.ts';
import {
  type EmergencyDomain,
  canReachEmergency,
  canonicalDomain,
  emergencyDomainHash,
  valuesOf
} from '../d1-emergency/domain.ts';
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

// ----- the per-D1-book emergency protection (GPU Phase 11) -----
// A study that opts in declares an EmergencyDomain (src/d1-emergency/domain.ts: per book off / fixed / search). Its
// reachable capability is derived by ENCODING, with the encoder the GPU path uses, every family each book can take (at
// the extreme values of each searchable range, and every fixed policy) on every D1 structure of Assignment 3 under every
// option set — never declared by hand. A domain whose books are all off adds nothing (and keeps the legacy name).
export const emergencyStructureFeatures = (grid: Quad['d1']['VGT'], em: EmergencyDomain) => {
  const c = canonicalDomain(em);
  let f = 0n;
  let n = 0;

  for (const b of D1_BOOKS) {
    const m = c.books[b];

    if (!m || m.mode === 'off') continue;

    const policies: EmergencyPolicy[] =
      m.mode === 'fixed'
        ? [m.policy]
        : m.families.flatMap((family) =>
            [m.tBps.min, m.tBps.max].map((tBps) => ({
              family,
              tBps,
              ...(usesN(family) ? { n: valuesOf(m.n!).at(-1)! } : {}),
              ...(usesR(family) ? { rBps: valuesOf(m.rBps!).at(-1)! } : {})
            }))
          );

    for (const p of policies) {
      if (!emergencyFamilies.includes(p.family)) throw new Error(`unknown family ${p.family}`);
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
              f |= encodeD1({ ...window, dates: [] } as unknown as Door, quad, controls, b, o, p).features;
            n++;
          }
    }
  }
  return { features: f, structures: n };
};

// a study's domain plus its declared emergency domain
export const withEmergencyDomain = (
  base: DomainFeatures,
  grid: Quad['d1']['VGT'],
  em: EmergencyDomain
): DomainFeatures => {
  if (!canReachEmergency(em)) return base;

  const e = emergencyStructureFeatures(grid, em);

  if ((e.features & FEATURE.D1_EMERGENCY) === 0n)
    throw new Error('an emergency domain that reaches no emergency feature');
  return {
    ...base,
    name: `${base.name} + D1 emergency protection (domain ${emergencyDomainHash(em).slice(0, 16)})`,
    features: base.features | e.features,
    d1Structures: base.d1Structures + e.structures,
    optionSets: [...base.optionSets, `emergency domain ${emergencyDomainHash(em).slice(0, 16)}`]
  };
};

// ----- the D1-only shared-capital pool (GPU Phase 12) -----
// A pool study declares a PoolDomain (src/d1-pools/genome.ts: its topology, per book a fixed D1 phenotype or the
// searchable structures, per book an emergency mode). Its reachable capability is derived by ENCODING, with the pool
// encoder's per-book function (encodeD1Book), every structure each book can take × every policy family its emergency mode
// can reach (at the extreme values of each searchable range; a fixed policy; OFF) × the option sets — never declared by
// hand — plus the pool's option bits and F_D1_POOL. `pool` carries what the gate checks against the accepted capability
// (the number of books, the topology).
export interface PoolDomainFeatures extends DomainFeatures {
  pool: { topology: string; books: number; symbols: string[]; domainHash: string };
}

const POOL_OPTIONS_N =
  FEATURE.POOL |
  FEATURE.D1_POOL |
  FEATURE.POOL_ENABLED |
  FEATURE.POOL_PERIODS |
  FEATURE.POOL_DETAIL |
  FEATURE.POOL_BLACKOUTS |
  FEATURE.POOL_WHOLE_SHARES |
  FEATURE.POOL_FUND_FROM;

export const d1PoolDomain = (pd: PoolDomain, o: { risk?: boolean } = {}): PoolDomainFeatures => {
  const c = canonicalPoolDomain(pd);
  const ids = bookIdsOf(c.topology);
  const midGrid = Object.fromEntries(
    d1Box.map((b) => [b.key, Math.floor((b.min + b.max) / 2)])
  ) as unknown as Quad['d1']['VGT'];
  const optionSets = [
    vOptions,
    { ...vOptions, d1Arm: 'native' as const },
    { ...vOptions, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } }
  ];
  let f = POOL_OPTIONS_N | (o.risk ? FEATURE.RISK_METRICS : 0n);
  let n = 0;

  if (c.topology.tieOrder.some((b, i) => b !== ids[i])) f |= FEATURE.POOL_TIE_ORDER;
  for (const b of ids) {
    const m = c.books[b]!;
    const sym = b.slice(3);
    const structures: { grid: Quad['d1']['VGT']; controls: RiskConfig2['books']['D1:VGT'] }[] =
      m.mode === 'fixed'
        ? [{ grid: m.d1, controls: (m.controls ?? undefined) as never }]
        : m.families!.flatMap((fam) =>
            m.gates!.flatMap((gate) =>
              (fam === 'A' ? [false] : m.activations!.map((a) => a === 'entry-day')).map((entryDay) => ({
                grid: midGrid,
                controls: controlsOf(fam, gate, entryDay)
              }))
            )
          );
    const em = c.emergency?.books[b];
    const policies: (EmergencyPolicy | null)[] =
      !em || em.mode === 'off'
        ? [null]
        : em.mode === 'fixed'
          ? [em.policy]
          : [
              ...(em.allowOff ? [null] : []),
              ...em.families.flatMap((family) =>
                [em.tBps.min, em.tBps.max].map((tBps) => ({
                  family,
                  tBps,
                  ...(usesN(family) ? { n: valuesOf(em.n!).at(-1)! } : {}),
                  ...(usesR(family) ? { rBps: valuesOf(em.rBps!).at(-1)! } : {})
                }))
              )
            ];

    // the unconditional maximum hold (GPU Phase 13): OFF, the fixed cap or the searchable grid's extremes
    const cm = c.cap?.books[b];
    const caps: (number | null)[] =
      !cm || cm.mode === 'off'
        ? [null]
        : cm.mode === 'fixed'
          ? [cm.days]
          : [...(cm.allowOff ? [null] : []), cm.days[0]!, cm.days.at(-1)!];

    for (const s of structures)
      for (const p of policies)
        for (const k of caps)
          for (const os of optionSets) {
            f |= encodeD1Book({ dates: [] }, sym, s.grid, s.controls as never, os, p, k).features;
            n++;
          }

    // the post-cap reentry cooldown (GPU Phase 14; an allocator rule, encoded per pool book by poolCooldownFeature): OFF,
    // the fixed cooldown or the searchable grid's extremes, each with every ON cap value of the book (a cooldown exists
    // only while the book's cap is ON)
    const dm = c.cooldown?.books[b];
    const cooldowns: (number | null)[] =
      !dm || dm.mode === 'off'
        ? [null]
        : dm.mode === 'fixed'
          ? [dm.sessions]
          : [...(dm.allowOff ? [null] : []), dm.sessions[0]!, dm.sessions.at(-1)!];

    for (const k of caps.filter((x) => x !== null)) for (const d of cooldowns) f |= poolCooldownFeature(d, k);
  }

  const h = poolDomainHash(c);

  return {
    name: `D1-only pool ${topologyId(c.topology)} (${ids.length} books: ${ids.join(', ')}) domain ${h.slice(0, 16)}`,
    features: f,
    growthStructures: 0,
    d1Structures: n,
    optionSets: [
      'base',
      'native arming',
      'next-open + slippage',
      'enabled books',
      'periods',
      'detail',
      'blackouts',
      'whole shares',
      'funding start',
      ...(o.risk ? ['risk-envelope inputs'] : [])
    ],
    pool: {
      topology: topologyId(c.topology),
      books: ids.length,
      symbols: c.topology.books.map((x) => x.symbol),
      domainHash: h
    }
  };
};
