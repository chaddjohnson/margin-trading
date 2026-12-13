# MSD1-SD04 — next: owner review (SD04 stopped at its sizing decision)

> **Status:** SD04 **stopped before its campaign** under brief §6 and G4: the exact expanded design does not fit the
> planning bound (≤ 36 M requested AND ≤ 21.6 GPU-job hours), nor even the hard ceiling of 24 GPU-job hours.
> Nothing below is authorized:
> - no SD04 round;
> - no SD05, A05, A06, validation or deployment;
> - no new GPU capability;
> - no change of ceilings or coverage.
>
> **Nothing is running.**
>
> **Spent so far** (ledger; counters are never reset):
> - 7 official job sessions (6 job names), all in the pilot;
> - 12,959 requested evaluations (0.03 % of 40 M);
> - 0.0387 GPU-job hours (139 s; 0.16 % of 24 h);
> - 0 CPU replays.
>
> **Evidence category:** no strategy evidence was produced. The pilot measured throughput and correctness only.

## 1. The exact reason

| Quantity | Value | Source |
|---|---|---|
| Frozen sizing decision | **STOP**: Plan A 32.81 M / 114.8 h; Plan B 31.19 M / 113.3 h; Plan C 31.17 M / 113.2 h | `results/plan/sizing.json` (PROTOCOL.md §11.3) |
| Official jobs required by the frozen design | **5,544**: 462 five-symbol superset doors × 3 rounds × 4 cutoffs | PROTOCOL.md §4 item 3 and §10 |
| Why 462 doors | the accepted capability allows at most **5 symbols per pool door** (`POOL_MAX_BOOKS = 5`, `src/d1-pools/door.ts`), so each of the 462 five-security subsets needs its own door (every smaller subset fits inside one of them) | Phase 12–14 capability |
| Per-job gate (smoke, parity mini-set 28/28, dataset, attestation) | 6.3 s on D19 (a second session in one process; measured) to ≈ 13.5 s on D24 (modelled) | `analysis/options.json` `e1Check` |
| Per-job overhead the frozen rule charges | 11.5–25.0 s (fresh process: + the door parse of 4.7–10.6 s) | pilot ledger; `analysis/door-timing.json` |
| Evaluation time of the frozen design at the measured batched rates | ≈ 20.4 h | `analysis/options.json` (O1 realistic minus overhead) |
| Gate overhead of the frozen design as the runner works (one process per round) | ≈ 16.5 h | idem |
| **Frozen design, realistic total** | **≈ 36.9 GPU-job hours** (41.9 h if evaluation is 25 % slower) | > 24 h ceiling |

- **The STOP does not depend on the conservatism of the frozen rule** (AMENDMENTS AM2 D-b). The rule charges the census
  at a latency-bound 25-item call rate, and per-job overheads measured in fresh processes. Correcting both still leaves
  ≈ 36.9 h.
- **The volume itself is close to the bound.** At zero overhead (E2) the evaluations alone take ≈ 20.3 h.

## 2. Quantified options (throughput and counts only; no SD04 score exists)

`tools/multi-security-d1-pool/sd04/options.ts` → `analysis/options.json`.

**How the counts are made.** Every option uses the frozen strata, quotas, per-centre costs and gate charges (29 per
job), restricted to its subset scope (exact counts from the sealed banks; worst case). Each projection adds a +1 %
interrupted-work allowance and includes the pilot spend.

**Three GPU-hour models:**

- **frozen rule:** PROTOCOL.md §11.3 as frozen;
- **realistic:** the runner as built:
  - one process per round, so each job pays the gate plus one 11-symbol parse per round process;
  - evaluation at the measured rates of the pilot's large five-book calls, interpolated in sessions (D19 1,006 →
    D24 2,264);
- **+25 %:** the realistic model with evaluation 25 % slower.

