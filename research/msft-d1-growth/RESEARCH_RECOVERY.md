# RESEARCH_RECOVERY — Priority 9: MSFT D1 + Growth, comprehensive GPU research (P9-MSFT)

## Top screen

- **Updated:** 2026-11-30T05:41Z (clock, UTC). **Status: COMPLETE.** Research only: **no trading strategy was automatically adopted or
  deployed**; nothing was traded, merged into `main` (untouched at `ef0014bc`) or combined with another security.
- **Outcome (sealed `results/outcome.json` `ebc48c2ea97dde6f4083a7cbb4fa0889228559176dda220e62ec10c8c3cefd83`, commit
  `b7bbf3db`): NO QUALIFYING MSFT CANDIDATE.** All five sequential procedures are unsupported (`results/sequential.json`
  `a22242d6…`). J `rc2-e3599483f1a18904` and S `rc2-790d70a8d5a2cae1` are development-qualified without chronological
  support, and not recommended (REPORT.md §4).
- **All stages complete:** C19, C21, C23, C24 (`CHAIN COMPLETE` 2026-11-30T05:24:38Z); diagnostics (`DIAG COMPLETE`
  05:18:43Z); reconciliation 473/473 and mutations 20/20; reports; the handoff ZIP. Seals verified (145 ok); preflight
  PASS; `git diff main HEAD -- apps/` empty.
- **Running processes:** none (no `msft9*` unit active).
- **Deliverables:** the top-level reports listed in `READ_FIRST.md` (reading order); `FROZEN_SELECTION.json`
  `190a8b62a4fe6d9b14ab0d025338417cd4b8a36ee00285c4f84eca52d071bacb`; amendment A1 `results/amendments/A1.json`
  `686ab9cd90f5d9e3da4b5803b842cc113fe3422830f332aee1c8a9b47234390a`.
- **Handoff ZIP:** `research/msft-d1-growth/bundle/msft-d1-growth-handoff.zip` (with `bundle/SHA256.txt`) and the host
  copy `~/.local/share/margin-trading-gpu/handoffs/msft-d1-growth-handoff.zip` (with `.sha256`). It is built by
  `tools/msft-d1-growth/bundle.sh` from the remote-verified commit that carries this COMPLETE checkpoint (named in its
  `IDENTITY.txt`). Its sha256 and the commit that adds `bundle/` are recorded in "Handoff record" below.
