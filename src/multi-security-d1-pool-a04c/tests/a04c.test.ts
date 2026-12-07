// MSD1-A04C tests (PROTOCOL.md §10). Development data only (A01's verified D19/D21 door files; nothing after 2024-12-31):
// admission before any data access, the 56 pools, the bank, the selectors on synthetic training records (gate, ties,
// missing, empty), the chain with abstention, the replay layer's identity with a sealed A03/A04 fold record, and the
// FUTURE-DATA MUTATION test (prices after the cutoff altered: the training-door metrics and the selection inputs are
// unchanged).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a04c/tests/a04c.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { MarketSession } from '#types';
import { poolDoorOf, poolSymDoorOf } from '../../d1-pools/door.ts';
import { doorSessions, doorSpecs, readPins } from '../../multi-security-d1-pool/doors.ts';
import { chronology, repoRoot } from '../../multi-security-d1-pool/context.ts';
import { textOf } from '../../multi-security-d1-pool/records.ts';
import { LIMITS, foldOf, doorLogA04C } from '../context.ts';
import { A04CAdmissionError, admitSymbolsA04C, assertA04CDoor, openA04CPoolDoor, poolsA04C } from '../doors.ts';
import { evidenceA01, holderOf, selectionA01 } from '../bank.ts';
import { primaryConfig, s3Order, worstYearOf } from '../configs.ts';
import { outer, train, gateOf, type TrainMetrics } from '../replay.ts';
import { type TrainEntry, assertTrainingRecord, poolChoices, uChoice } from '../select.ts';
import { chainOfRows } from '../chains.ts';
import { readSealedAny } from '../records.ts';

const logLines = () =>
  fs.existsSync(doorLogA04C) ? fs.readFileSync(doorLogA04C, 'utf8').split('\n').filter(Boolean).length : 0;

test('admission refuses COPX, zero, six, seven, duplicate and unknown books before any door is read', async () => {
  const bad: string[][] = [
    ['COPX'],
    ['COPX', 'DE'],
    [],
    ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'],
    ['COPX', 'DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'],
    ['DE', 'DE'],
    ['DE', 'SPY'],
    ['de']
  ];
  const before = logLines();

  for (const b of bad) {
    assert.throws(() => admitSymbolsA04C(b), A04CAdmissionError, b.join('+'));
    await assert.rejects(openA04CPoolDoor(b, 'D21', 'A04C test (must be refused)'), A04CAdmissionError, b.join('+'));
  }
  assert.match(
    String(
      (() => {
        try {
          admitSymbolsA04C(['COPX', 'DE']);
        } catch (e) {
          return (e as Error).message;
        }
      })()
    ),
    /denylisted/
  );
  await assert.rejects(openA04CPoolDoor(['DE'], 'FULL', 'A04C test'), A04CAdmissionError);
  assert.throws(() => assertA04CDoor('D25'), A04CAdmissionError);
  assert.throws(() => holderOf('C19', 'COPX', 'robust-profit'), /denylisted/);
  assert.throws(() => evidenceA01('C19', 'COPX'), /denylisted/);
  assert.throws(() => primaryConfig('C19', ['COPX', 'DE'], null), A04CAdmissionError);
  assert.equal(logLines(), before, 'a refused request wrote no door-log line');
  for (const d of ['D19', 'D21', 'D23', 'D24']) assert.ok(doorSpecs[d as 'D19'].last <= '2024-12-31');
});

test('the 56 COPX-free pools of 2–5 books', () => {
  const p = poolsA04C();
  const n = (f: (x: (typeof p)[number]) => boolean) => p.filter(f).length;

  assert.equal(p.length, 56);
  assert.deepEqual(
    [2, 3, 4, 5].map((k) => n((x) => x.size === k)),
    [15, 20, 15, 6]
  );
  assert.deepEqual(
    ['neither', 'VGT only', 'GDX only', 'both'].map((c) => n((x) => x.category === c)),
    [11, 15, 15, 15]
  );
  assert.equal(
    n((x) => x.symbols.includes('COPX')),
    0
  );
  assert.equal(new Set(p.map((x) => x.key)).size, 56);
});

