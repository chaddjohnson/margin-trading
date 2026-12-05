// GPU Phase 12: the N-book CPU reference (src/d1-pools/) — the allocator equivalence proof (runPoolN on Priority 3's
// four-book topology = runPool, bit for bit, under every option), the overlap with the legacy D1-only path (a pool door
// over GDX/VGT gives the legacy books, pooled replay and record figures), the pool invariants at N = 3…5 (one funded
// slot, virtual books independent of funding, a policy never changes another book), the records' reconciliation and the
// support refusals. Synthetic doors only (no market data).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { fixtureDoor } from '../../gpu-phase5/fixtures.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../vg-d1-growth-joint/evaluate.ts';
import { datasetsOf, poolOptionsOf } from '../../vg-d1-growth-joint/evaluate.ts';
import { runPool } from '../../vg-d1-growth-joint/pool.ts';
import { booksWithControls2 } from '../../d1-risk-controls-rc2/run.ts';
import { evaluateDetailEm, evaluateEm, runWithEmergency } from '../../d1-emergency/evaluate.ts';
import { canonHash, bookView, poolView } from '../../gpu-backend/canon.ts';
import { randomSubjects, emergencyOf } from '../../gpu-phase12/subjects.ts';
import { poolFixtureDoor } from '../../gpu-phase12/fixtures.ts';
import { randomPoolSubjects } from '../../gpu-phase12/poolSubjects.ts';
import { legacySpec, runPoolN } from '../pool.ts';
import { poolDoorFromLegacy } from '../door.ts';
import { topologyOf } from '../topology.ts';
import { PoolConfigError, canonicalCandidate, candidateId } from '../config.ts';
import {
  booksOfPool,
  emOfBooks,
  evaluatePool,
  evaluatePoolDetail,
  rcOfBooks,
  recordOfPool,
  runPoolCandidate
} from '../evaluate.ts';
import type { PoolCandidate } from '../config.ts';

const ro = { cache: false };
const legacyDoors = [1, 4, 6].map((d) => fixtureDoor(d, 420));
const subjects = randomSubjects(12, 'P12-UNIT');
const optionSets: EvalOptions[] = [
  vOptions,
  {},
  { enabled: { 'G:GDX': false, 'G:VGT': false } },
  { enabled: { 'D1:VGT': false, 'G:GDX': false } },
  { ...vOptions, fundFrom: '2017-03-01' },
  { ...vOptions, wholeShares: true },
  { ...vOptions, friction: { stopFill: 'next-open', stopSlippageBps: 25 } },
  { ...vOptions, blackouts: [{ first: '2017-05-01', last: '2017-06-15' }] },
  { ...vOptions, tieOrder: ['G:VGT', 'D1:VGT', 'G:GDX', 'D1:GDX'] },
  { ...vOptions, friction: { costBps: 10, rate: 0.14 }, d1Arm: 'native' }
];

test('runPoolN on the legacy topology = runPool, bit for bit (every lot, decision, mark, drawdown, series)', () => {
  let n = 0;

  for (const door of legacyDoors)
    for (const s of subjects.slice(0, 6))
      for (const o of optionSets)
        for (const first of ['D1', 'G'] as const) {
          const quad = { ...s.quad, first };
          let books;

          try {
            books = booksWithControls2(door, quad, s.controls, o, ro);
          } catch {
            continue; // an option the subject's books refuse (the canonical engine refuses it too)
          }

          const boundaries = door.dates.filter((_d, i) => i % 97 === 50);

          for (const detail of [false, true]) {
            const po = {
              ...poolOptionsOf(door, { ...o, boundaries }, detail),
              recordMarks: detail,
              endIndex: door.sessions - 1
            };
            const { tieOrder, ...poN } = po;
            const a = runPool(datasetsOf(door), books, quad.first, po);
            const b = runPoolN(datasetsOf(door), books, legacySpec(quad.first, tieOrder), poN);

            assert.equal(
              canonHash(poolView(b as never)),
              canonHash(poolView(a)),
              `${door.name} ${s.key} ${JSON.stringify(o)}`
            );
            assert.ok(isDeepStrictEqual(b.markChanges, a.markChanges));
            assert.ok(b.lots.every((l, i) => l.trade === a.lots[i]!.trade)); // the same virtual-trade objects
            n++;
          }
        }
  assert.ok(n > 400, `${n} comparisons`);
});

const legacyCandidate = (s: (typeof subjects)[number], em: unknown): PoolCandidate =>
  canonicalCandidate({
    topology: topologyOf(['GDX', 'VGT']),
    d1: { 'D1:GDX': s.quad.d1.GDX, 'D1:VGT': s.quad.d1.VGT },
    controls: s.controls
      ? Object.fromEntries(Object.entries(s.controls.books).filter(([, c]) => c !== undefined))
      : null,
    emergency: em ?? null
  });

