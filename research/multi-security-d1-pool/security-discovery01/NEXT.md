# MSD1-SD01 — next steps, owner decisions and SD02 scope (nothing below is authorized or started)

SD01 stops here (brief: "Stop after SD01 handoff"). No SD02, SD03, standalone optimization, pooled screening or A05 was
started. COPX stays excluded; A04E stays cancelled; the post-cap cooldown stays OFF and out of every search; at most five
books in any funded pool; the reserved window 2025-01-01 → 2026-10-23 stays sealed until A10; nothing is
deployment-qualified. The study roadmap and owner-decision record is `../ROADMAP.md`.

## 1. What SD01 leaves for the owner

- A complete numbered ranking of all 67 analyzable local securities on one frozen, causal raw-price method
  (`RANKINGS.md`), with liquidity as a separate gate, confidence and instability labels, the six reference securities on the
  same footing (DE #4, GDX #9, VGT #16 proposed; ITB #27 reserve; DIS #35 not proposed; IYT #1 but liquidity REVIEW), and a
  preliminary list of 20 proposed + 4 reserve + 1 liquidity-review names for SD02/SD03 review.
- The main lessons: pullback events under the one-event-per-episode rule are sparse (median 10 baseline episodes in nine
  years) and strongly synchronized across names (median ±1-session lift ≈ 6–7 over independence); 2020 and 2022 are the
  loss years of the recovery proxy for the leading names, exactly A04C's two failure episodes; ranks are sensitive to the
  rearm rule, the lookback and 2020 (median rank range 24 places).

## 2. Owner decision table

| # | Decision | Options | SD01's recommendation (with uncertainty) |
|---|---|---|---|
| D1 | Use of this ranking | review now / treat as Gate D1 input after SD02 | Review now as the local baseline; **Gate D1 should follow SD02**, which re-applies the same frozen code to the expanded universe so that the owner ranks one comparable list. |
| D2 | Detector for SD02 | keep R-H primary + HYS sensitivity / make HYS primary / add an initial-crossing rule (AM1) | Keep **R-H primary** (one event per episode, conservative counts) and **report HYS beside it**; add the **initial-crossing rule** (no event at the first eligible session unless the close crosses the threshold from above) as a frozen SD02 rule. Ranks moved materially under HYS for MSFT, XLY, IYT, IWM, IJR, KRE: the choice is a judgment, not a data fit. |
| D3 | Liquidity thresholds | confirm / change before SD02 | Confirm per-cohort median ≥ $20M and P10 ≥ $5M with the $10M/$30M bands. Change **MININSUF**: when daily turnover is far above the floor (e.g. every cohort median ≥ $100M), too few entry windows should not force REVIEW (seven very liquid bond ETFs were labelled REVIEW only for this reason). Any change must be frozen before SD02 results. |
| D4 | IYT | keep in review / approve / exclude | **Keep in REVIEW**: 2024 cohort median $29.5M (< $30M) with A04B's minute-level borderline evidence (≈ 11 minutes to fill $100k at 10 % participation); its #1 score is fragile (HYS rank 46). Not approved automatically. |
| D5 | Candidate count | 12–20 eventually | Do not fix a size now. After SD02, carry **12–15** names into SD03 (compute, §5), chosen by the same frozen score + gates, plus a small protected set of low-overlap or long-hold profiles if the owner wants diversity (labelled as such). |
| D6 | Blocked local names (GDXJ, OIH, XLRE) | leave blocked / authorize a bounded re-acquisition in SD02 | Authorize in SD02 a **bounded re-acquisition**: download through an explicit end 2024-12-31 and verify it as a byte prefix of the canonical file (reads only that prefix), registering D24 pins; or obtain split-adjusted daily data through 2024-12-31 from a vendor. |
| D7 | Stooq-only names (AAPL, AMD, AMZN, GOOGL, META, NVDA, SCHG, SOXX, SPY, VOO, VUG) | use / replace | **Replace** with split-only adjusted daily data bounded at 2024-12-31 (Stooq's back-adjustment for distributions uses future-known factors; its files extend past the boundary with no pin). |
| D8 | Score weights | equal (frozen) / other | Keep **equal weights**; productivity alone favours sparse precious-metal streams (GDX, SLV) and frequency alone favours volatile names with deep adverse paths (TSLA). |
| D9 | Charts | brief-by-brief | Charts were produced because this brief asked (DP1); the standing no-visuals rule applies again unless a brief asks. |

## 3. SD02 scope recommendations (expanded discovery; needs its own brief)

1. **Universe:** ≈ 50–100+ unleveraged, non-inverse ETFs plus eligible existing single stocks with event-risk flags; dedupe
   overlapping index exposures; include sector, industry, factor, size, international/single-country, commodity-linked and
   thematic funds, and keep bond funds as controls. Examples of gaps in the local universe (illustrations, not selections):
   communication services and real estate sectors (XLC, XLRE once bounded), industry ETFs (semiconductor and software
   peers, aerospace/defense, airlines, regional/broker banks, insurers, energy services, junior miners once bounded, silver
   miners, uranium/lithium/clean energy), more single-country funds, equal-weight sector funds, and the mega-cap stocks
   currently only in Stooq. COPX stays excluded whatever its later liquidity; no leveraged/inverse products, no crypto.
2. **Data:** daily data first, split-adjusted only (no total-return or back-adjusted series), bounded at 2024-12-31 with a
   verifiable byte-prefix or vendor end-date proof, the NYSE calendar, regular-session open/close, share volume for
   turnover; minute data later only for serious contenders. Record provenance and vintages as SD01 did.
3. **Method:** reuse SD01's frozen code (`tools/multi-security-d1-pool/sd01/`) unchanged except for owner-decided items
   (D2, D3) frozen before results; report SD01's 67 and the new names in one comparable list; separate shorter histories
   (later inceptions) into their own table; keep the 2020 and 2022 annotations.
4. **Survivorship:** document the source's listing coverage (delisted funds, inception dates) and state the bias.

## 4. Computational planning for Gate D2 and beyond (estimates; REPORT.md §10; `results/pools/pool-counts.json`)

- Pools for the proposed 20: 21,679 (190/1,140/4,845/15,504); with three frozen phenotypes per security 4,192,407
  configurations. Six current symbols: 56 pools (15/20/15/6). Never six books.
- SD03 standalone searches at A01's rate (≈ 0.45 GPU-job hours per symbol-cutoff, four cutoffs): 12 names ≈ 22 h, 15 ≈ 27 h,
  20 ≈ 36 h.
- SD04 screening: a centre-only nominal screen of n = 20 × 3 phenotypes ≈ 4.2 M evaluations ≈ 2.8 h at A03's end-to-end rate;
  the full A03 instrument on every configuration is infeasible (≈ 2.8 B evaluations); a **count-capped progressive**
  screen (all centres → best 20,000 + 2,000 rescue/control at a 16-draw rung → best 1,000 + 200 rescue/control with the
  full instrument on four doors) ≈ 7.7 M evaluations ≈ 5 h (×0.5–×2), protecting plain-D1 and diverse composition groups.
- Recommended staging inside the owner's indicative 24–48 GPU hours: SD02 (CPU only) → Gate D1 → SD03 on 12–15 names
  (≈ 22–27 h) → Gate D2 → SD04 count-capped (≈ 3–10 h) → SD05; a larger SD03 (20 names) or any full-instrument stage needs a
  distinct budget. Storage: per 4–8 M-evaluation stage ≈ 15–30 GB raw before compression at close.

## 5. Roadmap after SD01 (recorded in `../ROADMAP.md`; each step needs the owner's brief)

SD02 expanded discovery → **Gate D1** (complete numbered ranking; owner approves standalone scope and budget) → SD03
comparable standalone official GPU research (latest accepted D1, independent hold cap, fixed emergency policy
`{family:'AND', tBps:975, n:1, rBps:100}` independently ON/OFF, no cooldown) → **Gate D2** (final universe, candidate list,
pool/permutation counts, progressive screening/rescue design, compute/storage budgets) → SD04 → SD05 → A05 (full causal
joint optimization) → A06 → A07–A12 (A10 the separately authorized frozen validation).

## 6. What remains unproven

- That raw-price recovery ranks predict standalone D1 results (SD03) or pooled results (A03's complementarity lesson).
- That any ranked name helps the one-slot pool survive a correlated crash: pullbacks are synchronized (§1).
- Anything about 2025–2026 (sealed) or about the blocked names.
