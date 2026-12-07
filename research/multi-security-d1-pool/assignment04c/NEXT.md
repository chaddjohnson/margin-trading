# MSD1-A04C — next steps, decisions and gates (nothing below is authorized or started)

A04C stops here. Every later assignment needs the owner's brief. COPX stays excluded; A04E stays cancelled; no
configuration is deployment-qualified.

## 1. What A04C leaves for the owner

- **The chronology failures are two episodes and one selection weakness**: a correlated crash (2020) hits the one slot
  through sequences of losing dip-buys in every pool; long holds without a time exit carry 2020 winners into the 2022
  bear market and buy into it; the fold selections change structure at every cutoff and near-equivalent alternatives
  disperse without rank correlation. Chain accounting and execution are secondary (REPORT §3.7).
- **No causal selector repairs it** on the 56 COPX-free pools: S0 0, S0G 0, S1 1, S2 3, S3 0, S4 4, U 0 supported (legacy
  label); 1 chain meets the proposed three-cap criterion. The plain-D1 family (S2) lowers the chained DD in 55 of 56 pools
  but rarely below $40,000. These counts are within multiplicity (REPORT §6).

## 2. Decisions needed before A05 (owner)

| # | Decision | A04C's recommendation |
|---|---|---|
| D1 | Chronology consequence of A05: keep the legacy label only, or adopt the **proposed three-cap chain criterion** (every fold choice passed its training gate; chained net > 0; chained marked DD ≤ $40k; every slice PL and reset banked DD ≤ $25k) as A05's §1.8 consequence | adopt it as the A05 label beside the legacy one, frozen before any A05 search |
| D2 | A **crash-exposure instrument** (pooled replay of a declared stress path + the §5.9 D1 hold-window tail stress, pre-2016 data where available): report-only or a gate | report-only in A05A; a gate only by an explicit departure before the search |
| D3 | A **protected plain-D1 arm** (family A) in A05's matched arms | yes (S2's consistent DD reduction) |
| D4 | Boundary convention in A05 reports | legacy chain + flat-start variant side by side; the causal carry-forward transition only as later engine work |
| D5 | Region-level selection (best confirmation p10 inside the top cluster within 2 % of the best robust net) instead of the single maximum | yes, predeclared in A05's protocol |
| D6 | IYT: keep with A04B's borderline-liquidity caveat until SD01/SD02's uniform screen | keep, caveat carried |
| D7 | The staged A05 budget (CAUSAL_SELECTION_DESIGN.md §7): Stage 0 causal fixed-bank screening, then 1–2 matched arms × 6–8 pools × 4 cutoffs ≈ 80–160 M official evaluations (≈ 22–44 GPU hours) | approve only after Gate D1/D2 decisions on discovery, or as an original-universe pilot under its own brief |

**A decisive comparison that A04C could not make without official evaluations:** whether *jointly optimized* pooled
configurations, selected causally at each cutoff, generalize better than the standalone-fold baseline. Exact scope if
wanted: per-cutoff joint GPU searches (C19, C21, C23, C24) on a frozen short list of 6–8 COPX-free pools per cutoff
(chosen by Stage 0 on training data only), matched baseline and hold-only arms, A03's pooled instrument, the proposed label;
≈ 80–160 M evaluations, ≈ 22–44 GPU hours, ≈ 30–60 GB compressed archives. Not run; needs a brief.

## 3. A04D requirements (approved in principle; needs its brief)

- Per-book post-cap cooldown OFF / {1, 2, 3, 5, 10} **trading sessions**, triggered only by that book's unconditional cap
  exit; session count from the cap-exit session; eligibility resumes at the open of the session after the count; funding
  eligibility only (virtual tracking unchanged; decisions during the cooldown refused, never queued); other books and other
  exit reasons unaffected; explicit interaction with the emergency policy, same-instant events and the door's end.
- Matched arms cap OFF / cap ON cooldown OFF / cap ON cooldown ON on fixed phenotypes; CPU reference first, CUDA
  counterpart, fresh CPU/GPU parity and a new official acceptance; generic verified code merged into `main` and the study
  synchronized; a bounded COPX-free pilot.
- **A04C evidence relevant to A04D:** in 2020 short caps were replaced by new dip-buys into the crash (5–20-day caps raised
  the 2020–21 slice net in only 13–20 of 56 pools while 2,990 cap exits occurred at 5 days); a cooldown targets exactly this
  re-entry, but its effect on 2022 (where short caps helped) must be measured on the same matched folds. No cooldown was
  implemented or tested here.

## 4. A05 causal-method recommendations (CAUSAL_SELECTION_DESIGN.md)

1. Per-cutoff searches on each cutoff's own door, sealed and committed before the next door opens (A01's discipline for
   pools); C24's choice is the frozen candidate for the later validation.
2. All D1 parameters of every constituent searchable; A01/A03/A04 phenotypes only as labelled informed seeds/benchmarks.
3. Matched arms baseline / hold-only / emergency-only / combined / plain-D1, same seeds and budgets; cooldown only after
   A04D.
4. Region-level selection, the pooled training gate as hygiene, the crash-exposure instrument and hold-structure
   statistics reported; abstention allowed and counted.
5. Report the legacy label, the proposed label, the flat-start variant and the procedure-level inner record (at C21, C23,
   C24 the procedure's own earlier folds).
6. Benchmarks N/original and N/emergency ($388,031.02 development-window marked net at 2024-12-31; informed history) on
   the same capital, costs, interest, dates and risk definitions; no cap is relaxed to beat them.

## 5. What remains unproven

- That any pooled D1 procedure survives a 2020-type crash under the three caps (no A04C arm did beyond a handful of pools,
  indistinguishable from multiplicity).
- That joint optimization or the expanded universe changes the one-slot crash exposure.
- That a crash-exposure instrument or region-level selection predicts the next slice.
- Anything about 2025–2026 (sealed).

## 6. Roadmap and owner gates

The updated roadmap and the owner-decision record are in the study-level `../ROADMAP.md` (new in A04C; the frozen NEXT.md
files of A01–A04B are not edited): A04D → SD01 → SD02 → **Gate D1** → SD03 → **Gate D2** → SD04 → SD05 → A05A–D → A06/A06B →
A07–A09 → A10–A12; A04E cancelled. Nothing beyond A04C is authorized.
