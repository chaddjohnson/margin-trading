// MSD1-A01 unit tests (gate E7): the derived lane equals a fresh derivation; the study policy is the pilot's EXP arm
// (re-40-25-25); arm D's space invariants; symbol-free seed keys; the arm fitness under the policy; the door guards (no
// door after 2024-12-31; fold order); the frozen split expectation against the central ledger; the budget bounds; the
// robust-profit selection, its tie-breaks, roles, alternates and the diagnostic fallback; the SEALED-FORM regression (every
// selection / candidate function gives the same result on sealedEvidence(...)-form records, JSON round-tripped — P9-MSFT's
// A1 lesson); the chronological verdict at $40,000; the secondary $35,000 diagnostic. No market data is read.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { deriveSearchFromDisk, derivedSearchFile } from '../derive.ts';
import * as S from '../space.ts';
import { POLICY, SYMBOLS, armPolicy, ceiling, freezeFile } from '../context.ts';
import { RE_EXPERIMENTAL } from '../../risk-envelope/policy.ts';
import { plausibleArm } from '../fitness.ts';
import {
  doorGuard,
  doorNames,
  expectedSplits,
  selectionFile,
  sequentialFile,
  sliceFile,
  splitsOf,
  symSliceFile
} from '../doors.ts';
import { laneCaps, perMemberMax, replicates } from '../budget.ts';
import { diagnosticOf, finalistsOf, primaryOf, robustOrder, rolesOf, selectionSummary } from '../select.ts';
import { type Evidence, perMember, sealedEvidence, secondaryVerdict } from '../qualify.ts';
import { broadSpec, verdictOfChain } from '../stages.ts';
import type { Rec } from '../../vg-d1-growth-joint/evaluate.ts';
import { textOf } from '../records.ts';
import { decodeNonFinite } from './helpers.ts';

describe('the derived lane (derive.ts)', () => {
  it('search.ts equals a fresh derivation from the lane Priority 5 ran', () => {
    assert.equal(fs.readFileSync(derivedSearchFile, 'utf8'), deriveSearchFromDisk());
  });
});

describe('the study policy and arm (context.ts)', () => {
  it('is the pilot EXP arm re-40-25-25@1.0.0 (marked DD ≤ $40,000; PL and BD ≤ $25,000, liquidation basis)', () => {
    const a = armPolicy('D');

    assert.equal(POLICY, RE_EXPERIMENTAL);
    assert.equal(a.policy.id, 're-40-25-25');
    assert.equal(a.markedDdLimit, 40_000);
    assert.equal(ceiling, 40_000);
    assert.deepEqual(a.policy.principalLoss, { pct: 25, basis: 'liquidation' });
    assert.deepEqual(a.policy.bankedDd, { pct: 25, basis: 'liquidation' });
    assert.equal(a.nbInstrument, 'unrounded');
    assert.deepEqual(a.families, ['D1']);
    assert.deepEqual(a.options.enabled, { 'D1:GDX': false, 'G:GDX': false, 'G:VGT': false });
  });

  it('runs only arm D and only the seven symbols', () => {
    for (const arm of ['G', 'C', 'J', 'S'] as const) assert.throws(() => armPolicy(arm));
    assert.deepEqual([...SYMBOLS], ['COPX', 'ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX']);
  });

  it('seed keys never contain the symbol (common random numbers across symbols)', () => {
    const s = broadSpec('C19', 'D.B1', 101);

    assert.equal(s.seedKey, 'C19/D/broad/D.B1/R101');
    for (const sym of SYMBOLS) assert.ok(!s.seedKey.includes(sym));
  });
});

