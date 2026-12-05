// The emergency principal-loss policy of the D1·GDX book and the study's exhaustive grid (PROTOCOL.md §2–§3).
//
// Units are exact integers: the threshold T and the recovery r in basis points, the stability n in sessions. A row's
// EFFECTIVE identity is the canonical JSON of its active parameters only (inactive family parameters never alter it);
// its LOGICAL id is a readable function of that identity. The grid is fixed by the brief (§5): 1 baseline + 13 NONE +
// 130 STABILITY + 195 RECOVERY + 1,950 AND + 1,950 OR = 4,239 logical rows, every one executed.
import { createHash } from 'node:crypto';

export const families = ['NONE', 'STAB', 'REC', 'AND', 'OR'] as const;
export type Family = (typeof families)[number];

export const T_BPS: readonly number[] = Array.from({ length: 13 }, (_, i) => 700 + 25 * i); // 7.00 % … 10.00 %
export const N_SESSIONS: readonly number[] = Array.from({ length: 10 }, (_, i) => i + 1); // 1 … 10
export const R_BPS: readonly number[] = Array.from({ length: 15 }, (_, i) => 100 + 50 * i); // 1.0 % … 8.0 %
export const EXPECTED_ROWS = 4239;

export interface EmergencyPolicy {
  family: Family;
  tBps: number;
  n?: number; // STAB, AND, OR
  rBps?: number; // REC, AND, OR
}

export const usesN = (f: Family) => f === 'STAB' || f === 'AND' || f === 'OR';
export const usesR = (f: Family) => f === 'REC' || f === 'AND' || f === 'OR';
export const restricts = (f: Family) => f !== 'NONE';

export const policyErrors = (p: unknown): string[] => {
  if (typeof p !== 'object' || p === null) return ['the policy must be an object'];

  const x = p as Record<string, unknown>;
  const errors: string[] = [];
  const f = x.family as Family;

  if (!families.includes(f)) errors.push(`unknown family ${String(x.family)}`);
  if (!Number.isInteger(x.tBps) || (x.tBps as number) < 1 || (x.tBps as number) >= 10_000) errors.push('tBps must be an integer in [1, 9999]');
  if (families.includes(f)) {
    if (usesN(f)) {
      if (!Number.isInteger(x.n) || (x.n as number) < 1) errors.push('n must be a positive integer');
    } else if (x.n !== undefined) errors.push(`n is not a parameter of ${f}`);
    if (usesR(f)) {
      if (!Number.isInteger(x.rBps) || (x.rBps as number) < 1) errors.push('rBps must be a positive integer');
    } else if (x.rBps !== undefined) errors.push(`rBps is not a parameter of ${f}`);
  }
  for (const k of Object.keys(x)) if (!['family', 'tBps', 'n', 'rBps'].includes(k)) errors.push(`unknown key ${k}`);
  return errors;
};

// Active parameters only, in a fixed key order.
export const canonicalPolicy = (p: EmergencyPolicy): EmergencyPolicy => {
  const e = policyErrors(p);

  if (e.length) throw new Error(`invalid emergency policy: ${e.join('; ')}`);
  return {
    family: p.family,
    tBps: p.tBps,
    ...(usesN(p.family) ? { n: p.n! } : {}),
    ...(usesR(p.family) ? { rBps: p.rBps! } : {})
  };
};

export const effectiveKey = (p: EmergencyPolicy | null) => (p === null ? 'OFF' : JSON.stringify(canonicalPolicy(p)));

export const effectiveHash = (p: EmergencyPolicy | null) =>
  createHash('sha256').update(`d1gep#${effectiveKey(p)}`).digest('hex').slice(0, 16);

const pad = (v: number, w: number) => String(v).padStart(w, '0');

export const logicalId = (p: EmergencyPolicy | null): string => {
  if (p === null) return 'BASE';

  const c = canonicalPolicy(p);
  const t = `E-T${pad(c.tBps, 4)}`;

  switch (c.family) {
    case 'NONE':
      return `${t}-NONE`;
    case 'STAB':
      return `${t}-STAB-n${pad(c.n!, 2)}`;
    case 'REC':
      return `${t}-REC-r${pad(c.rBps!, 4)}`;
    default:
      return `${t}-${c.family}-n${pad(c.n!, 2)}-r${pad(c.rBps!, 4)}`;
  }
};

