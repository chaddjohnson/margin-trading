// MSD1-A03 NON-OFFICIAL in-process CPU pool for pool items (purpose cpu-reference / diagnostic only): the canonical CPU
// reference of GPU Phase 12 (src/d1-pools/evaluate.ts evaluatePool / evaluatePoolDetail, envelopeOfPool for a risk item —
// exactly what src/gpu-phase12/cpuEvalWorker.ts returns). Used for the pre-freeze dry run of the A03 pipeline and for
// CPU reference checks on development doors; its results are never official evidence (standard §9.8).
import type { Task } from '../../../src/gpu-backend/client.ts';
import type { PoolLike } from '../../../src/gpu-backend/lab.ts';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import type { PoolCandidate, PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';

export class CpuPoolA03 implements PoolLike {
  stopping: string | null = null;
  completed = 0;

  constructor(readonly door: PoolDoor) {
    assertNonOfficialCpuRun('tools/multi-security-d1-pool/a03/cpuPoolA03.ts');
  }

  async start() {}

  async run<T>(tasks: Task[], onResult: (task: Task, value: T, ms: number) => void) {
    for (const t of tasks) {
      if (this.stopping) break;

      const x = t as unknown as { pool: PoolCandidate; options: PoolEvalOptions; detail?: boolean; risk?: boolean };
      const t0 = performance.now();
      const record = (x.detail ? evaluatePoolDetail : evaluatePool)(this.door, x.pool, x.options);
      let value: unknown = record;

      if (x.risk) {
        const r = runPoolCandidate(this.door, x.pool, x.options, Boolean(x.detail), false, { cache: false });

        value = { ...record, envelope: envelopeOfPool(this.door, r, x.options) };
      }
      this.completed++;
      onResult(t, value as T, performance.now() - t0);
    }
  }

  requestStop(reason: string) {
    this.stopping = reason;
  }

  async close() {}
}
