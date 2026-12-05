// N/emergency integration — engineering smoke: one replay of N/original (overlay OFF) and N/emergency on a planned
// window, printing the record and the emergency ledger counts. Non-official (GPU_POLICY_PURPOSE=diagnostic).
//   tools/n-emergency/sandbox.sh node --no-maglev --experimental-transform-types tools/n-emergency/smoke.ts [research|all|custom FROM TO]
import { openPlanDoor, planManualRun } from '../../src/manual-eval/execute.ts';
import { overlayReplay } from '../../src/gdx-emergency-overlay/engine.ts';
import { emergencyLedgerOf } from '../../src/gdx-emergency-overlay/ledger.ts';
import { nEmergency } from '../../src/gdx-emergency-overlay/portfolio.ts';

const [mode = 'research', from, to] = process.argv.slice(2);
const plan = planManualRun({ mode: mode as 'research' | 'all' | 'custom', from, to, ...(mode === 'custom' ? { execution: 'continuous' as const } : {}) }, 'continuous');
const door = await openPlanDoor(plan, 'n-emergency smoke');
const p = nEmergency();
const boundaries = mode === 'research' ? ['2024-12-31'] : ['2024-12-31', '2026-10-30'].filter((d) => door.dates.includes(d) && d !== door.dates.at(-1));
const r2 = (x: number) => Math.round(x * 100) / 100;

console.log(`door ${door.name} ${door.from} → ${door.to} (${door.sessions} sessions); N/emergency id ${p.id}; overlay ${JSON.stringify(p.overlay)}`);
for (const [label, overlay] of [['N/original (OFF)', null], ['N/emergency', p.overlay]] as const) {
  const t0 = Date.now();
  const x = overlayReplay(door, { base: p.subject.base, overlay }, { purpose: 'diagnostic', boundaries });
  const per = x.result.periods.map((q) => ({ boundary: door.dates[q.boundary], equity: r2(q.equity), dd: r2(q.dd.max) }));

  console.log(`${label}: net ${r2(x.rec.net)} dd ${r2(x.rec.dd)} lots ${x.rec.lots} realized ${r2(x.result.realized)} unrealized ${r2(x.result.unrealized)} signature ${x.rec.signature} periods ${JSON.stringify(per)} (${Date.now() - t0} ms)`);
  if (overlay) {
    const L = emergencyLedgerOf(x);

    console.log(JSON.stringify(L.counts));
    for (const e of L.exits) console.log(`  exit trade ${e.trade} ${e.scope} lot ${e.lot} ${e.session} ${e.kind} fill ${e.fillEt} @ ${e.fillRaw} loss ${e.lossAtFill} net ${e.fundedNet ?? e.virtualNet}`);
    for (const ep of L.episodes) console.log(`  episode armed ${ep.armed.date} (${ep.armed.scope}) refusals ${ep.refusals.map((q) => `${q.date}:${q.minutes}`).join(',')} released ${ep.released?.date ?? '-'} ${ep.released?.reason ?? ''} eligible ${ep.released?.eligibleFrom ?? '-'} open ${ep.openAtEnd ? 'yes' : 'no'}`);
  }
}