export interface GridRow {
  index: number; // 0-based position in the canonical order
  id: string; // logical id
  family: 'BASE' | Family;
  policy: EmergencyPolicy | null;
  tBps: number | null;
  n: number | null;
  rBps: number | null;
  effective: string; // canonical JSON of the active parameters ('OFF' for the baseline)
  effectiveHash: string;
}

const rowOf = (index: number, p: EmergencyPolicy | null): GridRow => {
  const c = p && canonicalPolicy(p);

  return {
    index,
    id: logicalId(c),
    family: c ? c.family : 'BASE',
    policy: c,
    tBps: c ? c.tBps : null,
    n: c?.n ?? null,
    rBps: c?.rBps ?? null,
    effective: effectiveKey(c),
    effectiveHash: effectiveHash(c)
  };
};

// The canonical order: BASE; then NONE, STAB, REC, AND, OR; inside a family T, then n, then r ascending.
export const grid = (): GridRow[] => {
  const ps: (EmergencyPolicy | null)[] = [null];

  for (const t of T_BPS) ps.push({ family: 'NONE', tBps: t });
  for (const t of T_BPS) for (const n of N_SESSIONS) ps.push({ family: 'STAB', tBps: t, n });
  for (const t of T_BPS) for (const r of R_BPS) ps.push({ family: 'REC', tBps: t, rBps: r });
  for (const f of ['AND', 'OR'] as const)
    for (const t of T_BPS) for (const n of N_SESSIONS) for (const r of R_BPS) ps.push({ family: f, tBps: t, n, rBps: r });

  const rows = ps.map((p, i) => rowOf(i, p));
  const ids = new Set(rows.map((r) => r.id));
  const eff = new Set(rows.map((r) => r.effective));

  if (rows.length !== EXPECTED_ROWS) throw new Error(`grid has ${rows.length} rows, expected ${EXPECTED_ROWS}`);
  if (ids.size !== rows.length || eff.size !== rows.length) throw new Error('grid identities are not unique');
  return rows;
};

export const rowById = (() => {
  let m: Map<string, GridRow> | null = null;

  return (id: string) => {
    m ??= new Map(grid().map((r) => [r.id, r]));

    const r = m.get(id);

    if (!r) throw new Error(`unknown row ${id}`);
    return r;
  };
})();

// Grid neighbours for the local sensitivity (PROTOCOL.md §8): ±1 step in each active dimension, alone and jointly.
export const neighbours = (row: GridRow): { single: GridRow[]; joint: GridRow[]; truncated: number } => {
  if (!row.policy) return { single: [], joint: [], truncated: 0 };

  const p = row.policy;
  const dims: { key: 'tBps' | 'n' | 'rBps'; values: readonly number[] }[] = [{ key: 'tBps', values: T_BPS }];

  if (usesN(p.family)) dims.push({ key: 'n', values: N_SESSIONS });
  if (usesR(p.family)) dims.push({ key: 'rBps', values: R_BPS });

  const single: GridRow[] = [];
  const joint: GridRow[] = [];
  let truncated = 0;
  const steps = (d: (typeof dims)[number]) => {
    const i = d.values.indexOf(p[d.key]!);

    return [-1, 0, 1].map((k) => (i + k >= 0 && i + k < d.values.length ? d.values[i + k]! : null));
  };
  const options = dims.map(steps);
  const combos = (i: number, acc: (number | null)[]): (number | null)[][] =>
    i === options.length ? [acc] : options[i]!.flatMap((v) => combos(i + 1, [...acc, v]));

  for (const c of combos(0, [])) {
    const moved = c.filter((v, i) => v !== p[dims[i]!.key]).length;

    if (moved === 0) continue;
    if (c.some((v) => v === null)) {
      truncated++;
      continue;
    }

    const q: EmergencyPolicy = { family: p.family, tBps: p.tBps };

    dims.forEach((d, i) => ((q as unknown as Record<string, number>)[d.key] = c[i]!));
    (moved === 1 ? single : joint).push(rowById(logicalId(q)));
  }
  return { single, joint, truncated };
};
