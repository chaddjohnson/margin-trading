// MSD1-SD03 configuration space (PROTOCOL.md §6): A01's arm-D space (src/multi-security-d1-pool/space.ts — P9-MSFT's
// genome on the SYM slot, eight D1 cells D.<f><g>, NL0's screen strata, neighbourhood instrument and refinement moves),
// imported UNCHANGED, with two ORDINAL genes appended and the PLAIN lane cell:
//
//   gene 75  cap  the unconditional maximum hold, 11 levels: 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 calendar days, OFF
//                 (OFF is the last level: "no time limit", the longest hold)
//   gene 76  em   the emergency protection, 2 levels: OFF, ON (the fixed AND 975 / 1 / 100 policy)
//
// A configuration is A01's Cfg plus `sd3: { cap, em }`; its identity is A01's id with ".h<days>" / ".e1" appended when
// the control is ON (an OFF/OFF configuration keeps A01's id exactly). Every A01 function is applied to the A01 part and
// the appended controls are carried unchanged, so:
//   - the screen: A01's genomes (its Sobol blocks and strata over genes 0–74) + the two genes from a seeded, balanced
//     assignment of the 22 (cap × em) combinations, shuffled per screen (labels: the lane's seed labels, never the
//     symbol);
//   - the neighbourhood instrument (rung fits, refinement designs, selection and confirmation draws): A01's draws of the
//     D1 and control inputs with the centre's cap and emergency FIXED (the controls are switches of the lane's
//     phenotype, measured like A01's categorical inputs);
//   - refinement moves: A01's moves (cap/em fixed) + the cap one level down and up and the emergency switched (not in the
//     plain lane);
//   - variation: SBX and polynomial mutation on the two genes' level indices (search.ts treats genes ≥ nCat as ordinal);
//   - the plain lane (cell P.A0 = A01's D.A0 with cap OFF and emergency OFF pinned) pins genes 75 and 76.
import * as A from '../multi-security-d1-pool/space.ts';
import type {
  Cfg as A01Cfg,
  Cell as A01Cell,
  NFamily,
  NeighbourPoint,
  Resolution
} from '../multi-security-d1-pool/space.ts';
import { Rng } from '../optimizer/rng.ts';
import { CAP_OFF_INDEX, capLevels, seedOf } from './context.ts';

export type { NFamily, Resolution };
export type { BookStructure, CtlValues, D1Grid, GConfig, Scope, PairId } from '../multi-security-d1-pool/space.ts';
export {
  actPatternOf,
  armOfCell,
  cellsOfArm,
  controlValuesOf,
  d1Box,
  entryDayOf,
  exitsOptions,
  gEntryOf,
  gGateOf,
  gId,
  gateStates,
  growthStratumOf,
  hasD1,
  hasGrowth,
  istopOptions,
  maxMoves,
  nCat,
  pairOf,
  cellOfPairGate,
  pinPair,
  pinnedOfPair,
  partsOf,
  families,
  protectedFamily,
  unrestrictedGrowth,
  famGene,
  gateGene,
  actGene,
  d1Offset,
  ctlOffset
} from '../multi-security-d1-pool/space.ts';

export interface Sd3 {
  cap: number | null; // calendar days, or null = OFF
  em: boolean;
}
export type Cfg = A01Cfg & { sd3: Sd3 };
export type Cell = A01Cell & { plain?: boolean; laneCell: string };
export type Point = NeighbourPoint & { cfg: Cfg };

export const capGene = 75;
export const emGene = 76;
export const nGenes = 77;
if (A.nGenes !== 75) throw new Error('A01 genome is not 75 genes');

export const OFF: Sd3 = { cap: null, em: false };
const capIndexOf = (cap: number | null) => {
  const i = capLevels.indexOf(cap);

  if (i < 0) throw new Error(`cap ${cap} is not a level of the SD03 grid`);
  return i;
};
export const sd3Of = (g: readonly number[]): Sd3 => ({ cap: capLevels[g[capGene]!]!, em: g[emGene] === 1 });
export const sd3Key = (s: Sd3) => `${s.cap === null ? '' : `.h${s.cap}`}${s.em ? '.e1' : ''}`;
export const isPlainSd3 = (s: Sd3) => s.cap === null && !s.em;
const withSd3 = (c: A01Cfg, s: Sd3): Cfg => ({ ...c, sd3: { cap: s.cap, em: s.em } });

// ----- cells (lanes) -----

export const PLAIN_CELL = 'P.A0';
export const cellOf = (laneCell: string): Cell => {
  if (laneCell === PLAIN_CELL) return { ...A.cellOf('D.A0'), plain: true, laneCell };
  if (!laneCell.startsWith('D.')) throw new Error(`${laneCell} is not an SD03 lane cell`);
  return { ...A.cellOf(laneCell), laneCell };
};
export const fullCells = () => A.cellsOfArm('D').map((c) => cellOf(c.id));
export const laneCells = () => [...fullCells(), cellOf(PLAIN_CELL)];
// the plain-D1 phenotype: family A, no decline gate, cap OFF, emergency OFF (whatever lane found it)
export const isPlainCfg = (c: Cfg) => c.cell === 'D.A0' && isPlainSd3(c.sd3);

// ----- identity and canonical form -----

export const cfgId = (c: Cfg) => `${A.cfgId(c)}${sd3Key(c.sd3)}`;
export const canonicalCfg = (c: Cfg): Cfg => {
  if (!c.sd3 || (c.sd3.cap !== null && capLevels.indexOf(c.sd3.cap) < 0) || typeof c.sd3.em !== 'boolean')
    throw new Error(`configuration without a valid sd3 part: ${JSON.stringify(c.sd3)}`);
  return withSd3(A.canonicalCfg(c), c.sd3);
};
export const describeCfg = (c: Cfg) => `${A.describeCfg(c)} cap ${c.sd3.cap ?? 'OFF'} em ${c.sd3.em ? 'ON' : 'OFF'}`;

