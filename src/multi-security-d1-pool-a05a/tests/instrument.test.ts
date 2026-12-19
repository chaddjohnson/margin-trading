// The A05A core's copy of Study 5's Latin hypercube equals the original (src/study5-gdx-b5-three-etf/grid.ts) exactly,
// for the instrument's shapes and several seeds, so SD04's neighbourhood instrument is reproduced, not re-invented.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { latinOffsets as original } from '../../study5-gdx-b5-three-etf/grid.ts';
import { Rng } from '../../optimizer/rng.ts';
import { latinOffsets } from '../instrument.ts';
import { COLUMNS, seedOf } from '../context.ts';

test('latinOffsets is identical to Study 5\'s (every value, every shape used)', () => {
  for (const [n, dims] of [[128, COLUMNS], [8, COLUMNS], [16, 14], [1, 3], [64, 70]] as const)
    for (const k of [0, 1, 2]) {
      const seed = seedOf('latin-identity', n, dims, k);

      assert.deepEqual(latinOffsets(n, dims, new Rng([...seed])), original(n, dims, new Rng([...seed])), `${n}×${dims} #${k}`);
    }
});
