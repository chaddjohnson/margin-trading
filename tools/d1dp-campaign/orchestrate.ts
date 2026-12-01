// The campaign ORCHESTRATOR (Assignment 3; PROTOCOL_R2.md §13; RUN_COMMANDS.md). Operational, OUTSIDE the frozen code
// closure: it decides nothing about the research — every step, its order and its inputs come from the stage planner
// (src/d1dp-campaign/main.ts next → plan.ts) over the sealed records, and every stage refuses out of order by itself.
//
//   loop until the cutoff list is done (C19 → C21 → C23 → [sequential] → C24 → catalog), or a stop file / failure:
//   - ask `main.ts next --all --json`; the first cutoff not done is the current one (the planner blocks later ones);
//   - COMMIT: when the planner lists sealed records that must be committed (a gate), commit the study's records (never a
//     running job's directory, never anything outside the campaign folder), then PUSH after a selection, slice,
//     sequential verdict or catalog;
//   - record-only steps (round decisions, refine-plan, trigger, select, sequential, catalog) run directly through the
//     official runner, one at a time;
//   - evaluating steps (search, qualify, slice) launch through tools/d1dp-campaign/guarded-launch.sh (storage admission,
//     watchdog, contained unit in d1dp.slice) with --wait, at most TWO at once, the second only when ≥ 12 GiB of VRAM
//     and ≥ 16 GiB of memory are free; a job with an existing job directory and no sealed record resumes (--resume);
//   - exit 0 + sealed record: success → compress the job's archive losslessly (compress-archive.py: restoration test
//     before the original is removed) and write its report bundle (stage-bundle.py); exit 75 (graceful stop: storage
//     watchdog / SIGTERM) → wait until the admission passes, resume; exit 3 (admission refused) → wait 10 min and retry;
//     any other exit → FAIL FAST: launch nothing more, wait for running units, write the status, exit 1;
//   - status: results/logs/orchestrator-status.json (git-ignored, overwritten) and results/orchestrator/events.jsonl
//     (append-only, committed with the records).
// A stop file results/logs/orchestrator.stop stops launching (running units finish), then exits 0.
//   tools/d1-downside-protection/launch.sh d1dp-a3-orch <abs log> -- <node> --no-maglev --experimental-transform-types tools/d1dp-campaign/orchestrate.ts
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STUDY = 'research/d1-downside-protection-campaign';
const R = path.join(ROOT, STUDY, 'results');
const NODE = '/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node';
const TS = ['--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning'];
const OFF = ['/usr/bin/env', 'GPU_POLICY_PURPOSE=official-optimization', NODE, '--no-maglev', '--expose-gc', '--max-old-space-size=14000', '--experimental-transform-types', '--disable-warning=ExperimentalWarning', 'src/gpu-backend/officialRunner.ts', STUDY, 'src/d1dp-campaign/main.ts'];
const BRANCH = 'research/d1-downside-protection';
const MAX = Number(process.env.D1DP_MAX_JOBS ?? 2);
const statusFile = path.join(R, 'logs', 'orchestrator-status.json');
const eventsFile = path.join(R, 'orchestrator', 'events.jsonl');
const stopFile = path.join(R, 'logs', 'orchestrator.stop');

interface Step {
  id: string;
  evaluates: boolean;
  args: string[];
  job?: string;
  record: string;
}
interface Plan {
  plan: { cutoff: string; steps: Step[]; commit: string[]; blocked: string | null; done: boolean }[];
  sequential: Step | null;
}

