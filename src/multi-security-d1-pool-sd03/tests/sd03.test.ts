// MSD1-SD03 targeted tests (PROTOCOL.md §12). Development data only (the pinned D19 prefix of DE; nothing after
// 2024-12-31). Covers: the genome extension (cap and emergency genes, the protected plain lane), the one-book adapter on
// the authoritative CPU engine (mapping, cap and emergency reach, the legacy record shape), the band rule and the bank on
// synthetic evidence, the data doors (no door past 2024-12-31; prior-only liquidity cohorts) and determinism.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-sd03/tests/sd03.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openPinnedPoolDoor } from '../../d1-pools/door.ts';
import { evaluatePoolDetail } from '../../d1-pools/evaluate.ts';
import { CAP_REASON } from '../../d1-hold-cap/config.ts';
import { CAP_DAYS, SYMBOLS, armOptions, capLevels, repoRoot } from '../context.ts';
import {
  PLAIN_CELL,
  type Cfg,
  cellOf,
  cfgId,
  decode,
  encode,
  fullCells,
  isPlainCfg,
  laneCells,
  levelsOf,
  movesOf,
  pinCell,
  screenGenomes,
  capGene,
  emGene
} from '../space.ts';
import { bookOf, candidateOf, legacyOf, poolOptionsOf } from '../adapter.ts';
import { BAND, bankOf, robustOrder } from '../select.ts';
import { doorSpecOf, readPins } from '../doors.ts';
import { domainOf } from '../jobs.ts';
import type { Evidence } from '../qualify.ts';

const plainCell = cellOf(PLAIN_CELL);
const someCfgs = (cell = cellOf(fullCells()[0]!.laneCell), n = 24) =>
  screenGenomes(n, 'coarse', 'sd03-test', cell.laneCell).map((g) => decode(pinCell([...g], cell), 'coarse', cell));

test('the lane cells: 8 full D cells + the protected plain cell P.A0 (= A01 D.A0 with cap and emergency OFF)', () => {
  const lanes = laneCells().map((c) => c.laneCell);

  assert.equal(lanes.length, 9);
  assert.ok(lanes.includes(PLAIN_CELL));
  assert.equal(plainCell.id, 'D.A0');
  assert.equal(plainCell.plain, true);
  for (const c of someCfgs(plainCell)) {
    assert.equal(c.sd3.cap, null);
    assert.equal(c.sd3.em, false);
    assert.ok(isPlainCfg(c), cfgId(c));
  }
  for (const m of movesOf(someCfgs(plainCell, 1)[0]!, { plain: true })) {
    assert.equal(m.sd3.cap, null, 'a plain-lane move never switches the cap on');
    assert.equal(m.sd3.em, false, 'a plain-lane move never switches the emergency on');
  }
});

test('the cap gene has 11 levels (the 10 grid values and OFF last) and the emergency gene 2', () => {
  const lv = levelsOf('coarse');

  assert.equal(lv.length, 77);
  assert.equal(lv[capGene], 11);
  assert.equal(lv[emGene], 2);
  assert.deepEqual(capLevels, [...CAP_DAYS, null]);
  assert.deepEqual(CAP_DAYS, [5, 10, 15, 20, 30, 45, 60, 90, 120, 180]);
});

