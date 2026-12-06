// MSD1-A04 starting population and matched arms (PROTOCOL.md §4): the 208 provenance-labelled starting rows (each of the
// 112 pools' primary-only configuration and each of the 96 A03-selected qualified configurations, from the SEALED A03
// selection), the 21 one-book references (the A01 frozen candidates, each a one-book pool), and every row's matched arms:
//   OFF                 every book's cap OFF (the matched baseline; the A03 configuration exactly)
//   common:N            every book's cap = N days (N on the grid)
//   single:<book>:N     only <book>'s cap = N days, the other books OFF (pools of ≥ 2 books)
// A one-book reference has OFF and common:N only (its single arm would be the common arm). No emergency policy in any arm;
// every legacy D1 value is the frozen configuration's; only the cap varies. Nothing here evaluates or opens a door.
import path from 'node:path';
import { type PoolCandidate, candidateId, canonicalCandidate } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { type CapConfigOf, CAP_VERSION, canonicalCap } from '../d1-hold-cap/config.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import {
  type Pool,
  type Role,
  ROLES,
  UNIVERSE,
  assertWithinCap,
  configurationOf,
  frozenOf,
  poolOf,
  pools,
  referenceTopology
} from '../multi-security-d1-pool-a03/candidates.ts';
import { readSealedA03 } from '../multi-security-d1-pool-a03/records.ts';
import { COPX_FREE_REFERENCES, GRID, NAMED_REFERENCES, a03Results } from './context.ts';

export type StartRole = 'primary' | 'selected' | 'reference';

export interface StartRow {
  row: string; // "<pool>|primary", "<pool>|selected", "<SYM>|reference:<role>"
  pool: string;
  role: StartRole;
  size: number;
  category: string;
  copx: boolean;
  key: string; // the configuration key, e.g. "COPX:A2+DE:P"
  roles: Record<string, Role>;
  topology: PoolTopology;
  members: { symbol: string; cfg: Cfg }[];
  candidate: PoolCandidate; // the OFF candidate (A03's configuration exactly)
  id: string; // its dp1- identity
  bookIds: string[];
  a03: Record<string, unknown>; // provenance labels from the sealed A03 selection (never a filter)
}

interface SelRow {
  pool: string;
  key: string;
  id: string;
  qualified: boolean;
  failed: string[];
  selectRobust: number;
  selectP90Dd: number;
  confirmRobust: number;
  centreNet: number;
}

export interface SealedSelection {
  shortlist: string[];
  pools: {
    pool: string;
    category: string;
    size: number;
    selected: SelRow | null;
    primary: SelRow;
    roles: Record<string, string> | null;
  }[];
  categories: { category: string; ranking: { rank: number; pool: string; configuration: string; id: string }[] }[];
  copxReferences: { size: number; row: SelRow | null; qualified: boolean; shortlisted: boolean }[];
}

export const selectionFileA03 = path.join(a03Results, 'selection', 'selection.json');
let selCache: SealedSelection | null = null;
export const sealedSelection = (): SealedSelection => (selCache ??= readSealedA03<SealedSelection>(selectionFileA03));

const rolesOfKey = (key: string): Record<string, Role> =>
  Object.fromEntries(key.split('+').map((x) => x.split(':') as [string, Role]));

const rowOf = (p: Pool, role: 'primary' | 'selected', sel: SelRow, extra: Record<string, unknown>): StartRow => {
  const roles = rolesOfKey(sel.key);
  const conf = configurationOf(p.topology, roles, p.key);

  if (conf.key !== sel.key) throw new Error(`${p.key} ${role}: configuration key ${conf.key} ≠ sealed ${sel.key}`);
  if (conf.id !== sel.id)
    throw new Error(`${p.key} ${role}: identity ${conf.id} ≠ the sealed A03 selection's ${sel.id}`);
  if (role === 'primary' && !conf.primaryOnly) throw new Error(`${p.key}: the primary row is not primary-only`);
  return {
    row: `${p.key}|${role}`,
    pool: p.key,
    role,
    size: p.size,
    category: p.category,
    copx: p.symbols.includes('COPX'),
    key: conf.key,
    roles,
    topology: p.topology,
    members: p.symbols.map((s) => ({ symbol: s, cfg: frozenOf(s, roles[s]!).cfg })),
    candidate: conf.candidate,
    id: conf.id,
    bookIds: p.topology.books.map((b) => b.id),
    a03: {
      qualified: sel.qualified,
      failed: sel.failed,
      selectRobust: sel.selectRobust,
      selectP90Dd: sel.selectP90Dd,
      confirmRobust: sel.confirmRobust,
      centreNet: sel.centreNet,
      ...extra
    }
  };
};

