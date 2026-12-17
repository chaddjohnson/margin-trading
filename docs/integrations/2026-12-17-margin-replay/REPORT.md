# margin-replay: VGT/GDX data through 2026-12-16 and a repeatable full-history replay CLI

Assignment: `BRIEF.md` (sha256 `1839999bee310a947f33dc79a6632fb006be705438446541c1ad2b2b24642cbe`), executed 2026-12-17 on
Apollo. This is a deterministic historical replay of the sealed strategies. It is not an optimization, a strategy change
or a live-trading implementation.

## 1. Outcome

- **Data.** VGT and GDX minute data now run through **Wednesday 2026-12-16 inclusive** for both symbols. They are held in
  a validated, immutable replay dataset, `vggdx-2026-12-16-58ef188d22`, outside Git. The canonical `data/` of the
  protected checkout was only read.
- **CLI.** `margin-replay` (`tools/margin-replay/`) replays `N/emergency` or `N/original` from 2016-01-04 through any
  inclusive date. It prints and writes every closed trade, the open positions, the emergency and shadow events, and a
  reconciled summary. `margin-replay update-data` is the only command that downloads.
- **Regression.** Both sealed strategies reproduce their sealed records:
  - byte-identical to the sealed N/emergency study details at all three endpoints (development, validation, final);
  - equal, lot for lot, to the sealed N/original trade table (44 lots, with lot 44 open at 2026-10-30);
  - prefix-invariant across the data extension;
  - unaffected by the new overnight-session rows.
- **Results through 2026-12-16** (full history, 2,755 sessions), *manual post-validation evaluation* after 2026-10-30:

| | N/emergency | N/original | Δ (emergency − original) |
|---|---:|---:|---:|
| range | 2016-01-04 → 2026-12-16 | 2016-01-04 → 2026-12-16 | |
| closed trades / open real positions | 46 / 1 | 46 / 1 | 0 / 0 |
| realized gross P&L | $560,115.81 | $555,110.96 | +$5,004.85 |
| realized financing | −$73,082.19 | −$73,232.88 | +$150.69 |
| realized transaction costs | −$4,877.76 | −$4,875.26 | −$2.50 |
| **realized net P&L** | **$482,155.86** | **$477,002.83** | **+$5,153.03** |
| unrealized gross / accrued financing / entry cost (open trade 47) | −$4,996.88 / −$150.68 / −$49.98 | same | 0 |
| **net unrealized P&L** | **−$5,197.54** | **−$5,197.54** | 0 |
| **combined net P&L** | **$476,958.32** | **$471,805.29** | **+$5,153.03** |
| max marked-to-market drawdown | $24,371.99 (2026-11-09 15:28 → 2026-12-16 10:04 ET) | $30,847.14 (same peak → trough) | −$6,475.15 |
| max liquidation-basis drawdown | $24,362.02 | $30,837.17 | −$6,475.15 |
| max realized-equity drawdown (RDD) | $12,847.01 (2026-06-18 → 2026-07-17) | $16,746.14 (2026-11-10 → 2026-11-25) | −$3,899.13 |
| max banked-capital drawdown (BD) | $17,422.19 (high 2026-11-10 → 2026-12-16) | $23,897.34 (same) | −$6,475.15 |
| largest single-trade principal loss | $10,436.07 (trade 40, emergency stop gap) | $16,225.15 (trade 45, protective stop) | |
| combined net by book: D1 / Growth | $366,032.30 / $110,926.02 | $360,879.27 / $110,926.02 | +$5,153.03 / 0 |
| combined net by symbol: GDX / VGT | $218,683.46 / $258,274.86 | $213,530.43 / $258,274.86 | +$5,153.03 / 0 |

- **Where the variants differ.** Only trades 40 and 45 (both D1·GDX) differ:

  | Trade | N/emergency | N/original | Net effect |
  |---|---|---|---:|
  | 40 | emergency stop gap, 2026-07-17, −$10,436.07 | maximum hold, 2026-07-20, −$9,113.94 | −$1,322.13 |
  | 45 | emergency stop, 2026-11-18, −$9,750.00 | protective stop, 2026-11-20, −$16,225.15 | +$6,475.15 |

  Every other trade, the open position and the shadow books are identical.
