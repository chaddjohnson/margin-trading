// gpu-phase14 (PROTOCOL gate PM): the fixed-seed ENGINEERING mini-optimization over a D1-only POOL genome — a small
// deterministic genetic search whose every step goes through the common pool machinery (src/d1-pools/genome.ts:
// canonical genes, sampling, crossover by book, mutation, neighbours) and the official delivery code (the EvalLab with
// pool items and the risk envelope: keys, dedupe, archive, checkpoint, resume), on the GPU pool or the non-official CPU
// arm. Engineering verification only (brief §8.3): its candidates are never reported, ranked for a decision, promoted or
// used; the arms are compared with each other by identity.
//
// Domains (on a pool door of N books, book order = the door's symbols):
//   mixed  heterogeneous per book — book 0: every structure searchable, emergency searchable over the whole supported
//          domain with OFF; book 1: families A/B searchable, emergency searchable NONE/AND narrowed, OFF allowed; book 2:
//          a FIXED seeded phenotype with N/emergency's adopted policy FIXED (AND 975 / 1 / 100); book 3: searchable,
//          emergency OFF; book 4: a FIXED seeded phenotype, emergency searchable (every family, no OFF)
//   fixed  every book a FIXED seeded phenotype except book 0 (families B/D searchable); the adopted policy FIXED on books
//          0 and 1, OFF elsewhere
//   capmixed  (GPU Phase 13, gate CM) `mixed` plus per-book UNCONDITIONAL MAXIMUM HOLD genes, independent per book: book 0
//          searchable over the A04 grid with OFF; book 1 searchable over {10, 30, 90} without OFF; book 2 FIXED at 45 days;
//          book 3 OFF; book 4 searchable over {5, 180} with OFF
//   capfixed  (GPU Phase 13) `fixed` plus a FIXED cap of 30 days on every book except book 0 (searchable over the grid with OFF)
//   cdmixed  (GPU Phase 14, gate CDM) `capmixed` plus per-book POST-CAP REENTRY COOLDOWN genes, conditional on each book's
//          cap: book 0 (cap searchable with OFF) cooldown searchable over the A04D grid {1, 2, 3, 5, 10} with OFF; book 1
//          (cap searchable without OFF) cooldown searchable over {1, 3} without OFF; book 2 (cap FIXED at 45 days) cooldown
//          FIXED at 2 sessions; book 3 (cap OFF) no cooldown; book 4 (cap searchable {5, 180} with OFF) cooldown searchable
//          over {2, 5, 10} with OFF
//   cdfixed  (GPU Phase 14) `capfixed` plus a FIXED cooldown of 3 sessions on every book except book 0 (searchable over
//          the A04D grid with OFF, conditional on its searchable cap)
// Ranking: the experimental risk policy re-40-25-25 (src/risk-envelope/policy.ts assess on the delivered envelope):
// qualified first, the smaller violation, the higher net, then the record identity (a stable total order). Per
// generation: elitism, binary tournaments, crossover by book, mutation at rate 0.12, canonical dedupe; at the end the top
// 3 and their single-step neighbourhoods (median and minimum net).
import { createHash } from 'node:crypto';
import { Rng } from '../../src/optimizer/rng.ts';
import { RE_EXPERIMENTAL, assess } from '../../src/risk-envelope/policy.ts';
import type { EvalLab } from '../../src/gpu-backend/lab.ts';
import { fullSearchDomain } from '../../src/d1-emergency/domain.ts';
import type { PoolDoor } from '../../src/d1-pools/door.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { candidateId } from '../../src/d1-pools/config.ts';
import {
  type PoolDomain,
  canonicalPoolDomain,
  crossoverPoolGenes,
  decodePoolGenes,
  encodePoolGenes,
  mutatePoolGenes,
  poolDomainCount,
  poolDomainHash,
  poolGenes,
  poolNeighbours,
  samplePoolGenes
} from '../../src/d1-pools/genome.ts';
import { randomPoolSubjects } from '../../src/gpu-phase14/poolSubjects.ts';
import { A04_CAP_GRID } from '../../src/d1-hold-cap/domain.ts';
import { A04D_COOLDOWN_GRID } from '../../src/d1-cap-cooldown/domain.ts';

export const ADOPTED = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;

export type PoolMiniKind = 'mixed' | 'fixed' | 'capmixed' | 'capfixed' | 'cdmixed' | 'cdfixed';