- **Follow-up gate (the user's decisions, `DECISION_REGISTER.md` §U):** U1 accept the outcome (recommended); U2 no §1.8
  override (recommended); U3 an optional separate study of fixed transfer phenotypes on MSFT; U4 sealed-form outcome tests
  in templates; U5 the additional-stocks/ETFs study (not started); U6 archive retention (29.18 GB); U7 any docs-only status
  note on `main`.
- **Do not rerun anything:** every official stage is sealed, and **FULL must never be reopened**
  (`results/validation/validation.json` exists).

## Final-day log (2026-11-30; the top screen as it evolved during C24 and the post-outcome work)

- **Updated:** 2026-11-30T05:39Z (clock, UTC; earlier updates 05:25Z, 05:18Z, 05:11Z and 2026-11-29T22:27Z; revision `f79a8b83` said 22:24Z, an estimate written without reading the clock — it was committed at 22:20:49Z). **Status: INCOMPLETE** — protocol FROZEN 2026-11-28T09:31:30Z (commit `2799dc78`);
  **C19 COMPLETE** (commits `e84cced1` → `4b99360f`), **C21 COMPLETE** (last chain commit `5b29318e`), **C23 COMPLETE**
  (2026-11-29T16:07:38Z → 22:19:28Z, last chain commit `7e5c2a2d`; the sealed sequential verdicts `results/sequential.json`
  `a22242d6…` were committed `d4117aed` before D24 training opens: **all five chronological procedures are unsupported**);
  the diagnostics tool's D19 engineering test PASSED 2026-11-29T16:06:51Z (non-official; `ec543753`).
  **C24 chain STOPPED (fail-fast) at `freeze-selection`**, 2026-11-30T05:07:48Z (unit `msft9-chain-C24`, harness task
  `bi64q88vn`, unit exit 1, log `cache/logs/chain-C24.log`). Every C24 search, qualification and selection stage completed and
  is committed (last chain commit `b62322a3`, `results/selection/C24.json`). `freeze-selection` crashed before sealing anything:
  `TypeError: Cannot read properties of undefined (reading 'map')` at `src/msft-d1-growth/outcome.ts:77` (`sufficiencyOf`).
  `finalistsOf` passes the SEALED selection subjects, whose `risk.rows` are stripped by `sealedEvidence` (`qualify.ts:296`; only
  `rowsKept` is kept); the per-lot rows that ES2's entry years need live in `cache/lot-rows/C24-<arm>-<stage>.json` (written by
  the same official qualification jobs). The unit tests built evidence WITH rows, so E7 never exercised the sealed path.
  **The FULL door was NOT opened** (no MSFT FULL entry in `results/doors.jsonl`; no `FROZEN_SELECTION.json`, FULL authorization
  or validation exists). A report-only cross-check (2026-11-30T05:10Z) found every C24 finalist's cached rows equal to its sealed
  evidence on every exact field (row count = rowsKept = lots, per-family lots, losing lots, worst realized, worst MAE, MAE by
  book, the open lot; Σ net within $0.01).
  **Plan (PROTOCOL.md §18 code amendment A1, a defect fix changing no rule):** `outcome.ts` joins each finalist's cached rows by
  label in `qStagesOfArm` order, fails closed unless they equal the sealed evidence on those fields, embeds the rows and their
  source file sha256 in the finalist (so FROZEN_SELECTION.json pins them), and `sufficiencyOf` refuses evidence without rows; new
  tests; commit; `npm run msft9 -- code-amendment --id A1 --why …` seals `results/amendments/A1.json` (digest chained from the
  frozen `e014f8db…`); `AMENDMENTS.md` A1; commit; relaunch the same C24 chain command (idempotent: it skips sealed stages and
  resumes at freeze-selection). The reconciler (`tools/`, non-official) reads the embedded rows.
  **Done 2026-11-30T05:14Z:** fix `483acb8d` (study tests 44/44, root tsc 0 errors, eslint 0 errors; a non-official dry run of
  `finalistsOf('C24')` gave all 19 finalists with rows and sources), A1 sealed and committed `3571e28a`; seals verified (141 ok).
  **C24 chain relaunched** 2026-11-30T05:15:32Z as unit `msft9-chain-C24b` (harness task `bfccyo16h`, log
  `cache/logs/chain-C24b.log`; the first log `chain-C24.log` is kept): freeze-selection 05:15:33Z → `2e983d14`
  (`FROZEN_SELECTION.json` `190a8b62a4fe6d9b…`), authorize-full → `6755fefa` (`results/doors/FULL-authorization.json`
  `dfcafda1093751fc…`), **validation on FULL once** (door opened 05:15:41Z) → `cd74600e` (`results/validation/validation.json`
  `27bb2076bda14f77…`), outcome 05:16:13Z → `b7bbf3db` (`results/outcome.json` `ebc48c2ea97dde6f…`). C24 selection
  `results/selection/C24.json` `173d9b5e116f32af…`. **OUTCOME: NO QUALIFYING MSFT CANDIDATE**; development-qualified without
  chronological support (a ∧ ¬b ∧ c, ES met): J `C24/J/refine/J.D1.h0.s1/R104#1 profit` (`rc2-e3599483f1a18904`) and S
  `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` (`rc2-790d70a8d5a2cae1`). **C24 COMPLETE: `CHAIN COMPLETE` 2026-11-30T05:24:38Z**, unit
  exit 0. The zstd commit `bf0caedd` also carries the door-log lines the diagnostics appended. Seals verified: 145 ok, 0 failed.
  Storage: 73 archives, 447.04 GB → 29.18 GB, no original left. 310 GB free. `git diff main HEAD -- apps/` is empty.
  **Post-outcome (report-only):** dividends fetched 2026-11-30T05:17:06Z →
  `cache/independent/yahoo-MSFT-dividends-2016-2026.json` sha256 `546dd901ff6fdf91…` (17,396 bytes; 43 ex-dates 2016-02-16 →
  2026-08-20, no split; $6.13/share in 2025-01-01 → 2026-10-30); **diagnostics running** since 2026-11-30T05:17:25Z (unit
  `msft9-diag`, harness task `b1sqbyzsk`, log `cache/logs/diag.log`): **DIAG COMPLETE** 2026-11-30T05:18:43Z, exit 0
  (`reports/diagnostics/`). **Reconciliation:** `tools/msft-d1-growth/reconcile.py` 473/473 checks. The 19 finalists' rows
  were read from the cache and checked against the embedded copies and their source sha256. **Mutations:**
  `reconcile-mutations.py` 20/20. Two report-only tool defects were fixed after the first run and before any report
  relied on them (to disclose):
  - the reconciler crashed instead of failing the named check on a null validation;
  - the forged-lot-count case required the aggregate `d` flag to flip, but ES3 already failed for that primary. It now
    requires the per-flag ES1–ES3 check.
  Two A1 cases were added: forged embedded rows and a forged cache file.
  **Generated:** `analyze.ts`, `tables-md.ts`, `arm-reports.ts` (narratives pending), `gpu-jobs.py` (73 jobs, 1,168/1,168
  attestation checks, 1,314/1,314 parity, 111,547,331 GPU evaluations, CPU-scored 0) and `search-report.py`.
  **Corrections to the drafts:** CHRONOLOGICAL_VALIDATION said 9 of 15 fold slices breach; the sealed slices show **8**.
  Only 5 of 14 C24 role holders pass V1–V3. Both are fixed.

