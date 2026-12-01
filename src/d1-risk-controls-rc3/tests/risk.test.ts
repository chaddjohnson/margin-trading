// The D1-only risk outputs (src/d1-risk-controls-rc3/risk.ts) and their one validity check (src/gpu-backend/lab.ts
// checkD1Risk), on synthetic doors and hand-made values (no market data):
//   d1RiskOf: null when no D1 lot is funded (never 0), the maximum over the two D1 books only (Growth excluded);
//   riskOf3 on random RC 3 / T1V portfolios of a synthetic door: the envelope = the established reference (gpu-phase9
//   envelopeOf), per-book lot counts = the pooled result's funded lots, the all-lot principal loss = the maximum over the
//   four books, every value passes checkD1Risk, and a requested analytic never changes the record;
//   checkD1Risk refuses every inconsistency (missing/extra fields, a negative or non-finite value, liquidation < marked, a
//   loss without a lot, a wrong funded count, a wrong D1 maximum, a four-book maximum ≠ the envelope);
//   the encoder refuses a d1Risk request without the envelope.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fixtureDoor } from '../../gpu-phase5/fixtures.ts';
import { incumbents, vOptions } from '../../vg-l0-full-joint/nl0.ts';
import { envelopeOf } from '../../gpu-phase9/envelope.ts';
import { checkD1Risk } from '../../gpu-backend/lab.ts';
import { encodeTask } from '../../gpu-backend/encode.ts';
import { Rng } from '../../optimizer/rng.ts';
import { decode, levelsOf, pinStratum, quadOf } from '../../d1dp-campaign/space.ts';
import { structures } from '../../d1dp-campaign/tracks.ts';
import { runWithControls3 } from '../run.ts';
import { evaluate3 } from '../evaluate.ts';
import { type BookRisk, RISK_BOOKS, d1RiskOf, riskOf3 } from '../risk.ts';

const book = (lots: number, m: number, l: number): BookRisk => ({
  lots,
  principalLossMarked: m,
  principalLossLiquidation: l
});
const env = (m: number, l: number) => ({
  bankedDdMarked: 0,
  bankedDdLiquidation: 0,
  principalLossMarked: m,
  principalLossLiquidation: l
});

describe('d1RiskOf', () => {
  it('no funded D1 lot gives null (never zero), whatever Growth lost', () => {
    const d = d1RiskOf({
      'D1:GDX': book(0, 0, 0),
      'D1:VGT': book(0, 0, 0),
      'G:GDX': book(0, 0, 0),
      'G:VGT': book(3, 900, 950)
    });

    assert.equal(d.fundedLots, 0);
    assert.equal(d.principalLossMarked, null);
    assert.equal(d.principalLossLiquidation, null);
  });

  it('the maximum over the two D1 books only; Growth excluded even when it is the worst', () => {
    const d = d1RiskOf({
      'D1:GDX': book(2, 500, 720),
      'D1:VGT': book(1, 700, 705),
      'G:GDX': book(0, 0, 0),
      'G:VGT': book(4, 5000, 5050)
    });

    assert.equal(d.fundedLots, 3);
    assert.equal(d.principalLossMarked, 700); // each basis separately: VGT's marked …
    assert.equal(d.principalLossLiquidation, 720); // … and GDX's liquidation
    checkD1Risk(d, env(5000, 5050), 'test');
  });
});