- **New sessions 2026-12-02 → 12-16.** No trade closed in either variant. Both opened the same D1·GDX trade 47 on
  2026-12-11 09:32 ET at 79.81. It is marked at the 2026-12-16 regular close of 75.82 (not stale), at −$5,197.54 net.
- **The post-validation period (after 2026-10-30).** Combined net changed by −$4,420.28 for N/emergency and −$10,895.44
  for N/original. This is informational forward-extension evidence over a few weeks: not a forecast, and not evidence of
  future profitability.

## 2. Authoritative baseline (§1)

Source: `evidence/baseline/configuration.json`, produced by `scripts/dump-configuration.ts` from the same sealed records
the CLI resolves.

**N/original**

- **Identity.** `rc1-f1a8b57cb02455c3`, "C24/informed/GD.VB/R2#1 profit", cell `GD1.VB0`.
- **Sealed record.** Assignment 3's frozen selection (`src/vg-l0-risk-metrics/subjects.ts` `auditSubjects`).
- **Engine.** `src/vg-l0-risk-metrics/engine.ts` `replay` (RC 2's `runWithControls2` on Priority 3's books and pool), with
  options `{ enabled: { 'G:GDX': false } }`.
- **Books and controls** (internal units as recorded):
  - D1:GDX: target 277, trailing buy 2, trailing stop 61, max hold 13, tick window 232, loss buffer 24, pullback 152,
    continuation 10. Controls: protective stop 15.9 %, adaptive hold to 28 days at 7.0 % progress, decline gate (3
    losses, 70 % recovery, at most 60 sessions).
  - D1:VGT: target 237, trailing buy 2, trailing stop 73, max hold 15, tick window 70, loss buffer 42, pullback 103,
    continuation 41. Control: protective stop 12.0 %.
  - Growth·VGT: rise from recent low 5.6 % over 84 bars; time-limited eligibility of 20 sessions; dip/recovery gate
    (64 sessions, 11.9 %, 44.9 % retracement, 5 sessions); trailing stop 5.7 %; maximum hold 22 days; initial stop
    1.2 × ATR(16); classic D1 continuation over 67 sessions (11.2 % pullback, 2.96 % rebound).
- **Sealed figures through 2026-10-30.** Net $482,700.73, DD $20,385.99, 44 lots (lot 44, D1·GDX, entered 2026-10-23,
  open at −$5,564.76).

**N/emergency**

- **Identity.** `gep1-8776bac1b9faf51a` = N/original plus the D1·GDX emergency overlay `E-T0975-AND-n01-r0100`
  (`d1-gdx-emergency-principal-loss` v1, policy `{family AND, tBps 975, n 1, rBps 100}`, effective hash
  `b0b75f91c315d1fa`), from `src/gdx-emergency-overlay/portfolio.ts`.
- **Engine.** `overlayReplay`.
- **Status.** User-selected capital protection (configuration A, adopted 2026-12-03). It is not statistically or
  deployment qualified, and N/original remains the immutable reference.
- **Sealed figures through 2026-10-30.** Net $481,378.60, DD $21,550.66, 44 lots.

**Economics** (`src/vg-d1-growth-joint/context.ts`)

- **Capital.** One exclusive funded slot of a fixed $100,000 notional. There is no compounding and no equity account.
- **Costs and financing.** 5 bps per side, commission $0, stops fill at the stop (or the gapped open) with 0 bps extra
  slippage. Financing is 11 % simple per year on the outstanding principal, by calendar day ÷ 365.
- **Prices.** Raw SIP prices with splits forward-adjusted; no dividends.
- **Pool semantics.** D1 is served first. A signal that arrives while the slot is busy stays a virtual (shadow) trade
  and is never P&L.
- **Run window.** One continuous causal run from the first common session, 2016-01-04, with no separate warm-up (as
  every sealed evaluation).

**2026-10-23 is not a cutoff.** It is the entry date of lot 44 (`docs/data-updates/2026-11-27/AUDIT.md`). The sealed
range ends at 2026-10-30 (R1). The regression includes a run that ends exactly on 2026-10-23, the day lot 44 opened, as
well as the sealed end 2026-10-30.

