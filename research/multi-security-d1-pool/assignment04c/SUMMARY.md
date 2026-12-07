# MSD1-A04C — summary (chronological failure diagnosis and causal pooled selection; non-official diagnostic)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed (door files
D19/D21/D23/D24; latest bar read: 2024-12-31 19:56 New York). **Non-official CPU diagnostic** on the authoritative engine:
0 official evaluations, no search, no new phenotype, canonical fills. **COPX excluded** (owner decision; historical COPX
figures appear only as labelled baselines). **A04E cancelled.** **Retrospective method development**: every fold had been
inspected before; nothing here is an untouched test, and nothing is deployment-qualified. Details: `REPORT.md`; design:
`CAUSAL_SELECTION_DESIGN.md`; checks: `VERIFY.md`; decisions: `NEXT.md`; study roadmap: `../ROADMAP.md`.

## What ran

- Protocol, manifest and code **frozen and committed before any new scored comparison** (12:20Z). Baseline identity B0:
  all **168 COPX-free fold runs** (56 pools × C19/C21/C23) and 30 capped runs reproduce A03/A04's sealed GPU records exactly
  (every session close, lot and bit-exact detail hash). Historical counts reproduced read-only: A03 0/112; A04 fixed caps
  9–19/112, 34 distinct pools (16 COPX-free); A04B 24/24 reference chains above $40k (12/12 COPX-free).
- **Seven causal arms** on the 56 COPX-free pools, every selection made from the cutoff's own training door and sealed
  before its next slice was replayed: S0 legacy fold primaries; S0G + a pooled training gate; S1 pooled ranking of five
  archived role configurations; S2 plain-D1 family; S3 time consistency (maximin annual net); S4 prior-only common cap
  (A04's grid); U topology choice across all 56 pools. Plus a flat-boundary accounting diagnostic, ten-member
  near-equivalent replays and exact drawdown attribution. **4,064 replays, 522 s** (bounds 5,000 / 8 h); repeatability
  30/30 identical; a future-data mutation test passes.

## Why the chains fail (ranked)

1. **The 2020 crash through one slot.** All 56 pools breach $40,000 (and the $25,000 banked cap) in 2020–21; 50 troughs on
   18–23 March 2020. The damage is a *sequence of losing dip-buys* — DE 03-06 (−$19.7k in 26 pools), ITB 03-12 (−$11.9k),
   DIS, IYT, GDX, VGT lots — plus 2018-vintage winners giving back. In a correlated crash every book signals together;
   pooling cannot diversify one slot.
2. **Long holds without a time exit (2022).** 48 of 56 pools breach in 2022–23; 30 of them through one VGT lot (bought
   2022-02-24, −$28.5k at the trough, still open at the end of 2023) after a March-2020 VGT lot held 679 days gave back
   $36k. Short caps fix this part and hurt 2020.
3. **Selection noise.** The fold primary changes structure at almost every cutoff; ten training-equivalent members
   (within 1–15 % of robust net) span tens of thousands of dollars on the next slice with no rank correlation; neighbourhoods
   that never breached in training breach in 86–100 % of draws on 2020–21.
4. **Chain accounting** (adopted boundary lots, cross-boundary compounding) costs about $2.5k per slice; a flat start
   raises the median chain net from −$8.9k to +$8.6k but supports no chain. Execution and allocation conflicts are not the
   cause (A04B; refused trades lost in the same crash).

## What the causal selectors did (56 COPX-free pools; legacy label: chained net > 0 and chained DD ≤ $40k)

| arm | supported | also within all three caps | median chain net | median chained DD | vs S0 |
|---|---:|---:|---:|---:|---|
| S0 legacy | 0 | 0 | −$8.9k | $74.7k | — |
| S0G training gate | 0 (53 abstained folds) | 0 | −$2.8k | $64.9k | the gate does not predict 2020: 45/45 passing configurations breached |
| S1 pooled role ranking | 1 (DE+ITB) | 1 | −$9.2k | $60.3k | DD lower in 42/56 |
| S2 plain D1 | 3 | 0 | −$8.1k (ungated +$1.6k) | $48.1k | **DD lower in 55/56** |
| S3 maximin annual net | 0 | 0 | −$10.7k (ungated −$68.1k) | $61.4k | **worse**: picks trend holders that held through 2022 |
| S4 prior-only cap | 4 (VGT+GDX pools) | 0 | +$6.7k | $66.1k | prior data favoured long caps; A04's best fixed cap (5 d) could not have been chosen |
| U topology choice | unsupported (+$8.5k, DD $58.9k) | — | — | — | the most overfit choice |

**Bottom line:** no causal selector repairs the chronology; the few supported chains are within what multiplicity
produces. The plain-D1 family is the one consistent risk improvement. Pooled training gates and time-consistency rankings
do not anticipate a crash.

## Recommendations (owner decides; NEXT.md §2)

1. **A05 must select per cutoff on each cutoff's own door** (sealed before the next door), with all constituent parameters
   searchable, matched arms (baseline / hold-only / emergency-only / combined / **protected plain-D1**), region-level rather
   than single-maximum selection, abstention allowed, and a **declared crash-exposure instrument** reported (a gate only by
   explicit decision).
2. Adopt the **proposed three-cap chain label** for A05 beside the legacy one (retrospectively 1 chain of all arms meets
   it; S0 none); report the flat-start variant beside the legacy chain.
3. **A04D (cooldown):** worth testing because short caps in 2020 were replaced by new dip-buys into the crash; measure
   2022 too. Then the staged A05 plan (≈ 22–44 GPU hours on a causal short list), only after the discovery gates or as an
   original-universe pilot under its own brief.
4. Keep IYT with A04B's borderline-liquidity caveat until SD02's uniform screen; keep COPX out.

## Limits

One development path with two decisive episodes; 56 pools share books and lots (not independent); seven arms
(multiplicity); pooled training scores are centre-only (no pooled neighbourhood exists at C19–C23); the bank is A01's
archive (no search); folds previously inspected; canonical fills only.
