// MSD1-A05A one search job = (composition, cutoff, arm) (PROTOCOL.md §7.1; ENGINEERING_RESOLUTIONS ER-1…ER-9).
//
//   screen    scrambled Sobol over the arm's joint domain (Sobol dimension = gene count, u → level ⌊u·levels⌋, then
//             the canonical genome); each call draws until `size` NEW canonical identities; seeded arm: the ≤ 64
//             cutoff-eligible seeds take the first slots of call 1 (they replace Sobol points)
//   rung 1    64 promoted screen centres × a 16-draw family (instrument.ts); promotion = ⌈¼⌉ of the slots by centre
//             profit among plausible centres (§2.4 guard), the rest in the constrained Pareto order of the centre
//             objectives [−net, marked DD] (NSGA-II fronts + crowding, SD03 constraint handling), distinct identities
//   NSGA-II   8 islands × 128 × 30 generations at CENTRE fidelity (ER-1: one evaluation per child, as priced); islands
//             start from the rung-1 centres in fit order then the Pareto order of the archive (round robin); binary
//             crowded tournaments, uniform per-book crossover (p 0.9), per-gene mutation (rate 1/genes), (μ+λ)
//             survivors; ring migration of the best 4 every 5 generations; a child equal to an archived identity is
//             redrawn up to 16 times (then accepted: an archive hit)
//   rung 2    16 × 64 over the whole centre archive (¼ profit slots + Pareto order)
//   rung 3    8 × 128 over the 16 rung-2 fits (¼ profit slots + fit order)
//   refine    one pass around the top 4 rung-3 fits: every ±1 move of an active ordinal gene and every other level of a
//             categorical gene (canonical, distinct, ≤ 980 per start), 2 calls per start
//   shortlist 10 = 3 by centre profit (plausible, whole archive incl. refinement) + 7 by provisional R (the highest rung
//             fit), distinct funded-lot ledgers preferred
//   select    10 × 2 × 128 selection draws (the matrix's selection seeds): R = ½ P50 + ½ P10 on the pooled unique
//             draws (§8.2); job ranking by R (fit order)
//
// State after every completed call is checkpointed (state.ts): the stage, the RNG words, the Sobol position, the
// islands, the fits, the pending call's exact items. A resumed job re-submits the pending call unchanged and continues
// identically (deterministic equivalence; the Lab archive turns the repeated items into hits).
import type { PoolCandidate } from '../d1-pools/config.ts';
import { crossoverPoolGenes, mutatePoolGenes, samplePoolGenes } from '../d1-pools/genome.ts';
import { type Ranked, type Scored, selectSurvivors, tournament } from '../optimizer/nsga2.ts';
import { Rng, deriveSeed } from '../optimizer/rng.ts';
import { Sobol } from '../optimizer/sobol.ts';
import { NS, type Schedule, hexOf, rngRestore, rngState } from './context.ts';
import type { Genome, Space } from './domain.ts';
import type { Evaluator } from './evaluator.ts';
import { type Fit, type Nb, type Point, centreOrder, fitOf, fitOrder, nbOf, pointOf } from './fitness.ts';
import { familyOf, pooled, unitsOf } from './instrument.ts';
import { Journal, readState, writeState } from './state.ts';

export type Stage = 'screen' | 'rung1' | 'nsga' | 'rung2' | 'rung3' | 'refine' | 'select' | 'done';
export const STAGES: readonly Stage[] = ['screen', 'rung1', 'nsga', 'rung2', 'rung3', 'refine', 'select', 'done'];

export interface SearchSpec {
  job: string;
  seed: number[]; // the job's search seed words (matrix seed.hex)
  selectionSeeds: [number[], number[]];
  schedule: Schedule;
  seeds: PoolCandidate[]; // seeded arm only (cutoff-eligible, in seed-manifest order); [] otherwise
  identity: string; // identityOf(job definition, domain hash, door pin, code digest, schedule, seed manifest)
}

interface FitLite {
  id: string;
  nb: Nb;
  violation: number;
  objectives: [number, number, number];
}