**How the CLI uses the engine.** It reuses the established manual-evaluation path (`src/manual-eval/execute.ts`, the
module of `npm run manual-eval` and Strategy Lab) and the engine-reconciled ledger. No engine, pinned, sealed or
GPU-manifest file was changed, and `verify-acceptance.sh` reports VERIFIED with the record equal to its out-of-band
pin `76ff80fd…`.

## 3. Data refresh (§2)

| | VGT | GDX |
|---|---|---|
| source | Alpaca market data v2, feed `sip`, adjustment `raw`, 1-minute bars, UTC, every bar stored (extended hours too) | same |
| base (previous canonical vintage) | 54,059,045 B, 947,261 rows, sha256 `7a65befc…`, last complete session 2026-12-01 | 80,853,143 B, 1,505,942 rows, sha256 `f5115089…`, 2026-12-01 |
| download | 6,327 rows, 2026-12-01 00:10Z → 2026-12-17 04:35Z, sha256 `0ee3cce0…` | 9,498 rows, 2026-12-01 00:00Z → 2026-12-17 04:35Z, sha256 `986370f7…` |
| overlap with the base | 557 rows, all byte-identical; 0 different; 0 missing | 748 rows, all identical; 0; 0 |
| appended | 5,770 rows (327,712 B), 11 sessions 2026-12-02 → 12-16 | 8,750 rows (461,686 B), same 11 sessions |
| new file | 54,386,757 B, 953,031 rows, sha256 `634d8e4ad99fcdb8834f744cc91fa6bc3a2a00063fae192adef9991d31ada44a` | 81,314,829 B, 1,514,692 rows, sha256 `dd0d390202925d5ff8b689e60025faba7f1e7e4b1db42ee900eaff7195ee8a85` |
| first / last row | 2016-01-04 13:00Z / 2026-12-17 04:35Z (= 2026-12-16 23:35 ET) | 2016-01-04 11:15Z / same |
| new sessions | every one 390 regular minutes + closing print; latest complete session **2026-12-16** | same |
| errors | none; no split-sized gap; largest minute move 0.51 % | none; largest move 1.24 % |

- **Dataset.**
  - `vggdx-2026-12-16-58ef188d22`, `MANIFEST.json` sha256 `3eaa6ffbacd3aee28074827c7595a4950fb6eb84097ff132d7af7faa7f00c134`.
  - Location: `~/.local/share/margin-replay/datasets/` with `CURRENT` pointing to it; files are mode 0444.
  - All 12 recorded vintages of both symbols verify as byte prefixes. `margin-replay check` passes.
  - The committed validator re-validates it identically (`evidence/data/revalidation.output.txt`).
- **Anomaly (disclosed, not fatal): overnight-session rows.** From the 2026-12-07 session the SIP feed returns
  overnight-session prints (≈ 21:00–04:00 ET), some dated Sundays (2026-12-06 and 12-13).
  - Counts: 197 (VGT) and 863 (GDX) appended rows, against 3 and 1 in the whole earlier file.
  - They are stored as returned, the repository's convention.
  - The engine reads only the regular session and the closing print. A replay on copies without them (with the sealed
    prefix kept) gives byte-identical trades, positions, events and figures (§5).
- **No other gaps.** There are no unresolved gaps, no provider revisions of existing bars, and no trimmed rows.
- **Credentials.** They were read from the protected checkout's `.env` inside the download subshell only. No key value
  appears in any log, evidence file or commit (scanned).
- **Disk.** 465 GB free at the start; the dataset is 136 MB.
- **The publish took two attempts.** The first attempt validated but failed at the publish rename: the read-only modes
  were set before the move. The fix sets subdirectory modes first and the top directory last. The second attempt
  published. Both logs are in `evidence/data/`.

## 4. The CLI (§3)

Code: `tools/margin-replay/`, with usage, definitions and exit codes in its `README.md`.

- **Commands.** `margin-replay N/emergency|N/original [--to YYYY-MM-DD] [--out DIR | --no-out] [--dataset ID]`, plus
  `update-data`, `datasets`, `check` and `help`. Any other variant name is refused (exit 2).
- **End date.** The default end is the latest complete session **both** local files hold. `--to` is inclusive; a date
  without a session means the session before it. A date beyond the data gives exit 4, because a replay never downloads.