describe('arm D’s space (space.ts)', () => {
  it('has 8 D cells (families A–D × decline gate) and a 75-gene genome', () => {
    assert.deepEqual(
      S.cellsOfArm('D').map((c) => c.id),
      ['D.A0', 'D.A1', 'D.B0', 'D.B1', 'D.C0', 'D.C1', 'D.D0', 'D.D1']
    );
    assert.equal(S.levelsOf('coarse').length, 75);
  });

  it('decodes into the lane cell, round-trips, keeps the disabled slot inert and Growth off', () => {
    for (const cell of S.cellsOfArm('D'))
      for (const res of ['coarse', 'fine'] as const)
        for (const [i, g] of S.screenGenomes(6, res, 'test', cell.id).entries()) {
          const c = S.decode(S.pinStratum(g, cell, i, 6), res, cell);

          assert.equal(c.cell, cell.id);
          assert.deepEqual(c.d1.GDX, S.inertD1);
          assert.equal(S.gId(c.g), S.gId(S.growthOff));
          assert.equal(S.cfgId(S.decode(S.pinCell(S.encode(c, res), cell), res, cell)), S.cfgId(c));
          assert.equal(S.cfgId(S.canonicalCfg(JSON.parse(JSON.stringify(c)))), S.cfgId(c));
          for (const p of S.neighbourhood(c, { name: 't', n: 4, labels: ['t'] })) assert.equal(p.cfg.cell, cell.id);
        }
  });
});

// a synthetic record (the fitness reads net, dd, error, lots, fam, mixed and the envelope)
const rec = (net: number, dd: number, pl = 1000, bd = 1000): Rec =>
  ({
    net,
    dd,
    error: undefined,
    lots: 3,
    mixed: false,
    fam: { D1: { lots: 3 }, G: { lots: 0 } },
    books: {},
    envelope: { bankedDdMarked: bd, bankedDdLiquidation: bd, principalLossMarked: pl, principalLossLiquidation: pl }
  }) as unknown as Rec;

describe('the fitness under the policy (fitness.ts)', () => {
  it('gates marked DD at $40,000 and PL / BD at $25,000 (equal passes)', () => {
    const a = armPolicy('D');

    assert.ok(plausibleArm(rec(1000, 40_000), a));
    assert.ok(!plausibleArm(rec(1000, 40_000.01), a));
    assert.ok(plausibleArm(rec(1000, 10_000, 25_000, 25_000), a));
    assert.ok(!plausibleArm(rec(1000, 10_000, 25_000.01, 1000), a));
    assert.ok(!plausibleArm(rec(1000, 10_000, 1000, 25_000.01), a));
    assert.ok(!plausibleArm(rec(-1, 10_000), a));
  });
});

describe('the door guards (doors.ts)', () => {
  const st = (sealed: string[], committed: string[] = sealed, exists: string[] = sealed) => ({
    exists: (f: string) => exists.includes(f),
    sealed: (f: string) => sealed.includes(f),
    committed: (f: string) => committed.includes(f)
  });

  it('has no door after 2024-12-31', () => {
    assert.deepEqual([...doorNames], ['D19', 'D21', 'D23', 'D24']);
    assert.throws(() => doorGuard('VGT', 'FULL' as never, 'training', 'x', st([])), /no such door/);
    assert.throws(() => doorGuard('VGT', 'FULL' as never, 'diagnostic', 'x', st([])), /no such door/);
  });

  it('enforces the fold order for training and slices', () => {
    doorGuard('COPX', 'D19', 'training', 'x', st([]));
    assert.throws(() => doorGuard('COPX', 'D21', 'training', 'x', st([])));
    doorGuard('COPX', 'D21', 'training', 'x', st([sliceFile('C19')]));
    assert.throws(() => doorGuard('COPX', 'D24', 'training', 'x', st([sliceFile('C23')])));
    doorGuard('COPX', 'D24', 'training', 'x', st([sliceFile('C23'), sequentialFile]));
    assert.throws(() => doorGuard('COPX', 'D21', 'slice', 'x', st([])));
    doorGuard('COPX', 'D21', 'slice', 'x', st([selectionFile('C19')]));
    assert.throws(() => doorGuard('COPX', 'D21', 'slice', 'x', st([selectionFile('C19')], [])), /not committed/);
    assert.throws(
      () => doorGuard('COPX', 'D21', 'slice', 'x', st([selectionFile('C19'), symSliceFile('C19', 'COPX')])),
      /not repeated/
    );
    assert.throws(() => doorGuard('COPX', 'D19', 'slice', 'x', st([])), /not a slice door/);
  });

  it('engineering reads D21–D24 only before the freeze', () => {
    doorGuard('ITB', 'D24', 'engineering', 'x', st([]));
    assert.throws(() => doorGuard('ITB', 'D24', 'engineering', 'x', st([freezeFile])));
    doorGuard('ITB', 'D19', 'engineering', 'x', st([freezeFile]));
  });

  it('refuses an unknown symbol', () => {
    assert.throws(() => doorGuard('MSFT' as never, 'D19', 'training', 'x', st([])));
  });

  it('the frozen split expectation equals the central ledger’s development events (IYT 4:1 on 2024-03-07 only)', () => {
    for (const sym of SYMBOLS) assert.equal(splitsOf(sym, null).length, expectedSplits[sym].length);
    assert.deepEqual(expectedSplits.IYT, [{ effectiveDate: '2024-03-07', ratio: 4 }]);
  });
});

