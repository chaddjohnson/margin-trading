// REVISION 2, CORRECTION A — the coverage proof of T0's four stop-presence strata (the user's Assignment 3 brief §3.2;
// AMENDMENTS.md AM1). No market data is read. At the EFFECTIVE-GENOME level (the canonical genome decode ∘ encode, whose
// inactive genes take the canonicalizer's dormant values):
//   1. every legal existing (no RC 3 / T1V) discrete architecture — per book family A/B/C/D (no stop / stop + legacy hold
//      / stop + disabled hold / stop + adaptive hold), decline gate OFF/ON, and for a stop book its activation
//      next-session/entry-day: 14 per book, 196 pairs — with several representative legal ordinal settings belongs to
//      EXACTLY ONE revision-2 T0 stratum, and to the one its stop-presence pattern names;
//   2. revision 1's T0 union MISSES the asymmetric architectures with both decline gates OFF (VGT-only stop; GDX-only
//      stop — 6 architectures each) and double-counts others (its strata overlap), both shown explicitly;
//   3. every screen genome of every revision-2 T0 stratum is in the no-new-mechanism domain (no RC 3 / T1V control, every
//      constraint legal), decodes and round-trips; the protected factors cover all four gate combinations (and every stop
//      family × activation of a stop book) in every 512-position screen;
//   4. inactive parameters never change the identity (an A book's stop activation and stop / adaptive-hold controls; an
//      OFF gate's K, r, c; a C book's D1 hold and buffer; every RC 3 gene); illegal combinations are refused or repaired
//      exactly as the existing canonicalizer does;
//   5. the informed seeds' legal projection into each T0 stratum stays in it and round-trips; N/original lands natively
//      in T0/r2-both-stops with its registered identity;
//   6. every revision-2 T0 configuration lies inside the accepted GPU domain (its encoded feature bits ⊆
//      d1dpCampaignDomain's).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { benchmarks } from '../../d1-downside-protection/subjects.ts';
import { Rng } from '../../optimizer/rng.ts';
import { encodeD1 } from '../../gpu-backend/encode.ts';
import { d1dpCampaignDomain } from '../../gpu-backend/domain.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import type { Door } from '../../vg-d1-growth-joint/data.ts';
import {
  actGene,
  catGene,
  cfgId,
  ctlGene,
  d1Offset,
  decode,
  encode,
  famGene,
  gateGene,
  genomeOfPhenotype,
  inStructure,
  levelsOf,
  mechPatternOf,
  nCat,
  pinStratum,
  quadOf,
  rcGene,
  rcKeys,
  screenGenomes,
  setFixedGrowth,
  strataSequence
} from '../space.ts';
import { campaignStructures, structureOf, structures } from '../tracks.ts';
import { informedSeeds } from '../informed.ts';

const n = benchmarks()['N/original'].subject;

setFixedGrowth(n.quad.g.VGT);

const r2 = campaignStructures().filter((s) => s.track === 'T0');
const r1 = structures().filter((s) => s.track === 'T0');
const books = ['GDX', 'VGT'] as const;
const fams = ['A', 'B', 'C', 'D'] as const;

// every legal discrete architecture of one book: [family index, gate, activation] (activation only for a stop family)
const perBook: [number, number, number][] = [];

for (let f = 0; f < 4; f++) for (const g of [0, 1]) for (const a of f === 0 ? [0] : [0, 1]) perBook.push([f, g, a]);

// a genome of an architecture with random legal ordinal settings and every RC 3 switch OFF
const genomeOf = (arch: Record<'GDX' | 'VGT', [number, number, number]>, rng: Rng) => {
  const lv = levelsOf();
  const g = lv.map((l) => rng.int(l));

  for (const s of books) {
    g[famGene[s]] = arch[s][0];
    g[gateGene[s]] = arch[s][1];
    g[actGene[s]] = arch[s][2];
    for (const k of ['a1', 'a3', 'b'] as const) g[catGene(s, k)] = 0;
  }
  return g;
};
const canonical = (g: number[]) => encode(decode(g));
const stratumOfArch = (arch: Record<'GDX' | 'VGT', [number, number, number]>) =>
  `T0/r2-${arch.GDX[0] === 0 ? (arch.VGT[0] === 0 ? 'neither' : 'VGT-stop') : arch.VGT[0] === 0 ? 'GDX-stop' : 'both-stops'}`;

