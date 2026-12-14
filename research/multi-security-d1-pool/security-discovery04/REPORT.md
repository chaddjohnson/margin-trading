# MSD1-SD04 — report: exhaustive progressive shared-capital screening of all 1,023 D1-only pools (full O1 / Plan A, AM4)

**Status: COMPLETE through Gate D3 (owner review).** Every stage of the frozen design ran on the attested GPU at all four
cutoffs (C19, C21, C23, C24). Every reconciliation checkpoint passed, the chronology was sealed, and the C24 export
replays are bit-identical. Nothing here is validation or deployment-qualified. Written 2026-12-14 (UTC) on branch
`research/multi-security-d1-pool`.

The earlier stop reports are preserved unchanged: `stop-original/` (the original sizing STOP), `continuation-o1/` (the
AM3 sizing STOP) and `continuation-am4/` (the AM4 one-job reprojection stop).

Companion files:

| File | What it holds |
|---|---|
| `SUMMARY.md` | the short version |
| `RANKINGS.md` | all 1,023 subsets numbered, plus the separate rankings |
| `POOL_BANKS.md` | every bank member's exact settings and every selection |
| `TABLES.md` | every table this report quotes, generated from the sealed records |
| `VERIFY.md` | the final checks |
| `DATA_BOUNDARY_AUDIT.md` | every data-door opening and its guard |
| `NEXT.md` | SD05 / A05 / A06 proposals |
| `RUN_COMMANDS.md` | the exact commands |
| `analysis/` | the machine-readable rankings, cutoff analyses, exports and slices |

## 0. How to read the figures

- **Period and evidence class.** Every figure comes from the development window 2016-01-04 → 2024-12-31. Nothing after
  2024-12-31 was read (`DATA_BOUNDARY_AUDIT.md`). The universe of 11 securities was itself chosen with later history in
  view (SD01–SD03). Every result is therefore **discovery-informed, in-sample development evidence**.
- **Nominal versus robust.**
  - *Centre net / marked DD* are single-run (nominal) figures of one exact phenotype set.
  - *Robust R* = ½ P50 + ½ P10 of 2 × 128 joint-neighbourhood selection draws. R and the selection P10 / P90 DD rank.
  - *Confirmation P10/P50/P90* come from 3 × 128 independent draws. They only decide qualification (Q1–Q6) and **never
    rank**.
- **Chronology.** The fixed-subset chains C19 → C21 → C23 run over the forward slices 2020–2021, 2022–2023 and 2024.
  They are **conditional historical support** inside the development window. The phenotypes were re-derived at each fold
  from SD03 banks that saw the same years, so the chains are not independent validation and the former holdout is not
  relabelled.
- **Selection multiplicity.** The C24 leaders were chosen from 1,148,099 census configurations, 20,846 robustness centres
  and 2,446 P2-tested centres of one window. Their in-sample figures carry the corresponding selection optimism.
- **Units.** Dollars on $100,000 fixed, non-compounding principal; one funded position at a time across the pool; 11 %
  margin interest; 5 bps per side. Holds are in calendar days. Occupancy = sessions held ÷ sessions in the run.

## 1. Authorization, amendments and deviations

| Step | When (UTC) | What | Record |
|---|---|---|---|
| Original brief | 2026-12-12 | the full progressive screen, protocol 1.0.0 frozen before any evaluation | `brief/BRIEF.md`, `PROTOCOL.md`, `results/protocol-freeze.json` |
| AM1 | 2026-12-12 | pilot interruption test did not interrupt (incident I1); test-only code amendment A1 | `AMENDMENTS.md` AM1 |
| AM2 | 2026-12-12 | sizing STOP (Plan A 114.8 h against 21.6 h); no campaign | `stop-original/` |
| AM3 | 2026-12-12T19:39:09Z | owner decision O1 (full design, Plan A); corrected sizing model; ceilings 55 h / 40 M, planning 49.5 h / 36 M; code amendment A2; PROTOCOL 1.1.0 | the sizing stopped again at 50.508 h > 49.5 h (`continuation-o1/`) |
| AM4 | 2026-12-12T21:36:02Z | owner: planning bound 53.0 h (ceilings unchanged); real-data reconciliation checkpoints R1a/R1b/R2; code amendment A3; PROTOCOL 1.2.0 | sizing GO (binding 50.508 h ≤ 53.0 h) |
| AM4 as-run | 2026-12-12T22:05:36Z | the frozen reprojection stopped the controller (exit 3) after the first job: a one-job drift sample that included the cold symbol parse | `continuation-am4/` |
| S6-1 | 2026-12-13T06:30:33Z | owner: "Resume the SD04 AM4 campaign under D1 … through Gate D3" | `AMENDMENTS.md` "AM4 owner decision S6-1" |
| Campaign | 2026-12-13T06:30:37Z → 2026-12-14T11:39:27Z | the controller ran C19 → C24 to "reproject C24" with no further gate stop | `evidence/am4/campaign-status.jsonl` |
| Chains heap | 2026-12-14T11:51:25Z | `replay.ts chains` exited 134 (heap out of memory at 12,288 MB); rerun unchanged at 24,576 MB, 16:01:22–16:16:51Z | `AMENDMENTS.md` "AM4 as-run: chains heap", `evidence/am4/chains/` |
| Close | 2026-12-14T16:17:42Z | controller complete; C24 export replays 16:18:41–16:20:13Z | `results/exports/C24.json` |

