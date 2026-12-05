// MSD1-A03 candidates (PROTOCOL.md §3–§4): the 21 sealed A01 frozen candidates (7 symbols × P, A1, A2), the exact
// Phase 12 mapping of A02 (cfg.d1.VGT → d1['D1:<SYM>'], cfg.controls.books['D1:VGT'] → controls['D1:<SYM>'], emergency
// OFF), the 112 admitted pools and their 9,072 role configurations (112 primary-only), the 21 one-book references, and the
// then-selected fold candidates (C19, C21, C23) by role. Every pool is ADMITTED (≤ 5 distinct books of the universe; a
// tie order that is a permutation) before any door, dataset or session exists: the enumerations call admitPool first.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { readSealed } from '../multi-security-d1-pool/records.ts';
import { frozenCandidatesFile, symSelectionFile, symSliceFile } from '../multi-security-d1-pool/doors.ts';
import type { CutoffKey, Sym } from '../multi-security-d1-pool/context.ts';
import * as S from '../multi-security-d1-pool/space.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { type PoolCandidate, candidateId, canonicalCandidate } from '../d1-pools/config.ts';
import { type PoolTopology, topologyId, topologyOf } from '../d1-pools/topology.ts';
import {
  type Category,
  PoolAdmissionError,
  ROLES,
  STUDY_MAX_BOOKS,
  UNIVERSE,
  admitPool,
  assertWithinCap,
  categoryOf,
  enumeratePools,
  roleAssignments
} from '../multi-security-d1-pool-a02/pools.ts';

export { PoolAdmissionError, ROLES, STUDY_MAX_BOOKS, UNIVERSE, admitPool, assertWithinCap, categoryOf };
export type Role = (typeof ROLES)[number];

export const FROZEN_SHA256 = '1ada4ff84b65f359a4288cda1eaa196482d570f86014c235a6a5c27c911dee0e';

export interface Frozen {
  symbol: string;
  role: Role;
  status: string;
  label: string;
  id: string; // A01's rc… identity
  cell: string;
  cfgRaw: Cfg; // the sealed cfg exactly
  cfg: Cfg; // canonical (A01's canonicalCfg; the neighbourhood centre)
  training: {
    centreNet: number;
    centreDd: number;
    lots: number;
    centreEnvelope: {
      bankedDdLiquidation: number;
      principalLossLiquidation: number;
      bankedDdMarked: number;
      principalLossMarked: number;
    };
    selection: { robust: number; median: number; p10: number; p90Dd: number };
    confirmation: { robust: number; median: number; p10: number; p90Dd: number; p10Unrounded: number };
    confirmationEnvelopeP90: { principalLossLiq: number; bankedDdLiq: number; markedDd: number };
  };
  gates: Record<string, boolean>;
  qualified: boolean;
}

let frozenCache: Frozen[] | null = null;

export const frozenCandidates = (): Frozen[] => {
  if (frozenCache) return frozenCache;

  const sha = createHash('sha256').update(fs.readFileSync(frozenCandidatesFile)).digest('hex');

  if (sha !== FROZEN_SHA256) throw new Error(`frozen_candidates.json sha256 ${sha} ≠ the A01 seal ${FROZEN_SHA256}`);

  const fc = readSealed<{
    symbols: { symbol: string; candidates: (Omit<Frozen, 'symbol' | 'cfgRaw' | 'cfg'> & { cfg: Cfg })[] }[];
  }>(frozenCandidatesFile);
  const out = fc.symbols.flatMap((s) =>
    s.candidates.map((c) => ({
      symbol: s.symbol,
      role: c.role,
      status: c.status,
      label: c.label,
      id: c.id,
      cell: c.cell,
      cfgRaw: c.cfg,
      cfg: S.canonicalCfg(c.cfg),
      training: c.training,
      gates: c.gates,
      qualified: c.qualified
    }))
  );

  if (out.length !== 21) throw new Error(`${out.length} frozen candidates, not 21`);
  for (const sym of UNIVERSE)
    for (const r of ROLES)
      if (out.filter((f) => f.symbol === sym && f.role === r).length !== 1)
        throw new Error(`${sym} ${r}: not exactly one frozen candidate`);
  frozenCache = out;
  return out;
};

export const frozenOf = (symbol: string, role: Role) => {
  const f = frozenCandidates().find((x) => x.symbol === symbol && x.role === role);

  if (!f) throw new Error(`no frozen candidate ${symbol} ${role}`);
  return f;
};

// ----- the Phase 12 mapping (A02 tools/multi-security-d1-pool/a02/common.ts mapToPoolBook / poolCandidateOf, exactly) -----

export const bookOf = (sym: string) => `D1:${sym}`;
export const mapToPoolBook = (cfg: Cfg) => {
  const raw = cfg as unknown as { d1: { VGT: unknown }; controls: { books: Record<string, unknown> } | null };

  return {
    d1: raw.d1.VGT as PoolCandidate['d1'][string],
    controls: (raw.controls?.books['D1:VGT'] ?? null) as NonNullable<PoolCandidate['controls']>[string] | null
  };
};

