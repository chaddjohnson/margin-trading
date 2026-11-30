// Engineering gates E2–E4 (PROTOCOL.md §12). Outputs are equality counts and refusal checks only (no market outcome).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/engineering.ts
// Writes results/engineering/E2-E4.json.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FIRST_SESSION } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { doorNames, repoRoot, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { cutDoors, openDoorSessions, readPins, verifyDoor } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { allEventLists } from '../../src/qqq-multi-hour-feasibility/events.ts';
import { guardRunner } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { NEXIT, fixedReturns } from '../../src/qqq-multi-hour-feasibility/outcomes.ts';

const g = guardRunner('qqq-multi-hour-feasibility engineering gates');
const out: Record<string, unknown> = { at: new Date().toISOString(), purpose: g.purpose, freeze: g.freeze!.frozenAt };

// E2: every door recomputed as a canonical prefix and verified before parsing
{
  const pins = readPins();
  const again = cutDoors(new Date(pins.createdAt));
  const rows = doorNames.map((d) => {
    verifyDoor(d, pins, 'E2 door verification');
    return { door: d, pinEqual: JSON.stringify(again.doors[d]) === JSON.stringify(pins.doors[d]), bytes: pins.doors[d].bytes, sha256: pins.doors[d].sha256 };
  });

  out.E2 = { pass: rows.every((r) => r.pinEqual), doors: rows };
}

// E3: causal access — D23 events and fixed-exit returns equal D24's through 2023-12-29
{
  const p23 = buildPanel(await openDoorSessions('D23', 'E3 causal access (shorter door)'));
  const p24 = buildPanel(await openDoorSessions('D24', 'E3 causal access (longer door)'));
  const n23 = p23.nSess;
  let sessionsEqual = p23.date.every((d, s) => d === p24.date[s]);

  for (let gi = 0; gi < p23.start[n23]! && sessionsEqual; gi++)
    if (p23.present[gi] !== p24.present[gi] || (p23.present[gi] && (p23.o[gi] !== p24.o[gi] || p23.c[gi] !== p24.c[gi]))) sessionsEqual = false;

  const e23 = allEventLists(p23, FIRST_SESSION);
  const e24 = allEventLists(p24, FIRST_SESSION);
  const types = e23.map((L, i) => {
    const M = e24[i]!;
    let k24 = 0;

    while (k24 < M.n && M.s[k24]! < n23) k24++;

    let equal = L.n === k24 && L.type === M.type;

    for (let j = 0; equal && j < L.n; j++)
      equal = L.s[j] === M.s[j] && L.t[j] === M.t[j] && L.episode[j] === M.episode[j] && Object.is(L.a1[j], M.a1[j]) && Object.is(L.a2[j], M.a2[j]) && L.delay[j] === M.delay[j];
    return { type: L.type, eventsD23: L.n, eventsD24ThroughD23: k24, equal };
  });
  // fixed-exit returns of every-minute anchors whose exits lie inside D23
  const r23 = new Float64Array(NEXIT);
  const r24 = new Float64Array(NEXIT);
  const s23 = new Uint8Array(NEXIT);
  const s24 = new Uint8Array(NEXIT);
  let compared = 0;
  let differing = 0;
  let censoredOnlyInD23 = 0;

  for (let s = FIRST_SESSION; s < n23; s++)
    for (let k = 1; k < p23.N[s]!; k++) {
      fixedReturns(p23, s, k, r23, s23);
      fixedReturns(p24, s, k, r24, s24);
      for (let e = 0; e < NEXIT; e++) {
        if (Number.isNaN(r23[e]!)) {
          if (!Number.isNaN(r24[e]!)) censoredOnlyInD23++; // the exit lies after D23's end: correctly unavailable there
          continue;
        }
        compared++;
        if (!Object.is(r23[e], r24[e]) || s23[e] !== s24[e]) differing++;
      }
    }
  out.E3 = {
    pass: sessionsEqual && types.every((t) => t.equal) && differing === 0,
    sessionsAndBarsEqual: sessionsEqual,
    eventTypes: types,
    fixedExitReturns: { compared, differing, censoredOnlyInD23 }
  };
}

// E4: runner guards refuse a missing / official purpose and a process without --no-maglev
{
  const runner = path.join(repoRoot, 'tools', 'qqq-multi-hour-feasibility', 'guard-probe.ts');
  const base = ['--experimental-transform-types', '--disable-warning=ExperimentalWarning'];
  const env = (purpose?: string) => {
    const e = { ...process.env };

    delete e.GPU_POLICY_PURPOSE;
    if (purpose) e.GPU_POLICY_PURPOSE = purpose;
    return e;
  };
  const tryRun = (label: string, args: string[], e: NodeJS.ProcessEnv) => {
    const r = spawnSync(process.execPath, [...args, runner], { cwd: repoRoot, env: e, encoding: 'utf8', timeout: 120_000 });
    const msg = `${r.stderr}`.split('\n').find((l) => /policy|maglev|purpose|refus|Error/i.test(l)) ?? '';

    return { case: label, exitCode: r.status, refused: r.status !== 0, message: msg.slice(0, 240) };
  };
  const control = tryRun('control: diagnostic purpose with --no-maglev (must pass)', ['--no-maglev', ...base], env('diagnostic'));
  const cases = [
    tryRun('no purpose', ['--no-maglev', ...base], env()),
    tryRun('official-optimization purpose', ['--no-maglev', ...base], env('official-optimization')),
    tryRun('without --no-maglev', base, env('diagnostic'))
  ];

  out.E4 = { pass: cases.every((c) => c.refused) && !control.refused, cases, control };
}

const pass = ['E2', 'E3', 'E4'].every((k) => (out[k] as { pass: boolean }).pass);

out.pass = pass;
fs.mkdirSync(path.join(resultsDir, 'engineering'), { recursive: true });
fs.writeFileSync(path.join(resultsDir, 'engineering', 'E2-E4.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify({ pass, E2: (out.E2 as { pass: boolean }).pass, E3: { ...(out.E3 as object), eventTypes: undefined }, E4: out.E4 }, null, 1));
process.exitCode = pass ? 0 : 1;
