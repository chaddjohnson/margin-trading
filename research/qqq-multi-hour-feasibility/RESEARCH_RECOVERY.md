# RESEARCH_RECOVERY — QQQ multi-hour trading research, Priorities 1 and 2 (data/infrastructure + descriptive feasibility)

## Top screen

- **Updated:** 2026-11-30T09:41Z (clock, UTC). **Status: INCOMPLETE** — protocol FROZEN (commit `4f903add`, freeze record
  `74ab7acf…`); engineering gates E1–E4 PASS; liquidity and market stages COMPLETE and sealed (one run, 2026-11-30
  09:36:56Z → 09:37:41Z, unit `qqqmh-analysis`); amendments O1 (slice cap applied at runtime) and A1 (lossless CSV
  re-encoding to `results/*/clean/`). Quote/trade sample fetch RUNNING (unit `qqqmh-quotes`, log
  `cache/logs/quote-sample.log`, resumable per window). GPU readiness (FSW CPU/CUDA parity + throughput), quote analysis,
  the interruption test and all reports remain.
- **Authority:** `PROTOCOL.md` `7ee2df77…`; `AMENDMENTS.md` (O1, A1); standard 5.0.0 `68487de7…`; engine digest
  `b71cf9fa…`; seals `results/seals.jsonl` (verify: `tools/qqq-multi-hour-feasibility/seal.ts --verify`).
- **Do not rerun:** the market and liquidity stages (sealed; `run-analysis.ts` skips them while their stage records match).
- **Running:** `qqqmh-quotes.service` (check `systemctl --user is-active qqqmh-quotes`; rerunning the same command
  resumes: finished windows have `cache/quotes/<date>/<window>.done.json`).
- **Next:** FSW benchmark (`src/qqq-multi-hour-feasibility/bench/`), quote analysis, interruption test, reports.
- **Stop point:** end of Priority 2.

## Environment

- Repository `/home/chad/projects/margin-trading` (main checkout, no extra worktree), branch
  `research/qqq-multi-hour-feasibility` created from `main` at `ef0014bcb7308435e6e3a730dff18c290e193def`.
- The previous branch was `research/msft-d1-growth` (COMPLETE, pushed, `0e5d943b`). Its git-ignored leftovers
  (`research/msft-d1-growth/cache/` 38 GB, `results/jobs/*` logs) appear as untracked on this branch because that study's
  `.gitignore` is not on `main`: **never stage them**; stage only this study's paths.
- Host: Apollo, RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` (driver 595.91.07), 16 CPUs, ≈ 59 GiB RAM; no
  research job running at start (Strategy Lab's permanent service runs from its release checkout; untouched).

## Do-not-touch

- Daily D1, Growth, N/original, completed studies (incl. `research/intraday-d1-vgt/`, the remote-only
  `research/intraday-dip-recovery-vgt/`), frozen phenotypes, prior data pins, `src/gpu-backend/**`, the standard, its
  registry and the preflight.
- No analysis of QQQ prices/returns after 2024-12-31 (metadata-only integrity/coverage checks are allowed).