test('bank: role holders are the sealed A01 selections; S3 orders by the worst training year', () => {
  for (const cut of ['C19', 'C21', 'C23'] as const)
    for (const s of ['DE', 'GDX', 'VGT']) {
      const sel = selectionA01(cut, s);

      assert.equal(holderOf(cut, s, 'robust-profit')!.label, sel.primaries.D);
      assert.equal(holderOf(cut, s, 'DA-robust-profit')!.label, sel.primaries['D-A']);
    }

  const ev = (label: string, years: Record<string, number>, robust: number, bd = 1000) =>
    ({
      symbol: 'DE',
      label,
      id: label,
      cell: 'D.A0',
      activeInputs: 1,
      qualified: true,
      cfg: {} as never,
      centre: {
        net: 1,
        dd: 1,
        lots: 1,
        years,
        topEpisodeShare: 0,
        episodes: 1,
        signature: label,
        sessionsHeld: 1,
        sessions: 1
      },
      select: { robust, p10: 0, p90Dd: 0 },
      envelope: { centre: { bankedDdLiquidation: bd, principalLossLiquidation: 0 } },
      risk: { openShare: 0, occupancy: 0 }
    }) as Parameters<typeof s3Order>[0][number];
  const a = ev('a', { 2016: 10, 2017: 50, 2018: -5, 2019: 100 }, 900);
  const b = ev('b', { 2016: 20, 2017: 20, 2018: 20, 2019: 20 }, 100);
  const c = ev('c', { 2016: 20, 2017: 30, 2018: 20, 2019: 20 }, 200);
  const d = ev('d', { 2016: 20, 2017: 30, 2018: 20, 2019: 20, 2020: -999 }, 300, 500);

  assert.equal(worstYearOf(a, '2019'), -5);
  assert.equal(worstYearOf(d, '2019'), 20, 'a year after the cutoff is never read');
  assert.deepEqual(
    s3Order([a, b, c, d], '2019').map((x) => x.label),
    ['d', 'c', 'b', 'a']
  );
});

// ----- selectors on synthetic training records -----
const metrics = (net: number, over: Partial<TrainMetrics> = {}): TrainMetrics => {
  const m = {
    id: '',
    door: 'MSD1-A04C-D19-DE+DIS',
    end: '2019-12-31',
    net,
    realized: net,
    unrealized: 0,
    markedDd: 10_000,
    markedDdPeak: null,
    markedDdTrough: null,
    principalLossLiq: 5_000,
    principalLossMarked: 5_000,
    bankedDdLiq: 5_000,
    bankedDdMarked: 5_000,
    lots: 10,
    wins: 5,
    losses: 5,
    funded: [],
    books: {},
    allFunded: true,
    years: {},
    yearsRealized: {},
    worstYear: 0,
    topEpisodeShare: 0,
    episodes: 1,
    occupancy: 0.5,
    openLot: null,
    openShare: null,
    mae: { n: 0, median: null, p10: null, worst: null },
    worstRealized: null,
    interest: 0,
    costs: 0,
    signature: '',
    secondary35: true,
    ...over
  } as Omit<TrainMetrics, 'gate'>;

  return { ...m, gate: gateOf(m) } as TrainMetrics;
};
const entry = (
  pool: string,
  bank: string,
  cap: number | null,
  m: TrainMetrics,
  id = `${pool}|${bank}`
): TrainEntry => ({
  key: `C19|${pool}|${bank}`,
  cut: 'C19',
  pool,
  bank,
  cap,
  id,
  size: pool.split('+').length,
  members: [],
  metrics: { ...m, id }
});

