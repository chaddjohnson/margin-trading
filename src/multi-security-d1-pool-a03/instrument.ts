// MSD1-A03 robustness instrument (PROTOCOL.md §6; standard §5.3): A01's neighbourhood instrument (PROTOCOL.md §8 of A01,
// src/multi-security-d1-pool/space.ts `perturbed`, arm D) applied JOINTLY to every book of a pool.
//
// - ONE joint Latin hypercube per family: n = 128 rows of u ∈ [−1, 1] over 7 × 14 = 98 columns — a fixed block of 14 per
//   SYMBOL of the universe (COPX, DE, DIS, GDX, ITB, IYT, VGT in that order; inside a block A01's column layout: the 8 D1
//   genes, then the 6 control genes). A pool's draw uses its members' blocks only (each column of a Latin hypercube is
//   itself stratified, so any subset of columns is a Latin hypercube of its own dimension). COMMON RANDOM NUMBERS: the
//   same rows for every configuration, pool and reference; a symbol's perturbation in row i is the same in every pool.
// - Per book exactly A01's arm-D move: every ACTIVE D1 gene by round(u × radius) grid units (Study 8's N1 radii), every
//   active control gene with a radius by round(u × radius) grid steps (Assignment 2's radii; K never moves); each
//   clipped to its box widened to include the centre (counted); categorical inputs (family, decline gate, activation)
//   fixed; inactive inputs untouched; the configuration rebuilt canonically (A01 cfgOf; the adaptive bound repaired). An
//   invalid book configuration makes the pool draw invalid (dropped, counted; A01 drops it too).
// - Normalization: a pool draw identical to the centre or to an earlier row of the same family (canonical pool identity
//   dp1-…) is dropped (A01's per-family de-duplication); families are pooled with unique identities (pooledStats).
// - Seeds: selection families ('select', 1 | 2) and confirmation families ('confirm', 1 | 2 | 3) are INDEPENDENT seed
//   labels in A03's namespace (seedA03('nbhd', role, rep)); confirmation draws never rank.
// The A01 EQUIVALENCE mode (stage P0-EQ only) feeds a one-book pool with A01's own 64-column rows (A01's seed labels
// ['select' | 'confirm', rep, 'C24']) and must reproduce A01's sealed C24 neighbourhood statistics exactly.
import { Rng } from '../optimizer/rng.ts';
import { latinOffsets } from '../study5-gdx-b5-three-etf/grid.ts';
import * as S from '../multi-security-d1-pool/space.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { controlBox, controlKeys, d1Box, d1Radius } from '../vg-l0-full-joint/space.ts';
import type { PoolCandidate } from '../d1-pools/config.ts';
import { candidateId } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { UNIVERSE, poolCandidateOf } from './candidates.ts';
import { fidelity, seedA03 } from './context.ts';

export const BLOCK = 14; // per symbol: 8 D1 genes + 6 control genes (A01's unit columns 0–13)
export const COLUMNS = BLOCK * UNIVERSE.length; // 98
const nD = d1Box.length;

if (nD !== 8 || controlKeys.length !== 6) throw new Error('the D1/control gene layout changed');

export type FamilyRole = 'select' | 'confirm';
export const familyNames = (): { role: FamilyRole; rep: number }[] => [
  ...Array.from({ length: fidelity.selectReps }, (_v, i) => ({ role: 'select' as const, rep: i + 1 })),
  ...Array.from({ length: fidelity.confirmReps }, (_v, i) => ({ role: 'confirm' as const, rep: i + 1 }))
];

const unitCache = new Map<string, number[][]>();

// the A03 joint Latin hypercube of a family (98 columns, n rows)
export const unitsA03 = (role: FamilyRole, rep: number, n: number = fidelity.n) => {
  const key = `${role}|${rep}|${n}`;
  let u = unitCache.get(key);

  if (!u) {
    u = latinOffsets(n, COLUMNS, new Rng(seedA03('nbhd', role, rep)));
    unitCache.set(key, u);
  }
  return u;
};

// A01's own family rows (64 columns; A01's seed namespace and labels) — P0-EQ only
export const unitsA01 = (role: FamilyRole, rep: number, cutoff = 'C24') => S.unitsOf(fidelity.n, [role, rep, cutoff]);

export const blockOf = (symbol: string) => {
  const i = (UNIVERSE as readonly string[]).indexOf(symbol);

  if (i < 0) throw new Error(`${symbol} is not in the universe`);
  return i * BLOCK;
};

// ----- A01's arm-D move of one book (src/multi-security-d1-pool/space.ts perturbed, D1 and control parts) -----