| Option | What is screened | Jobs | Requested | GPU-job h: frozen rule | realistic | realistic, eval. +25 % | Fits plan (≤ 36 M, ≤ 21.6 h): frozen / realistic / +25 % | Requires |
|---|---|---:|---:|---:|---:|---:|---|---|
| **O1** | Frozen design, Plan A (1,023 subsets, four cutoffs, K = 1, 256 diagnostics) | 5,544 | 32,813,525 | 114.8 | 36.9 | 41.9 | no / no / no | nothing (the frozen design) |
| **O2** | Frozen design, Plan C (K = 0, 128 diagnostics) | 5,544 | 31,165,762 | 113.2 | 35.4 | 40.1 | no / no / no | nothing (the frozen ladder) |
| **O3** | Plan C with P1 S2 top 1,000 per size (instead of 5,000) | 5,544 | 18,706,402 | 105.6 | 27.8 | 30.6 | no / no / no | an owner-approved protocol amendment (scope change); current capability and runner |
| **O4** | Scope ≤ 4 securities (561 subsets) at all four cutoffs; chains for all 561 | 1,044 | 19,378,271 | 28.1 | 15.8 | 19.0 | no / yes / yes | an owner-approved protocol amendment (scope change); current capability and runner |
| **O5** | Scope ≤ 3 securities (231 subsets) at all four cutoffs; chains for all 231 | 264 | 10,422,546 | 9.7 | 7.9 | 9.6 | yes / yes / yes | an owner-approved protocol amendment (scope change); current capability and runner |
| **O6** | C24 full (1,023 subsets); C19/C21/C23 scope ≤ 3 (231-subset chain cohort) | 1,584 | 15,845,502 | 40.0 | 16.8 | 19.4 | no / yes / yes | an owner-approved protocol amendment (scope change); current capability and runner |
| **O7** | C24 full (1,023 subsets); C19/C21/C23 scope ≤ 4 (561-subset chain cohort) | 2,169 | 22,619,985 | 53.1 | 22.4 | 26.0 | no / no / no | an owner-approved protocol amendment (scope change); current capability and runner |
| **O8** | O4 + the C24 nominal census of the 462 five-security subsets (report-only) | 1,506 | 20,380,578 | 46.9 | 18.1 | 21.4 | no / yes / yes | an owner-approved protocol amendment (scope change); current capability and runner |
| **O9** | Full census of all 1,023 subsets at all four cutoffs (size 5 nominal only, report-only) + P1/P2/chains for scope ≤ 4 | 2,892 | 23,413,903 | 94.7 | 23.0 | 26.5 | no / no / no | an owner-approved protocol amendment (scope change); current capability and runner (counted conservatively: the size-5 census as separate jobs, not inside the 87 round-A cover-door jobs) |
| **E2** | Frozen design Plan A on one 11-symbol dataset per cutoff (pools of ≤ 5 books) | 12 | 32,651,492 | 85.8 | 20.3 | 25.3 | no / yes / no | a NEW GPU capability (pool doors of 6–11 symbols with ≤ 5 books; POOL_MAX_BOOKS = 5 symbols today) and its acceptance phase — not authorized; per-evaluation rates on an 11-symbol dataset are unmeasured |
| **E2-C** | E2 with Plan C (K = 0, 128 diagnostics) | 12 | 31,003,730 | 84.3 | 18.8 | 23.5 | no / yes / no | as E2 |

**Notes:**

- **Chains and causality.** A "chain" is the causal fixed-subset chronology (PROTOCOL.md §9) for the subsets in scope at
  C19, C21 and C23. Their selections are sealed and committed before each next slice, exactly as frozen. In O6/O7, a
  subset outside the chain cohort has no chronology and is reported "unsupported (outside the chain cohort)", never
  zero-risk.
- **Cover doors.** The scope options need fewer superset doors (greedy cover): 22 for sizes ≤ 3, 87 for ≤ 4, 462 for
  size 5.
