# MSD1-SD03 — report: comparable standalone D1 optimization of the non-technology universe

**Outcome:** the study **STOPPED with a proposal** at its frozen sizing gate. Nothing was cut, and no ceiling was exceeded.

- The balanced pilot measured real one-book GPU throughput.
- The sealed rule projected every allocation of the frozen full campaign above the 30-hour planning bound:
  - L = 3 projects 34.4 GPU-job hours;
  - the brief's hard ceiling is 40 h.
- The brief requires a stop with a proposal in that case. The frozen protocol forbids loosening a rule after its result exists.

So SD03 has no D1 search results, selections, chains or rankings yet. It delivers:

- the frozen, committed and tested design;
- the verified data and eligibility;
- the pilot measurements;
- the exact accounting;
- a costed proposal (`NEXT.md`).

All evidence category labels in this study read: *formal historical research, development window 2016-01-04 → 2024-12-31; conditional, discovery-informed*.

## 1. What was asked and what was done

| Brief item | Status |
|---|---|
| Universe of 11 non-technology names, no substitutions | 11 of 11 eligible. EWA's minute data was imported (2016-01-04 → 2024-12-31). Excluded names untouched. |
| Readiness: Phase 14, preflight, seals, `main` reconciled | done: VERIFIED, PASS, unchanged, merged (`VERIFY.md` §1) |
| Data only through 2024-12-31; prior-only liquidity per cutoff | done: 88/88 door pins; 11/11 CLEAR PASS at every cutoff (`DATA_BOUNDARY_AUDIT.md`, `RANKINGS.md` §1) |
| Frozen protocol committed before results | `PROTOCOL.md` 1.0.0 committed in `3aa68d9d`; freeze sealed and committed in `0eed4471` before the pilot |
| Search domain | implemented and tested: every D1 parameter; cap OFF/5–180 d; emergency OFF/{AND, 975, 1, 100}; no cooldown; protected plain-D1 lane; band rule; bank of 3–5 roles plus diagnostic seeds; matched references; folds C19–C24; slices; CPU replays; chains |
| Balanced pilot and complete allocation frozen before official evaluation | done: pilot DE and ITB × D19/D24; sizing record sealed |
| Campaign within 40 h AND 220 M | **not started: the sizing rule stopped the study** (`AMENDMENTS.md` I1) |
| Rankings, exports, chronology, N comparison, Gate D2 counts | pending the continuation; the tooling is prepared (`tools/multi-security-d1-pool/sd03/analyze.ts`, not run); Gate D2 formula and counts in `NEXT.md` §4 |
| Handoff, commit and push, no jobs left running | done (`RESEARCH_RECOVERY.md`) |

## 2. Design (frozen; `PROTOCOL.md`)

**Configuration.** One book, D1-only, $100,000 non-compounding, 11 % simple interest, 5 bps per side, canonical fills. Risk policy `re-40-25-25@1.0.0` (liquidation basis), with the $35,000 flag reported.

**Space.** A01's 75 genes plus the cap gene (11 levels) and the emergency gene (2 levels).

**Search, per symbol and cutoff (identical seeds, lanes and rules for every name):**

- **Broad stage:** 9 lane cells × 8 replicates. The cells are 8 full-family cells and the protected plain lane `P.A0`, which has 1 of 9 broad cells and at least 1 of 6 refined cells. Up to 2 replicate rounds.
- **Refinement:** the plain cell plus up to 5 full cells × L lanes.
- **Qualification:** Q1–Q6 under A01's instrument, with the cap and emergency fixed per neighbourhood.

**Selection.**

- The robust leader: R = ½ P50 + ½ P10 of the selection draws.
- Within 2 % of the best R, the highest selection P10 decides, then deterministic ties. Confirmation never ranks.
- A bank of up to 5 roles: robust leader, frequent recovery, extended recovery, lower risk, plain D1.
- A diagnostic non-qualified seed bank.
- Matched cap/emergency-OFF references (report-only).

**Chronology.**

- Folds C19, C21 and C23, each frozen and committed before its slice opens, plus the final C24.
- A slice job per symbol: legacy boundary, flat start, and the selection neighbourhood on the slice.
- Each slice row is replayed on the CPU, with an identity check against the GPU detail hash.
- Chains: A04C's `chainOfRows`; strict three-cap support; continuous banked DD (A04D's rule); the $35k flag.

## 3. Pilot (official GPU, timing only; never study evidence)