**Standard-relevant deviations** (`STANDARD_ADOPTION.json`; the pinned standard 5.0.0 is retained):

- **DP1–DP3 and AD1–AD8** of `PROTOCOL.md` §16.
- **DV1** GPU-hour ceilings 24 → 55 h.
- **DV2** the corrected sizing rule.
- **DV3** the supplemental timing confirmation.
- **DV4** per-job dataset removal.
- **DV5** the planning bound 49.5 → 53.0 h.

No scientific rule changed after the 1.0.0 freeze: universe, banks, economics, risk policy, enumeration, strata,
instrument, Q1–Q6, selection, chains and reporting are as frozen.

## 2. Design in brief (PROTOCOL.md 1.0.0 with the 1.1.0 / 1.2.0 deltas)

- **Universe and banks.** DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB, with SD03's sealed per-cutoff banks
  (3–5 qualified phenotypes per symbol and cutoff; every symbol has ≥ 1 plain-D1 member). Each member keeps its exact D1
  genes, controls, unconditional hold cap (5–180 calendar days) and the fixed emergency AND 975/1/100 where SD03 set it.
  **No cooldown, ever.**
- **P0 census.** Every configuration (one bank member per symbol) of every non-empty subset of size 1–5, at every cutoff:
  1,388,649 / 936,209 / 1,148,099 / 1,148,099 = **4,621,056 exact centres**, with no exclusion by rank.
- **P1 robustness.** The strata S1–S7 (singles/pairs, nominal top 5,000 per size, best per subset, all-plain, DE/EWA/
  neither, the **rescue** sample beyond rank 5,000, the uniform **control** sample). Each centre gets 2 × 128 joint
  neighbourhood draws (common random numbers per symbol). R = ½ P50 + ½ P10, then the SD03 robust order.
- **P2 qualification.**
  - What is tested: every subset's band-choice plus one runner-up (K = 1, Plan A), then a global list (top 600 + ≥ 100
    protected + 250 promotion-guard centres).
  - What a test is: 394 requested per centre (detail, centre, 8 stresses, 3 × 128 confirmation draws).
  - The gates (`re-40-25-25@1.0.0`):
    - Q1 centre net > 0.
    - Q2 the centre envelope within marked DD ≤ $40k, principal loss ≤ $25k and banked DD ≤ $25k (liquidation).
    - Q3 the confirmation P90 of each gated metric within its limit.
    - Q4 confirmation P10 > 0.
    - Q5 the 10 bps/side stress positive and risk-passing.
    - Q6 every member funded ≥ 1 lot.
  - Selection: per subset, the first qualified centre in the robust order; none = abstention.
- **P3 chronology.** Every selection of C19, C21 and C23 is run on the next fold's slice: a legacy row continuing from
  2016 and a flat start. The chains C19 → C21 → C23 are built per subset. **Strict support** needs a complete chain,
  chained net > 0, chained marked DD ≤ $40k, and per slice principal loss ≤ $25k and banked DD ≤ $25k. **Legacy
  support** needs the first three only. Fifty slice-diagnostic subjects per fold get 256 slice draws each (report-only).
- **CPU identity.** Every official slice row and every exported C24 centre was replayed on the authoritative TypeScript
  engine; its canonical detail hash had to equal the GPU's. AM4 added the real-data risk reconciliations R1a/R1b/R2 (§10).

## 3. The screen per cutoff (P0 → P2)