export const poolMiniDomain = (door: PoolDoor, kindIn: PoolMiniKind, seed: string): PoolDomain => {
  // GPU Phase 14: the cooled domains are the capped ones plus per-book cooldowns
  const cooled = kindIn === 'cdmixed' || kindIn === 'cdfixed';
  const kind0 = kindIn === 'cdmixed' ? 'capmixed' : kindIn === 'cdfixed' ? 'capfixed' : kindIn;
  const capped = kind0 === 'capmixed' || kind0 === 'capfixed';
  const kind = kind0 === 'capmixed' ? 'mixed' : kind0 === 'capfixed' ? 'fixed' : kind0;
  const cap: Record<string, unknown> = {};
  const cooldown: Record<string, unknown> = {};
  const t = topologyOf(door.symbols);
  const ids = t.books.map((b) => b.id);
  const seeded = randomPoolSubjects(t, 1, `POOLMINI-FIXED-${seed}`, 'off')[0]!.cand; // the fixed phenotypes (seeded)
  const fixed = (b: string) => ({ mode: 'fixed' as const, d1: seeded.d1[b]!, controls: seeded.controls?.[b] ?? null });
  const em: Record<string, unknown> = {};
  const books: Record<string, unknown> = {};

  ids.forEach((b, j) => {
    if (capped)
      cap[b] =
        kind0 === 'capfixed'
          ? j === 0
            ? { mode: 'search', allowOff: true, days: [...A04_CAP_GRID] }
            : { mode: 'fixed', days: 30 }
          : [
              { mode: 'search', allowOff: true, days: [...A04_CAP_GRID] },
              { mode: 'search', allowOff: false, days: [10, 30, 90] },
              { mode: 'fixed', days: 45 },
              { mode: 'off' },
              { mode: 'search', allowOff: true, days: [5, 180] }
            ][j % 5];
    if (cooled)
      cooldown[b] =
        kindIn === 'cdfixed'
          ? j === 0
            ? { mode: 'search', allowOff: true, sessions: [...A04D_COOLDOWN_GRID] }
            : { mode: 'fixed', sessions: 3 }
          : [
              { mode: 'search', allowOff: true, sessions: [...A04D_COOLDOWN_GRID] },
              { mode: 'search', allowOff: false, sessions: [1, 3] },
              { mode: 'fixed', sessions: 2 },
              { mode: 'off' },
              { mode: 'search', allowOff: true, sessions: [2, 5, 10] }
            ][j % 5];
    if (kind === 'fixed') {
      books[b] = j === 0 ? { mode: 'search', families: ['B', 'D'] } : fixed(b);
      if (j <= 1) em[b] = { mode: 'fixed', policy: ADOPTED };
      return;
    }
    switch (j % 5) {
      case 0:
        books[b] = { mode: 'search' };
        em[b] = fullSearchDomain([b], true).books[b];
        break;
      case 1:
        books[b] = { mode: 'search', families: ['A', 'B'] };
        em[b] = { mode: 'search', allowOff: true, families: ['NONE', 'AND'], tBps: { min: 700, max: 1000, step: 75 }, n: { min: 1, max: 3, step: 1 }, rBps: { min: 100, max: 300, step: 100 } };
        break;
      case 2:
        books[b] = fixed(b);
        em[b] = { mode: 'fixed', policy: ADOPTED };
        break;
      case 3:
        books[b] = { mode: 'search' };
        break;
      default:
        books[b] = fixed(b);
        em[b] = fullSearchDomain([b], false).books[b];
    }
  });
  return canonicalPoolDomain({
    version: 1,
    topology: t,
    books,
    emergency: Object.keys(em).length ? { version: 1, books: em } : null,
    ...(capped ? { cap: { version: 1, books: cap } } : {}),
    ...(cooled ? { cooldown: { version: 1, books: cooldown } } : {})
  });
};

export interface PoolMiniSettings {
  domain: PoolMiniKind;
  population: number;
  generations: number;
  elite: number;
  seed: string;
}

type Rec = { id: string; net: number; dd: number; envelope: never };
interface Member {
  genes: number[];
  key: string;
  rec: Rec;
  pass: boolean;
  violation: number;
}

export class PoolLane {
  readonly spec = { position: 'poolmini', key: 'poolmini' };
  requested = 0;
  lastTrigger = { fired: false };
  atCap = false;
  islandWorstCase = 0;
  readonly dom: PoolDomain;
  private readonly generationsLog: { generation: number; evaluated: number; unique: number; ranked: string[] }[] = [];
  private shortlist: { pick: string; id: string; net: number; pass: boolean }[] = [];
  private neighbourhoods: unknown[] = [];
  private evaluatedKeys = new Set<string>();

