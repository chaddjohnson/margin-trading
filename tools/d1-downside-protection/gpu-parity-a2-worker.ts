// CPU reference worker of the RC 3 GPU parity check (gpu-parity.ts): the canonical CPU engine — RC 3's pooled runner and
// its canonical record (src/d1-risk-controls-rc3/run.ts, evaluate.ts) — hashed with the backend's canonical views.
import { parentPort, workerData } from 'node:worker_threads';
import { openPrefixDoor } from '../../src/vg-d1-growth-joint/data.ts';
import { fixtureDoor } from '../../src/gpu-phase2/fixtures.ts';
import { envelopeOf } from '../../src/gpu-phase3/cpuRefWorker.ts';
import { riskOf3 } from '../../src/d1-risk-controls-rc3/risk.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { runWithControls3 } from '../../src/d1-risk-controls-rc3/run.ts';
import { evaluate3, evaluateDetail3 } from '../../src/d1-risk-controls-rc3/evaluate.ts';
import type { Task } from '../../src/gpu-backend/encode.ts';

const door = workerData.fixture !== null && workerData.fixture !== undefined ? fixtureDoor(workerData.fixture, 420) : await openPrefixDoor(workerData.door, `d1-downside-protection GPU parity CPU reference ${workerData.index}`, true);

parentPort!.on('message', (tasks: Task[] | null) => {
  if (tasks === null) {
    parentPort!.close();
    return;
  }

  const out = tasks.map((t) => {
    try {
      const x = runWithControls3(door, t.quad, t.controls, t.options, t.detail, false, { cache: false });
      if (t.risk) {
        // the RC 3 risk reference's envelope must equal the established reference (gpu-phase3 envelopeOf) exactly
        const a = envelopeOf(door, x as never, t.options);
        const e = riskOf3(door, x, t.options).envelope;

        if (JSON.stringify(a) !== JSON.stringify([e.bankedDdMarked, e.bankedDdLiquidation, e.principalLossMarked, e.principalLossLiquidation]))
          throw new Error(`riskOf3 envelope ${JSON.stringify(e)} ≠ envelopeOf ${JSON.stringify(a)}`);
      }

      const rec = t.detail ? evaluateDetail3(door, t.quad, t.controls, t.options) : evaluate3(door, t.quad, t.controls, t.options);

      return { k: t.k, ok: true, books: canonHash(x.books.map(bookView)), pool: canonHash(poolView(x.result)), record: canonHash(rec), envelope: t.risk ? envelopeOf(door, x as never, t.options) : null, d1Risk: t.d1Risk ? riskOf3(door, x, t.options).d1Risk : undefined, trades: x.books.map((b) => b.trades.length), lots: x.result.lots.length };
    } catch (e) {
      return { k: t.k, ok: false, error: (e as Error).message.split('\n')[0] };
    }
  });

  parentPort!.postMessage(out);
});
parentPort!.postMessage('ready');