// ----- genome -----

export const levelsOf = (res: Resolution): number[] => [...A.levelsOf(res), capLevels.length, 2];

export const decode = (g: readonly number[], res: Resolution, lane: Cell): Cfg => {
  if (g.length !== nGenes) throw new Error(`a genome of ${g.length} genes (SD03: ${nGenes})`);
  return withSd3(A.decode(g.slice(0, A.nGenes), res, lane), lane.plain ? OFF : sd3Of(g));
};
export const encode = (cfg: Cfg, res: Resolution, dormant?: readonly number[]): number[] => [
  ...A.encode(cfg, res, dormant?.slice(0, A.nGenes)),
  capIndexOf(cfg.sd3.cap),
  cfg.sd3.em ? 1 : 0
];

// the appended genes are always active ordinal genes; the plain lane pins them (pinnedOfCell)
export const activeOrdinal = (cfg: Cfg): number[] => [...A.activeOrdinal(cfg), capGene, emGene];

export const pinnedOfCell = (cell: Cell): Set<number> => {
  const p = A.pinnedOfCell(cell);

  if (cell.plain) {
    p.add(capGene);
    p.add(emGene);
  }
  return p;
};
const pinPlain = (g: number[], cell: Cell) => {
  if (cell.plain) {
    g[capGene] = CAP_OFF_INDEX;
    g[emGene] = 0;
  }
  return g;
};
export const pinCell = (g: number[], cell: Cell) => pinPlain(A.pinCell(g, cell), cell);
export const pinStratum = (g: number[], cell: Cell, i: number, n: number) =>
  pinPlain(A.pinStratum(g, cell, i, n), cell);

// the screen: A01's genomes + a balanced assignment of the 22 (cap × em) combinations: floor(n / 22) full cycles and
// a random remainder (distinct combinations), the order shuffled by the screen's labels (the symbol never enters a seed)
export const combos: readonly [number, number][] = capLevels.flatMap((_c, i) =>
  [0, 1].map((e) => [i, e] as [number, number])
);
export const screenGenomes = (n: number, res: Resolution, ...labels: (string | number)[]): number[][] => {
  const base = A.screenGenomes(n, res, ...labels);
  const rng = Rng.from(...seedOf(...labels, 'sd3-controls'));
  const extra = [...combos];

  // the remainder's combinations are themselves drawn at random (no combination favoured by its position)
  for (let i = extra.length - 1; i > 0; i--) {
    const k = rng.int(i + 1);

    [extra[i], extra[k]] = [extra[k]!, extra[i]!];
  }

  const full = Math.floor(n / combos.length);
  const seq = [
    ...Array.from({ length: full * combos.length }, (_v, i) => combos[i % combos.length]!),
    ...extra.slice(0, n - full * combos.length)
  ];

  for (let i = n - 1; i > 0; i--) {
    const k = rng.int(i + 1);

    [seq[i], seq[k]] = [seq[k]!, seq[i]!];
  }
  return base.map((g, i) => [...g, seq[i]![0], seq[i]![1]]);
};

// ----- patterns (promotion shares, shortlist alternatives, class rows) -----

export const capClassOf = (s: Sd3) => (s.cap === null ? 'off' : s.cap <= 20 ? 'short' : s.cap <= 60 ? 'mid' : 'long');
export const featurePatternOf = (c: Cfg) => `h:${capClassOf(c.sd3)}|e${c.sd3.em ? 1 : 0}`;
export const controlPatternOf = (c: Cfg) => [A.controlPatternOf(c), featurePatternOf(c)].filter(Boolean).join('|');
export const classKeyOf = (c: Cfg) => `${c.cell}|${controlPatternOf(c) || '-'}|G ${A.growthStratumOf(c)}`;

// ----- distance (A01's max-normalized distance; the cap by level index / 10, the emergency switch 1) -----

export const cfgDistance = (a: Cfg, b: Cfg) =>
  Math.max(
    A.cfgDistance(a, b),
    Math.abs(capIndexOf(a.sd3.cap) - capIndexOf(b.sd3.cap)) / (capLevels.length - 1),
    a.sd3.em === b.sd3.em ? 0 : 1
  );

// ----- neighbourhoods (the controls fixed at the centre's) -----

const carry = (centre: Cfg, pts: NeighbourPoint[]): Point[] =>
  pts.map((p) => {
    const cfg = withSd3(p.cfg, centre.sd3);

    return { ...p, cfg, id: cfgId(cfg) };
  });
export const neighbourhood = (centre: Cfg, family: NFamily): Point[] => carry(centre, A.neighbourhood(centre, family));
export const designNeighbourhood = (centre: Cfg, family: NFamily): Point[] =>
  carry(centre, A.designNeighbourhood(centre, family));
export const activeInputs = (c: Cfg) => A.activeInputs(c);
export const boundaryInputs = (c: Cfg) => A.boundaryInputs(c);

// ----- refinement moves -----

export const movesOf = (c: Cfg, o: { gateSwitches?: boolean; plain?: boolean } = {}): Cfg[] => {
  const out = A.movesOf(c, { gateSwitches: o.gateSwitches }).map((m) => withSd3(m, c.sd3));

  if (!o.plain) {
    const i = capIndexOf(c.sd3.cap);

    for (const j of [i - 1, i + 1])
      if (j >= 0 && j < capLevels.length) out.push(withSd3(c, { cap: capLevels[j]!, em: c.sd3.em }));
    out.push(withSd3(c, { cap: c.sd3.cap, em: !c.sd3.em }));
  }
  return out;
};
