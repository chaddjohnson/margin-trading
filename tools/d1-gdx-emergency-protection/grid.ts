// The row runner of every stage (PROTOCOL.md §5, §9, §11): one continuous causal simulation per logical row on one
// door, analysed against the baseline run on the same door and options, one JSON line per row (append; a rerun skips
// rows already written with the same stage key). Sharded: rows with index % shards = shard.
//   grid.ts --door DEV|VAL|FINAL --out <dir> --shard i --shards N [--stress <name>]
// Stresses (development only, report-only): next-open | slip20 | cost10 | cost20 | rate14, on BASE and every
// T = 800 bps row (each compared with BASE under the same stress).
import fs from 'node:fs';
import path from 'node:path';
import { openDoor, type DoorKind, specOf } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import { analyzeRow, baseContextOf, windowsFor } from '../../src/d1-gdx-emergency-protection/analysis.ts';
import { grid } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { nOriginal, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { argOf, codeDigest, storageGuard } from './common.ts';

const stresses: Record<string, EvalOptions['friction']> = {
  'next-open': { stopFill: 'next-open' },
  slip20: { stopSlippageBps: 20 },
  cost10: { costBps: 10 },
  cost20: { costBps: 20 },
  rate14: { rate: 0.14 }
};

const kind = argOf('door') as DoorKind;
const out = argOf('out');
const shard = Number(argOf('shard', '0'));
const shards = Number(argOf('shards', '1'));
const stress = argOf('stress', 'none');

if (!['DEV', 'VAL', 'FINAL'].includes(kind)) throw new Error(`unknown door ${kind}`);
if (stress !== 'none' && (kind !== 'DEV' || !stresses[stress])) throw new Error(`stress ${stress} is not declared for ${kind}`);

const code = codeDigest().digest;
const spec = specOf(kind);
const stageKey = `${kind}|${stress}|${code}|${spec.pins.GDX.sha256}|${spec.pins.VGT.sha256}`;
const file = path.join(out, `shard-${shard}-of-${shards}.jsonl`);
const options: EvalOptions = stress === 'none' ? vOptions : { ...vOptions, friction: stresses[stress] };
const rows = grid().filter((r) => (stress === 'none' ? true : r.tBps === null || r.tBps === 800)).filter((r) => r.index % shards === shard);

fs.mkdirSync(out, { recursive: true });

const done = new Set<string>();

if (fs.existsSync(file))
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;

    const x = JSON.parse(line) as { id: string; stageKey: string };

    if (x.stageKey !== stageKey) throw new Error(`${file}: a line from another stage key (${x.stageKey}); refusing to mix`);
    done.add(x.id);
  }

storageGuard(`grid ${kind} shard ${shard}`);

const t0 = Date.now();
const door = await openDoor(kind, `grid ${kind}${stress === 'none' ? '' : ` stress ${stress}`} shard ${shard}/${shards}`);
const subject = nOriginal();
const windows = windowsFor(kind, door.to);
const boundaries = [...new Set(windows.filter((w) => w.from !== null).map((w) => w.from!))];
const base = baseContextOf(runRow(door, subject, null, options, boundaries));
let n = 0;

console.error(`[d1gep] ${kind} ${stress} shard ${shard}/${shards}: ${rows.length} rows, ${done.size} already done; door ${door.name} ${door.from} → ${door.to}`);

for (const row of rows) {
  if (done.has(row.id)) continue;

  const r0 = Date.now();
  const run = runRow(door, subject, row.policy, options, boundaries);
  const rec = analyzeRow(row, run, base, windows);

  fs.appendFileSync(file, `${JSON.stringify({ stageKey, stage: kind, stress, code, ...rec, ms: Date.now() - r0 })}\n`);
  n++;
  if (n % 100 === 0) {
    const free = storageGuard(`grid ${kind} shard ${shard}`);
    const mem = process.memoryUsage();

    console.error(`[d1gep] ${n} rows in ${((Date.now() - t0) / 1000).toFixed(0)} s; rss ${(mem.rss / 2 ** 20).toFixed(0)} MiB; free ${free.toFixed(0)} GiB`);
    (globalThis as { gc?: () => void }).gc?.();
  }
}

fs.writeFileSync(
  `${file}.done`,
  `${JSON.stringify({ stageKey, rows: rows.length, written: n, skipped: done.size, seconds: (Date.now() - t0) / 1000, finished: new Date().toISOString() })}\n`
);
console.error(`[d1gep] shard ${shard}/${shards} complete: ${n} rows written in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
