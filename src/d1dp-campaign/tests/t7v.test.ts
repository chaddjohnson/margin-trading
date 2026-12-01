// REVISION 2, CORRECTION B — T7V (the conditional volatility-normalized combination track) and its precommitted trigger
// (the user's Assignment 3 brief §4; PROTOCOL_R2.md §5). No market data is read; the trigger cases are synthetic.
//   structures: the four patterns V, V+B, V+A3, V+A3+B; raw A1 never reachable; T1V's reference (clamp); each present
//     mechanism ON on ≥ 1 book; both T1V methods and both activations searched on each vol book; the protected asymmetric
//     quarters (methods differ on i ≡ 0 mod 4 when both books are vol, restriction methods on i ≡ 2 when both restrict);
//     inactive parameters invariant; every configuration inside the accepted GPU domain; the informed projection legal;
//     T7's seven raw patterns unchanged;
//   the trigger: fires / does not fire, the 95 % equality boundary, Q7 equality, ties with the best T1 member, no T1
//     member qualified, no T1V eligible, no T0 reference (fail closed), non-qualified members, folds independent;
//   the budget: exact integers of the revision-2 plan and the replicate numbering.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { encodeD1 } from '../../gpu-backend/encode.ts';
import { d1dpCampaignDomain } from '../../gpu-backend/domain.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import type { Door } from '../../vg-d1-growth-joint/data.ts';
import { benchmarks } from '../../d1-downside-protection/subjects.ts';
import {
  catGene,
  cfgId,
  decode,
  encode,
  inStructure,
  levelsOf,
  pinStratum,
  quadOf,
  rc3Of,
  rcGene,
  screenGenomes
} from '../space.ts';
import { campaignStructures, structures } from '../tracks.ts';
import { informedSeeds } from '../informed.ts';
import { t7vTrigger } from '../t7v.ts';
import { planSummary, roundReplicates } from '../budget.ts';
import { evidence, sev } from './fixtures.ts';

const n = benchmarks()['N/original'].subject;
const t7v = campaignStructures().filter((s) => s.track === 'T7V');
const books = ['GDX', 'VGT'] as const;

