// measureB.ts reproduces the Python reference (measure_b.py, verified against its independent single-pass event ledger)
// exactly: value, unrounded maximum and every prefix row, on the committed cross-language vectors.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { composeB, MeasureError, type SliceRecord } from '../measureB.ts';

const file = path.join(import.meta.dirname, 'fixtures', 'measure-b-vectors.json');
const V = JSON.parse(fs.readFileSync(file, 'utf8')) as {
  vectors: { name: string; slices: SliceRecord[]; value: number; dd?: number; prefix: number[] }[];
};

test('the closing example: split and unsplit banked drawdown both 0', () => {
  for (const n of ['example-unsplit', 'example-split']) {
    const v = V.vectors.find((x) => x.name === n)!;

    assert.equal(composeB(v.slices).value(), 0);
  }
});

test('every Python vector reproduced exactly (value, unrounded maximum, prefix)', () => {
  assert.ok(V.vectors.length >= 100);
  for (const v of V.vectors) {
    const m = composeB(v.slices);

    assert.equal(m.value(), v.value, v.name);
    if (v.dd !== undefined) assert.equal(m.DD, v.dd, v.name);
    assert.deepEqual(m.prefix.map((p) => p.ddB), v.prefix, v.name);
  }
});

test('refusals: charge at a carry, a non-start first slice, timestamps out of order', () => {
  const z = { liq: 0, r: 0 };

  assert.throws(() => composeB([{ boundary: { kind: 'carry', charge: 0 }, path: [], end: z }]), MeasureError);
  assert.throws(
    () =>
      composeB([
        { boundary: { kind: 'start' }, path: [], end: z },
        { boundary: { kind: 'carry', charge: 1 }, path: [], end: z }
      ]),
    MeasureError
  );
  assert.throws(
    () => composeB([{ boundary: { kind: 'start', t: 5 }, path: [{ t: 7, ...z }, { t: 6, ...z }], end: z }]),
    MeasureError
  );
});