- **Brief:** `brief/BRIEF.md` (256 lines, 28,460 bytes, sha256 `562e12eb3ab85ae1013bcda139cc7329e42ad80508bc9b1957f38ae116e6aad5`,
  read in full to its final line 2026-11-28T08:20Z). It authorizes implementation and the full optimization after the
  data, protocol-freeze and CPU/GPU gates; commit and push of the research branch; no trading, broker, deployment,
  adoption, merge into `main`, combination with any other security, or start of the additional-stocks study.
- **Protocol:** `PROTOCOL.md` P9-MSFT 1.0.0 sha256 `a0ff207e246a263898804aa56861a03c0be637c11164840478ee1acdfcf184d4`; freeze record `results/protocol-freeze.json` `1c64559a4be976a9e0bffdb7f934d63ac1d8bca1c2a5029678e231b024d03aa7`; code digest `e014f8db…` frozen; **amendment A1** (code, 2026-11-30T05:14:42Z: digest → `e72340eacf1f1f9a…`, sealed `results/amendments/A1.json` `686ab9cd90f5d9e3…`, fix commit `483acb8d`; `AMENDMENTS.md` A1).
- **Next step:** none; the study is COMPLETE. Every further step is the user's decision (top screen, follow-up gate).

## Environment

- Main checkout `/home/chad/projects/margin-trading`, branch **`research/msft-d1-growth`** created from `main` at
  `ef0014bc` (the Assignment 2 integration: standard 5.0.0, GPU Phase 9 ACCEPTED, the TSLA identity fix, GDX and TSLA
  study code all on `main`). No extra worktree (the locked Strategy Lab release worktree is untouched).
- Node 24.21.0 (fnm), every evaluating process `node --no-maglev`. npm scripts `msft9`, `msft9-eng`, `msft9-diag`.
- GPU acceptance `config/gpu-backend/acceptance.json` sha256 `9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`
  (GPU Phase 9; binary `research/gpu-phase9/build/gb9` `36dcc251…`; RTX 5090 `GPU-ae5f222c…`); out-of-band pin
  `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json` equal.
  `tools/gpu-backend/verify-acceptance.sh --rebuild --device --expect-record-sha256 9ebb33ce…` **VERIFIED** 2026-11-28T08:22Z
  (19 PASS; log `cache/logs/verify-acceptance-p0.log`).
