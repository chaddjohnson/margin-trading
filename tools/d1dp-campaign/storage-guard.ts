// The D1 downside-protection campaign's STORAGE GUARD (PROTOCOL.md §13; brief A2 "the established guard at 40 GB free or
// stricter"). Operational: it lives outside the frozen code closure (the import closure of src/d1dp-campaign/main.ts, whose
// digest the protocol freeze sealed) and never evaluates anything. Two commands:
//   admit  before a job unit launches (tools/d1dp-campaign/guarded-launch.sh): free disk must be at least
//            40 GiB (the guard; ≥ the protocol's 40 GB)
//          + this job's expected archive bytes × 1.5 (for --resume: minus what its archive already holds)
//          + every running admitted campaign job's expected remaining growth (× 1.5, minus its current archive)
//          + the compression working space of the largest uncompressed COMPLETED archive (its restoration scratch copy
//            and its .zst: bytes × 1.05)
//          otherwise exit 3 (refused). Each decision is appended to results/storage/admissions.jsonl.
//   watch  while campaign units run: every --every seconds (30), free disk < the guard → every active d1dpc-* unit (not
//          the watchers) is stopped gracefully with `systemctl --user stop` (SIGTERM → the Lab's graceful stop: the job
//          checkpoints, is released 'stopped', exits 75 and resumes with --resume; the pilot's `term` arm proved the
//          resume identical). Events in results/storage/guard.jsonl. --until-idle exits after two polls without an
//          active job unit (after a 60 s start grace); --once polls once.
// Expected archive bytes = the job's deterministic requested-evaluation cap (lanes × the lane cap of its kind and
// schedule: src/d1dp-campaign/budget.ts) × the largest measured archive bytes per fresh evaluation
// (results/pilot/summary.json); qualification commands get a fixed 2 GiB allowance (the pilot's Q-D19 archive: 13 MB).
// --guard-gib overrides the guard for TESTS only (the record names it).
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/storage-guard.ts admit --unit <unit> -- <command…>
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/storage-guard.ts watch [--every 30] [--until-idle | --once]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { laneCaps, pilotLaneCaps, type Kind } from '../../src/d1dp-campaign/budget.ts';
import { pilotShapes } from '../../src/d1dp-campaign/pilot.ts';
import { pilotJobName, searchJobName } from '../../src/d1dp-campaign/stages.ts';
import { type TrackId } from '../../src/d1dp-campaign/tracks.ts';
import { partOf } from '../../src/d1dp-campaign/fold.ts';
import type { CutoffKey } from '../../src/d1dp-campaign/context.ts';
import { repoRoot } from '../../src/gpu-backend/toolchain.ts';

const study = path.join(repoRoot, 'research/d1-downside-protection-campaign');
const jobsCache = path.join(study, 'cache/jobs');
const storageDir = path.join(study, 'results/storage');
const GiB = 1024 ** 3;
const argv = process.argv.slice(2);
const cmd = argv[0];
const sep = argv.indexOf('--');
const own = sep >= 0 ? argv.slice(1, sep) : argv.slice(1);
const opt = (k: string, a = own) => {
  const i = a.indexOf(`--${k}`);

  return i >= 0 ? a[i + 1] : undefined;
};
const flag = (k: string) => own.includes(`--${k}`);
const guardGiB = Number(opt('guard-gib') ?? 40);
const guardBytes = guardGiB * GiB;
const now = () => new Date().toISOString();
const append = (file: string, row: object) => {
  fs.mkdirSync(storageDir, { recursive: true });
  fs.appendFileSync(path.join(storageDir, file), `${JSON.stringify({ t: now(), ...row })}\n`);
};
const freeBytes = () => {
  const s = fs.statfsSync(study);

  return Number(s.bavail) * Number(s.bsize);
};
const archiveBytes = (job: string) =>
  ['archive.sqlite', 'archive.sqlite-wal']
    .map((f) => path.join(jobsCache, job, f))
    .reduce((a, f) => a + (fs.existsSync(f) ? fs.statSync(f).size : 0), 0);
