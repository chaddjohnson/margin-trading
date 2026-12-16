# OPS01B — campaign operations defect closure — WORK_RECOVERY (COMPLETE — stopped at Gate OPS01B)

**Updated:** 2026-12-16T18:32:15Z (UTC, from `date -u`)
**Stage:** COMPLETE — S8 done: handoff ZIP `bundle/campaign-operations-ops01b-handoff.zip` (2,983,826 B, sha256 `f6e60432c274ff6a13db6a9c8ca54ac182dd1ac339fcb325e3d272baf66157c7`, built from bcdbd1ae, verified on fresh extraction, pushed blob identical) **attached in the conversation** 2026-12-16T18:31:58Z (`bundle/DELIVERY.md`). Stopped at **Gate OPS01B**.
**Authority:** `brief/OPS01B_BRIEF.md` sha256 `bed1761a9cafbb31156c1f195e8d8b68cb7a8591e9b7d2454256bcf895b181ed` (309 lines, ends "End of OPS01B. Stop at Gate OPS01B for owner review.")
**Running work:** none. Production watchdog: snapshot `e566dae3817bd59c` (OPS01B), timer enabled/active, no campaigns; OPS01A snapshot `efc24c8304ad1f1d` kept for rollback.
**Next command:** none. Gate OPS01B (owner review, `NEXT.md`). Never start SD05 or A05A without their own briefs. After this commit is pushed, the worktree `~/.local/share/margin-trading-worktrees/ops01b` and `~/.cache/ops01b-baseline/` are removed (reported in the final summary).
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
| S4 implement B1–B8 | complete (commit 9d856cb04) | worktree diff (no commit yet). Done: budget.py (B3/B6 witness, meaning, close), util/manifest/campaign.py (B5), faults.py (test-only), systemd.start/SystemdTimeout, attempt.py launch evidence + read_usage, supervisor (B2 resolve_launch, B4 high-water, B5 admission, B6 gate, B8 verify_zip/names), watchdog (B1 restartAttempts), safestop (identity recovery, usage-aware finalize), fixtures/worker.py (B4/B5/B7), policy 2.1.0 (§15.7, §16, §17). Amendment A1: test_ops01a version assertion 2.0.0→2.1.0. Unit run 2026-12-16T17:58:58Z: 115 tests OK |
| S5 verification (unit, 25 scenarios, new scenarios, example, static, policy, compat, seals) | complete | VERIFY.md §1–§7; evidence/README.md (labels); research-side seal checks run at S6 after the research merge |
| S6 commit/push branch; integrate main; merge into research branch | complete | main b0129ece (25 files, tree b11a7e0a, extraction 115 OK, digest e566dae3); task branch merge 5479ebcc (tree unchanged); research merge 22a6e687 (= dry run 5fc13560) + 8ec0c924; seal/checksum/SD04/compat checks identical before and after (evidence/research-integration/) |
| S7 watchdog deployment (3 passes) | complete | evidence/deploy/; units diff only ExecStart path; snapshots verified (2ea226df, efc24c83, e566dae3); one timer |
| S8 handoff ZIP, attach, DELIVERY.md, cleanup | complete | ZIP f6e60432… (2,983,826 B); attached 18:31:58Z; DELIVERY.md; cleanup after the final push |

## Guards
- Do not rerun the baseline probe reproduction (sealed in evidence/repro).
- No market data, GPU, backtests; no production campaign-state faults; one acceptance harness run at a time.

## Disclosures
- The frozen test file's run line was corrected before the freeze (`-I` breaks discovery from the tests directory); the baseline run used the frozen bytes.
