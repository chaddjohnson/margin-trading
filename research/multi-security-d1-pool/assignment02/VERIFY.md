# MSD1-A02 — verification evidence

Everything below was run in this assignment on Apollo (2026-12-05, UTC) on the merged study branch. Exact commands are in
`RUN_COMMANDS.md`, and logs are under `evidence/` and `cache/logs/` (git-ignored, with copies of the key ones in `evidence/`).
No official evaluation, GPU job or validation access took place.

## 1. Integration

| Check | Result |
|---|---|
| Brief read in full | 89 lines, ends at §7 "No fabricated results." (stored as `brief/BRIEF.md`, sha256 `770cd43f…`) |
| Worktree | the main checkout `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`. It was clean apart from other studies' untracked folders, which were left untouched (`research/d1-downside-protection*`, `research/gpu-phase10`, `research/msft-d1-growth`, `research/qqq-multi-hour-feasibility`). Upstream `origin/research/multi-security-d1-pool` = HEAD `e96ec5ca`. No other worktree or job was disturbed (the two locked Strategy Lab release worktrees were not touched). |
| A01 identity before the merge | seals 242/242 (sha256 and mode 0444; a Python re-hash of `results/seals.jsonl`); `CHECKSUMS.sha256` 1,253/1,253 and `CHECKSUMS.external.sha256` 35/35 (`sha256sum -c`); code digest `6a72f7ac…` = the frozen digest |
| Fetch | `origin/main` = `b047017c` (unchanged from the brief); `feature/gpu-d1-pools-5` = `9e7dbc9b` |
| Merge | `git merge origin/main` → `79c8b170`, parents `e96ec5ca` and `b047017c`. 0 conflicts, 81 incoming commits. No file of `research/multi-security-d1-pool/`, `src/multi-security-d1-pool/` or `tools/multi-security-d1-pool/` changed. `main` changed none of the study's engine files (`src/vg-d1-growth-joint`, `src/vg-l0-risk-families`, `src/d1-risk-controls-rc2`, `src/app`, `src/vg-l0-risk-metrics`, `src/risk-envelope`, `src/multi-etf-allocator`, `src/research-standard`, `src/data-partition`). |
| A01 code digest after the merge | It differs from `6a72f7ac…` because `src/gpu-backend` (in A01's import closure) changed on `main`. A01 is complete and none of its stages reruns. A historical re-verification of A01 must run at its own commit `e96ec5ca` (repository practice), never by relaxing its guard. |

## 2. GPU Phase 12 (record, pin, binary, device, preflight)

See `GPU_READINESS.md` §1. Logs: `evidence/phase12/verify-acceptance.log.txt` (first run; binary SKIPPED),
`build-gb12.log.txt`, `verify-acceptance-with-binary.log.txt` (**VERIFIED, 19 PASS**) and `preflight-after-merge.txt`
(PASS). gb12 `0b5828e7…` equals the record and the preserved copy. The 70 gates were counted in
`research/gpu-phase12/results/logs/record/accept.log.txt` (70 PASS, 0 FAIL).

## 3. Data

| Check | Result |
|---|---|
| `src/data-partition/tests/datasets.test.ts` | **17/17 pass**, including "every recorded vintage …" (the A01 failure at line 501). The 2026-12-01 VGT/GDX vintages are now in `config/market-data/vintages.json` on `main`; the local files equal their last vintage. No data file was changed. |
| Study pins (`tools/multi-security-d1-pool/a02/data_check.py` → `evidence/data/data-pin-check.json`) | All seven canonical files are byte-identical to A01's records (size and sha256). All 28 door files (D19–D24) verify (size, sha256, last row before the cap) and are byte prefixes of today's canonical files. The 2026-10-23 prefix pins (`STANDARD_ADOPTION.json dataPins`) are byte prefixes (hash only). The split ledger is unchanged. |
| Vintage registry coverage | Only VGT and GDX are registered. COPX, ITB, DE, DIS and IYT are covered only by this study's own pins. Not a failure; listed in `NEXT.md` as a possible `main` follow-up. |

## 4. Read audit: no validation price access

- Every door this assignment opened is logged in `results/doors.jsonl`. They are all A01's D19–D24 byte prefixes, verified
  before parsing; the latest row of any of them is before 2025-01-01T05:00Z. D24 was opened for the baseline, the
  emulator verification and the manifest; D21/D23/D24 for the fold replays.
- `openDoorA02` refuses any door name other than D19–D24.
- `openPinnedPoolDoor` (one manifest proof) cut D24 prefixes from the canonical files, reading exactly the pinned bytes
  (`prefixFileOf`). The scratch copies were deleted afterwards.
- **Bytes after 2024-12-31 were read only to compute digests:** the data-pin check, the preflight's `dataPins`
  verification and the vintage test. No price or outcome after 2024-12-31 was parsed, computed or reported.
- The repository's full `npm test` reads whole data files of other studies' regression suites, as in every earlier study
  and A01 gate E7. Only pass/fail counts are recorded, and it feeds no decision of this study.
- **The study's data cutoff is 2024-12-31 (development).** The validation window 2025-01-01 → 2026-10-23 stays closed.

## 5. Disabled-mode baseline and the Phase 12 mapping (`results/baseline/baseline.json`)

For all 21 frozen candidates (exact sealed `cfg`; D24; CPU diagnostic replays):

- **Legacy path on the merged code:** the A01-format `trades/` and `signals/` CSV text is byte-identical to A01's sealed
  exports (21/21 each). Record net, DD and lots equal the sealed GPU centre.
- **One-book Phase 12 pool** (`D1:<SYM>`, emergency OFF):
  - funded lots and virtual trades equal the legacy path field for field (the book label excepted);
  - every decision is granted;
  - net, DD and lots equal the sealed centre;
  - BD and PL on both bases equal the sealed envelope (relative 1e-9);
  - two evaluations are identical.
- **Result: 21/21.**
- **Calendar:** the seven D24 doors have identical session dates and open and close instants (2,264 sessions).

## 6. Analyses, emulator and folds

| Check | Result |
|---|---|
| Trace loading | Every frozen candidate's decisions map 1:1 to its lots (instant, trade id and kind). No decision lies inside its own previous lot (`traceFromCsv`, fail closed). |
| Allocation emulator vs the CPU reference allocator (`results/complementarity/emulator-verification.json`) | **28/28 equal**: ordered funding decisions (book, trade, granted/refused, occupant) and funded lot identities. The set is all 21 pairs of primaries, plus the first k = 2…5 of the lexical order with the lexical and the reversed tie order. No pooled P&L was read or written. |
| Fold traces (`results/folds/folds.json`) | **21/21** then-selected fold primaries reproduce their sealed GPU slice records exactly: slice and whole-run net and DD, lots, and every lot's entry/exit dates, reason, net (relative 1e-9) and days. |
| Determinism | All A02 tools were rerun twice on the final code. Every CSV is byte-identical, and every JSON is identical apart from its time fields (`started`, `finished`, `generated`, `seconds`). |
| Manifest | 112 pools (21/35/35/21; categories 26/30/30/26); 112 distinct topology ids and door pins; every fixed primary domain has 0 genes and 1 candidate; 9,072 role configurations with 9,072 distinct candidate identities; 1,596 emergency-mask domains (all distinct, each with 0 genes and 1 candidate, supported with fractional shares and refused with whole shares). **Door proof:** `openPinnedPoolDoor` on COPX+DE+DIS+GDX+ITB gives the same `poolDoorPin` and identical arrays as the manifest's construction. Phase 12's `POOL_DOOR_PINS.json` equals MSD1's `DOOR_PINS.json` (7 symbols × 4 doors). |
| Readiness (`results/gpu-readiness/readiness.json`) | The documented adapter example exits 0. Six domain kinds (A03 fixed OFF 2- and 5-book, reversed tie, emergency masks on 1 and 5 books, A05-shaped search) are all within the record's capabilities and the compiled `SUPPORTED` mask. `poolCapabilityProblem` accepts 1–5 and refuses 0, 6 and 7. |
| Draft A03 adoption | `tools/multi-security-d1-pool/a02/draft_preflight.py create` instantiated the draft at a git-ignored scratch path. `npm run research-preflight` → **PASS** (scope continuation, standard 5.0.0, GPU acceptance ACCEPTED). The instance was then removed (`evidence/preflight-a03-draft.txt`). |

## 7. Tests and checks

| Suite | Command | Result |
|---|---|---|
| A02 focused tests (24) | `node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a02/tests/*.test.ts` | **24/24 pass**. They cover interval ordering and the closed boundary, tie order, no look-ahead (truncation invariance), double counting, censored lots, deterministic metrics, trace loading, the 112-pool manifest and categories, the 9,072 count, refusals of 0/6/7 books, duplicates, unknown tickers and invalid tie orders before evaluation, tie order as identity, and Phase 12 API merge regressions. |
| A01 study tests (20) | `node … --test src/multi-security-d1-pool/tests/*.test.ts` | **20/20 pass** on the merged code |
| Full project suite | `npm test` in unit `msd1a02-npmtest` (msd1.slice, PATH set) | **2,063 tests: 2,059 pass, 0 fail, 4 skipped.** That is main's 2,018 plus this branch's 45 (A01's suite and A02's 24); 5 min wall, 8.2 GB peak. Log `evidence/tests/npm-test.txt`. |
| Root type check | `npx tsc --noEmit -p tsconfig.json` | **0 errors**. Two errors in the first run came from an A02 test passing minimal trace objects; fixed by widening `groupCoverage`'s parameter type (no behaviour change; outputs rerun identical). |
| Lint of the new code | `npx eslint src/multi-security-d1-pool-a02 tools/multi-security-d1-pool/a02` | **0 errors, 0 warnings** after one unused-import fix and the formatter |
| Preflight | `--study research/multi-security-d1-pool`, `--study …/assignment02`, `--all` | PASS, PASS, exit 0 (36 studies PASS) |
| Entrypoint audit | part of `npm test` (`policy.test.ts`) | pass. The new `src/multi-security-d1-pool-a02/` has no search machinery. |
| Strategy Lab | `git diff b047017c HEAD -- apps/` | empty (no application file changed) |

**Environment versus regressions:** there was no failure. The one A01 environmental failure (the vintage test) is resolved
by the merge, not by any change of data or of another branch.

## 8. Limitations of the verification

- The emulator is verified on 28 predeclared pools (every pair plus k = 2…5 with two tie orders), not on all 112. Its
  rules are the allocator's (decisions before same-instant exits; grant only at the decision; refusals never feed back),
  and the unit tests cover the boundary cases.
- The GPU was used only by the acceptance verifier (device check and reproducible build). No GPU evaluation of any MSD1
  pool was run (no authorization). GPU applicability rests on Phase 12's accepted parity, which covers all seven symbols on
  D19–D24 (0 mismatches), and on the CPU-oracle equalities above.
