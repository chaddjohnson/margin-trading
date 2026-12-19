// MSD1-A05A end-to-end flow on SYNTHETIC prefix-consistent fixture doors (no market data, no GPU): C19 searches (3 arms)
// → C19 confirmation (pooled ten, Q1–Q6, primary, segregated arm leaders, causal reruns) → C21 searches → C21
// confirmation with the C19 fold's slice rows and §5.9 neighbourhood on the longer door; resume equivalence of a
// confirmation job; the pooled result does not depend on the supplementary diagnostic.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { calmFixtureDoor } from '../fixtures.ts';
import { fixturePoolDoorOf, poolDoorPin, type PoolDoor } from '../../d1-pools/door.ts';
import { type Arm, MINI, hexOf, seedOf } from '../context.ts';
import { Space, armDomain } from '../domain.ts';
import { openInProcessEvaluator, type FaultPlan } from '../evaluator.ts';
import { Search, type SearchResult } from '../search.ts';
import { Confirmation } from '../confirm.ts';
import { confirmationInputs, previousFoldOf, spacesOf } from '../flow.ts';
import { primary, robustOrder } from '../select.ts';
import { identityOf } from '../state.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-flow-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const books = ['GDX', 'XME', 'ITB'];
const long = calmFixtureDoor(Number(process.env.A05A_FX_SEED ?? 2), books, 520); // seed 2: a qualified primary
const cut = 300;
// a prefix door: the same sessions cut at `cut` (prefix invariance: the shorter door is a prefix of the longer one)
const prefixOf = (d: PoolDoor, n: number, label: string) =>
  fixturePoolDoorOf(
    label,
    Object.fromEntries(d.symbols.map((s) => [s, d.sym[s]!.history.slice(0, n)])),
    d.symbols
  );
const D19 = prefixOf(long, cut, 'a05a-D19');
const D21 = prefixOf(long, 520, 'a05a-D21');
const MINI_K = 4;
const spaces = spacesOf((arm) => new Space(armDomain(books, arm), arm));

const ev = (job: string, door: PoolDoor, fault: FaultPlan = {}) =>
  openInProcessEvaluator({
    kind: 'fixture',
    job,
    door,
    doorPin: poolDoorPin(door),
    cacheRoot: path.join(tmp, 'cache'),
    codeDigest: 'test',
    purpose: 'parity-test',
    fault
  });

const search = async (cutoff: string, door: PoolDoor, arm: Arm) => {
  const job = `s-${cutoff}-${arm}`;
  const e = await ev(job, door);
  const seed = seedOf(cutoff, 'FX', arm, 'search');
  const s = new Search(
    spaces[arm],
    {
      job,
      seed,
      selectionSeeds: [seedOf(cutoff, 'FX', arm, 'select', 1), seedOf(cutoff, 'FX', arm, 'select', 2)],
      schedule: MINI,
      seeds: [],
      identity: identityOf({ job, seed: hexOf(seed), pin: poolDoorPin(door) })
    },
    e,
    path.join(tmp, 'state', job, 'state.json'),
    path.join(tmp, 'state', job, 'points.jsonl')
  );

  try {
    return await s.run();
  } finally {
    await e.close('t');
  }
};

const confirmation = async (
  cutoff: string,
  door: PoolDoor,
  results: Record<Arm, SearchResult>,
  previous: Parameters<typeof previousFoldOf>[0] extends never ? never : ReturnType<typeof previousFoldOf> | null,
  name = `c-${cutoff}`,
  fault: FaultPlan = {},
  withSupplement = true
) => {
  const inp = confirmationInputs(results, MINI_K);
  const e = await ev(name, door, fault);
  const c = new Confirmation(
    {
      job: name,
      seed: seedOf(cutoff, 'FX', 'confirm', 1),
      confirmationSeeds: [1, 2, 3].map((k) => seedOf(cutoff, 'FX', 'confirm', k)) as [number[], number[], number[]],
      schedule: MINI,
      identity: identityOf({ cutoff, ids: inp.pooled.map((c) => c.id), sup: withSupplement }),
      books,
      ranked: inp.ranked,
      pooled: inp.pooled,
      supplementary: withSupplement ? inp.supplementary : [],
      previous,
      spaces
    },
    e,
    path.join(tmp, 'state', name, 'state.json'),
    path.join(tmp, 'state', name, 'journal.jsonl')
  );

  try {
    return { out: await c.run(door.dates), inp };
  } finally {
    await e.close('t');
  }
};

