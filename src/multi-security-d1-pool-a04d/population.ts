// MSD1-A04D starting population, matched arms, chronology arms, the instrumented subset (PROTOCOL.md §4–§6). Nothing here
// evaluates or opens a door.
//   rows   A04's starting rows of the 56 COPX-FREE pools (each pool's primary-only configuration and its A03-selected
//          configuration; A04 population.ts startRows, verified against the sealed A03 selection), 112 rows; COPX refused
//   arms   A    OFF (no cap, no cooldown: the A03 configuration exactly)
//          B    common:N (every book capped at N days) and single:<book>:N (only that book), N ∈ {5, 15, 30, 60}
//          C    every B arm with the cooldown M ∈ {1, 2, 3, 5, 10} sessions on its capped book(s) ("<B>+cd:M")
//          every B arm is an A04 arm (A04's grid ⊃ {5, 15, 30, 60}); every C arm's exact match is its B arm
import { type PoolCandidate, candidateId, canonicalCandidate } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { type CapConfigOf, CAP_VERSION, canonicalCap } from '../d1-hold-cap/config.ts';
import { type CooldownConfigOf, COOLDOWN_VERSION, canonicalCooldown } from '../d1-cap-cooldown/config.ts';
import { type Pool, pools } from '../multi-security-d1-pool-a03/candidates.ts';
import { type StartRow, startRows } from '../multi-security-d1-pool-a04/population.ts';
import { ACTIVE_UNIVERSE, CAP_GRID, CD_GRID, CHRONO_CAPS, DENYLIST, MAX_BOOKS, POOL_COUNTS, SUBSET_ROTATION } from './context.ts';

export type { StartRow };

// ----- admission (before any record or door is read) -----
export const admitSymbolsA04D = (symbols: readonly string[]) => {
  const e: string[] = [];

  if (symbols.length < 1 || symbols.length > MAX_BOOKS) e.push(`${symbols.length} books (1 to ${MAX_BOOKS})`);
  if (new Set(symbols).size !== symbols.length) e.push('a duplicate symbol');
  for (const s of symbols) {
    if ((DENYLIST as readonly string[]).includes(s)) e.push(`${s} is excluded (owner decision)`);
    else if (!(ACTIVE_UNIVERSE as readonly string[]).includes(s)) e.push(`${s} is not an eligible symbol`);
  }
  if (e.length) throw new Error(`A04D admission: ${e.join('; ')}`);
  return [...symbols];
};

// the 56 COPX-free pools (A03's canonical order)
export const poolsA04D = (): Pool[] => {
  const P = pools().filter((p) => !p.symbols.some((s) => (DENYLIST as readonly string[]).includes(s)));

  for (const p of P) admitSymbolsA04D(p.symbols);
  for (const [k, n] of Object.entries(POOL_COUNTS))
    if (P.filter((p) => p.size === Number(k)).length !== n) throw new Error(`not ${n} pools of ${k} books`);
  if (P.length !== 56) throw new Error(`${P.length} COPX-free pools, not 56`);
  return P;
};
export const poolA04D = (key: string) => {
  const p = poolsA04D().find((x) => x.key === key);

  if (!p) throw new Error(`${key} is not a COPX-free pool of A04D`);
  return p;
};

// the 112 starting rows (A04's, COPX-free; A04 verified each against the sealed A03 selection)
export const rowsA04D = (): StartRow[] => {
  const keys = new Set(poolsA04D().map((p) => p.key));
  const rows = startRows().filter((r) => keys.has(r.pool));

  if (rows.length !== 112) throw new Error(`${rows.length} COPX-free starting rows, not 112`);
  if (rows.some((r) => r.copx)) throw new Error('a COPX row');
  return rows;
};
export const rowsOfPoolA04D = (key: string) => rowsA04D().filter((r) => r.pool === key);

// ----- arms -----
export type ArmClass = 'A' | 'B' | 'C';
export type ArmKind = 'off' | 'common' | 'single';

export interface ArmD {
  arm: string; // "OFF" | "common:N" | "single:<book>:N" | "<B>+cd:M"
  cls: ArmClass;
  kind: ArmKind;
  book: string | null;
  days: number | null;
  cooldown: number | null;
  base: string | null; // the matched B arm of a C arm (its label)
  cap: CapConfigOf | null;
  cd: CooldownConfigOf | null;
  candidate: PoolCandidate;
  id: string;
}

export const capOfArmD = (ids: readonly string[], kind: ArmKind, book: string | null, days: number | null) =>
  kind === 'off'
    ? null
    : canonicalCap(
        { version: CAP_VERSION, books: Object.fromEntries((kind === 'common' ? ids : [book!]).map((b) => [b, { mode: 'on' as const, days: days! }])) },
        ids
      );
export const cooldownOfArmD = (ids: readonly string[], kind: ArmKind, book: string | null, m: number | null) =>
  kind === 'off' || m === null
    ? null
    : canonicalCooldown(
        { version: COOLDOWN_VERSION, books: Object.fromEntries((kind === 'common' ? ids : [book!]).map((b) => [b, { mode: 'on' as const, sessions: m }])) },
        ids
      );