describe('T0 revision 2: an exact partition of the existing legal architecture', () => {
  it('14 architectures per book, 196 pairs; each (with 5 ordinal settings) in exactly one revision-2 stratum — the one its stop pattern names', () => {
    assert.equal(perBook.length, 14);

    const rng = new Rng([20261201, 3]);
    let checked = 0;
    const per = new Map<string, number>();

    for (const a of perBook)
      for (const b of perBook) {
        const arch = { GDX: a, VGT: b };

        for (let rep = 0; rep < 5; rep++) {
          const g = canonical(genomeOf(arch, rng));
          const hits = r2.filter((st) => inStructure(g, st)).map((st) => st.id);

          assert.deepEqual(
            hits,
            [stratumOfArch(arch)],
            `architecture ${JSON.stringify(arch)}: ${hits.join(',') || 'none'}`
          );
          assert.equal(mechPatternOf(decode(g)), 'GDX:-|VGT:-');
          per.set(hits[0]!, (per.get(hits[0]!) ?? 0) + 1);
          checked++;
        }
      }
    assert.equal(checked, 980);
    // 2 × 2 gate combinations on (A, A); 12 × 2 for each one-stop pattern; 12 × 12 for both
    assert.deepEqual(Object.fromEntries([...per].sort()), {
      'T0/r2-GDX-stop': 2 * 12 * 5,
      'T0/r2-VGT-stop': 2 * 12 * 5,
      'T0/r2-both-stops': 12 * 12 * 5,
      'T0/r2-neither': 2 * 2 * 5
    });
  });

  it('the two missing asymmetric no-gate cases: in revision 1 in NO stratum; in revision 2 in exactly one', () => {
    const rng = new Rng([7, 7]);

    for (const [stopBook, want] of [
      ['VGT', 'T0/r2-VGT-stop'],
      ['GDX', 'T0/r2-GDX-stop']
    ] as const)
      for (const fam of [1, 2, 3])
        for (const act of [0, 1]) {
          const arch = { GDX: [0, 0, 0] as [number, number, number], VGT: [0, 0, 0] as [number, number, number] };

          arch[stopBook] = [fam, 0, act];

          const g = canonical(genomeOf(arch, rng));

          assert.deepEqual(
            r1.filter((st) => inStructure(g, st)).map((s) => s.id),
            [],
            `${stopBook}-only ${fams[fam]} was reachable in revision 1`
          );
          assert.deepEqual(
            r2.filter((st) => inStructure(g, st)).map((s) => s.id),
            [want]
          );
        }
  });

  it("revision 1's strata overlapped (A,A with a gate ON was in a-legacy and c-gated); revision 2's never do", () => {
    const g = canonical(genomeOf({ GDX: [0, 1, 0], VGT: [0, 0, 0] }, new Rng([1, 2])));

    assert.deepEqual(
      r1.filter((st) => inStructure(g, st)).map((s) => s.id),
      ['T0/a-legacy', 'T0/c-gated']
    );
    assert.deepEqual(
      r2.filter((st) => inStructure(g, st)).map((s) => s.id),
      ['T0/r2-neither']
    );
  });
});

