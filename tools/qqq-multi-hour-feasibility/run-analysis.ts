// The Priority 1B/2 stage runner (RUN_COMMANDS.md). Development door D24 only. Stages:
//   liquidity  → results/execution/liquidity-*.csv
//   market     → results/market/*.csv, cache/market/event-ledger.csv.gz
// Each stage writes its outputs atomically and then results/<dir>/<stage>.stage.json (output sha256, timings, memory),
// bound to the freeze (protocol, spec, engine digest, door pins). A rerun skips a stage whose stage record matches the
// current freeze and outputs; an interrupted stage (no record) is replayed deterministically from its start.
//   systemd-run --user --slice=qqqmh.slice … env GPU_POLICY_PURPOSE=diagnostic node --no-maglev \
//     --experimental-transform-types tools/qqq-multi-hour-feasibility/run-analysis.ts [liquidity] [market]
import fs from 'node:fs';
import path from 'node:path';
import { cacheDir, rel, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { buildPanel } from '../../src/qqq-multi-hour-feasibility/data.ts';
import { openDoorSessions, readPins } from '../../src/qqq-multi-hour-feasibility/doors.ts';
import { FIRST_SESSION, runAnalysis, writeCsv, writeOutputs } from '../../src/qqq-multi-hour-feasibility/analysis.ts';
import { guardRunner, requireMemoryHeadroom, sha256Of, sliceMemory } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { liquidity } from '../../src/qqq-multi-hour-feasibility/liquidity.ts';

const g = guardRunner('qqq-multi-hour-feasibility run-analysis');
const stages = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const want = stages.length ? stages : ['liquidity', 'market'];
const pins = readPins();
const binding = { protocol: g.freeze!.protocol.sha256, spec: g.freeze!.spec.sha256, engine: g.freeze!.engine.digest, doorD24: pins.doors.D24.sha256 };
const t0 = Date.now();
const marks: { step: string; atMs: number; rssMiB: number }[] = [];
const mark = (step: string) => {
  marks.push({ step, atMs: Date.now() - t0, rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20) });
  console.log(`[${new Date().toISOString()}] ${step} (+${((Date.now() - t0) / 1000).toFixed(1)} s, rss ${marks.at(-1)!.rssMiB} MiB)`);
};
const stageFile = (dir: string, stage: string) => path.join(resultsDir, dir, `${stage}.stage.json`);
const done = (dir: string, stage: string) => {
  const f = stageFile(dir, stage);

  if (!fs.existsSync(f)) return false;

  const r = JSON.parse(fs.readFileSync(f, 'utf8')) as { binding: typeof binding; outputs: Record<string, string> };

  if (JSON.stringify(r.binding) !== JSON.stringify(binding)) return false;
  return Object.entries(r.outputs).every(([file, sha]) => fs.existsSync(path.join(resultsDir, '..', '..', '..', file)) && sha256Of(path.join(resultsDir, '..', '..', '..', file)) === sha);
};
const record = (dir: string, stage: string, outputs: string[], extra: object) => {
  const out = Object.fromEntries(outputs.map((f) => [rel(f), sha256Of(f)]));
  const r = {
    stage,
    binding,
    purpose: g.purpose,
    door: 'D24',
    firstAnalysisSession: FIRST_SESSION,
    startedAt: new Date(t0).toISOString(),
    finishedAt: new Date().toISOString(),
    wallSeconds: (Date.now() - t0) / 1000,
    marks,
    resourceUsage: process.resourceUsage(),
    sliceMemory: sliceMemory(),
    outputs: out,
    ...extra
  };

  fs.writeFileSync(`${stageFile(dir, stage)}.tmp`, `${JSON.stringify(r, null, 1)}\n`);
  fs.renameSync(`${stageFile(dir, stage)}.tmp`, stageFile(dir, stage));
};

mark(`guard ok: purpose ${g.purpose}, preflight ${g.adoption.ok ? 'PASS' : 'FAIL'}, freeze ${g.freeze!.frozenAt}`);

const todo = want.filter((s) => !(s === 'liquidity' ? done('execution', 'liquidity') : done('market', 'market')));

if (!todo.length) {
  console.log(`every requested stage (${want.join(', ')}) is complete and matches the freeze: nothing to do`);
  process.exit(0);
}

const sessions = await openDoorSessions('D24', `run-analysis ${todo.join('+')}`);

mark('door D24 opened and verified');

const p = buildPanel(sessions);

mark(`panel: ${p.nSess} sessions, ${p.start[p.nSess]} scheduled minutes`);

if (todo.includes('liquidity')) {
  requireMemoryHeadroom('liquidity');

  const L = liquidity(p, FIRST_SESSION);
  const dir = path.join(resultsDir, 'execution');
  const files = {
    'liquidity-dollar-volume.csv': [...L.dollarVolume, ...L.dailyVolume],
    'liquidity-participation.csv': L.participation,
    'liquidity-implied-notional.csv': L.impliedNotional,
    'liquidity-ranges.csv': L.ranges,
    'liquidity-roll.csv': L.roll,
    'liquidity-coverage.csv': L.coverage
  };

  for (const [f, rows] of Object.entries(files)) writeCsv(path.join(dir, f), rows);
  mark('liquidity written');
  record('execution', 'liquidity', Object.keys(files).map((f) => path.join(dir, f)), {});
}

if (todo.includes('market')) {
  requireMemoryHeadroom('market');

  const r = runAnalysis(p, { log: mark });
  const dir = path.join(resultsDir, 'market');

  mark('analysis computed');

  const led = writeOutputs(dir, path.join(cacheDir, 'market'), r);

  mark('market written');
  record(
    'market',
    'market',
    ['summary.csv', 'barriers.csv', 'censoring.csv', 'overlaps.csv', 'event-counts.csv'].map((f) => path.join(dir, f)),
    {
      ledger: { file: rel(path.join(cacheDir, 'market', 'event-ledger.csv.gz')), sha256: led.ledgerSha256, bytes: led.ledgerBytes, rows: r.out.ledgerRows },
      bootstrap: { replicates: r.bs.B, weeks: r.bs.W, seed: r.bs.seed },
      baselineAnchors: r.bc.anchors,
      eventTypes: r.lists.map((L) => ({ type: L.type, events: L.n }))
    }
  );
}
mark('complete');