// the candidate with a cap and a cooldown (OFF: the candidate itself, byte-identical — canonicalCandidate omits nulls)
export const withPolicy = (c: PoolCandidate, cap: CapConfigOf | null, cd: CooldownConfigOf | null): PoolCandidate =>
  canonicalCandidate({ ...c, cap, cooldown: cd });

const labelOf = (kind: ArmKind, book: string | null, days: number | null) =>
  kind === 'off' ? 'OFF' : kind === 'common' ? `common:${days}` : `single:${book}:${days}`;

export const armOfD = (
  base: PoolCandidate,
  ids: readonly string[],
  kind: ArmKind,
  book: string | null,
  days: number | null,
  m: number | null
): ArmD => {
  const cap = capOfArmD(ids, kind, book, days);
  const cd = cooldownOfArmD(ids, kind, book, m);
  const candidate = withPolicy(base, cap, cd);
  const b = labelOf(kind, book, days);

  return {
    arm: m === null ? b : `${b}+cd:${m}`,
    cls: kind === 'off' ? 'A' : m === null ? 'B' : 'C',
    kind,
    book,
    days,
    cooldown: m,
    base: m === null ? null : b,
    cap,
    cd,
    candidate,
    id: candidateId(candidate)
  };
};

// the S1 arms of a row: A, B (common and single at the four caps), C (each B × the five cooldowns), B before its C arms
export const armsOfRowD = (r: StartRow): ArmD[] => {
  admitSymbolsA04D(r.members.map((m) => m.symbol));

  const out: ArmD[] = [armOfD(r.candidate, r.bookIds, 'off', null, null, null)];
  const bs: [ArmKind, string | null, number][] = [
    ...CAP_GRID.map((n) => ['common', null, n] as [ArmKind, string | null, number]),
    ...(r.size > 1 ? r.bookIds.flatMap((b) => CAP_GRID.map((n) => ['single', b, n] as [ArmKind, string | null, number])) : [])
  ];

  for (const [kind, book, n] of bs) {
    out.push(armOfD(r.candidate, r.bookIds, kind, book, n, null));
    for (const m of CD_GRID) out.push(armOfD(r.candidate, r.bookIds, kind, book, n, m));
  }
  if (out[0]!.id !== r.id) throw new Error(`${r.row}: the OFF arm's identity ${out[0]!.id} ≠ the configuration's ${r.id}`);
  if (new Set(out.map((a) => a.id)).size !== out.length) throw new Error(`${r.row}: two arms share an identity`);
  if (out.length !== 1 + 6 * 4 * (1 + r.size)) throw new Error(`${r.row}: ${out.length} arms`);
  return out;
};

// ----- the chronology arms (fold primaries; the uniformly reduced grid: caps 5 and 30, every cooldown) -----
export const chronoArms = (base: PoolCandidate, ids: readonly string[]): ArmD[] => {
  const out: ArmD[] = [armOfD(base, ids, 'off', null, null, null)];
  const bs: [ArmKind, string | null, number][] = [
    ...CHRONO_CAPS.map((n) => ['common', null, n] as [ArmKind, string | null, number]),
    ...(ids.length > 1 ? ids.flatMap((b) => CHRONO_CAPS.map((n) => ['single', b, n] as [ArmKind, string | null, number])) : [])
  ];

  for (const [kind, book, n] of bs) {
    out.push(armOfD(base, ids, kind, book, n, null));
    for (const m of CD_GRID) out.push(armOfD(base, ids, kind, book, n, m));
  }
  return out;
};
// the flat-start variant and the plain-D1 reference: A, common B (5, 30) and their cooldown arms
export const commonChronoArms = (base: PoolCandidate, ids: readonly string[]) =>
  chronoArms(base, ids).filter((a) => a.kind !== 'single');

// ----- the instrumented subset (PROTOCOL.md §6.2; by construction, before any outcome) -----
export interface SubsetPick {
  row: string;
  role: 'primary' | 'selected';
  stratumIndex: number; // the pool's index within its size stratum (canonical order)
  common: number; // the instrumented common cap
  single: { book: string; days: number } | null; // the instrumented single-book cap (primary rows)
  arms: string[]; // the instrumented arm labels (OFF, the B arms and their cooldown arms)
}

export const subsetOfRow = (r: StartRow): SubsetPick => {
  const P = poolsA04D();
  const stratum = P.filter((p) => p.size === r.size).map((p) => p.key);
  const i = stratum.indexOf(r.pool);

  if (i < 0) throw new Error(`${r.pool}: not in its stratum`);

  const common = CAP_GRID[(i + (r.role === 'primary' ? SUBSET_ROTATION.primaryCommon : SUBSET_ROTATION.selectedCommon)) % CAP_GRID.length]!;
  const single = r.role === 'primary' && r.size > 1 ? { book: r.bookIds[i % r.size]!, days: CAP_GRID[(i + SUBSET_ROTATION.single) % CAP_GRID.length]! } : null;
  const arms = ['OFF', `common:${common}`, ...CD_GRID.map((m) => `common:${common}+cd:${m}`)];

  if (single) {
    const b = `single:${single.book}:${single.days}`;

    arms.push(b, ...CD_GRID.map((m) => `${b}+cd:${m}`));
  }
  return { row: r.row, role: r.role as 'primary' | 'selected', stratumIndex: i, common, single, arms };
};

export type { PoolTopology };