describe('the budget (budget.ts)', () => {
  it('is P9-MSFT’s arm D schedule', () => {
    assert.equal(replicates.base, 8);
    assert.equal(replicates.refine, 8);
    assert.equal(replicates.maxRounds, 4);
    assert.equal(perMember('D'), perMemberMax);
    assert.equal(perMemberMax, 650);
    assert.ok(laneCaps.broad > 0 && laneCaps.refine > laneCaps.broad);
  });
});

// ----- synthetic evidence for the selection tests -----

let n = 0;
const mt = (limit: number) => ({ limit, breaches: 0, share: 0, wilson95: [0, 0.01], meanExcess: null, worst: 1000 });
const pt = () => ({ n: 256, markedDd: mt(40_000), principalLossLiq: mt(25_000), bankedDdLiq: mt(25_000) });
const ev = (o: {
  robust: number;
  net?: number;
  dd?: number;
  bd?: number;
  pl?: number;
  failed?: string[];
  sig?: string;
  p90?: number;
  id?: string;
  d1?: string;
}): Evidence => {
  n++;

  const failed = o.failed ?? [];
  const stat = { median: 0, p90: o.p90 ?? 20_000, p95: 0, worst: 0, worst10Mean: 0 };

  return {
    symbol: 'COPX',
    label: `L${String(n).padStart(3, '0')}`,
    arm: 'D',
    lane: 'lane',
    stage: 'broad',
    pick: 'profit',
    replicate: 101,
    cell: `D.${o.d1 ?? 'B1'}`,
    d1Structure: o.d1 ?? 'B1',
    growthProtection: null,
    unrestrictedGrowth: null,
    base: true,
    activation: '',
    controlPattern: '',
    growthEntry: null,
    growthStratum: '-',
    growthId: null,
    id: o.id ?? `rc2-${String(n).padStart(16, '0')}`,
    cfg: {} as never,
    activeInputs: 8,
    boundary: [],
    centre: {
      net: o.net ?? 50_000,
      dd: o.dd ?? 20_000,
      lots: 10,
      signature: o.sig ?? `sig${n}`,
      error: undefined
    } as never,
    risk: {
      rows: [{ book: 'D1:VGT', entry: '2016-02-01', exit: '2016-02-10', net: 100, mae: -50, maeAt: '2016-02-02' }],
      conservativeNet: 1,
      occupancy: 0.2
    } as never,
    select: { robust: o.robust, median: o.robust, p10: o.robust, p90Dd: o.p90 ?? 20_000 } as never,
    selectTail: { breachShare: 0 } as never,
    confirm: { robust: o.robust, median: o.robust, p10: o.robust, p90Dd: o.p90 ?? 20_000 } as never,
    confirmTail: {} as never,
    confirmReps: [],
    confirmDraws: { drawn: 384, unique: 380 },
    selectDraws: { drawn: 256, unique: 250 },
    stress: {},
    removal: {},
    gates: { Q1: true, Q2: !failed.includes('Q2'), Q3: !failed.includes('Q3'), Q4: true, Q5: true, Q6: true },
    qualified: failed.length === 0,
    failed: failed as never,
    severity: {},
    reasons: failed.map((f) => `${f} fail`),
    participation: {} as never,
    envelope: {
      centre: {
        bankedDdMarked: o.bd ?? 5000,
        bankedDdLiquidation: o.bd ?? 5000,
        principalLossMarked: o.pl ?? 8000,
        principalLossLiquidation: o.pl ?? 8000
      },
      select: {} as never,
      confirm: {
        n: 384,
        failed: 0,
        markedDd: stat,
        principalLoss: { marked: stat, liquidation: stat },
        bankedDd: { marked: stat, liquidation: stat }
      },
      stress: {},
      removal: {},
      confirmP10Unrounded: o.robust
    },
    sources: [],
    secondary35: { policy: 'nl0-control@1.0.0', gates: {} as never, qualified: true, failed: [] },
    policyTail: { select: pt(), confirm: pt() }
  };
};