test('encode ∘ decode is the identity on the full cells; cfg ids carry the cap and emergency', () => {
  const seen = new Set<string>();

  for (const cell of fullCells())
    for (const c of someCfgs(cell, 12)) {
      const again = decode(encode(c, 'coarse'), 'coarse', cell);

      assert.equal(cfgId(again), cfgId(c));
      assert.equal(cfgId(c).includes('.h'), c.sd3.cap !== null);
      assert.equal(cfgId(c).endsWith('.e1'), c.sd3.em);
    }
  for (const g of screenGenomes(512, 'coarse', 'C19/D/broad', 'D.B1')) seen.add(`${g[capGene]}|${g[emGene]}`);
  assert.equal(seen.size, 22, 'a 512-genome screen reaches all 22 cap × emergency combinations');

  const counts = new Map<string, number>();

  for (const g of screenGenomes(512, 'coarse', 'C19/D/broad', 'D.B1')) {
    const k = `${g[capGene]}|${g[emGene]}`;

    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  assert.ok(Math.min(...counts.values()) >= 23 && Math.max(...counts.values()) <= 24, 'balanced: 23 or 24 each');
});

test('screen genomes are deterministic and independent of the symbol (common random numbers)', () => {
  const cell = cellOf(fullCells()[3]!.laneCell);
  const a = screenGenomes(64, 'coarse', 'C19/D/broad', cell.laneCell);
  const b = screenGenomes(64, 'coarse', 'C19/D/broad', cell.laneCell);
  const c = screenGenomes(64, 'coarse', 'C21/D/broad', cell.laneCell);

  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('candidateOf: one book D1:<SYM>; cap and emergency only when set; never a cooldown', () => {
  const [c0] = someCfgs(cellOf(fullCells()[5]!.laneCell), 1);
  const off: Cfg = { ...c0!, sd3: { cap: null, em: false } };
  const on: Cfg = { ...c0!, sd3: { cap: 30, em: true } };
  const a = candidateOf('XLV', off);
  const b = candidateOf('XLV', on);

  assert.deepEqual(
    a.topology.books.map((x) => x.id),
    ['D1:XLV']
  );
  assert.equal(a.emergency, null);
  assert.equal((a as { cap?: unknown }).cap, undefined);
  assert.deepEqual((b as { cap?: { books: Record<string, unknown> } }).cap!.books['D1:XLV'], { mode: 'on', days: 30 });
  assert.deepEqual(b.emergency!.books['D1:XLV'], { family: 'AND', tBps: 975, n: 1, rBps: 100 });
  assert.equal(JSON.stringify(b).includes('cooldown'), false);
  assert.equal(bookOf('XLV'), 'D1:XLV');
});

test('poolOptionsOf accepts only A01 arm-D options and refuses anything else', () => {
  assert.deepEqual(
    Object.keys(poolOptionsOf({ ...armOptions.D })).sort(),
    Object.keys(poolOptionsOf({ ...armOptions.D })).sort()
  );
  assert.throws(() => poolOptionsOf({ ...armOptions.D, enabled: { 'D1:GDX': true, 'G:GDX': false, 'G:VGT': false } }));
  assert.throws(() =>
    poolOptionsOf({ ...armOptions.D, enabled: { 'D1:VGT': false, 'D1:GDX': false, 'G:GDX': false, 'G:VGT': false } })
  );
  assert.throws(() => poolOptionsOf({ ...armOptions.D, tieOrder: ['D1:VGT'] } as never));
});

test('the job domain: one book, all families, gates and activations, cap OFF + 10 values, emergency OFF + the fixed policy', () => {
  const d = domainOf('KBE') as unknown as {
    books: Record<string, { families: string[]; gates: boolean[]; activations: string[] }>;
    cap: { books: Record<string, { allowOff: boolean; days: number[] }> };
    emergency: { books: Record<string, { allowOff: boolean; families: string[] }> };
  };

  assert.deepEqual(Object.keys(d.books), ['D1:KBE']);
  assert.deepEqual([...d.books['D1:KBE']!.families].sort(), ['A', 'B', 'C', 'D']);
  assert.equal(d.cap.books['D1:KBE']!.allowOff, true);
  assert.deepEqual(d.cap.books['D1:KBE']!.days, CAP_DAYS);
  assert.equal(d.emergency.books['D1:KBE']!.allowOff, true);
  assert.deepEqual(d.emergency.books['D1:KBE']!.families, ['AND']);
  assert.equal(JSON.stringify(d).includes('cooldown'), false);
});

test('CPU engine: the one-book pool evaluates; the legacy shape maps D1:<SYM> to the VGT-named slot; caps bind', async () => {
  const door = await openPinnedPoolDoor(doorSpecOf('DE', 'D19'), repoRoot);
  const o = poolOptionsOf({ ...armOptions.D });
  let capExits = 0;
  let checked = 0;

  assert.equal(door.dates.at(-1), '2019-12-31');
  for (const c of someCfgs(cellOf(fullCells()[0]!.laneCell), 6)) {
    for (const sd3 of [
      { cap: null, em: false },
      { cap: 5, em: false },
      { cap: null, em: true }
    ] as Cfg['sd3'][]) {
      const cfg: Cfg = { ...c, sd3 };
      const r = evaluatePoolDetail(door, candidateOf('DE', cfg), o) as unknown as Record<string, unknown> & {
        net: number;
        lots: number;
        books: Record<string, { lots: number }>;
        risk: { rows: { reason: string; days: number }[] };
      };
      const L = legacyOf('DE', r as never) as unknown as {
        books: Record<string, { lots: number }>;
        net: number;
        mixed: boolean;
        sd3: { book: string };
      };

      assert.equal(L.net, r.net);
      assert.equal(L.books['D1:VGT']!.lots, r.books['D1:DE']!.lots);
      assert.equal(L.books['D1:GDX']!.lots + L.books['G:GDX']!.lots + L.books['G:VGT']!.lots, 0);
      assert.equal(L.mixed, false);
      assert.equal(L.sd3.book, 'D1:DE');
      if (sd3.cap !== null)
        for (const row of r.risk.rows)
          if (row.reason === CAP_REASON) {
            capExits++;
            assert.ok(row.days >= sd3.cap && row.days <= sd3.cap + 4, `a cap exit after ${row.days} days`);
          }
      checked++;
    }
  }
  assert.equal(checked, 18);
  assert.ok(capExits > 0, 'the 5-day cap binds at least once');
});

// ----- selection (synthetic evidence) -----
const ev = (
  label: string,
  o: Partial<{
    R: number;
    p10: number;
    p90Dd: number;
    q: boolean;
    hold: number;
    plain: boolean;
    failed: string[];
    sig: string;
  }>
) =>
  ({
    label,
    id: `id-${label}`,
    symbol: 'DE',
    qualified: o.q ?? true,
    failed: o.failed ?? [],
    reasons: [],
    plainPhenotype: o.plain ?? false,
    activeInputs: 10,
    select: { robust: o.R ?? 100, p10: o.p10 ?? 50, p90Dd: o.p90Dd ?? 20_000, median: o.R ?? 100 },
    centre: { lots: 10, sessionsHeld: 10 * (o.hold ?? 20), dd: 10_000, signature: o.sig ?? `sig-${label}`, net: 1 },
    envelope: { centre: { bankedDdLiquidation: 5_000, principalLossLiquidation: 5_000 } }
  }) as unknown as Evidence;

test('the band rule: inside 2 % of the best robust net the selection P10 decides; outside, R descending', () => {
  const xs = [
    ev('a', { R: 100_000, p10: 10_000 }),
    ev('b', { R: 98_500, p10: 30_000 }),
    ev('c', { R: 97_000, p10: 90_000 })
  ];
  const o = robustOrder(xs).map((e) => e.label);

  assert.equal(BAND, 0.02);
  assert.deepEqual(o, ['b', 'a', 'c'], 'b and a are in the band (≥ 98,000): b has the higher P10; c is outside');
});

test('the bank: roles, distinct ledgers, shortfalls, the diagnostic seed bank and abstention', () => {
  const xs = [
    ev('lead', { R: 100_000, hold: 30 }),
    ev('short', { R: 70_000, hold: 10 }),
    ev('long', { R: 60_000, hold: 60 }),
    ev('safe', { R: 55_000, hold: 30, p90Dd: 12_000 }),
    ev('dup', { R: 99_000, p10: 40, hold: 9, sig: 'sig-lead' }),
    ev('weak', { R: 40_000, hold: 5 }),
    ev('nq1', { q: false, failed: ['Q2'] }),
    ev('nq2', { q: false, failed: ['Q2', 'Q3'] })
  ];
  const b = bankOf(xs);

  assert.equal(b.leader, 'lead');
  assert.deepEqual(
    b.picks.map((p) => [p.role, p.label]),
    [
      ['robust-leader', 'lead'],
      ['frequent-recovery', 'short'],
      ['extended-recovery', 'long'],
      ['lower-risk', 'safe']
    ]
  );
  assert.deepEqual(
    b.shortfalls.map((s) => s.role),
    ['plain-d1']
  );
  assert.deepEqual(
    b.diagnostic.map((d) => d.label),
    ['nq1', 'nq2']
  );
  assert.equal(b.abstain, false);

  const none = bankOf([ev('x', { q: false, failed: ['Q1'] })]);

  assert.equal(none.abstain, true);
  assert.equal(none.leader, null);
  assert.equal(none.picks.length, 0);
});

// ----- data doors and causality -----
test('every door pin ends before 2025 and inside its own window; the pins cover the 11 symbols', () => {
  const P = readPins();

  assert.deepEqual(Object.keys(P.symbols).sort(), [...SYMBOLS].sort());
  for (const s of SYMBOLS)
    for (const d of ['D19', 'D21', 'D23', 'D24'] as const) {
      const spec = doorSpecOf(s, d);

      assert.ok(spec.capUtc <= '2025-01-01T05:00:00Z');
      assert.ok(spec.symbols[0]!.lastRowUtc < spec.capUtc, `${s} ${d}`);
      assert.ok(spec.last <= '2024-12-31');
    }
  assert.throws(() => doorSpecOf('NVDA' as never, 'D19'));
});

test('liquidity eligibility reads only the cohorts that end on or before the cutoff', async () => {
  const { liquidityOf } = await import('../../../tools/multi-security-d1-pool/sd03/data.ts');
  const rows: { date: string; dv: number; dv60: number }[] = [];
  const day = (d: Date) => d.toISOString().slice(0, 10);

  for (let t = Date.UTC(2016, 0, 4); t <= Date.UTC(2024, 11, 31); t += 86_400_000) {
    const d = new Date(t);

    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
    // liquid before 2020, illiquid afterwards: C19 must pass whatever happens later
    rows.push({
      date: day(d),
      dv: d.getUTCFullYear() < 2020 ? 200e6 : 1e6,
      dv60: d.getUTCFullYear() < 2020 ? 40e6 : 1e5
    });
  }
  assert.equal(liquidityOf(rows, ['F1']).label, 'CLEAR PASS');
  assert.equal(liquidityOf(rows, ['F1', 'F2']).label, 'CLEAR FAIL');
});

test('the study never names a technology or excluded symbol and its sealed liquidity record exists', () => {
  for (const s of ['NVDA', 'AMD', 'SMH', 'SOXX', 'EWT', 'QQQ', 'VGT', 'IGV', 'VIG', 'COPX'])
    assert.ok(!(SYMBOLS as readonly string[]).includes(s));
  assert.ok(
    fs.existsSync(
      path.join(repoRoot, 'research/multi-security-d1-pool/security-discovery03/results/data/liquidity.json')
    )
  );
});