const holdIndex = d1Box.findIndex((b) => b.key === 'maximumHoldDays');
const bufferIndex = d1Box.findIndex((b) => b.key === 'intradayLossBuffer');
const ctlIndex = (k: (typeof controlKeys)[number]) => controlKeys.indexOf(k);
const ctlLevels = controlKeys.map((k) => Math.round((controlBox[k].max - controlBox[k].min) / controlBox[k].step) + 1);
const ctlValue = (k: (typeof controlKeys)[number], idx: number) => controlBox[k].min + idx * controlBox[k].step;
const ctlIdx = (k: (typeof controlKeys)[number], value: number) => {
  const idx = (value - controlBox[k].min) / controlBox[k].step;

  if (!Number.isInteger(idx) || idx < 0 || idx >= ctlLevels[ctlIndex(k)]!)
    throw new Error(`${k} = ${value} is off its grid`);
  return idx;
};
const d1Active = (b: S.BookStructure) => {
  const out: number[] = [];

  for (let i = 0; i < nD; i++) if (!(b.family === 'C' && (i === holdIndex || i === bufferIndex))) out.push(i);
  return out;
};
const ctlActive = (b: S.BookStructure) => {
  const out: number[] = [];

  if (b.family !== 'A') out.push(ctlIndex('d'));
  if (b.family === 'D') out.push(ctlIndex('hx'), ctlIndex('g'));
  if (b.gate) out.push(ctlIndex('k'), ctlIndex('r'), ctlIndex('c'));
  return out;
};
const clipInt = (lo0: number, hi0: number, centre: number, v: number) => {
  const lo = Math.min(lo0, centre);
  const hi = Math.max(hi0, centre);

  return v < lo ? { v: lo, clipped: true } : v > hi ? { v: hi, clipped: true } : { v, clipped: false };
};

// one book's neighbour: u[o + k] for D1 gene k (0–7), u[o + 8 + j] for control gene j (0–5); null = invalid
export const perturbBook = (
  centre: Cfg,
  u: readonly number[],
  o = 0,
  scale = 1
): { cfg: Cfg; clipped: number } | null => {
  const cell = S.cellOf(centre.cell);

  if (cell.arm !== 'D') throw new Error(`${centre.cell}: A03 books are arm-D (D1-only) configurations`);

  const b = cell.d1!;
  const p0 = S.partsOf(centre);
  const d1 = { ...p0.d1 };
  const ctl = { ...p0.ctl };
  let clipped = 0;

  for (const k of d1Active(b)) {
    const box = d1Box[k]!;
    const c = clipInt(
      box.min,
      box.max,
      p0.d1[box.key],
      p0.d1[box.key] + Math.round(u[o + k]! * scale * d1Radius[box.key])
    );

    d1[box.key] = c.v;
    if (c.clipped) clipped++;
  }
  for (const j of ctlActive(b)) {
    const key = controlKeys[j]!;
    const box = controlBox[key];

    if (box.radius === 0) continue;

    const idx0 = ctlIdx(key, p0.ctl[key]!);
    const c = clipInt(0, ctlLevels[j]! - 1, idx0, idx0 + Math.round(u[o + nD + j]! * scale * box.radius));

    ctl[key] = ctlValue(key, c.v);
    if (c.clipped) clipped++;
  }
  try {
    return { cfg: S.cfgOf(cell, d1, ctl, p0.entryDay, p0.g), clipped };
  } catch {
    return null;
  }
};

export interface PoolDraw {
  candidate: PoolCandidate;
  id: string;
  clipped: number; // clipped coordinates over every book
  row: number;
}

export interface FamilyDraws {
  role: FamilyRole;
  rep: number;
  draws: PoolDraw[];
  drawn: number; // rows
  invalid: number;
  duplicates: number; // rows equal to the centre or to an earlier row
}

// the joint neighbourhood of a pool configuration over one family's rows; `columnOf` maps a member to its column offset
export const poolFamily = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  centreId: string,
  rows: readonly (readonly number[])[],
  columnOf: (symbol: string) => number,
  meta: { role: FamilyRole; rep: number },
  frozenBooks: ReadonlySet<string> = new Set()
): FamilyDraws => {
  const seen = new Set<string>([centreId]);
  const draws: PoolDraw[] = [];
  let invalid = 0;
  let duplicates = 0;

  rows.forEach((u, row) => {
    let clipped = 0;
    const moved: { symbol: string; cfg: Cfg }[] = [];

    for (const m of members) {
      if (frozenBooks.has(m.symbol)) {
        moved.push(m);
        continue;
      }

      const p = perturbBook(m.cfg, u, columnOf(m.symbol));

      if (!p) {
        invalid++;
        return;
      }
      clipped += p.clipped;
      moved.push({ symbol: m.symbol, cfg: p.cfg });
    }

    const candidate = poolCandidateOf(topology, moved);
    const id = candidateId(candidate);

    if (seen.has(id)) {
      duplicates++;
      return;
    }
    seen.add(id);
    draws.push({ candidate, id, clipped, row });
  });

  return { ...meta, draws, drawn: rows.length, invalid, duplicates };
};

// A03's families of a configuration (2 selection + 3 confirmation)
export const a03Families = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  centreId: string,
  frozenBooks: ReadonlySet<string> = new Set()
) =>
  familyNames().map((f) => poolFamily(topology, members, centreId, unitsA03(f.role, f.rep), blockOf, f, frozenBooks));

// P0-EQ: A01's own rows on a one-book pool (the book's columns 0–13 of A01's 64-column rows)
export const a01Families = (topology: PoolTopology, member: { symbol: string; cfg: Cfg }, centreId: string) =>
  familyNames().map((f) => poolFamily(topology, [member], centreId, unitsA01(f.role, f.rep), () => 0, f));