describe('T0 revision 2: screens, factors, invariance, projection, device domain', () => {
  const N = 512;

  for (const st of r2)
    it(`${st.id}: 512 screen genomes legal, RC 3-free, round-tripping; every protected combination covered`, () => {
      const gs = screenGenomes(N, 'fine', 'C19/broad', st.id, 'R201').map((x, i) => pinStratum(x, st, i, N));
      const combos = new Set<string>();

      for (const g of gs) {
        assert.ok(inStructure(g, st));

        const c = decode(g);

        assert.notEqual((c.controls as { version?: number } | null)?.version, 3, 'an RC 3 control leaked into T0');
        assert.equal(mechPatternOf(c), 'GDX:-|VGT:-');
        assert.equal(cfgId(decode(encode(c))), cfgId(c));
        assert.ok(inStructure(encode(c), st), 'the canonical genome left the stratum');
        combos.add(st.factors.map((f) => g[f.gene]).join(','));
      }

      const P = st.factors.reduce((a, f) => a * f.values.length, 1);

      assert.equal(combos.size, P, `${combos.size} of ${P} protected combinations`);
      assert.ok(st.factors.some((f) => f.name === 'gate GDX') && st.factors.some((f) => f.name === 'gate VGT'));
      // full cycles: every combination at least ⌊512 / P⌋ times
      const seq = strataSequence(st, N);
      const counts = new Map<string, number>();

      for (const l of seq) counts.set(l.join(','), (counts.get(l.join(',')) ?? 0) + 1);
      assert.ok([...counts.values()].every((k) => k >= Math.floor(N / P)));
    });

  it('inactive parameters never change the identity; illegal settings are repaired as the canonicalizer does', () => {
    const rng = new Rng([42, 1]);

    for (let i = 0; i < 200; i++) {
      const arch = { GDX: perBook[rng.int(14)]!, VGT: perBook[rng.int(14)]! };
      const g = genomeOf(arch, rng);
      const id = cfgId(decode(g));

      for (const s of books) {
        const x = [...g];

        if (arch[s][0] === 0) {
          x[actGene[s]] = 1 - x[actGene[s]]!;
          for (const k of ['d', 'hx', 'g'] as const) x[ctlGene(s, k)] = rng.int(levelsOf()[ctlGene(s, k)]!);
        }
        if (arch[s][0] !== 3)
          for (const k of ['hx', 'g'] as const) x[ctlGene(s, k)] = rng.int(levelsOf()[ctlGene(s, k)]!);
        if (arch[s][1] === 0)
          for (const k of ['k', 'r', 'c'] as const) x[ctlGene(s, k)] = rng.int(levelsOf()[ctlGene(s, k)]!);
        if (arch[s][0] === 2) for (const j of [3, 5]) x[d1Offset[s] + j] = rng.int(levelsOf()[d1Offset[s] + j]!); // C: hold, buffer inert
        for (const k of rcKeys) x[rcGene(s, k)] = rng.int(levelsOf()[rcGene(s, k)]!);
        for (const k of ['ref', 'a1act', 'vm', 'a3act', 'method', 'expiry'] as const)
          x[catGene(s, k)] = rng.int(levelsOf()[catGene(s, k)]!);
        assert.equal(
          cfgId(decode(x)),
          id,
          `book ${s} ${JSON.stringify(arch[s])}: an inactive gene changed the identity`
        );
      }
    }
  });

  it('the adaptive bound is repaired (≥ the hold + 3) and a hold policy without a stop is outside A–D', async () => {
    const { cellOfControls } = await import('../space.ts');

    assert.throws(
      () => cellOfControls({ version: 2, books: { 'D1:GDX': { hold: { mode: 'disabled' } } } } as never),
      /hold policy without the stop/
    );

    const rng = new Rng([9, 9]);

    for (let i = 0; i < 50; i++) {
      const g = genomeOf({ GDX: [3, rng.int(2), rng.int(2)], VGT: [0, 0, 0] }, rng);

      g[ctlGene('GDX', 'hx')] = 0; // 6 days: below any hold + 3
      const c = decode(g);
      const hold = (c.controls!.books['D1:GDX'] as { hold: { extendedHoldDays: number } }).hold;

      assert.ok(hold.extendedHoldDays >= c.d1.GDX.maximumHoldDays + 3);
    }
  });

  it('informed seeds project legally into each T0 stratum and round-trip; N/original is native to T0/r2-both-stops', () => {
    for (const st of r2)
      for (const r of [201, 202, 203]) {
        const seeds = informedSeeds(st.id, r, n.quad.g.VGT);

        assert.equal(seeds.length, 18);
        for (const s of seeds) {
          assert.ok(inStructure(encode(s.cfg), st), `${st.id} seed ${s.label} left the stratum`);
          assert.equal(cfgId(decode(encode(s.cfg))), cfgId(s.cfg));
          assert.equal(mechPatternOf(s.cfg), 'GDX:-|VGT:-');
        }
      }

    const g = genomeOfPhenotype(n.quad, n.controls as never);

    assert.equal(cfgId(decode(g)), 'rc1-f1a8b57cb02455c3');
    assert.deepEqual(
      r2.filter((st) => inStructure(encode(decode(g)), st)).map((s) => s.id),
      ['T0/r2-both-stops']
    );
    assert.equal(cfgId(informedSeeds('T0/r2-both-stops', 201, n.quad.g.VGT).at(-2)!.cfg), 'rc1-f1a8b57cb02455c3'); // its focus seed
  });

  it('every revision-2 T0 configuration lies inside the accepted GPU domain (feature bits ⊆ d1dpCampaignDomain)', () => {
    const domain = d1dpCampaignDomain(n.quad.d1.VGT).features;
    const door = { from: '2016-01-04', to: '2024-12-31', dates: [] } as unknown as Door;
    const options = [
      vOptions,
      { ...vOptions, d1Arm: 'native' as const },
      { ...vOptions, friction: { stopFill: 'next-open' as const, stopSlippageBps: 25 } }
    ];

    for (const st of r2) {
      const gs = screenGenomes(64, 'fine', 'domain', st.id).map((x, i) => pinStratum(x, st, i, 64));

      for (const g of gs) {
        const c = decode(g);

        for (const o of options)
          for (const b of ['D1:GDX', 'D1:VGT'] as const) {
            const f = encodeD1(door, quadOf(c), c.controls as never, b, o).features;

            assert.equal(f & ~domain, 0n, `${st.id}: feature bits outside the accepted domain`);
          }
      }
    }
  });
});

void nCat;
void structureOf;