- **Printed report.** It shows:
  - the data (files, sha256, the first rows, the last bars used, the dataset);
  - the capital and cost basis;
  - every closed trade, chronologically and untruncated: id, book, symbol, entry and exit (ET), raw prices, shares,
    holding days and sessions, exit reason (emergency exits marked), gross, financing, costs, net, return %, MAE and
    cumulative realized net;
  - the open real positions in their own table: last canonical mark (time, price, last bar), gross unrealized, accrued
    financing, entry cost, net unrealized, the liquidation-equivalent value (informational), and a stale flag;
  - the D1·GDX emergency events (FUNDED and VIRTUAL ONLY) and restrictions, and the shadow books, all apart from P&L;
  - the summary and the definitions.
- **Written outputs.** `trades.csv`, `open-positions.csv`, `emergency-events.csv`, `shadow.json`, `summary.json` and
  `report.txt` are deterministic (byte-identical across runs). `run-info.json` holds the time and the tool commit.
- **Fail closed.** Every fill, lot, open mark, total and breakdown is reconciled against the engine and the period
  report before anything prints; inconsistent accounting gives exit 6. A mismatched sealed identity gives exit 5, and
  data not matching the dataset manifest give exit 4.
- **Combined net P&L** = realized net (every exit fill's proceeds − principal − interest) + net unrealized (shares × last
  close − outstanding principal − accrued interest).
  - No hypothetical exit cost is charged; the 5 bps entry cost is already paid. This is the canonical marked-net
    convention, and it equals the engine's marked net at the last close.
  - Open positions are never force-closed.
  - The ending marked value is this cumulative marked net on the fixed $100,000 notional. It is not a compounding
    account balance.

## 5. Regression and verification (§4)