test('selectors: gate, ties, missing holders, abstention and the topology choice', () => {
  const P = 'DE+DIS';
  const bad = metrics(50_000, { markedDd: 45_000 });
  const es = [
    entry(P, 'cap:OFF', null, metrics(30_000), 'S0'),
    entry(P, 'role:robust-profit', null, metrics(30_000), 'S0'),
    entry(P, 'role:actual-profit', null, bad),
    entry(P, 'role:balanced', null, metrics(40_000, { bankedDdLiq: 6_000 })),
    entry(P, 'role:lower-drawdown', null, metrics(40_000, { bankedDdLiq: 4_000 })),
    entry(P, 'cap:5', 5, metrics(30_000)),
    entry(P, 'cap:10', 10, metrics(30_000)),
    entry(P, 'cap:180', 180, metrics(35_000, { principalLossLiq: 26_000 })),
    entry(P, 's3', null, metrics(20_000, { allFunded: false }))
  ];
  const ch = Object.fromEntries(poolChoices('C19', P, es).map((c) => [c.arm, c]));

  assert.equal(ch.S0!.chosen!.id, 'S0');
  assert.equal(ch.S0G!.chosen!.id, 'S0');
  assert.equal(ch.S1!.chosen!.bank, 'role:lower-drawdown', 'the net tie goes to the lower banked DD');
  assert.equal(ch.S1!.eligible, 3);
  assert.equal(
    ch.S4!.chosen!.bank,
    'cap:OFF',
    'identical metrics: OFF first, then the longer cap; a gate failure is never chosen'
  );
  assert.equal(ch.S2!.chosen, null, 'no D-A entry: unavailable');
  assert.match(ch.S2!.reason, /unavailable/);
  assert.equal(ch.S3!.chosen, null, 'S3 fails the gate (a member never funded)');
  assert.equal(ch.S3u!.chosen!.bank, 's3', 'the ungated variant keeps it');

  const allBad = [entry(P, 'cap:OFF', null, bad, 'S0'), entry(P, 'role:robust-profit', null, bad, 'S0')];
  const c2 = Object.fromEntries(poolChoices('C19', P, allBad).map((c) => [c.arm, c]));

  assert.equal(c2.S0!.chosen!.id, 'S0', 'the legacy arm never abstains');
  assert.equal(c2.S0G!.chosen, null);
  assert.equal(c2.S1!.chosen, null);
  assert.equal(c2.S4!.chosen, null);
  assert.match(c2.S4!.reason, /abstain/);

  const Q = 'DE+DIS+GDX';
  const u = uChoice('C19', [
    ...es,
    entry(Q, 'cap:OFF', null, metrics(40_000, { bankedDdLiq: 4_000 })),
    entry(Q, 'role:robust-profit', null, metrics(40_000, { bankedDdLiq: 4_000 }))
  ]);

  assert.equal(u.pool, P, 'equal net and risk: fewer books first');
  assert.equal(uChoice('C19', allBad).chosen, null);
  assert.throws(() => assertTrainingRecord('C19', 'MSD1-A04C-D21-DE+DIS'), /training door/);
  assert.throws(() => assertTrainingRecord('C21', 'MSD1-A04C-D23-DE+DIS'), /training door/);
  assertTrainingRecord('C23', 'MSD1-A04C-D23-DE+DIS');
});

test('chain: an abstained fold is flat, closes the previous lots at 5 bps each and makes the chain incomplete', () => {
  const row = (fold: string, id: string, net: number, openAtEnd: boolean, boundary: string, dd: number) => ({
    row: {
      label: fold,
      id,
      boundary,
      boundaryEquity: 1000,
      sliceNet: net,
      sliceDd: dd,
      closes: [{ date: `${boundary.slice(0, 4)}-12-31x`, equity: 1000 + net }],
      lots: [
        {
          book: 'D1:DE',
          entry: `${boundary.slice(0, 4)}-12-31z`,
          exit: openAtEnd ? null : `${boundary.slice(0, 4)}-12-31z`,
          net: 1,
          mae: 0,
          maeAt: null,
          reason: 'x',
          days: 1
        }
      ]
    },
    slice: { principalLossLiq: 0, bankedDdLiq: 0 }
  });
  const a = row('C19', 'a', 10_000, true, '2019-12-31', 5_000);
  const c = row('C23', 'c', 5_000, false, '2023-12-29', 1_000);
  const x = chainOfRows([a, null, c]);

  assert.equal(x.complete, false);
  assert.equal(x.supported, false);
  assert.equal(x.abstained, 1);
  assert.equal(x.parts[1]!.charge, 50, 'the open lot of C19 is closed at the flat fold');
  assert.equal(x.net, 10_000 + 5_000 - 50);
  assert.match(x.verdict, /incomplete/);
  assert.equal(chainOfRows([a, a, a]).supported, true);
  assert.ok(LIMITS.markedDd === 40_000 && LIMITS.principalLoss === 25_000 && LIMITS.bankedDd === 25_000);
});

