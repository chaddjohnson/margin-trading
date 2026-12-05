// MSD1-A03 targeted tests (no official evaluation; no byte after 2024-12-31 is read: doors are refused before any read or
// checked from their pins). Run: GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a03/tests/*.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import * as S from '../../multi-security-d1-pool/space.ts';
import { famOf } from '../../multi-security-d1-pool/qualify.ts';
import { readPins } from '../../multi-security-d1-pool/doors.ts';
import { candidateId } from '../../d1-pools/config.ts';
import { topologyId } from '../../d1-pools/topology.ts';
import {
  poolCandidateOf as a02PoolCandidateOf,
  frozenCandidates as a02Frozen
} from '../../../tools/multi-security-d1-pool/a02/common.ts';
import {
  PoolAdmissionError,
  UNIVERSE,
  admitPool,
  configurationOf,
  configurationsOf,
  foldCandidate,
  foldPrimary,
  frozenCandidates,
  permutedTopology,
  poolCandidateOf,
  poolOf,
  pools,
  referenceTopology,
  tieOrders
} from '../candidates.ts';
import {
  BLOCK,
  COLUMNS,
  a01Families,
  a03Families,
  blockOf,
  familyNames,
  perturbBook,
  unitsA03
} from '../instrument.ts';
import { openA03PoolDoor } from '../doors.ts';
import { poolVerdict, participationOf } from '../evidence.ts';
import { type Row, rankCmp, selectPools } from '../select.ts';
import { chainOf } from '../stages.ts';
import { budgetOf, jobMap } from '../plan.ts';
import { CEILING_EVALUATIONS, doorLogA03, folds, perConfiguration, repoRoot } from '../context.ts';

process.env.GPU_POLICY_PURPOSE ??= 'diagnostic';

test('the 112 pools: sizes 21/35/35/21, categories 26/30/30/26, no 6- or 7-symbol subset, canonical lexical order', () => {
  const P = pools();

  assert.equal(P.length, 112);
  assert.deepEqual(
    [2, 3, 4, 5].map((k) => P.filter((p) => p.size === k).length),
    [21, 35, 35, 21]
  );
  assert.deepEqual(
    ['neither', 'VGT only', 'GDX only', 'both'].map((c) => P.filter((p) => p.category === c).length),
    [26, 30, 30, 26]
  );
  assert.ok(P.every((p) => p.size >= 2 && p.size <= 5));
  assert.ok(
    P.every(
      (p) =>
        p.symbols.join() ===
        [...p.symbols].sort((a, b) => UNIVERSE.indexOf(a as never) - UNIVERSE.indexOf(b as never)).join()
    )
  );
  assert.ok(P.every((p) => p.topology.tieOrder.join() === p.topology.books.map((b) => b.id).join()));
  assert.equal(new Set(P.map((p) => p.topologyId)).size, 112);
});

test('9,072 configurations including 112 primary-only, every identity distinct; 8,960 with an alternate', () => {
  const all = pools().flatMap((p) => configurationsOf(p));

  assert.equal(all.length, 9072);
  assert.equal(new Set(all.map((c) => c.id)).size, 9072);
  assert.equal(new Set(all.map((c) => c.key)).size, 9072);
  assert.equal(all.filter((c) => c.primaryOnly).length, 112);
  assert.equal(all.filter((c) => !c.primaryOnly).length, 8960);
});

