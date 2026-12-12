// MSD1-SD04 frozen ranking, stratification and selection rules (PROTOCOL.md §6.3, §7, §8). Pure functions over census
// rows and selection statistics: no evaluation, no confirmation input to any ranking.
//
// NOMINAL ORDER (P0): census net descending; ties by canonical order (subset index, then configuration index).
// PROMISING ORDER: riskPass (centre net > 0 ∧ envelope pass) first, then the nominal order.
// P1 STRATA of a cutoff (a configuration may hold several; it is evaluated once):
//   S1 single-pair     every configuration of every 1- and 2-security subset (subset-local, a priori)
//   S2 top-nominal     the first 5,000 of the nominal order of each size 3, 4, 5 (all when fewer)          (global)
//   S3 promising       per subset the first of its promising order                                          (subset-local)
//   S4 plain           per subset whose every symbol has a plain member: every all-plain configuration      (a priori)
//   S5 de-ewa          per size 1–5 the first of the promising order among configurations containing DE; containing
//                      EWA; containing neither (the fair stratum)                                           (global)
//   S6 rescue          per size 3–5, 500 drawn without replacement from the nominal ranks 5,001… (seed
//                      ('rescue', cutoff, size)); a frame of ≤ 500 is taken whole; an empty frame is recorded (global)
//   S7 control         per size 3–5, 500 drawn without replacement from the whole frame in canonical order (seed
//                      ('control', cutoff, size)) — a priori, independent of every result
// ROBUST ORDER (SD03 select.ts robustOrder, unchanged): the band = R ≥ R* − 2 %·|R*| (R* the best R of the set); band
// members first by selection P10 descending, the rest by R descending; ties: selection p90 marked DD, centre banked DD
// (liq.), centre marked DD, centre principal loss (liq.), active inputs (Σ over members), the dp1 id, the configuration key.
// P2 LIST of a cutoff: per subset its BAND-CHOICE (the first of the robust order of its P1 centres) and, when that fails
// Q1–Q6, K runner-ups (the next K) — round B; then the first 600 of the robust order over every P1 centre of the cutoff,
// plus protected (S4 ∪ S6 ∪ S7) centres in robust order until at least 100 protected centres are listed, plus the first
// 250 not yet listed of the centre-profit order (risk-pass centres by centre net; the §2.4 promotion guard) — round C.
// SELECTION of a subset: the first of the robust order of its QUALIFIED P2 centres; none = an abstention.
import { Rng } from '../optimizer/rng.ts';
import { P1, P2, BAND, SYMBOLS, seedOf } from './context.ts';
import type { Banks } from './banks.ts';
import { type Subset, configAt, configCount, configKey, subsets } from './enumerate.ts';

const cmp = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0);
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// ----- canonical configuration references -----

export interface Ref {
  subset: number; // subset index (canonical)
  config: number; // configuration index within the subset
}
export const refCmp = (a: Ref, b: Ref) => a.subset - b.subset || a.config - b.config;
export const keyOfRef = (r: Ref, banks: Banks) =>
  configKey(subsets()[r.subset]!, configAt(subsets()[r.subset]!, banks, r.config));

export interface Nominal extends Ref {
  net: number;
  riskPass: boolean;
}
export const nominalCmp = (a: Nominal, b: Nominal) => cmp(b.net, a.net) || refCmp(a, b);
export const promisingCmp = (a: Nominal, b: Nominal) => cmp(a.riskPass ? 0 : 1, b.riskPass ? 0 : 1) || nominalCmp(a, b);

// ----- sampling without replacement (sparse Fisher–Yates; uniform integers by rejection) -----

const uniform = (rng: Rng, n: number) => {
  if (n <= 0 || n > 2 ** 32) throw new Error(`uniform over ${n}`);

  const lim = Math.floor(2 ** 32 / n) * n;

  for (;;) {
    const x = rng.nextUint32();

    if (x < lim) return x % n;
  }
};
export const sampleIndices = (n: number, m: number, seed: number[]): number[] => {
  if (m >= n) return Array.from({ length: n }, (_v, i) => i);

  const rng = new Rng(seed);
  const swap = new Map<number, number>();
  const out: number[] = [];

  for (let i = 0; i < m; i++) {
    const j = i + uniform(rng, n - i);
    const vi = swap.get(i) ?? i;
    const vj = swap.get(j) ?? j;

    swap.set(j, vi);
    out.push(vj);
  }
  return out;
};

