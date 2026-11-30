// Stage S6 — the frozen development-only fixed-phenotype screening (research/d1-downside-protection/PROTOCOL.md §5–§8).
// Non-official CPU diagnostic (GPU_POLICY_PURPOSE=diagnostic; node --no-maglev), D24 only. Resumable: completed ids in the
// cache's summaries.jsonl are skipped; a rerun after completion refuses.
//
//   node --no-maglev --experimental-transform-types src/d1-downside-protection/screen.ts [--workers 12] [--pilot]
//
// --pilot runs only the two unchanged benchmarks (whose figures S1 already sealed) on every worker, to measure the cost and
// the ledger size for the protocol's resource plan; it never evaluates a variant.
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { cacheDir, log, logDoor, researchDir, resultsDir } from './context.ts';
import { design } from './grid.ts';
import { sha256File } from './records.ts';
import { codeDigest, designHash } from './freezeLib.ts';

const purpose = assertNonOfficialCpuRun('d1-downside-protection S6 screening');

requireEngineRuntime('d1-downside-protection S6 screening');

const arg = (name: string, d: string) => {
  const i = process.argv.indexOf(name);

  return i >= 0 ? process.argv[i + 1]! : d;
};
const pilot = process.argv.includes('--pilot');
const workers = Number(arg('--workers', '12'));
const batch = Number(arg('--batch', '6'));
const all = design();
const hash = designHash(all);
const outDir = path.join(cacheDir, pilot ? 'screening-pilot' : 'screening');

if (!pilot) {
  const freezeFile = path.join(resultsDir, 'protocol-freeze.json');

  if (!fs.existsSync(freezeFile)) throw new Error('S6 refuses: results/protocol-freeze.json is absent (freeze the protocol first)');

  const fz = JSON.parse(fs.readFileSync(freezeFile, 'utf8')) as { protocol: { sha256: string }; design: { sha256: string; configurations: number }; code: { digest: string } };

  if (codeDigest() !== fz.code.digest) throw new Error('S6 refuses: the screening code differs from its freeze');

  if (sha256File(path.join(researchDir, 'PROTOCOL.md')) !== fz.protocol.sha256) throw new Error('S6 refuses: PROTOCOL.md differs from its freeze');
  if (hash !== fz.design.sha256 || all.length !== fz.design.configurations) throw new Error(`S6 refuses: the design ${hash} (${all.length}) differs from its freeze`);
  if (fs.existsSync(path.join(outDir, 'complete.json'))) throw new Error('S6 is complete: refusing a rerun');
}

const todo0 = pilot ? Array.from({ length: workers * 2 }, (_, i) => all[i % 2]!).map((c, i) => ({ ...c, id: `${c.id}#pilot${i}` })) : all;

fs.mkdirSync(outDir, { recursive: true });

const sumFile = path.join(outDir, 'summaries.jsonl');
const ledFile = path.join(outDir, 'ledgers.jsonl');
const done = new Set<string>();

if (fs.existsSync(sumFile))
  for (const line of fs.readFileSync(sumFile, 'utf8').split('\n').filter(Boolean)) {
    try {
      done.add((JSON.parse(line) as { id: string }).id);
    } catch {
      // a torn last line of an interrupted run is rewritten below
    }
  }
// drop a torn tail (an interrupted append)
if (fs.existsSync(sumFile)) {
  const lines = fs.readFileSync(sumFile, 'utf8').split('\n').filter(Boolean).filter((l) => {
    try {
      JSON.parse(l);
      return true;
    } catch {
      return false;
    }
  });

  fs.writeFileSync(sumFile, lines.length ? `${lines.join('\n')}\n` : '');
}

const todo = todo0.filter((c) => !done.has(c.id));

logDoor('D24', `S6 screening ${pilot ? 'pilot (benchmarks only)' : 'run'}: ${todo.length} of ${todo0.length} configurations, ${workers} workers`, { design: hash });
log(`S6 ${pilot ? 'PILOT' : 'run'}: ${todo.length} to do (${done.size} done), design ${hash.slice(0, 16)}, ${workers} workers, purpose ${purpose}`);

const t0 = Date.now();
let next = 0;
let finished = 0;
let failures = 0;
let msSum = 0;
let ledgerBytes = 0;
const pool: Worker[] = [];

await new Promise<void>((resolve, reject) => {
  let live = 0;
  const feed = (w: Worker) => {
    if (next >= todo.length) {
      w.postMessage(null);
      return;
    }
    w.postMessage(todo.slice(next, next + batch));
    next += batch;
  };

  for (let i = 0; i < Math.min(workers, Math.ceil(todo.length / batch) || 1); i++) {
    const w = new Worker(new URL('./screenWorker.ts', import.meta.url), { workerData: { index: i } });

    live++;
    pool.push(w);
    w.on('message', (msg: unknown) => {
      if (msg === 'ready') return feed(w);

      for (const r of msg as { ok: boolean; id: string; ms: number; ledgers?: unknown; error?: string }[]) {
        const { ledgers, ...summary } = r;
        const led = JSON.stringify({ id: r.id, ledgers });

        fs.appendFileSync(sumFile, `${JSON.stringify(summary)}\n`);
        fs.appendFileSync(ledFile, `${led}\n`);
        ledgerBytes += led.length;
        finished++;
        msSum += r.ms;
        if (!r.ok) {
          failures++;
          log(`FAILED ${r.id}: ${r.error?.split('\n')[0]}`);
        }
      }
      if (finished % 300 < batch) log(`${finished}/${todo.length} (${((Date.now() - t0) / 1000).toFixed(0)} s, ${(finished / ((Date.now() - t0) / 1000)).toFixed(1)}/s, failures ${failures})`);
      feed(w);
    });
    w.on('error', (e) => reject(e));
    w.on('exit', (code) => {
      live--;
      if (code !== 0) reject(new Error(`worker exited with ${code}`));
      else if (live === 0) resolve();
    });
  }
  if (!todo.length) resolve();
});

const wall = (Date.now() - t0) / 1000;
const record = {
  kind: pilot ? 'S6 pilot (benchmarks only; no variant evaluated)' : 'S6 screening run',
  design: hash,
  configurations: todo0.length,
  ranThisInvocation: todo.length,
  failures,
  workers,
  batch,
  wallSeconds: wall,
  meanMsPerRun: finished ? msSum / finished : 0,
  runsPerSecond: wall ? finished / wall : 0,
  ledgerBytesThisInvocation: ledgerBytes,
  summariesSha256: fs.existsSync(sumFile) ? sha256File(sumFile) : null,
  ledgersSha256: fs.existsSync(ledFile) ? sha256File(ledFile) : null,
  finishedAt: new Date().toISOString()
};

if (!pilot && failures === 0) {
  const lines = fs.readFileSync(sumFile, 'utf8').split('\n').filter(Boolean).length;

  if (lines === all.length) fs.writeFileSync(path.join(outDir, 'complete.json'), `${JSON.stringify(record, null, 1)}\n`);
}
fs.writeFileSync(path.join(outDir, `run-${Date.now()}.json`), `${JSON.stringify(record, null, 1)}\n`);
log(`S6 ${pilot ? 'pilot' : 'run'} finished: ${JSON.stringify(record)}`);
