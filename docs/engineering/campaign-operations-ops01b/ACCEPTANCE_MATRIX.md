# OPS01B acceptance matrix — real systemd user units (frozen before the implementation)

Runner: `tools/campaign/acceptance/run_acceptance.py` (prefix `mtcacc`, compressed intervals: heartbeat 2 s, stale 8 s,
restart 16 s, transient watchdog 5 s; P1 keeps the production 15 s / 60 s demonstration). All 25 OPS01A scenarios
(s01–s16, p1, s17–s24) are rerun unchanged except where an amendment below names a stronger equivalent. Faults are
injected only through `MT_CAMPAIGN_TEST_FAULTS` (a JSON file on the scenario's temporary root; every hit is recorded as
a `test-fault-injected` event and in the file's `.state.json`), never into production units or state. Labels: **real**
(no fault), **injected** (a declared fault at a declared boundary).

## Fault points (test-only; inert unless `MT_CAMPAIGN_TEST_FAULTS` names an existing file)

| Point | Where | Actions |
|---|---|---|
| `supervisor-launch` | `launch_supervisor`, before `systemd-run` | `fail` (a SystemdError) |
| `watchdog-after-record` | watchdog, after the restart attempt is persisted, before the launch | `exit` (the pass process dies) |
| `attempt-start` | `launch_attempt`, before `systemd-run` | `bad-property` (`MemoryMax=not-a-size`: systemd refuses the unit) |
| `attempt-after-start` | `launch_attempt`, after `systemd-run` returned | `timeout` (client timeout after the start), `exit` (the supervisor dies before identity capture) |
| `attempt-show` | every property read of an attempt unit by the supervisor | `fail` for `seconds` from the first hit |

## Scenarios

| Id | Item | Kind | Setup | Assertions (each one check) |
|---|---|---|---|---|
| s25a | B1 | injected | live worker (job reservations), supervisor SIGKILLed, every watchdog relaunch fails, limit 5 | exactly 5 restart attempts recorded `failed` and 5 fault hits (no sixth relaunch); `watchdog-escalation`; a `blocker` notification; safe stop requested with verified ownership and completed; worker unit gone; no open reservation; campaign failed |
| s25b | B1 | injected | relaunch fails twice, then succeeds | attempts `failed, failed, started`; no escalation; campaign complete |
| s25c | B1 | injected | the first relaunching pass dies after persisting its attempt | attempts `interrupted, started`; campaign complete |
| s25d | B1 | injected | supervisor never beats (stall) and every relaunch fails | the recognized hung unit stopped; 5 attempts; escalation; campaign failed; no unit left |
| s26a | B2 | injected | property reads of the new attempt fail for 6 s | attempt recorded `uncertain` with its launch id; reservation open meanwhile; adopted from launch evidence (InvocationID equal); campaign complete; stage reservation closed once |
| s26b | B2 | injected | systemd refuses the unit (bad property) | proven non-start: no unit, no launch evidence; reservation settled 0 `not-started`; campaign failed (`launch`) |
| s26c | B2 | injected | client timeout after a real start | `uncertain`, then adopted; complete; one settlement |
| s26d | B2 | injected | the supervisor exits right after `systemd-run` (no identity recorded) | the watchdog relaunches the supervisor; the attempt adopted from evidence; complete; one settlement |
| s26e | B2 | injected | reads fail for 20 s; meanwhile the real worker is stopped and a foreign unit takes its name | critical unresolved; the foreign unit never stopped; resume refused; after the owner stops it: resolved; the attempt finalized with its reservation charged once |
| s26f | B2 | injected | reads fail for 15 s while the worker finishes | finalized from exit evidence; stage and campaign complete; one settlement with the reported usage |
| s27a | B4 | real + test damage | continue stage, 6 jobs × 10 evaluations, attempt 1 exits 75 after 3 jobs (backoff 30 s); the newest checkpoint deleted during the backoff | the supervisor fails closed before attempt 2 (no attempt 2, 3 reservations, spent 30) with the verifier's evidence |
| s27b | B4 | real | same without damage | attempt 2 resumes; 6 distinct jobs settled complete once; spent 60; complete; ledger closed |
| s28a | B5 | real | manifest `diskPeakGiB: -10` | `init` exit 2, nothing created |
| s28b | B5 | real | job-level `disk-admit` with peak −10 (250 GiB injected) | helper exit 2; worker exit 70; no job done; campaign failed (integrity), not retried |
| s28c | B7 | real | 1.0 s jobs with 0.2 s `gpuJobSeconds` reserved | settled actual ≥ 1.0 s; overrun incident; job 1 refused (exit 3); campaign blocked (budget); no terminal record |
| s28d | B6 | real | cap 60 = 6 jobs × 10 | complete at exactly the cap; `close` is the last ledger record; a later `budget reserve` exit 3 |
| s28e | B6 | real | stage usage `abc` (malformed) | gate blocked (budget): no terminal record, no `delivery-complete`, no handoff state; after an owner acknowledgement and `resume`: complete |
| s28f | B6 | real | stage usage 80 against reserve 50 and cap 60 | gate blocked; after acknowledging both incidents and `resume`: still blocked (cap breach); spend recorded 80 |
| s24 (amended) | B8 | real | the ZIP stage builds a handoff with `SHA256SUMS` (fixtures/make_handoff.py); a second campaign's ZIP has a mismatching manifest | original s24 assertions unchanged; the mismatching ZIP fails the gate (integrity) with no handoff state |

Global: no `mtcacc` unit left after the run; every scenario's evidence collected (status, events, budget ledger and
witness, notifications, attempt records, fault state).
