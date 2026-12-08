// The OPTIMIZATION interface of a D1-only pool (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.3): what a study's
// protocol declares for each book of its topology, and the genome machinery a search uses — the per-book D1 structure
// and parameters (Assignment 3's per-book genes) next to Phase 11's per-book emergency genes, both conditional.
//
//   PoolDomain = { version: 1, topology, books: { 'D1:<SYM>': BookD1Mode, … }, emergency: EmergencyDomainOf | null,
//                  cap?: CapDomainOf | null,     (the unconditional maximum hold per book, MSD1 A04; omitted when OFF)
//                  cooldown?: CooldownDomainOf | null }  (the post-cap reentry cooldown per book, MSD1 A04D; omitted when
//                                                          OFF; a non-OFF book needs its cap domain non-OFF)
//   BookD1Mode = { mode: 'fixed', d1, controls }                       a frozen D1 phenotype (never mutated)
//              | { mode: 'search', families?, gates?, activations? }   the structure (A–D × decline gate × activation) and
//                                                                       the D1 + control parameters on their boxes
//
// The structures, boxes and the control construction are Assignment 3's (src/vg-l0-full-joint/space.ts: families A–D,
// d1Box, controlBox, the adaptive margin; a C book's inert D1 hold and loss buffer at the box minimum) — imported, never
// copied. A searchable book's genes: [family] [gate] [activation] (each only with more than one level), the 8 D1 genes,
// the 6 control genes. A gene is ACTIVE iff the book's structure uses it (Assignment 3's rule); inactive genes are
// CANONICALIZED to level 0, so two genomes differing only in inactive genes are one genome (one identity, one key, one
// evaluation). The emergency genes follow (src/d1-emergency/domain.ts with the topology's book list), then the cap genes
// (src/d1-hold-cap/domain.ts). OFF and fixed books carry no gene. Sampling, mutation and crossover return canonical
// genomes; decode → encode is the identity on them. A domain without a cap canonicalizes, hashes and decodes exactly as
// before (no `cap` key). The cooldown genes (src/d1-cap-cooldown/domain.ts) follow the cap genes; they are CONDITIONAL on
// the book's decoded cap (inactive, level 0, while it is OFF). A domain without a cooldown canonicalizes, hashes, decodes
// and counts exactly as before (no `cooldown` key).
import { createHash } from 'node:crypto';
import type { D1Grid } from '../vg-d1-growth-joint/books.ts';
import { d1Box } from '../vg-d1-growth-joint/space.ts';
import {
  type ControlKey,
  type Family,
  adaptiveMargin,
  controlBox,
  controlKeys,
  families,
  protectedFamily
} from '../vg-l0-full-joint/space.ts';
import type { D1RiskControls2 } from '../d1-risk-controls-rc2/config.ts';
import {
  type EmergencyDomainOf,
  type RngLike,
  canonicalDomain as canonicalEmergencyDomain,
  canonicalEmergencyGenes,
  decodeEmergencyGenes,
  emergencyDomainCount,
  emergencyDomainErrors,
  emergencyGenes,
  encodeEmergencyGenes
} from '../d1-emergency/domain.ts';
import {
  type CapDomainOf,
  canonicalCapDomain,
  canonicalCapGenes,
  capDomainCount,
  capDomainErrors,
  capGenes,
  decodeCapGenes,
  encodeCapGenes
} from '../d1-hold-cap/domain.ts';
import {
  type CooldownDomainOf,
  canonicalCooldownDomain,
  canonicalCooldownGenes,
  capCooldownDomainCount,
  cooldownCapDomainErrors,
  cooldownDomainErrors,
  cooldownGenes,
  decodeCooldownGenes,
  encodeCooldownGenes
} from '../d1-cap-cooldown/domain.ts';
import { type PoolCandidate, canonicalCandidate, candidateErrors } from './config.ts';
import { type PoolTopology, bookIdsOf, canonicalTopology, topologyErrors } from './topology.ts';

export const POOL_DOMAIN_VERSION = 1;

export type BookD1Mode =
  | { mode: 'fixed'; d1: D1Grid; controls: D1RiskControls2 | null }
  | { mode: 'search'; families?: Family[]; gates?: boolean[]; activations?: ('next-session' | 'entry-day')[] };

