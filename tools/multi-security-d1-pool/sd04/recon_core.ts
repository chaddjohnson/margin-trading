// MSD1-SD04 real-data CPU/GPU risk reconciliation checkpoints — the pure core (PROTOCOL-1.2.0.md §6; NON-OFFICIAL, report
// and stop evidence only; outside the study's code digest). Fixture-tested in tests/recon_core.test.ts.
//
//   R1a  census rows of the first round-A record of a cutoff: every CENSUS_COLUMNS field of the GPU row against the same
//        `censusRow` computed from the CPU record (evaluatePool + envelopeOfPool): ids, counts, flags and per-book lots
//        equal; dollar fields within $0.01.
//   R1b  the first ≤ 6 P2 centres of the earliest round-B records: the canonical detail hash of the CPU detail record
//        (evaluatePoolDetail, A04C detailHashA04C) equal to the GPU's detailHash, AND the centre's values (net, DD, every
//        envelope field, lots, wins, losses, interest, costs, sessions held, sessions, years, top-episode share,
//        signature, funded) and the cost-10-bps stress (net, DD, envelope) — never the hash alone.
//   R2   the sealed slice replay of the first C21 round-A record holding C19 slice rows: every row replayed (both starts),
//        identity, envelope reconciliation and semantics all OK.
// A mismatch, a missing field or a non-finite value is a failure (fail closed).

export const CENT = 0.01; // the canonical dollar tolerance (replay_core.ts CENT; A04C reconciliation)
export const SHARE_TOL = 1e-9; // dimensionless shares
export const R1A_MAX = 48;
export const R1B_MAX = 6;
export const R2_MAX = 14; // the frozen bound; a round-A record holds ≤ 7 slice rows (one per assigned subset), each one subject
export const RECON_MAX_SUBJECTS = 4 * R1A_MAX + 4 * R1B_MAX + R2_MAX; // 230 (PROTOCOL-1.2.0.md §6)

export interface Check {
  field: string;
  gpu: unknown;
  cpu: unknown;
  ok: boolean;
  exact: boolean; // bit-identical (===, or canonical JSON equality for non-numbers)
  delta?: number;
}

const isNum = (x: unknown): x is number => typeof x === 'number';
const fin = (x: unknown): x is number => isNum(x) && Number.isFinite(x);

// one value: kind 'exact' (strings, ids, counts, flags, arrays of counts — must be equal), 'dollar' (|Δ| ≤ $0.01),
// 'share' (|Δ| ≤ 1e-9), 'deep-dollar' (objects/arrays compared leaf by leaf: numbers as dollars, the rest exact)
export type Kind = 'exact' | 'dollar' | 'share' | 'deep-dollar';
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
      : v
  );
export const compareValue = (field: string, gpu: unknown, cpu: unknown, kind: Kind): Check[] => {
  if (kind === 'deep-dollar') {
    if (Array.isArray(gpu) || Array.isArray(cpu)) {
      if (!Array.isArray(gpu) || !Array.isArray(cpu) || gpu.length !== cpu.length)
        return [{ field, gpu, cpu, ok: false, exact: false }];
      return gpu.flatMap((g, i) => compareValue(`${field}[${i}]`, g, cpu[i], 'deep-dollar'));
    }
    if (gpu && typeof gpu === 'object' && cpu && typeof cpu === 'object') {
      const ks = [...new Set([...Object.keys(gpu), ...Object.keys(cpu)])].sort();

      return ks.flatMap((k) =>
        compareValue(`${field}.${k}`, (gpu as Record<string, unknown>)[k], (cpu as Record<string, unknown>)[k], 'deep-dollar')
      );
    }
    return compareValue(field, gpu, cpu, isNum(gpu) || isNum(cpu) ? 'dollar' : 'exact');
  }
  if (kind === 'exact') {
    const exact = isNum(gpu) || isNum(cpu) ? gpu === cpu && fin(gpu) : canon(gpu) === canon(cpu) && gpu !== undefined;

    return [{ field, gpu, cpu, ok: exact, exact }];
  }
  if (!fin(gpu) || !fin(cpu)) return [{ field, gpu, cpu, ok: false, exact: false }];

  const delta = Math.abs(gpu - cpu);

  return [{ field, gpu, cpu, ok: delta <= (kind === 'dollar' ? CENT : SHARE_TOL), exact: gpu === cpu, delta }];
};

