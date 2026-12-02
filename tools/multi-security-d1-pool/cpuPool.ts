// The CPU worker pool of MSD1-A01 NON-OFFICIAL tools (the P9 study's pool, with the symbol) — src/gpu-phase7/cpuEvalPool.ts (Assignment 3's Pool semantics:
// ≤ inflight tasks per worker, results keyed by task, a dead worker fails the run, a requested stop lets in-flight work
// finish; a task's `risk` flag forwarded) over tools/multi-security-d1-pool/cpuWorker.ts (MSD1-A01 guarded doors).
// Never official optimization evidence: the workers refuse an official purpose.
import { type ChildProcess, fork } from 'node:child_process';
import path from 'node:path';
import { engineExecArgv, maglevDisabled } from '../../src/gpu-backend/runtime.ts';
import { StopRequested } from '../../src/growth140-vgt-s8m/pool.ts';
import type { Task } from '../../src/gpu-backend/client.ts';
import type { PoolLike } from '../../src/gpu-backend/lab.ts';
import type { DoorName, Sym } from '../../src/multi-security-d1-pool/context.ts';
import type { DoorUse } from '../../src/multi-security-d1-pool/doors.ts';

export class CpuPool implements PoolLike {
  private ws: { child: ChildProcess; busy: Map<string, (v: unknown, ms: number) => void> }[] = [];
  private queue: (Task & { resolve: (v: unknown, ms: number) => void })[] = [];
  private stopReason: string | null = null;
  private failure: Error | null = null;
  private waiters: (() => void)[] = [];
  private closing = false;
  completed = 0;
  computeMs = 0;

  constructor(
    readonly workers: number,
    readonly sym: Sym,
    readonly door: DoorName,
    readonly purpose: string,
    readonly inflightPerWorker = 4,
    readonly use: DoorUse = 'engineering'
  ) {}

  async start() {
    for (let i = 0; i < this.workers; i += 4) await Promise.all(Array.from({ length: Math.min(4, this.workers - i) }, () => this.spawn()));
  }

  private spawn() {
    const child = fork(path.join(import.meta.dirname, 'cpuWorker.ts'), [], {
      execArgv: [...(maglevDisabled() ? engineExecArgv : []), '--expose-gc', '--max-old-space-size=3072', '--experimental-transform-types', '--disable-warning=ExperimentalWarning'],
      serialization: 'advanced',
      env: { ...process.env },
      stdio: ['ignore', 'inherit', 'inherit', 'ipc']
    });
    const w = { child, busy: new Map<string, (v: unknown, ms: number) => void>() };

    return new Promise<void>((resolve) => {
      child.on('message', (m: { t: string; k?: string; r?: unknown; e?: string; ms?: number }) => {
        if (m.t === 'ready') {
          this.ws.push(w);
          resolve();
        } else if (m.t === 'res' || m.t === 'err') {
          const done = w.busy.get(m.k!);

          w.busy.delete(m.k!);
          if (m.t === 'err') this.fail(new Error(`evaluation ${m.k} failed: ${m.e}`));
          else {
            this.completed++;
            this.computeMs += m.ms ?? 0;
            done?.(m.r, m.ms ?? 0);
          }
          this.pump();
        }
      });
      child.once('exit', (code, signal) => {
        if (!this.closing) {
          w.busy.clear();
          this.fail(new Error(`CPU worker ${child.pid} exited (${code ?? signal})`));
        }
      });
      child.send({ t: 'door', sym: this.sym, door: this.door, purpose: this.purpose, use: this.use });
    });
  }

  private fail(e: Error) {
    this.failure ??= e;
    this.wake();
  }

  private wake() {
    const w = this.waiters;

    this.waiters = [];
    for (const x of w) x();
  }

  requestStop(reason: string) {
    this.stopReason ??= reason;
    this.wake();
  }

  get stopping() {
    return this.stopReason;
  }

  private get inFlight() {
    return this.ws.reduce((a, w) => a + w.busy.size, 0);
  }

  private pump() {
    if (this.stopReason || this.failure) return this.wake();
    for (const w of this.ws)
      while (w.busy.size < this.inflightPerWorker && this.queue.length) {
        const t = this.queue.shift()!;

        w.busy.set(t.k, t.resolve);
        w.child.send({ t: 'eval', k: t.k, quad: t.quad, controls: t.controls, options: t.options, detail: t.detail, risk: t.risk });
      }
  }

  async run<T>(tasks: Task[], onResult: (task: Task, value: T, ms: number) => void): Promise<void> {
    let left = tasks.length;

    if (!left) return;
    if (this.failure) throw this.failure;
    if (this.stopReason) throw new StopRequested(this.stopReason);
    for (const task of tasks)
      this.queue.push({
        ...task,
        resolve: (v, ms) => {
          onResult(task, v as T, ms);
          left--;
          this.wake();
        }
      });
    this.pump();
    for (;;) {
      if (left === 0) break;
      if ((this.stopReason || this.failure) && this.inFlight === 0) break;
      await new Promise<void>((r) => this.waiters.push(r));
    }
    if (left > 0) {
      this.queue = [];
      if (this.failure) throw this.failure;
      throw new StopRequested(this.stopReason!);
    }
  }

  async close() {
    this.closing = true;
    await Promise.all(
      this.ws.map(
        (w) =>
          new Promise<void>((resolve) => {
            if (w.child.exitCode !== null || w.child.signalCode !== null) return resolve();
            w.child.once('exit', () => resolve());
            if (w.child.connected) w.child.send({ t: 'exit' });
            setTimeout(() => w.child.kill('SIGKILL'), 10000).unref();
          })
      )
    );
  }
}
