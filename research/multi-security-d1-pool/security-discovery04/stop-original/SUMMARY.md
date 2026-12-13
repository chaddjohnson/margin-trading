# MSD1-SD04 — summary (stopped at the frozen sizing decision; owner review)

**Status:**

- **Stopped before the campaign**, as the brief requires when the exact design does not fit (§6, G4). No screening
  round ran. Nothing is running.
- **Complete:** the E1/E2 reporting-errata audit (read-only); the protocol freeze; the official timing pilot; the sizing
  decision; quantified options with a recommendation; this partial handoff.
- **Evidence category:** no strategy evidence was produced. The pilot measured throughput and correctness only.

## Why it stopped

- **The frozen sizing rule returned STOP.** Plan A needs 32.81 M requested and 114.8 GPU-job hours. Plans B and C need
  ≈ 31.2 M and 113 h. The plan bound is ≤ 36 M AND ≤ 21.6 h; the ceiling is 24 h.
- **The binding cost is the number of official jobs.** The accepted GPU capability allows at most five symbols per pool
  door. So the 1,023 subsets need 462 five-symbol doors, and three rounds at four cutoffs make **5,544 jobs**.
- **Even modelled as the runner actually works, the design needs ≈ 36.9 h:**
  - ≈ 20.4 h of evaluation at the measured batched rates;
  - ≈ 16.5 h of per-job gates (6.3–13.5 s each).
- **The volume alone nearly fills the plan bound:** even a GPU capability with one 11-symbol dataset per cutoff would
  leave ≈ 20.3 h of evaluation.

## What was verified

| Item | Result |
|---|---|
| Official GPU acceptance | Phase 14 `76ff80fd…` VERIFIED; 7 official sessions, each 17/17 gate checks and 28/28 parity |
| Superset-door identity (1-book rows equal SD03's sealed centres) | 5/5 on D19 and 5/5 on D24 |
| Determinism across jobs (281 hashes) | identical on D19 and D24 |
| Interruption, duplicate refusal, resume | stopped at 192, `JOB_EXISTS` refused, resumed identical |
| Negative checks (0/6 books, duplicate, unknown, COPX, VGT, cooldown, unknown and FULL door) | 9/9 |
| E1/E2 errata | reporting-only, no selection impact (A04C 896/896, SD03 241/241 reconciled) |
| Data boundary | no row after 2024-12-31; D21 and D23 never opened (`DATA_BOUNDARY_AUDIT.md`) |

## Spend (counters never reset)

- 12,959 requested official evaluations (0.03 % of 40 M);
- 0.0387 GPU-job hours (0.16 % of 24 h);
- 0 CPU replays;
- incident I1: a first interruption test that did not interrupt, counted (AMENDMENTS AM1).

## Options and recommendation (`NEXT.md`)

| Option | Scope | Requested | GPU-job h (realistic / +25 %) |
|---|---|---:|---:|
| **O6 (recommended)** | C24: all 1,023 subsets screened and qualified; C19/C21/C23: the 231 subsets of 1–3 securities with causal chains | 15.8 M | 16.8 / 19.4 |
| O4 | ≤ 4 securities (561 subsets) at four cutoffs, chains for all | 19.4 M | 15.8 / 19.0 |
| O8 | O4 + C24 census of the five-security tier (report-only) | 20.4 M | 18.1 / 21.4 |
| O5 | ≤ 3 securities (231 subsets); fits even the unamended rule | 10.4 M | 7.9 / 9.6 |
| frozen design | all 1,023 subsets, four cutoffs | 32.8 M | 36.9 / 41.9 (frozen rule 114.8) |

A resumption needs the owner's decision S4-1 to S4-5:

- the scope;
- an amended sizing rule (GO only with a 25 % throughput margin);
- the ceilings, unchanged;
- no new GPU capability now;
- SD05/A05 after a resumed SD04.

**Comparisons with N/original and N/emergency ($388,031.02) and with SD03's leaders are not possible:** SD04 has no
pool result.

## Stop

SD04 stops here for owner review. SD05, A05, A06, validation and deployment are not started.
