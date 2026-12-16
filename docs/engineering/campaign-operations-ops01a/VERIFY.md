# OPS01A — verification

## How to read this file

- **Provenance.** Every check below was run independently on Apollo during OPS01A (2026-12-16, UTC). Results marked
  *inspection* were read from files. Evidence paths are relative to this directory.
- **Simulated versus real.**
  - Real: systemd user units, signals, the supervisor, the watchdog and the attempt entry points.
  - Simulated: the fixture workers and the job adapter (synthetic work), free disk space (an injected test metric),
    host restarts (a changed boot id) and notification endpoints (loopback HTTP servers on 127.0.0.1).

## 1. Official acceptance matrix on real systemd units

The command, from the worktree root:

```bash
python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence docs/engineering/campaign-operations-ops01a/evidence/acceptance/run-20261216T093845Z --parallel 25
```

**Run identity.**

| Field | Value |
|---|---|
| Run id | `20261216T093848Z` (the evidence directory carries the launch-time name `run-20261216T093845Z`) |
| Time | 2026-12-16T09:38:48.623Z → 09:42:21.942Z (3 min 33 s) |
| Host and boot | `apollo`, boot `e3c1c36e…`, linger `yes` |
| Repository | HEAD `9fb6513c`, a committed and clean tree |
| Tool | digest `efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78` (the tool delivered to `main`) |
| Parallelism | 25 scenarios in parallel |

**Result: 25/25 PASS, 158 checks, 0 failed. Units left after the run: none.**

**Evidence.**
- `acceptance-matrix.json`, sha256 `ce1f0ef945dac338b3bc76c95066795d528a8a47981160bfcbde18136ef78118`.
- `runner-output.txt`, sha256 `200eb601cbee2a274fc1fa5b8c517067eb9a9d4ab8eb262f70c1b2c2c9e3d180`.
- One directory per scenario, as in OPS01:
  - every CLI call with its exit code and output;
  - each fixture campaign's `status.json`, `events.jsonl`, identity, budget ledger and notification logs;
  - every attempt's `output.txt`, `progress.jsonl` and `exit.json`;
  - the watchdog log.

| Scenario | What it shows | Result | Duration (s) | Checks |
|---|---|---|---|---|
| s01 | terminal or agent disconnect | PASS | 20.2 | 4 |
| s02 | controller (supervisor) killed; restart latency 0.65 s | PASS | 23.6 | 4 |
| s03 | worker exits unexpectedly (continues through the checkpoint verifier) | PASS | 11.2 | 6 |
| s04 | hang or stall versus slow progress | PASS | 66.7 | 5 |
| s05 | small-heap Node exhaustion, memory steps, a real cgroup OOM kill | PASS | 26.2 | 6 |
| s06 | crash after output, before the completion marker | PASS | 16.1 | 3 |
| s07 | repeated identical failure; bounded retries | PASS | 36.5 | 3 |
| s08 | supervisor and watchdog restart; simulated host restart; **crash-loop leftover worker safe-stopped by the product** | PASS | 202.0 | 14 |
| s09 | duplicate launch | PASS | 8.1 | 7 |
| s10 | pause, stop, owner gate | PASS | 51.9 | 7 |
| s11 | hard caps, disk reserve, inadequate memory | PASS | 22.4 | 7 |
| s12 | altered or missing seal, parity failure, data boundary | PASS | 23.7 | 6 |
| s13 | forecast double count; empty remaining work; impossible forecast | PASS | 18.7 | 5 |
| s14 | GPU-like stage through full downstream delivery (synthetic CPU) | PASS | 31.8 | 4 |
| s15 | notification sink unavailable | PASS | 14.0 | 4 |
| s16 | successful completion | PASS | 11.7 | 4 |
| p1 | production intervals: heartbeat gaps 15.0–15.3 s, watchdog pass gaps 60.0–60.5 s, restart after a supervisor kill in 49.4 s | PASS | 213.3 | 4 |
| s17 | F2 checkpoint verification before any continuation | PASS | 13.6 | 11 |
| s18 | F1 hard caps at job boundaries; ledger integrity | PASS | 36.2 | 15 |
| s19 | F3 first heartbeat; safe stop of unsupervised workers; ownership | PASS | 103.3 | 12 |
| s20 | F4 terminal notifications: late, failed, deduplicated | PASS | 32.5 | 4 |
| s21 | F4 slow endpoint: heartbeat gaps 2.1–2.3 s, watchdog restart in 4.14 s | PASS | 35.5 | 3 |
| s22 | F5 meaningful progress milestones | PASS | 25.6 | 9 |
| s23 | F6 runtime disk reserve at stage, job and run time | PASS | 62.3 | 7 |
| s24 | handoff ZIP marker; local-only notifications | PASS | 9.0 | 4 |