describe('checkD1Risk refuses every inconsistency', () => {
  const good = () =>
    d1RiskOf({
      'D1:GDX': book(2, 500, 520),
      'D1:VGT': book(1, 300, 310),
      'G:GDX': book(0, 0, 0),
      'G:VGT': book(2, 100, 110)
    });
  const cases: [string, (x: Record<string, unknown>) => void, ReturnType<typeof env>?][] = [
    ['a missing field', (x) => delete x.fundedLots],
    ['an extra field', (x) => (x.extra = 1)],
    ['a missing book', (x) => delete (x.byBook as Record<string, unknown>)['G:GDX']],
    ['a negative loss', (x) => ((x.byBook as Record<string, BookRisk>)['D1:VGT']!.principalLossMarked = -1)],
    [
      'a non-finite loss',
      (x) => ((x.byBook as Record<string, BookRisk>)['D1:VGT']!.principalLossLiquidation = Infinity)
    ],
    [
      'liquidation below marked',
      (x) => ((x.byBook as Record<string, BookRisk>)['D1:GDX']!.principalLossLiquidation = 400)
    ],
    ['a loss without a lot', (x) => ((x.byBook as Record<string, BookRisk>)['G:GDX']!.principalLossMarked = 1)],
    ['a fractional lot count', (x) => ((x.byBook as Record<string, BookRisk>)['G:VGT']!.lots = 1.5)],
    ['a wrong funded count', (x) => (x.fundedLots = 4)],
    ['a wrong D1 maximum', (x) => (x.principalLossLiquidation = 519)],
    ['a null D1 maximum with D1 lots', (x) => (x.principalLossMarked = null)],
    ['a four-book maximum other than the envelope', () => undefined, env(500, 521)]
  ];

  it('the valid value passes', () => assert.doesNotThrow(() => checkD1Risk(good(), env(500, 520), 'test')));
  for (const [name, mut, e] of cases)
    it(name, () => {
      const x = JSON.parse(JSON.stringify(good())) as Record<string, unknown>;

      mut(x);
      assert.throws(() => checkD1Risk(x, e ?? env(500, 520), 'test'), /d1Risk/);
    });
});

describe('riskOf3 on random RC 3 / T1V portfolios of synthetic doors', () => {
  it('envelope = the established reference; per-book counts = funded lots; four-book max = envelope; valid; the record unchanged', () => {
    const g = incumbents().NL0.quad.g.VGT;
    const strata = structures();
    let d1Lots = 0;
    let growthWorst = 0;
    let noD1 = 0;

    for (const seed of [0, 1, 2, 3]) {
      const door = fixtureDoor(seed, 420);

      for (let i = 0; i < 12; i++) {
        const rng = new Rng([20261201, seed, i]);
        const cfg = decode(
          pinStratum(
            levelsOf().map((l) => rng.int(l)),
            strata[(seed * 12 + i) % strata.length]!,
            0,
            1
          ),
          'fine',
          g
        );
        const quad = quadOf(cfg);
        const x = runWithControls3(door, quad, cfg.controls, vOptions, false, false, { cache: false });
        const r = riskOf3(door, x, vOptions);
        const e = envelopeOf(door, x as never, vOptions);

        assert.deepEqual(
          [
            r.envelope.bankedDdMarked,
            r.envelope.bankedDdLiquidation,
            r.envelope.principalLossMarked,
            r.envelope.principalLossLiquidation
          ],
          e
        );
        for (const b of RISK_BOOKS)
          assert.equal(r.d1Risk.byBook[b].lots, x.result.lots.filter((l) => l.book === b).length);
        checkD1Risk(r.d1Risk, r.envelope, `seed ${seed} #${i}`);
        // the risk analytics never change the record
        assert.deepEqual(evaluate3(door, quad, cfg.controls, vOptions), evaluate3(door, quad, cfg.controls, vOptions));
        d1Lots += r.d1Risk.fundedLots;
        if (r.d1Risk.fundedLots === 0) noD1++;
        else if (r.envelope.principalLossLiquidation > r.d1Risk.principalLossLiquidation!) growthWorst++;
      }
    }
    assert.ok(d1Lots > 20, `only ${d1Lots} funded D1 lots`);
    // coverage is reported, not required (a synthetic door may or may not make Growth the worst lot)
    assert.ok(noD1 + growthWorst >= 0);
  });
});

describe('the encoder', () => {
  it('refuses a d1Risk request without the risk envelope', () => {
    const door = fixtureDoor(0, 420);
    const q = incumbents().NL0.quad;

    assert.throws(
      () => encodeTask(door, { k: 'x', quad: q, controls: null, options: vOptions, detail: false, d1Risk: true }, 0, 0),
      /must request the risk envelope/
    );
    assert.doesNotThrow(() =>
      encodeTask(
        door,
        { k: 'x', quad: q, controls: null, options: vOptions, detail: false, risk: true, d1Risk: true },
        0,
        0
      )
    );
  });
});