test('overlap: a GDX/VGT pool door = the legacy D1-only path (books, pooled replay, record figures, rc, em)', () => {
  const d1only: EvalOptions = { enabled: { 'G:GDX': false, 'G:VGT': false } };
  let n = 0;

  for (const door of legacyDoors) {
    const pd = poolDoorFromLegacy(door, ['GDX', 'VGT']);

    for (const s of subjects)
      for (const mode of ['off', 'both', 'gdx', 'mixed'] as const) {
        const em = emergencyOf(mode, s.key, 'P12-UNIT');
        const cand = legacyCandidate(s, em);

        for (const o of [
          d1only,
          { ...d1only, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } },
          { ...d1only, fundFrom: '2017-03-01', boundaries: [door.dates[200]!] }
        ]) {
          const legacy = runWithEmergency(door, s.quad, s.controls, em, o, true, false, ro);
          const po = { friction: o.friction, fundFrom: o.fundFrom, boundaries: o.boundaries };
          const pool = runPoolCandidate(pd, cand, po, true, false, ro);

          assert.equal(canonHash(pool.books.map((b) => bookView(b as never))), canonHash(legacy.books.map(bookView)));

          const strip = (r: object) => {
            const { decisions: _d, ...rest } = poolView(r as never);

            return rest;
          };

          assert.equal(canonHash(strip(pool.result)), canonHash(strip(legacy.result)));
          assert.ok(isDeepStrictEqual(pool.result.decisions['D1:GDX'], legacy.result.decisions['D1:GDX']));
          assert.ok(isDeepStrictEqual(pool.result.decisions['D1:VGT'], legacy.result.decisions['D1:VGT']));

          const lrec = (em
            ? evaluateEm(door, s.quad, s.controls, em, o, ro)
            : evaluateEm(door, s.quad, s.controls, null, o, ro)) as unknown as Record<string, unknown>;
          const prec = evaluatePool(pd, cand, po, ro) as unknown as Record<string, unknown>;

          for (const k of [
            'net',
            'realized',
            'unrealized',
            'dd',
            'ddPeakT',
            'ddTroughT',
            'ddRecoveryT',
            'ddDaily',
            'lots',
            'wins',
            'losses',
            'partials',
            'lossSum',
            'worstLoss',
            'largestWin',
            'interest',
            'costs',
            'sessionsHeld',
            'peakPrincipal',
            'peakValue',
            'years',
            'periods',
            'topEpisode',
            'topEpisodeShare',
            'episodes',
            'signature',
            'virtual',
            'sessions',
            'rc'
          ])
            assert.ok(
              isDeepStrictEqual(prec[k], lrec[k]),
              `${k}: ${JSON.stringify(prec[k])} vs ${JSON.stringify(lrec[k])}`
            );
          assert.ok(isDeepStrictEqual(prec.em, lrec.em ?? {}));
          for (const b of ['D1:GDX', 'D1:VGT'])
            assert.ok(
              isDeepStrictEqual((prec.books as Record<string, unknown>)[b], (lrec.books as Record<string, unknown>)[b])
            );
          assert.notEqual(prec.id, lrec.id);
          assert.match(prec.id as string, /^dp1-[0-9a-f]{16}$/);

          const ldet = evaluateDetailEm(door, s.quad, s.controls, em, o, ro) as unknown as { risk: unknown };
          const pdet = evaluatePoolDetail(pd, cand, po, ro);

          assert.ok(isDeepStrictEqual(pdet.risk, ldet.risk));
          n++;
        }
      }
  }
  assert.ok(n >= 400);
});