describe('T7V structures', () => {
  it('four strata V, V+B, V+A3, V+A3+B; T7 keeps its seven raw patterns unchanged', () => {
    assert.deepEqual(
      t7v.map((s) => s.id),
      ['T7V/V', 'T7V/V+B', 'T7V/V+A3', 'T7V/V+A3+B']
    );

    const r1 = structures().filter((s) => s.track === 'T7');
    const r2 = campaignStructures().filter((s) => s.track === 'T7');

    assert.deepStrictEqual(r2, r1);
    assert.deepEqual(
      r1.map((s) => s.id),
      ['T7/A1', 'T7/A3', 'T7/B', 'T7/A1+B', 'T7/A3+B', 'T7/A1+A3+B', 'T7/A1+A3']
    );
  });

  for (const st of t7v)
    it(`${st.id}: 512 screens — no raw A1, clamp, presence, both methods and activations, the asymmetric quarters`, () => {
      const N = 512;
      const present = st.id.split('/')[1]!.split('+');
      const gs = screenGenomes(N, 'fine', 'C19/broad', st.id, 'R201').map((x, i) => pinStratum(x, st, i, N));
      const seen = {
        vm: { GDX: new Set<string>(), VGT: new Set<string>() },
        act: { GDX: new Set<boolean>(), VGT: new Set<boolean>() }
      };
      let bothVol = 0;
      let bothVolSameAt0 = 0;
      let bothB = 0;
      let bothBSameAt2 = 0;

      gs.forEach((g, i) => {
        assert.ok(inStructure(g, st));

        const c = decode(g);
        const r = { GDX: rc3Of(c, 'GDX'), VGT: rc3Of(c, 'VGT') };

        assert.equal(cfgId(decode(encode(c))), cfgId(c));
        for (const s of books) {
          assert.notEqual(r[s].a1, 'raw', 'raw A1 coexists with its replacement');
          if (r[s].a1 === 'vol') {
            assert.equal(r[s].ref, 'clamp');
            seen.vm[s].add(r[s].vm);
            seen.act[s].add(r[s].a1EntryDay);
          }
          if (!present.includes('A3')) assert.equal(r[s].a3, false);
          if (!present.includes('B')) assert.equal(r[s].b, false);
        }
        assert.ok(books.some((s) => r[s].a1 === 'vol'));
        if (present.includes('A3')) assert.ok(books.some((s) => r[s].a3));
        if (present.includes('B')) assert.ok(books.some((s) => r[s].b));
        if (r.GDX.a1 === 'vol' && r.VGT.a1 === 'vol') {
          bothVol++;
          if (i % 4 === 0 && r.GDX.vm === r.VGT.vm) bothVolSameAt0++;
        }
        if (r.GDX.b && r.VGT.b) {
          bothB++;
          if (i % 4 === 2 && r.GDX.method === r.VGT.method) bothBSameAt2++;
        }
      });
      for (const s of books) {
        assert.deepEqual([...seen.vm[s]].sort(), ['atr', 'ret'], `${s}: both T1V methods`);
        assert.deepEqual([...seen.act[s]].sort(), [false, true], `${s}: both activations`);
      }
      assert.ok(bothVol > 0);
      assert.equal(bothVolSameAt0, 0, 'the protected asymmetric T1V-method quarter');
      if (present.includes('B')) {
        assert.ok(bothB > 0);
        assert.equal(bothBSameAt2, 0, 'the protected asymmetric restriction-method quarter');
      }
    });

  it('inactive parameters invariant: Q and the reference of a vol book; every gene of an OFF mechanism', () => {
    for (const st of t7v)
      for (const [i, g] of screenGenomes(64, 'fine', 'inv', st.id).map(
        (x, j) => [j, pinStratum(x, st, j, 64)] as const
      )) {
        const c = decode(g);
        const id = cfgId(c);

        for (const s of books) {
          const x = [...g];
          const r = rc3Of(c, s);

          x[rcGene(s, 'Q')] = (x[rcGene(s, 'Q')]! + 7) % levelsOf()[rcGene(s, 'Q')]!;
          x[catGene(s, 'ref')] = 2;
          if (!r.a3) x[rcGene(s, 'e')] = 0;
          if (!r.b) x[catGene(s, 'method')] = 4;
          assert.equal(cfgId(decode(x)), id, `${st.id} #${i} ${s}`);
        }
      }
  });

  it('every T7V configuration lies inside the accepted GPU domain', () => {
    const domain = d1dpCampaignDomain(n.quad.d1.VGT).features;
    const door = { from: '2016-01-04', to: '2024-12-31', dates: [] } as unknown as Door;

    for (const st of t7v)
      for (const g of screenGenomes(64, 'fine', 'domain', st.id).map((x, i) => pinStratum(x, st, i, 64))) {
        const c = decode(g);

        for (const o of [
          vOptions,
          { ...vOptions, d1Arm: 'native' as const },
          { ...vOptions, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } }
        ])
          for (const b of ['D1:GDX', 'D1:VGT'] as const)
            assert.equal(encodeD1(door, quadOf(c), c.controls as never, b, o).features & ~domain, 0n);
      }
  });

  it('the informed projection maps the library legally into every T7V stratum (V on both books at T1V points)', () => {
    for (const st of t7v)
      for (const r of [201, 202]) {
        const seeds = informedSeeds(st.id, r, n.quad.g.VGT);

        assert.equal(seeds.length, 18);
        for (const s of seeds) {
          assert.ok(inStructure(encode(s.cfg), st), `${st.id} ${s.label}`);
          for (const b of books) assert.equal(rc3Of(s.cfg, b).a1, 'vol');
        }
      }
  });
});

// ----- the trigger (synthetic qualification records) -----

const ref = (robust: number, cp90: number) => evidence('T0', 'T0/r2-both-stops', 0, { robust, p90: 4000, cp90 });
const t1 = (i: number, p90: number, o: { robust?: number; cp90?: number; q16?: boolean } = {}) =>
  evidence('T1', 'T1/both/clamp', i, { robust: o.robust ?? 100_000, p90, cp90: o.cp90 ?? 3000, q16: o.q16 ?? true });
const t1v = (i: number, robust: number, p90: number, o: { cp90?: number; q16?: boolean } = {}) =>
  evidence('T1V', 'T1V/both/ret', i, { robust, p90, cp90: o.cp90 ?? 3000, q16: o.q16 ?? true });

