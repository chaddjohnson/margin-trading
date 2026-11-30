// Interruption test helper (PROTOCOL.md §13): the frozen market-stage functions (runAnalysis + writeOutputs) into a
// scratch directory, then DONE.json. A SIGKILL mid-run must leave no DONE.json and no partial final CSV (atomic writes);
// the rerun must reproduce the sealed results/market/*.csv byte for byte.
//   … interruption-run.ts <scratch dir>
import fs from 'node:fs';
import path from 'node:path';
import { runAnalysis, writeOutputs } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';

guardRunner('qqq-multi-hour-feasibility interruption test');

const dir = path.resolve(process.argv[2]!);
const p = buildPanel(await openDoorSessions('D24', 'interruption test (scratch replay of the market stage)'));
const r = runAnalysis(p, { log: (s) => console.log(`${new Date().toISOString()} ${s.slice(0, 120)}`) });

writeOutputs(dir, path.join(dir, 'cache'), r);
fs.writeFileSync(path.join(dir, 'DONE.json'), `${JSON.stringify({ at: new Date().toISOString(), ledgerRows: r.out.ledgerRows })}\n`);
console.log('DONE');