const now = () => new Date().toISOString();
const event = (kind: string, x: Record<string, unknown> = {}) => {
  fs.mkdirSync(path.dirname(eventsFile), { recursive: true });
  fs.appendFileSync(eventsFile, `${JSON.stringify({ t: now(), kind, ...x })}\n`);
  console.log(`${now()} ${kind} ${JSON.stringify(x)}`);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

const running = new Map<string, { step: Step; unit: string; started: string; resume: boolean }>();
const waitingSince = new Map<string, number>(); // step id → when an admission refusal / storage stop was last seen
let failed: string | null = null;
let pushes = 0;
const status = (state: string, extra: Record<string, unknown> = {}) => {
  fs.mkdirSync(path.dirname(statusFile), { recursive: true });
  fs.writeFileSync(
    statusFile,
    `${JSON.stringify({ t: now(), state, pid: process.pid, running: [...running.values()].map((r) => ({ id: r.step.id, unit: r.unit, started: r.started, resume: r.resume })), failed, ...extra }, null, 1)}\n`
  );
};

const planNow = (): Plan => {
  const r = spawnSync(NODE, [...TS, 'src/d1dp-campaign/main.ts', 'next', '--all', '--json'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

  if (r.status !== 0) throw new Error(`planner failed: ${r.stderr.slice(-2000)}`);
  return JSON.parse(r.stdout.trim().split('\n').at(-1)!) as Plan;
};

const unitOf = (job: string) => `d1dpc-${job.replace(/[^A-Za-z0-9-]/g, '-')}`;
const gpuFreeMiB = () => {
  try {
    const [used, total] = execFileSync('nvidia-smi', ['--query-gpu=memory.used,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim().split(',').map(Number);

    return total! - used!;
  } catch {
    return 0;
  }
};
const memAvailableGiB = () => {
  const m = /MemAvailable:\s+(\d+)/.exec(fs.readFileSync('/proc/meminfo', 'utf8'));

  return m ? Number(m[1]) / 1024 ** 2 : 0;
};

// commit the study's records (sealed records, completed job directories, manifests); never a running job's directory
const commitRecords = (message: string) => {
  const paths = [`${STUDY}/results`, `${STUDY}/FROZEN_CATALOG.json`].filter((p) => fs.existsSync(path.join(ROOT, p)));
  const exclude = [...running.values()].filter((r) => r.step.job).map((r) => `:(exclude)${STUDY}/results/jobs/${r.step.job}`);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      git('add', '-A', '--', ...paths, ...exclude);

      const staged = git('diff', '--cached', '--name-only', '--', ...paths);

      if (!staged) return false;
      // only the campaign's record paths are committed (the pathspec limits the commit; other staged paths stay staged)
      git('commit', '-q', '-m', `${message}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01DuunkPYwm3QD18999gfBpZ`, '--', ...paths, ...exclude);
      event('commit', { message, head: git('rev-parse', 'HEAD'), files: staged.split('\n').length });
      return true;
    } catch (e) {
      event('commit-retry', { attempt, error: (e as Error).message.slice(0, 300) });
      spawnSync('sleep', ['5']);
    }
  }
  throw new Error('commit failed 5 times');
};
const push = () => {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = spawnSync('git', ['push', 'origin', BRANCH], { cwd: ROOT, encoding: 'utf8' });

    if (r.status === 0) {
      const remote = git('ls-remote', 'origin', BRANCH).split('\t')[0];

      event('push', { head: git('rev-parse', 'HEAD'), remote, equal: remote === git('rev-parse', 'HEAD') });
      pushes++;
      return;
    }
    event('push-retry', { attempt, stderr: r.stderr.slice(-300) });
    spawnSync('sleep', [String(30 * (attempt + 1))]);
  }
  event('push-failed', {}); // not fatal: the records are committed locally; the next push carries them
};

const runRecordStep = (s: Step) => {
  event('record-step', { id: s.id, args: s.args });

  const r = spawnSync(OFF[0]!, [...OFF.slice(1), ...s.args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  const log = path.join(R, 'logs', 'orchestrator', `${s.id.replace(/[^A-Za-z0-9-]/g, '-')}.txt`);

  fs.mkdirSync(path.dirname(log), { recursive: true });
  fs.appendFileSync(log, `${now()} ${s.args.join(' ')}\n${r.stdout}\n${r.stderr}\n rc=${r.status}\n`);
  if (r.status !== 0) {
    failed = `${s.id}: rc=${r.status} ${r.stderr.split('\n').filter(Boolean).slice(-3).join(' | ').slice(0, 600)}`;
    event('failed', { id: s.id, rc: r.status, log: path.relative(ROOT, log) });
  } else event('record-done', { id: s.id, record: s.record });
};

const afterJob = (job: string) => {
  for (const [what, cmd] of [
    ['compress', ['python3', '-I', 'tools/d1dp-campaign/compress-archive.py', job]],
    ['bundle', ['python3', '-I', 'tools/d1dp-campaign/stage-bundle.py', job]]
  ] as const) {
    const r = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 << 20 });

    event(`${what}${r.status === 0 ? '' : '-failed'}`, { job, rc: r.status, tail: (r.stdout + r.stderr).trim().split('\n').slice(-2).join(' | ').slice(0, 400) });
    if (r.status !== 0 && what === 'bundle') failed = `bundle ${job}: rc=${r.status}`;
    // a compression refusal (disk headroom, a reader) is not fatal: the archive stays uncompressed and is retried later
  }
};

const launch = (s: Step) => {
  const job = s.job!;
  const resume = fs.existsSync(path.join(R, 'jobs', job, 'job.json'));
  const unit = unitOf(job);
  const log = path.join(R, 'logs', `${job}.txt`);
  const args = [...s.args, ...(resume ? ['--resume'] : [])];

  running.set(s.id, { step: s, unit, started: now(), resume });
  event('launch', { id: s.id, unit, resume });

  const child = spawn(path.join(ROOT, 'tools/d1dp-campaign/guarded-launch.sh'), [unit, log, '--wait', '--', ...OFF, ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';

  child.stdout.on('data', (d) => (out += String(d)));
  child.stderr.on('data', (d) => (out += String(d)));
  child.on('exit', (code) => {
    running.delete(s.id);

    const sealed = fs.existsSync(path.join(ROOT, s.record));

    if (code === 0 && sealed) {
      event('job-done', { id: s.id, job });
      waitingSince.delete(s.id);
      afterJob(job);
    } else if (code === 3) {
      event('admission-refused', { id: s.id, tail: out.trim().split('\n').slice(-2).join(' | ') });
      waitingSince.set(s.id, Date.now());
    } else if (code === 75) {
      event('job-stopped', { id: s.id, note: 'graceful stop (storage watchdog or SIGTERM); resumes when admitted' });
      waitingSince.set(s.id, Date.now());
    } else {
      failed = `${s.id}: exit ${String(code)} (record sealed: ${sealed}) ${out.trim().split('\n').slice(-3).join(' | ').slice(0, 600)}`;
      event('failed', { id: s.id, code, sealed });
    }
  });
};

const adoptRunning = () => {
  // units left by an earlier orchestrator (it died; they did not): wait for them, never duplicate them
  const out = execFileSync('systemctl', ['--user', 'list-units', 'd1dpc-*', '--state=active', '--plain', '--no-legend'], { encoding: 'utf8' });

  return out
    .split('\n')
    .map((l) => l.trim().split(/\s+/)[0] ?? '')
    .filter((u) => u.endsWith('.service') && !u.startsWith('d1dpc-storage-watch'))
    .map((u) => u.replace(/\.service$/, ''));
};

const main = async () => {
  event('start', { pid: process.pid, host: os.hostname(), head: git('rev-parse', 'HEAD'), max: MAX });

  for (;;) {
    const orphans = adoptRunning().filter((u) => ![...running.values()].some((r) => r.unit === u));

    if (orphans.length) {
      status('waiting for units of an earlier run', { orphans });
      await sleep(30_000);
      continue;
    }
    if (failed) {
      if (running.size) {
        status('failing: waiting for running units', {});
        await sleep(15_000);
        continue;
      }
      status('FAILED', {});
      event('stop-failed', { failed });
      process.exitCode = 1;
      return;
    }
    if (fs.existsSync(stopFile)) {
      if (running.size) {
        status('stopping: waiting for running units', {});
        await sleep(15_000);
        continue;
      }
      status('STOPPED (stop file)', {});
      event('stop-file');
      return;
    }

    let plan: Plan;

    try {
      plan = planNow();
    } catch (e) {
      failed = (e as Error).message.slice(0, 800);
      continue;
    }

    const cur = plan.plan.find((p) => !p.done);

    if (!cur) {
      if (running.size) {
        await sleep(15_000);
        continue;
      }
      status('COMPLETE', {});
      event('complete', { head: git('rev-parse', 'HEAD') });
      return;
    }

    const commitGate = [...cur.commit, ...plan.plan.filter((p) => p !== cur).flatMap((p) => p.commit)];

    if (commitGate.length) {
      const milestone = commitGate.some((f) => /selection\/|slices\/|sequential\.json|FROZEN_CATALOG/.test(f));

      commitRecords(`d1dp-campaign A3: ${cur.cutoff} records (${commitGate.map((f) => path.basename(f)).slice(0, 4).join(', ')}${commitGate.length > 4 ? ', …' : ''})`);
      if (milestone) push();
      continue;
    }

    const steps = [...cur.steps, ...(plan.sequential && cur.cutoff === 'C24' ? [plan.sequential] : [])];
    const record = steps.find((s) => !s.evaluates && !running.has(s.id));

    if (record) {
      // a record-only step reads only sealed records (the planner proposes it only when its inputs are sealed), so it
      // may run while unrelated jobs run; one at a time
      runRecordStep(record);
      continue;
    }

    for (const s of steps.filter((x) => x.evaluates && !running.has(x.id))) {
      if (running.size >= MAX) break;

      const w = waitingSince.get(s.id);

      if (w && Date.now() - w < 10 * 60_000) continue;
      if (running.size >= 1 && (gpuFreeMiB() < 12 * 1024 || memAvailableGiB() < 16)) break;
      launch(s);
      await sleep(20_000); // let the gate's session start before the next launch
    }
    status('running', { cutoff: cur.cutoff, blocked: cur.blocked, pending: steps.map((s) => s.id).slice(0, 20), pushes });
    await sleep(record ? 5_000 : 20_000);
  }
};

process.on('SIGTERM', () => {
  fs.writeFileSync(stopFile, `${now()} SIGTERM\n`);
  event('sigterm', { note: 'stop file written; running units finish' });
});

await main().catch((e) => {
  event('crash', { error: (e as Error).stack?.slice(0, 1500) });
  status('CRASHED', { error: (e as Error).message });
  process.exitCode = 2;
});