| | C19 | C21 | C23 | C24 |
|---|---:|---:|---:|---:|
| P0 census rows (all positive centre net) | 1,388,649 | 936,209 | 1,148,099 | 1,148,099 |
| … risk-passing (nominal $40k / $25k / $25k) | 1,372,528 | 573,165 | 767,208 | 848,555 |
| P1 robustness centres | 22,187 | 21,231 | 21,953 | 20,846 |
| P2 centres tested / qualified | 2,213 / 1,447 | 2,577 / 466 | 2,497 / 784 | 2,446 / 895 |
| Subsets selected / abstained | 854 / 169 | 370 / 653 | 485 / 538 | 606 / 417 |
| Qualified centres also within $35k marked DD (secondary) | 1,437 | 388 | 580 | 641 |

- **Every census row is profitable** at its centre. The banks hold only standalone-qualified phenotypes, and every one
  of them made money on each cutoff's door. The census therefore discriminates on risk and robustness, not on sign.
- **The risk filter bites from C21 on.** The 2020–2022 history enters the window at C21: risk-passing census rows fall
  from 98.8 % (C19) to 61.2 % (C21), then recover to 66.8 % (C23) and 73.9 % (C24).
- **Abstention** always means "no tested centre passed Q1–Q6". It is never a claim about untested configurations.
- **Failure reasons** (TABLES §1, a centre counted once per failed gate). Q1 and Q4 never fail.

  | Gate | C19 | C21 | C23 | C24 | What it means |
  |---|---:|---:|---:|---:|---|
  | Q6 | 763 | 1,534 | 773 | 720 | a member never funded: in a one-position pool a weaker book can be crowded out entirely |
  | Q3 | 7 | 1,503 | 1,416 | 1,202 | the confirmation P90 risk tail exceeds a cap |
  | Q5 | 1 | 741 | 438 | 258 | the 10 bps stress fails |
  | Q2 | 1 | 695 | 385 | 221 | the centre envelope exceeds a cap |

  Near-misses (exactly one failed gate): 762 / 877 / 947 / 1,001.
- **Confirmation over the C24 qualified centres** (P10 / P50 / P90 across centres): confirmation P10 net
  $165,768 / $291,743 / $398,338. For the 606 selections it is $154,312 / $238,729 / $344,790.

## 4. C24 results: who leads, nominal versus robust

**Role holders at C24** (qualified P2 centres; selection statistics rank; TABLES §1):

| Role | Centre | Robust R | Sel. P10 | Sel. P90 DD | Centre net / marked DD | Confirm P10 / P50 / P90 | Lots | Occupancy |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| robust-profit (primary) | `DE+GDX+IBB+XME+KBE#3.3.3.2.0` | $466,763 | $450,847 | $34,962 | $496,701 / $31,344 | $449,435 / $481,892 / $508,281 | 41 | 57.4 % |
| balanced | `DE+GDX+IBB+XME+KBE#1.3.3.2.0` | $440,925 | $423,910 | $23,731 | $482,950 / $22,276 | $424,305 / $460,070 / $485,881 | 46 | 56.4 % |
| actual-profit | `DE+GDX+IBB+XME+XLV#0.2.0.2.4` | $415,005 | $384,812 | $36,782 | $528,806 / $31,010 | $395,501 / $444,990 / $488,339 | 39 | 51.5 % |
| lower-drawdown | `GDX+XME+SLV#3.0.0` | $306,417 | $289,291 | $20,157 | $327,792 / $18,016 | $293,916 / $323,878 / $350,734 | 32 | 29.5 % |

- **Pareto set:** 49 qualified centres.
- **Composition.**
  - GDX, DE, XME and KBE dominate the top. Of the top 20 subsets, GDX is in 20, DE 17, XME 16, KBE 14 and IBB 12; SLV,
    ITB, XLV, XBI, EWA and XLB appear rarely.
  - Across all 606 C24 selections every symbol appears 188–254 times. The concentration is a top-of-ranking effect,
    not an absence elsewhere.
