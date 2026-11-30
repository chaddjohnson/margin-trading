// The pooled evaluation with RC 3 controls on a synthetic two-symbol door (no market data is read):
//   RC 2-expressible configurations equal RC 2's runWithControls2 / evaluateWithControls2 exactly (books with their logs,
//   funding, lots, marks, drawdowns, record, identity, key);
//   a security-specific restriction armed by an UNFUNDED virtual loss (a refused D1·VGT dip-buy) acts on D1·VGT's book
//   only: D1·GDX's book and the Growth book are unchanged, and the pool funds only real decisions (no retrospective
//   funding of a refused or blocked signal);
//   RC 3 exits flow through Priority 3's unchanged pool: funded fills = virtual fills, one slot, Σ lots = net, and an
//   entry-session decline exit of a funded lot exits in a later minute of its fill session.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { MarketSession } from '#types';
import { fixtureDoorOf } from '../../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../../vg-d1-growth-joint/evaluate.ts';
import type { Quad } from '../../vg-d1-growth-joint/space.ts';
import { placeholder } from '../../vg-lifecycle-matched-optimization/config.ts';
import { type Day, crash, grid, pathOf, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import type { RiskConfig2 } from '../../d1-risk-controls-rc2/config.ts';
import { evaluateWithControls2, runWithControls2 } from '../../d1-risk-controls-rc2/run.ts';
import type { RiskConfig3 } from '../config.ts';
import { evaluateWithControls3, runWithControls3 } from '../run.ts';

const flat = (p: number) => [p, p, p];
const gdxSameDay = (): MarketSession[] => pathOf(crash.map((d, i) => (i === 4 ? { open: 95, closes: [95, 89.5, 89, 90, 90.5, 85, 82, 81] } : d)) as Day[]);
const vgt = () => pathOf([...whipsaw, flat(89), flat(89), flat(90)] as Day[]);
let doors = 0;
const doorOf = (gdx: MarketSession[]) => fixtureDoorOf(`risk-controls-rc3-${++doors}`, { GDX: gdx, VGT: vgt() });
const quad = (): Quad => ({ d1: { GDX: grid(), VGT: grid() }, g: { GDX: placeholder, VGT: placeholder }, first: 'D1' });
const V: EvalOptions = { enabled: { 'G:GDX': false } };
const strip = (b: unknown) => {
  const { rc: _rc, key: _key, ...rest } = b as { rc: unknown; key: unknown };

  return rest;
};

describe('RC 3 in the pool', () => {
  it('RC 2-expressible configurations equal RC 2 exactly (books, logs, result, record, identity, key)', () => {
    const configs: (RiskConfig2 | null)[] = [
      null,
      { version: 1, books: { 'D1:GDX': { protectiveStop: { mode: 'on', stopDistanceTenths: 80 }, hold: { mode: 'disabled' } }, 'D1:VGT': { declineGate: { mode: 'on', losses: 1, recoveryTenths: 1000, maxBlockSessions: 2 } } } },
      { version: 2, books: { 'D1:GDX': { protectiveStop: { mode: 'on', stopDistanceTenths: 80, activation: 'entry-day' } } } }
    ];

    for (const c of configs) {
      const d = doorOf(gdxSameDay());

      assert.deepEqual(runWithControls3(d, quad(), c, V, true, true, { cache: false }), runWithControls2(d, quad(), c, V, true, true, { cache: false }));
      assert.deepEqual(evaluateWithControls3(d, quad(), c, V, { cache: false }), evaluateWithControls2(d, quad(), c, V, { cache: false }));
    }
  });

  it('a D1·VGT restriction armed by an unfunded virtual loss leaves D1·GDX and Growth untouched; no refused signal is funded later', () => {
    const vgtControls: RiskConfig3 = {
      version: 3,
      books: { 'D1:VGT': { earlyStop: { mode: 'on', stopTenths: 20, sessions: 10 }, reentry: { mode: 'on', severityTenths: 5, method: 'cooldown', cooldownSessions: 5 } } }
    };
    const d = doorOf(gdxSameDay());
    const base = runWithControls3(d, quad(), null, V, true, false, { cache: false });
    const x = runWithControls3(d, quad(), vgtControls, V, true, false, { cache: false });
    const vb = x.books.find((b) => b.book === 'D1:VGT')! as unknown as { rc: { summary: { reentryArms?: number }; events3: { type: string; trade?: number }[] }; trades: { id: number }[] };
    const armedBy = vb.rc.events3.find((e) => e.type === 'reentry armed')!.trade!;
    const refused = x.result.funding.filter((f) => f.book === 'D1:VGT' && f.outcome === 'refused').map((f) => f.trade);

    assert.ok((vb.rc.summary.reentryArms ?? 0) >= 1);
    assert.ok(refused.includes(armedBy), 'the arming virtual trade was refused capital (unfunded)');
    for (const id of ['D1:GDX', 'G:VGT'] as const)
      assert.deepEqual(strip(x.books.find((b) => b.book === id)), strip(base.books.find((b) => b.book === id)), `${id} changed`);
    // every funded lot is a decision granted at its own instant, never a retrospectively funded signal
    for (const lot of x.result.lots) {
      const f = x.result.funding.find((r) => r.book === lot.book && r.trade === lot.trade.id)!;

      assert.equal(f.outcome, 'granted');
      assert.equal(f.t, lot.trade.dT);
    }
  });

  it('RC 3 exits flow through the unchanged pool: funded fills = virtual fills, one slot, Σ lots = net; an entry-session decline exit', () => {
    const c: RiskConfig3 = {
      version: 3,
      books: { 'D1:GDX': { declineExit: { mode: 'on', lossTenths: 50, declineTenths: 50, lookbackSessions: 1, reference: 'clamp', activation: 'entry-day' } } }
    };
    const d = doorOf(gdxSameDay());
    const x = runWithControls3(d, quad(), c, V, true, false, { cache: false });
    const g = x.result.lots.find((l) => l.book === 'D1:GDX')!;

    assert.equal(g.fills.at(-1)!.reason, 'decline exit');
    assert.equal(g.fills.at(-1)!.s, g.entryS); // exits in its own fill session
    assert.ok(g.fills.at(-1)!.k > g.trade.eK); // in a later minute
    for (const lot of x.result.lots) {
      assert.deepEqual(lot.fills.map((f) => [f.s, f.k, f.raw, f.reason]), lot.trade.fills.map((f) => [f.s, f.k, f.raw, f.reason]));
    }
    for (let i = 1; i < x.result.lots.length; i++) {
      const prev = x.result.lots[i - 1]!;

      assert.ok(!prev.open && prev.fills.at(-1)!.t <= x.result.lots[i]!.entryT, 'one slot');
    }
    assert.ok(Math.abs(x.result.lots.reduce((a, l) => a + l.net, 0) - x.result.net) < 1e-6);
  });
});