// the pool candidate of members (symbol, cfg) in the topology's book order (canonical lexical) and the given tie order
export const poolCandidateOf = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[]
): PoolCandidate => {
  const d1: PoolCandidate['d1'] = {};
  const controls: NonNullable<PoolCandidate['controls']> = {};

  if (members.map((m) => m.symbol).join() !== topology.books.map((b) => b.symbol).join())
    throw new Error(`members [${members.map((m) => m.symbol).join()}] are not the topology's books in order`);
  for (const m of members) {
    const b = mapToPoolBook(m.cfg);

    d1[bookOf(m.symbol)] = b.d1;
    if (b.controls) controls[bookOf(m.symbol)] = b.controls;
  }
  return canonicalCandidate({
    topology,
    d1,
    controls: Object.keys(controls).length ? controls : null,
    emergency: null
  });
};

// ----- pools, configurations, references -----

export interface Pool {
  index: number; // 1…112
  key: string; // e.g. "COPX+DE"
  symbols: string[];
  size: number;
  category: Category;
  topology: PoolTopology; // book order and tie order lexical
  topologyId: string;
}

export const pools = (): Pool[] =>
  enumeratePools().map((p) => {
    const topology = admitPool({ symbols: p.symbols, tieOrder: p.tieOrder });

    return {
      index: p.index,
      key: p.key,
      symbols: p.symbols,
      size: p.size,
      category: p.category,
      topology,
      topologyId: topologyId(topology)
    };
  });

export const poolOf = (key: string) => {
  const p = pools().find((x) => x.key === key);

  if (!p) throw new PoolAdmissionError([`${key} is not one of the 112 admitted pools`]);
  return p;
};

export interface Configuration {
  key: string; // "COPX:P+DE:A1"
  pool: string; // pool key
  roles: Record<string, Role>;
  primaryOnly: boolean;
  alternates: number; // members holding an alternate
  topologyId: string;
  candidate: PoolCandidate;
  id: string; // dp1-… (the canonical candidate identity)
}

export const configKeyOf = (symbols: readonly string[], roles: Record<string, string>) =>
  symbols.map((s) => `${s}:${roles[s]}`).join('+');

export const configurationOf = (
  topology: PoolTopology,
  roles: Record<string, Role>,
  poolKey?: string
): Configuration => {
  const symbols = topology.books.map((b) => b.symbol);

  assertWithinCap({ symbols });

  const candidate = poolCandidateOf(
    topology,
    symbols.map((s) => ({ symbol: s, cfg: frozenOf(s, roles[s]!).cfg }))
  );

  return {
    key: configKeyOf(symbols, roles),
    pool: poolKey ?? symbols.join('+'),
    roles,
    primaryOnly: symbols.every((s) => roles[s] === 'P'),
    alternates: symbols.filter((s) => roles[s] !== 'P').length,
    topologyId: topologyId(topology),
    candidate,
    id: candidateId(candidate)
  };
};

export const configurationsOf = (p: Pool, topology: PoolTopology = p.topology): Configuration[] =>
  roleAssignments(p.symbols).map((r) => configurationOf(topology, r as Record<string, Role>, p.key));

// the one-book standalone references (7 symbols × P, A1, A2; minBooks 1 — never counted among the 112)
export const referenceTopology = (sym: string) => admitPool({ symbols: [sym] }, 1);

// ----- tie-order permutations of the sensitivity arm (PROTOCOL.md §9): reversed lexical and one left rotation -----
export const tieOrders = (symbols: readonly string[]): { name: string; order: string[] }[] => {
  const lex = [...symbols];
  const rev = [...lex].reverse();
  const rot = [...lex.slice(1), lex[0]!];
  const out = [{ name: 'reversed', order: rev }];

  if (rot.join() !== rev.join()) out.push({ name: 'rotate-left-1', order: rot });
  return out.filter((o) => o.order.join() !== lex.join());
};

export const permutedTopology = (p: Pool, order: readonly string[]) =>
  admitPool({ symbols: p.symbols, tieOrder: order });

// ----- the then-selected fold candidates (A01's sealed selection and slice records; roles by label) -----

export type FoldRole = 'robust-profit' | 'actual-profit' | 'balanced';
export const roleOfFrozen: Record<Role, FoldRole> = { P: 'robust-profit', A1: 'actual-profit', A2: 'balanced' };

export interface FoldCandidate {
  cut: CutoffKey;
  symbol: string;
  role: FoldRole;
  label: string;
  id: string;
  cfg: Cfg;
  primary: boolean;
}

export const foldCandidate = (cut: CutoffKey, symbol: string, role: FoldRole): FoldCandidate | null => {
  const slice = readSealed<{ rows: { label: string; id: string; roles: string[] }[] }>(
    symSliceFile(cut, symbol as Sym)
  );
  const row = slice.rows.find((r) => r.roles.includes(`role D/${role}`));

  if (!row) return null;

  const sel = readSealed<{ subjects: { label: string; id: string; cfg: Cfg }[] }>(symSelectionFile(cut, symbol as Sym));
  const ev = sel.subjects.find((e) => e.label === row.label);

  if (!ev || ev.id !== row.id)
    throw new Error(`${cut} ${symbol} ${role}: the slice row is not a sealed selection subject`);
  return {
    cut,
    symbol,
    role,
    label: row.label,
    id: row.id,
    cfg: S.canonicalCfg(ev.cfg),
    primary: row.roles.includes('primary D')
  };
};

export const foldPrimary = (cut: CutoffKey, symbol: string): FoldCandidate => {
  const f = foldCandidate(cut, symbol, 'robust-profit');

  if (!f || !f.primary) throw new Error(`${cut} ${symbol}: no then-selected arm-D primary`);
  return f;
};

export const topologyOfSymbols = (symbols: readonly string[], tie?: readonly string[]) =>
  topologyOf([...symbols], tie ? [...tie] : undefined);