test('the hard cap: 0, 6 and 7 books, duplicates, unknown tickers and non-permutation tie orders are refused', () => {
  const refuse = (req: { symbols: unknown[]; tieOrder?: unknown[] }, min?: number) =>
    assert.throws(() => admitPool(req as never, min), PoolAdmissionError);

  refuse({ symbols: [] });
  refuse({ symbols: ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT'] });
  refuse({ symbols: [...UNIVERSE] });
  refuse({ symbols: ['COPX', 'COPX'] });
  refuse({ symbols: ['COPX', 'SPY'] });
  refuse({ symbols: ['COPX', 'DE'], tieOrder: ['COPX'] });
  refuse({ symbols: ['COPX', 'DE'], tieOrder: ['COPX', 'DIS'] });
  refuse({ symbols: ['COPX'] }); // a one-book pool is not a screened pool
  assert.equal(admitPool({ symbols: ['COPX'] }, 1).books.length, 1); // the standalone reference only
});

test('the cap is enforced before any data access: a 6-book or unknown door is refused and nothing is logged or read', async () => {
  const before = fs.existsSync(doorLogA03) ? fs.statSync(doorLogA03).size : 0;

  await assert.rejects(openA03PoolDoor(['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT'], 'D24', 'test'), PoolAdmissionError);
  await assert.rejects(openA03PoolDoor([...UNIVERSE], 'D24', 'test'), PoolAdmissionError);
  await assert.rejects(openA03PoolDoor(['COPX', 'DE'], 'FULL', 'test'), /opens only D21, D23 and D24/);
  await assert.rejects(openA03PoolDoor(['COPX', 'DE'], 'D19', 'test'), /opens only D21, D23 and D24/);
  await assert.rejects(openA03PoolDoor(['COPX', 'SPY'], 'D24', 'test'), /not in the universe/);
  assert.equal(fs.existsSync(doorLogA03) ? fs.statSync(doorLogA03).size : 0, before);
});

test('every A03 door ends before 2025: D21, D23, D24 pins of all seven symbols (no FULL, no validation window)', () => {
  const pins = readPins();

  for (const s of UNIVERSE)
    for (const d of ['D21', 'D23', 'D24'] as const)
      assert.ok(pins.symbols[s as keyof typeof pins.symbols].doors[d].lastRowUtc < '2025-01-01T05:00:00Z', `${s} ${d}`);
  assert.deepEqual(
    folds.map((f) => f.door),
    ['D21', 'D23', 'D24']
  );
  assert.ok(folds.every((f) => f.slice[1] <= '2024-12-31'));
});

test('the Phase 12 mapping equals A02 poolCandidateOf for every frozen candidate and for pools', () => {
  const a02 = a02Frozen();

  for (const f of frozenCandidates()) {
    const g = a02.find((x) => x.symbol === f.symbol && x.role === f.role)!;

    assert.equal(
      candidateId(poolCandidateOf(referenceTopology(f.symbol), [{ symbol: f.symbol, cfg: f.cfgRaw }])),
      candidateId(a02PoolCandidateOf([g]))
    );
    assert.equal(
      candidateId(poolCandidateOf(referenceTopology(f.symbol), [{ symbol: f.symbol, cfg: f.cfg }])),
      candidateId(a02PoolCandidateOf([g]))
    );
  }
  for (const key of ['COPX+DE', 'DIS+GDX+VGT', 'COPX+DE+DIS+GDX+ITB']) {
    const p = poolOf(key);
    const c = configurationsOf(p).find((x) => x.primaryOnly)!;

    assert.equal(
      c.id,
      candidateId(a02PoolCandidateOf(p.symbols.map((s) => a02.find((x) => x.symbol === s && x.role === 'P')!)))
    );
  }
});

test('instrument: on one book with A01’s own rows the draws equal A01’s neighbourhood exactly (105 families)', () => {
  for (const f of frozenCandidates()) {
    const t = referenceTopology(f.symbol);
    const id = candidateId(poolCandidateOf(t, [{ symbol: f.symbol, cfg: f.cfg }]));
    const fams = a01Families(t, { symbol: f.symbol, cfg: f.cfg }, id);

    familyNames().forEach((nm, i) => {
      const a01 = S.neighbourhood(f.cfg, famOf(nm.role, [nm.role, nm.rep, 'C24']));

      assert.equal(fams[i]!.draws.length, a01.length, `${f.symbol} ${f.role} ${nm.role}${nm.rep}`);
      a01.forEach((p, k) => {
        assert.equal(fams[i]!.draws[k]!.id, candidateId(poolCandidateOf(t, [{ symbol: f.symbol, cfg: p.cfg }])));
        assert.equal(fams[i]!.draws[k]!.clipped, p.clipped);
      });
    });
  }
});

test('instrument: the joint Latin hypercube is stratified in every column, deterministic, and selection ≠ confirmation', () => {
  assert.equal(COLUMNS, 98);
  for (const f of familyNames()) {
    const u = unitsA03(f.role, f.rep);

    assert.equal(u.length, 128);
    for (let c = 0; c < COLUMNS; c++) {
      const strata = new Set(u.map((r) => Math.floor(((r[c]! + 1) / 2) * 128)));

      assert.equal(strata.size, 128, `${f.role}${f.rep} column ${c}`);
    }
  }
  assert.notDeepEqual(unitsA03('select', 1)[0], unitsA03('confirm', 1)[0]);
  assert.notDeepEqual(unitsA03('select', 1)[0], unitsA03('select', 2)[0]);
});

test('instrument: common random numbers — a symbol’s perturbation in a row is the same in every pool that holds it', () => {
  const a = poolOf('COPX+DE');
  const b = poolOf('DE+DIS+VGT');
  const de = frozenCandidates().find((f) => f.symbol === 'DE' && f.role === 'P')!;
  const fa = a03Families(
    a.topology,
    a.symbols.map((s) => ({ symbol: s, cfg: frozenCandidates().find((f) => f.symbol === s && f.role === 'P')!.cfg })),
    'x'
  );
  const fb = a03Families(
    b.topology,
    b.symbols.map((s) => ({ symbol: s, cfg: frozenCandidates().find((f) => f.symbol === s && f.role === 'P')!.cfg })),
    'y'
  );
  const deOf = (d: { candidate: { d1: Record<string, unknown> } }) => JSON.stringify(d.candidate.d1['D1:DE']);
  const u = unitsA03('select', 1);

  assert.equal(blockOf('DE'), BLOCK);
  for (let r = 0; r < 20; r++) {
    const want = JSON.stringify(
      poolCandidateOf(referenceTopology('DE'), [{ symbol: 'DE', cfg: perturbBook(de.cfg, u[r]!, blockOf('DE'))!.cfg }])
        .d1['D1:DE']
    );
    const ra = fa[0]!.draws.find((d) => d.row === r);
    const rb = fb[0]!.draws.find((d) => d.row === r);

    if (ra) assert.equal(deOf(ra as never), want);
    if (rb) assert.equal(deOf(rb as never), want);
  }
});

test('tie orders: reversed and left rotation, deduplicated for pairs; the tie order is part of the topology identity', () => {
  assert.deepEqual(
    tieOrders(['COPX', 'DE']).map((t) => t.name),
    ['reversed']
  );
  assert.deepEqual(tieOrders(['COPX', 'DE', 'DIS']), [
    { name: 'reversed', order: ['DIS', 'DE', 'COPX'] },
    { name: 'rotate-left-1', order: ['DE', 'DIS', 'COPX'] }
  ]);

  const p = poolOf('COPX+DE+DIS');
  const t = permutedTopology(p, ['DIS', 'DE', 'COPX']);

  assert.notEqual(topologyId(t), p.topologyId);
  assert.notEqual(
    configurationOf(t, { COPX: 'P', DE: 'P', DIS: 'P' }).id,
    configurationsOf(p).find((c) => c.primaryOnly)!.id
  );
});

test('fold candidates: the then-selected primaries and role holders exist at C19, C21 and C23 for every symbol', () => {
  for (const cut of ['C19', 'C21', 'C23'] as const)
    for (const s of UNIVERSE) {
      assert.ok(foldPrimary(cut, s).primary);
      for (const r of ['actual-profit', 'balanced'] as const) {
        const x = foldCandidate(cut, s, r);

        if (x) assert.equal(x.role, r);
      }
    }
});

test('selection: qualified only; robust net, then lower p90 DD, then identity; ≤ 3 per category; shortfall reported', () => {
  const row = (
    pool: string,
    category: Row['category'],
    key: string,
    id: string,
    q: boolean,
    robust: number,
    p90: number,
    primary = false
  ): Row => ({
    pool,
    category,
    size: 2,
    key,
    id,
    primaryOnly: primary,
    alternates: primary ? 0 : 1,
    qualified: q,
    failed: q ? [] : ['Q3'],
    selectRobust: robust,
    selectP90Dd: p90,
    confirmRobust: robust,
    centreNet: robust
  });
  const rows = [
    row('A+B', 'neither', 'k1', 'dp1-b', true, 100, 20, true),
    row('A+B', 'neither', 'k2', 'dp1-a', true, 100, 20),
    row('A+B', 'neither', 'k3', 'dp1-c', false, 500, 1),
    row('A+C', 'neither', 'k4', 'dp1-d', true, 90, 10, true),
    row('A+D', 'neither', 'k5', 'dp1-e', true, 95, 30, true),
    row('A+E', 'neither', 'k6', 'dp1-f', true, 80, 10, true),
    row('V+X', 'VGT only', 'k7', 'dp1-g', false, 999, 1, true)
  ];
  const s = selectPools(rows);

  assert.equal(s.pools.find((p) => p.pool === 'A+B')!.selected!.id, 'dp1-a'); // tie on robust and p90 → identity
  assert.deepEqual(s.categories[0]!.advanced, ['A+B', 'A+D', 'A+C']);
  assert.equal(s.categories[1]!.advanced.length, 0);
  assert.equal(s.categories[1]!.shortfall, 3);
  assert.equal(s.categories[1]!.researchOnlyReferences[0]!.pool, 'V+X');
  assert.ok(rankCmp(rows[0]!, rows[2]!) > 0);
});

test('chronology: supported iff chained net > 0 and chained marked DD ≤ $40,000', () => {
  const r = (cut: string, net: number, dd: number) => ({
    cut,
    row: {
      label: cut,
      id: `id-${cut}`,
      boundary: '2019-12-31',
      boundaryEquity: 0,
      sliceNet: net,
      sliceDd: dd,
      closes: [{ date: '2020-06-30', equity: net }],
      lots: []
    }
  });

  assert.equal(chainOf([r('C19', 10, 1000), r('C21', 10, 1000), r('C23', 10, 1000)]).supported, true);
  assert.equal(chainOf([r('C19', 10, 41000), r('C21', 10, 1000), r('C23', 10, 1000)]).supported, false);
  assert.equal(chainOf([r('C19', -100, 1000), r('C21', 10, 1000), r('C23', 10, 1000)]).supported, false);
  assert.equal(chainOf([r('C19', 10, 1000), null, r('C23', 10, 1000)]).supported, false);
});

test('Q6 and participation: an unfunded member fails Q6; a < 5 % principal-day share is token (a label, not a veto)', () => {
  const book = (lots: number, pd: number) => ({
    lots,
    wins: 0,
    losses: 0,
    booked: 0,
    principalDays: pd,
    partials: 0,
    open: 0,
    decisions: lots,
    granted: lots,
    refused: 0
  });
  const centre = {
    net: 1,
    dd: 0,
    books: { 'D1:COPX': book(3, 960), 'D1:DE': book(1, 40) },
    envelope: { bankedDdMarked: 0, bankedDdLiquidation: 0, principalLossMarked: 0, principalLossLiquidation: 0 }
  } as never;
  const p = participationOf(centre);

  assert.equal(p['D1:DE']!.status, 'token');
  assert.equal(p['D1:COPX']!.status, 'funded');

  const nb = { p10: 1, p90Dd: 0 } as never;
  const v = poolVerdict(centre, { nb, recs: [centre] }, centre, 1);

  assert.equal(v.gates.Q6, true);

  const unfunded = { ...(centre as object), books: { 'D1:COPX': book(3, 960), 'D1:DE': book(0, 0) } } as never;

  assert.equal(poolVerdict(unfunded, { nb, recs: [unfunded] }, unfunded, 1).gates.Q6, false);
});

test('the job map: unique valid names, 8,960 S4 configurations, the full plan fits the 18 M ceiling with headroom', () => {
  const m = jobMap();
  const b = budgetOf(m);

  assert.equal(new Set(m.jobs.map((j) => j.job)).size, m.jobs.length);
  assert.ok(m.jobs.every((j) => /^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/.test(j.job)));
  assert.equal(
    m.jobs.filter((j) => j.stage === 'S4').reduce((a, j) => a + j.configurations, 0),
    8960
  );
  assert.equal(m.jobs.filter((j) => j.stage === 'S3').length, 112);
  assert.equal(m.jobs.filter((j) => j.stage === 'S5-CH').length, 336);
  assert.equal(perConfiguration, 642);
  assert.ok(b.fits);
  assert.ok(b.plannedUpperBound < CEILING_EVALUATIONS / 2);
  assert.ok(m.jobs.every((j) => j.books >= 1 && j.books <= 5));
});

test('the accepted backend: Phase 12 record 16ca0f29 with an explicit 1–5-book pool capability', () => {
  const f = path.join(repoRoot, 'config', 'gpu-backend', 'acceptance.json');
  const sha = createHash('sha256').update(fs.readFileSync(f)).digest('hex');
  const r = JSON.parse(fs.readFileSync(f, 'utf8')) as {
    status: string;
    poolCapability: { maxBooks: number; sizes: number[] };
  };

  assert.equal(sha, '16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d');
  assert.equal(r.status, 'ACCEPTED');
  assert.equal(r.poolCapability.maxBooks, 5);
  assert.deepEqual(r.poolCapability.sizes, [1, 2, 3, 4, 5]);
});
