# MSD1-SD04 — report: exhaustive progressive shared-capital screening (stopped at the sizing decision)

**Status: INCOMPLETE by design — stopped before the campaign** (brief §6 and G4: "If not feasible, stop with quantified
options"). The preparation, the E1/E2 errata audit, the protocol freeze and the timing pilot are complete. The frozen
sizing rule returned **STOP**, and no screening round was launched.

**Evidence category:** no strategy evidence. The pilot measured throughput and correctness only (PROTOCOL.md §11.1);
its numerical outcomes are not results and are not reported as such. Text, tables and JSON only.

## 1. Authorization and inputs

- **Brief:** `brief/BRIEF.md`; 114 lines, 30,846 bytes, sha256 `9ada27a6df63c7e212861b06c324a343dd6a6edeb6dd01348edb45dc7396ef12`.
  - Read in full to its final stop rule.
  - Authorizes SD04 only, plus the read-only E1/E2 reporting errata audit.
  - Does not authorize SD05, A05, A06, validation, deployment, new features or universe discovery.
- **Prerequisites verified before any work:**
  - study branch at `61cd034f`, equal to origin;
  - SD03 seals 458/458;
  - seal-protect: 0 content differences;
  - SD03 CHECKSUMS: 1,083 OK;
  - SD03 continuation ZIP sha256 `31321add…` matches;
  - official GPU acceptance Phase 14 `76ff80fd…` VERIFIED (binary gb14 `3bdfc8bd…`, RTX 5090 `GPU-ae5f222c…`);
  - optimization standard 5.0.0 read in full and adopted (`STANDARD_ADOPTION.json`; preflight PASS).
- **Universe (G1):** DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB.
- **Banks (G2):** every distinct qualified member of SD03's sealed cutoff banks (`POOL_BANKS.md`).
- **Census recomputed from the sealed banks:**

  | Cutoff | Size 1 | Size 2 | Size 3 | Size 4 | Size 5 | Total |
  |---|---:|---:|---:|---:|---:|---:|
  | C19 | 53 | 1,276 | 18,420 | 177,150 | 1,191,750 | 1,388,649 |
  | C21 | 49 | 1,089 | 14,489 | 128,219 | 792,363 | 936,209 |
  | C23 | 51 | 1,181 | 16,391 | 151,491 | 978,985 | 1,148,099 |
  | C24 | 51 | 1,181 | 16,391 | 151,491 | 978,985 | 1,148,099 |
  | **all** | | | | | | **4,621,056** (equal to the brief) |

## 2. E1/E2 reporting errata (read-only audit)

`REPORTING_ERRATA.md` and `errata/`:

- **New helper:** a corrected, versioned study-local helper, `src/multi-security-d1-pool-sd04/reporting.ts`
  (`msd1-occupancy@1.0.0`, `msd1-exits@1.0.0`). It has an explicit valid-index occupancy test and the exact
  `unconditional maximum hold` exit string.
- **Reconciliation:**
  - A04C: 896/896 rows reconciled; cap exits 896/896 agree.
  - SD03: 241/241 rows reconciled; AM2 occupancy exact; net-per-session rounding ≤ $1.72.
  - The old E2 regex matches 0 exit reasons.
- **Selection impact: none.** Both errata are reporting-only, so the study did not stop. No sealed record was
  amended.
- **CPU replays used: 0.**

## 3. Protocol (frozen before any evaluation)

- **Freeze record:** PROTOCOL.md 1.0.0 (sha256 `69983a643924d72f…`), frozen by `results/protocol-freeze.json`
  (`c9430f05…`; commit `e2f13d76`). Its code digest was `3d21400c…`, now `c75e7e0d…` after code amendment A1
  (test-only, §6).
- **Design:**
  - P0: a census of every configuration at every cutoff.
  - P1: a stratified robustness screen of 2 × 128 joint-neighbourhood draws. Strata:
    - S1, every single and pair;
    - S2, the top 5,000 per size 3–5;
    - S3, the most promising centre of every subset;
    - S4, plain-D1 protection;
    - S5, DE and EWA protection;
    - S6, a rescue sample of 500 per size;
    - S7, a uniform control sample of 500 per size.
  - P2: independent Q1–Q6 qualification, 394 requested per centre. The centres are:
    - a band-choice centre for every subset, with one runner-up at Plan A;
    - the global top 600;
    - at least 100 protected;
    - a 250-centre centre-profit promotion guard.
  - One selection per subset per cutoff (or an abstention), sealed and committed before the next door.
  - P3: causal fixed-subset chains over 2020–21, 2022–23 and 2024, with legacy and flat-start rows, mandatory CPU detail
    identity (cap 5,000 subjects) and slice diagnostics.
  - Roles: robust-profit, actual-profit, balanced and lower-drawdown, plus the Pareto set.
- **Topology:**
  - Every official job runs on a 5-symbol superset door. The accepted capability allows at most 5 symbols per pool door.
  - The 462 doors hold all 1,023 subsets (door assignment balanced on C24's bank sizes).
  - A superset identity gate: every 1-book census row must equal SD03's sealed centre.
  - Three rounds per door and cutoff: **5,544 official jobs** in the worst case.
- **Worst case (Plan A):** 32,475,807 requested, before the +1 % allowance and the pilot.
- **Accounting:** the ledger with a gate charge of 29 per session, unpaired jobs counted at their planned bound and a
  launch guard against the ceilings.
- **Pilot and sizing rule:** frozen in PROTOCOL.md §11.

## 4. The pilot (official GPU; throughput and correctness only)

### 4.1 Correctness

| Check | Result | Record |
|---|---|---|
| Negative checks before data access (0 or 6 books, duplicate, unknown, COPX, VGT, cooldown-free domain, unknown door, FULL door) | **9/9** | `results/pilot/pilot-negative.json` |
| Superset identity (1-book census rows on a 5-symbol door = SD03's sealed centres, net and marked DD) | **5/5 on D19, 5/5 on D24** | `pilot-D19.json`, `pilot-D24.json` |
| Determinism across jobs (fresh job on the cached dataset; 281 canonical record hashes) | **identical**, D19 and D24 | `pilot-D19-rerun.json`, `pilot-D24-rerun.json` |
| Interruption and resume | stop requested after 150 fresh evaluations → stopped at 192 (the 64-item call in flight finishes) | `pilot-D19-stop.json` (job `sd04-pilot-D19-stop-r2`) |
| Duplicate launch refused while the job is open | refused, `JOB_EXISTS` | idem |
| Resume | 89 fresh + 192 archive hits; all 281 hashes identical to pilot-D19 | idem |
| Official gate per session (7 sessions) | 17/17 checks each; parity mini-set 28/28 identical each; smoke OK; acceptance `76ff80fd…`, binary `3bdfc8bd…`, device `GPU-ae5f222c…` | `research/multi-security-d1-pool/results/gpu-attestations/sd04-pilot-*` |

**Incident I1** (AMENDMENTS AM1):

- **What happened:** the first interruption test (job `sd04-pilot-D19-stop`) submitted its 281 items as one call. That
  call fit one GPU batch, so the requested stop let it finish. The test failed closed ("the interruption test did not
  stop").
- **Fix:** code amendment A1 (test-only) splits the test into sequential calls of 64 under a new job name.
- **Cost:** the failed attempt's 310 requested evaluations and 12.8 s are counted.

### 4.2 Throughput (evaluations per second of fresh evaluations, one call per shape)

| Mode (books) | D19 (1,006 sessions) | D24 (2,264 sessions) |
|---|---:|---:|
| Nominal, 1 book (5 items, latency-bound) | 6 | 4 |
| Nominal, 2 books (25 items, latency-bound) | 22 | 18 |
| Nominal, 5 books (2,000 items) | 1,006 | 641 |
| P1 draws, 2 books (1,024) | 923 | 756 |
| P1 draws, 5 books (1,024) | 564 | 392 |
| P2, 2 books (786) | 621 | 508 |
| P2, 5 books (786) | 413 | 252 |
| Slice detail (4 detail runs) | — | 2.5 |
| Slice diagnostics, 5 books (128) | — | 66 |

**Per-job overhead** (job wall minus evaluation time; ledger):

| Process | D19 | D24 |
|---|---:|---:|
| Fresh process, first build | 11.8 s | 25.0 s |
| Fresh process, cached dataset | 11.46 s | 24.18 s |
| Of which: 5-symbol door parse in a fresh process (`analysis/door-timing.json`) | 4.70 s | 10.64 s |
| Second session in the same process (door memoized; job `sd04-pilot-D19-stop-r2`) | **6.31 s** | — |

**Pilot spend:**

- 7 official sessions (6 job names);
- 12,959 requested, of which 203 gate charges;
- 0.0387 GPU-job hours (139.4 s).

## 5. The sizing decision: STOP

`results/plan/sizing.json` (sha256 `425f0a180c918546…`), sealed 2026-12-12T16:10:18Z, applying PROTOCOL.md §11.3 as
frozen:

| Plan | Runner-ups | Slice-diagnostic draws | Requested | GPU-job hours | Fits ≤ 36 M AND ≤ 21.6 h |
|---|---:|---:|---:|---:|---|
| A | K = 1 | 256 | 32,813,525 | 114.8 | no |
| B | K = 0 | 256 | 31,185,154 | 113.3 | no |
| C | K = 0 | 128 | 31,165,762 | 113.2 | no |

**Where the time goes** (`analysis/options.json`, option O1, realistic model):

- **Evaluation:** ≈ 20.4 h at the measured batched rates. Of the 32.8 M requested, P1 is 22.9 M (70 %), the census
  4.6 M and P2 4.7 M.
- **Gates:** ≈ 16.5 h. There are 5,544 jobs at 6.3–13.5 s each, plus one 11-symbol door parse per round process.
- **Total:** ≈ 36.9 h (41.9 h with evaluation 25 % slower), well above the 24 h ceiling.

**Per cutoff** (realistic):

| Cutoff | Hours |
|---|---:|
| C19 | 6.7 |
| C21 | 8.3 |
| C23 | 10.4 |
| C24 | 11.1 |

**Two reasons the frozen rule gives 114.8 h rather than 36.9 h** (AMENDMENTS AM2 D-b):

1. It charges the census at the worst observed shape: the latency-bound 25-item two-book call, 0.045–0.057 s per
   evaluation, against 0.0010–0.0016 s in batched calls.
2. It charges per-job overheads measured in fresh processes, while `round` runs every door of a round in one process.

The STOP holds under either model. Per the brief, no silent reduction, ceiling increase or reserve spend was made.

## 6. Quantified options and recommendation

All options are in `NEXT.md` §2–§3 (`tools/multi-security-d1-pool/sd04/options.ts`). In brief:

- **Do not fit:** the frozen design (O1/O2), a reduced P1 quota (O3), a C24-full screen with a ≤ 4-security chain
  cohort (O7) and a full four-cutoff census (O9).
- **Fit the plan bound in the realistic model and at +25 %:**
  - **O4:** scope ≤ 4 at every cutoff; 19.4 M requested, 15.8 / 19.0 h.
  - **O5:** scope ≤ 3; 10.4 M, 7.9 / 9.6 h. It is the only option that also fits the unamended frozen rule.
  - **O6:** C24 full 1,023-subset screen plus a ≤ 3-security causal chain cohort; 15.8 M, 16.8 / 19.4 h.
  - **O8:** O4 plus the C24 census of the five-security tier, report-only; 20.4 M, 18.1 / 21.4 h.
- **Out of scope:** a ≥ 6-symbol pool-door GPU capability (E2) would restore the full design at ≈ 20.3 h (25.3 h at
  +25 %). It needs a separate capability and acceptance assignment.
- **Recommendation: O6.** Every composition, the five-security tier included, receives a qualified selection or an
  abstention at the decision cutoff. The 231 smaller subsets keep genuine causal chains.
- **A resumption needs the owner's approval** of the scope (AM3), an amended sizing rule (GO only with a 25 % margin)
  and a new freeze, with the chain, replay and analysis tools built and tested first.

## 7. Resources and operations

| Item | Value |
|---|---|
| Official requested evaluations | 12,959 of 40,000,000 (0.03 %); never reset |
| GPU-job hours | 0.0387 of 24 (0.16 %) |
| Official sessions | 7 (one at a time, systemd units `sd04-pilot`, `sd04-pilot2` in `msd1.slice`) |
| CPU replays (cap 5,000) | 0 |
| Engineering CPU | targeted tests (32), errata audit, door-timing (≈ 17 s of door parsing), options and listings (seconds) |
| Storage | SD04 cache 333 MB raw. The 6 pilot archives (48 MB) were zstd-compressed at close to ≈ 3.2 MB, verified and restore-tested (`storage/JOB_ACTIONS.jsonl`). Two superset datasets (286 MB, reproducible) are kept. Disk free 236 GiB (reserve 100 GiB, warning 120 GiB). |
| Running jobs / watchers | none |

## 8. Comparisons (brief §7)

- **Not possible:** SD04 produced no pool result.
- **References:**
  - N/original and N/emergency: $388,031.02 marked development net, same economics (an informed reference, not a
    validation benchmark);
  - SD03's best single-security C24 centre: DE, $187,294.

## 9. Disclosures

- **AM1 / I1 and code amendment A1** (§4.1).
- **AM2:**
  - D-a: the `sessions` field of the sizing record;
  - D-b: the conservatism of the frozen rule;
  - D-c: the campaign chain script, the CPU replay tool and the analysis tools were not built;
  - D-d: compression; superset datasets kept.
- **Diagnostics after the STOP:**
  - `door_timing.ts` re-opened the D19 and D24 symbol doors 8 times to time the parse (training data only, logged);
  - `options.ts` and `listings.ts` read no market data and no score.
- **Disclosure carried forward:** earlier folds were examined in SD03 and earlier assignments, so any future SD04
  evidence is conditional and discovery-informed.

## 10. Deliverables

- **Study documents:**
  - `SUMMARY.md`, `REPORT.md` (this file);
  - `RANKINGS.md`: no ranking; the 1,023-subset enumeration;
  - `POOL_BANKS.md`, `PROTOCOL.md`, `STANDARD_ADOPTION.json`, `RUN_COMMANDS.md`;
  - `VERIFY.md`, `DATA_BOUNDARY_AUDIT.md`, `REPORTING_ERRATA.md`, `AMENDMENTS.md`, `NEXT.md`.
- **Records:**
  - `results/`: the freeze, pilot records, sizing, amendment A1, ledger, door log and seals;
  - `analysis/`: options, door timing, subsets, pool banks;
  - `errata/`; `evidence/`; `storage/`.
- **Elsewhere:** the official attestations in `research/multi-security-d1-pool/results/gpu-attestations/`, and the
  study ROADMAP and owner-decision record `research/multi-security-d1-pool/ROADMAP.md`.
