# OPS01B — campaign operations defect closure — WORK_RECOVERY (INCOMPLETE)

**Updated:** 2026-12-16T17:58:58Z (UTC, from `date -u`)
**Stage:** S4 — B1–B8 implemented in the worktree (uncommitted); unit suites green (115 tests across test_ops01a, test_campaignops, test_ops01b (54): OK); next: acceptance scenarios s25–s28 + s24 amendment, AMENDMENTS.md, README/ROLLBACK
**Authority:** `brief/OPS01B_BRIEF.md` sha256 `bed1761a9cafbb31156c1f195e8d8b68cb7a8591e9b7d2454256bcf895b181ed` (309 lines, ends "End of OPS01B. Stop at Gate OPS01B for owner review.")
**Running work:** none (no campaign, no harness run). Production watchdog: tool digest `efc24c83…`, untouched.
**Next command:** add s25–s28 to tools/campaign/acceptance/run_acceptance.py (matrix in ACCEPTANCE_MATRIX.md), then run the harness `--parallel 25` once (never concurrently).
**Gate:** stop at Gate OPS01B. Never start SD05 or A05A.

## Environment
- Worktree `~/.local/share/margin-trading-worktrees/ops01b`, branch `engineering/campaign-operations-ops01b` from `origin/main` `12cc9711d` (no upstream yet; push with `-u origin`).
- `node_modules` symlink to the main checkout; `src/four-family/generated/` copied (git-ignored). Node v24.21.0, Python 3.14 (`python3 -I -B`).
- Owner checkout `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` `d7cf580c9` with untracked dirs — do not touch.
- Baseline scratch `~/.cache/ops01b-baseline/` (OPS01A ZIP 947aabc0…, extraction, probe copy) — remove at the end.

## Stage table
| Stage | Status | Evidence |
|---|---|---|
| S1 read brief, isolate worktree | complete | brief/OPS01B_BRIEF.md |
| S2 baseline: OPS01A ZIP verified, probes reproduced (byte-identical to Appendix B) | complete | evidence/repro/*, evidence/baseline/* |
| S2b baseline hashes: compat digest 21bd4272…, pinned files, tool digest efc24c83… | complete | evidence/baseline/compat-digest-before.txt, pinned-files-before.sha256.txt, tool-digest-before.txt |
| S3 PLAN.md + frozen tests + baseline failure demo | complete | PLAN.md, ACCEPTANCE_MATRIX.md, evidence/frozen/FROZEN.sha256 (test_ops01b.py be5d27f2…, matrix 1ad69cd3…, plan 3e35346a…); baseline run 54 tests: 41 failures + 3 errors, 10 regression guards pass (evidence/baseline-failures/) |
| S4 implement B1–B8 | running | worktree diff (no commit yet). Done: budget.py (B3/B6 witness, meaning, close), util/manifest/campaign.py (B5), faults.py (test-only), systemd.start/SystemdTimeout, attempt.py launch evidence + read_usage, supervisor (B2 resolve_launch, B4 high-water, B5 admission, B6 gate, B8 verify_zip/names), watchdog (B1 restartAttempts), safestop (identity recovery, usage-aware finalize), fixtures/worker.py (B4/B5/B7), policy 2.1.0 (§15.7, §16, §17). Amendment A1: test_ops01a version assertion 2.0.0→2.1.0. Unit run 2026-12-16T17:58:58Z: 115 tests OK |
| S5 verification (unit, 25 scenarios, new scenarios, example, static, policy, compat, seals) | not started | — |
| S6 commit/push branch; integrate main; merge into research branch | not started | — |
| S7 watchdog deployment (3 passes) | not started | — |
| S8 handoff ZIP, attach, DELIVERY.md, cleanup | not started | — |

## Guards
- Do not rerun the baseline probe reproduction (sealed in evidence/repro).
- No market data, GPU, backtests; no production campaign-state faults; one acceptance harness run at a time.

## Disclosures
- The frozen test file's run line was corrected before the freeze (`-I` breaks discovery from the tests directory); the baseline run used the frozen bytes.
