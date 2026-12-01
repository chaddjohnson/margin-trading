// SYNTHETIC fixtures for the campaign's stage tests (no market data, no GPU, no outcome of any real evaluation): sealed-
// form qualification evidence rows with chosen statistics, built on real campaign configurations (seeded screen genomes of
// the named strata) so identities, canonical forms and catalog joins are the real code paths; minimal lane results for
// the replicate-round triggers.
import { benchmarks } from '../../d1-downside-protection/subjects.ts';
import { Rng } from '../../optimizer/rng.ts';
import { type Cfg, cfgId, decode, genomeOfPhenotype, levelsOf, pinStratum, setFixedGrowth } from '../space.ts';
import { structureOf } from '../tracks.ts';
import type { QEvidence } from '../qualify.ts';
import type { LaneResult } from '../search.ts';
import type { SEvidence } from '../select.ts';

const n = benchmarks()['N/original'].subject;

setFixedGrowth(n.quad.g.VGT);

export const nOriginalCfgFixture = (): Cfg => decode(genomeOfPhenotype(n.quad, n.controls as never));

export const cfgOfStratum = (stratum: string, i: number): Cfg => {
  const rng = new Rng([4242, i, stratum.length, stratum.charCodeAt(stratum.length - 1)]);

  return decode(
    pinStratum(
      levelsOf().map((l) => rng.int(l)),
      structureOf(stratum),
      i,
      64
    )
  );
};

export interface Stats {
  q16?: boolean;
  net?: number;
  robust: number;
  p90: number; // selection p90 D1 loss
  cp90?: number; // confirmation p90 D1 loss
  dd?: number;
  centreD1?: number | null;
  confirmRobust?: number;
}

// a sealed-form qualification evidence row (only the fields the selection, trigger and catalog code read)
export const evidence = (
  track: string,
  stratum: string,
  i: number,
  st: Stats,
  o: { stage?: QEvidence['stage']; pick?: string; cfg?: Cfg } = {}
): QEvidence => {
  const cfg = o.cfg ?? cfgOfStratum(stratum, i);
  const id = cfgId(cfg);

  return {
    label: `${track === 'control' ? 'control' : `C19/${o.stage ?? 'broad'}/${stratum}/R${201 + (i % 3)}`}#${o.pick ?? 'profit'}`,
    id,
    track,
    stratum,
    stage: o.stage ?? 'broad',
    lane: `C19/${o.stage ?? 'broad'}/${stratum}/R${201 + (i % 3)}`,
    pick: o.pick ?? 'profit',
    replicate: 201 + (i % 3),
    cfg,
    classKey: '',
    mechanisms: '',
    centre: { net: st.net ?? st.robust * 1.2, dd: st.dd ?? 20_000 } as never,
    risk: {} as never,
    select: {} as never,
    confirm: { p90Dd: st.dd ?? 20_000 } as never,
    selectRobust: st.robust,
    confirmRobust: st.confirmRobust ?? st.robust,
    d1: {
      centre: { principalLossLiquidation: st.centreD1 === undefined ? st.p90 * 0.8 : st.centreD1 } as never,
      select: { p90: st.p90 } as never,
      confirm: { p90: st.cp90 ?? st.p90 } as never
    },
    stress: {},
    removal: {},
    p0: { qualified: st.q16 ?? true, gates: {} } as never,
    qualified16: st.q16 ?? true,
    participation: {} as never,
    confirmP10Unrounded: (st.robust ?? 0) * 0.5,
    draws: { select: { drawn: 256, unique: 250 }, confirm: { drawn: 384, unique: 380 } }
  };
};

export const sev = (e: QEvidence): SEvidence => ({
  id: e.id,
  label: e.label,
  track: e.track,
  qualified16: e.qualified16,
  centreNet: e.centre.net,
  centreDd: e.centre.dd,
  selectRobust: e.selectRobust,
  confirmRobust: e.confirmRobust,
  selectP90D1: e.d1.select.p90,
  confirmP90D1: e.d1.confirm.p90,
  centreD1: e.d1.centre.principalLossLiquidation,
  confirmP10Net: e.confirmP10Unrounded,
  confirmP90Dd: e.confirm.p90Dd
});

// a minimal lane result: its feasible rung-3 fits (id, net, robust, p90d1) drive the union trigger
export const lane = (
  structure: string,
  replicate: number,
  fits: { robust: number; net: number; p90: number }[]
): LaneResult =>
  ({
    key: `C19/broad/${structure}/R${replicate}`,
    structure,
    replicate,
    shortlist: [],
    r3: fits.map((f, i) => ({
      id: `${structure}#${replicate}.${i}`,
      feasible: true,
      net: f.net,
      robust: f.robust,
      p90: 20_000,
      p90d1: f.p90
    }))
  }) as unknown as LaneResult;