// ----- R1a -----

// the CENSUS_COLUMNS kinds (src/multi-security-d1-pool-sd04/evidence.ts; the order is checked by the caller)
export const CENSUS_KINDS: Record<string, Kind> = {
  key: 'exact',
  id: 'exact',
  net: 'dollar',
  dd: 'dollar',
  plLiq: 'dollar',
  bdLiq: 'dollar',
  plMarked: 'dollar',
  bdMarked: 'dollar',
  lots: 'exact',
  wins: 'exact',
  losses: 'exact',
  interest: 'dollar',
  costs: 'dollar',
  held: 'exact',
  sessions: 'exact',
  riskPass: 'exact',
  allFunded: 'exact',
  bookLots: 'exact',
  bookPrincipalDays: 'deep-dollar'
};

// deterministic subjects: rows in canonical key order (JS string order); one representative per subset size present (the
// first row of that size), the remaining slots evenly spaced over the whole order (first and last row included); then, if
// rounding collided, the smallest unpicked positions; returned in canonical key order, no duplicates, ≤ max
export const pickCensusRows = <R>(rows: readonly R[], keyOf: (r: R) => string, sizeOf: (r: R) => number, max = R1A_MAX) => {
  const sorted = [...rows].sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));
  const n = sorted.length;
  const want = Math.min(max, n);
  const pick = new Set<number>();

  if (!want) return [];
  for (const size of [...new Set(sorted.map(sizeOf))].sort((a, b) => a - b)) {
    if (pick.size >= want) break;
    pick.add(sorted.findIndex((r) => sizeOf(r) === size));
  }

  const slots = want - pick.size;

  for (let i = 0; i < slots; i++) pick.add(slots === 1 ? n - 1 : Math.round((i * (n - 1)) / (slots - 1)));
  for (let i = 0; pick.size < want; i++) pick.add(i);
  return [...pick]
    .sort((a, b) => a - b)
    .slice(0, want)
    .map((i) => sorted[i]!);
};

export const compareCensusRow = (columns: readonly string[], gpu: readonly unknown[], cpu: readonly unknown[]) => {
  const checks: Check[] = [];

  if (gpu.length !== columns.length || cpu.length !== columns.length)
    return { ok: false, checks: [{ field: 'row length', gpu: gpu.length, cpu: cpu.length, ok: false, exact: false }] };
  columns.forEach((c, i) => {
    const kind = CENSUS_KINDS[c];

    if (!kind) checks.push({ field: c, gpu: gpu[i], cpu: cpu[i], ok: false, exact: false });
    else checks.push(...compareValue(c, gpu[i], cpu[i], kind));
  });
  return { ok: checks.every((x) => x.ok), checks };
};

// ----- R1b -----

