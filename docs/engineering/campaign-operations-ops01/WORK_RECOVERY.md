# WORK_RECOVERY — OPS01 campaign supervision, recovery and operational standards — COMPLETE (stopped at Gate OPS01)

## Top screen

- **Updated:** 2026-12-15T17:33:50Z (UTC, clock). **COMPLETE — stopped at Gate OPS01 for the owner's review. Nothing is running
  except the installed production watchdog (an idle 60 s timer; no campaign exists). Nothing further is authorized: no
  SD05, A05, GPU acceptance phase, data acquisition or deployment.**
- **Authority:** the owner's OPS01 assignment (`brief/OPS01_BRIEF.md`, sha256 `a8c87ebb…`); plan `PLAN.md`.
- **Deliverables:**
  - policy `docs/research/CAMPAIGN_OPERATIONS.md` 1.0.0;
  - tool `tools/campaign/` (digest `2ea226df9112d422…`);
  - `SUMMARY.md`, `REPORT.md`, `VERIFY.md` (+ matrix `evidence/acceptance/run-20261215T172242Z/acceptance-matrix.json`
    `cc463e4a…`), `NEXT.md`.
- **Acceptance:** official run 4: 17/17 scenarios, 92/92 checks on real user units; 26 unit tests; example COMPLETE;
  policy gate 11/11; compat digest `21bd4272…` unchanged; zero official GPU evaluations; no market data.
- **Refs (all pushed, `git ls-remote` equal at each step):**
  - `engineering/campaign-operations`: OPS01 work `4b28034d`; delivery `b7b4fb13`; then the final delivery commit (ZIP,
    `DELIVERY.md`, this checkpoint), whose sha is given in the final report;
  - `main`: merge `eff9eb95`, then fast-forwarded to the final delivery commit;
  - `research/multi-security-d1-pool`: merge of `main` `fcc719e0`; MSD1 docs `f84eec5e`.
- **Handoff ZIP:** `bundle/campaign-operations-ops01-handoff.zip`, 1,228,534 bytes, sha256
  `53e02ffde88f3aaa0065dfb644fbebad9aca45186f514a1be8b93bbf53c9f142`, built from `b7b4fb13`. Verified twice on fresh
  extractions (builder CRC/SHA256SUMS/committed blobs; `unzip` + `sha256sum -c` 802/802). Record: `bundle/DELIVERY.md`.
- **Installed:** `mt-campaign-watchdog.timer` (user unit, enabled, `OnBootSec=60s`, every 60 s), default root
  `~/.local/state/margin-trading/campaigns`. Remove with `python3 tools/campaign/campaign.py uninstall-watchdog`.
- **Follow-up gate:** Gate OPS01 (`NEXT.md`): accept OPS01; optionally configure a phone sink (§2); optionally
  authorize the real-reboot check (§3); then SD05's brief.
- **Earlier acceptance runs** (non-official, archived byte-exact in `evidence/acceptance/non-official/`):
  - run 1 `run-20261215T170742Z`, digest `72fe1c4a…`: 17/17. Superseded because the attempt logs were named
    `log.txt`, which `.gitignore` ignores; they are now `output.txt`.
  - run 2 `run-20261215T171214Z`, digest `3024935a…`: 16/17, from an s08 harness race: the check read `status` before
    the watchdog wrote `failed`. The check now waits for the terminal state; the criterion is unchanged.
  - run 3 `run-20261215T171705Z`, digest `3024935a…`: 17/17. Superseded because `notify._send` did not close an
    `HTTPError`; fixed, giving digest `2ea226df…`.
- **Disclosures:** reboot recovery simulated, not performed; logout not performed; phone delivery not configured or
  verified; full `npm test` not run (no TypeScript change; the suite reads data); the installed service's
  `Documentation=` URL is ignored by systemd (cosmetic, `REPORT.md` §6).

## Environment

- Worktree `~/.local/share/margin-trading-worktrees/ops01` (temporary; data-less; `node_modules` symlinked to the main
  checkout; `src/four-family/generated/` copied for the entrypoint audit), branch `engineering/campaign-operations`
  from `main` `256b8d3f`; **removed after the final push** (nothing ignored in it but those copies). The main checkout
  `/home/chad/projects/margin-trading` is on `research/multi-security-d1-pool`; its only change is the merge of `main`
  plus the MSD1 roadmap/recovery commit (its untracked folders, which belong to other work, were left alone).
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
| Handoff ZIP | complete: `53e02ffd…`, 1,228,534 B, from `b7b4fb13`, verified twice (`bundle/DELIVERY.md`) |
