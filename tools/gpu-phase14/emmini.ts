// gpu-phase11 (PROTOCOL.md §5 gate A4-EM): the fixed-seed ENGINEERING mini-optimization over the emergency genome — a
// small deterministic genetic search whose every step goes through the common emergency machinery
// (src/d1-emergency/domain.ts: canonical genes, sampling, crossover by book, mutation, neighbours) and the official
// delivery code (the EvalLab with `emergency` items and the risk envelope: keys, dedupe, archive, checkpoint, resume),
// on the GPU pool or the non-official CPU arm. Engineering verification only (brief §7): its candidates are never
// reported, ranked for a decision, promoted or used; the arms are compared with each other by identity.
//
// Genome = [base] ++ emergency genes. `base` picks one of K fixed base configurations (seeded Assignment 3 genomes and
// N/original, both D1 books ON); the emergency genes follow the declared domain:
//   mixed  D1:GDX searchable over the whole supported domain with OFF allowed; D1:VGT searchable over a narrowed domain
//          (NONE / AND, T 700…1000 step 75, n 1…3, r 100…300 step 100, OFF allowed)
//   fixed  D1:GDX FIXED at N/emergency's adopted policy (AND 975 / 1 / 100), D1:VGT off — only `base` is searched
// Ranking: the experimental risk policy re-40-25-25 (src/risk-envelope/policy.ts assess on the delivered envelope):
// qualified first, then the smaller violation, then the higher net, then the record identity (a stable total order).
// Per generation: elitism E, binary tournaments, crossover (the base from either parent; the emergency genes by book),
// mutation (the base with probability 0.1; emergency genes at rate 0.15), canonical dedupe; at the end the top 3 and
// their single-step emergency neighbourhoods (median and minimum net).
import { createHash } from 'node:crypto';
import { Rng } from '../../src/optimizer/rng.ts';
import { decode, levelsOf, type Cfg } from '../../src/vg-l0-full-joint/space.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import { nOriginal } from '../../src/d1-gdx-emergency-protection/context.ts';
import { type EmergencyConfig } from '../../src/d1-emergency/config.ts';
import {
  type EmergencyDomain,
  crossoverEmergencyGenes,
  decodeEmergencyGenes,
  emergencyDomainHash,
  emergencyGenes,
  emergencyNeighbours,
  encodeEmergencyGenes,
  fixedDomain,
  fullSearchDomain,
  mutateEmergencyGenes,
  sampleEmergencyGenes
} from '../../src/d1-emergency/domain.ts';
import { RE_EXPERIMENTAL, assess } from '../../src/risk-envelope/policy.ts';
import type { EvalLab } from '../../src/gpu-backend/lab.ts';

export const emDomains = {
  mixed: {
    version: 1,
    books: {
      'D1:GDX': fullSearchDomain(['D1:GDX'], true).books['D1:GDX']!,
      'D1:VGT': {
        mode: 'search',
        allowOff: true,
        families: ['NONE', 'AND'],
        tBps: { min: 700, max: 1000, step: 75 },
        n: { min: 1, max: 3, step: 1 },
        rBps: { min: 100, max: 300, step: 100 }
      }
    }
  },
  fixed: fixedDomain({ version: 1, books: { 'D1:GDX': { family: 'AND', tBps: 975, n: 1, rBps: 100 } } })
} satisfies Record<string, EmergencyDomain>;

export interface EmSettings {
  domain: keyof typeof emDomains;
  bases: number; // seeded Assignment 3 genomes (plus N/original)
  population: number;
  generations: number;
  elite: number;
  seed: string;
}

type Rec = { id: string; net: number; dd: number; envelope: never };
interface Member {
  genes: number[]; // [base, ...emergency genes] (canonical)
  key: string;
  rec: Rec;
  pass: boolean;
  violation: number;
}

export class EmLane {
  readonly spec = { position: 'emmini', key: 'emmini' };
  requested = 0;
  lastTrigger = { fired: false };
  atCap = false;
  islandWorstCase = 0;
  private readonly dom: EmergencyDomain;
  private readonly bases: { label: string; cfg: Cfg }[];
  private readonly generationsLog: { generation: number; evaluated: number; unique: number; ranked: string[] }[] = [];
  private shortlist: { pick: string; cfg: { base: string; emergency: EmergencyConfig | null }; id: string; net: number; pass: boolean }[] = [];
  private neighbourhoods: unknown[] = [];
  private evaluatedKeys = new Set<string>();