- Standard `docs/research/OPTIMIZATION_STANDARD.md` **5.0.0** sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`,
  read in full 2026-11-28T08:20Z; research date range R1 (development 2016-01-04 → 2024-12-31, validation 2025-01-01 → 2026-10-30).
- Free disk 348 GB at start (2026-11-28T08:20Z).

## Phase 0 — lineage (done)

- TSLA (`research/tsla-d1-growth/`, NO QUALIFYING TSLA CANDIDATE) and GDX (`research/gdx-d1-growth/`, NO QUALIFYING GDX
  CANDIDATE) are complete and on `main`; never edited here.
- Identity join `src/research-outcome/identityJoin.ts` is on `main` (cherry-pick `aca31b5f` via GDX, and the TSLA fix
  `70f8bdf1` merged by A2 `efd7454b`): **not cherry-picked again**.
- Code base: `src/msft-d1-growth/` copied from `src/tsla-d1-growth/` (the no-incumbent design; collision-free rename
  TSLA→MSFT; the engine's slot names GDX/VGT untouched), with P8-GDX's doors (central split ledger) and a rewritten
  `outcome.ts` (identity join by (arm, id), fail closed; evidence-sufficiency condition (d) ES1–ES3). Tools
  `tools/msft-d1-growth/` from TSLA's (data tool from GDX's). Search lane re-derived (`search.ts` sha256 `2f812203…`).

## Phase 1 — data (done; blocking prerequisite satisfied)

- Download 2026-11-28T08:23:45Z → 08:26:58Z: `( set -a; . ./.env; set +a; OUTPUT_DIR=data scripts/download.sh MSFT 2016-01-04 2026-10-30 )`
  (162 requests; log `cache/logs/download.log`, no secret text), then `npm run datasets -- import MSFT --dry-run`,
  `… import MSFT --keep-source`, `… verify MSFT` (VERIFIED); staging `data/MSFT.csv` removed after sha256 equality.
- Canonical `data/MSFT/data.csv`: 1,619,189 rows, 90,939,174 bytes, sha256 `b2d79f9425e9f79eb3f59584a3bdfc3b7f797124f247399b759f2aab1a98be91`,
  2016-01-04T09:00Z → 2026-10-30T23:59Z (= the R1 byte-prefix pin through 2026-10-30; `npm run datasets -- prefix MSFT --through 2026-10-30`).
  Import report `data/MSFT/dataset-report.json` `62630ce3…`.
- Doors `data/DOOR_PINS.json` `7deac6d79b56b2db4e331e45c1ab687a0b7f698ea196f7dc10e54fa40ed75f7f`: D19 1,006 / D21 1,511 /
  D23 2,012 / D24 2,264 / FULL 2,723 sessions (door files in git-ignored `cache/doors/`).
- Audit `MSFT_DATA_AUDIT.json` `74e087e7…`: 2,723/2,723 sessions, 0 missing/extra; early closes 18/18 + 3/3; missing
  regular minutes 115 dev (0.01 %), 0 validation; 6 intra-session gaps ≥ 5 min (2016-02-02, 2016-02-22 — source-wide,
  same minutes in TSLA's file — and the four March 2020 market-wide halts); 0 duplicates / out-of-order / inconsistent;
  0 minute outliers; 558,391 extended-hours rows (kept, never a bar); no split (central ledger `e5bde427…` 0 MSFT events;
  0 split-sized raw gaps; Yahoo's 9 splits all ≤ 2003-02-18); 36 dividends 2016–2024 ($19.47/share; price-only
  convention); closes within 1.42 % of Yahoo (2020-03-18 closing-print proxy; p99 0.19 %). No blocker.
- Independent Yahoo series `cache/independent/yahoo-MSFT-daily-1986-2024.json` `898346b3…` (fetched 2026-11-28; through
  2024-12-31 only). Suitability (D24 only) `reports/data/SUITABILITY.json` `9cd3d641…`.

## Design decisions so far (to be frozen in PROTOCOL.md)

- Budget (`budget.ts`): P8-GDX × 4/3, Growth base × 2 → D 8, G 24, J 8, refine 8, S R_S(F) = max(8, ⌈320/(6F)⌉) = 54/27/18;
  rounds ≤ 4 at 2 %; island caps 16; hard ceiling 250 M requested.
- Evidence sufficiency (d) ES1–ES3 (≥ 10 lots, ≥ 3 per family for C/J/S; ≥ 5 episodes and ≥ 4 entry years; top episode
  ≤ 50 % of net): binding on the candidate determination only; departure DP1 from standard §2.6 citing brief Phase 3 item 7.
- External controls: New L0's and N/original's VGT books projected unchanged onto MSFT (arms D, G, J; never members).
- No informed lane (no MSFT incumbent). No total-portfolio stage (brief Phase 2: not in this study).

## Engineering gates (pre-freeze; `results/engineering/`)

| Gate | Status | Evidence |
|---|---|---|
| E1 | PASS 08:45Z | verify-acceptance VERIFIED (9ebb33ce…), entrypoint audit clean |
| E2 | PASS | 5 doors = partition path; causal prefixes; no split; regular-session semantics (0 bars outside, 2,723 closing prints, 21 early closes at 13:00) |
| E3 | PASS | New L0 / N/original GPU = CPU = sealed on D24 and FULL (own VGT/GDX data) |
| E4 | PASS 08:51Z | 0 / 2,852 record comparisons differ on each of D19, D21, D23, D24 (576 configs, 72 cells, box extremes included) |
| E5 | PASS 08:57Z | graceful stop/resume, process SIGKILL resume, server SIGKILL (fails closed, exit 1) resume, CPU: 0 differences |
| E6 | PASS 08:58Z | single-family 48/48, inert slot 48/48, causal 136 × 3 doors, accounting: 0 differ |
| E9 pilot | PASS 09:17Z | D21, BENCH keys: 1,168,221 requested in 1,140 s (1,025/s); per broad lane D 13,910 / G 14,660 / J 16,546; refine 30,766; all *triggers not met*; cgroup peak 9.5 GB. Summary step re-run (no evaluation) after fixing its planning arithmetic, which had used P6-TSLA's lane counts: ≈ 100.2 M requested before rounds/qualification |
| E7 | PASS 09:30Z | 182 / 182 (study 40 incl. the identity join, TSLA regression and ES1–ES3; reused suites; policy tests) |
| E8 | PASS 09:30Z | npm test 1,974 / 1,970 pass / 0 fail / 4 skip; root tsc 0; eslint 0 errors; preflight-all 33 PASS; Strategy Lab portfolio parity, typecheck, lint, Vitest, build; e2e 83/83 first attempt; state fingerprint unchanged |
| gates.json | sealed 09:31Z | `58d8f0f600b5155c6c9913e24812628d1ffdc7134048a6e0f23d1e22be9b58a5` (commit `90a42bdd`) |
| Adoption | written 09:17:53Z | `STANDARD_ADOPTION.json` (protocol sha256 `a0ff207e…` at writing); preflight PASS |

## Official chain (stage table; resume semantics)

The chain (`chains/chain.sh <cutoff>`) is idempotent: a stage whose sealed record exists is skipped; a stage whose job exists
without a record resumes (`--resume`: the official gate runs again and the job replays from its archive); each sealed block is
committed by the chain itself (results paths only). Never run git commands that take the index lock while it runs (use
`git --no-optional-locks` for reads).

| Cutoff | Status | Launch / log | Notes |
|---|---|---|---|
| C19 | **complete** 09:32:15Z → 13:18:25Z (unit runtime 3 h 46 min; cgroup memory peak 40.9 GB incl. page cache, swap 0) | `msft9-chain-C19`, `cache/logs/chain-C19.log`; harness task `b1hpnccna` (exit 0) | 24,490,478 requested in the eight search jobs (D 3.75 M, G 3.90 M, J 10.69 M, S 6.15 M); replicate round 1 did not fire in any arm (*triggers not met*); selection `results/selection/C19.json` `1e82edfea0d673cb3dc58e55dbc7130f2d54c05cea40841ab245c8a0fe0ab0a8` (C19-D `12bfffee…`, -G `f49fc962…`, -C `17726797…`, -J `6f8cceee…`, -S `e42d2e8a…`; frozen D1 `7abc2028…`); slice 2020–21 `results/slices/C19.json` `95a5e9f73c2bc6e8967b20bc15e1bd4c5d7c96c481908f987868e09c2e0e139a`; 18 job archives zstd-compressed and verified (`4b99360f`). Primaries: D `D.D1/R104#1` (dev net $134,721, 8 lots), G `G.h1.s1/R104#1` ($146,413, 4 lots), C `DF1×GF1` ($139,893), J `J.A0.h2.s0/R104#1` ($151,803, 3 lots), S `S.C19F1.h1.s0/R108#1` ($156,339, 12 lots); 2020–21 slice nets D +$19,779, G −$2,995, C +$3,955, J +$89,479, S +$39,674 (report-only fold evidence) |
| C21 | **complete** 13:19:54Z → 18:16:25Z (unit runtime 4 h 56 min; cgroup memory peak 41.4 GB incl. page cache, swap 0; `msft9.slice` memory.events high 111, max 0, oom 0 — reclaim throttling at MemoryHigh, no kill) | `msft9-chain-C21`, `cache/logs/chain-C21.log`; harness task `bh5azlia1` (exit 0; its completion notice reached the session only at 2026-11-29T16:06Z, so the next step started then) | 25,226,991 requested in the eight search jobs (D 3.69 M, G 3.95 M, J 11.62 M, S 5.96 M); replicate round 1 did not fire in any arm; selection `results/selection/C21.json` `507a2415a61383fb9b8ce483dd11d9d559edfbfc2d4195f5c3448ca3cc0a573d` (C21-D `7ea4fa4a…`, -G `21df5c0f…`, -C `5bc29993…`, -J `04b26999…`, -S `01a7598f…`; frozen D1 `2aa9a997…`); slice 2022–23 `results/slices/C21.json` `5335ccf5df633933f0ec4766fa73a09abf96cc3897fd1f902248ade0b9adfcba`; archives zstd-compressed and verified (`5b29318e`). Primaries: D `D.C1/R108#1` (dev net $198,079, 38 lots), G `G.h0.s0/R105#1` ($231,083, 4 lots), C `DF3×GF1` ($187,654, 12 lots), J `J.C0.h0.s0/R104#1` ($241,123, 4 lots), S `S.C21F3.h2.s0/R104#1` ($233,066, 8 lots); 2022–23 slice nets D −$50,778, G −$1,688, C −$31,719, J +$1,690, S −$52,205 (report-only fold evidence) |
| C23 | **complete** 16:07:38Z → 22:19:28Z (unit runtime 6 h 12 min; unit memory peak 43.5 GB incl. page cache, swap 0; `msft9.slice` memory.events high 374 cumulative (111 after C21), max 0, oom 0 — reclaim throttling at MemoryHigh, no kill; free disk 320 GB after) | `msft9-chain-C23`, `cache/logs/chain-C23.log`; harness task `bikneh3gy` (exit 0) | 27,860,549 requested in the eight search jobs (D 3.84 M, G 4.01 M, J 11.92 M, S 8.09 M; 77,578,018 over C19–C23); replicate round 1 did not fire in any arm; selection `results/selection/C23.json` `f642c88a0d14787274595d3896ae7617ac6cab0a6e4eff2075aca276694f78ad` (C23-D `79a986a2…`, -G `d36760a6…`, -C `2d2c94f5…`, -J `efbc805e…`, -S `d0a4c3b3…`; frozen D1 `bcc0379e…`); slice 2024 `results/slices/C23.json` `ee1ab107946b2413d0833e6c99804a830c79f7a16961e31e4489ed0462f2e11b` (`3e288886`); **sequential verdicts** `results/sequential.json` `a22242d63650479dbf65b9db3a41a51000f330471a349e1bb4c01e23cdfce809` (`d4117aed`); archives zstd-compressed and verified (`7e5c2a2d`). Primaries: D `D.B1/R102#1` (dev net $159,151, 7 lots), G `G.h2.s1/R103#1` ($216,083, 12 lots), C `DF1×GF3` ($242,384, 10 lots), J `J.D0.h1.s1/R102#1` ($249,789, 23 lots), S `S.C23F1.h2.s0/R101#1` ($271,256, 9 lots); 2024 slice nets D +$5,003, G +$7,374, C +$5,003, J −$1,221, S +$5,003. **Chained 2020–2024 (switch charges included): D −$26,145 / DD $76,766; G +$2,542 / $74,057; C −$22,911 / $84,784; J +$89,749 / $56,076; S −$7,727 / $85,176 — every procedure unsupported (DD > $35,000; D, C, S also net ≤ 0), so criterion (b) fails for every primary and no research candidate is possible; C24 still runs in full (selection, validation once, outcome) as frozen** |
| C24 | **complete**. First run 2026-11-29T22:20:57Z → 2026-11-30T05:07:48Z: every search, qualification and selection sealed and committed (last `b62322a3`), then **stopped fail-fast at `freeze-selection`** (the A1 defect; nothing sealed, no door opened). Relaunch 05:15:32Z → 05:24:38Z `CHAIN COMPLETE` (unit runtime 9 min 7 s; memory peak 43 GB, swap 0) | `msft9-chain-C24` (`cache/logs/chain-C24.log`, harness `bi64q88vn`, exit 1); `msft9-chain-C24b` (`cache/logs/chain-C24b.log`, harness `bfccyo16h`, exit 0) | 28,197,806 requested in the search jobs; replicate round 1 fired for D (R109), round 2 did not; `FROZEN_SELECTION.json` `190a8b62…` (`2e983d14`) → FULL authorization `dfcafda1…` (`6755fefa`) → validation `27bb2076…` (`cd74600e`, FULL opened once 05:15:41Z) → outcome `ebc48c2e…` (`b7bbf3db`) → zstd (`bf0caedd`). **Never rerun; FULL is never reopened** |

