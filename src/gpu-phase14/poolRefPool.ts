// gpu-phase14: a bounded pool of D1-pool CPU reference workers (child processes, one door each; src/gpu-phase11/
// cpuRefPool.ts's pattern over poolRefWorker.ts). Non-official by construction (purpose parity-test). A worker that dies
// fails the run (no restart, no silent loss).
import { type ChildProcess, fork } from 'node:child_process';
import path from 'node:path';
import { engineExecArgv, maglevDisabled } from '../gpu-backend/runtime.ts';
import type { PoolDoorSpec } from './poolDoorSpec.ts';
import type { PoolRefResult, PoolRefTask } from './poolRefWorker.ts';

export class PoolRefPool {
  private ws: { child: ChildProcess; busy: boolean }[] = [];
  readonly owner = new Map<string, number>();
  keep = false;
  private failure: Error | null = null;
  private closing = false;

  constructor(
    readonly workers: number,
    readonly door: PoolDoorSpec,
    readonly oldSpaceMb = 3072
  ) {}

  async start() {
    for (let i = 0; i < this.workers; i += 4)
      await Promise.all(
        Array.from({ length: Math.min(4, this.workers - i) }, () => {
          const child = fork(path.join(import.meta.dirname, 'poolRefWorker.ts'), [], {
            execArgv: [
              ...(maglevDisabled() ? engineExecArgv : []),
              '--expose-gc',
              `--max-old-space-size=${this.oldSpaceMb}`,
              '--experimental-transform-types',
              '--disable-warning=ExperimentalWarning'
            ],
            serialization: 'advanced',
            stdio: ['ignore', 'inherit', 'inherit', 'ipc']
          });
          const w = { child, busy: false };

          child.once('exit', (code, signal) => {
            if (!this.closing)
              this.failure ??= new Error(`pool reference worker ${child.pid} exited (${code ?? signal})`);
          });
          this.ws.push(w);
          return new Promise<void>((resolve) => {
            child.once('message', () => resolve());
            child.send({ t: 'door', door: this.door });
          });
        })
      );
  }

  async run(tasks: PoolRefTask[], chunk = 4): Promise<PoolRefResult[]> {
    const out = new Map<string, PoolRefResult>();
    let next = 0;
    let done = 0;

    await new Promise<void>((resolve, reject) => {
      const pump = () => {
        if (this.failure) return reject(this.failure);
        if (done === tasks.length) return resolve();
        for (const w of this.ws) {
          if (w.busy || next >= tasks.length) continue;

          const slice = tasks.slice(next, next + chunk);
          const wi = this.ws.indexOf(w);

          next += slice.length;
          w.busy = true;
          w.child.once('message', (m: { out: PoolRefResult[] }) => {
            for (const r of m.out) {
              out.set(r.k, r);
              this.owner.set(r.k, wi);
            }
            done += m.out.length;
            w.busy = false;
            pump();
          });
          w.child.send({ t: 'tasks', tasks: slice, keep: this.keep });
        }
      };

      for (const w of this.ws) w.child.once('exit', () => setTimeout(pump, 10));
      pump();
    });
    return tasks.map((t) => out.get(t.k)!);
  }

  explain(k: string): Promise<unknown> {
    const wi = this.owner.get(k);

    if (wi === undefined) return Promise.reject(new Error(`no reference worker evaluated ${k}`));
    return new Promise((resolve) => {
      this.ws[wi]!.child.once('message', (m: { x: unknown }) => resolve(m.x));
      this.ws[wi]!.child.send({ t: 'explain', k });
    });
  }

  async release() {
    await Promise.all(
      this.ws.map(
        (w) =>
          new Promise<void>((resolve) => {
            w.child.once('message', () => resolve());
            w.child.send({ t: 'release' });
          })
      )
    );
    this.owner.clear();
  }

  async close() {
    this.closing = true;
    await Promise.all(
      this.ws.map(
        (w) =>
          new Promise<void>((resolve) => {
            if (w.child.exitCode !== null || w.child.signalCode !== null) return resolve();
            w.child.once('exit', () => resolve());
            w.child.send({ t: 'exit' });
          })
      )
    );
  }
}
