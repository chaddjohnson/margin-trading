# OPS01A — campaign reliability hardening + permanent handoff policy: WORK RECOVERY (COMPLETE)

**Updated:** 2026-12-16T14:00:29Z (UTC) · **Stage:** COMPLETE — S1–S8 done (ZIP re-delivered at the owner's request, see `bundle/DELIVERY.md`); stopped at **Gate OPS01A** (owner review). Nothing is running.
**Brief (authoritative):** `brief/OPS01A_BRIEF.md` sha256 `6c657dc5a9330896f1a883c01c82cc2772fd8f0028b6217bc843d7d98a0f48cb` (115 lines, complete)
**Plan:** `PLAN.md` (gap analysis + regression plan, written before any change)
**Running work:** none (no `mtcacc*`/`mtcex*` unit; `~/.cache/mt-campaign-acceptance/` holds only `ops01a-baseline-tool`, the
baseline tool export used by the reproducers: remove it at the end).
**Next step:** none authorized. Gate OPS01A (owner review, `NEXT.md`); SD05 only under its own brief. The worktree is
removed after this commit is pushed (all work is on `origin/engineering/campaign-operations-hardening`).
**Stop gate:** Gate OPS01A — do not begin SD05, A05A or anything else.

## Environment
- Worktree: `~/.local/share/margin-trading-worktrees/ops01a` (temporary; remove after delivery), branch
  `engineering/campaign-operations-hardening` from `main` `f6500133`; `node_modules` symlinked to the main checkout's;
  `src/four-family/generated/` copied (ignored).
- Owner checkout `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` `f84eec5e` — not switched.
- Python `/usr/bin/python3` (3.14), Node v24.21.0.

## Baselines (evidence/baseline/)
- GPU compat digest before: `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86`
- tool digest before: `2ea226df9112d42256970f0713762b344ec64765ac5d044f3843a1eac329b20d` (= installed watchdog snapshot)
- pinned files: `evidence/baseline/pinned-files-before.sha256.txt`
- OPS01 ZIP on main: 1,228,534 B, sha256 `53e02ffde88f3aaa0065dfb644fbebad9aca45186f514a1be8b93bbf53c9f142` (never removed)

## Stages
| Stage | Status |
|---|---|
| S1 read + baseline + plan | complete |
| S2 baseline reproduction (F1–F6) | complete — `evidence/repro/` (F1 15/16 defects; F2, F6 reproduced; baseline acceptance s17–s24 0/9 pass, 42/57 checks failed; unit baseline 61 tests, 8 failures, 23 errors) |
| S3 frozen tests + scenarios | complete — `evidence/frozen-expectations/` (freeze 09:04:42Z, rev 2 09:06:36Z before any implementation change; amendments A1 worker quiet-phase declaration, A2 adapter output dir, A3 per-scenario sink class, A4 s23(c) disk drop after start, A5 s20 match by event id; all in `AMENDMENTS.md`, no assertion weakened) |
| S4 implementation | complete (uncommitted until the WIP commit): budget, manifest, progress, classify, resources, notify, safestop, supervisor, watchdog, campaign.py; docs 2.0.0 §15–§17 and §16 pointers |
| S5 verification (unit, 17+new scenarios, e2e, p1, policy, digests, seals) | **complete** — official run `evidence/acceptance/run-20261216T093845Z/` (runId 20261216T093848Z, repo HEAD `9fb6513c`, tool digest `efc24c8304ad1f1d…`, 25 scenarios in parallel: 25/25 PASS, 158 checks, 0 failed, units left none; matrix sha256 `ce1f0ef945dac338b3bc76c95066795d528a8a47981160bfcbde18136ef78118`); unit 61/61 (`evidence/checks/unit-tests.log.txt`); example COMPLETE at Gate EXAMPLE; policy test 11/11; compat digest `21bd4272…` unchanged; pinned files OK; no diff under src/config/package*/tsconfig/research; static check 0 findings; F1 probe on the final tool 0 defective; 1.0.0 snapshot accepts all 28 2.0.0 manifests. Earlier — trials 1–3 kept in `evidence/trials/` (non-official). Product fixes from trials: gate event `handoffKind`; budget settle/charge list opened incidents (replay verifies); supervisor closes notifications in local-only mode and queues terminal notifications before publishing the terminal state; disk breach recorded at attempt end (`disk-stop`). Superseded trials are kept as non-official evidence. |
| S6 policy/docs/handoff section + reports | **complete** — policy 2.0.0 §15–§17 (incl. §16 handoff), pointers; SUMMARY, REPORT, VERIFY, NEXT, TRACEABILITY, ROLLBACK, README (provenance for `main`), IDENTITY.json |
| S7 commits, push, main integration, research merge, watchdog deployment | **complete** — task branch pushed (`22dd70d9`, then later commits); `main` `12cc9711` (fast-forward from `f6500133`, 27 reusable files; OPS01 ZIP unchanged `53e02ffd…`), merged back (`1e50170e`); research branch merge `d7dc04b2` + roadmap/recovery `d7cf580c` (pushed, `ls-remote` equal; seal-protect 0 differences, SD04 5,616/5,616, study 1,253/1,253, SD04 code digest = AM4 freeze); watchdog `install-watchdog` 09:48:34Z → snapshot `efc24c8304ad1f1d`, passes 09:49:20/09:50:21/09:51:22Z, rollback `ROLLBACK.md` |
| S8 handoff ZIP + conversation attachment | **complete** — `bundle/campaign-operations-ops01a-handoff.zip` 4,042,726 B, sha256 `947aabc0bed0f0e48827574311b44e61ef66fabaff8a01d3612a815d63112c1e`, built from `39b1345a`, verified twice on fresh extractions, committed `3f28e4af`; attached in the conversation from the pushed blob (hash verified; `bundle/DELIVERY.md`) |

## Guards
- Never touch real campaign state with invalid records; tests use temp roots under `~/.cache/mt-campaign-acceptance/`.
- Never kill the production watchdog or units not created by this task; no reboot/logout/user-manager restart.
- No market data, no npm test (unrestricted), no GPU evaluation, no external notification sink.