interface Body {
  stage: Stage;
  step: number;
  rng: [number, number, number, number];
  sobolDrawn: number; // supercube rounds drawn (diagnostic; the rounds are re-derived from their labels)
  promoted: Partial<Record<'rung1' | 'rung2' | 'rung3', string[]>>;
  fits: Partial<Record<'rung1' | 'rung2' | 'rung3', FitLite[]>>;
  islands: string[][];
  generation: number;
  refineStarts: string[];
  refineMoves: string[][]; // genes keys of each start's moves (JSON of genes)
  shortlist: string[];
  selection: { id: string; nb: Nb; drawn: number; unique: number; dropped: number }[];
  requested: Partial<Record<Stage, number>>;
  calls: Partial<Record<Stage, number>>;
  dropped: Partial<Record<Stage, number>>;
  pending: { stage: Stage; step: number; genes: number[][]; role: 'c' | 'n' } | null;
}

export interface JournalLine {
  r: 'c' | 'n'; // centre (archive member) or neighbourhood draw
  s: Stage;
  p: Point;
}

export interface SearchResult {
  job: string;
  requested: Record<string, number>;
  calls: Record<string, number>;
  dropped: Record<string, number>;
  core: number;
  shortlist: {
    rank: number;
    id: string;
    genes: number[];
    cand: PoolCandidate;
    centre: Point;
    selection: Nb;
    provisional: { rung: string; robust: number } | null;
    activeInputs: number;
    profitSlot: boolean;
  }[];
  coverage: {
    centres: number;
    neighbours: number;
    distinctIds: number;
    plausible: number;
    behaviouralGroups: number;
    largestGroup: number;
  };
}

const keyOf = (g: readonly number[]) => g.join(',');

export class Search {
  private body!: Body;
  private journal: Journal<JournalLine>;
  private readonly archive = new Map<string, Point>(); // centre points by id (journal role 'c')
  private readonly draws = new Map<string, Point>(); // neighbourhood draw points by id (role 'n')
  private rng!: Rng;

  constructor(
    readonly space: Space,
    readonly spec: SearchSpec,
    readonly ev: Evaluator,
    readonly stateFile: string,
    journalFile: string,
    readonly log: (s: string) => void = () => undefined
  ) {
    this.journal = new Journal<JournalLine>(journalFile);
  }

  private sub(label: string) {
    return deriveSeed(NS, hexOf(this.spec.seed), label);
  }

  // ----- state -----
  private open() {
    const env = readState<Body>(this.stateFile, this.spec.job, this.spec.identity);

    this.journal.open(env ? env.journal : null);
    if (env) {
      this.body = env.body;
      this.rng = rngRestore(this.body.rng);
    } else {
      this.rng = new Rng([...this.spec.seed]);
      this.body = {
        stage: 'screen',
        step: 0,
        rng: rngState(this.rng),
        sobolDrawn: 0,
        promoted: {},
        fits: {},
        islands: [],
        generation: 0,
        refineStarts: [],
        refineMoves: [],
        shortlist: [],
        selection: [],
        requested: {},
        calls: {},
        dropped: {},
        pending: null
      };
    }
    for (const l of this.journal.values) (l.r === 'c' ? this.archive : this.draws).set(l.p.id, l.p);
    return env !== null;
  }

  private save() {
    this.body.rng = rngState(this.rng);
    writeState(this.stateFile, this.spec.job, this.spec.identity, this.journal, this.body);
  }

  // one call: checkpoint the exact items first, evaluate, journal the points, account, checkpoint the advance
  private async call(stage: Stage, role: 'c' | 'n', genes: number[][]): Promise<Point[]> {
    this.body.pending = { stage, step: this.body.step, genes, role };
    this.save();
    return this.runPending();
  }

  private async runPending(): Promise<Point[]> {
    const p = this.body.pending!;
    const gs = p.genes.map((g) => this.space.of(g));
    const recs = await this.ev.eval(
      gs.map((g) => ({ pool: g.cand, options: {}, risk: true })),
      `${p.stage}`
    );
    const pts = gs.map((g, i) => pointOf(g, recs[i]!));
    const seen = new Set<string>();

    for (const pt of pts) {
      const m = p.role === 'c' ? this.archive : this.draws;

      if (seen.has(pt.id) || m.has(pt.id)) continue;
      seen.add(pt.id);
      m.set(pt.id, pt);
      this.journal.append({ r: p.role, s: p.stage, p: pt });
    }
    this.body.requested[p.stage] = (this.body.requested[p.stage] ?? 0) + gs.length;
    this.body.calls[p.stage] = (this.body.calls[p.stage] ?? 0) + 1;
    this.body.pending = null;
    this.body.step++;
    return pts;
  }

  private drop(stage: Stage, n: number) {
    this.body.dropped[stage] = (this.body.dropped[stage] ?? 0) + n;
  }

