// The campaign's STAGE PLANNER (PROTOCOL_R2.md §7–§11, §13; the user's Assignment 3 brief §4.3, §5, §8): a pure function
// of the sealed records on disk (through a Probe) that names the next runnable steps of a cutoff, in the frozen order:
//
//   1  every unconditional track's broad base (T0 ×3)            [C24: and every unconditional track's informed base]
//   2  the main-phase broad round decisions k = 1, 2 and their jobs (T0 mirrored)        [C24: the informed rounds]
//   3  every unconditional track's refine-plan, then its refinement base
//   4  every unconditional track's qualification (main)
//   5  the T7V trigger (needs T0, T1, T1V qualified AND committed) — sealed, then COMMITTED before step 6
//   6  [trigger fired] T7V's broad base, the T7V-phase broad rounds (T7V r<k>, T0 matching m<k>), T7V's refine-plan and
//      refinement, [C24] T7V's informed base and informed rounds; T7V's qualification; T0's matching qualification iff
//      a matching round ran
//   7  the selection (needs every qualification and the trigger committed and the T7V work complete)
//   8  the next slice (C19 → D21, C21 → D23, C23 → D24), after the selection is COMMITTED
//   9  after C23's slice: the sequential verdict; C24 training needs it committed
//  10  C24: after the selection, the frozen catalog — the END of Assignment 3 (no validation step exists here)
// A cutoff's steps appear only after the previous fold is complete (its slice sealed and committed; C24: also the
// sequential verdict). `commit` lists sealed records that must be committed before the blocked step can run; `done` marks
// a cutoff whose last record (slice, or the catalog at C24) is sealed and committed.
import path from 'node:path';
import { type CutoffKey, cutoffKeys, resultsDir } from './context.ts';
import { maxRounds } from './budget.ts';
import type { RoundDecision, Phase, RoundStage } from './rounds.ts';
import { type TrackId, unconditionalTracks } from './tracks.ts';

export interface Step {
  id: string; // stable, e.g. "C19 search T1 broad base"
  evaluates: boolean; // a GPU job (guarded launch) or a record-only stage
  args: string[]; // main.ts arguments
  job?: string; // the job name (evaluating steps)
  record: string; // the sealed record it produces (repository-relative)
}

export interface Probe {
  sealed: (rel: string) => boolean;
  committed: (rel: string) => boolean;
  decision: (c: CutoffKey, stage: RoundStage, phase: Phase, k: number) => RoundDecision | null;
  triggerRun: (c: CutoffKey) => boolean | null; // null: no sealed trigger
}

const R = (p: string) => path.relative(path.resolve(resultsDir, '../../..'), path.join(resultsDir, p));
export const rec = {
  search: (job: string) => R(`search/${job}.json`),
  round: (c: CutoffKey, s: RoundStage, ph: Phase, k: number) => R(`rounds/${c}-${s}-${ph}-${k}.json`),
  refinePlan: (c: CutoffKey, t: TrackId) => R(`refine-plan/${c}-${t}.json`),
  qual: (c: CutoffKey, t: TrackId, part: 'main' | 'match' = 'main') =>
    R(`qualification/${part === 'main' ? `${c}-${t}` : `${c}-${t}-${part}`}.json`),
  trigger: (c: CutoffKey) => R(`t7v/${c}.json`),
  selection: (c: CutoffKey) => R(`selection/${c}.json`),
  slice: (c: CutoffKey) => R(`slices/${c}.json`),
  sequential: R('sequential.json'),
  catalog: path.relative(path.resolve(resultsDir, '../../..'), path.join(resultsDir, '..', 'FROZEN_CATALOG.json'))
};

const job = (c: CutoffKey, t: TrackId, kind: string, part: string) => `${c}-${t}-${kind}-${part}`;
const search = (c: CutoffKey, t: TrackId, kind: string, part: string): Step => ({
  id: `${c} search ${t} ${kind} ${part}`,
  evaluates: true,
  args: ['search', '--cutoff', c, '--track', t, '--kind', kind, '--part', part],
  job: job(c, t, kind, part),
  record: rec.search(job(c, t, kind, part))
});