const bytesPerFresh = () => {
  const f = path.join(study, 'results/pilot/summary.json');
  const s = JSON.parse(fs.readFileSync(f, 'utf8')) as { jobs: { bytesPerFresh: number | null }[] };
  const m = Math.max(...s.jobs.map((j) => j.bytesPerFresh ?? 0));

  if (!(m > 0)) throw new Error('no measured bytes per fresh evaluation in results/pilot/summary.json');
  return m;
};
const activeUnits = () => {
  const out = execFileSync('systemctl', ['--user', 'list-units', 'd1dpc-*', '--state=active', '--plain', '--no-legend'], { encoding: 'utf8' });

  return out
    .split('\n')
    .map((l) => l.trim().split(/\s+/)[0] ?? '')
    .filter((u) => u.endsWith('.service'))
    .map((u) => u.replace(/\.service$/, ''))
    .filter((u) => !u.startsWith('d1dpc-storage-watch'));
};

// the job a main.ts command line runs and its deterministic requested-evaluation cap
const jobOf = (command: string[]) => {
  const i = command.findIndex((a) => a.endsWith('src/d1dp-campaign/main.ts'));

  if (i < 0) throw new Error('admit: the command does not run src/d1dp-campaign/main.ts');
  const a = command.slice(i + 1);
  const sub = a[0];
  const resume = a.includes('--resume');

  if (sub === 'pilot') {
    const id = opt('shape', a)!;
    const shape = pilotShapes()[id];

    if (!shape) throw new Error(`admit: unknown pilot shape ${id}`);
    const suffix = opt('suffix', a);
    const lanes = shape.strata.length * shape.replicates.length;
    const cap = (shape.schedule === 'study' ? laneCaps : pilotLaneCaps)[shape.kind];

    return { job: `${pilotJobName(id)}${suffix ? `-${suffix}` : ''}`, requestedCap: lanes * cap, fixedBytes: 0, resume };
  }
  if (sub === 'search') {
    // revision 2: the part's strata and replicates come from the sealed records (fold.ts partOf), never the command line
    const cutoff = opt('cutoff', a) as CutoffKey;
    const track = opt('track', a) as TrackId;
    const kind = opt('kind', a) as Kind;
    const part = opt('part', a) ?? 'base';
    const p = partOf(cutoff, track, kind, part);
    const lanes = p.strata.length * p.replicates.length;

    return { job: searchJobName(cutoff, track, kind, part), requestedCap: lanes * laneCaps[kind], fixedBytes: 0, resume };
  }
  if (sub === 'qualify') {
    const part = opt('part', a) ?? 'main';

    return { job: `qualify-${opt('cutoff', a)}-${opt('track', a)}${part === 'main' ? '' : `-${part}`}`, requestedCap: 0, fixedBytes: 4 * GiB, resume };
  }
  if (sub === 'slice') return { job: `${opt('cutoff', a)}-slice`, requestedCap: 0, fixedBytes: 1 * GiB, resume };
  if (sub === 'pilot-qualify' || sub === 'pilot-slice') return { job: `${sub}:${a.slice(1).join(' ')}`, requestedCap: 0, fixedBytes: 2 * GiB, resume };
  // Assignment 4 (FINAL_EVALUATION_EXECUTION.md §7): the ONE formal validation is admitted only when the user's sealed FULL
  // authorization exists (validation.ts and the door guard check it again, sealed and committed, before FULL is read)
  if (sub === 'validate') {
    if (!fs.existsSync(path.join(study, 'results/doors/FULL-authorization.json')))
      throw new Error('admit: the validation needs results/doors/FULL-authorization.json (Assignment 4)');
    return { job: 'C24-validation-2', requestedCap: 0, fixedBytes: 3 * GiB, resume };
  }
  // no evaluation (plan, seeds, design, verify, refine-plan, select, freeze): nothing to reserve
  return { job: `${sub}`, requestedCap: 0, fixedBytes: 0, resume };
};

const largestUncompressedCompleted = () => {
  if (!fs.existsSync(jobsCache)) return { job: null as string | null, bytes: 0 };
  let best = { job: null as string | null, bytes: 0 };

  for (const j of fs.readdirSync(jobsCache)) {
    const a = path.join(jobsCache, j, 'archive.sqlite');
    const complete = fs.existsSync(path.join(study, 'results/jobs', j, 'complete.json'));

    if (complete && fs.existsSync(a) && !fs.existsSync(`${a}.zst`)) {
      const b = archiveBytes(j);

      if (b > best.bytes) best = { job: j, bytes: b };
    }
  }
  return best;
};

