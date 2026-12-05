# S1 — isolation, protocol and engineering (D1·GDX emergency principal-loss protection)

Evidence category: engineering verification on synthetic fixtures and the development door only (non-official CPU,
purpose `diagnostic`). No validation or later price was read.

## Isolation (as found, 2026-12-02 23:21Z, read-only inspection)

- Live study: `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`, chain unit `msd1-chain` with
  two official GPU jobs (gb9 on the RTX 5090, 100 % utilization, ≈ 9.5 GiB VRAM), slice `msd1.slice` (44G / 48G).
  Untouched: no branch switch, no write, no unit, cache, lock or job of it touched.
- Disk 163 GiB free of 1007G (inodes 1 % used); memory 44 GiB available; 16 CPUs (load ≈ 4–5).
- This study: linked worktree `/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection`, branch
  `research/d1-gdx-emergency-protection` from `main` `ef0014bc` (the accepted baseline: RC 1, RC 2, the L0 pool, the
  frozen selection loader and the risk metrics are all on `main`; nothing from the downside-protection branch is
  needed). Sparse checkout (≈ 0.7 GB instead of 4.3 GB tracked) applied with per-command `-c core.sparseCheckout`
  settings and the worktree's own `info/sparse-checkout`, so the shared `.git/config` is unchanged. Its own
  `node_modules` (a real copy; lockfile identical), no data directory of its own.
- Data: the canonical `data/GDX/data.csv` and `data/VGT/data.csv` are read in place through bounded byte-prefix reads
  inside a bwrap sandbox that mounts the live checkout and the data read-only (write attempts verified to fail with
  EROFS). Every evaluation runs in transient units of `d1gep.slice` (MemoryHigh 10G, MemoryMax 12G, CPUWeight 20,
  IOWeight 20, nice 19, ≤ 4 processes); no GPU.

## Protocol and adoption

`PROTOCOL.md` sha256 `0e92c95c7e07ab4590a5fbc1aabba9c0372ecbf39079589ca459cbc9d631ec87` and `STANDARD_ADOPTION.json`
(standard 5.0.0, scope `diagnostic`, non-official CPU, R1, data pins through 2026-10-30) committed in `97ce2fdf`
before any evaluation with the policy switched on. Preflight PASS (pins verified as byte prefixes in the sandbox).

## Engineering gates (sealed `results/engineering/gates.json`, sha256 `d288ebe523083f135566450d54797b5de407fedfc7a14f3db2ab06ac6f824b67`)

| Gate | Result |
|---|---|
| G1 policy OFF = RC 2 `runWithControls2` (books, pool result, record, ledger) on DEV | identical |
| G1 development anchors | net $388,031.02, DD $19,459.83, 32 lots, worst D1 liquidation loss $8,092.81 — exact |
| G1 independent mark reconstruction (risk-metrics `reconcile`) | 453,480 engine minute marks rebuilt, 0 unmatched |
| G2 instrumentation neutrality (an unreachable threshold) | books, pool and ledger identical |
| G3 determinism (15 sample rows twice) | byte-identical records |
| G4 causal prefix (DEV vs a development prefix ending 2023-12-29; BASE + 15 rows) | identical decisions, exits, lots, restriction events, daily marks |
| G5 accounting and independent MAE / mark reconstruction (15 rows) | 0 unmatched marks; Σ lots = net; window identities |
| G6 grid | 4,239 rows, unique logical and effective identities |
| G7 code digest frozen for S2 | `f84d59f78046d91fdfd20d09231da0dbe8809ebc6667b4dbe707984ee1cd5783` |

## Tests

- New: `src/d1-gdx-emergency-protection/tests/` 23/23 — disabled = RC 2 on 27 paths × 5 control sets × 4 frictions;
  neutrality; the level is the largest double with the inclusive integer trigger (13 thresholds × 5 ages); independent
  liquidation reconstruction; low / gap / entry-session fills; pre-fill lows ignored; horizon at age H and H + 1 and the
  adaptive latch; maximum hold vs stop (earlier minute wins, tie to the hold); the labelling tie (a gap through both
  levels keeps the incumbent label and arms nothing); stability counting with an equal retest and exit-session
  exclusion; inclusive recovery; AND / OR at one close; no expiry and the open-at-end record; refusals while
  restricted, release without an entry, repeated episodes; the decline gate kept; causality on truncated histories;
  determinism; book independence in the pool; funded / unfunded counts; matching and harm identities; door guards
  (VAL / FINAL refused before any read, an end after 2024-12-31 refused before any read); bounded parsing of a pinned
  prefix; tamper detection.
- Existing suites in this worktree: RC 1 81/81, RC 2 35/35, risk-metrics (synthetic) 21/21, GPU policy 11/11 (the merge
  gate: the Phase 9 acceptance record still matches this tree; the entrypoint audit passes — the new `src/` directory
  has no search machinery), research-standard preflight 35/35. The full `npm test` is not run (it would read other
  studies' data and compete with the running study); see VERIFICATION.md at the end.