// the 208 rows in pool order (primary, then selected); verified against the sealed selection
export const startRows = (): StartRow[] => {
  const sel = sealedSelection();
  const P = pools();

  if (P.length !== 112 || sel.pools.length !== 112) throw new Error('the A03 universe is not 112 pools');

  const rank = new Map<string, number>();

  for (const c of sel.categories) for (const r of c.ranking) rank.set(r.pool, r.rank);

  const out: StartRow[] = [];

  for (const p of P) {
    const s = sel.pools.find((x) => x.pool === p.key);

    if (!s || s.category !== p.category || s.size !== p.size) throw new Error(`${p.key}: not in the sealed selection`);

    const extra = {
      shortlisted: sel.shortlist.includes(p.key),
      categoryRank: rank.get(p.key) ?? null,
      named: (NAMED_REFERENCES as readonly string[]).includes(p.key),
      copxFreeReference: (COPX_FREE_REFERENCES as readonly string[]).includes(p.key)
    };

    out.push(rowOf(p, 'primary', s.primary, extra));
    if (s.selected) out.push(rowOf(p, 'selected', s.selected, extra));
  }
  if (out.length !== 208) throw new Error(`${out.length} starting rows, not 208`);
  if (new Set(out.map((r) => r.id)).size !== out.length)
    throw new Error('two starting rows share a canonical configuration (the manifest must map the duplicate)');
  return out;
};

// the 21 one-book references (the A01 frozen candidates), in universe × role order
export const referenceRows = (): StartRow[] =>
  UNIVERSE.flatMap((sym) =>
    ROLES.map((r) => {
      const topology = referenceTopology(sym);
      const conf = configurationOf(topology, { [sym]: r }, sym);
      const f = frozenOf(sym, r);

      return {
        row: `${sym}|reference:${r}`,
        pool: sym,
        role: 'reference' as const,
        size: 1,
        category: 'reference',
        copx: sym === 'COPX',
        key: conf.key,
        roles: { [sym]: r },
        topology,
        members: [{ symbol: sym, cfg: f.cfg }],
        candidate: conf.candidate,
        id: conf.id,
        bookIds: topology.books.map((b) => b.id),
        a03: { a01Label: f.label, a01Id: f.id, a01Status: f.status, a01Qualified: f.qualified }
      };
    })
  );

export const rowsOfPool = (key: string) => startRows().filter((r) => r.pool === key);
export const poolOfRow = (r: StartRow) => (r.role === 'reference' ? null : poolOf(r.pool));

// ----- arms -----

export type ArmKind = 'off' | 'common' | 'single';

export interface Arm {
  arm: string; // "OFF" | "common:N" | "single:<book>:N"
  kind: ArmKind;
  book: string | null;
  days: number | null;
  cap: CapConfigOf | null;
  candidate: PoolCandidate;
  id: string;
}

export const capOfArm = (ids: readonly string[], kind: ArmKind, book: string | null, days: number | null) =>
  kind === 'off'
    ? null
    : canonicalCap(
        {
          version: CAP_VERSION,
          books: Object.fromEntries(
            (kind === 'common' ? ids : [book!]).map((b) => [b, { mode: 'on' as const, days: days! }])
          )
        },
        ids
      );

// the candidate with a cap (OFF: the candidate itself, byte-identical — canonicalCandidate omits a null cap)
export const withCap = (c: PoolCandidate, cap: CapConfigOf | null): PoolCandidate => canonicalCandidate({ ...c, cap });

const armOf = (r: StartRow, kind: ArmKind, book: string | null, days: number | null): Arm => {
  const cap = capOfArm(r.bookIds, kind, book, days);
  const candidate = withCap(r.candidate, cap);

  return {
    arm: kind === 'off' ? 'OFF' : kind === 'common' ? `common:${days}` : `single:${book}:${days}`,
    kind,
    book,
    days,
    cap,
    candidate,
    id: candidateId(candidate)
  };
};

export const armsOf = (r: StartRow): Arm[] => {
  assertWithinCap({ symbols: r.members.map((m) => m.symbol) });

  const out = [armOf(r, 'off', null, null), ...GRID.map((n) => armOf(r, 'common', null, n))];

  if (r.size > 1) for (const b of r.bookIds) for (const n of GRID) out.push(armOf(r, 'single', b, n));
  if (out[0]!.id !== r.id)
    throw new Error(`${r.row}: the OFF arm's identity ${out[0]!.id} ≠ the configuration's ${r.id}`);
  if (new Set(out.map((a) => a.id)).size !== out.length) throw new Error(`${r.row}: two arms share an identity`);
  return out;
};

// the instrumented arms of a row before results: OFF and the ten common arms (the single-book arms follow from the
// frozen two-stage rule, stages.ts singleRule)
export const stageOneInstrumented = (arms: readonly Arm[]) => arms.filter((a) => a.kind !== 'single');