  constructor(
    private readonly lab: EvalLab,
    door: PoolDoor,
    readonly s: PoolMiniSettings
  ) {
    this.dom = poolMiniDomain(door, s.domain, s.seed);
  }

  get settings() {
    return { ...this.s, domainHash: poolDomainHash(this.dom), genes: poolGenes(this.dom).length, candidates: poolDomainCount(this.dom) };
  }

  private async evaluate(gs: number[][], tag: string): Promise<Member[]> {
    const items = gs.map((g) => ({ pool: decodePoolGenes(this.dom, g), options: {}, risk: true }));

    this.requested += items.length;
    gs.forEach((g) => this.evaluatedKeys.add(g.join(',')));

    const recs = (await this.lab.evalMany(items as never, tag)) as unknown as Rec[];

    return gs.map((g, i) => {
      const a = assess(recs[i]!, RE_EXPERIMENTAL, undefined, `poolmini ${g.join(',')}`);

      if (recs[i]!.id !== candidateId(items[i]!.pool)) throw new Error(`poolmini: record ${recs[i]!.id} is not the candidate's`);
      return { genes: g, key: g.join(','), rec: recs[i]!, pass: a.pass, violation: a.violation };
    });
  }

  private static order(a: Member, b: Member) {
    return (
      Number(b.pass) - Number(a.pass) ||
      a.violation - b.violation ||
      b.rec.net - a.rec.net ||
      (a.rec.id < b.rec.id ? -1 : a.rec.id > b.rec.id ? 1 : 0) ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
    );
  }

  async base() {
    const { s, dom } = this;
    const rng = Rng.from('gpu-phase14', 'poolmini', s.seed, s.domain);
    const unique = (n: number, make: () => number[], taken: Set<string>) => {
      const out: number[][] = [];

      for (let tries = 0; out.length < n && tries < n * 50; tries++) {
        const g = make();
        const k = g.join(',');

        if (taken.has(k)) continue;
        taken.add(k);
        out.push(g);
      }
      return out;
    };
    let pop = await this.evaluate(unique(s.population, () => samplePoolGenes(dom, rng), new Set()), 'poolmini gen 0');
    const all = new Map<string, Member>();

    for (let gen = 0; ; gen++) {
      for (const m of pop) all.set(m.key, m);
      pop.sort(PoolLane.order);
      this.generationsLog.push({ generation: gen, evaluated: pop.length, unique: all.size, ranked: pop.map((m) => `${m.key}=${m.rec.id}`) });
      if (gen === s.generations - 1) break;

      const elite = pop.slice(0, s.elite);
      const pick = () => {
        const a = pop[rng.int(pop.length)]!;
        const b = pop[rng.int(pop.length)]!;

        return PoolLane.order(a, b) <= 0 ? a : b;
      };
      const taken = new Set(elite.map((m) => m.key));
      const children = unique(
        s.population - elite.length,
        () => mutatePoolGenes(dom, crossoverPoolGenes(dom, pick().genes, pick().genes, rng), rng, 0.12),
        taken
      );

      pop = [...elite, ...(await this.evaluate(children, `poolmini gen ${gen + 1}`))];
    }

    const ranked = [...all.values()].sort(PoolLane.order);

    this.shortlist = ranked.slice(0, 3).map((m, i) => ({ pick: `top${i + 1}`, id: m.rec.id, net: m.rec.net, pass: m.pass }));
    for (const m of ranked.slice(0, 3)) {
      const nbs = poolNeighbours(dom, decodePoolGenes(dom, m.genes)).slice(0, 24);
      const gs = nbs.map((c) => encodePoolGenes(dom, c));
      const ms = gs.length ? await this.evaluate(gs, 'poolmini neighbourhood') : [];
      const nets = ms.map((x) => x.rec.net).sort((a, b) => a - b);

      this.neighbourhoods.push({
        centre: m.rec.id,
        neighbours: ms.map((x) => x.rec.id),
        median: nets.length ? nets[Math.floor(nets.length / 2)]! : null,
        min: nets.length ? nets[0]! : null,
        qualified: ms.filter((x) => x.pass).length
      });
    }
  }

  async extend() {}

  async finish(reason: string) {
    return {
      key: this.spec.key,
      stop: reason,
      requested: this.requested,
      evaluatedGenomes: this.evaluatedKeys.size,
      settings: this.settings,
      generations: this.generationsLog,
      shortlist: this.shortlist,
      neighbourhoods: this.neighbourhoods,
      digest: createHash('sha256').update(JSON.stringify(this.generationsLog)).digest('hex')
    };
  }
}
