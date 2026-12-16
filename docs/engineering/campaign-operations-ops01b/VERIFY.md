# OPS01B — verification

Candidate: branch `engineering/campaign-operations-ops01b`, commit `9d856cb0476680da2960c1ffedf20666da7acadc` (tool
digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`, policy 2.1.0), from `main` `12cc9711`
(tool digest `efc24c83…`, policy 2.0.0). Evidence paths are relative to `evidence/`; labels (real / injected /
simulated) are explained in `evidence/README.md`.

## 1. Acceptance on real systemd units (the recorded run)

`python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence docs/engineering/campaign-operations-ops01b/evidence/acceptance --parallel 29`,
run `20261216T181234Z`, 18:12:34Z–18:16:07Z, HEAD `9d856cb0`, tool digest `e566dae3…`, Python 3.14, Node 24.21.0, boot
`e3c1c36e…`: **29 scenarios pass, 183 checks, 0 failed; units left after the run: none**
(`acceptance/acceptance-matrix.json`, `run.output.txt`, `run.exit.txt` = 0).

| Group | Scenarios | Checks | Result |
|---|---|---|---|
| OPS01 + OPS01A (unchanged) | s01–s16, p1, s17–s23 | 154 | pass |
| s24 amended (A2: handoff manifest + negative control) | s24 | 5 (4 original + 1) | pass |
| OPS01B new | s25 (B1), s26 (B2), s27 (B4), s28 (B5/B6/B7) | 24 for the matrix's 18 rows | pass |

OPS01A's 25 scenarios carried 158 assertions; here they carry 159 (A2 adds one). The production-interval watchdog
demonstration `p1` (heartbeat 15 s, watchdog 60 s) is kept unchanged and passes. Every frozen matrix row is matched by a
passing check (s25a 3 checks; s26a, s26e, s28e, s28f 2 each; `AMENDMENTS.md` errata).

**Fixture end states before cleanup** (`checks/fixture-end-states.txt`, from the collected evidence with the
candidate's own ledger reader): 96 fixture campaigns — 46 complete, 32 failed, 12 blocked, 5 created (refused at
`start`, by design), 1 stopped. No critical state left unresolved (s19's two and s26e's were resolved by the scenario's
simulated owner action). Open reservations remain only in `s18-contention` (3: the six concurrent CLI reservations of
the contention test, 3 admitted, on a campaign that is never started) and the deliberately damaged `s18-corrupt` ledger.
Every such state was intentional and recorded; the run then stopped its `mtcacc*` units (none left) and removed its
temporary root. Nothing on the production root was created.

Development runs before the recorded one (failed trials preserved, causes and harness corrections with their effect on
assertions): `acceptance-dev/`, `AMENDMENTS.md`. None changed an assertion.

## 2. Requirement → test traceability

| Item | Frozen unit tests (`tests/test_ops01b.py`) | Real units | Code |
|---|---|---|---|
| B1 relaunch bound | `B1RelaunchBoundTests` (4): failed relaunches persisted, bounded at 5, escalated; interrupted pass counted; transient failure then recovery; hung path bounded | s25a–d (injected) | `watchdog.py` `_relaunch`, `_restart_allowed`, `_close_interrupted` |
| B2 uncertain launch | `B2UncertainLaunchTests` (8): post-launch read failure, definite non-start (0), timeout, no adoption by name, adoption by evidence, foreign replacement critical and untouched, ended → settled once, unsupervised uncertain attempt stopped by evidence | s26a–f (injected) | `supervisor.py` `launch_attempt`, `resolve_launch`, `query_failed`, `reconcile`; `attempt.py` launch evidence; `safestop.py` `recover_identity` |
| B3 ledger meaning, witness | `B3LedgerTests` (10) | s18 (all ledgers witnessed), s27, s28 | `budget.py` replay meaning checks, `budget.witness.json` |
| B4 checkpoint tail | `B4CheckpointTailTests` (7), incl. the valid interrupted case: 6 distinct jobs, 60 evaluations | s27a (damage → fail closed), s27b (6 jobs, 60) | `supervisor.py` high-water mark, `verify_checkpoint`; `fixtures/worker.py` verifier |
| B5 inputs | `B5InputTests` (8), incl. 95 GiB free with peaks 0 (refusal, 77), −10 and NaN (invalid input, 2); thresholds 100/120 GiB kept | s28a, s28b | `util.py`, `manifest.py`, `campaign.py` `disk-admit`, `supervisor.py` admission |
| B6 gate accounting | `B6GateTests` (11) | s28d–f, s27b | `budget.py` `gate_close`/`close`; `supervisor.py` `gate` |
| B7 measured time | `B7ElapsedTimeTests` (3): 0.20 s job, 0.05 s reserved → real time, incident, admission stopped; ordinary under-budget settlement; monotonic, never clipped | s28c (1.0 s vs 0.2 s) | `fixtures/worker.py` |
| B8 handoff | `B8HandoffTests` (3): policy §16 phrases, manifest verified on extraction (CRC not enough), names per kind and no overwrite | s24 (A2) | `supervisor.py` `verify_zip`, `handoff_name_problem`; policy §16 |

## 3. Unit tests

`python3 -B -W error::ResourceWarning -m unittest -v test_ops01a test_campaignops test_ops01b` (cwd `tools/campaign/tests`):
**115 tests, OK** (`checks/unit-tests.output.txt`). The README's `python3 -I -B -m unittest discover -s
tools/campaign/tests` from the repository root also gives 115, OK. Before the fix, the frozen `test_ops01b.py` gave 41
failures and 3 errors with 10 regression guards passing (`baseline-failures/`).

## 4. End-to-end example

`python3 -I -B tools/campaign/examples/run_example.py`: complete at Gate EXAMPLE, including the bounded heap-OOM memory
retry and the ledger close; its root removed; 0 `mtcex*` units before and after (`checks/example-campaign.output.txt`).

## 5. Static checks and compatibility

- **Static check** (OPS01A's stdlib checker, reused unchanged): 26 files, 2 findings — `shutil` and `SS` imported but
  unused in the frozen `tests/test_ops01b.py`, left unchanged because the file is frozen. Product code: 0 findings
  (`checks/static-check.output.txt`).
- **Manifests across versions** (`checks/compat-probe.output.txt`): the 2.0.0 snapshot accepts 98 of the run's 99
  manifests (refusing only s11's deliberately oversized one) and a manifest with the new `monitor` keys; 2.1.0 refuses
  the same one plus `s28a-bad-peak` (B5). 2.1.0 accepts all 28 manifests of OPS01A's official run.
- **Ledgers across versions** (`checks/ledger-rollback-probe.output.txt`): the 23 ledgers without a gate `close` record
  get identical verdicts from 2.0.0 and 2.1.0; the 45 closed ledgers are reported corrupt by the 2.0.0 reader
  (unknown record kind `close`), fail closed. Effect and handling: `ROLLBACK.md` §3.

## 6. GPU policy, enforcement and pins (unchanged)

| Check | Result | Evidence |
|---|---|---|
| `node --no-maglev --experimental-transform-types src/gpu-backend/compat.ts --digest`, before / after | `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86` both times | `baseline/compat-digest-before.txt`, `checks/compat-digest-after.txt` |
| Pinned files `config/gpu-backend/acceptance.json`, `package.json`, `src/gpu-backend/tests/policy.test.ts` | `sha256sum -c` OK | `checks/pinned-files-after.check.txt` |
| `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` (with the MERGE GATE) | 11/11 pass | `checks/policy-test.output.txt` |
| Changes under `src/`, `config/`, `package*.json`, `tsconfig.json`, `research/` against `main` | none | `git diff --name-only origin/main HEAD -- …` (0 files) |

## 7. No market data, no GPU evaluation, no external notification, no host disruption

- **Market data: none read.** The worktree's `data/` holds only the tracked `partitions.json` (no market data); the fixtures generate synthetic data; the only TypeScript run
  was the policy test and `compat.ts --digest` (source files and the acceptance record).
- **GPU: zero evaluations.** The only GPU contact was the read-only `nvidia-smi` VRAM telemetry used for admission.
- **Notifications:** loopback sinks only; no owner sink is configured.
- **No reboot, logout, shutdown, suspend or user-manager restart**; host restarts were simulated (s08). Only `mtcacc*` and
  `mtcex*` units were started or stopped by the tests; the production watchdog and root were untouched by testing.
- **Not run:** the full `npm test` and Strategy Lab e2e (no TypeScript change; parts read market data); a real reboot;
  phone delivery.

## 8. `main` integration

The commit is `b0129ece3ac4b571727b0e49f8f76ebbe058317e`, parent `12cc9711` (a fast-forward push; `git ls-remote origin
main` → `b0129ece…`). It was built with a temporary index from the task branch at `f1abf51a`: tree `b11a7e0a…`, exactly
25 files.

- **Contains:** `tools/campaign/**` (15 modified, 3 added: `campaignops/faults.py`, `fixtures/make_handoff.py`,
  `tests/test_ops01b.py`; none removed); `docs/research/CAMPAIGN_OPERATIONS.md` (2.1.0), `docs/research/ROADMAP.md`,
  `CLAUDE.md` (policy version in the campaign heading); `docs/engineering/campaign-operations-ops01b/{README, PLAN,
  ACCEPTANCE_MATRIX, AMENDMENTS, ROLLBACK}.md` and `brief/OPS01B_BRIEF.md`.
- **Leaves out:** evidence, `VERIFY`, `REPORT`, `NEXT`, `DELIVERY`, `WORK_RECOVERY` and the ZIP.
- **Checks:** an extraction of the tree has tool digest `e566dae3…` and passes the 115 unit tests (with the documents
  the discoverability test reads); every earlier handoff ZIP on `main` (OPS01's `53e02ffd…` and eight others) is
  byte-identical to `12cc9711`; outside `tools/campaign/` and the OPS01B directory only `CLAUDE.md`,
  `CAMPAIGN_OPERATIONS.md` and `ROADMAP.md` changed.
- `main` was merged back into the task branch (`5479ebcc`; the tree is unchanged by that merge).

## 9. Research branch integration

**Preconditions** (owner's checkout, `research/multi-security-d1-pool` at `d7cf580c` = `origin`): no tracked change (the
untracked directories were left untouched); no campaign on the production root; no MSD1 process (the only long-running
Node process is Strategy Lab, served from its release checkout); merge base `12cc9711`; no file changed on both sides;
`git merge-tree --write-tree` clean (tree `5fc13560…`).

**Actions:** `git merge --no-ff origin/main` → `22a6e687…`, tree equal to the dry run; no file under `research/`,
`src/`, `config/`, `package*.json` or `tsconfig.json` changed by it. Then only the study's living `ROADMAP.md` and
`RESEARCH_RECOVERY.md` were edited → `8ec0c924658756c63b9d0b29700ea1ce88de93fe`, pushed; `git ls-remote` gives the same
id.

**Checks** (`evidence/research-integration/`; all read-only):

| Check | Before the merge (`d7cf580c`) | After the merge (`22a6e687`) | After the edits |
|---|---|---|---|
| `seal-protect.ts --check` | protected 1,673; restored 0; content differs 0; earlier-seal-only 0; absent 11; untracked-or-modified 43 | identical (same listed files) | identical |
| `security-discovery04/CHECKSUMS.sha256` (run from its directory) | — | 5,616/5,616 OK | — |
| study `CHECKSUMS.sha256` (from the repository root) | — | 1,253/1,253 OK | 1,253/1,253 OK |
| SD04 code digest (`digest_check.ts`, `GPU_POLICY_PURPOSE=diagnostic`) | — | `c7cb2a5c…` = AM4 freeze = A3, `ok: true` | — |
| GPU compat digest | `21bd4272…` | `21bd4272…` | — |
| campaign tool digest in the checkout | `efc24c83…` | `e566dae3…` | — |

- The 11 absent sealed files and the 43 untracked-or-modified entries are pre-existing (git-ignored `.cache` files; no
  tracked deletion) and identical before and after.
- `security-discovery04/continuation-am4/CHECKSUMS.sha256` is the point-in-time record of the AM4 stop (2026-12-12):
  53/66 OK; the same 13 lines (the living `ROADMAP.md` and append-only ledgers that grew when the campaign resumed on
  2026-12-13) already fail at `d7cf580c` — unchanged by OPS01B (`am4-point-in-time-checksums.output.txt`).
- `CHECKSUMS.external.sha256` lists market-data files and was not read.
- A first SD04 checksum run from the repository root failed on relative paths (a command error, not a finding); its output
  is kept as `sd04-checksums.wrong-cwd.output.txt`.

## 10. Production watchdog deployment

Evidence: `evidence/deploy/`.

**Preconditions (checked at 18:27:08Z):** `campaign.py status`: no campaigns on the production root (`status-before.txt`);
exactly one `mt-campaign-watchdog.timer` and no `mtcacc*`/`mtcex*` unit (`units-list-before.txt`); installed snapshot
`efc24c8304ad1f1d` with its last pass 28 s earlier (`watchdog-status-before.txt`); no unresolved worker and no pending
cleanup (the acceptance and example runs had ended with no unit left); the source tree (the owner's checkout at
`8ec0c924`) had tool digest `e566dae3…`; no `MT_CAMPAIGN_TEST_FAULTS` in the environment.

**Action** (18:27:15.8Z–18:27:16.1Z), with the PATH already recorded in the unit:

```bash
env PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B tools/campaign/campaign.py install-watchdog
```

It added the read-only snapshot `.tools/e566dae3817bd59c` and rewrote only the tool's own two unit files, then ran
`daemon-reload` and `enable --now` on the timer (`install-watchdog.output.txt`). No reboot, logout, user-manager restart
or other service was touched.

**Results:**
- **Unit files** (`units-before/`, `units-after/`, `units.diff.txt`): the service differs only in the `ExecStart`
  snapshot path (`efc24c8304ad1f1d` → `e566dae3817bd59c`); the timer is byte-identical; neither contains a test-fault
  variable.
- **Snapshots** (`snapshot-verify.txt`): `2ea226df…` (OPS01), `efc24c83…` (OPS01A) and `e566dae3…` (OPS01B) each verify
  against their digests, every file mode 0444. Both earlier releases are kept for rollback (`ROLLBACK.md` §1).
- **Timer:** `enabled`, `active`; exactly one `mt-campaign-watchdog.timer` (`units-list-after.txt`): no duplicate
  watchdog.
- **Three successive normal-interval passes from the replacement** (`journal-after.txt`, `watchdog-log-tail-after.txt`,
  `watchdog-json-after.json`): started at 18:27:40.60Z, 18:28:41.60Z and 18:29:42.60Z (61 s apart), each `Finished` in
  about 0.1 s with no error; `watchdog.json` passes 1474 → 1477. `systemctl show` after the third pass: `ExecStart` names
  `.tools/e566dae3817bd59c`, `Result=success`, `ExecMainStatus=0` (`systemctl-show-after.txt`). `watchdog-status` and
  `status` afterwards: last pass 20 s ago, no campaigns.
- **Cosmetic, unchanged since OPS01:** the journal warns `Invalid URL, ignoring: file:docs/research/CAMPAIGN_OPERATIONS.md`
  for the `Documentation=` line; it has no effect.
- **Rollback:** `ROLLBACK.md` §1 (reinstall from `.tools/efc24c8304ad1f1d`; only when no campaign is active).

## 11. Clean shutdown

- After every harness run and the example: no `mtcacc*` or `mtcex*` unit (matrix `unitsLeftAfterRun: []`;
  `units-list-after.txt`).
- The recorded run's temporary root was removed by the harness; the three kept development roots were removed after
  their evidence was copied (`~/.cache/mt-campaign-acceptance/` is empty); the example removed its root.
- The OPS01A baseline export (`~/.cache/ops01b-baseline/`) and this assignment's worktree are removed at the end
  (`WORK_RECOVERY.md`).

## 12. Campaign policy for this assignment

OPS01B ran no detached work: every command, including the 3.5-minute acceptance run and the watchdog-pass wait, was
started from the session and watched to its exit in the same session (the policy's opt-out for short interactive work,
as in OPS01A). No production campaign was created; the candidate was never its own monitor (the tests used their own
transient watchdog on disposable units while the OPS01A production watchdog stayed in service until the deployment).
