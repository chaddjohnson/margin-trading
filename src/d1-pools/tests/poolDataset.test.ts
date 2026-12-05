// GPU Phase 12: the v3 POOL dataset export (src/gpu-backend/dataset.ts exportPoolDataset) keeps the v2 export's
// publication contract, without a GPU: its payload is exactly the v2 per-symbol payload in the door's symbol order
// behind a 128-byte header; a dataset file is write-once and published atomically; an identical one is reused
// untouched; another dataset under the same name is an explicit conflict; a truncated target is an explicit
// invalid-cache error; writers killed at any time leave no partial target; concurrent writers publish once.
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { DatasetCacheError, exportDataset, exportPoolDataset, isCompleteDataset } from '../../gpu-backend/dataset.ts';
import { DatasetHeader, DatasetHeader3 } from '../../gpu-backend/layout.ts';
import { NAME, testDoor } from '../../gpu-backend/tests/datasetChild.ts';
import { poolDoorFromLegacy } from '../door.ts';
import { POOL_NAME, poolTargetOf, testPoolDoor } from './poolDatasetChild.ts';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gb3ds-test-'));
const child = path.join(import.meta.dirname, 'poolDatasetChild.ts');
const nodeArgs = ['--experimental-transform-types', '--disable-warning=ExperimentalWarning', child];
const sha = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const run = (args: string[]) =>
  new Promise<Record<string, unknown>>((resolve, reject) => {
    const c = spawn(process.execPath, [...nodeArgs, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';

    c.stdout.on('data', (d: Buffer) => (buf += d.toString()));
    c.on('exit', (code) => {
      const line = buf.trim().split('\n').at(-1) ?? '';

      if (code !== 0 || !line.startsWith('{')) reject(new Error(`child exited ${code}: ${buf.slice(-200)}`));
      else resolve(JSON.parse(line) as Record<string, unknown>);
    });
  });

after(() => fs.rmSync(root, { recursive: true, force: true }));

test('the v3 payload is the v2 per-symbol payload (GDX, VGT) behind the 128-byte header; the file is complete', () => {
  const legacy = testDoor(NAME, 'a', 120);
  const pool = poolDoorFromLegacy(legacy, ['GDX', 'VGT']);
  const v2 = fs.readFileSync(exportDataset(legacy, path.join(root, 'v2')).file);
  const v3f = exportPoolDataset(pool, path.join(root, 'v3'));
  const v3 = fs.readFileSync(v3f.file);

  assert.ok(v2.subarray(DatasetHeader.size).equals(v3.subarray(DatasetHeader3.size)));
  assert.equal(v3.toString('latin1', 0, 8), 'GB3DSET1');
  assert.ok(isCompleteDataset(v3));
  assert.ok(!isCompleteDataset(v3.subarray(0, v3.length - 4)));
  assert.deepEqual(v3f.symbols, ['GDX', 'VGT']);
});

test('write-once: an identical dataset is reused untouched; another under the same name is an explicit conflict; a truncated target is invalid', () => {
  const dir = path.join(root, 'once');
  const a = testPoolDoor(POOL_NAME, 'a', 120);
  const b = testPoolDoor(POOL_NAME, 'b', 120);
  const first = exportPoolDataset(a, dir);
  const st = fs.statSync(first.file);
  const again = exportPoolDataset(a, dir);

  assert.equal(first.published, 'created');
  assert.equal(again.published, 'reused');
  assert.equal(fs.statSync(first.file).mtimeMs, st.mtimeMs);
  assert.throws(
    () => exportPoolDataset(b, dir),
    (e: unknown) => e instanceof DatasetCacheError && e.code === 'DATASET_CACHE_CONFLICT'
  );
  assert.equal(sha(first.file), first.sha256);

  const dir2 = path.join(root, 'truncated');

  fs.mkdirSync(dir2);
  fs.writeFileSync(poolTargetOf(dir2), fs.readFileSync(first.file).subarray(0, 300));
  assert.throws(
    () => exportPoolDataset(a, dir2),
    (e: unknown) => e instanceof DatasetCacheError && e.code === 'DATASET_CACHE_INVALID'
  );
});

test('writers killed at arbitrary instants never leave a partial v3 target; every directory is publishable afterwards', async () => {
  const dir = path.join(root, 'killed');
  const door = testPoolDoor(POOL_NAME, 'a', 260);
  const want = exportPoolDataset(door, path.join(root, 'killed-ref')).sha256;
  let killed = 0;

  fs.mkdirSync(dir);
  for (let n = 0; n < 5; n++)
    await new Promise<void>((resolve, reject) => {
      const c = spawn(process.execPath, [...nodeArgs, 'loop', dir], { stdio: ['ignore', 'pipe', 'inherit'] });

      c.stdout.once('data', () => setTimeout(() => c.kill('SIGKILL'), 5 + n * 9));
      c.on('exit', (_code, signal) => {
        if (signal === 'SIGKILL') killed++;
        resolve();
      });
      c.on('error', reject);
    });
  assert.equal(killed, 5);
  for (const k of fs.readdirSync(dir)) {
    const t = poolTargetOf(path.join(dir, k));

    if (fs.existsSync(t)) assert.equal(sha(t), want, `${k}: a published target is the whole dataset`);
    assert.equal(exportPoolDataset(door, path.join(dir, k)).sha256, want);
  }
});

test('concurrent writers of one v3 dataset: one creates, the rest reuse; of two datasets: one is published, the others get the conflict', async () => {
  const dir = path.join(root, 'concurrent');
  const startAt = Date.now() + 1500;

  fs.mkdirSync(dir);

  const same = await Promise.all([0, 1, 2].map(() => run(['write', dir, 'a', '8', String(startAt), '60'])));
  const outcomes = same.flatMap((w) => w.out as { round: number; outcome: string }[]);

  for (let r = 0; r < 8; r++) assert.equal(outcomes.filter((o) => o.round === r && o.outcome === 'created').length, 1);
  assert.deepEqual([...new Set(outcomes.map((o) => o.outcome))].sort(), ['created', 'reused']);

  const dir2 = path.join(root, 'conflict');

  fs.mkdirSync(dir2);

  const t2 = Date.now() + 1500;
  const two = await Promise.all(['a', 'b', 'a'].map((tag) => run(['write', dir2, tag, '6', String(t2), '60'])));
  const o2 = two.flatMap((w) => w.out as { round: number; outcome: string }[]);

  for (let r = 0; r < 6; r++) {
    assert.equal(o2.filter((o) => o.round === r && o.outcome === 'created').length, 1);
    assert.ok(
      o2.filter((o) => o.round === r).every((o) => ['created', 'reused', 'DATASET_CACHE_CONFLICT'].includes(o.outcome))
    );
  }
  assert.ok(o2.some((o) => o.outcome === 'DATASET_CACHE_CONFLICT'));
});
