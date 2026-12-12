// MSD1-SD04 pool candidates (PROTOCOL.md §5.2) and the joint neighbourhood instrument (PROTOCOL.md §6).
//
// CANDIDATE. A configuration's members (one bank member per symbol, SD03 order) become ONE D1-only pool candidate:
//   topology   topologyOf(symbols) — book order = SD03 symbol order; tie order = the book order (canonical default)
//   per book   d1 / controls = A02/A03's exact mapping of the member's A01 configuration (mapToPoolBook); the member's
//              unconditional maximum hold { mode: 'on', days } when SD03's cap is set (absent when OFF); the fixed
//              emergency policy AND 975 / 1 / 100 when SD03's em is ON; never a cooldown.
// A one-book candidate equals SD03's own (src/multi-security-d1-pool-sd03/adapter.ts candidateOf) — tested.
//
// INSTRUMENT. SD03/A03's neighbourhood applied JOINTLY to every book: one Latin hypercube per family, n = 128 rows over
// 11 × 14 = 154 columns (a fixed 14-column block per symbol in SD03 order: A01's 8 D1 genes, then its 6 control genes);
// a pool uses its members' blocks (every column subset of a Latin hypercube is one). Per book exactly A01's arm-D move
// (A03 perturbBook: active D1 genes by round(u × radius), controls with a radius by grid steps, clipped to the box widened
// to the centre, categorical inputs fixed); the member's cap and emergency are FIXED at the centre's (SD03). A draw equal to
// the centre or to an earlier row of its family is dropped (A03 poolFamily); families pooled with unique identities.
// Seeds: ('select', rep, cutoff) and ('confirm', rep, cutoff) in SD04's namespace — never a symbol, subset or member:
// common random numbers across every configuration of a cutoff. Selection families rank; confirmation families qualify.
import { canonicalCandidate, candidateId, type PoolCandidate } from '../d1-pools/config.ts';
import { topologyOf } from '../d1-pools/topology.ts';
import { Rng } from '../optimizer/rng.ts';
import { latinOffsets } from '../study5-gdx-b5-three-etf/grid.ts';
import { mapToPoolBook } from '../multi-security-d1-pool-a03/candidates.ts';
import { BLOCK, perturbBook } from '../multi-security-d1-pool-a03/instrument.ts';
import type { Cfg } from '../multi-security-d1-pool-sd03/space.ts';
import { EM_POLICY, SYMBOLS, type Sym, fidelity, seedOf, symIndex } from './context.ts';
import { admit } from './enumerate.ts';

export const bookOf = (s: string) => `D1:${s}`;
export interface Member {
  symbol: Sym;
  cfg: Cfg;
}

export const poolCandidate = (members: readonly Member[]): PoolCandidate => {
  const syms = admit(members.map((m) => m.symbol));

  if (syms.join() !== members.map((m) => m.symbol).join())
    throw new Error(`members [${members.map((m) => m.symbol).join()}] are not in SD03 symbol order`);

  const d1: PoolCandidate['d1'] = {};
  const controls: NonNullable<PoolCandidate['controls']> = {};
  const em: Record<string, typeof EM_POLICY> = {};
  const cap: Record<string, { mode: 'on'; days: number }> = {};

  for (const m of members) {
    if (!m.cfg.sd3) throw new Error(`${m.symbol}: a member without SD03 controls`);

    const b = mapToPoolBook(m.cfg);
    const book = bookOf(m.symbol);

    d1[book] = b.d1;
    if (b.controls) controls[book] = b.controls;
    if (m.cfg.sd3.em) em[book] = { ...EM_POLICY };
    if (m.cfg.sd3.cap !== null) cap[book] = { mode: 'on', days: m.cfg.sd3.cap };
  }
  return canonicalCandidate({
    topology: topologyOf(syms),
    d1,
    controls: Object.keys(controls).length ? controls : null,
    emergency: Object.keys(em).length ? { version: 1, books: em } : null,
    ...(Object.keys(cap).length ? { cap: { version: 1, books: cap } } : {})
  });
};

// ----- the joint Latin hypercube -----

export const COLUMNS = BLOCK * SYMBOLS.length; // 154
export type FamilyRole = 'select' | 'confirm';
const unitCache = new Map<string, number[][]>();

export const unitsOf = (role: FamilyRole, rep: number, cutoff: string, n: number = fidelity.n) => {
  const key = `${role}|${rep}|${cutoff}|${n}`;
  let u = unitCache.get(key);

  if (!u) {
    u = latinOffsets(n, COLUMNS, new Rng(seedOf('nbhd', role, rep, cutoff)));
    unitCache.set(key, u);
  }
  return u;
};
export const blockOf = (s: string) => symIndex(s) * BLOCK;

export interface Draw {
  candidate: PoolCandidate;
  id: string;
  clipped: number;
  row: number;
}
export interface Family {
  role: FamilyRole;
  rep: number;
  draws: Draw[];
  drawn: number;
  invalid: number;
  duplicates: number;
}

// one family of a configuration (rows of the cutoff's family; the centre and repeated rows dropped)
export const familyOf = (members: readonly Member[], role: FamilyRole, rep: number, cutoff: string): Family => {
  const centreId = candidateId(poolCandidate(members));
  const seen = new Set<string>([centreId]);
  const draws: Draw[] = [];
  let invalid = 0;
  let duplicates = 0;

  unitsOf(role, rep, cutoff).forEach((u, row) => {
    let clipped = 0;
    const moved: Member[] = [];

    for (const m of members) {
      const p = perturbBook(m.cfg, u, blockOf(m.symbol));

      if (!p) {
        invalid++;
        return;
      }
      clipped += p.clipped;
      moved.push({ symbol: m.symbol, cfg: { ...(p.cfg as Cfg), sd3: { ...m.cfg.sd3 } } });
    }

    const candidate = poolCandidate(moved);
    const id = candidateId(candidate);

    if (seen.has(id)) {
      duplicates++;
      return;
    }
    seen.add(id);
    draws.push({ candidate, id, clipped, row });
  });
  return { role, rep, draws, drawn: unitsOf(role, rep, cutoff).length, invalid, duplicates };
};

export const selectFamilies = (members: readonly Member[], cutoff: string) =>
  Array.from({ length: fidelity.selectReps }, (_v, i) => familyOf(members, 'select', i + 1, cutoff));
export const confirmFamilies = (members: readonly Member[], cutoff: string) =>
  Array.from({ length: fidelity.confirmReps }, (_v, i) => familyOf(members, 'confirm', i + 1, cutoff));

// the unique draws of pooled families (a configuration drawn in two families counts once, first occurrence)
export const uniqueDraws = (fams: readonly Family[]) => {
  const seen = new Set<string>();
  const out: Draw[] = [];

  for (const f of fams)
    for (const d of f.draws)
      if (!seen.has(d.id)) {
        seen.add(d.id);
        out.push(d);
      }
  return out;
};
