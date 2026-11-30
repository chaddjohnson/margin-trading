// A worker thread of the FSW CPU benchmark (bench/cpuRun.ts): the dataset arrives once as SharedArrayBuffer-backed
// views; each task is a chunk of configurations; the worker answers with their records. `crashAfter` (tests only) makes the
// worker throw after that many configurations, to show that the runner fails closed.
import { parentPort, workerData } from 'node:worker_threads';
import { CONFIG_DOUBLES, type FswConfig, type FswDataset, simulate } from './fsw.ts';

const d = workerData as { ds: FswDataset; crashAfter: number };
let done = 0;

parentPort!.on('message', (task: { id: number; configs: Float64Array }) => {
  const out = [];

  for (let i = 0; i < task.configs.length / CONFIG_DOUBLES; i++) {
    if (d.crashAfter >= 0 && done >= d.crashAfter)
      throw new Error(`test hook: worker crash after ${done} configurations`);

    const a = task.configs.subarray(i * CONFIG_DOUBLES, (i + 1) * CONFIG_DOUBLES);
    const cf: FswConfig = {
      family: a[0]!,
      d: a[1]!,
      r: a[2]!,
      wIdx: a[3]!,
      T: a[4]!,
      S: a[5]!,
      H: a[6]!,
      carry: a[7]!,
      c: a[8]!,
      rate: a[9]!
    };

    out.push(simulate(d.ds, cf));
    done++;
  }
  parentPort!.postMessage({ id: task.id, records: out });
});