| Check | Result | Evidence |
|---|---|---|
| Sealed N/emergency study details (production path) at DEV 2024-12-31, VAL 2026-10-30, FINAL 2026-12-01, overlay OFF (N/original) and ON (N/emergency), on the new dataset | **BYTE-IDENTICAL** all 6; data prefixes = the study's pins; OFF parity exact | `evidence/regression/verify-replay.*` |
| N/original through 2026-10-30 vs the sealed lot table (`research/vg-l0-risk-metrics/results/tables/trades.csv`) | net $482,700.73, DD $20,385.99, 44 lots: every lot's book, entry, exit, reason, net and MAE equal; lot 44 open at −$5,564.76 | `evidence/tests/` (realdata) |
| N/emergency vs the integration evidence (`docs/integrations/2026-12-03-n-emergency/evidence/cli/`) at 2024-12-31, 2026-10-30, 2026-11-20 (open at −$2,183.82), 2026-12-01 | all equal (net, realized, unrealized, DD, lots, emergency exits) | `evidence/tests/` |
| N/original through 2026-12-01 vs the integration evidence | $477,002.83, DD $25,794.56, 46 lots: equal | `evidence/tests/` |
| Every run vs the sealed research-window run | trajectory identical, decision for decision, over the common span (the CLI's built-in check) | each `summary.json` `sealedReference` |
| Prefix invariance: previous canonical vintage vs the new dataset, both through 2026-12-01 | every output byte-identical apart from the data facts | `evidence/regression/prefix/` |
| Prefix invariance: closed trades through 2026-10-23, 10-30 and 12-01 inside the 2026-12-16 ledger | 43 / 43 / 46 rows byte-identical; lot 44, open at 10-23 (−$1,535.54) and 10-30, later closed with the same entry | `evidence/regression/prefix/compare-prefix.output.txt` |
| Overnight-row invariance: appended rows outside 04:00–20:00 ET and weekends removed after the sealed prefix | both variants byte-identical apart from the data facts | `evidence/regression/overnight/` |
| Overnight rows removed from the whole file (sealed prefix changed) | refused, exit 4: the research door's byte-prefix pin (fail closed, as intended) | same |
| Open position marked at a profit | lot 44 at the 2026-10-28 close: +$2,917.79 = its sealed peak profit; liquidation-equivalent $2,866.26 = sealed | tests |
| Open position marked at a loss | lot 44 at 2026-10-30 (−$5,564.76); trade 47 at 2026-12-16 (−$5,197.54) | tests, runs |
| Repeatability | identical requests give byte-identical summaries; `--to 2026-12-16` = the default latest run (only `requestedEnd` differs) | tests, `evidence/runs/console/` |
| Unit tests: arguments and calendar; accounting on synthetic ledgers (positive/negative open, partial exit, broken fill, engine/period mismatch, one-slot violation, stale mark, emergency mismatch); dataset validation (missing session, incomplete session, revised bar, non-prefix base, rows beyond `--through`, overnight rows, manifest tamper) | 27/27 pass | `evidence/tests/margin-replay-tests.output.txt` |
| GPU policy merge gate; type check; lint | 11/11; `tsc` clean on `tools/margin-replay`; ESLint clean | — |
| GPU acceptance | `verify-acceptance.sh` VERIFIED (pinned files unchanged), record = out-of-band pin `76ff80fd…` | `evidence/regression/verify-acceptance.output.txt` |
| Full `npm test` at main vs main + this change (integration worktree) | see §7 | `evidence/integration/` |

**Defects found and fixed before delivery:**

1. An impossible `--to` date (e.g. 2026-13-01) raised a RangeError; it now gives exit 2.
2. A date outside the NYSE calendar's coverage gives exit 2.
3. Dataset coverage norms now ignore sessions a file does not hold. This had no effect on the published dataset: its
   248 norm sessions are all non-empty.
4. A realized figure in a test was derived from rounded values; the engine's unrounded realized net through 2026-10-30
   is $488,265.48, as `docs/data-updates/2026-11-27/AUDIT.md` also records.

**CPU/GPU parity.** Parity is not applicable: this is a non-official CPU replay (`GPU_POLICY_PURPOSE=cpu-reference`)
that changes no evaluation file. The acceptance record stays VERIFIED.

## 6. Isolation (§0)

- **Protected worktree.** `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` at `9dd7b4736` was
  never switched or written. Its data files were only read (seed, prefix comparison, test binds; always read-only).
  - Before-state: `evidence/before-state.txt`.
  - After-state (`evidence/after-state.txt`, 16:13Z): branch, HEAD, `git status -uall` (2,897 lines, sha256
    `98ffc4ee…`), tracked diff, both data files (size, mtime, sha256), dataset reports, `partitions.json` and
    `vintages.json` are all **unchanged**. Only `main` (the local fast-forward) and this task's own branches moved; every
    other ref last moved before the task began.
- **Dedicated worktree.** `/home/chad/projects/margin-trading-replay`, branch `ops/new-l0-replay`, retained. Its
  `node_modules` and `src/four-family/generated` are its own copies, and its sealed modes are restored.
- **Data area.** `~/.local/share/margin-replay/` holds immutable datasets, `CURRENT`, `runs/` and `staging/` (empty).
  Configuration: `~/.config/margin-replay/config.env` (data home, node binary and the credentials file path; no values).
- **Wrapper.** `~/.local/bin/margin-replay` (on PATH) is a thin `exec` of the replay worktree's script. It does not
  pull, switch or update anything, and nothing was clobbered.
- **Other work.** No campaign was active; `msd1-sd05` and `sm02-cleanup` were already complete. No Docker resource, unit
  or process of other work was touched; Strategy Lab (PID 1394564) kept running. The test units are this task's own
  (`mr-integration-tests`, memory-capped).

## 7. Main integration (§0)

**Status: COMPLETED locally. `main` = `5e13b61009f627b3417628791ed0ffca544b490e`, not pushed.** The brief requires
separate authorization to push `main`; `origin/main` is still `f584e3d5b`.

1. **Recheck.** `main` = `origin/main` = `f584e3d5b`, not checked out in any worktree (the protected worktree is on
   `research/multi-security-d1-pool`; the Strategy Lab releases are detached), and no active campaign.
2. **Integration worktree.** A temporary worktree `~/.local/share/margin-trading-worktrees/margin-replay-integration`
   was created on branch `integration/margin-replay` at `main`. It had its own seals restored (1,431) and the protected
   checkout's canonical data entries bound **read-only**.
3. **Full suite, twice** (memory-capped user unit `mr-integration-tests`):

   | Pass | Tests | Pass | Fail | Skipped | Time |
   |---|---:|---:|---:|---:|---:|
   | main `f584e3d5b` | 2,079 | 2,068 | 6 | 5 | 4 min 41 s |
   | integration branch fast-forwarded to `5e13b6100` | 2,106 | 2,095 | 6 | 5 | 7 min 39 s |

   - The 6 failures are the same tests in both passes, and environmental:
     - two need git-ignored `.cache` door files absent from a fresh worktree;
     - three trailing-buy golden-master tests write into `data/`, which the read-only bind refused (EROFS), as
       intended;
     - one needs the local VAL freeze and authorization records.
   - The change adds 27 passing tests and no new failure. `seal-protect --check` after the fast-forward: 1,431
     protected, 0 differing.
4. **Fast-forward.** `main` was rechecked (still `f584e3d5b`, still not checked out) and advanced with
   `git update-ref refs/heads/main 5e13b6100 f584e3d5b`, a compare-and-swap fast-forward to the tested commit. There
   was no merge commit, no force and no rewrite.
5. **The CLI runs from main's commit** (`evidence/integration/from-main/`):
   - `tools/margin-replay/margin-replay.sh N/emergency --to 2026-12-16`, the checkout's own wrapper with the pinned
     dataset;
   - `GPU_POLICY_PURPOSE=cpu-reference npm run margin-replay -- N/original --to 2026-12-16`, reading the checkout's own
     `data/`.

   Both are identical to the delivered exports: trades, open positions and shadow byte for byte, and the summaries
   apart from the data facts.
6. **Cleanup.** The integration worktree and branch were removed (the branch was merged, `git branch -d`).

**What `main` received** is commit `5e13b6100` only:
- `tools/margin-replay/` (CLI, tests, README);
- `package.json` (the `margin-replay` script through the GPU-policy legacy runner, and the CLI tests in `npm test`);
- a `README.md` pointer.

The task records and evidence (`docs/integrations/2026-12-17-margin-replay/`) stay on `ops/new-l0-replay`.

To publish `main` later (needs your authorization):

```bash
git -C /home/chad/projects/margin-trading-replay push origin 5e13b61009f627b3417628791ed0ffca544b490e:refs/heads/main
```

That push is a fast-forward of `origin/main` while it is still `f584e3d5b`. If `origin/main` moves meanwhile, fetch
and repeat the integration test against the new tip instead.

## 8. Storage review (§5)

This task was short, watched, interactive work, not a supervised campaign, so the campaign tool's storage stage does
not apply. The equivalent review was done by hand, under the same rules.

| Item | Size | Decision |
|---|---:|---|
| replay dataset `~/.local/share/margin-replay/datasets/vggdx-2026-12-16-58ef188d22` | 131 MB | **keep** (the pinned input of every replay; immutable) |
| default run outputs `~/.local/share/margin-replay/runs/` | 0.25 MB | keep (the latest ledgers; replaced per run) |
| staging `~/.local/share/margin-replay/staging/` | empty | the two attempts' staging was removed: attempt 1 failed, attempt 2 was published by rename |
| replay worktree `~/projects/margin-trading-replay` | 4.7 GB (4.5 GB is the checked-out `research/` tree, 70 MB `node_modules`) | **keep** (required by the brief) |
| task evidence `docs/integrations/2026-12-17-margin-replay/` | 2.6 MB | keep (committed) |
| integration worktree | 4.6 GB | removed after the integration |
| stripped data copies (overnight invariance), trial outputs, other scratch | ≈ 260 MB | removed |

- **Free disk.** 458 GB free at the end (465 GB at the start). The difference is this task's retained worktree plus
  concurrent activity elsewhere.
- **Nothing else touched.** Nothing outside this task's own files was deleted or compressed.

## 9. Disclosures

- **Overnight-session rows.** These are new in the SIP feed, stored as returned and shown to be ignored (§3, §5).
- **First publish failed.** The first `update-data` failed at the publish rename (a permission ordering bug, fixed). It
  left only its staging copy, which was removed by this task.
- **Validator committed after the build.** The dataset was validated by the tool before the tool was committed (manifest
  `tool.commit` = the base `f584e3d5b`). The committed tool re-validates it identically.
- **Evidence category.** Sessions after 2026-10-30 are a manual post-validation evaluation: never optimization,
  selection, qualification or validation evidence, and not a forecast.
