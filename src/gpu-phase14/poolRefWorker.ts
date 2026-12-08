// gpu-phase14: the CPU REFERENCE worker of the D1-pool parity campaign (a child process; purpose parity-test, never an
// optimization score). For each pool task it runs the CPU reference src/d1-pools/evaluate.ts — the books (RC 2's runner,
// the sealed emergency runner per ON book), runPoolN, the search or detailed record — and, for a risk task, the
// risk-envelope reference (src/vg-l0-risk-metrics on the pool's lots). It returns canonical bit-pattern hashes and keeps
// the original objects of the last run until released, so that a mismatch is attributed to its first differing field
// from the original evidence. A configuration the CPU engine refuses (it throws) returns ok = false with the error.
import { bookView, canonHash, poolView } from '../gpu-backend/canon.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../d1-pools/evaluate.ts';
import type { PoolCandidate, PoolEvalOptions } from '../d1-pools/config.ts';
import type { PoolDoor } from '../d1-pools/door.ts';
import { type PoolDoorSpec, resolvePoolDoor } from './poolDoorSpec.ts';

export interface PoolRefTask {
  k: string;
  pool: PoolCandidate;
  options: PoolEvalOptions;
  detail: boolean;
  risk?: boolean;
}

export interface PoolRefResult {
  k: string;
  ok: boolean;
  error?: string;
  books?: string;
  pool?: string;
  record?: string;
  envelope?: number[] | null;
  ms: number;
}

export const poolReference = (door: PoolDoor, t: PoolRefTask) => {
  const t0 = performance.now();

  try {
    // the task's own detail flag, as the legacy reference (cpuRefWorker.ts) and both engines: the per-lot excursion marks
    // (worst/best) and the funding log exist only in a detailed replay (amendment A1)
    const x = runPoolCandidate(door, t.pool, t.options, t.detail, false, { cache: false });
    const rec = t.detail ? evaluatePoolDetail(door, t.pool, t.options) : evaluatePool(door, t.pool, t.options);
    const env = t.risk ? envelopeOfPool(door, x, t.options) : null;

    return {
      result: {
        k: t.k,
        ok: true,
        books: canonHash(x.books.map((b) => bookView(b as never))),
        pool: canonHash(poolView(x.result as never)),
        record: canonHash(rec),
        envelope: env
          ? [env.bankedDdMarked, env.bankedDdLiquidation, env.principalLossMarked, env.principalLossLiquidation]
          : null,
        ms: performance.now() - t0
      } as PoolRefResult,
      original: { rec, books: x.books, pool: x.result }
    };
  } catch (e) {
    return {
      result: { k: t.k, ok: false, error: (e as Error).message, ms: performance.now() - t0 } as PoolRefResult,
      original: null
    };
  }
};

if (process.send) {
  let door: PoolDoor | null = null;
  const kept = new Map<string, unknown>();

  process.on(
    'message',
    async (m: { t: string; door?: PoolDoorSpec; tasks?: PoolRefTask[]; keep?: boolean; k?: string }) => {
      if (m.t === 'door') {
        door = await resolvePoolDoor(m.door!, 'gpu-phase14 pool parity (CPU reference worker)');
        process.send!({ t: 'ready' });
      } else if (m.t === 'tasks') {
        const out = m.tasks!.map((t) => {
          const r = poolReference(door!, t);

          if (m.keep && r.original) kept.set(t.k, r.original);
          return r.result;
        });

        process.send!({ out });
        if (global.gc) global.gc();
      } else if (m.t === 'explain') process.send!({ x: kept.get(m.k!) ?? null });
      else if (m.t === 'release') {
        kept.clear();
        process.send!({ t: 'released' });
      } else if (m.t === 'exit') process.exit(0);
    }
  );
}