describe('the T7V trigger (PROTOCOL_R2.md §5)', () => {
  const T0 = [sev(ref(100_000, 5000)), sev(evidence('T0', 'T0/r2-neither', 1, { robust: 90_000, p90: 6000 }))];

  it('fires when a Q1–Q7 T1V member keeps ≥ 95 % and is strictly below every qualified T1 member', () => {
    const d = t7vTrigger(T0, [sev(t1(1, 4000)), sev(t1(2, 3500))], [sev(t1v(1, 96_000, 3400))]);

    assert.equal(d.run, true);
    assert.equal(d.reference!.selectRobust, 100_000);
    assert.equal(d.t1BestSelectP90D1, 3500);
    assert.equal(d.firing.length, 1);
  });

  it('a tie with the best qualified T1 member does not fire', () => {
    assert.equal(t7vTrigger(T0, [sev(t1(1, 3400))], [sev(t1v(1, 96_000, 3400))]).run, false);
  });

  it('exactly 95 % of the reference passes; just below does not', () => {
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 95_000, 3400))]).run, true);
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 94_999.99, 3400))]).run, false);
  });

  it('Q7 equality passes (confirmation p90 = the reference’s); above fails', () => {
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 99_000, 3000, { cp90: 5000 }))]).run, true);
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 99_000, 3000, { cp90: 5000.01 }))]).run, false);
  });

  it('no Q1–Q7-qualified T1 member: any eligible T1V member fires; T1 members failing Q7 or Q1–Q6 do not count', () => {
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 99_000, 9_000))]).run, true);
    assert.equal(
      t7vTrigger(T0, [sev(t1(1, 1000, { cp90: 6000 })), sev(t1(2, 1000, { q16: false }))], [sev(t1v(1, 99_000, 9_000))])
        .run,
      true
    );
  });

  it('no eligible T1V member (not Q1–Q6, failing Q7, or below 95 %) does not fire', () => {
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 99_000, 100, { q16: false }))]).run, false);
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 99_000, 100, { cp90: 9000 }))]).run, false);
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, 50_000, 100))]).run, false);
    assert.equal(t7vTrigger(T0, [], []).run, false);
  });

  it('no Q1–Q6-qualified T0 member: fail closed (no reference, no T7V), never an arbitrary benchmark', () => {
    const d = t7vTrigger(
      [sev(evidence('T0', 'T0/r2-neither', 2, { robust: 1e6, p90: 1, q16: false }))],
      [],
      [sev(t1v(1, 99_000, 100))]
    );

    assert.equal(d.run, false);
    assert.equal(d.reference, null);
    assert.match(d.reason, /fail closed/);
  });

  it('folds are independent: the same function on two folds’ inputs gives two different, separately recorded outcomes', () => {
    const a = t7vTrigger(T0, [sev(t1(1, 3000))], [sev(t1v(1, 99_000, 2000))]);
    const b = t7vTrigger(T0, [sev(t1(1, 1000))], [sev(t1v(1, 99_000, 2000))]);

    assert.equal(a.run, true);
    assert.equal(b.run, false);
  });

  it('a NaN statistic never satisfies a comparison', () => {
    assert.equal(t7vTrigger(T0, [], [sev(t1v(1, Number.NaN, 100))]).run, false);
  });
});

describe('the revision-2 budget (exact integers; brief §3.3, §4.3)', () => {
  it('base, conditional T7V, escalation and the replicate numbering', () => {
    const p = planSummary();

    assert.deepEqual(p.totals.base, { lanes: 918, capRequested: 117_558_000 });
    assert.deepEqual(p.baseByTrack.T0, { lanes: 204, capRequested: 26_124_000 });
    assert.deepEqual(p.totals.conditionalBase, { lanes: 68, capRequested: 8_708_000 });
    assert.deepEqual(p.totals.escalation, { lanes: 540, capRequested: 57_348_000 });
    assert.deepEqual(p.totals.conditionalEscalation, { lanes: 40, capRequested: 4_248_000 });
    assert.equal(p.totals.worstCaseCeiling, 187_862_000);
    // T0's 4 strata × 3 = 12 stratum-equivalents ≥ the largest challenger's 9 (and its per-stratum count is ×3)
    assert.ok(p.strataPerTrack.T0 * p.t0Multiplier >= Math.max(p.strataPerTrack.T1, p.strataPerTrack.T5));
    assert.deepEqual(roundReplicates('T0', 'C19', 'broad', 0), [201, 202, 203, 204, 205, 206]);
    assert.deepEqual(roundReplicates('T0', 'C19', 'broad', 1), [207, 208, 209]);
    assert.deepEqual(roundReplicates('T1', 'C19', 'broad', 2), [204]);
    assert.deepEqual(roundReplicates('T0', 'C24', 'informed', 2), [210, 211, 212]);
    assert.deepEqual(roundReplicates('T7V', 'C24', 'broad', 0), [201, 202, 203, 204]);
    assert.throws(() => roundReplicates('T1', 'C19', 'refine', 1), /no replicate rounds/);
    assert.throws(() => roundReplicates('T1', 'C21', 'informed', 1), /C24 only/);
  });
});
