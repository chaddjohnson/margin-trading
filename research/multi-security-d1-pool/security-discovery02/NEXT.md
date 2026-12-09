# MSD1-SD02 — next steps: Gate D1 proposal and owner decisions (nothing below is authorized or started)

SD02 stops here (brief §8). No SD03, official pool evaluation, phenotype optimization, validation, spending or universe
approval was started. COPX stays excluded; the post-cap cooldown stays OFF and out of every search; A04E stays cancelled;
every funded configuration holds 1–5 distinct securities. The study roadmap and decision record is `../ROADMAP.md`.

## 1. What SD02 leaves for Gate D1

- Complete rankings of 108 analyzed names over 2016-01-04 → 2026-12-08 under three frozen detectors and a predeclared
  consolidated score (`RANKINGS.md`), with liquidity, confidence, instability, regime and overlap evidence; a frozen,
  rule-based candidate proposal (`CANDIDATES.md`): **Tier A-core (12)** DE, EWT, SMH, GDX, NVDA, SOXX, IBB, AMD, EWA, XLB,
  QQQ, XME; **A-ext (13–15)** VGT, EWU, VIG; **Tier B (16–20)** IGV, XLK, SLV, XLV, GOOGL; reserve of 10; review lists.
- The main lessons: (1) **detectors disagree** (Spearman 0.62–0.71) and ranks beyond a few leaders are fragile (median
  instability 39 places; ex-2020 alone moves ranks a median 8 places); (2) **R-H is the most capital-productive per
  occupied day, APR makes the most total proxy net and its recurring entries succeed as often as first entries, HYS's
  decay-driven rearms do not**; (3) pullbacks are synchronized (APR: 47 % of a name's 5 % triggers fall in broad
  market-wide episodes); (4) 2022–2023 is the loss cohort at shallow triggers, deep triggers were positive in every
  cohort; (5) the 2025–2026 window is now discovery-informed.

## 2. Owner decision table (Gate D1)

| # | Decision | Options | SD02's recommendation (with uncertainty) |
|---|---|---|---|
| G1 | SD03 universe size | 12 / 15 / 20 / other | **12–15 names** (Tier A): ≈ 22–27 GPU-job hours mid (16–54 range) for standalone causal fold searches; 20 names (≈ 36 h, 27–72) only with a larger budget. |
| G2 | Which names | Tier A as proposed / swap within reserve / add review names | Start from **Tier A-core** and decide on A-ext (VGT, EWU, VIG). Consider limiting the semiconductor cluster (SMH, SOXX, NVDA, AMD, EWT) if a broader exposure mix is wanted — SD02 imposes no quota; SD04 would measure crowding in one slot. Keep the six references only on their merits: DE #1, GDX #5 in Tier A; VGT #17 A-ext; IYT #34 REVIEW; ITB #60 and DIS #90 not proposed. |
| G3 | Detector emphasis | consolidated 1/3 each (frozen) / 50/25/25 / APR-only / R-H-only | Keep the **consolidated score as the candidate generator** for Gate D1 (it is stable against 50/25/25: median rank change 2). Do not declare a "best" detector: R-H wins per occupied day, APR on total net and recurring-entry success; SD03 (real D1 economics) is the test. HYS is the weakest lens (decay-driven rearms). |
| G4 | Liquidity review cases | approve / keep REVIEW / exclude | **IYT: keep REVIEW** (uniform rule: two cohorts below $30M; A04B borderline minute evidence). IHI, SCHG, VPU: keep REVIEW (early-cohort medians $16–19M). **CIBR (#2) and SIL**: CLEAR FAIL only through 2016–2019 turnover ($2M / $4M) while liquid now ($121M / $113M) — the frozen rule excludes them; admitting them needs an explicit owner exception or a new, predeclared recent-cohort rule (not an SD02 change). EZA, KIE, PICK: thin turnover persists — exclude. |
| G5 | Daily-only names | require the minute check (done for 8) / accept DAILY-PASS | The 8 checked contenders passed (median $100k ≤ 0.7 % of first-hour turnover). Before any SD03 use, VOO, AMZN and other pending DAILY-PASS names need the same check; daily-only tier names need SIP minute history for D1 research (existing entitlement). |
| G6 | Data repairs | ledger split for QUAL/MTUM; re-source GDXJ/OIH 2016-01→04 | Add the 2026-11-05 4-for-1 split to the ledger through the normal procedure (exploratory ranks QUAL ≈ 41, MTUM ≈ 30: not candidates either way). GDXJ (≈ 26) and OIH (≈ 94) are short only by four months of missing local data; low priority. |
| G7 | SD03 protocol and data boundary | owner-approved protocol | SD03 needs its own protocol: latest accepted D1 (Phase 14, cooldown OFF), independent hold cap, fixed emergency policy ON/OFF, A04C's causal method; **a training/validation design that accounts for the discovery-informed 2025–2026 window** (e.g. nested causal universe selection or a prospective holdout from the freeze onward; `DATA_BOUNDARY_AUDIT.md` §4). |
| G8 | Budget | approve SD03 GPU hours | Indicative 24–48 GPU hours: SD03 on 12–15 names (≈ 22–27 h mid) leaves ≈ 3–10 h for an SD04 count-capped screen later (after Gate D2). Not authorized by SD02. |
| G9 | Charts | per brief | Charts were made because this brief asked (DP1); the standing no-visuals rule applies again unless a brief asks. |

## 3. Proposed Gate D1 resolution (for the owner to accept, amend or reject)

1. Approve **Tier A-core (12)** for SD03 standalone research, with A-ext (VGT, EWU, VIG) as optional additions within
   budget; keep the reserve and review lists unapproved.
2. Keep IYT, IHI, SCHG, VPU in REVIEW; decide CIBR/SIL explicitly (exception or not).
3. Authorize the minute-history import for daily-only SD03 names (no cost) and the ledger fix for QUAL/MTUM if wanted.
4. Commission an SD03 protocol with a causal data boundary that treats 2025–2026 as discovery-informed.

## 4. What remains unproven

- That any raw-price rank predicts standalone D1 profitability (SD03) or pooled results (A03's complementarity lesson:
  ρ ≈ −0.08).
- That synchronized pullbacks can be diversified inside one funded slot (broad episodes dominate APR triggers).
- Anything prospective: every SD02 figure is retrospective; the 2025–2026 window is no longer an untouched holdout.