  private advance(next: Stage) {
    this.body.stage = next;
    this.body.step = 0;
    this.save();
    this.log(`${this.spec.job}: → ${next}`);
  }

  private scored(p: Point): Scored {
    return { id: p.id, genome: p.genes, objectives: [-p.net, p.dd], violation: p.violation };
  }

  // the constrained Pareto order (fronts, crowding, id) of centre points
  private paretoOrder(ps: readonly Point[]): Point[] {
    const byId = new Map(ps.map((p) => [p.id, p]));

    return selectSurvivors(
      ps.map((p) => this.scored(p)),
      ps.length
    ).map((r) => byId.get(r.member.id)!);
  }

  // promotion: ⌈n/4⌉ profit slots (plausible, net desc), then `main` order; distinct identities
  private promote(pool: readonly Point[], n: number, main: readonly Point[]): string[] {
    const out: string[] = [];
    const take = (p: Point) => {
      if (out.length < n && !out.includes(p.id)) out.push(p.id);
    };
    const profit = pool.filter((p) => p.plausible).sort(centreOrder);

    for (const p of profit.slice(0, Math.ceil(n / 4))) take(p);
    for (const p of main) take(p);
    return out;
  }

  private centre(id: string) {
    const p = this.archive.get(id);

    if (!p) throw new Error(`${this.spec.job}: centre ${id} missing from the archive`);
    return p;
  }

  // a neighbourhood call: every centre × one family (units drawn once from `seed`)
  private async family(stage: Stage, ids: readonly string[], seeds: readonly number[][], n: number) {
    const units = seeds.map((s) => unitsOf(s, n));
    const fams = ids.map((id) => {
      const c = this.space.of(this.centre(id).genes);

      return units.map((u) => familyOf(this.space, c, u));
    });
    const genes = fams.flatMap((fs) => fs.flatMap((f) => f.draws.map((d) => d.genes)));

    this.drop(
      stage,
      fams.reduce((a, fs) => a + fs.reduce((b, f) => b + f.drawn - f.draws.length, 0), 0)
    );
    await this.call(stage, 'n', genes);
    return ids.map((id, i) => {
      const draws = pooled(fams[i]!).map((g) => this.draws.get(g.id)!);

      return { id, nb: nbOf(draws), drawn: fams[i]!.reduce((a, f) => a + f.drawn, 0), unique: draws.length };
    });
  }

  private lite(f: Fit): FitLite {
    return { id: f.id, nb: f.nb, violation: f.violation, objectives: f.objectives };
  }

  private fitsOf(rung: 'rung1' | 'rung2' | 'rung3'): Fit[] {
    return (this.body.fits[rung] ?? []).map((f) => ({ ...f, rung, centre: this.centre(f.id) }));
  }

  private async rung(rung: 'rung1' | 'rung2' | 'rung3', ids: string[], n: number) {
    this.body.promoted[rung] = ids;
    const res = await this.family(rung, ids, [this.sub(rung)], n);

    this.body.fits[rung] = res.map((r) => this.lite(fitOf(rung, this.centre(r.id), r.nb)));
  }

  // ----- stages -----
  // a Latin supercube of scrambled Sobol blocks of ≤ 16 genes (NL0's construction, src/vg-l0-risk-families/space.ts
  // screenGenomes): block b's points are permuted by their own stream for b > 0; u → level ⌊u·levels⌋
  supercube(n: number, call: number, round: number): number[][] {
    const G = this.space.genes;
    const blocks: number[] = [];

    for (let left = G.length; left > 0; left -= 16) blocks.push(Math.min(16, left));

    const cols = blocks.map((dims, b) => {
      const sob = new Sobol({ dimensions: dims, scramble: { seed: this.sub(`screen|${call}|${round}|block|${b}`) } });
      const pts = Array.from({ length: n }, () => sob.next());

      if (b > 0) {
        const r = new Rng(this.sub(`screen|${call}|${round}|permute|${b}`));

        for (let i = n - 1; i > 0; i--) {
          const k = r.int(i + 1);

          [pts[i], pts[k]] = [pts[k]!, pts[i]!];
        }
      }
      return pts;
    });

    return Array.from({ length: n }, (_v, i) =>
      cols.flatMap((c) => c[i]!).map((x, j) => Math.min(G[j]!.levels - 1, Math.floor(x * G[j]!.levels)))
    );
  }

