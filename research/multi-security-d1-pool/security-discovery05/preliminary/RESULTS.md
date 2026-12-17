# SD05 preliminary phase (brief §3): results against F1–F3, installed and research versions

**Outcome: PASS. SD05 proceeds automatically (brief §3.5).** Times are UTC. "Mock" = an in-process unit test with
patched adapters; "injected" = a controlled fault on disposable `mtcacc` units; "real" = actual systemd execution.

## Versions

| What | Value |
|---|---|
| Engineering branch | `engineering/campaign-operations-sd05-f1f3` at `11bfd5f399b633c15c586e0939006c9b0139af86` (pushed, `ls-remote` equal), from `main` `b0129ece` |
| Commits | `0ab215ad` F1–F3 (policy 2.1.1) · `a71da3e6` OPS01B version assertion · `8bc06fc3` review corrections R1–R7 · `11bfd5f3` two unused test imports removed |
| `main` integration | `aad7470836c970f3c391dc66c7ebd8271283d9ef` (single-parent integration commit on `b0129ece`, tree identical to `11bfd5f3`; pushed, `ls-remote` equal) |
| Research branch | `research/multi-security-d1-pool` merge of `main`: `f2dcc43850efebc19038766d5f78da26d52a7eed` (tree `12d4b20b…` = the dry run's) |
| Tool digest (installed) | `ad6d5ffc513907ab2e117a35d4d05f7538c9bbd0d46e3932ce2b326724daf4aa`, snapshot `~/.local/state/margin-trading/campaigns/.tools/ad6d5ffc513907ab` (previous `e566dae3817bd59c`, `efc24c8304ad1f1d`, `2ea226df9112d422` kept) |
| Policy | `docs/research/CAMPAIGN_OPERATIONS.md` 2.1.1 (§15.8) |

## Findings

| Finding | Baseline `e566dae3` (frozen tests) | Corrected | Disposable-unit evidence |
|---|---|---|---|
| F1 per-campaign supervision vs watchdog liveness | fails (v3: 7 ok, 32 F, 6 E over F1–F3, `trials/t4…` `dcaf2429…`; Appendix A output reproduced byte-identically, `baseline/`) | `test_sd05_f1f3.py` + `test_sd05_review.py` pass (mock); unit suite 169/169 | acceptance s29 (12 checks, injected `watchdog-check` faults, real units): onset/count/reason in status, escalation at the first pass ≥ bound, critical refuses resume (2) and admission (3), local blocker, reservations kept, no relaunch counted, ownership-verified safe stop after visibility returned; healthy neighbour untouched |
| F2 unknown worker enumeration | fails (same trial) | as above; `reloading`/`refreshing`/`maintenance` count as running | acceptance s30a–d (5 checks, injected `list-units` faults at gate/reconcile/critical): nothing published while unknown, bounded escalation (kind `enumeration`), adoption by InvocationID without duplicate attempt, no reservation released while unknown, resolution only by an authoritative listing |
| F3 ambiguous usage telemetry | fails (same trial) | duplicate fields detected before record selection; reservation 80, cap 100, reports 120/0 → charged 120, breach blocks after acknowledgement; fractional time, integer counters, missing telemetry and idempotent retry preserved (mock tests) | covered by unit tests (the ledger is file-level; no unit fault needed) |
| Independent review of the candidate (R1–R7) | regression tests frozen first: v4 21 of 23 fail on `a71da3e6` (`trials/t5…` `e32cdd51…`); v5 (test-only fixture fix) 20 F + 1 E (`trials/t6…`) | v6 (imports only) 23/23 pass on `11bfd5f3` | acceptance s30d (critical listing) |

## Checks (final tree `11bfd5f3`)

| Check | Result | Evidence |
|---|---|---|
| Unit suite (115 baseline + additions) | 169/169 OK, 12.6 s | `acceptance/unit-suite-11bfd5f3.output.txt` |
| Acceptance (29 scenarios / 183 checks baseline) | 31/31 PASS, 200 checks (183 + 17), no unit left, 00:15:30–00:18:59 | `acceptance/run2/` (run1 = earlier candidate `0ab215ad`, 199 checks, kept) |
| End-to-end example campaign | complete at Gate EXAMPLE, no `mtcex` unit left (final tree, 00:24:35–00:25:04; candidate run kept) | `checks/example-campaign-final-ad6d5ffc.output.txt` |
| Compatibility (full sets, not samples) | OPS01 39 raw manifests, 6 ledgers; OPS01A 80 manifests (79 accepted, 1 deliberately oversized), 28 ledgers; OPS01B 99 manifests (97/2), 69 ledgers incl. p1, 46 closed: **0 differences** between 2.1.0 and 2.1.1 | `checks/compat-probe.final-8bc06fc3.output.txt` |
| GPU policy test | 11/11 | `checks/policy-test-final-8bc06fc3.output.txt` |
| Pinned files / GPU compat digest | `acceptance.json`, `package.json`, `policy.test.ts` unchanged; no file under `src/`, `config/`, `research/` changed; compat digest `21bd4272…` unchanged | `checks/pinned-files-final.txt`, `checks/compat-digest-final-8bc06fc3.txt` |
| Static check (stdlib) | only the 2 pre-existing findings in frozen `test_ops01b.py` | `checks/static-check-final.output.txt` |

The OPS01B count "80 prior raw manifest fixtures (79 accepted, one oversized)" is the OPS01A set; the OPS01B set has 99
(97 accepted, 2 deliberately refused). Historical reports are annotated here, never rewritten.

## Research-branch integration (`integration/`, before = `8ec0c924`, after = `f2dcc438`)

Identical before and after: `seal-protect.ts --check` 1,673 protected, restored 0, content differs 0; SD04
`CHECKSUMS.sha256` 5,616/5,616; study `CHECKSUMS.sha256` 1,253/1,253; AM4 point-in-time record 53/66 with the same 13
known lines as OPS01B recorded (ROADMAP, append-only ledgers and `tools/multi-security-d1-pool/sd04/stop_check.py`:
historical, not new); SD04 code digest `c7cb2a5c…` = AM4 freeze = A3; GPU compat digest `21bd4272…`. Only the tool
digest changed (`e566dae3…` → `ad6d5ffc…`). The merge changed 19 files, none under `research/`, `src/`, `config/`
or `package*.json`.

## Watchdog deployment (`deployment/`)

Idle and safe at 00:21:33 (only `sm02-cleanup`, complete; no foreign units or acceptance processes). `install-watchdog`
at 00:21:39 (exit 0). Service diff = the snapshot path in `ExecStart` only; timer unchanged; one timer, enabled and
active. Three successive normal-interval passes from the new snapshot: #1824 00:21:48, #1825 00:22:49 (61.0 s), #1826
00:23:50 (60.4 s), no campaign-level error, no failing check. Rollback: `docs/engineering/campaign-operations-sd05-f1f3/ROLLBACK.md`
(reinstall from `.tools/e566dae3817bd59c`).

## Not done or not verified

No reboot, logout or off-host notification (not authorized); host-restart recovery remains simulated. No fault was
injected against production units.
