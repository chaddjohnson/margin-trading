// MSD1-A05A evaluators. ONE control flow (src/gpu-backend/lab.ts EvalLab: keys, dedupe, archive, delivered-record checks)
// over three pools:
//   fixture        an in-process CPU pool on a SYNTHETIC door (no market data, no GPU): the offline acceptance backend
//                  behind the same production control flow (brief §4). Purpose: a non-official one (parity-test).
//   cpu-reference  the same in-process pool on a REAL pinned door (purpose cpu-reference / parity-test): the CPU arm of
//                  the CPU/GPU mini-optimization. Real data → needs the dispatch authority (authority.ts).
//   official       openOfficialGpuSession → GpuPool → EvalLab inside the job's openJob context (repository policy §9);
//                  needs the dispatch authority with gpu: true and a current acceptance record. Disabled by default.
// The in-process pool delivers exactly the GPU pool's value shape (src/gpu-phase14/cpuEvalWorker.ts): the CPU reference
// record (evaluatePool / evaluatePoolDetail), plus `envelope` (envelopeOfPool) for a risk task.
//
// Counting (ER-2): `requested` is the number of items this process SUBMITTED (duplicates and archive hits included;
// EvalLab's own fresh/hits do not count an in-call duplicate). Budget charges are made by the runner per attempt from
// these counters; the search keeps its own deterministic per-stage tallies.
import os from 'node:os';
import path from 'node:path';
import type { PoolDoor } from '../d1-pools/door.ts';
import type { PoolCandidate, PoolEvalOptions } from '../d1-pools/config.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../d1-pools/evaluate.ts';
import { EvalLab, type PoolItem, type PoolLike, StopRequested } from '../gpu-backend/lab.ts';
import type { Task } from '../gpu-backend/encode.ts';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { STUDY } from './context.ts';
import type { Rec } from './fitness.ts';
import { AuthorityError, type Scope, requireDispatchAuthority } from './authority.ts';

export type EvaluatorKind = 'fixture' | 'cpu-reference' | 'official';

export interface Evaluator {
  readonly kind: EvaluatorKind;
  readonly door: string;
  readonly backend: string;
  requested: number; // items submitted by this process (this attempt)
  calls: number;
  eval(items: readonly PoolItem[], tag: string): Promise<Rec[]>;
  stats(): { requested: number; calls: number; fresh: number; hits: number; evalMs: number };
  requestStop(reason: string): void;
  close(reason: string): Promise<void>;
}

// ----- faults (tests only: an injected interruption at an exact evaluation count) -----
export interface FaultPlan {
  afterFresh?: number; // throw a worker-loss error after this many fresh evaluations of this attempt
  stopAfterFresh?: number; // request a graceful stop after this many
  killAfterFresh?: number; // SIGKILL this process after this many (crash-safety tests run in a child process)
}
export class WorkerLost extends Error {}

// the in-process CPU pool (fixture / cpu-reference): tasks in submission order, one at a time
export class InProcessPool implements PoolLike {
  stopping: string | null = null;
  fresh = 0;

  constructor(
    private readonly door: PoolDoor,
    private readonly fault: FaultPlan = {}
  ) {}

  async start() {}

  async run<T>(tasks: Task[], onResult: (task: Task, value: T, ms: number) => void) {
    for (const t of tasks) {
      if (this.stopping) throw new StopRequested(this.stopping);

      const x = t as unknown as { pool: PoolCandidate; options: PoolEvalOptions; detail: boolean; risk?: boolean };
      const t0 = performance.now();
      const o = x.options ?? {};
      const record = (x.detail ? evaluatePoolDetail : evaluatePool)(this.door, x.pool, o);
      let value: unknown = record;

      if (x.risk) {
        const run = runPoolCandidate(this.door, x.pool, o, Boolean(x.detail), false, { cache: false });

        value = { ...record, envelope: envelopeOfPool(this.door, run, o) };
      }
      onResult(t, value as T, performance.now() - t0);
      this.fresh++;
      if (this.fault.killAfterFresh !== undefined && this.fresh >= this.fault.killAfterFresh)
        process.kill(process.pid, 'SIGKILL');
      if (this.fault.afterFresh !== undefined && this.fresh >= this.fault.afterFresh)
        throw new WorkerLost(`injected worker loss after ${this.fresh} fresh evaluations`);
      if (this.fault.stopAfterFresh !== undefined && this.fresh >= this.fault.stopAfterFresh)
        this.requestStop(`injected stop after ${this.fresh} fresh evaluations`);
    }
  }

  requestStop(reason: string) {
    this.stopping ??= reason;
  }

  async close() {}
}

export class LabEvaluator implements Evaluator {
  requested = 0;
  calls = 0;

  constructor(
    readonly kind: EvaluatorKind,
    readonly lab: EvalLab,
    readonly door: string,
    readonly backend: string
  ) {}

  async eval(items: readonly PoolItem[], tag: string): Promise<Rec[]> {
    this.requested += items.length;
    this.calls++;
    return (await this.lab.evalMany(items as PoolItem[], tag)) as unknown as Rec[];
  }

  stats() {
    return {
      requested: this.requested,
      calls: this.calls,
      fresh: this.lab.fresh,
      hits: this.lab.hits,
      evalMs: Math.round(this.lab.evalMs)
    };
  }

  requestStop(reason: string) {
    this.lab.pool.requestStop(reason);
  }

  async close(reason: string) {
    await this.lab.close(reason);
  }
}

export interface InProcessOptions {
  kind: 'fixture' | 'cpu-reference';
  job: string;
  door: PoolDoor;
  doorPin: string;
  cacheRoot: string;
  codeDigest: string;
  purpose?: string; // default GPU_POLICY_PURPOSE; must be non-official
  fault?: FaultPlan;
  maxFresh?: number;
  // a real (pinned) door: the owner's itemized authority, checked here (fail closed) before the Lab opens
  authority?: { scope: Scope; doorName: string; repoRoot: string; env?: NodeJS.ProcessEnv };
}

// the fixture / CPU-reference evaluator (CPU, non-official purpose; a real door needs the caller's authority check)
export const openInProcessEvaluator = async (o: InProcessOptions): Promise<LabEvaluator> => {
  const purpose = assertNonOfficialCpuRun(`MSD1-A05A ${o.kind} evaluator`, o.purpose ?? null);

  if (o.kind === 'fixture' && !o.door.name.startsWith('fixture:'))
    throw new Error(`the fixture evaluator runs only on a synthetic door (got ${o.door.name})`);
  if (o.kind === 'cpu-reference' && o.door.name.startsWith('fixture:'))
    throw new Error('the CPU reference evaluator is for a real pinned door');
  if (o.kind === 'cpu-reference') {
    if (!o.authority) throw new AuthorityError('NO-AUTHORITY', 'a CPU reference evaluation on a real door needs authority');
    requireDispatchAuthority({ scope: o.authority.scope, job: o.job, door: o.authority.doorName, gpu: false, repoRoot: o.authority.repoRoot, env: o.authority.env });
  }

  const pool = new InProcessPool(o.door, o.fault);
  const backend = `cpu:in-process:${o.kind}:${os.hostname()}`;
  const lab = new EvalLab({
    study: STUDY,
    job: o.job,
    door: o.door.name,
    doorPin: o.doorPin,
    purpose,
    pool,
    backend,
    codeDigest: o.codeDigest,
    cacheRoot: path.resolve(o.cacheRoot),
    ...(o.maxFresh !== undefined ? { maxFresh: o.maxFresh } : {})
  });

  await lab.open();
  return new LabEvaluator(o.kind, lab, o.door.name, backend);
};