  private async screen() {
    const S = this.spec.schedule.screen;

    while (this.body.step < S.calls) {
      const genes: number[][] = [];
      const ids = new Set<string>();
      const add = (g: Genome) => {
        if (genes.length >= S.size || this.archive.has(g.id) || ids.has(g.id)) return;
        ids.add(g.id);
        genes.push(g.genes);
      };

      if (this.body.step === 0)
        for (const c of this.spec.seeds.slice(0, this.spec.schedule.maxSeeds)) add(this.space.encode(c));
      // rounds of `size` supercube points until the call holds `size` new identities (at most 64 rounds: a domain
      // smaller than the screen ends the call short, which only a fixture can reach)
      for (let round = 0; genes.length < S.size && round < 64; round++) {
        for (const g of this.supercube(S.size, this.body.step, round)) add(this.space.of(g));
        this.body.sobolDrawn++;
      }
      await this.call('screen', 'c', genes);
      this.save();
    }
    this.advance('rung1');
  }

  private async rung1() {
    if (this.body.step === 0) {
      const pts = [...this.archive.values()];
      const ids = this.promote(pts, this.spec.schedule.rung1.centres, this.paretoOrder(pts));

      await this.rung('rung1', ids, this.spec.schedule.rung1.n);
    }
    this.advance('nsga');
  }

  private initIslands() {
    const N = this.spec.schedule.nsga;
    const order: string[] = [];
    const add = (id: string) => {
      if (!order.includes(id)) order.push(id);
    };

    for (const f of this.fitsOf('rung1').sort(fitOrder)) add(f.id);
    for (const p of this.paretoOrder([...this.archive.values()])) {
      if (order.length >= N.islands * N.population) break;
      add(p.id);
    }

    const islands: string[][] = Array.from({ length: N.islands }, () => []);

    order.slice(0, N.islands * N.population).forEach((id, j) => islands[j % N.islands]!.push(id));
    this.body.islands = islands;
  }

  private ranked(ids: readonly string[]): Ranked<Scored>[] {
    return selectSurvivors(
      ids.map((id) => this.scored(this.centre(id))),
      ids.length
    );
  }

  private children(): number[][] {
    const N = this.spec.schedule.nsga;
    const d = this.space.domain;
    const rate = 1 / this.space.genes.length;
    const all: number[][] = [];
    const born = new Set<string>();

    for (const isl of this.body.islands) {
      const ranked = this.ranked(isl);

      for (let k = 0; k < N.population; k++) {
        let child: Genome | null = null;

        for (let t = 0; t < 16; t++) {
          if (ranked.length === 0) child = this.space.of(samplePoolGenes(d, this.rng));
          else {
            const a = tournament(ranked, this.rng).member.genome;
            const b = tournament(ranked, this.rng).member.genome;
            const x = this.rng.next() < 0.9 ? crossoverPoolGenes(d, a, b, this.rng) : [...a];

            child = this.space.of(mutatePoolGenes(d, x, this.rng, rate));
          }
          if (!this.archive.has(child.id) && !born.has(child.id)) break;
        }
        born.add(child!.id);
        all.push(child!.genes);
      }
    }
    return all;
  }

  private async nsga() {
    const N = this.spec.schedule.nsga;

    if (this.body.generation === 0 && this.body.islands.length === 0) {
      this.initIslands();
      this.save();
    }
    while (this.body.generation < N.generations) {
      let kids: number[][];

      if (this.body.pending) {
        kids = this.body.pending.genes; // the interrupted generation: identical children, re-submitted
        await this.runPending();
      } else {
        kids = this.children();
        await this.call('nsga', 'c', kids);
      }
      // survivors per island from its parents ∪ its own children (the call's island slice)
      this.body.islands = this.body.islands.map((isl, i) => {
        const mine = kids.slice(i * N.population, (i + 1) * N.population).map((g) => this.space.of(g).id);
        const pool = [...new Set([...isl, ...mine])];

        return selectSurvivors(
          pool.map((id) => this.scored(this.centre(id))),
          N.population
        ).map((r) => r.member.id);
      });
      this.body.generation++;
      if (this.body.generation % 5 === 0 && this.body.generation < N.generations) this.migrate();
      this.save();
    }
    this.advance('rung2');
  }

  private migrate() {
    const k = 4;
    const best = this.body.islands.map((isl) => isl.slice(0, k));

    this.body.islands = this.body.islands.map((isl, i) => {
      const inc = best[(i + this.body.islands.length - 1) % this.body.islands.length]!.filter((id) => !isl.includes(id));

      return [...isl.slice(0, isl.length - inc.length), ...inc];
    });
  }

