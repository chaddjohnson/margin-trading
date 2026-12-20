// MSD1-A05A one confirmation job = (composition, cutoff) (PROTOCOL.md §7.2, §8.3–§8.5, §9.2, §9.4; brief 2026-12-19 §5).
// On the cutoff's own door (which also holds the previous fold's slice):
//   pooled        the confirmation list (≤ 10, plain protected) — per centre 394 requested: detail centre, centre, the
//                 eight stresses, 3 × 128 confirmation draws (the matrix's confirmation seeds; never used for ranking)
//                 → evidence → Q1–Q6 (select.ts) → the primary (A1: robust order recomputed over the qualified)
//   supplementary within-arm leaders absent from the pooled ten (report-only, segregated records; 394 each)
//   previous      the previous fold's forward-slice rows (composition primary + the three arm primaries, legacy and
//                 flat start, boundary = the previous cutoff close) and the §5.9 next-slice neighbourhood (2 × 128
//                 around the previous composition primary; seeds derived under the confirmation job: ER-11)
//   causal        §2.6 reruns of THIS cutoff's composition primary: each book disabled, the top pool-level episode
//                 blacked out (size + 1). The top episode comes from the primary's own pooled detail rows (ER-18: the
//                 pooled centre's detail call is the same item; no separate detail call, so size + 1 is never exceeded)
// Each step is one call, checkpointed (state.ts) together with every value a later step needs (the previous fold's
// slice rows, each centre's top episode); a resumed job re-submits the pending call unchanged and never repeats a
// completed call (review 2: the causal-detail and slice calls were repeated after a crash).
import type { PoolCandidate, PoolEvalOptions } from '../d1-pools/config.ts';
import type { PoolItem } from '../gpu-backend/lab.ts';
import { deriveSeed } from '../optimizer/rng.ts';
import { C0, LIMITS, NS, type Schedule, STRESSES, Q5_STRESS, type Arm, hexOf } from './context.ts';
import type { Space } from './domain.ts';
import type { Evaluator } from './evaluator.ts';
import { type Nb, type Point, type Rec, nbOf, pointOf } from './fitness.ts';
import { familyOf, pooled, unitsOf } from './instrument.ts';
import { type Evidence, type Ranked, type Verdict, armLeaderReport, primary, qualify } from './select.ts';
import { Journal, readState, writeState } from './state.ts';

export interface ConfirmCentre extends Ranked {
  cand: PoolCandidate;
  genes: number[]; // in its arm's domain
  searchRow: Pick<Point, 'net' | 'dd' | 'pl' | 'bd' | 'signature'>;
}

export interface PreviousFold {
  boundary: string;
  sliceFirst: string;
  rows: { role: 'composition' | Arm; cand: PoolCandidate | null }[];
  nbhdCentre: { cand: PoolCandidate; genes: number[]; arm: Arm } | null;
}

export interface ConfirmSpec {
  job: string;
  seed: number[]; // the job's first confirmation seed (labels for derived streams)
  confirmationSeeds: [number[], number[], number[]];
  schedule: Schedule;
  identity: string;
  books: string[];
  ranked: Ranked[]; // the composition's selection-ranked centres of the three arms (the arms' own tens)
  pooled: ConfirmCentre[];
  supplementary: ConfirmCentre[];
  previous: PreviousFold | null;
  spaces: Record<Arm, Space>;
}

export interface CentreOutcome {
  id: string;
  arm: Arm;
  requested: number;
  evidence: Evidence;
  verdict: Verdict;
  stresses: { name: string; net: number; dd: number; pl: number; bd: number; pass: boolean }[];
  confirm: Nb & { drawn: number; unique: number };
  detail: { identity: boolean; hash: string; checks: Record<string, boolean> };
}

interface Body {
  done: string[]; // completed step names
  pooled: Record<string, CentreOutcome>;
  supplementary: Record<string, CentreOutcome>;
  previous: { rows: unknown[]; nbhd: (Nb & { drawn: number; unique: number }) | null } | null;
  primary: string | null;
  causal: { variant: string; net: number; dd: number; lots: number; error: string | null; analytic?: string }[] | null;
  requested: Record<string, number>;
  pending: { step: string; items: PoolItem[] } | null;
  episodes: Record<string, { first: string; last: string; net: number } | null>; // per confirmed centre (ER-18)
}

const envPass = (p: Point) =>
  !p.error && p.dd <= LIMITS.markedDd && p.pl <= LIMITS.principalLoss && p.bd <= LIMITS.bankedDd;
const eq = (a: number, b: number) => a === b || Math.abs(a - b) < 1e-9;

