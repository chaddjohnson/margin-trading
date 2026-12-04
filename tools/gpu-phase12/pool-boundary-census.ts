// gpu-phase12 (PROTOCOL.md gate PB): the census of the one-ulp boundary POOL doors (src/gpu-phase12/poolBoundary.ts) on the
// CPU reference — tools/gpu-phase12/boundary-census.ts (Phase 11's EM2, with its amendment A2's identification of a
// position by entry session, ENTRY BAR and raw fill) for D1-only pools of N books: for every planted minute low (exactly
// L_e, one ulp above, one ulp below) of every book, what that book's emergency stop did at that bar — an 'at' or 'below'
// low must have the position out by the target minute, with an emergency trigger at the target filling at exactly L_e
// under the `stop` fill; an 'above' low must not trigger by itself. Every book of every pool carries its own policy, so
// the census also shows that each book's level, trigger and restriction are its own (no leakage across books). The GPU
// equality on the same doors is pool-parity.ts --pool-boundary (gate PA).
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase12/pool-boundary-census.ts \
//     --seeds 0,1,2,3 --sizes 3,4,5 --out research/gpu-phase12/results/boundary/pool-census.json
import path from 'node:path';
import type { EmergencyVBook } from '../../src/d1-gdx-emergency-protection/book.ts';
import { POOL_BOUNDARY_SUBJECTS, poolBoundaryLabel, poolBoundaryPlan } from '../../src/gpu-phase12/poolBoundary.ts';
import { randomPoolSubjects } from '../../src/gpu-phase12/poolSubjects.ts';
import { poolFixtureDoor } from '../../src/gpu-phase12/fixtures.ts';
import { repoRoot, writeJson } from '../../src/gpu-phase12/context.ts';
import { runPoolCandidate } from '../../src/d1-pools/evaluate.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

assertNonOfficialCpuRun('gpu-phase12 pool boundary census');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const seeds = opt('seeds', '0,1,2,3').split(',').map(Number);
const sizes = opt('sizes', '3,4,5').split(',').map(Number);
const out = opt('out', 'research/gpu-phase12/results/boundary/pool-census.json');
const rows: Record<string, unknown>[] = [];
const totals = { targets: 0, at: 0, above: 0, below: 0, triggeredAtTarget: 0, exactLevelFills: 0, aboveHeld: 0, aboveTriggeredByTarget: 0, preempted: 0, changed: 0, bad: 0 };
const perBookSlot: Record<string, number> = {};

for (const n of sizes)
  for (const seed of seeds) {
    const plan = poolBoundaryPlan(seed, n);
    const base = poolFixtureDoor(seed, { n, sessions: 420 });
    const t = topologyOf(base.symbols);
    const subjects = new Map(randomPoolSubjects(t, POOL_BOUNDARY_SUBJECTS, poolBoundaryLabel(seed, n), 'all').map((s) => [s.key, s]));
    const baseEntryBar = new Map<string, Map<string, number>>();
    const entryBarOf = (subject: string, book: string, trade: number) => {
      if (!baseEntryBar.has(subject)) {
        const x = runPoolCandidate(base, subjects.get(subject)!.cand, {}, false, false, { cache: false });
        const m = new Map<string, number>();

        for (const b of x.books) for (const y of b.trades) m.set(`${b.book}|${y.id}`, y.eK);
        baseEntryBar.set(subject, m);
      }
      return baseEntryBar.get(subject)!.get(`${book}|${trade}`)!;
    };
    const runs = new Map<string, ReturnType<typeof runPoolCandidate>>();

    for (const tg of plan.targets) {
      if (!runs.has(tg.subject)) runs.set(tg.subject, runPoolCandidate(plan.door, subjects.get(tg.subject)!.cand, {}, false, false, { cache: false }));

      const x = runs.get(tg.subject)!;
      const vb = x.books.find((b) => b.book === tg.book) as unknown as EmergencyVBook;
      const ds = plan.door.sym[tg.book.slice(3)]!.ds;
      const barT = ds.bTime[ds.sBarStart[tg.session]! + tg.bar]!;
      const date = plan.door.dates[tg.session]!;
      const eK = entryBarOf(tg.subject, tg.book, tg.trade);
      const v = vb.trades.find((y) => y.eS === tg.eS && y.eK === eK && y.eRaw === tg.eRaw);
      const trig = v ? (vb.em.trades.find((y) => y.trade === v.id)?.trigger ?? null) : null;
      const atTarget = !!trig && trig.session === date && trig.kind === 'low' && trig.triggerT === barT;
      const exit = v?.fills[0] ?? null;
      const exitedBefore = !!exit && (exit.s < tg.session || (exit.s === tg.session && exit.t < barT));
      let ok: boolean;
      let outcome: string;

      totals.targets++;
      totals[tg.variant]++;
      perBookSlot[`${n}:${t.books.findIndex((b) => b.id === tg.book)}`] = (perBookSlot[`${n}:${t.books.findIndex((b) => b.id === tg.book)}`] ?? 0) + 1;
      if (!v) {
        totals.changed++;
        ok = true;
        outcome = 'position moved by another planted low (not a check)';
      } else if (exitedBefore) {
        totals.preempted++;
        ok = true;
        outcome = 'exited before the target minute';
      } else if (tg.variant === 'above') {
        ok = !atTarget;
        outcome = atTarget ? 'EMERGENCY TRIGGER ONE ULP ABOVE THE LEVEL' : 'no emergency trigger at the target minute';
        if (atTarget) totals.aboveTriggeredByTarget++;
        else totals.aboveHeld++;
      } else {
        ok = !!exit && exit.s === tg.session && exit.t <= barT;
        outcome = !ok ? 'NO EXIT BY A LOW AT OR BELOW THE LEVEL' : atTarget ? 'emergency trigger at the target minute' : `exit by ${exit!.reason} at or before the target minute`;
        if (atTarget) totals.triggeredAtTarget++;
        if (atTarget && trig!.fillRaw === tg.level) totals.exactLevelFills++;
      }
      if (!ok) totals.bad++;
      rows.push({ size: n, seed, ...tg, eK, outcome, atTarget, fillRaw: trig?.fillRaw ?? null, ok });
    }
  }

const pass = totals.bad === 0 && totals.exactLevelFills > 0 && totals.aboveHeld > 0 && totals.triggeredAtTarget > 0;

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase12 one-ulp boundary census of the D1-only pool doors (CPU reference; the GPU equality is the pool parity campaign on the same doors)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  seeds,
  sizes,
  totals,
  perBookSlot,
  rows,
  pass
});
console.log(JSON.stringify({ totals, perBookSlot, pass }));
process.exitCode = pass ? 0 : 2;
