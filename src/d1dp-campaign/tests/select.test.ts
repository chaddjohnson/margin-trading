// The campaign's precommitted selection rules (src/d1dp-campaign/select.ts) on synthetic evidence (no evaluation):
// the T0 reference is the strongest robust T0 (never a weaker one); Q7 with equality passing; the 95 % primary rule
// against BOTH T0 and N/original with the lowest selection p90 D1 loss; ties; "no qualifying improvement"; the roles; the
// material label on the confirmation family; both Pareto sets; a member without a funded D1 lot never wins the risk front.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type SEvidence,
  materialImprovement,
  paretoSets,
  primaryOf,
  q7,
  rolesOf,
  selectTrack,
  t0Reference
} from '../select.ts';

const ev = (id: string, o: Partial<SEvidence> = {}): SEvidence => ({
  id,
  label: id,
  track: 'T1',
  qualified16: true,
  centreNet: 300_000,
  centreDd: 20_000,
  selectRobust: 200_000,
  confirmRobust: 200_000,
  selectP90D1: 8_000,
  confirmP90D1: 8_000,
  centreD1: 7_000,
  confirmP10Net: 150_000,
  confirmP90Dd: 25_000,
  ...o
});

describe('the T0 reference and Q7', () => {
  it('the highest selection robust qualified T0 member; ties by lower selection p90 D1 loss', () => {
    const t0 = [
      ev('a', { selectRobust: 210_000 }),
      ev('b', { selectRobust: 220_000, qualified16: false }),
      ev('c', { selectRobust: 210_000, selectP90D1: 7_000 })
    ];

    assert.equal(t0Reference(t0)!.id, 'c');
    assert.equal(t0Reference([ev('x', { qualified16: false })]), null);
  });

  it('Q7: confirmation p90 D1 loss ≤ the reference’s (equality passes); no reference → fails', () => {
    const ref = ev('t0', { confirmP90D1: 8_000 });

    assert.ok(q7(ev('e', { confirmP90D1: 8_000 }), ref));
    assert.ok(!q7(ev('e', { confirmP90D1: 8_000.01 }), ref));
    assert.ok(!q7(ev('e'), null));
  });
});

describe('the primary rule', () => {
  const ref = ev('t0', { selectRobust: 200_000, confirmP90D1: 8_000 });
  const nOrig = ev('n', { selectRobust: 210_000, confirmP90D1: 8_100, confirmRobust: 205_000 });

  it('retains ≥ 95 % of BOTH T0 and N/original, then the lowest selection p90 D1 loss', () => {
    const ms = [
      ev('lowloss-but-poor', { selectRobust: 190_000, selectP90D1: 3_000, confirmP90D1: 4_000 }), // 190k < 0.95 × 210k = 199.5k
      ev('kept-1', { selectRobust: 200_000, selectP90D1: 6_000, confirmP90D1: 7_000 }),
      ev('kept-2', { selectRobust: 205_000, selectP90D1: 6_500, confirmP90D1: 7_500 }),
      ev('fails-q7', { selectRobust: 230_000, selectP90D1: 2_000, confirmP90D1: 9_000 })
    ];
    const p = primaryOf(ms, ref, nOrig);

    assert.equal(p.primary!.id, 'kept-1');
    assert.equal(primaryOf(ms, ref, nOrig, 0.9).primary!.id, 'lowloss-but-poor'); // the 90 % sensitivity band
    assert.equal(primaryOf(ms, ref, nOrig, 1).primary, null); // nobody keeps 100 % of N/original's 210k but fails-q7
  });

  it('ties by higher selection robust net; nothing eligible → no qualifying improvement; no reference → refused', () => {
    const ms = [
      ev('a', { selectRobust: 205_000, selectP90D1: 5_000, confirmP90D1: 5_000 }),
      ev('b', { selectRobust: 206_000, selectP90D1: 5_000, confirmP90D1: 5_000 })
    ];

    assert.equal(primaryOf(ms, ref, nOrig).primary!.id, 'b');
    assert.equal(primaryOf([ev('z', { qualified16: false })], ref, nOrig).reason, 'no qualifying improvement');
    assert.equal(primaryOf(ms, null, nOrig).primary, null);
  });

  it('roles and the whole track record', () => {
    const ms = [
      ev('profit', { centreNet: 400_000, selectRobust: 201_000, confirmP90D1: 7_000 }),
      ev('safe', { selectRobust: 200_000, selectP90D1: 4_000, confirmP90D1: 5_000 })
    ];
    const r = rolesOf(ms, ref);

    assert.equal(r['actual-profit']!.id, 'profit');
    assert.equal(r['robust-profit']!.id, 'profit');
    assert.equal(r['lower-D1-loss']!.id, 'safe');
    assert.equal(r.balanced!.id, 'safe');

    const t = selectTrack(ms, [ref], nOrig);

    assert.equal(t.t0Reference, 't0');
    assert.equal(t.primary.primary!.id, 'safe');
  });
});

describe('the material label and the Pareto sets', () => {
  it('≥ $2,500 or ≥ 20 % lower confirmation p90 D1 loss AND confirmation robust ≥ 95 % of N/original', () => {
    const n = ev('n', { confirmP90D1: 10_000, confirmRobust: 200_000 });

    assert.ok(materialImprovement(ev('a', { confirmP90D1: 7_500, confirmRobust: 190_000 }), n).material);
    assert.ok(materialImprovement(ev('b', { confirmP90D1: 8_000, confirmRobust: 190_000 }), n).material); // 20 %
    assert.ok(!materialImprovement(ev('c', { confirmP90D1: 8_100, confirmRobust: 190_000 }), n).material);
    assert.ok(!materialImprovement(ev('d', { confirmP90D1: 5_000, confirmRobust: 189_999 }), n).material);
  });

  it('the risk front never admits a member without a funded D1 lot; the conventional front is non-dominated', () => {
    const ms = [
      ev('noD1', { centreD1: null, centreNet: 500_000 }),
      ev('a', { centreNet: 300_000, centreD1: 5_000 }),
      ev('b', { centreNet: 280_000, centreD1: 6_000 })
    ];
    const p = paretoSets(ms);

    assert.deepEqual(p.risk, ['a']);
    assert.ok(p.conventional.includes('noD1'));
  });
});
