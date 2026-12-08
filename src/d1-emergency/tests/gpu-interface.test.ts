// The GPU interface of the emergency protection, without a GPU (the Apollo parity campaign proves the kernels): the
// encoder (legacy bytes unchanged when OFF; the capability bit and exact integer fields when ON; malformed or unsupported
// tasks refused before any batch), the reachable-domain derivation, the EvalLab's keys and tasks (a legacy item's key and
// task unchanged; an ON item separated by its canonical policies; a malformed item refused before the pool sees it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fixtureDoor } from '../../gpu-phase5/fixtures.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import { decode, levelsOf } from '../../vg-l0-full-joint/space.ts';
import { Rng } from '../../optimizer/rng.ts';
import { encodeTask, type Task } from '../../gpu-backend/encode.ts';
import { CandIn, D1In, FEATURE, SUPPORTED, PROTOCOL_VERSION } from '../../gpu-backend/layout.ts';
import { assignment3Domain, withEmergencyDomain } from '../../gpu-backend/domain.ts';
import { EvalLab, type PoolLike } from '../../gpu-backend/lab.ts';
import { quadOf } from '../../vg-l0-full-joint/space.ts';
import { EmergencyConfigError } from '../config.ts';
import { fixedDomain, fullSearchDomain } from '../domain.ts';

const door = fixtureDoor(2, 420);
const rng = Rng.from('d1-emergency', 'gpu-interface');
const cfgs = Array.from({ length: 6 }, () =>
  decode(
    levelsOf('coarse').map((l) => rng.int(l)),
    'coarse'
  )
);
const AND = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;
const taskOf = (i: number, extra: Partial<Task> = {}): Task => ({
  k: `t${i}`,
  quad: quadOf(cfgs[i]!),
  controls: cfgs[i]!.controls,
  options: vOptions,
  detail: false,
  ...extra
});
const d1At = (b: 0 | 1) => CandIn.offsets.d1! + b * D1In.size;

// GPU Phase 12: protocol v6 (batch kinds: legacy / D1 pool; the legacy layouts below are unchanged); GPU Phase 13: protocol
// v7 (the unconditional maximum hold, bit 42, in the former padding int of GbD1In: every layout size unchanged); GPU Phase
// 14: protocol v8 (the post-cap reentry cooldown, bit 43, an allocator rule: only the pool structs grow; the legacy
// layouts below are unchanged)
test('protocol v8 and the capability bits: F_D1_EMERGENCY (bit 40), F_D1_HOLD_CAP (bit 42) and F_D1_CAP_COOLDOWN (bit 43) are supported, bits 36–39 are not', () => {
  assert.equal(PROTOCOL_VERSION, 8);
  assert.equal(FEATURE.D1_EMERGENCY, 1n << 40n);
  assert.equal(FEATURE.D1_HOLD_CAP, 1n << 42n);
  assert.equal(FEATURE.D1_CAP_COOLDOWN, 1n << 43n);
  assert.ok((SUPPORTED & FEATURE.D1_HOLD_CAP) !== 0n);
  assert.ok((SUPPORTED & FEATURE.D1_CAP_COOLDOWN) !== 0n);
  assert.ok((SUPPORTED & FEATURE.D1_EMERGENCY) !== 0n);
  for (const b of [36n, 37n, 38n, 39n]) assert.equal(SUPPORTED & (1n << b), 0n);
  assert.equal(D1In.size, 152);
  assert.equal(CandIn.size, 1064);
});

test('OFF encodes the legacy bytes: no emergency field set, no capability bit', () => {
  for (let i = 0; i < cfgs.length; i++) {
    const legacy = encodeTask(door, taskOf(i), i, 0);

    for (const off of [null, undefined, { version: 1 as const, books: {} }]) {
      const e = encodeTask(door, taskOf(i, { emergency: off }), i, 0);

      assert.ok(e.bytes.equals(legacy.bytes));
      assert.equal(e.features, legacy.features);
    }
    assert.equal(legacy.features & FEATURE.D1_EMERGENCY, 0n);
    for (const b of [0, 1] as const)
      for (const f of ['emOn', 'emT', 'emFamily', 'emN', 'emR', 'capDays'])
        assert.equal(legacy.bytes.readInt32LE(d1At(b) + D1In.offsets[f]!), 0);
  }
});

test('ON encodes each book’s policy as exact integers and raises the capability bit', () => {
  const e = encodeTask(
    door,
    taskOf(0, {
      emergency: { version: 1, books: { 'D1:GDX': AND, 'D1:VGT': { family: 'REC', tBps: 700, rBps: 800 } } }
    }),
    0,
    0
  );
  const at = (b: 0 | 1, f: string) => e.bytes.readInt32LE(d1At(b) + D1In.offsets[f]!);

  assert.ok((e.features & FEATURE.D1_EMERGENCY) !== 0n);
  assert.deepEqual([at(0, 'emOn'), at(0, 'emT'), at(0, 'emFamily'), at(0, 'emN'), at(0, 'emR')], [1, 975, 3, 1, 100]);
  assert.deepEqual([at(1, 'emOn'), at(1, 'emT'), at(1, 'emFamily'), at(1, 'emN'), at(1, 'emR')], [1, 700, 2, 0, 800]);

  // only the VGT book: the GDX book's fields stay 0
  const v = encodeTask(
    door,
    taskOf(0, { emergency: { version: 1, books: { 'D1:VGT': { family: 'NONE', tBps: 1000 } } } }),
    0,
    0
  );

  assert.equal(v.bytes.readInt32LE(d1At(0) + D1In.offsets.emOn!), 0);
  assert.deepEqual(
    ['emOn', 'emT', 'emFamily', 'emN', 'emR'].map((f) => v.bytes.readInt32LE(d1At(1) + D1In.offsets[f]!)),
    [1, 1000, 0, 0, 0]
  );
});