if (cmd === 'admit') {
  const unit = opt('unit') ?? '?';
  const command = sep >= 0 ? argv.slice(sep + 1) : [];
  const j = jobOf(command);
  const bpf = bytesPerFresh();
  const expected = j.requestedCap * bpf + j.fixedBytes;
  const own1 = Math.max(0, expected * 1.5 - (j.resume ? archiveBytes(j.job) : 0));
  // running admitted jobs: their latest admission with an active unit
  const admissions = fs.existsSync(path.join(storageDir, 'admissions.jsonl'))
    ? fs
        .readFileSync(path.join(storageDir, 'admissions.jsonl'), 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { unit: string; job: string; expectedBytes: number; admitted: boolean })
    : [];
  const active = new Set(activeUnits());
  const latest = new Map<string, { job: string; expectedBytes: number }>();

  for (const r of admissions) if (r.admitted && active.has(r.unit) && r.unit !== unit) latest.set(r.unit, r);
  const running = [...latest.entries()].map(([u, r]) => ({ unit: u, job: r.job, remaining: Math.max(0, r.expectedBytes * 1.5 - archiveBytes(r.job)) }));
  const ws = largestUncompressedCompleted();
  const workspace = ws.bytes * 1.05;
  const need = guardBytes + own1 + running.reduce((a, r) => a + r.remaining, 0) + workspace;
  const free = freeBytes();
  const admitted = free >= need;
  const row = {
    unit,
    job: j.job,
    resume: j.resume,
    requestedCap: j.requestedCap,
    bytesPerFresh: bpf,
    expectedBytes: expected,
    reserveBytes: Math.round(own1),
    running,
    compressionWorkspace: { job: ws.job, bytes: Math.round(workspace) },
    guardBytes,
    ...(guardGiB !== 40 ? { test: `guard overridden to ${guardGiB} GiB (test)` } : {}),
    needBytes: Math.round(need),
    freeBytes: free,
    admitted
  };

  append('admissions.jsonl', row);
  console.log(
    `${admitted ? 'ADMITTED' : 'REFUSED'} ${j.job}: free ${(free / 1e9).toFixed(1)} GB, need ${(need / 1e9).toFixed(1)} GB (guard ${(guardBytes / 1e9).toFixed(1)}, reserve ${(own1 / 1e9).toFixed(1)}, running ${running.length}, compression workspace ${(workspace / 1e9).toFixed(1)})`
  );
  process.exitCode = admitted ? 0 : 3;
} else if (cmd === 'watch') {
  const every = Number(opt('every') ?? 30) * 1000;
  const once = flag('once');
  const untilIdle = flag('until-idle');
  const started = Date.now();
  let idle = 0;

  append('guard.jsonl', { event: 'watch-start', guardBytes, ...(guardGiB !== 40 ? { test: `guard overridden to ${guardGiB} GiB (test)` } : {}), freeBytes: freeBytes() });
  for (;;) {
    const units = activeUnits();
    const free = freeBytes();

    if (free < guardBytes && units.length) {
      append('guard.jsonl', { event: 'stop', freeBytes: free, guardBytes, units });
      console.log(`${now()} free ${(free / 1e9).toFixed(1)} GB < guard ${(guardBytes / 1e9).toFixed(1)} GB: stopping ${units.join(', ')}`);
      for (const u of units) execFileSync('systemctl', ['--user', 'stop', '--no-block', u]);
    }
    if (once) break;
    idle = units.length ? 0 : idle + 1;
    if (untilIdle && idle >= 2 && Date.now() - started > 60_000) break;
    await new Promise((r) => setTimeout(r, every));
  }
  append('guard.jsonl', { event: 'watch-end', freeBytes: freeBytes() });
} else {
  console.error('usage: storage-guard.ts admit --unit <unit> -- <command…> | watch [--every 30] [--until-idle | --once] [--guard-gib <n> (tests)]');
  process.exitCode = 2;
}