// ----- real development data: identity and the future-data mutation test -----
test('replay identity: a COPX-free fold run equals the sealed A03 row and A04 detail hash', async () => {
  const fold = foldOf('C19');
  const cfg = primaryConfig('C19', ['DE', 'DIS'], null);
  const { door } = await openA04CPoolDoor(['DE', 'DIS'], fold.outer, 'A04C test: replay identity');
  const o = outer(door, cfg.candidate, fold, 'C19:fold primaries', {}, true);
  const a03 = readSealedAny<{ row: unknown }>(
    path.join(repoRoot, 'research/multi-security-d1-pool/assignment03/results/S5-CH/a03-S5CH-DE.DIS-D21-C19.json')
  );
  const a04 = readSealedAny<{ arms: { arm: string; figures: { detailHash: string } }[] }>(
    path.join(repoRoot, 'research/multi-security-d1-pool/assignment04/results/S2-CH/a04-S2CH-DE.DIS-D21-C19.json')
  );

  assert.equal(textOf(o.row), textOf(a03.row));
  assert.equal(o.detailHash, a04.arms.find((a) => a.arm === 'OFF')!.figures.detailHash);
});

test('future-data mutation: altering every price after the cutoff changes neither the training metrics nor the selection inputs', async () => {
  const fold = foldOf('C19');
  const syms = ['DE', 'DIS'];
  const cfg = primaryConfig('C19', syms, null);
  const cfgCap = primaryConfig('C19', syms, 30);
  const { door: d19 } = await openA04CPoolDoor(syms, 'D19', 'A04C test: mutation (training door)');
  const t = train(d19, cfg.candidate);
  const tCap = train(d19, cfgCap.candidate);
  const { door: d21 } = await openA04CPoolDoor(syms, 'D21', 'A04C test: mutation (outer door)');
  const o = outer(d21, cfg.candidate, fold, 'x');

  // the continuous run on the longer door, up to the cutoff close, IS the training replay
  assert.equal(o.preBoundary.equity, t.net);
  assert.equal(o.preBoundary.markedDd, t.markedDd);
  assert.equal(o.preBoundary.bankedDdLiq, t.bankedDdLiq);

  // a mutated future: every bar after the cutoff × 0.5 (prices), volume × 3
  const pins = readPins();
  const parts = [];

  for (const s of syms) {
    const { history } = await doorSessions(s as never, 'D21', pins);
    const mut: MarketSession[] = history.map((h) => {
      if (h.date <= fold.boundary) return h;

      const k = 0.5;

      return {
        ...h,
        open: h.open * k,
        high: h.high * k,
        low: h.low * k,
        close: h.close * k,
        volume: h.volume * 3,
        closingPrint: h.closingPrint === undefined ? undefined : h.closingPrint * k,
        bars: h.bars.map((b) => ({
          ...b,
          open: b.open * k,
          high: b.high * k,
          low: b.low * k,
          close: b.close * k,
          volume: b.volume * 3
        }))
      };
    });

    parts.push(poolSymDoorOf(s, mut, 'mutated-future'));
  }

  const dm = poolDoorOf('MSD1-A04C-D21-DE+DIS-mutated', parts, chronology.firstSession, doorSpecs.D21.last);
  const om = outer(dm, cfg.candidate, fold, 'x');
  const omCap = outer(dm, cfgCap.candidate, fold, 'x');

  assert.notEqual(om.slice.net, o.slice.net, 'the mutation changed the slice');
  assert.equal(om.preBoundary.equity, t.net);
  assert.equal(om.preBoundary.markedDd, t.markedDd);
  assert.equal(om.preBoundary.bankedDdLiq, t.bankedDdLiq);
  assert.equal(omCap.preBoundary.equity, tCap.net);
  assert.deepEqual(
    om.row.lots.filter((l) => l.exit !== null && l.exit <= fold.boundary),
    o.row.lots.filter((l) => l.exit !== null && l.exit <= fold.boundary),
    'every lot closed by the cutoff is identical'
  );

  // the selectors read only training-door records: the same inputs give the same choices, and a record from the
  // (mutated) outer door is refused
  const es = (m1: TrainMetrics, m2: TrainMetrics) => [
    entry('DE+DIS', 'cap:OFF', null, m1, cfg.id),
    entry('DE+DIS', 'role:robust-profit', null, m1, cfg.id),
    entry('DE+DIS', 'cap:30', 30, m2, cfgCap.id)
  ];
  const before = poolChoices('C19', 'DE+DIS', es(t, tCap)).map((c) => c.chosen?.id ?? null);
  const again = poolChoices('C19', 'DE+DIS', es(train(d19, cfg.candidate), train(d19, cfgCap.candidate))).map(
    (c) => c.chosen?.id ?? null
  );

  assert.deepEqual(again, before);
  assert.throws(() => assertTrainingRecord('C19', dm.name), /training door/);
});