## Phases 6–8 plan (after C24's `CHAIN COMPLETE`; all from the repository root; report-only — never writes a sealed record)

Scratch directory below = `/tmp/claude-1000/-home-chad-projects-margin-trading/13cad65d-4be1-4806-a8e3-f4da422252e0/scratchpad`
(session-specific; any empty directory works). Each step is recorded in `RUN_COMMANDS.md` when executed.

1. Verify the C24 records (selection C24, `FROZEN_SELECTION.json`, FULL authorization, `results/validation/validation.json`,
   `results/outcome.json`), hash them, update this checkpoint, commit it (no chain running).
2. Post-validation dividends (report-only, for the buy-and-hold/dividend view; generic client name):
   `P1=$(date -u -d 2016-01-01 +%s); P2=$(date -u -d 2026-11-01 +%s); curl -sS -m 60 -A "Mozilla/5.0" -o research/msft-d1-growth/cache/independent/yahoo-MSFT-dividends-2016-2026.json "https://query1.finance.yahoo.com/v8/finance/chart/MSFT?period1=$P1&period2=$P2&interval=1mo&events=div%7Csplit"`
3. Diagnostics, contained: `tools/msft-d1-growth/launch.sh msft9-diag $PWD/research/msft-d1-growth/cache/logs/diag.log --wait -- /bin/bash $PWD/tools/msft-d1-growth/diag.sh`
4. `python3 -I tools/msft-d1-growth/reconcile.py` then `python3 -I tools/msft-d1-growth/reconcile-mutations.py <scratch dir>/recon-mut`
5. `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/msft-d1-growth/analyze.ts`;
   `node --no-maglev --experimental-transform-types tools/msft-d1-growth/tables-md.ts`; write `reports/narrative/{D,G,C,J,S}.md`,
   then `node --no-maglev --experimental-transform-types tools/msft-d1-growth/arm-reports.ts`; `python3 -I tools/msft-d1-growth/gpu-jobs.py`;
   `python3 -I tools/msft-d1-growth/search-report.py`; write `reports/narrative/FINAL.md`, `RECON.md`, then `python3 -I tools/msft-d1-growth/final-md.py`.