describe('the robust-profit selection (select.ts)', () => {
  it('ranks qualified first, then robust net, BD, marked DD, PL, id', () => {
    const a = ev({ robust: 100 });
    const b = ev({ robust: 200, failed: ['Q3'] });
    const c = ev({ robust: 100, bd: 4000 });
    const d = ev({ robust: 100, bd: 4000, dd: 10_000 });
    const e = ev({ robust: 100, bd: 4000, dd: 10_000, pl: 7000 });
    const f = ev({ robust: 150 });

    assert.deepEqual(
      robustOrder([a, b, c, d, e, f]).map((x) => x.label),
      [f, e, d, c, a, b].map((x) => x.label)
    );
    assert.equal(primaryOf([a, b, c, d, e, f])!.label, f.label);
  });

  it('has no primary without a qualified member; the diagnostic is the fewest-failed, then robust', () => {
    const a = ev({ robust: 300, failed: ['Q2', 'Q3'] });
    const b = ev({ robust: 100, failed: ['Q3'] });
    const c = ev({ robust: 200, failed: ['Q3'] });

    assert.equal(primaryOf([a, b, c]), null);
    assert.equal(diagnosticOf([a, b, c])!.label, c.label);
    assert.equal(diagnosticOf([ev({ robust: 1 })]), null);
    assert.deepEqual(finalistsOf([a, b, c]), []);
  });

  it('roles: robust-profit = the primary; lower-drawdown relative to the PRIMARY’s robust', () => {
    const p = ev({ robust: 1000, net: 10_000, p90: 30_000 });
    const top = ev({ robust: 400, net: 90_000, p90: 35_000 });
    const low = ev({ robust: 600, net: 20_000, p90: 5_000 });
    const tooLow = ev({ robust: 300, net: 5_000, p90: 1_000 });
    const r = rolesOf('t', [p, top, low, tooLow]);

    assert.equal(r.roles['robust-profit'], p.label);
    assert.equal(r.roles['actual-profit'], top.label);
    assert.equal(r.roles['lower-drawdown'], low.label);
    assert.equal(r.roles.balanced, tooLow.label);
  });

  it('alternates: ≤ 2, distinct funded-lot ledgers', () => {
    const p = ev({ robust: 1000, net: 10_000, sig: 'S1' });
    const top = ev({ robust: 400, net: 90_000, sig: 'S1' });
    const bal = ev({ robust: 900, net: 9_000, p90: 1_000, sig: 'S2' });
    const other = ev({ robust: 800, net: 8_000, sig: 'S3' });
    const f = finalistsOf([p, top, bal, other]);

    assert.deepEqual(
      f.map((x) => x.label),
      [p.label, bal.label, other.label]
    );
    assert.deepEqual(
      f.map((x) => x.key),
      ['P', 'A1', 'A2']
    );
  });

  it('SEALED FORM: every selection function gives the same result on sealedEvidence(...) records, JSON round-tripped', () => {
    const pop = [
      ev({ robust: 500, sig: 'A' }),
      ev({ robust: 700, sig: 'B', failed: ['Q5'] }),
      ev({ robust: 650, sig: 'C', bd: 1 }),
      ev({ robust: 650, sig: 'D', bd: 2 }),
      ev({ robust: -10, sig: 'E' }),
      ev({ robust: 600, sig: 'C' })
    ];
    // non-finite statistics (a failed neighbour counts as +∞ in the envelope p90; a degenerate robust net)
    pop[1]!.envelope.confirm.bankedDd.liquidation = { ...pop[1]!.envelope.confirm.bankedDd.liquidation, p90: Infinity };
    (pop[4]!.select as { robust: number }).robust = -Infinity;

    const text = pop.map((e) => textOf(sealedEvidence(e)));

    assert.ok(text[1]!.includes('"__Inf"') && text[4]!.includes('"__-Inf"'));

    const sealed = text.map((t) => decodeNonFinite(JSON.parse(t)) as Evidence);

    for (const s of sealed) assert.equal((s.risk as { rows?: unknown }).rows, undefined);
    assert.deepEqual(
      robustOrder(sealed).map((x) => x.label),
      robustOrder(pop).map((x) => x.label)
    );
    assert.deepEqual(rolesOf('t', sealed), rolesOf('t', pop));
    assert.deepEqual(finalistsOf(sealed), finalistsOf(pop));
    assert.deepEqual(sealed.map(selectionSummary), pop.map(selectionSummary));
    assert.equal(
      diagnosticOf(sealed.filter((e) => !e.qualified))?.label,
      diagnosticOf(pop.filter((e) => !e.qualified))?.label
    );
  });
});