  private async rung2() {
    if (this.body.step === 0) {
      const pts = [...this.archive.values()];
      const ids = this.promote(pts, this.spec.schedule.rung2.centres, this.paretoOrder(pts));

      await this.rung('rung2', ids, this.spec.schedule.rung2.n);
    }
    this.advance('rung3');
  }

  private async rung3() {
    if (this.body.step === 0) {
      const f2 = this.fitsOf('rung2');
      const ids = this.promote(
        f2.map((f) => f.centre),
        this.spec.schedule.rung3.centres,
        [...f2].sort(fitOrder).map((f) => f.centre)
      );

      await this.rung('rung3', ids, this.spec.schedule.rung3.n);
    }
    this.advance('refine');
  }

  // every ±1 move of an active ordinal gene and every other level of a categorical gene (canonical, distinct)
  movesOf(g: Genome, cap: number): number[][] {
    const act = this.space.active(g.genes);
    const seen = new Set<string>([g.id]);
    const out: number[][] = [];
    const push = (x: number[]) => {
      const c = this.space.of(x);

      if (seen.has(c.id) || out.length >= cap) return;
      seen.add(c.id);
      out.push(c.genes);
    };

    this.space.genes.forEach((x, i) => {
      if (x.kind !== 'ordinal' || x.levels < 2 || !act[i]) return;
      for (const k of [-1, 1]) {
        const v = g.genes[i]! + k;

        if (v >= 0 && v < x.levels) push(g.genes.map((y, j) => (j === i ? v : y)));
      }
    });
    this.space.genes.forEach((x, i) => {
      if (x.kind !== 'categorical' || x.levels < 2) return;
      for (let v = 0; v < x.levels; v++) if (v !== g.genes[i]) push(g.genes.map((y, j) => (j === i ? v : y)));
    });
    return out;
  }

  private async refine() {
    const R = this.spec.schedule.refine;

    if (this.body.refineStarts.length === 0) {
      const f3 = this.fitsOf('rung3').sort(fitOrder);

      this.body.refineStarts = f3.slice(0, R.starts).map((f) => f.id);
      this.body.refineMoves = this.body.refineStarts.map((id) =>
        this.movesOf(this.space.of(this.centre(id).genes), R.moves).map(keyOf)
      );
      this.save();
    }

    const per = R.calls / Math.max(1, R.starts); // calls per start (2)
    const chunks: number[][][] = [];

    this.body.refineMoves.forEach((ms) => {
      const size = Math.ceil(ms.length / per);

      for (let c = 0; c < per; c++)
        chunks.push(ms.slice(c * size, (c + 1) * size).map((k) => k.split(',').map(Number)));
    });
    if (this.body.pending) {
      await this.runPending();
      this.save();
    }
    while (this.body.step < chunks.length) {
      const genes = chunks[this.body.step]!;

      if (genes.length) await this.call('refine', 'c', genes);
      else this.body.step++;
      this.save();
    }
    this.advance('select');
  }

  private shortlistIds(): { ids: string[]; profit: Set<string> } {
    const K = this.spec.schedule.shortlist;
    const fits = new Map<string, Fit>();

    for (const rung of ['rung1', 'rung2', 'rung3'] as const) for (const f of this.fitsOf(rung)) fits.set(f.id, f); // highest rung wins
    const profit = [...this.archive.values()]
      .filter((p) => p.plausible)
      .sort(centreOrder)
      .slice(0, K.profitSlots)
      .map((p) => p.id);
    const out = [...profit];
    const sigs = new Set(profit.map((id) => this.centre(id).signature));
    const ordered = [...fits.values()].sort(fitOrder);

    for (const pass of [0, 1])
      for (const f of ordered) {
        if (out.length >= K.size) break;
        if (out.includes(f.id)) continue;
        if (pass === 0 && sigs.has(f.centre.signature)) continue;
        out.push(f.id);
        sigs.add(f.centre.signature);
      }
    return { ids: out, profit: new Set(profit) };
  }

  private async select() {
    const S = this.spec.schedule.selection;

    if (this.body.shortlist.length === 0) {
      this.body.shortlist = this.shortlistIds().ids;
      this.save();
    }
    if (this.body.step === 0) {
      const seeds = this.spec.selectionSeeds.slice(0, S.families);
      const res = await this.family('select', this.body.shortlist, seeds, S.n);

      this.body.selection = res.map((r) => ({ ...r, dropped: r.drawn - r.unique }));
    }
    this.advance('done');
  }