| Job (symbol · door) | Requested | Fresh | Hits | Broad requested per lane: mean (min–max) | Search s | Qualification: members / requested / s | Requested/s | Record sha256 |
|---|---:|---:|---:|---|---:|---|---:|---|
| DE · D19 | 162,908 | 161,943 | 931 | 16,151 (11,424–23,847) | 123.6 | 27 / 17,550 / 9.3 | 1,226 | `52e28c04a80b9250…` |
| DE · D24 | 182,242 | 181,046 | 1,141 | 18,299 (14,702–25,924) | 227.2 | 27 / 17,550 / 10.5 | 767 | `bca083cb1c959eac…` |
| ITB · D19 | 157,726 | 156,643 | 1,037 | 15,575 (10,384–25,298) | 140.8 | 27 / 17,550 / 9.3 | 1,051 | `65af57f3fc22a36c…` |
| ITB · D24 | 145,332 | 144,110 | 1,180 | 14,198 (6,236–25,952) | 216.7 | 27 / 17,550 / 10.5 | 640 | `ce4b5b3e5979d7d6…` |

Findings:

- **Throughput.** One-book D1 pool evaluation runs at 1,130 requested/s on 2016–2019 and 700/s on 2016–2024. Throughput scales roughly inversely with history length. A01's legacy evaluator ran at ≈ 2,300/s.
- **Job overhead:** 5.3 s per job (gate, parity subjects, smoke kernel, dataset).
- **Lane cost.** A broad lane requests about 16,000 evaluations against its 90,000 bound.
- **Qualification** costs exactly 650 per member.
- **Storage.** About 2 KB per evaluation uncompressed and 0.17 KB compressed. The whole campaign would need under 20 GB compressed, with a peak of one job's archive (about 5 GB) before its compress-at-close.

## 4. The sizing gate

The sealed projection, per allocation (`results/plan/sizing.json`):

| L | Requested | GPU-job hours | Within 165 M and 30 h |
|---:|---:|---:|---|
| 8 | 171.8 M | 56.4 | no |
| 6 | 145.0 M | 47.6 | no |
| 4 | 118.2 M | 38.8 | no |
| 3 | 104.8 M | 34.4 | no |

The decision was STOP. Hours bind, not evaluations.

The brief's indicative basis was ≈ 1.8 GPU-job hours per symbol, or ≈ 19.8 h for 11 symbols. That figure assumed A01-like throughput and one search per symbol. The frozen design runs four causal folds of searches plus slices on a slower one-book pool path. A faithful equal-effort four-fold campaign needs about 30–37 h even at its lightest frozen allocation.

The continuation options are costed in `NEXT.md` §2:

| Option | Change | Projected GPU-job hours | Projected requested |
|---|---|---:|---:|
| **P1 (recommended)** | broad replicates 8 → 6, L = 3 | 29.8–32.1 | 91–98 M |
| P2 | L = 3 against the 40 h ceiling directly | 34.4–36.7 | — |
| P3 | the ceiling raised to 50 h, L = 4 | 38.8–41.1 | — |
| P4 | stop here | — | — |

## 5. Comparison references and Gate D2

N/original and N/emergency, 2016-01-04 → 2024-12-31 (sealed documentation, `NEXT.md` §5):

| Metric | Value |
|---|---|
| Marked net (each) | $388,031.02 |
| N/emergency marked DD | $19,459.83 |
| Banked DD | $10,335.73 |
| Worst trade-principal loss | $8,092.81 |
| Interest | $61,479.45 |
| Costs | $3,424.87 |
| Lots | 32 |

There is no SD03 figure to compare until the campaign runs.

Gate D2 counts for 11 names: 1,023 security configurations. With three phenotypes per name: 143,979. The full table by bank size is in `NEXT.md` §4. It is recomputed from the actual C24 banks.

## 6. Disclosures

- **I1** — the sizing stop (`AMENDMENTS.md`). There are no amendments.
- **2025–2026 are discovery-informed:** SD02 chose the universe with full histories. Every chronological result here can only be a conditional, discovery-informed test.
- **The pilot's members are never reported as results.** Pilot replicate R901 is disjoint from the study replicates R101+.
- **`analyze.ts` was not run**; it is prepared only.
- **Lint warnings:** ESLint shows 6 warnings in SD03's code (no errors).
- **Unrelated untracked directories were not touched or committed:** `research/d1-downside-protection*`, `research/gpu-phase10`, `research/msft-d1-growth`, `research/qqq-multi-hour-feasibility`.
