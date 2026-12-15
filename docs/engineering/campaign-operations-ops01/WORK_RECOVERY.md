# WORK_RECOVERY — OPS01 campaign supervision, recovery and operational standards — INCOMPLETE

## Top screen

- **Updated:** 2026-12-15T17:32Z (UTC, clock).
- **Stage:** acceptance COMPLETE — official run 4 `evidence/acceptance/run-20261215T172242Z` (tool digest
  `2ea226df…`): **17/17 PASS, 92/92 checks**, exit 0, no units left; example campaign rerun on the final digest
  (COMPLETE); unit tests 26 OK; policy test 11/11; compat digest unchanged. VERIFY/SUMMARY written. Commit A `4b28034d` pushed
  (ls-remote equal); merged into `main` as `eff9eb95` (`--no-ff`, policy gate 11/11), `main` pushed (ls-remote
  equal). (3) watchdog installed (2 passes OK, `evidence/checks/watchdog-install.log.txt`); (4) research branch: `main`
  merged `fcc719e0`, checks OK, MSD1 docs `f84eec5e`, pushed (ls-remote equal); (5) branch fast-forwarded to `main`,
  VERIFY/SUMMARY/REPORT filled → commit B. **Next: ZIP from commit B, then commit C.**
- **Authority:** the owner's OPS01 assignment (chat upload `D1_Multi_Security_Study_Prompt_OPS01.md`, copied to
  `brief/OPS01_BRIEF.md`); plan `PLAN.md` (this directory).
- **Running work:** none.
- **Earlier runs (non-official, archived byte-exact in `evidence/acceptance/non-official/`):** run 1
  `run-20261215T170742Z` digest `72fe1c4a…` 17/17 PASS (superseded: attempt logs were named `log.txt`, which
  `.gitignore` ignores; renamed `output.txt`); run 2 `run-20261215T171214Z` digest `3024935a…` 16/17: s08 crash-loop
  check read `status` ~15 ms after the `watchdog-escalation` event but before the watchdog wrote `failed` (a harness
  race; events show correct behaviour). Fix: the check waits for the terminal state; criterion unchanged. Run 3
  `run-20261215T171705Z` digest `3024935a…` 17/17 PASS, 92 checks (superseded: `notify._send` did not close an
  `HTTPError` (ResourceWarning at GC in the unit test); fixed → digest `2ea226df…`).
- **Next steps (in order):** (1) commit A, push, `git ls-remote` check; (2) `git merge --no-ff` into `main` in this
  worktree, push `main`, verify; (3) `campaign.py install-watchdog` + `watchdog-status`; (4) research branch (main
  checkout): `git merge --no-ff main`, seal-protect `--check`, MSD1 `ROADMAP.md` + `RESEARCH_RECOVERY.md`
  (scratchpad script `msd1_edits.py`), commit, push, verify; (5) fast-forward this branch to `main`, fill VERIFY §7/§9
  pending items, SUMMARY integration, commit B; ZIP from commit B (`bundle/build_handoff_zip.py`); commit C (ZIP,
  DELIVERY.md, checkpoint COMPLETE); fast-forward `main`; push both; verify; (6) remove this worktree.

## Environment

- Worktree `~/.local/share/margin-trading-worktrees/ops01` (temporary; data-less; `node_modules` symlinked to the main
  checkout; `src/four-family/generated/` copied for the entrypoint audit), branch `engineering/campaign-operations`
  from `main` `256b8d3f`. Main checkout `/home/chad/projects/margin-trading` stays on `research/multi-security-d1-pool`
  `e7726c8e` (untouched).
- Node 24.21.0 (`.node-version`), Python 3.14.4 stdlib; systemd 259; Linger=yes.

## Baselines that must not change

- `compat.ts --digest` `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86`
  (`evidence/baseline/compat-digest-before.txt`).
- `config/gpu-backend/acceptance.json` `76ff80fd…`, `package.json` `ae9a02a4…`, `src/gpu-backend/tests/policy.test.ts`
  `a728993b…` (`evidence/baseline/pinned-files-before.sha256.txt`).

## Guards

- No SD05/A05 work, no official GPU evaluation, no market data reads, no edits of sealed evidence or scientific code.
- Do not touch other units/slices (strategy-lab, msd1, gpup*); acceptance units use their own prefix.

## Stage table

| Stage | Status |
|---|---|
| Read-first + gap assessment (`PLAN.md`) | complete |
| Implementation `tools/campaign/` | complete; example campaign on the final digest COMPLETE 17:26:41–17:27:11Z (`evidence/checks/example-campaign.log.txt`) |
| Unit tests | complete: `python3 -I -B -W error::ResourceWarning -m unittest discover -v -s tools/campaign/tests` 26 OK |
| Acceptance on Apollo | **complete**: run 4 `run-20261215T172242Z` 17/17, 92/92 (17:22:42–17:26:11Z); runs 1–3 archived non-official (see top screen) |
| Docs/policy | written: policy 1.0.0, tool README, entry points, roadmap; SUMMARY, REPORT, VERIFY, NEXT |
| Merge to main, push | complete: `eff9eb95` (merge of `4b28034d` into `256b8d3f`), pushed, verified |
| Research branch roadmap/recovery | complete: merge `fcc719e0`, docs `f84eec5e`, pushed, verified |
| Watchdog install (production) | complete: enabled, snapshot `2ea226df…`, passes 17:29:31Z / 17:30:32Z |
| Handoff ZIP | not started |