let c19: Awaited<ReturnType<typeof confirmation>>;
const r19 = {} as Record<Arm, SearchResult>;

test('C19: three arms, confirmation, Q1–Q6, primary (A1), segregated arm leaders, causal reruns', async () => {
  for (const arm of ['seeded', 'unseeded', 'plain'] as const) r19[arm] = await search('C19', D19, arm);
  c19 = await confirmation('C19', D19, r19, null);

  const o = c19.out;

  assert.equal(o.pooled.length, MINI_K);
  assert.ok(o.pooled.some((p) => p.arm === 'plain'), 'the plain arm is protected in the pooled list');
  for (const p of o.pooled) {
    assert.equal(p.requested, 1 + 1 + 8 + p.confirm.unique, '394-form: detail + centre + 8 stresses + unique draws');
    assert.ok(p.detail.checks.centreEqualsSearchRow, 'centre = search row (identity gate)');
    assert.ok(p.detail.checks.detailEqualsCentre, 'detail centre = centre');
  }

  const verdicts = Object.fromEntries(o.pooled.map((p) => [p.id, p.verdict]));
  const want = primary(c19.inp.pooled, verdicts).primary?.id ?? null;

  assert.equal(o.primary, want);
  assert.equal(o.supplementary.pooledPrimaryRecomputed, o.primary);
  assert.equal(o.supplementary.armLeaders.length, 3);
  if (process.env.A05A_PEEK)
    console.log(JSON.stringify({ primary: o.primary, verdicts: o.pooled.map((p) => [p.arm, p.verdict.failed]), leaders: o.supplementary.armLeaders, causal: o.causal }));
  if (process.env.A05A_FX_SEED === undefined) {
    assert.ok(o.primary, 'the calm fixture (seed 2) yields a qualified primary');
    assert.equal(o.causal!.length, books.length + 1, 'size + 1 causal reruns (each book disabled; top episode out)');
    assert.ok(o.causal!.every((c) => c.error === null));
  }
});

test('the pooled result is unchanged by enabling the arm-leader diagnostic', async () => {
  const off = await confirmation('C19', D19, r19, null, 'c-C19-nosup', {}, false);

  assert.equal(off.out.primary, c19.out.primary);
  assert.deepEqual(
    off.out.pooled.map((p) => [p.id, p.verdict.qualified, p.evidence]),
    c19.out.pooled.map((p) => [p.id, p.verdict.qualified, p.evidence])
  );
});

test('a confirmation job interrupted at any call resumes to the uninterrupted result', async () => {
  for (const k of [1, 20, 45, 70]) {
    const name = `c-C19-res-${k}`;

    await assert.rejects(confirmation('C19', D19, r19, null, name, { afterFresh: k }), /injected/);

    const again = await confirmation('C19', D19, r19, null, name);

    assert.equal(JSON.stringify({ ...again.out, job: null }), JSON.stringify({ ...c19.out, job: null }), `k ${k}`);
  }
});

test('C21 confirmation evaluates the C19 fold: slice rows (legacy, flat start) and the §5.9 neighbourhood', async () => {
  const r21 = {} as Record<Arm, SearchResult>;

  for (const arm of ['seeded', 'unseeded', 'plain'] as const) r21[arm] = await search('C21', D21, arm);

  const verdicts = Object.fromEntries(c19.out.pooled.map((p) => [p.id, p.verdict]));
  const armPrimaries = Object.fromEntries(
    (['seeded', 'unseeded', 'plain'] as const).map((a) => [
      a,
      robustOrder(c19.inp.pooled.filter((c) => c.arm === a && verdicts[c.id]?.qualified))[0]?.id ?? null
    ])
  ) as Record<Arm, string | null>;
  const prev = previousFoldOf(c19.out, c19.inp.pooled, D19.dates.at(-1)!, D21.dates[cut]!, armPrimaries);
  const c21 = await confirmation('C21', D21, r21, prev);
  const rows = c21.out.previous!.rows as { role: string; mode: string; period: { boundary: string } | null }[];

  assert.equal(rows.length, prev.rows.filter((r) => r.cand).length * 2);
  for (const r of rows) assert.equal(r.period?.boundary, D19.dates.at(-1));
  assert.ok(c19.out.primary && c21.out.previous!.nbhd!.unique > 0, 'the §5.9 neighbourhood of the C19 primary');
});