  constructor(
    private readonly lab: EvalLab,
    readonly s: EmSettings
  ) {
    this.dom = emDomains[s.domain];

    const levels = levelsOf('coarse');

    this.bases = [
      { label: 'N/original', cfg: nOriginal().cfg },
      ...Array.from({ length: s.bases }, (_v, i) => {
        const rng = Rng.from('gpu-phase14', 'emmini-base', s.seed, i);

        return { label: `A${i}`, cfg: decode(levels.map((l) => rng.int(l)), 'coarse') };
      })
    ];
  }

  get settings() {
    return { ...this.s, domainHash: emergencyDomainHash(this.dom), genes: emergencyGenes(this.dom).length, bases: this.bases.map((b) => b.label) };
  }

  private emOf(g: number[]) {
    return decodeEmergencyGenes(this.dom, g.slice(1));
  }

  private async evaluate(gs: number[][], tag: string): Promise<Member[]> {
    const items = gs.map((g) => {
      const em = this.emOf(g);

      return { cfg: this.bases[g[0]!]!.cfg, options: vOptions, risk: true, ...(em ? { emergency: em } : {}) };
    });

    this.requested += items.length;
    gs.forEach((g) => this.evaluatedKeys.add(g.join(',')));

    const recs = (await this.lab.evalMany(items as never, tag)) as unknown as Rec[];

    return gs.map((g, i) => {
      const a = assess(recs[i]!, RE_EXPERIMENTAL, undefined, `emmini ${g.join(',')}`);

      return { genes: g, key: g.join(','), rec: recs[i]!, pass: a.pass, violation: a.violation };
    });
  }

  // qualified first, then the smaller violation, then the higher net, then the identity (stable total order)
  private static order(a: Member, b: Member) {
    return Number(b.pass) - Number(a.pass) || a.violation - b.violation || b.rec.net - a.rec.net || (a.rec.id < b.rec.id ? -1 : a.rec.id > b.rec.id ? 1 : 0) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  }

  async base() {
    const { s, dom } = this;
    const rng = Rng.from('gpu-phase14', 'emmini', s.seed, s.domain);
    const nb = this.bases.length;
    const sample = () => [rng.int(nb), ...sampleEmergencyGenes(dom, rng)];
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
    let pop = await this.evaluate(unique(s.population, sample, new Set()), 'emmini gen 0');
    const all = new Map<string, Member>();

    for (let gen = 0; ; gen++) {
      for (const m of pop) all.set(m.key, m);
      pop.sort(EmLane.order);
      this.generationsLog.push({ generation: gen, evaluated: pop.length, unique: all.size, ranked: pop.map((m) => `${m.key}=${m.rec.id}`) });
      if (gen === s.generations - 1) break;

      const elite = pop.slice(0, s.elite);
      const pick = () => {
        const a = pop[rng.int(pop.length)]!;
        const b = pop[rng.int(pop.length)]!;

        return EmLane.order(a, b) <= 0 ? a : b;
      };
      const taken = new Set(elite.map((m) => m.key));
      const children = unique(
        s.population - elite.length,
        () => {
          const a = pick();
          const b = pick();
          const base = rng.next() < 0.5 ? a.genes[0]! : b.genes[0]!;
          const em = mutateEmergencyGenes(dom, crossoverEmergencyGenes(dom, a.genes.slice(1), b.genes.slice(1), rng), rng, 0.15);

          return [rng.next() < 0.1 ? rng.int(nb) : base, ...em];
        },
        taken
      );

      pop = [...elite, ...(await this.evaluate(children, `emmini gen ${gen + 1}`))];
    }

    // the final ranking of every evaluated genome, the top 3 and their single-step emergency neighbourhoods
    const ranked = [...all.values()].sort(EmLane.order);

    this.shortlist = ranked.slice(0, 3).map((m, i) => ({
      pick: `top${i + 1}`,
      cfg: { base: this.bases[m.genes[0]!]!.label, emergency: this.emOf(m.genes) },
      id: m.rec.id,
      net: m.rec.net,
      pass: m.pass
    }));
    for (const m of ranked.slice(0, 3)) {
      const em = this.emOf(m.genes);
      const nbs = em ? emergencyNeighbours(dom, em).single : [];
      const gs = nbs.map((c) => [m.genes[0]!, ...encodeEmergencyGenes(dom, c)]);
      const ms = gs.length ? await this.evaluate(gs, 'emmini neighbourhood') : [];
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