  // ----- run -----
  async run(): Promise<SearchResult> {
    const resumed = this.open();

    if (resumed) this.log(`${this.spec.job}: resumed at ${this.body.stage} step ${this.body.step}`);
    // a pending call of a non-NSGA stage is re-submitted by that stage itself (its items are in the state)
    for (;;) {
      const s = this.body.stage;

      if (s === 'done') break;
      if (this.body.pending && s !== 'nsga' && s !== 'refine') {
        await this.runPending();
        this.save();
        if (s === 'rung1' || s === 'rung2' || s === 'rung3') await this.finishRung(s);
        if (s === 'select') await this.finishSelect();
        continue;
      }
      if (s === 'screen') await this.screen();
      else if (s === 'rung1') await this.rung1();
      else if (s === 'nsga') await this.nsga();
      else if (s === 'rung2') await this.rung2();
      else if (s === 'rung3') await this.rung3();
      else if (s === 'refine') await this.refine();
      else if (s === 'select') await this.select();
    }
    this.journal.close();
    return this.result();
  }

  // a rung whose call completed before the crash but whose fits were not saved: recompute from the archive (the same
  // families, the same draws: deterministic)
  private async finishRung(rung: 'rung1' | 'rung2' | 'rung3') {
    const ids = this.body.promoted[rung]!;
    const n = this.spec.schedule[rung].n;
    const units = unitsOf(this.sub(rung), n);

    this.body.fits[rung] = ids.map((id) => {
      const f = familyOf(this.space, this.space.of(this.centre(id).genes), units);
      const draws = f.draws.map((g) => this.draws.get(g.id)!);

      return this.lite(fitOf(rung, this.centre(id), nbOf(draws)));
    });
    this.advance(rung === 'rung1' ? 'nsga' : rung === 'rung2' ? 'rung3' : 'refine');
  }

  private async finishSelect() {
    const S = this.spec.schedule.selection;
    const units = this.spec.selectionSeeds.slice(0, S.families).map((s) => unitsOf(s, S.n));

    this.body.selection = this.body.shortlist.map((id) => {
      const fams = units.map((u) => familyOf(this.space, this.space.of(this.centre(id).genes), u));
      const draws = pooled(fams).map((g) => this.draws.get(g.id)!);
      const drawn = fams.reduce((a, f) => a + f.drawn, 0);

      return { id, nb: nbOf(draws), drawn, unique: draws.length, dropped: drawn - draws.length };
    });
    this.advance('done');
  }

  private result(): SearchResult {
    const sl = this.shortlistIds();
    const fits = new Map<string, FitLite & { rung: string }>();

    for (const rung of ['rung1', 'rung2', 'rung3'] as const)
      for (const f of this.body.fits[rung] ?? []) fits.set(f.id, { ...f, rung });

    const ranked = this.body.selection
      .map((s) => ({ s, c: this.centre(s.id) }))
      .sort(
        (a, b) =>
          b.s.nb.robust - a.s.nb.robust ||
          b.c.net - a.c.net ||
          (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0)
      );
    const groups = new Map<string, number>();

    for (const p of this.archive.values()) groups.set(p.signature, (groups.get(p.signature) ?? 0) + 1);

    const req = this.body.requested as Record<string, number>;
    const core = ['screen', 'rung1', 'nsga', 'rung2', 'rung3', 'refine'].reduce((a, k) => a + (req[k] ?? 0), 0);

    return {
      job: this.spec.job,
      requested: { ...req },
      calls: { ...(this.body.calls as Record<string, number>) },
      dropped: { ...(this.body.dropped as Record<string, number>) },
      core,
      shortlist: ranked.map(({ s, c }, i) => {
        const f = fits.get(c.id);

        return {
          rank: i + 1,
          id: c.id,
          genes: c.genes,
          cand: this.space.of(c.genes).cand,
          centre: c,
          selection: s.nb,
          provisional: f ? { rung: f.rung, robust: f.nb.robust } : null,
          activeInputs: this.space.activeInputs(c.genes),
          profitSlot: sl.profit.has(c.id)
        };
      }),
      coverage: {
        centres: this.archive.size,
        neighbours: this.draws.size,
        distinctIds: new Set([...this.archive.keys(), ...this.draws.keys()]).size,
        plausible: [...this.archive.values()].filter((p) => p.plausible).length,
        behaviouralGroups: groups.size,
        largestGroup: Math.max(0, ...groups.values())
      }
    };
  }
}