// the rounds of a phase at (c, stage): the next decision to seal, or the pending jobs, or complete
export const roundProgress = (p: Probe, c: CutoffKey, stage: RoundStage, phase: Phase) => {
  const steps: Step[] = [];
  let k = 1;

  for (; k <= maxRounds; k++) {
    const d = p.decision(c, stage, phase, k);

    if (!d) {
      steps.push({
        id: `${c} round ${stage} ${phase} ${k}`,
        evaluates: false,
        args: ['round', '--cutoff', c, '--stage', stage, '--phase', phase, '--k', String(k)],
        record: rec.round(c, stage, phase, k)
      });
      return { steps, complete: false };
    }

    const pending = d.jobs.filter((j) => !p.sealed(rec.search(job(c, j.track, stage, j.part))));

    if (pending.length) return { steps: pending.map((j) => search(c, j.track, stage, j.part)), complete: false };
    if (!d.strata.some((s) => s.fired)) return { steps: [], complete: true };
  }
  return { steps: [], complete: true };
};

const kindsOf = (c: CutoffKey) => (c === 'C24' ? ['broad', 'refine', 'informed'] : ['broad', 'refine']);

// a track's searches (base, rounds, refinement) of a phase are complete
const trackSearches = (p: Probe, c: CutoffKey, t: TrackId, phase: Phase, steps: Step[]) => {
  let complete = true;
  const broadBase = p.sealed(rec.search(job(c, t, 'broad', 'base')));

  if (!broadBase) {
    steps.push(search(c, t, 'broad', 'base'));
    complete = false;
  }
  if (c === 'C24' && !p.sealed(rec.search(job(c, t, 'informed', 'base')))) {
    steps.push(search(c, t, 'informed', 'base'));
    complete = false;
  }
  return complete;
};

