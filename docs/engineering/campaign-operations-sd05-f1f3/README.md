# SD05 F1–F3 — campaign tool corrections (policy 2.1.1)

**What.** Three defects of the OPS01B campaign tool (`tools/campaign/`, policy 2.1.0, tool digest `e566dae3…`), found
by the owner's independent OPS01B review and reproduced, corrected under §3 of the MSD1-SD05 brief (`brief/BRIEF.md`,
sha256 `cf3d7ed889bbea2a1b62ff2958a8cfe81335235a50b3535db2ab227a0077d874`, owner authorization 17 December 2026). The
brief's §4 onward (the SD05 research study) is executed on the study branch, not here.

| Finding | Defect (2.1.0) | Correction (2.1.1) |
|---|---|---|
| **F1** lost supervision | a watchdog check that raised (for example an unreadable supervisor property) was logged as an error while the pass record stayed fresh; 13 failed checks over 720 simulated seconds produced no escalation, critical state or notice | per-campaign last successful check kept apart from the watchdog's liveness (`status.supervision`, `watchdog.json` `campaigns`); onset, count and reason persisted; the first pass at or after `monitor.launchQueryFailSeconds` (default 600 s) escalates to the unresolved critical state with a rate-limited local blocker; failed reads are never relaunch attempts; admission, launch, resume, reconcile, start, job admission (CLI and in-process ledger reservations, `helper disk-admit`) and the gate refuse while critical; reservations stay open; restored visibility is reconciled by the existing ownership and safe-stop rules |
| **F2** unit enumeration | a failed `systemctl list-units` (non-zero exit, empty or partial output) read as "no units"; a `reloading` unit was not running; the gate published success with a live worker, and startup reconciliation treated the failed listing as an empty one | a listing is authoritative (exit 0 in time, every line usable) or unknown; `reloading` is running; unknown blocks admission, orphan clearance, reservation reconciliation, the ledger close, terminal publication and delivery, is retried and escalates at the same bound (`status.enumeration`); both entry points |
| **F3** usage telemetry | duplicate fields in usage records were resolved by last-key-wins or record selection before inspection, so a possible 120 could be charged as 80 or as missing usage | duplicates are detected before selection (duplicated counter, repeated `amounts`, conflicting `kind` in either order, malformed later record); an ambiguous report is malformed telemetry: charged at least the reservation and the largest valid value; a cap breach stays blocked after acknowledgement |

Policy text: `docs/research/CAMPAIGN_OPERATIONS.md` §5 ("Supervision failures") and §15.8, change log 2.1.1. Rollback:
`ROLLBACK.md` here.

**Evidence** (study branch `research/multi-security-d1-pool`, `research/multi-security-d1-pool/security-discovery05/preliminary/`):
the archived OPS01B ZIP verified and the brief's Appendix A reproduced byte-identically (`baseline/`); the frozen
regression tests and their trials on the archived and corrected tools (`tests-frozen/`, `trials/`); the unit suite and
the disposable-unit acceptance runs (`acceptance/`); compatibility, GPU-policy, pinned-file and static checks
(`checks/`); the deployment record (`deployment/`). Its `VERIFY.md` (study `security-discovery05/VERIFY.md`) lists every
command and result.

**Independent review.** A read-only review of the first candidate (`0ab215ad`) found seven further defects and two
minor ones (R1 a live supervisor could overwrite the watchdog's escalation — the gate published success, a launch
passed the barrier, a stage completion or retry reverted `failed`, the loop never ended; R2 startup reconciliation
skipped the unit listing when the current attempt could not be read; R3 an unterminated final usage record was dropped
and a later usage record without amounts discarded an earlier valid one; R4 an adopted worker went unmonitored while
the listing was unknown; R5 an unknown-visibility critical state resolved as soon as the supervisor exited; R6 a failed
read inside a relaunch counted as a relaunch; R7 an unreadable status left only an error; minor: `refreshing` and
`maintenance` units, `disk-admit` on an unreadable status). Each was reproduced by a regression test before its
correction; the corrections are in the same 2.1.1 (policy §15.8, "Review"). A campaign id that extends another with a
dash shares its unit prefix (pre-existing, fails closed): documented as a known limitation, not changed.

**Tests added.** `tools/campaign/tests/test_sd05_f1f3.py` (31 tests, frozen before the product change and failing on
2.1.0) and `tools/campaign/tests/test_sd05_review.py` (23 tests for the review findings, frozen before their
corrections and failing on the first candidate); acceptance scenarios `s29` (F1) and `s30` (F2, with `s30d` for R5) on
real disposable units with the test-only fault points `watchdog-check` and `list-units` (`campaignops/faults.py`;
inert without `MT_CAMPAIGN_TEST_FAULTS`). Two existing assertions changed, both the policy's current-version string
(`test_ops01a.py:580`, `test_ops01b.py:1038`); no other existing assertion changed.