- **Report-only census.** The size-5 census in O8 and O9 is nominal: no robustness or qualification, so not selectable.
- **E2 is out of scope here.** It needs a pool door of 6–11 symbols with ≤ 5 books, a capability that does not exist.
  It would need its own GPU capability and acceptance assignment, which this brief excludes ("no new GPU acceptance
  campaign … solely to add functionality"). Its per-evaluation rate on an 11-symbol dataset is unmeasured.

## 3. Recommendation (for the owner's decision; not executed)

**Recommended: O6.**

**What O6 runs:**

- **C24 in full:** the census, the P1 robust screen and the P2 independent qualification for all 1,023 subsets on the
  D24 door. This is the frozen design, unchanged.
- **C19, C21 and C23 within scope ≤ 3:** the full frozen P0–P2 for the 231 subsets of 1–3 securities. Their causal
  fixed-subset chains run over 2020–21, 2022–23 and 2024 (legacy and flat-start rows, CPU detail identity, 50-centre
  slice diagnostics per fold).
- **Cost:** 15.85 M requested; 16.8 GPU-job hours realistic, 19.4 h at +25 %. That leaves at least 2.2 h below the
  21.6 h plan bound and 4.6 h below the ceiling.

**Why O6:**

- **Selection at the decision cutoff.** Every one of the 1,023 compositions, including all 462 five-security pools,
  receives a recorded qualified selection or abstention at C24. That is the evidence SD05 needs to choose
  compositions, and the brief ranks full coverage and independent qualification first.
- **Genuine causal chains.** The chains are real fixed-subset chains, not stitched ones, for the 231 smaller subsets.
- **What O6 gives up:**
  - no chronological evidence for 4- and 5-security pools;
  - no census of sizes 4–5 at C19/C21/C23.
- **Disclosure.** Earlier folds were examined in SD03. The SD04 cohort scope is declared by size before any score, so
  it is not data-chosen.

**Alternatives:**

| If the owner prefers … | Choose | Trade-off |
|---|---|---|
| chronological evidence for as many subsets as possible | **O4** (≤ 4, 561 subsets, four cutoffs; 15.8 h realistic, 19.0 h at +25 %) | no five-security pool at all (462 subsets, 85 % of configurations) |
| O4 plus a look at the five-security tier | **O8** (O4 + C24 size-5 census, report-only; 18.1 / 21.4 h) | only 0.2 h of margin at +25 %; size-5 not selectable |
| a plan that fits even the unamended frozen rule | **O5** (≤ 3, 231 subsets; 7.9 / 9.6 h; frozen rule 9.7 h) | narrowest coverage |
| the complete frozen design | **E2** (after a separate GPU capability assignment) | still ≈ 20.3 h realistic and 25.3 h at +25 % (Plan C: 18.8 / 23.5 h): it fits only without the +25 % margin |

**What any resumption needs** (each item needs the owner's approval):

1. **A scope amendment** (AM3; PROTOCOL 1.1.0 beside the frozen 1.0.0). The enumeration, strata and door rules stay
   unchanged within scope. The C24 stage is unchanged.
2. **An amended sizing rule:** the realistic model with **GO only if the plan fits at +25 %**. The rule names the
   per-job gate measured in-process, the batched rates and the 11-symbol parse per round process. A bounded
   confirmation (one two-session in-process job on D24, ≈ 600 requested) checks the modelled 13.5 s D24 gate before
   the decision.
3. **Ceilings unchanged** (40 M / 24 h). The pilot spend stays counted; no increase is proposed.
4. **Tools first.** A new freeze record (beside the original); the fail-fast chain script; the CPU detail-identity
   replay tool; the analysis/export tools. All are built and tested on pilot-schema fixtures before C19 round A.
5. **Unchanged:** causal order C19 → C21 → C23 → C24, each selection sealed and committed before the next door, and
   reprojection at every cutoff with a stop if the plan bound is exceeded.

## 4. Owner decisions requested

| # | Decision | Options | Recommendation |
|---|---|---|---|
| S4-1 | SD04 scope after the STOP | O4, O5, O6, O8 (fit); O1–O3, O7, O9 (do not fit); stop SD04 | **O6** |
| S4-2 | Sizing rule for a resumption | frozen §11.3 (only O5 passes); realistic with +25 % margin; realistic | **realistic, GO only at +25 %** |
| S4-3 | Ceilings | unchanged 40 M / 24 h; other | **unchanged** |
| S4-4 | A ≥ 6-symbol pool-door GPU capability (E2) | separate assignment later; not now | **not now** (revisit only if SD05 needs the full five-security chronology) |
| S4-5 | SD05/A05 sequencing | after a resumed SD04; or skip SD04 | **after a resumed SD04** (no pool evidence exists yet) |

## 5. SD05 / A05 owner-review table (proposals only; budgets not authorized)

**Composition shortlist:**

- **None from SD04.** No pool was screened, so no SD04 evidence supports one.
- All 11 securities (DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB) remain potentially eligible.
- SD05 should draw its shortlist from the resumed SD04's per-subset selections and roles (PROTOCOL.md §8.5). Make it
  balanced across sizes 1–5: singles kept; the protected plain-D1 arm; the strongest qualified composition per size;
  the robust-profit, actual-profit, balanced and lower-drawdown role holders; the Pareto set; DE- and EWA-containing
  representatives.
- SD03's single-security ranking (`security-discovery03/RANKINGS.md`) is standalone evidence only.

**A05 design (as recorded in the ROADMAP decisions, unchanged):**

- **Search:**
  - causal per-cutoff joint search (C19, C21, C23, C24; selections frozen before each next slice);
  - every canonical core D1 gene independently searchable per book;
  - unconditional hold cap searchable; emergency ON/OFF with the fixed numeric policy AND 975/1/100; cooldown OFF;
  - seeded and from-scratch arms, not constrained to SD03 banks.
- **Qualification:** independent confirmation (Q1–Q6 style) before qualification.
- **Limits:** no new feature; 1–5 securities; `re-40-25-25@1.0.0`.

**Measured throughput for budgeting** (SD04 pilot, official GPU, RTX 5090):

- **Draw-mode seconds per evaluation** (selection draws, the closest proxy for joint-search evaluations; interpolated
  in sessions; 2- and 5-book shapes measured, 3–4 linear, 1-book from SD03's 1,506 requested/s at C24):

  | Books | D19 | D21 | D23 | D24 |
  |---:|---:|---:|---:|---:|
  | 1 | 0.30 ms | 0.44 ms | 0.59 ms | 0.66 ms |
  | 2 | 1.08 ms | 1.18 ms | 1.28 ms | 1.32 ms |
  | 3 | 1.31 ms | 1.48 ms | 1.65 ms | 1.73 ms |
  | 4 | 1.54 ms | 1.78 ms | 2.02 ms | 2.14 ms |
  | 5 | 1.77 ms | 2.08 ms | 2.39 ms | 2.55 ms |

- **Per job:** the gate, ≈ 6.3 s (D19) to ≈ 13.5 s (D24), plus a one-time door parse per process.

**Indicative A05A budgets:**

- **Assumptions:**
  - 40 compositions (11 singles, 12 pairs, 8 triples, 6 four-security pools, 3 five-security pools);
  - 4 cutoffs × 2 arms (seeded, from scratch);
  - one job per composition, cutoff and arm (320 jobs);
  - confirmation of the top 10 centres per composition and cutoff at 394 requested each;
  - +1 % allowance.
- These are estimates for the owner's planning; a real A05 protocol would size from its own pilot.

  | Evaluations per arm per composition and cutoff | Requested | GPU-job hours |
  |---:|---:|---:|
  | 25,000 | ≈ 8.6 M | ≈ 4.2 h |
  | 50,000 | ≈ 16.6 M | ≈ 7.0 h |
  | 100,000 | ≈ 32.6 M | ≈ 12.6 h |

**Staging:**

- A05A: this preliminary, balanced across sizes;
- A05B–D: only for compositions with improving causal evidence;
- A06: extensive finalist search only if chronological evidence improves.
- No large campaign without the owner's explicit approval.

## 6. Comparisons requested by the brief

| Comparison | Status |
|---|---|
| N/original and N/emergency ($388,031.02 marked net, development window, same economics; informed references, not validation) | **not possible:** SD04 produced no pool result |
| SD03 single-security leaders (best C24 centre DE $187,294; `security-discovery03/REPORT.md` §8) | **not possible**, same reason |

## 7. Not authorized (unchanged)

- SD05, A05, A06, A07–A12;
- validation (the former validation window stays closed);
- deployment;
- a new GPU capability or acceptance phase;
- new securities or features;
- COPX, technology-heavy candidates or A04E;
- post-cap cooldown;
- more than five or fewer than one security per configuration.
