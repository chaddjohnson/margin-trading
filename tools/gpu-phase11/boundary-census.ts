// gpu-phase11 (PROTOCOL.md §6 gate EM2): the census of the one-ulp boundary doors (src/gpu-phase11/boundary.ts) on the CPU
// reference — for every planted minute low (exactly L_e, one ulp above, one ulp below), what the emergency stop did at
// that bar: an 'at' or 'below' low must trigger there unless the position had already exited or an earlier minute of the
// session reached the level (then it is counted as pre-empted), with a fill at exactly L_e under the `stop` fill; an
// 'above' low must not trigger by itself. The GPU equality on the same doors is parity.ts --boundary (gate A1/EM2).
// Amendment A2: a target's position is identified on the boundary door by its entry session, ENTRY BAR and raw entry
// fill on the base fixture (the plan's run, repeated here); entry session and raw fill alone matched a different
// position whose entry another subject's planted low had moved to a later bar of the same session at the same raw
// price (seed 6, BOUNDARY-6:coarse:7, D1:VGT): such a target precedes that position's fill and is no check ('changed').
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase11/boundary-census.ts \
//     --seeds 0,1,2,3,4,5,6,7 --out research/gpu-phase11/results/boundary/census.json
import path from 'node:path';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import { runWithEmergency } from '../../src/d1-emergency/evaluate.ts';
import type { EmergencyVBook } from '../../src/d1-gdx-emergency-protection/book.ts';
import { boundaryLabel, boundaryPlan } from '../../src/gpu-phase11/boundary.ts';
import { emergencyOf, randomSubjects } from '../../src/gpu-phase11/subjects.ts';
import { BOUNDARY_SUBJECTS } from '../../src/gpu-phase11/boundary.ts';
import { repoRoot, writeJson } from '../../src/gpu-phase11/context.ts';
import { fixtureDoor } from '../../src/gpu-phase5/fixtures.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

assertNonOfficialCpuRun('gpu-phase11 boundary census');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const seeds = opt('seeds', '0,1,2,3,4,5,6,7').split(',').map(Number);
const out = opt('out', 'research/gpu-phase11/results/boundary/census.json');
const rows: Record<string, unknown>[] = [];
const totals = { targets: 0, at: 0, above: 0, below: 0, triggeredAtTarget: 0, exactLevelFills: 0, aboveHeld: 0, aboveTriggeredByTarget: 0, preempted: 0, changed: 0, bad: 0 };

for (const seed of seeds) {
  const plan = boundaryPlan(seed);
  const subjects = new Map(randomSubjects(BOUNDARY_SUBJECTS, boundaryLabel(seed)).map((s) => [s.key, s]));
  // the base fixture's positions (boundaryPlan's own run, sessions = its default 420): subject → book|trade → entry bar
  const base = fixtureDoor(seed, 420);
  const baseEntryBar = new Map<string, Map<string, number>>();
  const entryBarOf = (subject: string, book: string, trade: number) => {
    if (!baseEntryBar.has(subject)) {
      const s = subjects.get(subject)!;
      const x = runWithEmergency(base, s.quad, s.controls, emergencyOf('both', s.key, boundaryLabel(seed)), vOptions, false, false, { cache: false });
      const m = new Map<string, number>();

      for (const b of x.books) for (const y of b.trades) m.set(`${b.book}|${y.id}`, y.eK);
      baseEntryBar.set(subject, m);
    }
    return baseEntryBar.get(subject)!.get(`${book}|${trade}`)!;
  };

  for (const t of plan.targets) {
    const s = subjects.get(t.subject)!;
    const em = emergencyOf('both', s.key, boundaryLabel(seed))!;
    const x = runWithEmergency(plan.door, s.quad, s.controls, em, vOptions, false, false, { cache: false });
    const vb = x.books.find((b) => b.book === t.book) as unknown as EmergencyVBook;
    const ds = plan.door.sym[t.book === 'D1:GDX' ? 'GDX' : 'VGT'].ds;
    const barT = ds.bTime[ds.sBarStart[t.session]! + t.bar]!;
    // the same position on the boundary door: its entry session and raw fill (another planted low can move an entry)
    const eK = entryBarOf(t.subject, t.book, t.trade);
    const v = vb.trades.find((y) => y.eS === t.eS && y.eK === eK && y.eRaw === t.eRaw);
    const trig = v ? (vb.em.trades.find((y) => y.trade === v.id)?.trigger ?? null) : null;
    const atTarget = !!trig && trig.session === t.date && trig.kind === 'low' && trig.triggerT === barT;
    const exit = v?.fills[0] ?? null;
    const exitedBefore = !!exit && (exit.s < t.session || (exit.s === t.session && exit.t < barT));
    let ok: boolean;
    let outcome: string;

    totals.targets++;
    totals[t.variant]++;
    if (!v) {
      totals.changed++;
      ok = true;
      outcome = 'position moved by another planted low (not a check)';
    } else if (exitedBefore) {
      totals.preempted++;
      ok = true;
      outcome = 'exited before the target minute';
    } else if (t.variant === 'above') {
      // one ulp above the level: the emergency stop must not trigger at this low
      ok = !atTarget;
      outcome = atTarget ? 'EMERGENCY TRIGGER ONE ULP ABOVE THE LEVEL' : 'no emergency trigger at the target minute';
      if (atTarget) totals.aboveTriggeredByTarget++;
      else totals.aboveHeld++;
    } else {
      // at or one ulp below the level: the position must be out by the target minute (an emergency trigger there, or an
      // exit the precedence rules prefer at or before it: the incumbent's higher protective level, a gap, the hold)
      ok = !!exit && exit.s === t.session && exit.t <= barT;
      outcome = !ok ? 'NO EXIT BY A LOW AT OR BELOW THE LEVEL' : atTarget ? 'emergency trigger at the target minute' : `exit by ${exit!.reason} at or before the target minute`;
      if (atTarget) totals.triggeredAtTarget++;
      if (atTarget && trig!.fillRaw === t.level) totals.exactLevelFills++;
    }
    if (!ok) totals.bad++;
    rows.push({ seed, ...t, eK, outcome, atTarget, fillRaw: trig?.fillRaw ?? null, ok });
  }
}

const pass = totals.bad === 0 && totals.exactLevelFills > 0 && totals.aboveHeld > 0 && totals.triggeredAtTarget > 0;

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase11 one-ulp boundary census (CPU reference; the GPU equality is the parity campaign on the same doors)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  seeds,
  totals,
  rows,
  pass
});
console.log(JSON.stringify({ totals, pass }));
process.exitCode = pass ? 0 : 2;