export interface P2Centre {
  net: number;
  dd: number;
  envelope: Record<string, number>;
  lots: number;
  wins: number;
  losses: number;
  interest: number;
  costs: number;
  sessionsHeld: number;
  sessions: number;
  years?: unknown;
  topEpisodeShare?: number;
  signature: string;
  funded: unknown;
}
export interface P2Gpu {
  key: string;
  id: string;
  detailHash: string;
  centre: P2Centre;
  stress: Record<string, { net: number; dd: number; envelope: Record<string, number> } | { error: string }>;
}
export interface P2Cpu {
  id: string;
  detailHash: string;
  centre: P2Centre;
  stress10: { net: number; dd: number; envelope: Record<string, number> };
}
const ENVELOPE_FIELDS = ['bankedDdLiquidation', 'bankedDdMarked', 'principalLossLiquidation', 'principalLossMarked'];
const envelopeChecks = (field: string, g: Record<string, number> | undefined, c: Record<string, number> | undefined) => {
  const out: Check[] = [];
  const keys = [...new Set([...Object.keys(g ?? {}), ...Object.keys(c ?? {})])].sort();

  if (canon(keys) !== canon([...ENVELOPE_FIELDS].sort()))
    out.push({ field: `${field} fields`, gpu: Object.keys(g ?? {}), cpu: Object.keys(c ?? {}), ok: false, exact: false });
  for (const k of ENVELOPE_FIELDS) out.push(...compareValue(`${field}.${k}`, g?.[k], c?.[k], 'dollar'));
  return out;
};
export const compareP2 = (g: P2Gpu, c: P2Cpu) => {
  const checks: Check[] = [
    ...compareValue('id', g.id, c.id, 'exact'),
    ...compareValue('detailHash', g.detailHash, c.detailHash, 'exact'),
    ...compareValue('centre.net', g.centre?.net, c.centre?.net, 'dollar'),
    ...compareValue('centre.dd', g.centre?.dd, c.centre?.dd, 'dollar'),
    ...envelopeChecks('centre.envelope', g.centre?.envelope, c.centre?.envelope),
    ...compareValue('centre.lots', g.centre?.lots, c.centre?.lots, 'exact'),
    ...compareValue('centre.wins', g.centre?.wins, c.centre?.wins, 'exact'),
    ...compareValue('centre.losses', g.centre?.losses, c.centre?.losses, 'exact'),
    ...compareValue('centre.interest', g.centre?.interest, c.centre?.interest, 'dollar'),
    ...compareValue('centre.costs', g.centre?.costs, c.centre?.costs, 'dollar'),
    ...compareValue('centre.sessionsHeld', g.centre?.sessionsHeld, c.centre?.sessionsHeld, 'exact'),
    ...compareValue('centre.sessions', g.centre?.sessions, c.centre?.sessions, 'exact'),
    ...compareValue('centre.years', g.centre?.years, c.centre?.years, 'deep-dollar'),
    ...(g.centre?.topEpisodeShare === undefined && c.centre?.topEpisodeShare === undefined
      ? []
      : compareValue('centre.topEpisodeShare', g.centre?.topEpisodeShare, c.centre?.topEpisodeShare, 'share')),
    ...compareValue('centre.signature', g.centre?.signature, c.centre?.signature, 'exact'),
    ...compareValue('centre.funded', g.centre?.funded, c.centre?.funded, 'exact')
  ];
  const s = g.stress?.['cost 10 bps'];

  if (!s || 'error' in s) checks.push({ field: 'stress cost 10 bps', gpu: s ?? null, cpu: c.stress10, ok: false, exact: false });
  else
    checks.push(
      ...compareValue('stress10.net', s.net, c.stress10?.net, 'dollar'),
      ...compareValue('stress10.dd', s.dd, c.stress10?.dd, 'dollar'),
      ...envelopeChecks('stress10.envelope', s.envelope, c.stress10?.envelope)
    );
  return { ok: checks.every((x) => x.ok), hashEqual: g.detailHash === c.detailHash, checks };
};

// ----- R2 -----

export interface ReplaySubjectLite {
  key: string;
  ok: boolean;
  semanticsOk: boolean;
  idEqual: boolean;
  legacy: { reconcile: { ok: boolean }; semantics: { ok: boolean } };
  flat: { reconcile: { ok: boolean }; semantics: { ok: boolean } };
}
// every slice row of the round-A record replayed exactly once, every subject reconciled, identical and semantically OK
export const r2Verdict = (sliceKeys: readonly string[], subjects: readonly ReplaySubjectLite[]) => {
  const problems: string[] = [];
  const keys = subjects.map((s) => s.key);

  if (!sliceKeys.length) problems.push('no slice rows');
  if (canon([...keys].sort()) !== canon([...sliceKeys].sort()))
    problems.push(`replayed keys ${keys.length} ≠ the record's slice rows ${sliceKeys.length}`);
  for (const s of subjects) {
    if (!s.idEqual) problems.push(`${s.key}: id`);
    if (!s.ok || !s.legacy?.reconcile?.ok || !s.flat?.reconcile?.ok) problems.push(`${s.key}: envelope/identity reconciliation`);
    if (!s.semanticsOk || !s.legacy?.semantics?.ok || !s.flat?.semantics?.ok) problems.push(`${s.key}: semantics`);
  }
  return { ok: problems.length === 0, problems };
};

// ----- the subject cap (PROTOCOL-1.2.0.md §6; 1.0.0 §9.4) -----

// the projected CPU replay subjects: per fold the selected subsets (1,023 until the selection is sealed) + ≤ 200 C24
// export subjects + the reconciliation checkpoints' maximum; never above the 5,000 cap
export const projectedSubjects = (perFold: readonly number[], exports = 200, recon = RECON_MAX_SUBJECTS) =>
  perFold.reduce((a, x) => a + x, 0) + exports + recon;
