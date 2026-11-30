# RESEARCH_RECOVERY — QQQ multi-hour trading research, Priorities 1 and 2 (data/infrastructure + descriptive feasibility)

## Top screen

- **Updated:** 2026-11-30T09:35Z (clock, UTC). **Status: INCOMPLETE** — protocol FROZEN 2026-11-30T09:35:38Z
  (`results/protocol-freeze.json` sha256 `74ab7acfb68f84fe9894ec83ad901150a363f7452d6df3a595f1dd1508ae81b4`, sealed; committed
  in the freeze commit named in the stage table). Next: engineering gates E2–E4, then the liquidity and market stages.
- **Authority:** `PROTOCOL.md` sha256 `7ee2df7798014eb3a9ee02f60bf533795b9724487d6e545b17e03e0e4224986f`;
  `AMENDMENTS.md` head `8bd0f6619c1b…` (no amendments); `brief/BRIEF.md` `c213fb89…`; standard 5.0.0 `68487de7…`;
  `STANDARD_ADOPTION.json` `8bab3ef3…` (preflight PASS, scope diagnostic); spec `d02453e4…`; engine digest
  `b71cf9fa9aec9b316799f93f4b97b5719e2dba196e8ffc5d1de3447d24303918`; door pins `0fc970c4…`.
- **Done:** data acquisition/import/audit, doors, corporate actions, quote-access probe, GPU acceptance re-verified,
  synthetic pilot, E1 tests (18/18), freeze. Seals: `results/seals.jsonl` (11 records).
- **Running:** nothing.
- **Next command (repository root):** `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types
  tools/qqq-multi-hour-feasibility/doors.ts --verify` (E2), then the engineering gate tool and the stage runner in the
  `qqqmh.slice` (RUN_COMMANDS.md).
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