6. Hand-written reports: READ_FIRST, REPORT, COMPARISON, DECISION_REGISTER (R and U), CHRONOLOGICAL_VALIDATION,
   ROBUSTNESS_AND_RISK, GPU_PARITY_AND_ACCEPTANCE (from `reports/narrative/GPU_GATES.md` + totals + negative/tamper
   evidence); `python3 -I tools/msft-d1-growth/storage-report.py` (STORAGE_PRESERVATION_REPORT.md); extend RUN_COMMANDS.md.
7. `GPU_POLICY_PURPOSE=official-optimization npm run msft9 -- verify`; re-check `git diff main HEAD -- apps/` is empty (GPU report §6 says so); commit; push unsandboxed with retries
   (`git push origin research/msft-d1-growth`); `git ls-remote origin research/msft-d1-growth` must equal HEAD.
8. `tools/msft-d1-growth/bundle.sh <scratch dir>/bundle <verified HEAD>`; commit `bundle/` + verification note; push; verify;
   final checkpoint COMPLETE.

## Report tooling and reports (post-outcome; report-only)

- Tools (`tools/msft-d1-growth/`): `analyze.ts`, `tables-md.ts`, `arm-reports.ts` (narrative + generated sections A–I),
  `gpu-jobs.py`, `search-report.py`, `final-md.py`, `storage-report.py`, `reconcile.py`, `reconcile-mutations.py`, `diag.sh`
  and `bundle.sh`. The narratives are in `reports/narrative/{D,G,C,J,S,SEARCH,FINAL,RECON,GPU_GATES}.md`.