describe('the chronological verdict (stages.ts verdictOfChain)', () => {
  const c = (net: number, drawdown: number) => ({
    parts: [],
    charges: 0,
    net,
    drawdown,
    drawdownAt: '',
    withinCeiling: drawdown <= 35_000
  });

  it('supports iff every fold has a primary, net > 0 and DD ≤ $40,000', () => {
    const folds = ['C19', 'C21', 'C23'];

    assert.match(verdictOfChain(folds, ['a', 'b', 'c'], c(1, 40_000)), /^supported/);
    assert.match(verdictOfChain(folds, ['a', 'b', 'c'], c(1, 40_000.01)), /^unsupported/);
    assert.match(verdictOfChain(folds, ['a', 'b', 'c'], c(0, 1)), /^unsupported/);
    assert.match(verdictOfChain(folds, ['a', null, 'c'], c(1, 1)), /^chronologically incomplete: C21/);
  });
});

describe('the secondary $35,000 diagnostic (qualify.ts secondaryVerdict)', () => {
  it('is the pilot CTRL verdict (report-only): DD 36,000 fails it while passing the study policy', () => {
    const centre = { ...rec(10_000, 36_000), signature: 'x', periods: [] } as never;
    const nb = { p90Dd: 10_000, p10: 100, robust: 100, median: 100 } as never;
    const v = secondaryVerdict(centre, { nb, recs: [] }, centre, 100);

    assert.equal(v.policy, 'nl0-control@1.0.0');
    assert.equal(v.gates.Q2, false);
    assert.equal(v.qualified, false);
    assert.ok(plausibleArm(rec(10_000, 36_000), armPolicy('D')));
  });
});