**Resources.**
- Peak memory over all 116 attempts: 293,785,600 B. This was s05's legacy stage at its preapproved 512 MiB heap step,
  the deliberate memory test.
- Free space on `/`: 218 GiB after the run.

## 2. Baseline reproduction (before any fix) and the non-official trial runs

**Baseline**, run on the unchanged OPS01 tool (`2ea226df…`), exported to a disposable directory:

| Reproducer | Result | Evidence |
|---|---|---|
| F1 probe `f1_budget_repro.py` | 15 of 16 cases DEFECTIVE | `evidence/repro/f1-baseline.json` |
| F2 and F6 real-unit reproducer | both defects shown: a continuation with no verification, and a gate reached on a corrupted checkpoint; `disk-stop` recorded while the stage kept launching jobs | `evidence/repro/baseline-f2-f6/` |
| New expectations s08, s17–s24 | 0 of 9 scenarios PASS; 42 of 57 checks failed | `evidence/repro/baseline-acceptance/` |
| Unit tests on the baseline | 61 tests: 8 failures, 23 errors | `evidence/repro/unit-baseline.txt` |

**Trial runs** during development are non-official evidence, kept in `evidence/trials/`. No failure was hidden;
each one led either to a product fix or to a documented harness amendment:

| Trial | Tool | Result | Disposition |
|---|---|---|---|
| 1 (`20261216T092753Z`) | `e1e294a9…` | s17, s22 PASS; s18, s24 FAIL | s18: the synthetic adapter lacked its output directory (fixture amendment A2). s24: the gate's handoff event passed `kind` twice (**product fix**: `handoffKind`). |
| 2 (`20261216T092956Z`) | `7f278393…` | s08, s18, s19 PASS; s20, s21, s23, s24 FAIL | s20 and s21 shared one HTTP handler class across concurrent scenarios (harness amendment A3). s23(c): the preflight refused the start before stage admission could be tested (harness amendment A4). s24: see trial 3. |
| 3 (`20261216T093449Z`) | `fa82f26e…` | s21 PASS; s20, s23, s24 FAIL | s24: in local-only mode the terminal notification stayed in the outbox (**product fix**: local-only entries are closed at once, and terminal notifications are queued before the terminal state is published). s23(d): a worker-side admission refusal ended the attempt between two supervisor samples, so `disk-stop` was not recorded (**product fix**: the disk is sampled when an attempt ends unsuccessfully). s20: the harness matched a non-ASCII title fragment that the ASCII `Title` header can never carry (harness amendment A5). |
| 4 (`20261216T093721Z`) | `efc24c83…` (final) | s18, s20, s23, s24 PASS | — |

While trial 2 ran, the F1 probe also showed one more product gap: an overrun incident was not traceable from the
ledger text. Settlement and charge records now list the incidents they open, and replay verifies them.

**Frozen expectations** (`evidence/frozen-expectations/`):
- The unit tests are byte-identical to the frozen copy.
- The amendments A1–A5 are exactly the differences in the fixtures and the harness (`AMENDMENTS.md`).
- No assertion was weakened.

## 3. Unit tests

```bash
cd tools/campaign/tests && python3 -B -W error::ResourceWarning -m unittest -v test_ops01a test_campaignops
```

**61 tests, all OK, no ResourceWarning:** the 26 OPS01 tests and 35 OPS01A tests (`evidence/checks/unit-tests.log.txt`).
`TRACEABILITY.md` maps the OPS01A classes to F1–F6 and H.

The same 61 tests also pass on an extraction of the `main` integration commit (`12cc9711`).

## 4. End-to-end example campaign

```bash
python3 -I -B tools/campaign/examples/run_example.py
```

Evidence: `evidence/checks/example-campaign.log.txt`.

**Result: COMPLETE at `Gate EXAMPLE`.**
1. `chains-bounded` succeeded.
2. `chains-legacy` hit `heap-oom` and succeeded on its preapproved memory step.
3. `compare` confirmed identical outputs (`97ac5611…`).
4. The gate verified the deliverables.

No `mtcex*` unit was left, and the temporary directory was removed.

## 5. Static checks and compatibility

- **Static check.** No linter is installed and no dependency may be added. A standard-library check
  (`evidence/checks/static_check.py`) covers syntax, unused imports, undefined names, duplicate definitions and bare
  `except`. It was first shown to catch planted examples. Result over 25 files: **0 findings**
  (`evidence/checks/static-check.output.txt`). Every file also compiles.