export class Confirmation {
  private body!: Body;
  private dates: readonly string[] = [];
  private readonly journal: Journal<{ step: string; n: number }>;

  constructor(
    readonly spec: ConfirmSpec,
    readonly ev: Evaluator,
    readonly stateFile: string,
    journalFile: string,
    readonly log: (s: string) => void = () => undefined
  ) {
    this.journal = new Journal(journalFile);
  }

  private sub(...labels: (string | number)[]) {
    return deriveSeed(NS, hexOf(this.spec.seed), ...labels);
  }

  private save() {
    writeState(this.stateFile, this.spec.job, this.spec.identity, this.journal, this.body);
  }

  private async call(step: string, items: PoolItem[]): Promise<Rec[]> {
    // a pending call is always the next one the control flow reaches; any other step means the checkpoint and the
    // flow disagree (integrity: never overwrite a pending call, which would re-submit a different set of items)
    if (this.body.pending && this.body.pending.step !== step)
      throw new Error(`${this.spec.job}: integrity: the checkpoint's pending call ${this.body.pending.step} is not the flow's ${step}`);
    if (!this.body.pending) {
      this.body.pending = { step, items };
      this.save();
    }

    const recs = await this.ev.eval(this.body.pending.items, step.split(':')[0]!);

    this.body.requested[step.split(':')[0]!] =
      (this.body.requested[step.split(':')[0]!] ?? 0) + this.body.pending.items.length;
    this.journal.append({ step, n: this.body.pending.items.length });
    this.body.pending = null;
    return recs;
  }

  private finish(step: string) {
    this.body.done.push(step);
    this.save();
  }

  // the 394 of one centre: detail centre, centre, 8 stresses, 3 × 128 confirmation draws
  private async centre(c: ConfirmCentre, kind: 'pooled' | 'supplementary'): Promise<CentreOutcome> {
    const space = this.spec.spaces[c.arm];
    const g = space.of(c.genes);

    if (g.id !== c.id) throw new Error(`${this.spec.job}: centre ${c.id} does not re-encode to its identity (${g.id})`);

    const S = this.spec.schedule.confirmation;
    const fams = this.spec.confirmationSeeds.slice(0, S.families).map((s) => familyOf(space, g, unitsOf(s, S.n)));
    const draws = pooled(fams);
    const items: PoolItem[] = [
      { pool: c.cand, options: {}, detail: true, risk: true },
      { pool: c.cand, options: {}, risk: true },
      ...STRESSES.map((s) => ({ pool: c.cand, options: { friction: s.friction } as PoolEvalOptions, risk: true })),
      ...draws.map((d) => ({ pool: d.cand, options: {}, risk: true }))
    ];
    const recs = await this.call(`${kind}:${c.id}`, items);
    const detail = recs[0]! as Rec & { risk?: { rows?: { entry: string; exit: string | null; net: number }[] } };

    // ER-18: the centre's top pool-level episode from its own detail rows (used by the causal reruns if it is primary)
    this.body.episodes[c.id] = Confirmation.topEpisode(detail.risk?.rows ?? [], this.dates);
    const centre = pointOf(g, recs[1]!);
    const dPoint = pointOf(g, detail);
    const stresses = STRESSES.map((s, i) => {
      const p = pointOf(g, recs[2 + i]!);

      return { name: s.name, net: p.net, dd: p.dd, pl: p.pl, bd: p.bd, pass: envPass(p) };
    });
    const dps = draws.map((d, i) => pointOf(d, recs[10 + i]!));
    const nb = nbOf(dps);
    const checks = {
      detailEqualsCentre:
        eq(dPoint.net, centre.net) && eq(dPoint.dd, centre.dd) && eq(dPoint.pl, centre.pl) && eq(dPoint.bd, centre.bd),
      centreEqualsSearchRow:
        eq(centre.net, c.searchRow.net) &&
        eq(centre.dd, c.searchRow.dd) &&
        eq(centre.pl, c.searchRow.pl) &&
        eq(centre.bd, c.searchRow.bd) &&
        centre.signature === c.searchRow.signature,
      noError: !centre.error && !dPoint.error
    };
    const identity = Object.values(checks).every(Boolean);
    const s10 = stresses.find((s) => s.name === Q5_STRESS)!;
    const evidence: Evidence = {
      centre: { net: centre.net, markedDd: centre.dd, principalLoss: centre.pl, bankedDd: centre.bd },
      confirm: { p90MarkedDd: nb.p90Dd, p90PrincipalLoss: nb.p90Pl, p90BankedDd: nb.p90Bd, p10Net: nb.p10 },
      stress10: { net: s10.net, pass: s10.pass },
      fundedBooks: centre.funded,
      books: centre.books,
      detailIdentity: identity
    };

    return {
      id: c.id,
      arm: c.arm,
      requested: items.length,
      evidence,
      verdict: qualify(evidence),
      stresses,
      confirm: { ...nb, drawn: fams.reduce((a, f) => a + f.drawn, 0), unique: draws.length },
      detail: { identity, hash: JSON.stringify([dPoint.net, dPoint.dd, dPoint.signature]), checks }
    };
  }

