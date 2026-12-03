# VERIFY — MSD1-A01 tests, parity and integrity evidence

Every item below was run in this study unless it is marked "reused evidence". Exact commands are in `RUN_COMMANDS.md`.
Records are under `results/` and sealed 0444, with each seal in `results/seals.jsonl`.

## 1. Baseline and standard

| Check | Result |
|---|---|
| Base | `main` `ef0014bc` (Assignment 2 integration), optimization standard **5.0.0**. 5.0.0 is the registry's current version, and no branch carries a newer one: `git diff main <branch> -- docs/research` is empty for `research/msft-d1-growth`, `research/d1-downside-protection` and `research/qqq-multi-hour-feasibility`. |
| Research date range | R1 (`config/research/date-ranges.json`, unchanged). The study's validation end is 2026-10-23 (AD7); it was never opened. |
| Outcome-identity tooling | `src/research-outcome/identityJoin.ts` is on `main` (`a33c6ff1`). P9-MSFT's sealed-form lesson (its amendment A1; decision U4 "sealed-form outcome tests in templates") is **not** a standard or template requirement on `main`, because U4 awaits the user's decision. This study applies it on its own: `readSealed` decodes the store's non-finite markers. The unit test "SEALED FORM" runs every selection and candidate function on `sealedEvidence(...)`-form records (rows stripped, non-finite values encoded and decoded) and requires identical results. |
| Preflight | `npm run research-preflight -- --study research/multi-security-d1-pool` → **PASS** (standard 5.0.0, scope optimization; GPU acceptance ACCEPTED). Passed before the first stage and again at completion (`cache/final-checks/preflight.txt`). |
| GPU acceptance | Phase 9 record `9ebb33ce…` (`config/gpu-backend/acceptance.json`), binary `gb9` `36dcc251…`, RTX 5090 `GPU-ae5f222c…`, re-verified by E1. Every official job passed the live gate and wrote an attestation (`results/gpu-attestations/`). |

## 2. Engineering gates (sealed in `results/engineering/gates.json`, sha256 `d28dfb1f…`, before the freeze; code digest `6a72f7ac…`)

| Gate | Evidence | Result |
|---|---|---|
| E1 | acceptance verifier (20 checks), entrypoint audit | PASS: verified, 0 entrypoint problems |
| E2 | every symbol's D19/D21/D23/D24 door against the canonical formal development path (`openDevelopmentData`): hash of the parsed sessions, session counts 1,006 / 1,511 / 2,012 / 2,264, prefix-causal D19 ⊂ D21 ⊂ D23 ⊂ D24, splits, regular-session semantics | PASS, 28/28 doors equal. IYT's 4:1 split is applied in D24 only, as expected. 0 bars outside regular minutes. 18 early closes, all ending at 13:00. Sessions without a closing-print bar are disclosed (COPX 435, ITB 2, DE 476, DIS 1,056, IYT 155, VGT 3, GDX 1); they close at the last regular trade, the canonical rule. |
| E4 | CPU/GPU parity of every record field: detailed and compact records, trade-level lot rows, the risk envelope (PL, BD; marked and liquidation bases). Random and box-extreme arm-D configurations × base / a stress / a boundary / a 16-boundary series, **every symbol on D19 and D24** | PASS: **4,284 evaluations of 1,008 configurations (252 sixteen-boundary runs), 0 differing** |
| E5 | fixed-seed mini lane set on COPX D19 (broad D.A0, D.C1, D.D0 and a seeded D.B1 refinement lane, two-tier extension): graceful stop + resume, process SIGKILL mid-run + resume, GPU-server kill mid-run (fails closed) + resume, CPU reference | PASS (attempt `r2`): 0 differences on every path. Attempt 1 failed and is kept as `E5-determinism.attempt1-failed.json`: its timer fired after the child had already finished. The kill was made event-driven (on the first "island 1:" line) before any official stage. |
| E6 | per symbol: the disabled GDX-named slot and Growth are inert (24 configurations); causal access D19 → D21 → D23 → D24 (boundary equity and lots); accounting (Σ lots = net, net = realized + unrealized, principal ≤ $100,000; 96 runs) | PASS: 0 differing, 0 violations, all 7 symbols |
| E7 | study and reused-module suites; full `npm test`; root tsc; eslint of the study's code; `research-preflight --all`; `git diff main -- apps/` | PASS: suites 128/128. `npm test` 1,954 tests: 1,949 pass, **1 known environmental failure**, 4 skipped. tsc 0 errors, eslint 0 errors, preflight --all exit 0, apps diff empty. |
| E9 | pilot on D21 with BENCH seeds (never used by the study) | single DIS 2,180 requested/s; DIS + DE concurrently 2,749/s (× 1.26 ≥ 1.25) → two concurrent symbol jobs. VRAM 6.0 / 11.3 GB, cgroup peak 15.5 GB < 48 GB. |

