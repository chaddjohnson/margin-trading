// The campaign genome, strata and lane plumbing (src/d1dp-campaign/{space,tracks,budget}.ts) — no market data is read:
//   N/original's D1 pair and controls reproduce its registered identity rc1-f1a8b57cb02455c3 through the genome, and its
//   archive key equals Assignment 3's key (labKeyOf: RC 2 keys unchanged byte for byte);
//   45 protected strata (T0 3, T1 9, T1V 8, T3 3, T4 3, T5 9, T6 3, T7 7), each self-consistent; every screen genome stays
//   in its stratum, decodes, round-trips (decode ∘ encode), and its mechanism pattern obeys the stratum (T0: no RC 3; T1:
//   raw A1 with the stratum's reference; T1V: a volatility scale with the stratum's method; T7: every present mechanism on
//   at least one book, absent ones OFF);
//   neighbourhoods exclude the centre and duplicates and never move a categorical gene; refinement moves stay in the
//   stratum and within the bound; inactive conditional genes never create a second identity;
//   T0's matching multiplier is 3 (the largest track's 9 strata over T0's 3).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { benchmarks } from '../../d1-downside-protection/subjects.ts';
import { evalKeyOf as a3EvalKeyOf } from '../../vg-l0-full-joint/space.ts';
import { labKeyOf } from '../../gpu-backend/lab.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import { Rng } from '../../optimizer/rng.ts';
import {
  catGene,
  cfgId,
  decode,
  encode,
  genomeOfPhenotype,
  inStructure,
  levelsOf,
  maxMoves,
  mechPatternOf,
  movesOf,
  nCat,
  neighbourhood,
  pinStratum,
  rc3Of,
  rcGene,
  screenGenomes,
  setFixedGrowth
} from '../space.ts';
import { campaignStructures, checkStructures, structures } from '../tracks.ts';
import type { D1RiskControls3 } from '../../d1-risk-controls-rc3/config.ts';
import { strataPerTrack, t0Multiplier } from '../budget.ts';

const n = benchmarks()['N/original'].subject;

setFixedGrowth(n.quad.g.VGT);

describe('identity', () => {
  it('N/original through the campaign genome: its registered identity and Assignment 3 archive key', () => {
    const c = decode(genomeOfPhenotype(n.quad, n.controls as never));

    assert.equal(cfgId(c), 'rc1-f1a8b57cb02455c3');
    assert.notEqual(c.controls?.version, 3); // an RC 1 / RC 2 configuration (no RC 3 control)
    assert.equal(labKeyOf('D24', c, vOptions), a3EvalKeyOf('D24', c as never, vOptions));
  });

  it('inactive conditional genes never create a second identity', () => {
    const g = genomeOfPhenotype(n.quad, n.controls as never);
    const base = cfgId(decode(g));

    for (const s of ['GDX', 'VGT'] as const) {
      const x = [...g];

      // A1, A3 and the restriction are OFF: their parameters are inactive
      for (const k of ['L', 'Q', 'k', 'n', 'z', 'e', 'N', 'S', 'D', 'U', 'up', 'sma', 'cool', 'M'] as const)
        x[rcGene(s, k)] = 0;
      x[catGene(s, 'ref')] = 2;
      x[catGene(s, 'method')] = 3;
      assert.equal(cfgId(decode(x)), base);
    }
  });
});