// the canonical frame of a size: every configuration of every subset of that size, subset by subset
export const frameOf = (size: number, banks: Banks): { subset: Subset; offset: number; count: number }[] => {
  let offset = 0;

  return subsets()
    .filter((s) => s.size === size)
    .map((s) => {
      const count = configCount(s, banks);
      const x = { subset: s, offset, count };

      offset += count;
      return x;
    });
};
export const frameRef = (frame: ReturnType<typeof frameOf>, i: number): Ref => {
  let lo = 0;
  let hi = frame.length - 1;

  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;

    if (frame[mid]!.offset <= i) lo = mid;
    else hi = mid - 1;
  }

  const f = frame[lo]!;

  if (i < f.offset || i >= f.offset + f.count) throw new Error(`frame index ${i} out of range`);
  return { subset: f.subset.index, config: i - f.offset };
};

// S7: the a-priori control samples of a cutoff (sizes 3–5)
export const controlSample = (cutoff: string, banks: Banks) =>
  Object.fromEntries(
    P1.rankedSizes.map((k) => {
      const frame = frameOf(k, banks);
      const n = frame.reduce((a, f) => a + f.count, 0);

      return [k, sampleIndices(n, P1.control, seedOf('control', cutoff, k)).map((i) => frameRef(frame, i))];
    })
  ) as Record<number, Ref[]>;

// S4: the all-plain configurations of a subset (empty with the shortfall symbols when one has no plain member)
export const plainConfigs = (s: Subset, banks: Banks) => {
  const missing = s.symbols.filter((x) => !banks[x].some((m) => m.plain));

  if (missing.length) return { refs: [] as Ref[], missing };

  const refs: Ref[] = [];
  const n = configCount(s, banks);

  for (let i = 0; i < n; i++)
    if (configAt(s, banks, i).every((m, j) => banks[s.symbols[j]!][m]!.plain))
      refs.push({ subset: s.index, config: i });
  return { refs, missing };
};

// ----- the strata -----

export type Stratum = 'S1' | 'S2' | 'S3' | 'S4' | 'S5' | 'S6' | 'S7';
export const PROTECTED: readonly Stratum[] = ['S4', 'S6', 'S7'];

// the subset-local and a-priori strata of round A for the subsets of one door (S1, S3, S4, S7); without census rows
// (censusOf null) the a-priori strata only (S1, S4, S7)
export const roundAStrata = (
  doorSubsets: readonly Subset[],
  censusOf: ((s: Subset) => Nominal[]) | null,
  banks: Banks,
  control: Record<number, Ref[]>
) => {
  const out = new Map<string, { ref: Ref; strata: Set<Stratum> }>();
  const add = (r: Ref, st: Stratum) => {
    const k = `${r.subset}:${r.config}`;
    const x = out.get(k) ?? { ref: r, strata: new Set<Stratum>() };

    x.strata.add(st);
    out.set(k, x);
  };
  const shortfalls: { subset: string; missingPlain: string[] }[] = [];
  const mine = new Set(doorSubsets.map((s) => s.index));

  for (const s of doorSubsets) {
    if (s.size <= 2) for (let i = 0; i < configCount(s, banks); i++) add({ subset: s.index, config: i }, 'S1');
    if (censusOf) {
      const rows = censusOf(s);

      if (rows.length !== configCount(s, banks)) throw new Error(`${s.name}: ${rows.length} census rows`);
      add([...rows].sort(promisingCmp)[0]!, 'S3');
    }

    const p = plainConfigs(s, banks);

    if (p.missing.length) shortfalls.push({ subset: s.name, missingPlain: p.missing });
    for (const r of p.refs) add(r, 'S4');
  }
  for (const refs of Object.values(control)) for (const r of refs) if (mine.has(r.subset)) add(r, 'S7');
  return {
    items: [...out.values()]
      .sort((a, b) => refCmp(a.ref, b.ref))
      .map((x) => ({ ref: x.ref, strata: [...x.strata].sort() })),
    shortfalls
  };
};

