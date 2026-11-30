// The FSW CPU runner on worker threads (no forked processes): one shared copy of the dataset, a bounded task queue (each
// worker holds at most one chunk), results in configuration order. Any worker error or unexpected exit rejects the whole
// run and terminates every worker (fail closed, never a hang); an overall timeout does the same.
import { Worker } from 'node:worker_threads';
import { CONFIG_DOUBLES, type FswConfig, type FswDataset, type FswRecord } from './fsw.ts';
import { configArray } from './io.ts';

const share = <T extends Float64Array | Int32Array | Uint8Array>(a: T): T => {
  const sab = new SharedArrayBuffer(a.byteLength);
  const b = new (a.constructor as new (buf: SharedArrayBuffer) => T)(sab);

  b.set(a);
  return b;
};

export const sharedDataset = (ds: FswDataset): FswDataset => ({
  ...ds,
  N: share(ds.N),
  start: share(ds.start),
  dayNumber: share(ds.dayNumber),
  cp: share(ds.cp),
  o: share(ds.o),
  h: share(ds.h),
  l: share(ds.l),
  c: share(ds.c),
  present: share(ds.present),
  rh: [share(ds.rh[0]), share(ds.rh[1]), share(ds.rh[2])]
});

export const runOnWorkers = (
  ds: FswDataset, // shared (sharedDataset)
  configs: readonly FswConfig[],
  workers: number,
  o: { chunk?: number; timeoutMs?: number; crashWorker?: number; crashAfter?: number } = {}
): Promise<FswRecord[]> =>
  new Promise((resolve, reject) => {
    const chunk = o.chunk ?? 8;
    const all = configArray(configs);
    const tasks: { id: number; from: number; to: number }[] = [];

    for (let i = 0; i < configs.length; i += chunk)
      tasks.push({ id: tasks.length, from: i, to: Math.min(configs.length, i + chunk) });

    const results: FswRecord[] = new Array(configs.length);
    const pool: Worker[] = [];
    let next = 0;
    let finished = 0;
    let settled = false;
    const timer = setTimeout(
      () => fail(new Error(`CPU run timed out after ${o.timeoutMs} ms`)),
      o.timeoutMs ?? 3_600_000
    );
    const fail = (e: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const w of pool) void w.terminate();
      reject(e);
    };
    const feed = (w: Worker) => {
      if (next >= tasks.length) return;

      const t = tasks[next++]!;

      w.postMessage({ id: t.id, configs: all.slice(t.from * CONFIG_DOUBLES, t.to * CONFIG_DOUBLES) });
    };

    if (!tasks.length) {
      clearTimeout(timer);
      resolve([]);
      return;
    }
    for (let k = 0; k < Math.min(workers, tasks.length); k++) {
      const w = new Worker(new URL('./worker.ts', import.meta.url), {
        // worker threads share the process's V8 options (--no-maglev included); per-thread V8 flags are not allowed
        workerData: { ds, crashAfter: o.crashWorker === k ? (o.crashAfter ?? 0) : -1 }
      });

      w.on('message', (m: { id: number; records: FswRecord[] }) => {
        const t = tasks[m.id]!;

        m.records.forEach((r, j) => (results[t.from + j] = r));
        finished++;
        if (finished === tasks.length) {
          settled = true;
          clearTimeout(timer);
          for (const x of pool) void x.terminate();
          resolve(results);
        } else feed(w);
      });
      w.on('error', (e) => fail(new Error(`CPU worker ${k} failed: ${e.message}`)));
      w.on('exit', (code) => {
        if (!settled) fail(new Error(`CPU worker ${k} exited (${code}) before the run finished`));
      });
      pool.push(w);
      feed(w);
    }
  });