test('N = 3…5: one funded slot, virtual books independent of funding and of each other, reconciled records', () => {
  for (const n of [3, 4, 5])
    for (const seed of [1, 2]) {
      const door = poolFixtureDoor(seed, { n, sessions: 420, sparse: seed === 2 });
      const t = topologyOf(door.symbols);

      for (const mode of ['off', 'mixed', 'all'] as const)
        for (const s of randomPoolSubjects(t, 8, 'P12-UNIT-N', mode)) {
          const x = runPoolCandidate(door, s.cand, {}, true, false, ro);
          const rec = recordOfPool(door, s.cand, x, {}, rcOfBooks(x.books), emOfBooks(x.books));

          // the books are the standalone books (a funding refusal never feeds back)
          for (const b of x.books) {
            const policy = s.cand.emergency?.books[b.book];
            const only = canonicalCandidate({
              ...s.cand,
              emergency: policy ? { version: 1, books: { [b.book]: policy } } : null
            });
            const alone = runPoolCandidate(
              door,
              only,
              { enabled: Object.fromEntries(t.books.map((y) => [y.id, y.id === b.book])) },
              false,
              false,
              ro
            );

            assert.equal(canonHash(bookView(alone.books[0] as never)), canonHash(bookView(b as never)));
          }
          // one funded slot: lots never overlap
          for (let i = 1; i < x.result.lots.length; i++) {
            const prev = x.result.lots[i - 1]!;

            assert.ok(!prev.open && x.result.lots[i]!.entryT >= prev.fills.at(-1)!.t);
          }
          // the record reconciles
          const sum = x.result.lots.reduce((a, l) => a + l.net, 0);

          assert.ok(Math.abs(sum - (x.result.realized + x.result.unrealized)) < 1e-6 * Math.max(1, Math.abs(sum)));
          for (const b of x.books) {
            const c = rec.books[b.book]!;

            assert.equal(c.decisions, b.trades.length);
            assert.equal(c.granted + c.refused, c.decisions);
          }
          assert.equal(
            Object.values(rec.books).reduce((a, c) => a + c.granted, 0) - x.result.lots.length,
            x.result.funding.filter((f) => f.outcome === 'granted').length - x.result.lots.length
          );
          assert.deepEqual(Object.keys(rec.em), Object.keys(s.cand.emergency?.books ?? {}));
          assert.deepEqual(
            Object.keys(rec.rc),
            t.books.map((b) => b.id)
          );
          assert.equal(rec.id, candidateId(s.cand));
        }
    }
});

test('a policy on one book never changes another book (and OFF books are RC 2 books)', () => {
  const door = poolFixtureDoor(3, { n: 5, sessions: 420 });
  const t = topologyOf(door.symbols);

  for (const s of randomPoolSubjects(t, 6, 'P12-UNIT-ISO', 'off')) {
    const base = booksOfPool(door, s.cand, {}, ro);

    for (const [j, b] of t.books.entries()) {
      const on = canonicalCandidate({
        ...s.cand,
        emergency: { version: 1, books: { [b.id]: { family: 'AND', tBps: 700, n: 2, rBps: 100 } } }
      });
      const books = booksOfPool(door, on, {}, ro);

      books.forEach((x, i) => {
        if (i !== j) assert.equal(canonHash(bookView(x as never)), canonHash(bookView(base[i] as never)));
      });
    }
  }
});

test('refusals: whole shares with a policy, a policy on a disabled book, an unknown book, a missing symbol, N > 5', () => {
  const door = poolFixtureDoor(4, { n: 3, sessions: 300 });
  const t = topologyOf(door.symbols);
  const s = randomPoolSubjects(t, 1, 'P12-UNIT-REF', 'all')[0]!;

  assert.throws(() => evaluatePool(door, s.cand, { wholeShares: true }, ro), PoolConfigError);
  assert.throws(() => evaluatePool(door, s.cand, { enabled: { [t.books[0]!.id]: false } }, ro), PoolConfigError);
  assert.throws(
    () =>
      canonicalCandidate({ ...s.cand, emergency: { version: 1, books: { 'D1:ZZZ': { family: 'NONE', tBps: 700 } } } }),
    PoolConfigError
  );
  assert.throws(() => topologyOf(['A', 'B', 'C', 'D', 'E', 'F']));
  assert.throws(() => topologyOf(['A', 'A', 'C']));

  const other = poolFixtureDoor(4, { symbols: ['XXX', 'YYY'], sessions: 300 });

  assert.throws(() => evaluatePool(other, s.cand, {}, ro), PoolConfigError);
});

test('identity: inactive fields and canonical inputs share one id; topology, tie order and policy distinguish', () => {
  const door = poolFixtureDoor(5, { n: 3, sessions: 300 });
  const t = topologyOf(door.symbols);
  const s = randomPoolSubjects(t, 4, 'P12-UNIT-ID', 'mixed');
  const ids = new Set(s.map((x) => candidateId(x.cand)));

  assert.equal(ids.size, s.length);

  const c = s[0]!.cand;
  const tie = canonicalCandidate({ ...c, topology: topologyOf(door.symbols, [...door.symbols].reverse()) });

  assert.notEqual(candidateId(tie), candidateId(c));

  const b0 = t.books[0]!.id;
  const disabled = canonicalCandidate({
    ...c,
    controls: {
      ...(c.controls ?? {}),
      [b0]: { protectiveStop: { mode: 'on', stopDistanceTenths: 80 }, hold: { mode: 'disabled' } }
    }
  });
  const disabled2 = canonicalCandidate({
    ...disabled,
    d1: {
      ...disabled.d1,
      [b0]: { ...disabled.d1[b0]!, maximumHoldDays: disabled.d1[b0]!.maximumHoldDays + 5, intradayLossBuffer: 17 }
    }
  });

  assert.equal(candidateId(disabled2), candidateId(disabled)); // the inert hold and buffer never enter the identity
  assert.deepEqual(evaluatePool(door, disabled2, {}, ro), evaluatePool(door, disabled, {}, ro));
});
