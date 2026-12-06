// MSD1-A04B explanatory replay (NON-OFFICIAL diagnostic; post-run; 2 replays per call, logged in results/ledger.jsonl as
// stage "explain"): for one reference subject, the first funding decision at which a scenario's allocation diverges from
// CANON's, and the funded lots around it — the mechanism behind a large Δnet that the unbounded comparator already shows
// (allocation path dependence, not liquidity). Writes analysis/explain-<subject>.json (not sealed: a report aid).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04b/explain_divergence.ts '<sid>' <scenario>
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { booksOfPool } from '../../../src/d1-pools/evaluate.ts';
import { d1PoolSpec } from '../../../src/d1-pools/pool.ts';
import { a04bDir, a04bResults } from '../../../src/multi-security-d1-pool-a04b/context.ts';
import { openA04BPoolDoor } from '../../../src/multi-security-d1-pool-a04b/doors.ts';
import { runPoolExec } from '../../../src/multi-security-d1-pool-a04b/exec.ts';
import { modelOf, scenarioById } from '../../../src/multi-security-d1-pool-a04b/scenarios.ts';
import { referenceSubjects } from '../../../src/multi-security-d1-pool-a04b/subjects.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04b/explain_divergence.ts');

const [sid, scId] = process.argv.slice(2);
const s = referenceSubjects().find((x) => x.sid === sid);

if (!s || !scId) throw new Error('usage: <sid> <scenario>');

const { door } = await openA04BPoolDoor(s.symbols, 'D24', `A04B explanatory replay ${sid} (non-official)`);
const books = booksOfPool(door, s.candidate, {}, { cache: false });
const spec = d1PoolSpec(s.candidate.topology);
const t0 = performance.now();
const a = runPoolExec(door, books, spec, modelOf(scenarioById('CANON')), { endIndex: door.sessions - 1 });
const b = runPoolExec(door, books, spec, modelOf(scenarioById(scId)), { endIndex: door.sessions - 1 });
const seconds = (performance.now() - t0) / 1000;
const iso = (t: number | null) => (t === null || !Number.isFinite(t) ? null : new Date(t * 1000).toISOString().slice(0, 16));
let i = 0;

while (i < a.funding.length && i < b.funding.length && a.funding[i]!.outcome === b.funding[i]!.outcome && a.funding[i]!.book === b.funding[i]!.book && a.funding[i]!.trade === b.funding[i]!.trade) i++;

const around = (x: typeof a) =>
  x.funding.slice(Math.max(0, i - 3), i + 6).map((f) => ({ book: f.book, trade: f.trade, decision: iso(f.t), outcome: f.outcome, occupant: f.occupantBook }));
const lotsNear = (x: typeof a, from: number) =>
  x.lots
    .filter((l) => l.order.accepted >= from - 30 * 86400 && l.order.accepted <= from + 120 * 86400)
    .map((l) => ({ book: l.book, trade: l.trade.id, decision: iso(l.order.accepted), firstFill: iso(l.order.firstFill), exitComplete: iso(l.order.exitComplete), virtualExit: iso(l.order.virtualExitT), reason: l.open ? 'open' : l.exits.at(-1)!.reason, net: Math.round(l.net) }));
const t = a.funding[i]?.t ?? b.funding[i]?.t ?? NaN;
const out = {
  kind: 'MSD1-A04B explanatory replay (non-official diagnostic; report aid, not a scored scenario)',
  sid,
  scenario: scId,
  canonNet: a.net,
  scenarioNet: b.net,
  firstDivergentDecision: i,
  at: iso(t),
  canonAround: around(a),
  scenarioAround: around(b),
  canonLots: lotsNear(a, t),
  scenarioLots: lotsNear(b, t)
};

fs.writeFileSync(path.join(a04bDir, 'analysis', `explain-${sid.replace(/[|+:@]/g, '_')}-${scId}.json`), `${JSON.stringify(out, null, 1)}\n`);
fs.appendFileSync(
  path.join(a04bResults, 'ledger.jsonl'),
  `${JSON.stringify({ t: new Date().toISOString(), stage: 'explain', subject: sid, scenario: scId, scenarios: 2, replaySeconds: Math.round(seconds * 100) / 100, wallSeconds: Math.round(seconds * 100) / 100 })}\n`
);
console.log(JSON.stringify({ firstDivergentDecision: i, at: out.at, canonNet: a.net, scenarioNet: b.net }));
