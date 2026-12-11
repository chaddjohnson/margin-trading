# MSD1-SD03 — next: Gate D2 (owner review required)

> **Status:** SD03's P1 continuation is complete. The study **stops at Gate D2**. Nothing below is authorized:
> - no SD04, SD05, A05, A06, expanded-universe research, new strategy feature, validation or deployment;
> - **the 24–48 GPU-hour indicative screening allowance is not authorization for SD04.**
>
> The owner first reviews the ranked report (`RANKINGS.md`, `REPORT.md`), the universe and a computational budget.
> **Evidence category:** formal historical research, development window 2016-01-04 → 2024-12-31; conditional,
> discovery-informed chronological evidence. The stop-time NEXT (P1–P4 proposal) is at commit `dcc5e16e`.

## 1. What the owner reviews

1. **The ranked results of all 11 names** (`RANKINGS.md` §1): robust-net, nominal-net, chronological and risk-qualified
   rankings, plus SD02 correspondence.
2. **Eligibility (§2):** every name has a qualified C24 bank. Only DE and EWA have chronological support.
3. **Gate D2 counts from the actual banks (§3).**
4. **The proposed universe for subsequent screening, with reasons and reserves (§4).**
5. **A progressive screening design with measured cost estimates (§5),** and the decisions in §6.

## 2. Eligibility: bank vs chronological support

| Category | Names | Meaning |
|---|---|---|
| No qualified C24 bank (abstention) | **none** | — |
| Qualified bank **and** strict three-cap fold-leader chain support | **DE, EWA** | EWA's support is marginal (+$115.89 over 2020–2024; no trade 2022–23) |
| Qualified bank, legacy chain net > 0 but chained marked DD > $40k (no support) | XME (+$60.2k / $46.6k), KBE (+$46.0k / $53.4k), GDX (+$29.0k / $64.7k), SLV (+$0.08k / $59.5k) | risk failures, mostly in the 2020–21 slice |
| Qualified bank, chained net ≤ 0 (no support) | IBB (−$0.7k), XBI (−$21.5k), XLV (−$25.1k), ITB (−$26.4k), XLB (−$31.9k) | 2022–23 losses: carried-lot giveback, or new lots losing |
| **Deployment-qualified** | **none** | Gate D2 and PROTOCOL §11. Names without strict support would need an explicit owner decision even later. |

## 3. Gate D2 counts (actual sealed C24 banks; `analysis/report-data.json`, `analysis/tables.md` T11)

**Eligible names and actual distinct bank sizes:** 11 names, sum 51.

| Bank size b_i | Names |
|---:|---|
| 5 | GDX, IBB, XLB, EWA, SLV, XLV, ITB |
| 4 | DE, XME, KBE, XBI |

| Subset size k | Security subsets C(11, k) | Frozen-phenotype configurations Σ_{|S|=k} Π b_i | If every b_i = 3 | Plain-D1 only (b_i = 1) |
|---:|---:|---:|---:|---:|
| 1 | 11 | 51 | 33 | 11 |
| 2 | 55 | 1,181 | 495 | 55 |
| 3 | 165 | 16,391 | 4,455 | 165 |
| 4 | 330 | 151,491 | 26,730 | 330 |
| 5 | 462 | 978,985 | 112,266 | 462 |
| **1–5** | **1,023** (11 singles + 1,012 multi-security) | **1,148,099** | 143,979 (the brief's example, reproduced) | 1,023 |

- **Formula:** the precise count is Σ over eligible subsets S with 1 ≤ |S| ≤ 5 of Π_{i∈S} b_i = **1,148,099**, about
  8 × the three-each example. It is computed by `tools/multi-security-d1-pool/sd03/report_data.ts`, which checks that the
  143,979 and 1,023 references reproduce.
- **Over the strictly supported names only** (DE b = 4, EWA b = 5): 4 + 5 + 20 = **29** configurations.
- **Fold banks** (for a causal pool chain; sealed fold selections):

  | Fold | Bank sizes | Configurations |
  |---|---|---:|
  | C19 | 5,5,5,5,5,5,5,5,4,5,4 | 1,388,649 |
  | C21 | 5,4,5,4,5,5,3,4,5,5,4 | 936,209 |
  | C23 | 4,5,5,4,5,5,5,5,5,4,4 | 1,148,099 |

- **Effective diversity is lower than b_i.** For example, DE's plain-D1 member nearly duplicates its leader (same lot
  count, mean hold, banked DD and principal loss; net $184.6k vs $187.3k). A deduplication rule would lower the counts.
  It needs the owner's choice (§6 G2) and is not applied here.

## 4. Recommended universe for subsequent screening

**Recommendation: screen all 11 names**, with no single security or multi-security pool assumed superior a priori.

**Reasons:**

- **Every name has a qualified bank.** The pool question differs from the standalone one. Most standalone chronology
  failures were risk-cap failures in the 2020–21 slice, or carried-lot giveback in 2022–23. A pool's single funded slot
  and shared drawdown may make these worse or better, and only the pool screen can show which.
- **Chronological evidence is thin:** three slices and one leader per fold. Excluding 9 of 11 names on it alone would
  select on the slices. They would then be reused as evidence, which A04C's design warns against.
- **The robust-net and chronological rankings disagree** (ρ = 0.42). The SD02 screen predicted training rank poorly
  (ρ = 0.16).

**Proposed strata (reserves) inside the 11, used for protection and reporting, never as exclusion:**