  private async previousFold() {
    const P = this.spec.previous!;

    if (!this.body.done.includes('previous:slices')) {
      this.body.previous = { rows: await this.sliceRows(P), nbhd: null };
      this.finish('previous:slices'); // the rows are durable before the neighbourhood call
    }
    if (P.nbhdCentre && !this.body.done.includes('previous:nbhd')) {
      this.body.previous = { rows: this.body.previous!.rows, nbhd: await this.nextSliceNbhd(P) };
      this.finish('previous:nbhd');
    }
  }

  private async sliceRows(P: PreviousFold) {
    const items: PoolItem[] = [];
    const tags: { role: string; mode: 'legacy' | 'flat' }[] = [];

    for (const r of P.rows)
      if (r.cand)
        for (const mode of ['legacy', 'flat'] as const) {
          items.push({
            pool: r.cand,
            options: { boundaries: [P.boundary], ...(mode === 'flat' ? { fundFrom: P.sliceFirst } : {}) },
            detail: true,
            risk: true
          });
          tags.push({ role: r.role, mode });
        }

    const recs = items.length ? await this.call('slices', items) : [];

    return recs.map((r, i) => ({
      ...tags[i],
      id: r.id,
      error: r.error ?? null,
      period: r.periods?.[0] ?? null,
      net: r.net,
      dd: r.dd,
      envelope: r.envelope ?? null
    })) as unknown[];
  }

  private async nextSliceNbhd(P: PreviousFold): Promise<Nb & { drawn: number; unique: number }> {
    const space = this.spec.spaces[P.nbhdCentre!.arm];
    const g = space.of(P.nbhdCentre!.genes);
    const N = this.spec.schedule.nbhd;
    const fams = Array.from({ length: N.families }, (_v, k) => familyOf(space, g, unitsOf(this.sub('nbhd', k + 1), N.n)));
    const draws = pooled(fams);
    const recs2 = await this.call(
      'nbhd',
      draws.map((d) => ({ pool: d.cand, options: { boundaries: [P.boundary] }, risk: true }))
    );
    // the §5.9 exposure: the SLICE net of every neighbour (the period after the boundary), failed at −C0
    const slice = recs2.map((r, i) => {
      const p = pointOf(draws[i]!, r);

      return { ...p, net: r.error ? -C0 : (r.periods?.[0]?.after ?? -C0), dd: r.error ? C0 : (r.periods?.[0]?.dd ?? C0) };
    });

    return { ...nbOf(slice), drawn: fams.reduce((a, f) => a + f.drawn, 0), unique: draws.length };
  }

  // the top pool-level episode (src/vg-d1-growth-joint/evaluate.ts episodesOf on the detail lot rows: lots sorted by
  // entry, a new episode after a gap of > 10 sessions) → its first and last session dates
  static topEpisode(rows: readonly { entry: string; exit: string | null; net: number }[], dates: readonly string[]) {
    const idx = (d: string | null) => (d === null ? dates.length - 1 : dates.indexOf(d));
    const lots = [...rows].sort((a, b) => (a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0));
    const eps: { first: number; last: number; net: number }[] = [];
    let lastExit = -Infinity;

    for (const l of lots) {
      const s = idx(l.entry);
      const e = idx(l.exit);

      if (!eps.length || s - lastExit > 10) eps.push({ first: s, last: e, net: 0 });

      const x = eps.at(-1)!;

      x.net += l.net;
      x.last = Math.max(x.last, e);
      lastExit = Math.max(lastExit, e);
    }

    const top = [...eps].sort((a, b) => b.net - a.net || a.first - b.first)[0];

    return top && top.net > 0 ? { first: dates[top.first]!, last: dates[top.last]!, net: top.net } : null;
  }

