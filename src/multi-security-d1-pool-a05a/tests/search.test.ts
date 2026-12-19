// MSD1-A05A search on a SYNTHETIC fixture door (no market data, no GPU): the production control flow (Search → EvalLab →
// in-process pool) with the miniature schedule; determinism, exact counts, resume equivalence.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { poolDoorPin } from '../../d1-pools/door.ts';
import { MINI, hexOf, seedOf } from '../context.ts';
import { Space, armDomain } from '../domain.ts';
import { openInProcessEvaluator } from '../evaluator.ts';
import { Search } from '../search.ts';
import { identityOf } from '../state.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-search-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const books = ['GDX', 'XME'];
const door = poolFixtureDoor(7, { symbols: books, sessions: 300 });
const pin = poolDoorPin(door);

const sink = { submitted: 0 };
const runOnce = async (name: string, arm: 'seeded' | 'unseeded' | 'plain', fault = {}) => {
  const space = new Space(armDomain(books, arm), arm);
  const ev = await openInProcessEvaluator({
    kind: 'fixture',
    job: name,
    door,
    doorPin: pin,
    cacheRoot: path.join(tmp, 'cache'),
    codeDigest: 'test',
    purpose: 'parity-test',
    fault
  });
  const seed = seedOf('C19', 'TEST', arm, 'search');
  const s = new Search(
    space,
    {
      job: name,
      seed,
      selectionSeeds: [seedOf('C19', 'TEST', arm, 'select', 1), seedOf('C19', 'TEST', arm, 'select', 2)],
      schedule: MINI,
      seeds: [],
      identity: identityOf({ name, arm, seed: hexOf(seed), pin })
    },
    ev,
    path.join(tmp, 'state', name, 'state.json'),
    path.join(tmp, 'state', name, 'points.jsonl')
  );

  try {
    return { r: await s.run(), ev: ev.stats() };
  } finally {
    sink.submitted += ev.stats().requested;
    await ev.close('test');
  }
};

test('a miniature unseeded search runs the whole flow with exact per-stage counts', async () => {
  const { r, ev } = await runOnce('t-unseeded', 'unseeded');

  assert.equal(r.requested.screen, MINI.screen.calls * MINI.screen.size);
  assert.equal(r.requested.nsga, MINI.nsga.islands * MINI.nsga.population * MINI.nsga.generations);
  assert.ok(r.requested.rung1! <= MINI.rung1.centres * MINI.rung1.n);
  assert.ok(r.core <= 96 + 64 + 96 + 32 + 32 + 32);
  assert.equal(r.shortlist.length, MINI.shortlist.size);
  assert.equal(
    ev.requested,
    Object.values(r.requested).reduce((a, x) => a + x, 0),
    'the evaluator saw exactly the logical requests'
  );
  for (const x of r.shortlist) assert.ok(Number.isFinite(x.selection.robust));
});

const strip = (r: Awaited<ReturnType<typeof runOnce>>['r']) => JSON.stringify({ ...r, job: null });

const runResumable = async (name: string, arm: 'unseeded' | 'seeded' | 'plain', fault: Record<string, number>) => {
  let attempts = 0;
  const s0 = sink.submitted;

  for (;;) {
    attempts++;
    try {
      const x = await runOnce(name, arm, attempts === 1 ? fault : {});

      return { r: x.r, attempts, submitted: sink.submitted - s0 };
    } catch (e) {
      if (attempts > 1) throw e;
      if (!/injected/.test(String((e as Error).message ?? e))) throw e;
    }
  }
};

test('deterministic: two uninterrupted runs of one job definition give identical results', async () => {
  const a = await runOnce('det-a', 'unseeded');
  const b = await runOnce('det-b', 'unseeded');

  assert.equal(strip(a.r), strip(b.r));
});

test('resume equivalence: a worker loss or a graceful stop at any stage resumes to the uninterrupted result', async () => {
  const control = await runOnce('ctl', 'seeded');

  for (const [i, k] of [1, 50, 97, 130, 200, 260, 330, 390].entries())
    for (const kind of ['afterFresh', 'stopAfterFresh'] as const) {
      const x = await runResumable(`res-${i}-${kind}`, 'seeded', { [kind]: k });

      assert.equal(x.attempts, 2, `${kind} ${k}: interrupted once`);
      assert.equal(strip(x.r), strip(control.r), `${kind} ${k}: identical to the uninterrupted control`);
      assert.ok(
        x.submitted >= Object.values(control.r.requested).reduce((a, v) => a + v, 0),
        'attempt-level submissions never fall below the logical requests (no free retries)'
      );
    }
});