export interface PoolDomain {
  version: typeof POOL_DOMAIN_VERSION;
  topology: PoolTopology;
  books: Record<string, BookD1Mode>;
  emergency: EmergencyDomainOf | null;
  cap?: CapDomainOf | null; // absent / null = every book's cap OFF
  cooldown?: CooldownDomainOf | null; // absent / null = every book's cooldown OFF
}

export class PoolDomainError extends Error {
  constructor(readonly errors: string[]) {
    super(`D1 pool domain: ${errors.join('; ')}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nD = d1Box.length;
const holdIndex = d1Box.findIndex((b) => b.key === 'maximumHoldDays');
const bufferIndex = d1Box.findIndex((b) => b.key === 'intradayLossBuffer');
const ctlLevels = (k: ControlKey) => Math.round((controlBox[k].max - controlBox[k].min) / controlBox[k].step) + 1;
const ctlValue = (k: ControlKey, idx: number) => controlBox[k].min + idx * controlBox[k].step;
const ACTS = ['next-session', 'entry-day'] as const;

export const poolDomainErrors = (x: unknown): string[] => {
  if (!isObject(x))
    return ['the pool domain must be an object { version, topology, books, emergency, cap?, cooldown? }'];

  const e: string[] = [];

  for (const k of Object.keys(x))
    if (!['version', 'topology', 'books', 'emergency', 'cap', 'cooldown'].includes(k)) e.push(`unknown key "${k}"`);
  if (x.version !== POOL_DOMAIN_VERSION) e.push(`version ${JSON.stringify(x.version)} is not supported`);

  const te = topologyErrors(x.topology);

  if (te.length) return [...e, ...te];

  const t = canonicalTopology(x.topology);
  const ids = bookIdsOf(t);

  if (!isObject(x.books)) return [...e, 'books must be an object keyed by book id'];
  for (const b of Object.keys(x.books)) if (!ids.includes(b)) e.push(`books: "${b}" is not a book of the topology`);
  for (const b of ids) {
    const m = x.books[b];

    if (!isObject(m)) {
      e.push(`books: ${b} needs a D1 mode (fixed or search)`);
      continue;
    }
    if (m.mode === 'fixed') {
      for (const k of Object.keys(m)) if (!['mode', 'd1', 'controls'].includes(k)) e.push(`${b}: unknown key "${k}"`);

      const ce = candidateErrors({
        topology: t,
        d1: Object.fromEntries(
          ids.map((y) => [y, y === b ? m.d1 : d1Box.reduce((a, g) => ({ ...a, [g.key]: g.min }), {})])
        ),
        controls: m.controls ? { [b]: m.controls } : null,
        emergency: null
      });

      e.push(...ce.map((y) => `${b} (fixed): ${y}`));
    } else if (m.mode === 'search') {
      for (const k of Object.keys(m))
        if (!['mode', 'families', 'gates', 'activations'].includes(k)) e.push(`${b}: unknown key "${k}"`);

      const fams = (m.families ?? families) as unknown[];
      const gates = (m.gates ?? [false, true]) as unknown[];
      const acts = (m.activations ?? ACTS) as unknown[];

      if (
        !Array.isArray(fams) ||
        !fams.length ||
        fams.some((f) => !(families as readonly unknown[]).includes(f)) ||
        new Set(fams).size !== fams.length
      )
        e.push(`${b}: families must be a non-empty list of distinct ${families.join(', ')}`);
      if (
        !Array.isArray(gates) ||
        !gates.length ||
        gates.some((g) => typeof g !== 'boolean') ||
        new Set(gates).size !== gates.length
      )
        e.push(`${b}: gates must be a non-empty list of distinct booleans`);
      if (
        !Array.isArray(acts) ||
        !acts.length ||
        acts.some((a) => !(ACTS as readonly unknown[]).includes(a)) ||
        new Set(acts).size !== acts.length
      )
        e.push(`${b}: activations must be a non-empty list of distinct ${ACTS.join(', ')}`);
    } else e.push(`${b}: unknown D1 mode ${JSON.stringify(m.mode)} (fixed, search)`);
  }
  if (x.emergency !== null && x.emergency !== undefined)
    e.push(...emergencyDomainErrors(x.emergency, ids).map((y) => `emergency: ${y}`));
  if (x.cap !== null && x.cap !== undefined) e.push(...capDomainErrors(x.cap, ids).map((y) => `cap: ${y}`));
  if (x.cooldown !== null && x.cooldown !== undefined) {
    e.push(...cooldownDomainErrors(x.cooldown, ids).map((y) => `cooldown: ${y}`));
    e.push(...cooldownCapDomainErrors(x.cooldown, x.cap ?? null, ids).map((y) => `cooldown: ${y}`));
  }
  return e;
};

// The canonical domain (families / gates / activations in canonical order; fixed phenotypes canonical)
export const canonicalPoolDomain = (x: unknown): PoolDomain => {
  const e = poolDomainErrors(x);

  if (e.length) throw new PoolDomainError(e);

  const d = x as PoolDomain;
  const t = canonicalTopology(d.topology);
  const ids = bookIdsOf(t);
  const books: Record<string, BookD1Mode> = {};

  for (const b of ids) {
    const m = d.books[b]!;

    if (m.mode === 'fixed') {
      const c = canonicalCandidate({
        topology: t,
        d1: Object.fromEntries(
          ids.map((y) => [y, y === b ? m.d1 : d1Box.reduce((a, g) => ({ ...a, [g.key]: g.min }), {})])
        ),
        controls: m.controls ? { [b]: m.controls } : null,
        emergency: null
      });

      books[b] = { mode: 'fixed', d1: c.d1[b]!, controls: c.controls?.[b] ?? null };
    } else
      books[b] = {
        mode: 'search',
        families: families.filter((f) => (m.families ?? families).includes(f)),
        gates: [false, true].filter((g) => (m.gates ?? [false, true]).includes(g)),
        activations: ACTS.filter((a) => (m.activations ?? ACTS).includes(a))
      };
  }

  const em = d.emergency ? canonicalEmergencyDomain(d.emergency, ids) : null;
  const cap = d.cap ? canonicalCapDomain(d.cap, ids) : null;
  const cooldown = d.cooldown ? canonicalCooldownDomain(d.cooldown, ids) : null;

  return {
    version: POOL_DOMAIN_VERSION,
    topology: t,
    books,
    emergency: em && Object.keys(em.books).length ? em : null,
    ...(cap ? { cap } : {}),
    ...(cooldown ? { cooldown } : {})
  };
};

export const poolDomainJson = (d: PoolDomain) => JSON.stringify(canonicalPoolDomain(d));
export const poolDomainHash = (d: PoolDomain) =>
  createHash('sha256')
    .update(`dpd1#${poolDomainJson(d)}`)
    .digest('hex');

// ----- genes -----

export interface PoolGene {
  book: string;
  name: string; // fam | gate | act | <d1 key> | ctl.<k> | em.<name>
  levels: number;
  kind: 'categorical' | 'ordinal';
}

interface Plan {
  book: string;
  fams: Family[];
  gates: boolean[];
  acts: (typeof ACTS)[number][];
  at: { fam?: number; gate?: number; act?: number; d1: number; ctl: number };
}

const plansOf = (d: PoolDomain) => {
  const c = canonicalPoolDomain(d);
  const ids = bookIdsOf(c.topology);
  const genes: PoolGene[] = [];
  const plans: Plan[] = [];

  for (const b of ids) {
    const m = c.books[b]!;

    if (m.mode !== 'search') continue;

    const p: Plan = { book: b, fams: m.families!, gates: m.gates!, acts: m.activations!, at: { d1: 0, ctl: 0 } };
    const add = (name: string, levels: number, kind: PoolGene['kind']) => {
      genes.push({ book: b, name, levels, kind });
      return genes.length - 1;
    };

    if (p.fams.length > 1) p.at.fam = add('fam', p.fams.length, 'categorical');
    if (p.gates.length > 1) p.at.gate = add('gate', p.gates.length, 'categorical');
    if (p.acts.length > 1) p.at.act = add('act', p.acts.length, 'categorical');
    p.at.d1 = genes.length;
    for (const box of d1Box) add(box.key, box.max - box.min + 1, 'ordinal');
    p.at.ctl = genes.length;
    for (const k of controlKeys) add(`ctl.${k}`, ctlLevels(k), 'ordinal');
    plans.push(p);
  }

  const emAt = genes.length;
  const em = c.emergency ? emergencyGenes(c.emergency, ids) : [];

  for (const x of em) genes.push({ book: x.book, name: `em.${x.name}`, levels: x.levels, kind: x.kind });

  const capAt = genes.length;
  const cg = capGenes(c.cap ?? null, ids);

  for (const x of cg) genes.push({ book: x.book, name: `cap.${x.name}`, levels: x.levels, kind: x.kind });

  const cdAt = genes.length;
  const dg = cooldownGenes(c.cooldown ?? null, ids);

  for (const x of dg) genes.push({ book: x.book, name: `cd.${x.name}`, levels: x.levels, kind: x.kind });
  return { c, ids, genes, plans, emAt, nEm: em.length, capAt, nCap: cg.length, cdAt, nCd: dg.length };
};

export const poolGenes = (d: PoolDomain): PoolGene[] => plansOf(d).genes;

const checkGenome = (genes: PoolGene[], g: readonly number[]) => {
  if (g.length !== genes.length)
    throw new PoolDomainError([`the genome has ${g.length} genes, the domain ${genes.length}`]);
  g.forEach((v, i) => {
    if (!Number.isInteger(v) || v < 0 || v >= genes[i]!.levels)
      throw new PoolDomainError([`gene ${genes[i]!.book}.${genes[i]!.name} = ${v} outside [0, ${genes[i]!.levels})`]);
  });
};

const structureOf = (p: Plan, g: readonly number[]) => ({
  family: p.fams[p.at.fam === undefined ? 0 : g[p.at.fam]!]!,
  gate: p.gates[p.at.gate === undefined ? 0 : g[p.at.gate]!]!,
  act: p.acts[p.at.act === undefined ? 0 : g[p.at.act]!]!
});

// The active ordinal genes of a searchable book's structure (Assignment 3's d1Active / ctlActive)
const activeOf = (p: Plan, family: Family, gate: boolean) => {
  const out: number[] = [];

  for (let i = 0; i < nD; i++) if (!(family === 'C' && (i === holdIndex || i === bufferIndex))) out.push(p.at.d1 + i);
  if (family !== 'A') out.push(p.at.ctl + controlKeys.indexOf('d'));
  if (family === 'D') out.push(p.at.ctl + controlKeys.indexOf('hx'), p.at.ctl + controlKeys.indexOf('g'));
  if (gate) for (const k of ['k', 'r', 'c'] as const) out.push(p.at.ctl + controlKeys.indexOf(k));
  return new Set(out);
};

export const canonicalPoolGenes = (d: PoolDomain, g: readonly number[]): number[] => {
  const { c, ids, genes, plans, emAt, capAt, cdAt } = plansOf(d);

  checkGenome(genes, g);

  const out = [...g];

  for (const p of plans) {
    const s = structureOf(p, g);
    const act = activeOf(p, s.family, s.gate);

    if (p.at.act !== undefined && !protectedFamily(s.family)) out[p.at.act] = 0;
    for (let i = p.at.d1; i < p.at.ctl + controlKeys.length; i++) if (!act.has(i)) out[i] = 0;
    // a D book's extended hold is repaired to ≥ hold + the adaptive margin (Assignment 3's cfgOf): the canonical gene is
    // the repaired level, so two genomes that decode to one phenotype are one genome
    if (s.family === 'D') {
      const at = p.at.ctl + controlKeys.indexOf('hx');
      const floor = d1Box[holdIndex]!.min + out[p.at.d1 + holdIndex]! + adaptiveMargin;

      if (ctlValue('hx', out[at]!) < floor) out[at] = (floor - controlBox.hx.min) / controlBox.hx.step;
    }
  }
  if (c.emergency) {
    const em = canonicalEmergencyGenes(c.emergency, g.slice(emAt, capAt), ids);

    em.forEach((v, i) => (out[emAt + i] = v));
  }
  if (c.cap) canonicalCapGenes(c.cap, g.slice(capAt, cdAt), ids).forEach((v, i) => (out[capAt + i] = v));
  // the cooldown genes, conditional on the book's decoded cap (from the canonical cap genes)
  if (c.cooldown) {
    const cap = c.cap ? decodeCapGenes(c.cap, out.slice(capAt, cdAt), ids) : null;

    canonicalCooldownGenes(c.cooldown, cap, g.slice(cdAt), ids).forEach((v, i) => (out[cdAt + i] = v));
  }
  return out;
};

// genome → canonical candidate
export const decodePoolGenes = (d: PoolDomain, g: readonly number[]): PoolCandidate => {
  const { c, ids, genes, plans, emAt, capAt, cdAt } = plansOf(d);

  checkGenome(genes, g);

  const d1: Record<string, D1Grid> = {};
  const controls: Record<string, D1RiskControls2> = {};

  for (const b of ids) {
    const m = c.books[b]!;

    if (m.mode !== 'fixed') continue;
    d1[b] = m.d1;
    if (m.controls) controls[b] = m.controls;
  }
  for (const p of plans) {
    const s = structureOf(p, g);
    const grid = Object.fromEntries(d1Box.map((box, i) => [box.key, box.min + g[p.at.d1 + i]!])) as unknown as D1Grid;

    if (s.family === 'C') {
      grid.maximumHoldDays = d1Box[holdIndex]!.min;
      grid.intradayLossBuffer = d1Box[bufferIndex]!.min;
    }
    d1[p.book] = grid;

    const v = (k: ControlKey) => ctlValue(k, g[p.at.ctl + controlKeys.indexOf(k)]!);
    const k: D1RiskControls2 = {};

    if (s.family !== 'A')
      k.protectiveStop = {
        mode: 'on',
        stopDistanceTenths: v('d'),
        ...(s.act === 'entry-day' ? { activation: 'entry-day' as const } : {})
      };
    if (s.family === 'C') k.hold = { mode: 'disabled' };
    if (s.family === 'D')
      k.hold = {
        mode: 'adaptive',
        extendedHoldDays: Math.max(v('hx'), grid.maximumHoldDays + adaptiveMargin),
        progressTenths: v('g')
      };
    if (s.gate) k.declineGate = { mode: 'on', losses: v('k'), recoveryTenths: v('r'), maxBlockSessions: v('c') };
    if (Object.keys(k).length) controls[p.book] = k;
  }

  const cap = c.cap ? decodeCapGenes(c.cap, g.slice(capAt, cdAt), ids) : null;
  const cooldown = c.cooldown ? decodeCooldownGenes(c.cooldown, cap, g.slice(cdAt), ids) : null;

  return canonicalCandidate({
    topology: c.topology,
    d1,
    controls: Object.keys(controls).length ? controls : null,
    emergency: c.emergency ? decodeEmergencyGenes(c.emergency, g.slice(emAt, capAt), ids) : null,
    ...(cap ? { cap } : {}),
    ...(cooldown ? { cooldown } : {})
  });
};

// candidate → canonical genome (throws if the candidate is not in the domain)
export const encodePoolGenes = (d: PoolDomain, x: unknown): number[] => {
  const { c, ids, genes, plans, emAt, capAt, cdAt } = plansOf(d);
  const cand = canonicalCandidate(x);
  const g = new Array<number>(genes.length).fill(0);
  const fail = (m: string) => {
    throw new PoolDomainError([`not in the domain: ${m}`]);
  };

  if (JSON.stringify(cand.topology) !== JSON.stringify(c.topology)) fail('another topology');
  for (const b of ids) {
    const m = c.books[b]!;

    if (m.mode === 'fixed') {
      if (
        JSON.stringify(cand.d1[b]) !== JSON.stringify(m.d1) ||
        JSON.stringify(cand.controls?.[b] ?? null) !== JSON.stringify(m.controls)
      )
        fail(`${b} must carry its fixed phenotype`);
      continue;
    }

    const p = plans.find((q) => q.book === b)!;
    const k = cand.controls?.[b];
    const stop = k?.protectiveStop?.mode === 'on';
    const family: Family = !stop ? 'A' : k?.hold?.mode === 'disabled' ? 'C' : k?.hold?.mode === 'adaptive' ? 'D' : 'B';
    const gate = k?.declineGate?.mode === 'on';
    const act =
      stop && k!.protectiveStop!.mode === 'on' && k!.protectiveStop!.activation === 'entry-day'
        ? 'entry-day'
        : 'next-session';
    const set = (at: number | undefined, level: number, what: string) => {
      if (level < 0) fail(`${b}: ${what}`);
      if (at !== undefined) g[at] = level;
      else if (level !== 0) fail(`${b}: ${what}`);
    };

    set(p.at.fam, p.fams.indexOf(family), `family ${family}`);
    set(p.at.gate, p.gates.indexOf(gate), `gate ${gate}`);
    if (protectedFamily(family)) set(p.at.act, p.acts.indexOf(act), `activation ${act}`);
    d1Box.forEach((box, i) => {
      const v = cand.d1[b]![box.key] - box.min;

      if (v < 0 || v > box.max - box.min) fail(`${b}.${box.key} outside the box`);
      g[p.at.d1 + i] = v;
    });

    const ctl = (key: ControlKey, value: number | undefined) => {
      if (value === undefined) return;

      const idx = (value - controlBox[key].min) / controlBox[key].step;

      if (!Number.isInteger(idx) || idx < 0 || idx >= ctlLevels(key)) fail(`${b}.${key} = ${value} off its grid`);
      g[p.at.ctl + controlKeys.indexOf(key)] = idx;
    };

    if (stop && k!.protectiveStop!.mode === 'on') ctl('d', k!.protectiveStop!.stopDistanceTenths);
    if (k?.hold?.mode === 'adaptive') {
      ctl('hx', k.hold.extendedHoldDays);
      ctl('g', k.hold.progressTenths);
    }
    if (k?.declineGate?.mode === 'on') {
      ctl('k', k.declineGate.losses);
      ctl('r', k.declineGate.recoveryTenths);
      ctl('c', k.declineGate.maxBlockSessions);
    }
  }
  if (c.emergency) encodeEmergencyGenes(c.emergency, cand.emergency, ids).forEach((v, i) => (g[emAt + i] = v));
  else if (cand.emergency) fail('the domain has no emergency policy');
  if (c.cap) {
    try {
      encodeCapGenes(c.cap, cand.cap ?? null, ids).forEach((v, i) => (g[capAt + i] = v));
    } catch (err) {
      fail((err as Error).message);
    }
  } else if (cand.cap) fail('the domain has no unconditional maximum hold');
  if (c.cooldown) {
    try {
      encodeCooldownGenes(c.cooldown, cand.cap ?? null, cand.cooldown ?? null, ids).forEach(
        (v, i) => (g[cdAt + i] = v)
      );
    } catch (err) {
      fail((err as Error).message);
    }
  } else if (cand.cooldown) fail('the domain has no post-cap reentry cooldown');

  const out = canonicalPoolGenes(d, g);

  if (JSON.stringify(decodePoolGenes(d, out)) !== JSON.stringify(cand))
    fail('the genome does not reproduce the candidate');
  return out;
};

export const inPoolDomain = (d: PoolDomain, x: unknown) => {
  try {
    encodePoolGenes(d, x);
    return true;
  } catch {
    return false;
  }
};

export const samplePoolGenes = (d: PoolDomain, rng: RngLike): number[] =>
  canonicalPoolGenes(
    d,
    poolGenes(d).map((x) => rng.int(x.levels))
  );

// Each gene mutates with probability `rate` (categorical: another level; ordinal: one step, reflected at the ends);
// the result is canonical (a mutation of an inactive gene vanishes)
export const mutatePoolGenes = (d: PoolDomain, g: readonly number[], rng: RngLike, rate: number): number[] => {
  const genes = poolGenes(d);

  checkGenome(genes, g);
  return canonicalPoolGenes(
    d,
    g.map((v, i) => {
      const x = genes[i]!;

      if (rng.next() >= rate) return v;
      if (x.kind === 'categorical') return (v + 1 + rng.int(x.levels - 1)) % x.levels;

      const w = rng.int(2) === 1 ? v + 1 : v - 1;

      return w < 0 ? Math.min(1, x.levels - 1) : w >= x.levels ? Math.max(0, x.levels - 2) : w;
    })
  );
};

// Uniform crossover by BOOK: each book's whole block (its D1 genes and its emergency genes) from one parent
export const crossoverPoolGenes = (
  d: PoolDomain,
  a: readonly number[],
  b: readonly number[],
  rng: RngLike
): number[] => {
  const { ids, genes } = plansOf(d);

  checkGenome(genes, a);
  checkGenome(genes, b);

  const pick = new Map<string, boolean>(ids.map((x) => [x, rng.int(2) === 1]));

  return canonicalPoolGenes(
    d,
    genes.map((x, i) => (pick.get(x.book) ? b[i]! : a[i]!))
  );
};

// ±1 step of each ACTIVE ordinal gene, one at a time (the single-step neighbourhood of a candidate)
export const poolNeighbours = (d: PoolDomain, x: unknown): PoolCandidate[] => {
  const { genes, plans, emAt, nEm, c, ids, capAt, nCap, cdAt, nCd } = plansOf(d);
  const g = encodePoolGenes(d, x);
  const out: PoolCandidate[] = [];
  const seen = new Set<string>([JSON.stringify(decodePoolGenes(d, g))]);
  const dims: number[] = [];

  for (const p of plans) {
    const s = structureOf(p, g);

    dims.push(...[...activeOf(p, s.family, s.gate)].sort((u, v) => u - v));
  }
  if (c.emergency && nEm) {
    const probe = canonicalEmergencyGenes(c.emergency, g.slice(emAt, capAt), ids);

    for (let i = 0; i < nEm; i++)
      if (genes[emAt + i]!.kind === 'ordinal' && probe[i] === g[emAt + i]) dims.push(emAt + i);
  }
  // the cap's days gene of a book whose cap is ON (an OFF book's days gene is inactive)
  for (let i = 0; i < nCap; i++) {
    const x = genes[capAt + i]!;

    if (x.kind !== 'ordinal') continue;

    const on = genes.findIndex((y, j) => j >= capAt && y.book === x.book && y.name === 'cap.on');

    if (on < 0 || g[on] === 1) dims.push(capAt + i);
  }
  // the cooldown's sessions gene of a book whose cap and cooldown are ON (otherwise inactive)
  if (nCd) {
    const capNow = c.cap ? decodeCapGenes(c.cap, g.slice(capAt, cdAt), ids) : null;

    for (let i = 0; i < nCd; i++) {
      const x = genes[cdAt + i]!;

      if (x.kind !== 'ordinal' || capNow?.books[x.book]?.mode !== 'on') continue;

      const on = genes.findIndex((y, j) => j >= cdAt && y.book === x.book && y.name === 'cd.on');

      if (on < 0 || g[on] === 1) dims.push(cdAt + i);
    }
  }
  for (const at of dims)
    for (const k of [-1, 1]) {
      const v = g[at]! + k;

      if (v < 0 || v >= genes[at]!.levels) continue;

      const next = [...g];

      next[at] = v;

      const cand = decodePoolGenes(d, canonicalPoolGenes(d, next));
      const key = JSON.stringify(cand);

      if (!seen.has(key)) {
        seen.add(key);
        out.push(cand);
      }
    }
  return out;
};

// The number of distinct effective candidates of the domain (a floating-point count: it can exceed 2^53)
export const poolDomainCount = (d: PoolDomain) => {
  const { c, plans, ids } = plansOf(d);
  let total = 1;

  for (const p of plans) {
    let perBook = 0;

    for (const family of p.fams)
      for (const gate of p.gates) {
        let n = 1;

        for (let i = 0; i < nD; i++)
          if (!(family === 'C' && (i === holdIndex || i === bufferIndex))) n *= d1Box[i]!.max - d1Box[i]!.min + 1;
        if (family !== 'A') n *= ctlLevels('d') * p.acts.length;
        if (family === 'D') n *= ctlLevels('hx') * ctlLevels('g');
        if (gate) n *= ctlLevels('k') * ctlLevels('r') * ctlLevels('c');
        perBook += n;
      }
    total *= perBook;
  }
  if (c.emergency) total *= emergencyDomainCount(c.emergency, ids);
  if (c.cooldown) total *= capCooldownDomainCount(c.cap ?? null, c.cooldown, ids);
  else if (c.cap) total *= capDomainCount(c.cap, ids);
  return total;
};

// A domain of fixed books (every book's phenotype frozen) with an emergency domain (or none), a cap domain (or none) and
// a cooldown domain (or none)
export const fixedPoolDomain = (
  cand: PoolCandidate,
  emergency: EmergencyDomainOf | null = null,
  cap: CapDomainOf | null = null,
  cooldown: CooldownDomainOf | null = null
): PoolDomain => {
  const c = canonicalCandidate(cand);

  return canonicalPoolDomain({
    version: POOL_DOMAIN_VERSION,
    topology: c.topology,
    books: Object.fromEntries(
      bookIdsOf(c.topology).map((b) => [b, { mode: 'fixed', d1: c.d1[b]!, controls: c.controls?.[b] ?? null }])
    ),
    emergency,
    ...(cap ? { cap } : {}),
    ...(cooldown ? { cooldown } : {})
  });
};