// the global strata of a cutoff (S2, S5, S6) from the complete census (every subset's nominal rows)
export const globalStrata = (cutoff: string, all: readonly Nominal[], banks: Banks) => {
  const bySize = new Map<number, Nominal[]>();

  for (const r of all) {
    const k = subsets()[r.subset]!.size;
    const xs = bySize.get(k) ?? [];

    xs.push(r);
    bySize.set(k, xs);
  }

  const out = new Map<string, { ref: Ref; strata: Set<Stratum> }>();
  const add = (r: Ref, st: Stratum) => {
    const k = `${r.subset}:${r.config}`;
    const x = out.get(k) ?? { ref: { subset: r.subset, config: r.config }, strata: new Set<Stratum>() };

    x.strata.add(st);
    out.set(k, x);
  };
  const cuts: Record<
    number,
    { frame: number; top: number; rescueFrame: number; rescue: number; cutNet: number | null }
  > = {};

  for (const k of P1.rankedSizes) {
    const xs = [...(bySize.get(k) ?? [])].sort(nominalCmp);
    const n = frameOf(k, banks).reduce((a, f) => a + f.count, 0);

    if (xs.length !== n) throw new Error(`size ${k}: ${xs.length} census rows for a frame of ${n}`);

    const top = xs.slice(0, P1.topPerSize);
    const below = xs.slice(P1.topPerSize);
    const rescue = sampleIndices(below.length, P1.rescue, seedOf('rescue', cutoff, k)).map((i) => below[i]!);

    for (const r of top) add(r, 'S2');
    for (const r of rescue) add(r, 'S6');
    cuts[k] = {
      frame: n,
      top: top.length,
      rescueFrame: below.length,
      rescue: rescue.length,
      cutNet: top.at(-1)?.net ?? null
    };
  }

  const protection: Record<number, Record<string, string | null>> = {};

  for (let k = 1; k <= 5; k++) {
    const xs = [...(bySize.get(k) ?? [])].sort(promisingCmp);
    const has = (r: Nominal, s: string) => subsets()[r.subset]!.symbols.includes(s as never);
    const pick = (f: (r: Nominal) => boolean) => xs.find(f) ?? null;
    const de = pick((r) => has(r, 'DE'));
    const ewa = pick((r) => has(r, 'EWA'));
    const neither = pick((r) => !has(r, 'DE') && !has(r, 'EWA'));

    for (const r of [de, ewa, neither]) if (r) add(r, 'S5');
    protection[k] = {
      DE: de ? keyOfRef(de, banks) : null,
      EWA: ewa ? keyOfRef(ewa, banks) : null,
      neither: neither ? keyOfRef(neither, banks) : null
    };
  }
  return {
    items: [...out.values()]
      .sort((a, b) => refCmp(a.ref, b.ref))
      .map((x) => ({ ref: x.ref, strata: [...x.strata].sort() })),
    cuts,
    protection
  };
};

// ----- the robust order -----

export interface Rankable {
  key: string;
  id: string;
  robust: number;
  p10: number;
  p90Dd: number;
  bdLiq: number;
  dd: number;
  plLiq: number;
  activeInputs: number;
}
const ties = (a: Rankable, b: Rankable) =>
  cmp(a.p90Dd, b.p90Dd) ||
  cmp(a.bdLiq, b.bdLiq) ||
  cmp(a.dd, b.dd) ||
  cmp(a.plLiq, b.plLiq) ||
  cmp(a.activeInputs, b.activeInputs) ||
  cmpStr(a.id, b.id) ||
  cmpStr(a.key, b.key);

export const robustOrder = <T extends Rankable>(q: readonly T[]): T[] => {
  if (!q.length) return [];

  const best = Math.max(...q.map((e) => e.robust));
  const floor = best - BAND * Math.abs(best);
  const inBand = (e: T) => e.robust >= floor;

  return [...q].sort(
    (a, b) =>
      cmp(inBand(a) ? 0 : 1, inBand(b) ? 0 : 1) ||
      (inBand(a) && inBand(b) ? cmp(b.p10, a.p10) : cmp(b.robust, a.robust)) ||
      ties(a, b)
  );
};

// round C's list: the first 600 of the robust order, then protected centres until at least 100 protected are listed, then
// the promotion guard (standard 5.0.0 §2.4): the first 250 not yet listed of the centre-profit order (centre net
// descending among risk-pass centres; ties by key) — at least ¼ of the list (250 of at most 950)
export const globalP2List = <T extends Rankable & { strata: readonly string[]; centreNet: number; riskPass: boolean }>(
  all: readonly T[]
) => {
  const order = robustOrder(all);
  const top = order.slice(0, P2.top);
  const isProt = (x: T) => x.strata.some((s) => (PROTECTED as readonly string[]).includes(s));
  let prot = top.filter(isProt).length;
  const added: T[] = [];

  for (const x of order.slice(P2.top)) {
    if (prot >= P2.protectedMin) break;
    if (isProt(x)) {
      added.push(x);
      prot++;
    }
  }

  const listed = new Set([...top, ...added].map((x) => x.key));
  const profit = all
    .filter((x) => x.riskPass && !listed.has(x.key))
    .sort((a, b) => cmp(b.centreNet, a.centreNet) || cmpStr(a.key, b.key))
    .slice(0, P2.profit);

  return { top, added, profit, protectedListed: prot };
};

export const symbolsCheck = () => {
  if (SYMBOLS.length !== 11) throw new Error('eleven symbols');
};
