# Supplementary risk measure B — banked realized vs liquidation, with explicit boundary economics (ER-15)

Authority: brief 2026-12-19 §1 (D-R1) and §5. **Report-only and supplementary.** The sealed A04D continuous measure is
kept unchanged beside it for historical comparability. Measure B applies to **future** runs. There is no historical
replay of the 612 subjects, no reclassification of a sealed figure, and no extra historical market replay.

Code: `tools/multi-security-d1-pool/a05a/measure_b.py` (Python reference and the independent event ledger) and
`src/multi-security-d1-pool-a05a/measureB.ts` (TypeScript twin). Tests: `tools/multi-security-d1-pool/a05a/tests/test_measure_b.py`
14/14; `measure_b.py self-test` (3,000 random chains with every boundary kind); `src/multi-security-d1-pool-a05a/tests/`
measureB 3/3 on 100 shared cross-language vectors; frozen regression Q00 PASS.

## Definitions (dollars, one chain of slices, relative to the chain's flat start)

- **R(t), banked realized equity:** closed-lot P&L after costs, interest and authorized switch charges.
- **L(t), liquidation equity:** R(t) plus the unrealized value of the open lots at their liquidation marks.
- **H(t), the banked high-water mark:** the running maximum of R **only**. An unrealized gain never raises H, at an
  artificial boundary or anywhere else.
- **DD_B** = max over every evaluated point of H(t) − L(t), which is ≥ 0 by the flat start. It is rounded **once**, at
  the end: first to 1e-9 dollars (removing floating summation-order noise), then to cents half-up (JavaScript
  `Math.round(x·100)/100`).

## Boundaries (each slice record states its kind explicitly)

| Kind | Economics at the boundary | Switch charge |
|---|---|---|
| `carry` (banked vs liquidation continue) | nothing is realized | none; a charge here is **refused** |
| `close-adopt` (close, then adopt the new configuration flat) | every open lot is closed at its liquidation mark: R := L, a real realization that may raise H | applied **exactly once**: R −= c, L −= c |
| `adopt-carry` (the new configuration adopts the open lots) | nothing is realized | applied **exactly once** |

Each slice's path points are relative to the boundary state **after** its economics (R = R_b + r, L = L_b + liq). The
boundary state R_b, L_b is kept **unrounded**. Retained per run, for both bases: the boundary state, the slice paths, and
the prefix result after every slice.

## Verification against an independent single-pass event ledger

`EventLedger` never sees slices. It processes the raw chronological events of one account (lot opens, marks, closes with
costs, interest and fees, adoptions) in a single pass and computes R and L from the lots themselves. `Recorder` turns the
same events into slice records using a separate per-slice account, the way an engine replaying a slice reports them. The
verification is that the two agree on the fixed cases and on thousands of random chains. **This is algebraic and
implementation consistency, not an independent recovery of any historical figure.**

Fixed cases include: the closing example below; a carried unrealized gain (negative gap, where A04D banks it and measure
B does not); a carried unrealized loss; losing lots after a banked gain; no trade and an empty final slice; a switch
charged once under close-adopt and once under adopt-carry; invariance to any split position; equal and out-of-order
timestamps; and half-cent and sub-cent rounding.

## The review's closing example (+80 / +60 / +100)

One carried lot bought at 100, marked at 180 then 160, and sold at 200 (cost 0). There is no sale, adoption, change or
fee at the artificial boundary at t = 1. The liquidation path is +80, +60, +100, and only the last point is realized.

| Basis | Unsplit | Split at t = 1 (`carry`) |
|---|---:|---:|
| Measure B (H from R only) | **0** | **0** |

The drawdown from +80 to +60 is a fall in an unrealized gain. H stays at 0 until the sale realizes +100, so DD_B is 0
in both cases. The review's gap-aware probe gave 20 split and 0 unsplit, and that probe was reproduced unchanged
(`../review/REPRO.md`, Q00). `measure_b.py`'s `a04d_value` is only a report-only comparator in which every boundary banks
the liquidation level. It is not used to restate any sealed figure.

## The rounding inversion (preparation reconstruction) explained

The preparation's continuous-risk reconstruction recovers the boundary gap g = R − L from the sealed reset value:
reset = max(0, g + max(0, M)), so g = reset − max(0, M) when reset > 0. Otherwise only a bound g ≤ 0 follows.

The sealed reset is stored **rounded to the cent** (half-up), so the inversion gives g only to within **±0.005 dollars
per boundary**. A four-fold chain has three boundaries (C19→C21, C21→C23, C23→C24), so the composed uncertainty is at
most **±0.015 dollars**.

"Exact" in that reconstruction therefore means exact to the cent of the sealed field. Two true gaps that differ by less
than half a cent map to the same value. That is why the review saw both inputs reported as −80.00 "exact". It is a
property of inverting a rounded field, not an error in the measure.

Measure B avoids the problem by construction: the boundary state is retained unrounded, and rounding happens once at
the end. Its nano-dollar snap stops floating noise below 1e-9 from flipping a cent; for example, 180.33499999999998
gives 180.34.

## The 37 empty C23 paths

`c23-empty-paths.json` (generator `tools/multi-security-d1-pool/a05a/explain_c23_empty.py`) covers 1,390 sealed SD04
inputs verified against SD04's CHECKSUMS before use, and 204 complete chains. Every one of the **37** empty C23 legacy
paths is a 2024 slice in which the adopted configuration carried no lot in, opened none and held nothing (end liq = r =
0, 252 sessions). So R = L at its boundary and g = 0.

The inversion from the sealed reset value 0 can only bound g ≤ 0. The sealed `carried` list (empty) settles it. **This
is algebraic consistency of sealed fields, labelled as such, and not an independent recovery.**