| Stratum | Names | Role in the screen |
|---|---|---|
| A — strict chronological support | DE, EWA | always carried to every screening stage (protected) |
| B — positive legacy chain, DD failure | XME, KBE, GDX, SLV | ordinary candidates |
| C — negative chain | IBB, XBI, XLV, ITB, XLB | candidates plus the rescue/control sampling frame. Not dropped, but **flagged**: a pool winner relying on them needs the strongest chronological evidence. |
| Plain-D1 | one plain member per name | a protected stratum at every pool size |

**External reserves:** none proposed. The SD03 brief permits no automatic additions or substitutions (EWU, DIS and IYT
are not added; technology names stay excluded; COPX is permanently excluded). Any change of universe is the owner's
decision.

## 5. Proposed progressive screening (SD04 outline) and measured costs

**Measured cost basis (no new measurement):**

- **SD03 one-book jobs on the RTX 5090** (`results/ledger.jsonl`):
  - C24 symbol jobs: 22,494,301 requested in 4.148 h = **1,506 requested/s**;
  - campaign: 87.39 M in 13.61 h;
  - per-job overhead ≈ 5.3 s (sizing record).
- **A04D frozen-phenotype pool jobs, 2–5 books** (`assignment04d/analysis/throughput-storage.md`):
  - S1 neighbourhood screen: **1,038 requested/s**;
  - fold slice jobs with full detail: **16–25 requested/s**.
- **Storage:**
  - SD03 archives: 2,123 B per fresh evaluation uncompressed, 182 B after zstd;
  - A04D pool archives: 4,352 B and 205 B respectively.

**Design** (preserves all singles and broad pool coverage, a protected plain-D1 stratum, and rescue and control samples):

| Stage | What | Evaluations |
|---|---|---:|
| P0 nominal census | **every** configuration at the centre: C24 banks on D24 (1,148,099), and each fold's banks on its training door (C19 1,388,649; C21 936,209; C23 1,148,099) | 4,621,056 |
| P1 robust screen | 256 selection draws (2 × 128) per configuration, on D24 and on each fold door, for: all 51 singles; all 1,181 pairs; sizes 3–5 the top 1,000 per size by nominal net; the protected plain-D1 stratum (all 957 plain-only subsets of size 3–5); a rescue sample of 500 per size drawn from below the nominal cut; a control sample of 500 per size drawn uniformly. 8,189 configurations × 256 × 4 doors | 8,385,536 |
| P2 qualification | Q1–Q6 (650 per configuration) for the top 600 by robust R per door, including ≥ 100 from plain, rescue and control | 1,560,000 |
| P3 causal slices | for each fold, the 50 configurations it selects (frozen before the slice door opens), as a legacy row, a flat-start row and 256 slice draws, with full detail | 38,700 |
| **Total** | | **≈ 14.6 M** |

**Estimated cost:**

| Item | Estimate | Basis |
|---|---|---|
| GPU-job hours | **≈ 4.4–8.8 h** | P0–P2 at 1,038/s → 3.9 h, or at 500/s for slower 5-book pools → 8.1 h; plus P3 at 16–25/s → 0.4–0.7 h; plus job overhead |
| Wall time | **≈ 6–13 h** | 1.3–1.5 × GPU-job hours, for chain steps, CPU replays, compression and commits, one job at a time |
| Storage | ≈ 64 GB written over the stage; ≈ 3 GB after compression at close | the largest single job (the C19 census) ≈ 6 GB before compression; within the 100 GiB reserve on 236 GiB free |

**Caution and margin:**

- **These are planning estimates,** not a measured SD04 pilot. 5-book pools on the full D24 door may run below A04D's mix.
- **A pilot** (e.g. one size-5 and one size-2 batch per door) should resize the plan before any commitment.
- **Margin:** even the slow case sits well below the indicative 24–48 h allowance. That margin could buy a fuller P1
  (e.g. top 5,000 per size: about +12 M evaluations, +3–7 h) or a deduplicated, full-census robust screen. That is the
  owner's choice.

## 6. Owner decisions requested at Gate D2

| # | Decision | Proposal |
|---|---|---|
| G1 | Universe for SD04 | all 11 names with strata A/B/C and the plain-D1 stratum (§4); no additions |
| G2 | Bank treatment | the sealed bank sizes (1,148,099 configurations), **or** a predeclared deduplication of near-identical members (counts recomputed before any run) |
| G3 | Screening design | §5 (P0 full nominal census on all four doors; P1 stratified robust screen; P2 qualification; P3 causal slices), with a timing pilot first |
| G4 | Budget | a hard ceiling for SD04 (e.g. 12 GPU-job hours and 30 M evaluations, sized from §5 with margin, pilot included), with stop-and-propose at the ceiling |
| G5 | Chronology standard | keep the strict three-cap chain as the qualification label; the legacy label is reported beside it |
| G6 | Erratum E1 follow-up | authorize a read-only check of whether A04C/A04D's slice occupancy figures share the inverted `heldAtClose` test (AMENDMENTS AM2). Diagnostic only; frozen records stay unchanged. |

## 7. Not authorized (unchanged)

- **No new studies or features:** SD04, SD05, A05, A06, any expanded-universe research, any new strategy feature
  (including the cooldown, which stays OFF and excluded), validation (2025-01-01 → 2026-10-23), and any read of prices
  after 2024-12-31.
- **No deployment or live trading.**