- **1.0.0 compatibility.** The OPS01 snapshot's `manifest.normalize` accepts all 28 policy-2.0.0 manifests of the
  official run. These include 8 with `checkpoint.verify`, 27 with a milestone contract, 21 with caps and 1 with a
  handoff (`evidence/checks/compat-1.0.0-probe.output.txt`). Under 1.0.0 the new fields are simply not enforced.
- **F1 probe on the final tool** (`efc24c83…`): 0 defective, 14 sound, 2 "unknown" (`evidence/after/f1-final.output.txt`).
  The two unknowns are an infinite cap and a duplicate reservation id. Both are now refused (`BudgetConfigError`,
  `LedgerCorrupt`); the probe only labels them "unknown" because its baseline expectation was a different refusal.

## 6. GPU policy, enforcement and pins (unchanged)

| Check | Result | Evidence |
|---|---|---|
| `node --no-maglev --experimental-transform-types src/gpu-backend/compat.ts --digest` before / after | `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86` both times, **unchanged** (also on the merged research branch) | `evidence/baseline/compat-digest-before.txt`, `evidence/checks/compat-digest-after.txt`, `evidence/research-integration/compat-digest-research.txt` |
| Pinned files `config/gpu-backend/acceptance.json`, `package.json`, `src/gpu-backend/tests/policy.test.ts` | `sha256sum -c` OK | `evidence/baseline/pinned-files-before.sha256.txt`, `evidence/checks/pinned-files-after.sha256.txt` |
| `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` (with the MERGE GATE) | **11/11 pass** | `evidence/checks/policy-test.log.txt` |
| Changes under `src/`, `config/`, `package*.json`, `tsconfig.json`, `research/` (task branch against `f6500133`) | none | `git diff --name-only` |

## 7. No market data, no GPU evaluation, no external notification, no reboot

- **Market data: none read.**
  - The worktree is data-less.
  - The fixtures generate their own synthetic data.
  - The tests run are the `tools/campaign` unit tests, the acceptance runner, the example, the reproducers, the GPU
    policy test (source files and the acceptance record only), `compat.ts --digest` (source digests) and the SD04 code
    digest (source import closure).
  - The research-side checksum checks covered only committed study files. `CHECKSUMS.external.sha256`, which lists
    `data/*/data.csv`, was deliberately not verified.
- **GPU: zero evaluations of any kind.** s14's "GPU-like" stage is a synthetic CPU fixture. The only GPU contact was the
  read-only `nvidia-smi` VRAM telemetry used for admission.
- **Notifications: no external configuration.** `~/.config/margin-trading/` does not exist. Every sink in the tests was a
  loopback server or a closed loopback port.
- **No reboot, shutdown, suspend, logout or user-manager restart.**
  - The watchdog deployment used `systemctl --user daemon-reload` and `enable --now` on its own timer only.
  - Host restarts in s08 were simulated.
- **No unrelated workload was touched.**
  - The harness lists and stops only `mtcacc*` units, and the example only `mtcex*` units.
  - The production watchdog was never killed.
  - No campaign existed on the production root (`evidence/deploy/status-before.txt`).
- **Not run (exclusions):**
  - the full `npm test` and the Strategy Lab e2e suites: no TypeScript or app change was made, and parts of those
    suites read market data;
  - a real reboot (an owner decision);
  - phone delivery (deferred by the owner).

## 8. `main` integration

The commit is `12cc9711d4c4d151b91525c0af3c2db330252920`, parent `f6500133` (a fast-forward push). It was built with a
temporary index from `d8185b82` on this branch: exactly 27 files.

**What it contains:**
- `tools/campaign/**`;
- `docs/research/{CAMPAIGN_OPERATIONS,ROADMAP,STUDY_PROTOCOL_TEMPLATE}.md`;
- `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md` and `docs/claude/context-recovery.md`;
- `docs/engineering/campaign-operations-ops01a/{README,PLAN,TRACEABILITY,ROLLBACK}.md` and `brief/`.

**What it leaves out:** no evidence, bundle, ZIP, `SUMMARY`, `REPORT`, `VERIFY`, `NEXT` or `WORK_RECOVERY` file.

**Checks:**
- `git ls-remote origin main` → `12cc9711…`, equal to the local commit.
- OPS01's ZIP is still on `main`, byte-identical: sha256 `53e02ffde88f3aaa0065dfb644fbebad9aca45186f514a1be8b93bbf53c9f142`.
- An extraction of the commit passes the 61 unit tests, with tool digest `efc24c83…`.
- `main` was then merged back into this branch (`1e50170e`; the tree is unchanged by that merge).

