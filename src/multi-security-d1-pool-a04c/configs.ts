// MSD1-A04C pooled configurations from the sealed bank (bank.ts): the A02/A03 mapping (cfg.d1.VGT → d1['D1:<SYM>'],
// emergency OFF; src/multi-security-d1-pool-a03/candidates.ts poolCandidateOf, unchanged), the canonical topology
// (lexical book and tie order; admitted first), and A04's common cap (every book capped at N calendar days; A04
// stages.ts foldArms, population.ts withCap). Nothing here evaluates.
import { type PoolCandidate, candidateId, canonicalCandidate } from '../d1-pools/config.ts';
import type { CapConfigOf } from '../d1-hold-cap/config.ts';
import { poolCandidateOf } from '../multi-security-d1-pool-a03/candidates.ts';
import * as Space from '../multi-security-d1-pool/space.ts';
import { type BankRole, type Cut, ROLE_BANK } from './context.ts';
import { type Ev, type Holder, evidenceA01, holderOf } from './bank.ts';
import { admitSymbolsA04C, topologyA04C } from './doors.ts';

export interface Member {
  symbol: string;
  source: string; // role, or "S3 maximin" etc.
  label: string;
  id: string;
  cell: string;
}

export interface Config {
  key: string; // e.g. "C19|DE+DIS|role:robust-profit|cap:OFF"
  cut: Cut;
  pool: string;
  bank: string; // role:<role> | cap:<N|OFF> | s3
  cap: number | null;
  members: Member[];
  candidate: PoolCandidate;
  id: string; // dp1-… (canonical identity)
}

export const withCapA04C = (c: PoolCandidate, cap: CapConfigOf | null): PoolCandidate =>
  canonicalCandidate({ ...c, cap });

export const commonCap = (bookIds: readonly string[], days: number | null): CapConfigOf | null =>
  days === null
    ? null
    : ({ version: 1, books: Object.fromEntries(bookIds.map((b) => [b, { mode: 'on', days }])) } as CapConfigOf);

const configOf = (
  cut: Cut,
  symbols: readonly string[],
  picks: readonly { symbol: string; cfg: Holder['cfg']; member: Member }[],
  bank: string,
  cap: number | null
): Config => {
  const topology = topologyA04C(symbols);
  const base = poolCandidateOf(
    topology,
    picks.map((p) => ({ symbol: p.symbol, cfg: p.cfg }))
  );
  const candidate = withCapA04C(
    base,
    commonCap(
      topology.books.map((b) => b.id),
      cap
    )
  );
  const pool = topology.books.map((b) => b.symbol).join('+');

  return {
    key: `${cut}|${pool}|${bank}`,
    cut,
    pool,
    bank,
    cap,
    members: picks.map((p) => p.member),
    candidate,
    id: candidateId(candidate)
  };
};

// a uniform-role configuration (each member's own then-selected holder of `role`), or null if a holder is missing
export const roleConfig = (
  cut: Cut,
  symbols: readonly string[],
  role: BankRole,
  cap: number | null = null
): Config | null => {
  admitSymbolsA04C(symbols); // before any record is read
  const hs = symbols.map((s) => holderOf(cut, s, role));

  if (hs.some((h) => h === null)) return null;
  return configOf(
    cut,
    symbols,
    hs.map((h) => ({
      symbol: h!.symbol,
      cfg: h!.cfg,
      member: { symbol: h!.symbol, source: role, label: h!.label, id: h!.id, cell: h!.cell }
    })),
    cap === null ? `role:${role}` : `role:${role}|cap:${cap}`,
    cap
  );
};

// S0 (legacy) and S4's bank: the fold primaries with a common cap (null = OFF)
export const primaryConfig = (cut: Cut, symbols: readonly string[], cap: number | null) => {
  const c = roleConfig(cut, symbols, 'robust-profit', cap);

  if (!c) throw new Error(`${cut} ${symbols.join('+')}: a fold primary is missing`);
  return {
    ...c,
    bank: cap === null ? 'cap:OFF' : `cap:${cap}`,
    key: `${cut}|${c.pool}|${cap === null ? 'cap:OFF' : `cap:${cap}`}`
  };
};

// ----- S3: the per-symbol time-consistency pick (PROTOCOL.md §8.5) -----
const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// the minimum annual marked net over the complete training years (the record's years; every year ≤ the cutoff year)
export const worstYearOf = (e: Pick<Ev, 'centre'>, lastYear: string) => {
  const ys = Object.entries(e.centre.years).filter(([y]) => y <= lastYear);

  return ys.length ? Math.min(...ys.map(([, v]) => v)) : -Infinity;
};

export const s3Order = (ev: readonly Ev[], lastYear: string) =>
  [...ev].sort(
    (a, b) =>
      cmp(worstYearOf(b, lastYear), worstYearOf(a, lastYear)) ||
      cmp(b.select.robust, a.select.robust) ||
      cmp(a.envelope.centre.bankedDdLiquidation, b.envelope.centre.bankedDdLiquidation) ||
      cmp(a.centre.dd, b.centre.dd) ||
      cmp(a.envelope.centre.principalLossLiquidation, b.envelope.centre.principalLossLiquidation) ||
      cmpStr(a.id, b.id) ||
      cmpStr(a.label, b.label)
  );

export const lastTrainingYear = (cut: Cut) => ({ C19: '2019', C21: '2021', C23: '2023' })[cut];

export const s3Pick = (cut: Cut, sym: string) => {
  const q = evidenceA01(cut, sym).filter((e) => e.qualified);

  return s3Order(q, lastTrainingYear(cut))[0] ?? null;
};

export const s3Config = (cut: Cut, symbols: readonly string[]): Config | null => {
  admitSymbolsA04C(symbols);
  const picks = symbols.map((s) => s3Pick(cut, s));

  if (picks.some((p) => p === null)) return null;

  const S = picks.map((e) => ({
    symbol: e!.symbol,
    cfg: Space.canonicalCfg(e!.cfg),
    member: { symbol: e!.symbol, source: 'S3 maximin annual net', label: e!.label, id: e!.id, cell: e!.cell }
  }));

  return configOf(cut, symbols, S, 's3', null);
};

export const roleBank = (cut: Cut, symbols: readonly string[]) =>
  ROLE_BANK.map((r) => ({ role: r, config: roleConfig(cut, symbols, r) }));