test('malformed or unsupported emergency tasks are refused by the encoder (before any batch)', () => {
  assert.throws(
    () => encodeTask(door, taskOf(0, { emergency: { version: 1, books: { 'D1:GDX': { ...AND, tBps: 990 } } } }), 0, 0),
    EmergencyConfigError
  );
  assert.throws(
    () => encodeTask(door, taskOf(0, { emergency: { version: 2, books: {} } as never }), 0, 0),
    EmergencyConfigError
  );
  assert.throws(
    () =>
      encodeTask(
        door,
        taskOf(0, { options: { ...vOptions, wholeShares: true }, emergency: { version: 1, books: { 'D1:GDX': AND } } }),
        0,
        0
      ),
    EmergencyConfigError
  );
  assert.throws(
    () =>
      encodeTask(
        door,
        taskOf(0, { options: { enabled: { 'D1:VGT': false } }, emergency: { version: 1, books: { 'D1:VGT': AND } } }),
        0,
        0
      ),
    EmergencyConfigError
  );
});

test('the reachable domain: an emergency domain adds F_D1_EMERGENCY (derived by encoding); an OFF domain adds nothing', () => {
  const grid = cfgs[0]!.d1.VGT;
  const base = assignment3Domain(grid);

  assert.equal(base.features & FEATURE.D1_EMERGENCY, 0n);
  assert.equal(withEmergencyDomain(base, grid, { version: 1, books: {} }), base);
  for (const em of [fullSearchDomain(), fixedDomain({ version: 1, books: { 'D1:GDX': AND } })]) {
    const d = withEmergencyDomain(base, grid, em);

    assert.equal(d.features, base.features | FEATURE.D1_EMERGENCY);
    assert.match(d.name, /emergency/);
  }
});

test('EvalLab: a legacy item keeps its key and task; an ON item is keyed by its canonical policies; malformed refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd1em-lab-'));
  const seen: Task[] = [];
  let corrupt: 'none' | 'drop-em' | 'add-em' = 'none';
  const pool: PoolLike = {
    start: async () => undefined,
    run: async <T>(tasks: Task[], onResult: (t: Task, v: T, ms: number) => void) => {
      for (const t of tasks) {
        seen.push(t);

        const em = t.emergency ? { em: Object.fromEntries(Object.keys(t.emergency.books).map((b) => [b, {}])) } : {};

        onResult(
          t,
          {
            id: t.k,
            net: 0,
            ...(corrupt === 'drop-em' ? {} : corrupt === 'add-em' ? { em: { 'D1:GDX': {} } } : em)
          } as T,
          1
        );
      }
    },
    requestStop: () => undefined,
    stopping: null,
    close: async () => undefined
  };
  const lab = new EvalLab({
    study: 'research/zz-d1em-lab-test',
    job: 'j',
    door: 'S2',
    doorPin: 'test',
    purpose: 'parity-test',
    pool,
    backend: 'cpu:test',
    codeDigest: 'test',
    cacheRoot: dir
  });

  try {
    await lab.open();

    const cfg = cfgs[1]!;
    const em = { version: 1 as const, books: { 'D1:GDX': AND } };
    const r = await lab.evalMany([
      { cfg, options: vOptions },
      { cfg, options: vOptions, emergency: null },
      { cfg, options: vOptions, emergency: em },
      {
        cfg,
        options: vOptions,
        emergency: { books: { 'D1:GDX': { rBps: 100, n: 1, tBps: 975, family: 'AND' } }, version: 1 }
      }
    ]);

    // two evaluations: the legacy key (twice: OFF = legacy) and the ON key (twice: the same canonical policies)
    assert.equal(seen.length, 2);
    assert.equal('emergency' in seen[0]!, false, 'a legacy task carries no emergency field');
    assert.deepEqual(seen[1]!.emergency, em);
    assert.ok(seen[1]!.k.startsWith(seen[0]!.k));
    assert.equal(seen[1]!.k.slice(seen[0]!.k.length), `|em1:${JSON.stringify(em)}`);
    assert.equal(r[0]!.id, r[1]!.id);
    assert.equal(r[2]!.id, r[3]!.id);
    assert.notEqual(r[0]!.id, r[2]!.id);
    await assert.rejects(
      () =>
        lab.evalMany([{ cfg, options: vOptions, emergency: { version: 1, books: { 'D1:GDX': { ...AND, n: 11 } } } }]),
      EmergencyConfigError
    );
    await assert.rejects(
      () => lab.evalMany([{ cfg, options: { ...vOptions, wholeShares: true }, emergency: em }]),
      EmergencyConfigError
    );
    assert.equal(seen.length, 2, 'nothing reached the pool');
    // missing or extra emergency outputs are refused on write (fail closed)
    corrupt = 'drop-em';
    await assert.rejects(
      () => lab.evalMany([{ cfg: cfgs[2]!, options: vOptions, emergency: em }]),
      /emergency counters/
    );
    corrupt = 'add-em';
    await assert.rejects(() => lab.evalMany([{ cfg: cfgs[3]!, options: vOptions }]), /carries emergency counters/);
  } finally {
    await lab.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