export const nextSteps = (
  p: Probe,
  c: CutoffKey
): { steps: Step[]; commit: string[]; blocked: string | null; done: boolean } => {
  const i = cutoffKeys.indexOf(c);
  const prev = i > 0 ? cutoffKeys[i - 1]! : null;
  const commit = new Set<string>();
  const needCommitted = (f: string) => {
    if (!p.sealed(f)) return false;
    if (!p.committed(f)) {
      commit.add(f);
      return false;
    }
    return true;
  };
  const out = (steps: Step[], blocked: string | null = null, done = false) => ({
    steps,
    commit: [...commit],
    blocked,
    done
  });

  // the previous fold must be complete (the door guard enforces it again)
  if (prev && !needCommitted(rec.slice(prev))) return out([], `${prev}'s slice is not sealed and committed`);
  if (c === 'C24' && !needCommitted(rec.sequential))
    return out([], 'the sequential verdict is not sealed and committed');

  const last = c === 'C24' ? rec.catalog : rec.slice(c);

  if (needCommitted(last)) return out([], null, true);

  const steps: Step[] = [];
  const U = unconditionalTracks;
  // 1. bases
  let basesDone = true;

  for (const t of U) basesDone = trackSearches(p, c, t, 'main', steps) && basesDone;

  // 2. main rounds per stage (each stage once its bases are sealed)
  const stages: RoundStage[] = c === 'C24' ? ['broad', 'informed'] : ['broad'];
  const roundsDone: Record<string, boolean> = {};

  for (const s of stages) {
    if (!U.every((t) => p.sealed(rec.search(job(c, t, s, 'base'))))) {
      roundsDone[s] = false;
      continue;
    }

    const r = roundProgress(p, c, s, 'main');

    steps.push(...r.steps);
    roundsDone[s] = r.complete;
  }

  // 3. refinement
  let refineDone = true;

  if (roundsDone.broad)
    for (const t of U) {
      if (!p.sealed(rec.refinePlan(c, t))) {
        steps.push({
          id: `${c} refine-plan ${t}`,
          evaluates: false,
          args: ['refine-plan', '--cutoff', c, '--track', t],
          record: rec.refinePlan(c, t)
        });
        refineDone = false;
      } else if (!p.sealed(rec.search(job(c, t, 'refine', 'base')))) {
        steps.push(search(c, t, 'refine', 'base'));
        refineDone = false;
      }
    }
  else refineDone = false;

  // 4. main qualification: a track qualifies once every round decision of its phase is complete and its own bases and
  // refinement are sealed (T0's mirrored rounds depend on every track, so the rounds gate all tracks alike)
  void basesDone;
  void refineDone;
  if (stages.every((s) => roundsDone[s]))
    for (const t of U)
      if (!p.sealed(rec.qual(c, t)) && kindsOf(c).every((k) => p.sealed(rec.search(job(c, t, k, 'base')))))
        steps.push({
          id: `${c} qualify ${t}`,
          evaluates: true,
          args: ['qualify', '--cutoff', c, '--track', t],
          job: `qualify-${c}-${t}`,
          record: rec.qual(c, t)
        });

  // 5. the trigger
  const triggerInputs = (['T0', 'T1', 'T1V'] as TrackId[]).map((t) => needCommitted(rec.qual(c, t))).every(Boolean);

  if (!p.sealed(rec.trigger(c))) {
    if (triggerInputs)
      steps.push({
        id: `${c} t7v-trigger`,
        evaluates: false,
        args: ['t7v-trigger', '--cutoff', c],
        record: rec.trigger(c)
      });
    return out(steps, steps.length ? null : 'waiting for the T0 / T1 / T1V qualification records to be committed');
  }
  if (!needCommitted(rec.trigger(c)))
    return out(steps, 'the T7V trigger record must be committed before any T7V work or the selection');

  // 6. the T7V phase
  const run = p.triggerRun(c);
  let t7vDone = true;

  if (run) {
    const t: TrackId = 'T7V';

    t7vDone = trackSearches(p, c, t, 't7v', steps) && t7vDone;

    const t7Rounds: Record<string, boolean> = {};

    for (const s of stages) {
      if (!p.sealed(rec.search(job(c, t, s, 'base')))) {
        t7Rounds[s] = false;
        continue;
      }

      const r = roundProgress(p, c, s, 't7v');

      steps.push(...r.steps);
      t7Rounds[s] = r.complete;
    }
    if (t7Rounds.broad) {
      if (!p.sealed(rec.refinePlan(c, t))) {
        steps.push({
          id: `${c} refine-plan ${t}`,
          evaluates: false,
          args: ['refine-plan', '--cutoff', c, '--track', t],
          record: rec.refinePlan(c, t)
        });
        t7vDone = false;
      } else if (!p.sealed(rec.search(job(c, t, 'refine', 'base')))) {
        steps.push(search(c, t, 'refine', 'base'));
        t7vDone = false;
      }
    } else t7vDone = false;
    if (!stages.every((s) => t7Rounds[s])) t7vDone = false;
    if (t7vDone) {
      if (!p.sealed(rec.qual(c, t))) {
        steps.push({
          id: `${c} qualify T7V`,
          evaluates: true,
          args: ['qualify', '--cutoff', c, '--track', 'T7V'],
          job: `qualify-${c}-T7V`,
          record: rec.qual(c, t)
        });
        t7vDone = false;
      } else if (!needCommitted(rec.qual(c, t))) t7vDone = false;

      const matching = stages.some((s) => [1, 2].some((k) => p.decision(c, s, 't7v', k)?.t0.runs));

      if (matching) {
        if (!p.sealed(rec.qual(c, 'T0', 'match'))) {
          if (needCommitted(rec.qual(c, 'T0')))
            steps.push({
              id: `${c} qualify T0 match`,
              evaluates: true,
              args: ['qualify', '--cutoff', c, '--track', 'T0', '--part', 'match'],
              job: `qualify-${c}-T0-match`,
              record: rec.qual(c, 'T0', 'match')
            });
          t7vDone = false;
        } else if (!needCommitted(rec.qual(c, 'T0', 'match'))) t7vDone = false;
      }
    }
  }

  // 7. the selection
  const quals = U.map((t) => needCommitted(rec.qual(c, t))).every(Boolean);

  if (!p.sealed(rec.selection(c))) {
    if (quals && t7vDone && run !== null)
      steps.push({ id: `${c} select`, evaluates: false, args: ['select', '--cutoff', c], record: rec.selection(c) });
    return out(steps);
  }
  if (!needCommitted(rec.selection(c)))
    return out(steps, 'the selection must be committed before the next slice or the catalog');

  // 8.–10.
  if (c === 'C24')
    return p.sealed(rec.catalog)
      ? out([], 'the frozen catalog must be committed')
      : out([{ id: 'catalog', evaluates: false, args: ['catalog'], record: rec.catalog }]);
  if (!p.sealed(rec.slice(c)))
    return out([
      { id: `${c} slice`, evaluates: true, args: ['slice', '--cutoff', c], job: `${c}-slice`, record: rec.slice(c) }
    ]);
  return out([], `the ${c} slice must be committed`);
};

// the sequential step (between C23's slice and C24's training)
export const sequentialStep = (p: Probe): Step | null =>
  p.sealed(rec.slice('C23')) && p.committed(rec.slice('C23')) && !p.sealed(rec.sequential)
    ? { id: 'sequential', evaluates: false, args: ['sequential'], record: rec.sequential }
    : null;