## 9. Research branch integration

**Preconditions.** In the owner's checkout (`research/multi-security-d1-pool`, `f84eec5e`):
- no tracked change; the untracked directories were left untouched;
- no campaign and no MSD1 process running;
- no overlap between the files changed on `main` and on the branch since their merge base `eff9eb95`;
- `git merge-tree` showed a clean merge.

**Actions.**
- `git merge --no-ff` of `12cc9711` → `d7dc04b2`, the same tree as the dry run (`566b5bca`). The merge changed no file
  under `research/`, `src/`, `config/` or `package.json`.
- Seal checks (`evidence/research-integration/`):
  - `seal-protect.ts --check`: restored 0, content differs 0, matches-an-earlier-seal-only 0, 1,673 protected. 43
    entries are untracked or modified: git-ignored `.cache` files at mode 0444. 11 sealed files are absent, none of
    them a tracked file (git shows no deletion), so the merge cannot have caused them.
  - `security-discovery04/CHECKSUMS.sha256`: 5,616/5,616 OK.
  - The study's `CHECKSUMS.sha256`: 1,253/1,253 OK.
  - SD04 code digest: `c7cb2a5c…` = AM4 freeze = A3, `ok: true`.
  - GPU compat digest unchanged.
- Then only the living `ROADMAP.md` and `RESEARCH_RECOVERY.md` of the study were edited (neither is in a `CHECKSUMS`
  file). The checks were rerun with the same result.
- The resulting commit `d7cf580c90a6c3128e7d5890902dd4c5c41cc836` was pushed; `git ls-remote` gives the same id.

## 10. Production watchdog deployment

Evidence: `evidence/deploy/`.

**Preconditions (checked):**
- `campaign.py status`: no campaigns on the production root (`status-before.txt`).
- Exactly one `mt-campaign-watchdog.timer`, and no `mtcacc*` or `mtcex*` unit (`units-list-before.txt`).
- The installed snapshot was `2ea226df9112d422` (`watchdog-status-before.txt`).
- The source tree (the owner's checkout after the research merge) had digest `efc24c8304ad1f1d…`.

**Action** (2026-12-16T09:48:34Z), using the PATH already recorded in the unit:

```bash
env PATH=/home/chad/.local/bin:/usr/local/bin:/usr/bin:/bin /usr/bin/python3 -I -B tools/campaign/campaign.py install-watchdog
```

This added the read-only snapshot `.tools/efc24c8304ad1f1d` and rewrote only the tool's own two unit files. It then ran
`daemon-reload` and `enable --now` on the timer (`install-watchdog.output.txt`). There was no reboot, logout,
user-manager restart or broad service stop.

**Results:**
- **Unit files** (`units-before/`, `units-after/`): the service differs only in the `ExecStart` snapshot path; the timer
  is byte-identical.
- **Snapshots:** both verify against their digests (`2ea226df…`, `efc24c83…`), and all their files are mode 0444. The
  previous snapshot is kept for rollback (`ROLLBACK.md`).
- **Timer:** `enabled`, `active`; exactly one `mt-campaign-watchdog.timer` in `list-timers`, so no duplicate watchdog
  (`units-list-after.txt`).
- **Real passes after the install** (`passes-after-install.txt`, `journal-after.txt`, `watchdog-json-after.txt`): at
  09:49:20.68Z, 09:50:21.68Z and 09:51:22.67Z, about 61 s apart, each `Finished` with no error.
- **The 2.0.0 code ran.** `watchdog.json` now has the `lastDelivery` record that only 2.0.0 writes (`configured: false`:
  no sink). `watchdog-status` reports a last pass under 15 s ago (`watchdog-status-after.txt`).
- **Cosmetic, unchanged:** the journal warns `Invalid URL, ignoring: file:docs/research/CAMPAIGN_OPERATIONS.md` for the
  `Documentation=` line. The same line is in the 1.0.0 unit, and it has no effect.

## 11. Clean shutdown

- After every harness run, `systemctl --user list-units --all 'mtcacc*'` showed 0 units. The matrix records
  `unitsLeftAfterRun: []`.
- After the example, there were 0 `mtcex*` units.
- The disposable roots under `~/.cache/mt-campaign-acceptance/` were removed. The kept trial roots were removed after
  their evidence was copied, and the baseline tool export is removed at the end (`WORK_RECOVERY.md`).