The known E7 failure is `src/data-partition/tests/datasets.test.ts:501` ("every recorded vintage of a present canonical
file …"). The local VGT and GDX canonical files carry 2026-12-01 appends made on branch `research/d1-downside-protection`,
whose `config/market-data/vintages.json` entries are not on this branch. It is environmental and not caused by this study.
This study's doors are verified byte prefixes through 2024-12-31, so the appended bytes are never read. Fixing it would
change another branch's data configuration, so it is left for the user (`E7-tests.json knownFailureExplanation`).

## 3. CPU/GPU sealed-form outcome identity

- **Before the freeze (E4):** the GPU evaluator matched the canonical TypeScript engine bit-identically on every record
  field, for all seven symbols on D19 and D24 (§2). Trade identities, entry/exit instants, exit reasons, costs, interest,
  lot P&L and the risk envelope agreed exactly. Aggregate P&L was not the only comparison.
- **During the run:** every official job ran the gate's parity mini-set on its own door before evaluating.
- **After the freeze, for the frozen candidates themselves:**
  - `GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports` replayed all 21 frozen candidates (and the 2 references)
    on the canonical CPU engine on D24.
  - It re-marked each ledger from the raw minute bars (`src/vg-l0-risk-metrics`) and reconciled it **exactly** with the
    engine: every minute mark change, the DD and its instants, every lot net, MAE and best mark.
  - It cross-checked against the **sealed GPU qualification record**: net, marked DD and lot count equal, and BD and PL on
    both bases equal.
  - `results/diagnostics/exports.json`: `reconciliation.ok = true` for 21/21, `failed = 0`. The sealed record was read in
    its sealed form, decoded through the store's non-finite markers.
- **Sealed-form regression:** the unit test "SEALED FORM" (`src/multi-security-d1-pool/tests/study.test.ts`) runs
  `robustOrder`, `primaryOf`, `diagnosticOf`, `rolesOf` and `finalistsOf` on sealed-form evidence, with ±Infinity
  envelope values encoded as `"__Inf"`/`"__-Inf"`, and requires identical selections.

## 4. Leakage and date-range regression

- **No door after 2024-12-31.**
  - `doors.ts` defines only D19, D21, D23 and D24. The unit test "has no door after 2024-12-31" asserts it.
  - `results/doors.jsonl` lists only `<SYM>-D19…D24` across all openings, each with its purpose.
  - The validation window (2025-01-01 → 2026-10-23) was read only as timestamps, in the data audit's session count; no
    price was read.
- **Fold order:**
  - The guard (`doorGuard`, unit test "enforces the fold order for training and slices") refuses training on D21 before
    C19's selection exists, and so on.
  - The log confirms the order. Each door's first official opening followed the previous cutoff's selection commit:

    | Door | First official opening | Previous selection commit |
    |---|---|---|
    | D21 | 2026-12-02T19:49:54Z | C19 at 19:49:52Z, `03f0e77a` |
    | D23 | 21:36:01Z | C21 at 21:35:59Z, `3c5ac263` |
    | D24 | 23:43:23Z | C23 at 23:43:20Z, `1518cc29` |

  - Before the freeze, D21–D24 were opened only by engineering gates, for equality counts (unit test "engineering reads
    D21–D24 only before the freeze").
- **Pinned prefixes:** each door is a byte prefix of the canonical file, verified by size, sha256 and last row before
  parsing at every opening (`data/DOOR_PINS.json`). The 2026-10-23 prefix pins are in `STANDARD_ADOPTION.json dataPins`.
- **Seeds:** lane keys `<cutoff>/D/broad/<cell>/R<r>` never contain the symbol (unit test). No seed, range or lane uses a
  prior phenotype; there is no informed lane (AD8).

## 5. Data and action boundary handling

- **Exported ledgers** (`trades/ALL_TRADES.csv`, 680 lots across 23 candidate and reference runs):
  - Entries span 2016-10-04 → 2024-12-20. The last exit fill is 2024-12-30T14:31Z, and the last MAE instant is
    2024-12-30T16:25Z.
  - 5 lots are open at the window end and flagged `open_at_window_end_marked`: COPX P and A1, VGT P, A1 and A2. They are
    marked at the 2024-12-31 last regular price, and their exit cost is not charged.
  - The events trace's last instant is the 2024-12-31 close mark (21:00Z). No post-boundary price closes a trade.
- **Splits:**
  - IYT's 4:1 on 2024-03-07 is applied by the door, and its D24 hash equals the canonical path (E2).
  - No other symbol has a development-period split. The frozen expectation fails the door closed on any other event.
  - The independent Yahoo check confirms this (`DATA_AUDIT.json`).
- **Regular-session semantics:** extended-hours rows are never bars (E2: 0 bars outside regular minutes). Early closes end
  at 13:00 (18 per symbol).
- **Accounting identities:** net = realized + unrealized and Σ lot nets = net (E6; again in every export reconciliation).
  Interest is 11 % × days ÷ 365 per lot (`interest_usd` in `trades/`). Costs are 5 bps per side inside fills
  (`costs_usd`).

## 6. Deterministic rerun and recovery

- **E5** (§2): graceful stop, process kill and GPU-server kill all resume to identical results, equal to the CPU
  reference.
- **Official chain:** each stage writes its record once and refuses to rerun. `npm run msd1 -- verify` re-hashed **all 242
  seals: 242 ok, 0 failed** (at completion).
- **Export rerun:** `exports` was run twice, at 02:14Z and again after the report tables were built. All 70 CSV files in
  `trades/`, `annual/` and `signals/` were byte-identical, and `exports.json` was identical apart from its finish time.
- **Job archives:** compressed with zstd after each symbol-cutoff, then tested, restored and compared by sha256, with an
  SQLite quick_check (`storage/JOB_ACTIONS.jsonl`). They are local and git-ignored.

## 7. Test suites

| Suite | Command | Result |
|---|---|---|
| Study unit tests (20) | `node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool/tests/*.test.ts` | 20/20 pass: derived lane byte equality; policy; arm D only; seeds without the symbol; space; fitness 40/25/25 at equality; door guards; splits; budget; robust ordering; diagnostic; roles; alternates; SEALED FORM; chronological verdict; secondary $35k. Rerun at completion (`cache/final-checks/study-tests.txt`). |
| Reused-module suites | `chains/tests.sh` (E7) | 128/128 |
| Full project suite | `npm test` (E7) | 1,954 tests: 1,949 pass, 1 known environmental failure (§2), 4 skipped |
| Types / lint | `npx tsc --noEmit -p tsconfig.json`; `npx eslint src/multi-security-d1-pool tools/multi-security-d1-pool` | 0 errors in each, at E7 and at completion (eslint: 41 warnings, all style, 0 errors) |
| Preflight | `npm run research-preflight -- --study research/multi-security-d1-pool` / `--all` | PASS / exit 0 |

## 8. Limitations

- **Real GPU vs CPU coverage.** E4's parity covers random and box-extreme configurations of arm D on two doors per symbol.
  The frozen candidates' exact CPU reconciliation covers D24. Fold-slice subjects ran only on the GPU, as official; their
  parity rests on E4 and the per-job mini-sets.
- **One known environmental npm-test failure** (§2). It is outside the study and needs the user's decision about
  cross-branch data vintages.
- **The tail stress and the references are report-only diagnostics.** The tail stress is a daily stress path that ignores
  the stops; the references are N/original's books with another selection history.
- **"Converged by the frozen rules" is local stopping, not a global optimum.** Deterministic reproducibility is evidenced by
  E5, the seals and the export rerun. No full re-execution of the 8-hour chain was performed. The chain is idempotent, and
  a rerun would refuse sealed stages.
