// MSD1-SD04 exact worst-case counts (PROTOCOL.md §11; brief §6) — no data, no evaluation: bank sizes, the frozen strata,
// quotas and per-centre costs only. Data-dependent strata (S2, S3, S5, S6) are counted as if disjoint from everything
// else (the worst case); the a-priori strata (S1, S4, S7) are counted exactly with their overlaps.
import { P1, P2, SLICE_DIAGNOSTICS_PER_FOLD, SUPERSET_SIZE, type CutoffKey, cutoffKeys, fidelity } from './context.ts';
import { banksOf } from './banks.ts';
import { assignDoors, censusSizes, configCount, subsets } from './enumerate.ts';
import { controlSample, frameOf, plainConfigs } from './strata.ts';
import { P2_PER_CENTRE } from './evidence.ts';
import { GATE_CHARGE } from './jobs.ts';

export const DRAWS_PER_P1_CENTRE = fidelity.selectReps * fidelity.n; // 256 (≤: duplicates and the centre are dropped)
export const SLICE_PER_SUBJECT = 2; // legacy and flat-start detail runs
export const RUNNER_UPS = 1; // per subset whose band-choice fails Q1–Q6 (PROTOCOL.md §8.2)

export const doorAssignment = () => assignDoors(banksOf('C24'));

export const cutoffCounts = (c: CutoffKey) => {
  const banks = banksOf(c);
  const census = censusSizes(banks);
  const ctrl = controlSample(c, banks);
  const apriori = new Set<string>();
  let s1 = 0;
  let s4 = 0;
  let plainSubsets = 0;

  for (const s of subsets()) {
    if (s.size <= 2) {
      const n = configCount(s, banks);

      s1 += n;
      for (let i = 0; i < n; i++) apriori.add(`${s.index}:${i}`);
    }

    const p = plainConfigs(s, banks);

    if (!p.missing.length) plainSubsets++;
    s4 += p.refs.length;
    for (const r of p.refs) apriori.add(`${r.subset}:${r.config}`);
  }

  let s7 = 0;

  for (const refs of Object.values(ctrl))
    for (const r of refs) {
      s7++;
      apriori.add(`${r.subset}:${r.config}`);
    }

  const s2 = P1.rankedSizes.reduce(
    (a, k) =>
      a +
      Math.min(
        P1.topPerSize,
        frameOf(k, banks).reduce((x, f) => x + f.count, 0)
      ),
    0
  );
  const s6 = P1.rankedSizes.reduce(
    (a, k) => a + Math.min(P1.rescue, Math.max(0, frameOf(k, banks).reduce((x, f) => x + f.count, 0) - P1.topPerSize)),
    0
  );
  const s3 = subsets().length;
  const s5 = 15;
  const p1Centres = apriori.size + s2 + s3 + s5 + s6;
  const p2Centres = subsets().length * (1 + RUNNER_UPS) + P2.top + P2.protectedMin + P2.profit;

  return {
    cutoff: c,
    census,
    strata: { S1: s1, S2: s2, S3: s3, S4: s4, S5: s5, S6: s6, S7: s7, aprioriUnion: apriori.size, plainSubsets },
    p1Centres,
    p1Evaluations: p1Centres * (DRAWS_PER_P1_CENTRE + 1),
    p2Centres,
    p2Evaluations: p2Centres * P2_PER_CENTRE,
    slices: c === 'C24' ? 0 : subsets().length * SLICE_PER_SUBJECT,
    sliceDiagnostics: c === 'C24' ? 0 : SLICE_DIAGNOSTICS_PER_FOLD * DRAWS_PER_P1_CENTRE
  };
};

export const worstCase = (jobsPerCutoff = { A: 462, B: 462, C: 462 }) => {
  const cuts = cutoffKeys.map(cutoffCounts);
  const jobs = cutoffKeys.length * (jobsPerCutoff.A + jobsPerCutoff.B + jobsPerCutoff.C);
  const evaluations =
    cuts.reduce((a, x) => a + x.census.total + x.p1Evaluations + x.p2Evaluations + x.slices + x.sliceDiagnostics, 0) +
    jobs * GATE_CHARGE;

  return { cuts, jobs, gateCharges: jobs * GATE_CHARGE, evaluations, supersetSize: SUPERSET_SIZE };
};