  private async causal(dates: readonly string[]) {
    const p = this.spec.pooled.find((c) => c.id === this.body.primary)!;

    if (!(p.id in this.body.episodes))
      throw new Error(`${this.spec.job}: integrity: the primary ${p.id} has no recorded detail episode (ER-18)`);
    void dates;
    const top = this.body.episodes[p.id] ?? null;
    // ER-12: a disabled book's own emergency policy and hold cap are removed with it (they cannot act on a book that
    // never runs; the evaluator refuses a policy without its book) — the other books' policies are unchanged
    const without = (b: string): PoolCandidate => {
      const id = `D1:${b}`;
      const strip = <T extends { books: Record<string, unknown> }>(x: T | null | undefined): T | null => {
        if (!x || !(id in x.books)) return x ?? null;

        const books = Object.fromEntries(Object.entries(x.books).filter(([k]) => k !== id));

        return Object.keys(books).length ? ({ ...x, books } as T) : null;
      };

      return { ...p.cand, emergency: strip(p.cand.emergency), cap: strip(p.cand.cap) };
    };
    // ER-16: removing the only book of a one-book composition leaves the empty composition (cash only): its outcome is
    // known exactly (net 0, drawdown 0, no lots) and is recorded analytically, never dispatched (the evaluator refuses a
    // pool without an enabled book); the plan's size + 1 pricing stays an upper bound
    const analytic =
      this.spec.books.length === 1
        ? [{ variant: `without ${this.spec.books[0]}`, net: 0, dd: 0, lots: 0, error: null, analytic: 'empty composition: cash only, not evaluated (ER-16)' }]
        : [];
    const variants: { variant: string; cand: PoolCandidate; options: PoolEvalOptions }[] = [
      ...(this.spec.books.length === 1 ? [] : this.spec.books).map((b) => ({
        variant: `without ${b}`,
        cand: without(b),
        options: { enabled: { [`D1:${b}`]: false } }
      })),
      ...(top
        ? [
            {
              variant: `top episode ${top.first}…${top.last} blacked out`,
              cand: p.cand,
              options: { blackouts: [{ first: top.first, last: top.last }] }
            }
          ]
        : [])
    ];
    const recs = variants.length
      ? await this.call(
          'causal',
          variants.map((v) => ({ pool: v.cand, options: v.options, risk: true }))
        )
      : [];

    this.body.causal = [
      ...analytic,
      ...recs.map((r, i) => ({
        variant: variants[i]!.variant,
        net: r.net,
        dd: r.dd,
        lots: r.lots,
        error: r.error ?? null
      }))
    ];
  }

  async run(dates: readonly string[]) {
    const env = readState<Body>(this.stateFile, this.spec.job, this.spec.identity);

    this.journal.open(env ? env.journal : null);
    this.dates = dates;
    this.body = env?.body ?? {
      done: [],
      pooled: {},
      supplementary: {},
      previous: null,
      primary: null,
      causal: null,
      requested: {},
      pending: null,
      episodes: {}
    };
    for (const c of this.spec.pooled)
      if (!this.body.done.includes(`pooled:${c.id}`)) {
        this.body.pooled[c.id] = await this.centre(c, 'pooled');
        this.finish(`pooled:${c.id}`);
      }
    // the pooled result is fixed HERE, before any supplementary record exists (brief §5: no influence)
    if (!this.body.done.includes('primary')) {
      const verdicts = Object.fromEntries(Object.values(this.body.pooled).map((o) => [o.id, o.verdict]));

      this.body.primary = primary(this.spec.pooled, verdicts).primary?.id ?? null;
      this.finish('primary');
    }
    for (const c of this.spec.supplementary)
      if (!this.body.done.includes(`supplementary:${c.id}`)) {
        this.body.supplementary[c.id] = await this.centre(c, 'supplementary');
        this.finish(`supplementary:${c.id}`);
      }
    if (this.spec.previous && !this.body.done.includes('previous')) {
      await this.previousFold();
      this.finish('previous');
    }
    if (this.body.primary && !this.body.done.includes('causal')) {
      await this.causal(dates);
      this.finish('causal');
    }
    this.journal.close();
    return this.result();
  }

  private result() {
    const verdicts = Object.fromEntries(Object.values(this.body.pooled).map((o) => [o.id, o.verdict]));
    const supV = Object.fromEntries(
      this.spec.supplementary.map((c) => [c.id, this.body.supplementary[c.id]?.verdict ?? null])
    );
    return {
      job: this.spec.job,
      requested: { ...this.body.requested },
      pooled: this.spec.pooled.map((c) => this.body.pooled[c.id]!),
      primary: this.body.primary,
      abstained: this.body.primary === null,
      supplementary: {
        reportOnly: true,
        outcomes: this.spec.supplementary.map((c) => this.body.supplementary[c.id]!),
        armLeaders: armLeaderReport(this.spec.ranked, this.spec.pooled, verdicts, supV),
        pooledPrimaryRecomputed: primary(this.spec.pooled, verdicts).primary?.id ?? null
      },
      previous: this.body.previous,
      causal: this.body.causal
    };
  }
}
