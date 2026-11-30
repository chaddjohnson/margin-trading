# Search budget and convergence

**Summary.** Every official evaluation of the study ran on the accepted GPU evaluator, with no CPU fallback. That covers
every search lane, replicate round, refinement, qualification, fold slice and the one validation. The evaluator is GPU
Phase 9 (binary `36dcc251…`, RTX 5090 `GPU-ae5f222c…`, acceptance `9ebb33ce…`).

| Item | Value |
|---|---|
| Official jobs | 73, every one attested |
| Attestation checks | 1,168, 0 failed |
| Live parity mini-set configurations | 1,314 / 1,314 identical |
| Evaluations submitted | 111,547,331, every one returned by the GPU |
| CPU-scored / failed / capacity retries | 0 / 0 / 0 |
| Requested by the search lanes | **105,775,824** (42.3 % of the 250 M hard ceiling) |
| Study ledger (search, qualification, slices and validation) | 117,590,781 (47.0 %) |
| Search GPU wall time / all official jobs | 17.65 h / 20.77 h |

The protocol's pilot estimate was ≈ 100 M requested before rounds and qualification, at ≈ 27 GPU-hours. The search came
in at 105.8 M, faster than the pilot's rate.

**Convergence by the frozen rules: yes, at every cutoff and arm.**
- Every one of the 5,016 search lanes stopped on *triggers not met*: no performance component above 5 % and no coverage
  component firing (Priority 5's two-tier island rule, as in P6-TSLA and P8-GDX).
- No lane reached the hard cap of 16 islands, so no lane was budget-bound.
- Three lanes (one at C23 S, two at C24 J) ran beyond NL0's own island cap because a tier-1 component still fired.
- Replicate rounds (at most 4, under the 2 % rule) fired **once in the whole study**: round 1 for D at C24 (8 lanes, seed
  R109). Round 2 did not fire.

**What convergence does not mean.** The stopping rules are local, so independent seeds of the same cell still found
materially different optima. Across cutoffs, the median relative range of a cell's best feasible centre net across
replicates was:

| Arm | Median relative range |
|---|---|
| D | 7–33 % (rising to 33 % at C24) |
| G | **27–36 %** |
| J | 15–25 % |
| S | 6–13 % |

Growth remains the most seed-dependent arm (27–36 %; P8-GDX measured 49–63 % on GDX, a different security). Its fold and
final primaries should be read as draws from a wide distribution of local optima.

**Nothing suggests that a larger budget would change the outcome.** The binding failure is out of sample: every fold primary
breached the drawdown ceiling in 2022–2023, and in that slice 60–100 % of each primary's training neighbourhood breached
with it. The cause is how these profiles behave in a market regime they were not trained on, not a shortage of search.

**Coverage.** Every cell of every arm had a feasible fit at every cutoff: D 8/8, G 6/6, J 48/48 and S 18/18. Effort
shares: J 43.9 %, S 26.9 %, G 14.9 % and D 14.4 %; C has no search. The budget was P8-GDX's executed allocation × 4/3 in
every stage, with Growth's base replicates × 2 (A5). It was fixed before the freeze, and no stage was enlarged after any
result.

Sections A–F below are generated from the sealed records.