- Hand-written: `READ_FIRST.md`, `REPORT.md` (go/no-go in §4), `COMPARISON.md`, `ROBUSTNESS_AND_RISK.md`,
  `CHRONOLOGICAL_VALIDATION.md`, `GPU_PARITY_AND_ACCEPTANCE.md` (from `GPU_GATES.md` plus §4 and §7),
  `DECISION_REGISTER.md` (A, A′, R, U) and `RUN_COMMANDS.md` (Phases 6–8 appended).
- Every figure in them was checked against the sealed records. Two draft errors were found and fixed: 9 → 8 breached fold
  slices, and 11 → 5 role holders passing V1–V3 (DECISION_REGISTER R7).
- The C19-era dry-run tables were overwritten by the post-outcome regeneration. Nothing cites them.

## Guards

- No official evaluation before the freeze. FULL is read before the freeze only for data-integrity counts (done: audit).
- Never edit `src/tsla-d1-growth/`, `src/gdx-d1-growth/` or any other study's records.
- `.env` credentials: read only by the download subshell; never print.

## Handoff record

- **ZIP:** `research/msft-d1-growth/bundle/msft-d1-growth-handoff.zip`, sha256
  **`888e12cc3df67043d09b3aa21d8d980eecf5cc5bef851fff968372285883717c`**, 5,033,408 bytes, 841 entries, 704 checksummed files.
  - Built 2026-11-30T05:41Z by `tools/msft-d1-growth/bundle.sh` from the remote-verified commit `700ea266` (this COMPLETE
    checkpoint; `IDENTITY.txt`).
  - Verification: `zip -T` OK, every checksum OK after extraction, the secrets/personal-data scan clean, and no database,
    archive, binary or market-data file.
  - The reconciler run on the extracted `study/` alone passes 416/416. That run uses the rows embedded in the frozen
    selection; the 57 cache-comparison checks need the Apollo cache.
- **Host copy:** `~/.local/share/margin-trading-gpu/handoffs/msft-d1-growth-handoff.zip` (with `.sha256`), verified equal.
- An earlier ZIP built from `03a4e1d8` (sha256 `046e4cc2…`) was superseded before being committed. It was overwritten in
  both locations.
- **The ZIP's copy of this file** ends at the commit `700ea266`. This record and the `bundle/` commit come after it.
