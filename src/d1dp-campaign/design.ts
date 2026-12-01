// The campaign's EXACT DESIGN as reviewable, machine-readable records (Assignment 2 brief §9 item 4: track / stratum / lane
// map, seed provenance and the exact parameter inventory). Every value is derived from the frozen code (the freeze's
// codeDigest pins it); `main.ts freeze` seals these four records under results/design/ with the freeze, and
// `main.ts design` prints them (read-only). No data is read.
import { d1Box } from '../vg-d1-growth-joint/space.ts';
import { controlBox, controlKeys } from '../vg-l0-full-joint/space.ts';
import { planSummary, roundReplicates } from './budget.ts';
import { informedSeeds, seedLibrary } from './informed.ts';
import { geneKeys, levelsOf, nCat, rcBox, rcKeys, setFixedGrowth } from './space.ts';
import { type TrackId, campaignStructures, isConditional, trackIds } from './tracks.ts';
import { benchmarks } from '../d1-downside-protection/subjects.ts';

const growth = () => benchmarks()['N/original'].subject.quad.g.VGT;

// every gene: index, key, kind, level count and its decoded domain
export const geneInventory = () => {
  const lv = levelsOf();
  const d1Keys = d1Box.map((b) => String(b.key));

  return geneKeys.map((key, i) => {
    const [a, b] = key.split('.') as [string, string];
    const [sym, k] = a === 'GDX' || a === 'VGT' ? [a, b] : [b, a];
    const base = { index: i, key, levels: lv[i]! };

    if (i < nCat)
      return { ...base, kind: 'categorical', symbol: sym, levelsAre: 'index 0 … levels − 1 (decode in space.ts)' };
    if (d1Keys.includes(k!)) {
      const b = d1Box.find((x) => String(x.key) === k)!;

      return { ...base, kind: 'D1 grid (Priority 3 box)', symbol: sym, min: b.min, max: b.max };
    }
    if ((controlKeys as readonly string[]).includes(k!)) {
      const b = controlBox[k as (typeof controlKeys)[number]];

      return {
        ...base,
        kind: 'RC 1 / RC 2 control (NL0 box)',
        symbol: sym,
        min: b.min,
        max: b.max,
        step: b.step,
        radius: b.radius
      };
    }
    if ((rcKeys as readonly string[]).includes(k!)) {
      const b = rcBox[k as (typeof rcKeys)[number]];

      return {
        ...base,
        kind: 'RC 3 / T1V numeric',
        symbol: sym,
        min: b.min,
        max: b.max,
        step: 1,
        radius: b.radius,
        onDefault: b.default
      };
    }
    throw new Error(`gene ${key}: unknown kind`);
  });
};

// every protected stratum of revision 2: its pins, allowed sets, at-least-one repairs, protected factors (gene keys)
export const strataMap = () =>
  campaignStructures().map((st) => ({
    id: st.id,
    track: st.track,
    conditional: isConditional(st.track as TrackId),
    description: st.description,
    fixed: Object.fromEntries([...st.fixed].map(([g, v]) => [geneKeys[g]!, v])),
    allowed: Object.fromEntries([...st.allowed].map(([g, v]) => [geneKeys[g]!, [...v]])),
    atLeastOne: st.atLeastOne.map((a) => ({ name: a.name, genes: a.genes.map((g) => geneKeys[g]!), on: [...a.on] })),
    factors: st.factors.map((f) => ({ name: f.name, gene: geneKeys[f.gene]!, values: [...f.values] })),
    ...(st.asymmetric ? { asymmetric: st.asymmetric.map((g) => geneKeys[g]!) } : {}),
    ...(st.asymmetric2 ? { asymmetric2: st.asymmetric2.map((g) => geneKeys[g]!) } : {})
  }));

// the lane plan of revision 2 (exact integers: base, conditional T7V, escalation ceilings)
export const lanePlan = () => ({ tracks: trackIds, ...planSummary() });

// the deduplicated informed library (provenance labels) and the seeds each stratum's informed base replicates receive
// (the actual C24 replicate numbers, budget.ts roundReplicates)
export const seedProvenance = () => {
  setFixedGrowth(growth());
  const lib = seedLibrary();

  return {
    pairs: lib.pairs.map((p) => ({ label: p.label, provenance: p.provenance, source: p.source })),
    dropped: lib.dropped,
    perStratum: campaignStructures().map((st) => ({
      stratum: st.id,
      replicates: roundReplicates(st.track as TrackId, 'C24', 'informed', 0).map((r) => {
        const s = informedSeeds(st.id, r, growth());

        return { replicate: r, seeds: s.length, labels: s.map((x) => x.label) };
      })
    }))
  };
};

export const designRecords = () => ({
  inventory: { kind: 'd1dp-campaign gene inventory', genes: geneInventory() },
  strata: {
    kind: 'd1dp-campaign protected strata (revision 2)',
    valuesAre:
      'genome level indexes (decoded value = min + index × step, gene inventory); pins of inactive genes are dormant values masked from identity',
    strata: strataMap()
  },
  plan: { kind: 'd1dp-campaign lane plan (revision 2; deterministic caps)', ...lanePlan() },
  seeds: { kind: 'd1dp-campaign informed seed provenance (revision 2)', ...seedProvenance() }
});
