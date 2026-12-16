# OPS01A — campaign reliability hardening + permanent handoff policy: WORK RECOVERY (INCOMPLETE)

**Updated:** 2026-12-16T09:37:31Z (UTC) · **Stage:** S4 implementation done (unit tests 61/61 pass), S5 trial acceptance runs in progress (trial 4: s18, s20, s23, s24)
**Brief (authoritative):** `brief/OPS01A_BRIEF.md` sha256 `6c657dc5a9330896f1a883c01c82cc2772fd8f0028b6217bc843d7d98a0f48cb` (115 lines, complete)
**Plan:** `PLAN.md` (gap analysis + regression plan, written before any change)
**Running work:** trial acceptance runs only (harness `--keep`, prefix `mtcacc`, roots `~/.cache/mt-campaign-acceptance/<run>/`,
evidence in the session scratchpad — not deliverables). Never two harness runs at once (main() stops the mtcacc slices).
**Next command:** fix trial failures, then the full official matrix:
`python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence docs/engineering/campaign-operations-ops01a/evidence/acceptance/run-<UTC>`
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
| S5 verification (unit, 17+new scenarios, e2e, p1, policy, digests, seals) | running — trials 1–3 kept in `evidence/trials/` (non-official). Product fixes from trials: gate event `handoffKind`; budget settle/charge list opened incidents (replay verifies); supervisor closes notifications in local-only mode and queues terminal notifications before publishing the terminal state; disk breach recorded at attempt end (`disk-stop`). Official full matrix not yet run |
| S6 policy/docs/handoff section | not started |
| S7 commits, push, main integration, research merge, watchdog deployment | not started |
| S8 handoff ZIP + conversation attachment | not started |

## Guards
- Never touch real campaign state with invalid records; tests use temp roots under `~/.cache/mt-campaign-acceptance/`.
- Never kill the production watchdog or units not created by this task; no reboot/logout/user-manager restart.
- No market data, no npm test (unrestricted), no GPU evaluation, no external notification sink.