describe('strata', () => {
  it('revision 1 keeps its 45 strata; revision 2 has 50 (46 unconditional + 4 conditional T7V), each self-consistent', () => {
    assert.equal(structures().length, 45);
    assert.deepEqual(
      structures()
        .map((s) => s.id)
        .filter((id) => id.startsWith('T0/')),
      ['T0/a-legacy', 'T0/b-stops', 'T0/c-gated']
    );
    assert.equal(checkStructures(), 50);
    assert.deepEqual(strataPerTrack, { T0: 4, T1: 9, T1V: 8, T3: 3, T4: 3, T5: 9, T6: 3, T7: 7, T7V: 4 });
    assert.equal(t0Multiplier, 3);
    // the unchanged tracks have identical structures in both revisions
    const r1 = new Map(structures().map((s) => [s.id, s]));

    for (const s of campaignStructures())
      if (s.track !== 'T0' && s.track !== 'T7V') assert.deepStrictEqual(s, r1.get(s.id));
  });

  for (const st of [...structures(), ...campaignStructures().filter((s) => s.track === 'T0' || s.track === 'T7V')])
    it(`${st.id}: screens stay in the stratum, decode, round-trip and obey its mechanism pattern`, () => {
      const N = 48;
      const gs = screenGenomes(N, 'fine', 'test', st.id).map((x, i) => pinStratum(x, st, i, N));
      const ids = new Set<string>();

      for (const g of gs) {
        assert.ok(inStructure(g, st));

        const c = decode(g);
        const id = cfgId(c);

        ids.add(id);
        assert.equal(cfgId(decode(encode(c))), id);

        const r = { GDX: rc3Of(c, 'GDX'), VGT: rc3Of(c, 'VGT') };
        const on = (m: 'a1raw' | 'vol' | 'a3' | 'b') =>
          (['GDX', 'VGT'] as const).filter((s) =>
            m === 'a1raw' ? r[s].a1 === 'raw' : m === 'vol' ? r[s].a1 === 'vol' : m === 'a3' ? r[s].a3 : r[s].b
          );

        if (st.track === 'T0') assert.equal(mechPatternOf(c), 'GDX:-|VGT:-');
        if (st.track === 'T1') {
          const [, books, ref] = st.id.split('/');

          assert.deepEqual(on('a1raw'), books === 'both' ? ['GDX', 'VGT'] : [books]);
          for (const s of on('a1raw')) assert.equal(r[s].ref, ref);
          assert.deepEqual([...on('vol'), ...on('a3'), ...on('b')], []);
        }
        if (st.track === 'T1V') {
          assert.ok(on('vol').length >= 1 && on('a1raw').length === 0 && on('a3').length === 0 && on('b').length === 0);
          for (const s of on('vol'))
            assert.ok((c.controls!.books[`D1:${s}`] as D1RiskControls3).declineExit!.mode === 'on');
        }
        if (st.track === 'T7') {
          const present = st.id.split('/')[1]!.split('+');

          if (present.includes('A1')) assert.ok(on('a1raw').length >= 1);
          else assert.equal(on('a1raw').length, 0);
          if (present.includes('A3')) assert.ok(on('a3').length >= 1);
          else assert.equal(on('a3').length, 0);
          if (present.includes('B')) assert.ok(on('b').length >= 1);
          else assert.equal(on('b').length, 0);
          assert.equal(on('vol').length, 0);
        }
        if (st.track === 'T7V') {
          const present = st.id.split('/')[1]!.split('+');

          assert.equal(on('a1raw').length, 0, 'raw A1 never in T7V');
          assert.ok(on('vol').length >= 1);
          for (const s of on('vol')) assert.equal(r[s].ref, 'clamp');
          if (present.includes('A3')) assert.ok(on('a3').length >= 1);
          else assert.equal(on('a3').length, 0);
          if (present.includes('B')) assert.ok(on('b').length >= 1);
          else assert.equal(on('b').length, 0);
        }
      }
      assert.ok(ids.size >= N - 2, `${ids.size} distinct identities of ${N}`);

      const c = decode(gs[0]!);
      const nb = neighbourhood(c, { name: 'r1', n: 16, labels: ['test', st.id] });

      assert.ok(nb.length > 8 && nb.every((p) => p.id !== cfgId(c)) && new Set(nb.map((p) => p.id)).size === nb.length);
      for (const p of nb)
        assert.deepEqual(
          encode(p.cfg).slice(0, nCat),
          encode(c).slice(0, nCat),
          'a neighbour moved a categorical gene'
        );

      const moves = movesOf(c, { structure: st });

      assert.ok(moves.length > 0 && moves.length <= maxMoves);
      for (const m of moves) assert.ok(inStructure(encode(m), st) || inStructure(pinStratum(encode(m), st, 0, 1), st));
    });

  it('the precommitted gate parity subjects are reachable for every track', () => {
    const levels = levelsOf();

    for (const st of structures().filter((_s, i) => i % 9 === 0)) {
      const rng = new Rng([1, st.id.length]);

      assert.ok(
        inStructure(
          pinStratum(
            levels.map((l) => rng.int(l)),
            st,
            0,
            1
          ),
          st
        )
      );
    }
  });
});