- **Nominal ≠ robust.**
  - **Best risk-passing census net:** `DE+GDX+IBB+XME+ITB`, $552,305 (best-nominal ranking #1). Its C24 selection is a
    different phenotype set: R $412,507, centre $454,995 / $31,344, overall #16.
  - **Highest nominal net among the C24 selections:** `GDX+IBB+XME+KBE+ITB#1.3.2.0.0`, $504,751 / $31,222. Its robust R
    is only $410,107.
  - **Correlations:** Spearman ρ between census net and P1 R over all P1 centres is 0.92–0.93. Between R and the
    independent confirmation P10 over the tested centres it is 0.97–0.99, so the selection instrument's ordering is
    confirmed by fresh draws.
- **By size:**
  - Pools beat their constituents in-sample: the best C24 single is DE#0, R $180,120 / centre $187,294; the best pair is
    DE+GDX#3.3, R $303,439; the best size 3 is DE+GDX+KBE#3.3.0, R $381,951 (RANKINGS.md "Top 5 per size").
  - Selection by size at C24 (selected / abstained):

    | Size | Selected | Abstained |
    |---:|---:|---:|
    | 1 | 11 | 0 |
    | 2 | 50 | 5 |
    | 3 | 118 | 47 |
    | 4 | 203 | 127 |
    | 5 | 224 | 238 |

- **Strata.**
  - The DE and EWA strata both have qualified leaders: `DE+GDX+XME+EWA+KBE#3.3.2.0.0`, R $420,647, leads EWA.
  - The all-plain stratum is weak after C19: P2-qualified all-plain centres number 35 / 11 / 1 / 1 at C19 / C21 / C23 /
    C24. Its C24 leader is `IBB+EWA+SLV+XBI+ITB#4.4.4.3.4` (R $193,859, centre $235,416 / $31,649).
  - No size or stratum shortfall occurred; every symbol had a plain member at every cutoff.
- **Capital productivity** (net per held session) is highest for small pools that hold little:

  | Selection | Net per held session | Occupancy |
  |---|---:|---:|
  | GDX+XME#3.0 | $655 | 18.5 % |
  | DE+GDX#3.3 | $577 | 25.2 % |
  | DE+GDX+IBB+ITB#3.3.1.4 | $546 | 30.6 % |

  The five-security leaders hold 51–63 % of sessions at $300–$450 per held session (TABLES §7).

## 5. Trades, occupancy, exits and contributions (C24)

Across the 606 C24 selections (centre records; `analysis/rankings.json` `trades`, corrected helpers `msd1-occupancy@1.0.0`
and `msd1-exits@1.0.0`, REPORTING_ERRATA E1/E2):

| Measure | P10 | Median | P90 | Range |
|---|---:|---:|---:|---:|
| Centre net | $193,626 | $325,813 | $424,541 | $61,221 – $504,751 |
| Centre marked DD | $19,788 | $26,316 | $31,886 | $11,948 – $38,876 |
| Robust R | $169,418 | $260,582 | $363,009 | $59,522 – $466,763 |
| Occupancy | 32.2 % | 46.4 % | 57.0 % | 13.1 % – 69.7 % |
| Net per held session | $222 | $310 | $386 | $119 – $655 |
| Lots | 18 | 34 | 55 | 4 – 111 |
| Median hold per selection (calendar days) | 15.0 | 29.5 | 60.0 | |

- **Exits.**
  - The 21,900 closed lots of the C24 selections end mostly by the unconditional maximum hold (12,274, 56 %). The rest:
    trailing stop 4,439, D1 maximum hold 2,319, protective stop 1,056, trailing-stop gap 815, protective-stop gap 379,
    emergency stop 378 (+ 43 gap), buffered intraday loss 197.
  - 11,344 of the 12,274 cap exits (92 %) are followed by a re-entry in the same book; cooldown is OFF by design.
  - In some pools the re-entry comes the next session: `GDX+KBE+ITB#1.0.0` re-entered 63 of 65 cap exits, median gap
    1 day. The hold cap there acts as a periodic realization rather than a filter (TABLES §7).
- **Contribution.** The median share of a selection's booked net per book:

  | DE | KBE | GDX | XME | ITB | SLV | XBI | IBB | EWA | XLB | XLV |
  |---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
  | 44 % | 34 % | 31 % | 30 % | 29 % | 28 % | 27 % | 22 % | 8 % | 8 % | 0.6 % |

  - 228 of the 2,397 book slots are *token* (funded, but under 5 % of principal-days). Q6 requires only one lot.
  - A book's net is negative 47 times across the 606 selections, EWA 23 of them.
- **Contention.** In the leader set, many of each book's signals are refused because the one-position pool is busy
  (TABLES §7; for example DE 8 of 10 and SLV 14 of 19 in `DE+GDX+IBB+XME+SLV#3.2.4.2.0`). The robust-profit leader's books:

  | Book | Lots | Signals refused | Share of booked net | Share of principal-days |
  |---|---:|---:|---:|---:|
  | DE | 6 | 4 of 10 | 35.7 % | 33.7 % |
  | GDX | 13 | 8 of 21 | 29.5 % | 7.8 % |
  | KBE | 6 | 3 of 9 | 15.6 % | 31.9 % |
  | XME | 14 | 7 of 21 | 12.3 % | 20.1 % |
  | IBB | 2 | 2 of 4 | 7.0 % | 6.6 % |

- **Concentration in time.** For the 32 leader centres, the best calendar year (2020 for all but one) holds 21–72 % of
  the net. In
  2024 the five-security leaders make $5k–$41k. Top-episode shares run from 16.7 % to 82.1 % (DE#0).
- **Path dependence.** Stresses are not monotone in a shared-capital pool, because a cost or rate change alters which
  signals are funded. Two examples:
  - `DE+GDX+XME+EWA+KBE#3.3.2.0.0` nets $449,017 at interest 14 %, above its centre's $438,498, because EWA's losing lot
    is no longer funded.
  - `XLB+EWA+XLV+XBI#3.3.4.0` is higher at cost 10 bps than at its centre.

  The stresses are reported as recorded. Only Q5 (cost 10 bps) is a gate.

## 6. Chronology (P3): conditional fixed-subset support

| Label | Subsets | Meaning |
|---|---:|---|
| strict | 8 | complete chain with strict three-cap support |
| legacy-only | 12 | complete; chained net > 0 and chained marked DD ≤ $40k, but a slice breaches $25k principal loss or banked DD |
| unsupported | 184 | complete chain without support: 182 have chained marked DD > $40k, 64 have net ≤ 0 |
| incomplete | 819 | an abstention at C19, C21 or C23, so no chain (775 selected somewhere, plus the 44 never selected) |
| blocked | 0 | no slice row failed its CPU identity |

**Complete chains: 204** (subsets selected at C19, C21 and C23). Strict support exists only for small pools:

| Subset | Overall # | Chained net / marked DD (legacy) | Flat-start chain | 2020–21 slice | 2022–23 slice | 2024 slice |
|---|---:|---:|---:|---:|---:|---:|
| DE+SLV | 401 | $93,912 / $28,617 | $101,439 / $26,180 | $48,908 | $45,054 | $0 (no lot) |
| DE+XLB | 598 | $67,617 / $30,745 | $72,706 / $30,745 | $55,162 | $12,455 | $0 (no lot) |
| DE+XLB+SLV | 500 | $67,030 / $34,113 | $74,556 / $31,676 | $56,878 | $10,201 | $0 (no lot) |
| DE | 530 | $64,330 / $34,241 | $69,419 / $34,241 | $51,653 | $12,677 | $0 (no lot) |
| DE+XBI | 392 | $64,207 / $37,392 | $66,833 / $37,392 | $42,926 | $9,686 | $11,596 |
| IBB+KBE | 457 | $28,930 / $30,747 | $29,924 / $30,747 | $18,004 | $11,076 | $0 (no lot) |
| EWA+SLV | 577 | $18,923 / $28,399 | $21,361 / $28,399 | −$12,178 | $31,151 | $0 (no lot) |
| EWA | 605 | $14,551 / $20,623 | $14,551 / $20,623 | −$6,911 | $14,435 | $7,027 |

- **What the strict support rests on.** For 6 of the 8 the C23 selection opened no lot in 2024 (0 of 252 sessions held),
  so their support comes from 2020–2021 and 2022–2023 only.
  - DE+XBI's continuous banked DD across boundaries is $54,511 (report-only, above $35k).
  - The best legacy-only chains are `GDX+KBE+ITB` ($90,223 / $35,392, overall #94) and `GDX+EWA+SLV+KBE+ITB`
    ($86,820 / $30,902, #89, one of two five-security subsets with a supported chain).
  - `IBB+XLV` is legacy-only from the continuing run but strict from a flat start.
- **No large pool has strict support.** Of the eight strict subsets, two are singles, five pairs and one a triple. Sizes 4
  and 5 have 0 strict, 6 legacy-only, 86 unsupported and 700 incomplete. The top-ranked C24 pools are either
  unsupported or incomplete:
  - The robust-profit leader `DE+GDX+IBB+XME+KBE` is unsupported: legacy chain $157,801 with marked DD $49,472.
  - Overall #2 `DE+GDX+XME+SLV+KBE` is incomplete: it abstained at a fold.
- **The forward slices** (`analysis/slices.json`; legacy rows of every fold selection; flat start = the slice alone):

  | Fold → slice | Selections run | Negative slice | Slice net P10 / P50 / P90 | Slice marked DD P10 / P50 / P90 | Flat start: no lot in the slice |
  |---|---:|---:|---:|---:|---:|
  | C19 → 2020–2021 | 854 | 154 | −$9,374 / $30,034 / $70,016 | $28,890 / $43,787 / $56,953 | 0 |
  | C21 → 2022–2023 | 370 | 180 | −$31,059 / $748 / $46,851 | $29,645 / $46,653 / $64,579 | 0 |
  | C23 → 2024 | 485 | 181 | −$8,107 / $0 / $11,596 | $0 / $9,874 / $21,136 | 74 |

  - **The decisive failure** is drawdown in 2020–2023. Configurations selected through 2019 had a median slice marked DD
    of $43,787 in 2020–2021 (the $40k cap was set on history without 2020). Those selected through 2021 had a median of
    $46,653 in 2022–2023, with a median slice net of $748.
- **Slice diagnostics** (§9.3, 50 subjects per fold × 256 slice draws, report-only):

  | Fold → slice | Draws > $40k slice DD (pooled) | Subjects: every draw > $40k / none |
  |---|---:|---:|
  | C19 → 2020–21 | 70.1 % [69.3 %, 70.9 %] | 5 / 0 |
  | C21 → 2022–23 | 80.6 % [79.9 %, 81.3 %] | 3 / 0 |
  | C23 → 2024 | 0.00 % [0.00 %, 0.03 %] | 0 / 50 |

  The breach is a property of the neighbourhood, not of one unlucky centre.
- **Fold stability.**

  | Step | Subsets selected at both | Spearman ρ of robust net |
  |---|---:|---:|
  | C19 → C21 | 319 | 0.687 |
  | C21 → C23 | 229 | 0.863 |
  | C23 → C24 | 321 | 0.861 |

  The member phenotypes never repeat across cutoffs: SD03 re-derived each bank per cutoff, so "identical members 0" holds
  by construction, and the chains change phenotypes at each fold as the protocol allows.
- **Interpretation.** In this window the shared-capital D1 pools look strong when fitted to the whole 2016–2024 period.
  The causal fixed-subset evidence supports only a handful of small DE/SLV/XLB/EWA/IBB/KBE pools, at modest chained net
  ($15k–$94k over 2020–2024; the same eight subsets' C24 whole-run centres are $85k–$283k, the leaders' up to $529k). The 2020–2023 drawdowns of pools selected before
  them exceed the frozen caps for most subsets. This is conditional history, not a forecast in either direction.

## 7. Rescue, control and plain probes; how many good pools the nominal filter misses

P2-qualified share among the stratum's P2-tested centres (Wilson 95 %; TABLES §1):

| Stratum | C19 | C21 | C23 | C24 |
|---|---:|---:|---:|---:|
| S2 nominal top 5,000 per size | 68.2 % | 16.9 % | 36.8 % | 37.7 % |
| S6 rescue (nominal ranks beyond 5,000) | 55.3 % | 11.7 % | 16.2 % | 24.0 % [18.5 %, 30.5 %] |
| S7 control (uniform over the frame) | 61.0 % | 18.1 % | 23.4 % | 21.8 % [16.7 %, 28.0 %] |
| S4 all-plain | 41.7 % | 5.5 % | 0.6 % | 0.9 % |

- **The nominal top is not where all qualifiable pools are.** Beyond the nominal top 5,000 per size, the rescue sample
  still qualifies at 0.44–0.81 of the top's rate (0.64 at C24).
- **A bracket on how many are missed.** At C24, 46 of the 1,500 rescue centres (3.1 %) were tested and qualified.
  Applying that share to the 1,131,867 size-3–5 configurations ranked beyond 5,000 gives a **lower bound of about 35,000
  qualifiable configurations** the nominal filter would not have promoted. If the untested plausible rescue centres (80 %)
  qualified at the tested rate (24 %), the figure would be about 19 % (≈ 218,000). The truth lies in that bracket
  (unweighted by size; the frame is 86 % size 5).
  Untested centres stay nominal-only and are never implicitly qualified.
- **Representative rescue qualifiers at C24:** `DE+GDX+IBB+XME+XLB#1.3.3.2.2`, `GDX+XME+EWA+KBE+ITB#3.0.3.1.1`,
  `DE+IBB+SLV+XBI+ITB#0.0.0.2.3`, `DE+GDX+KBE+ITB#0.3.0.1` and `DE+GDX+IBB+SLV+ITB#2.3.0.3.3` (exported and
  CPU-replayed).
- **Per subset the screen's coverage is complete.** Every subset had ≥ 1 P2-tested centre at every cutoff. With K = 1,
  an abstention may still hide qualifiable configurations further down its robust order. C21's 653 abstentions are the
  largest group.

## 8. Comparators (report-only; like with like)

| Comparator | Basis | Net | Marked DD | Banked DD | Principal loss | Lots |
|---|---|---:|---:|---:|---:|---:|
| N/original = N/emergency | nominal, one continuous development run 2016-01-04 → 2024-12-31, same economics (`docs/integrations/2026-12-03-n-emergency/VERIFICATION.md`) | $388,031 | $19,460 | $10,336 | $8,093 | 32 |
| SD04 C24 robust-profit centre | nominal C24 census centre (development) | $496,701 | $31,344 | $13,759 | $9,750 | 41 |
| SD04 C24 balanced centre | nominal C24 census centre | $482,950 | $22,276 | $13,759 | $9,750 | 46 |
| SD04 C24 lower-drawdown centre | nominal C24 census centre | $327,792 | $18,016 | $11,681 | $9,750 | 32 |
| SD03 best standalone C24 centre (DE) | one-symbol C24 centre | $187,294 | $31,717 | — | — | 10 |

- **What the comparison shows.** The SD04 centres exceed N's nominal net at a higher marked DD; the balanced centre is
  close to N on net ÷ marked DD. **No claim that any SD04 pool beats N is made.**
- **Why no such claim is possible.**
  - The SD04 figures are in-sample selections from 1.15 million configurations of the same window.
  - N's frozen record has its own design history.
  - The SD04 robust figures exist only under SD04's instrument, so robust is compared only with robust inside SD04.
  - Neither side has chronological support comparable to the other.
- **SD03 consistency check.** SD04's one-book centres reproduce SD03's standalone centres exactly (DE#0 $187,294,
  EWA#0 $85,091, IBB#0 $122,092, XLV#0 $61,221 equal SD03's C24 leaders), as the candidate construction requires.

## 9. Robustness of the evidence: correlations and uncertainty

- **Rank correlations.** Census net vs P1 R ρ 0.89–0.93; P1 R vs P2 centre net ρ 0.85–0.90; P1 R vs confirmation P10 ρ
  0.97–0.99.
- **Confirmation.** Across the 606 C24 selections the confirmation P10 lies 21 % below the centre net at the median
  (P10–P90 of selections 11–39 %; least 2 %). No qualified centre has a confirmation P10 ≤ 0 (Q4).
- **Wilson intervals.** Every probe share in §7 and every breach share in §6 carries its 95 % interval.

## 10. Real-data CPU/GPU reconciliation (PROTOCOL-1.2.0 §6, §9.4)

| Check | Subjects | Engine runs | Fields bit-identical | Max $ difference |
|---|---:|---:|---:|---:|
| R1a (census whole-run metric values; first round-A record per cutoff) | 4 × 48 | 384 | 1,095 + 3 × 1,093 | $0 |
| R1b (P2 detail identity and metric values; first round-B centres per cutoff) | 3 + 4 + 4 + 4 | 90 | 84 + 120 + 128 + 132 | $0 |
| R2 (slice envelope and chain semantics; first C21 round-A record) | 2 | 6 (inside the C19 fold replay) | ok (within $0.01) | — |
| Fold slice replays (every official slice row, legacy and flat) | 854 + 370 + 485 | 5,127 | 1,709 / 1,709 subjects reconciled (detail hash and envelope) | — |
| C24 export replays (leaders and representatives) | 93 | 465 | 3,069 / 3,069 | $0 |

- **Coverage counts.** R1b at C19 covers 3 centres and R2 covers 2 slice rows. Both are the protocol's "the first ≤ 6
  P2 centres" and "every C19 slice row of the record" applied to records that held that many.
- **The CPU subject cap.** 2,009 of 5,000 subjects used, as PROTOCOL-1.2.0 counts (R2 once). The tools' stricter guard
  counts 2,011. In total 6,066 engine runs (384 + 90 + 5,127 + 465; R2's 6 sit inside the fold replay) and 0.70 CPU h.
- **Blocking.** No row was blocked; there were no semantics failures.

## 11. Spend, throughput and storage

- **GPU-job hours (cumulative since SD04 began; ledger never reset).** **23.223 h** in 4,005 jobs (4,006 attempts; the
  pilot's interruption test counts).
  - Requested with gate charges: **30,892,582** (30,776,408 + 116,174).
  - Against the planning bounds 53.0 h / 36 M and the hard ceilings 55 h / 40 M: 43.8 % and 85.8 % of the planning
    bounds.
  - AM4 sizing forecast: expected 40.439 h, binding 50.508 h, 32,945,057 requested.
  - Measured drift over 3,983 campaign jobs: evaluation 0.536, overhead 0.953 (0.947 with the parse excluded).
  - The 154 drift checks projected 23.26–50.43 h; none failed. The only gate stop of the whole campaign is the
    resolved one-job exit 3 of 2026-12-12.
- **Throughput.**
  - Fresh GPU evaluations 30,773,773, about 368 per GPU-job second overall and about 836 per second of evaluation calls.
  - Per evaluation (5-symbol superset doors, mixed 1–5-book pools):

    | Mode | D19 | D24 |
    |---|---:|---:|
    | census | 0.75 ms | 1.38 ms |
    | P1 draws | 0.66 ms | 1.08 ms |
    | P2 | 1.53 ms | 2.45 ms |
    | one slice row (detail and risk; C21–C24 doors) | 0.42–0.56 s | |

  - Per-job overhead rose from 6.6 s (D19) to 15.8 s (D24).
  - GPU-job hours are 81–89 % of the controller's wall time per round (TABLES §4).
  - Controller wall time from the S6-1 resume to "reproject C24": 29.15 h; the chains rerun 0.26 h; the exports 0.03 h.
- **Storage.**
  - **Archives.** 4,005 job archives, 120.42 GiB of SQLite, compressed to 8.20 GiB of zstd (14.7×). Every sha256 is in
    `storage/JOB_ACTIONS.jsonl`; they are git-ignored, kept on this machine and restore-verified (VERIFY.md).
  - **Datasets.** Per-job superset datasets were built and removed after sealing: about 580 GiB in total.
  - **Disk.** Minimum free space 225.72 GiB (reserve 100 GiB); 226 GiB free at the end.

## 12. Incidents, deviations, disclosures and what is missing

- **Incidents.**
  - I1 (pilot interruption test, AM1).
  - The AM4 one-job reprojection stop (exit 3; resolved by S6-1, no rule changed).
  - The chains heap exhaustion (exit 134; operational, rerun unchanged with a larger heap).

  No CPU fallback, no official job failed, and no seal was rewritten.
- **Each R1b step first logs exit 5 by design.** It probes for P2 subjects before the first round-B job exists, then
  passes after that job (`campaign.sh` loop; `evidence/am4/campaign-status.jsonl`).
- **Report tooling after the campaign** (all report-only and outside the evaluation code digest):
  - the TABLES renderer's blocked-list count (`e033cae6`) and R1b file pattern (`e2724cc2`);
  - the leader-detail section (`90b0e479`) and `slice_report.py` (`3b1dbd12`);
  - `final_checks.sh` extended to the pre-campaign gate set (`f646a40c`);
  - `stop_check.py` guarded for zero remaining overhead after the campaign.
- **What the study does not establish.**
  - No validation, holdout or prospective evidence; the frozen formal windows were not touched.
  - No marginal removal analysis beyond census rows.
  - Per-trade exports cover the 93 leaders and representatives and the fold selections' slice rows, not every census
    centre.
  - Tie-order sensitivity was not run separately; the canonical tie order is part of the frozen economics.
  - Refused-signal counts are reported for the 32 leader centres (TABLES §7). The RANKINGS JSON carries books, exits
    and holds for every selection.
- **Missing checks.** None of the planned checks was skipped. The unrestricted `npm test` was deliberately not run: it
  reads data after 2024-12-31 (VERIFY.md).

## 13. Deliverables

- **Reports (study root):**
  - `SUMMARY.md`, `REPORT.md`, `RANKINGS.md`, `POOL_BANKS.md`, `TABLES.md`;
  - `VERIFY.md`, `DATA_BOUNDARY_AUDIT.md`, `NEXT.md`, `RUN_COMMANDS.md`;
  - the protocols and `AMENDMENTS.md`, `REPORTING_ERRATA.md`, `STANDARD_ADOPTION.json`, `CHECKSUMS.sha256`.
- **Sealed records:** `results/` (5,414 seals in `results/seals.jsonl`).
- **Machine-readable analysis:** `analysis/` — `rankings.json`, `C19|C21|C23|C24.json` with their `*-tested.json.gz`,
  `exports.json`, `slices.json`.
- **Evidence:** `evidence/am4/`.
- **Handoff:** `bundle/multi-security-d1-pool-sd04-am4-handoff.zip` (`bundle/DELIVERY_AM4_FINAL.md`).
- **Not committed (git-ignored):** the zstd archives and per-job state, with path, size, hash and recovery method listed
  in the ZIP's EXCLUSIONS.
