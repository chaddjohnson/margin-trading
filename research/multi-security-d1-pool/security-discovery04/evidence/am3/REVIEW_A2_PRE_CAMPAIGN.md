# SD04 O1 continuation — independent pre-campaign code review (before code amendment A2 is sealed)

Reviewer: a fresh subagent with no access to the author's conclusions, given the protocol, the code and SD03's sealed banks
(no market data opened). Scope: the working tree during A2 preparation (`context.ts`, `doors.ts`, `jobs.ts` with AM3
edits; the reviewer read `stages.ts` before its A2 edits, so its line numbers refer to the HEAD version cde42143).
Completed 2026-12-12 (UTC). Nothing was edited or committed by the reviewer.

## Findings and dispositions

| # | Finding (reviewer) | Severity | Disposition in A2 |
|---|---|---|---|
| 1 | `usage()` pairs every `start` row with the FIRST later `end` of the same job name: a killed run followed by a resumed run double-counts the resumed wall time and drops the killed run's wall time (budget under-count). | budget-bound | FIX: a start pairs only with an end before the next start of the same job; an orphaned start is charged at its planned bound (hours and requested). |
| 2 | `readSizing` checks only `decision`; a missing/misnamed field makes `planned` NaN, and `launchRefusal`'s `x > limit` comparisons and EvalLab's `maxFresh` cap fail open on NaN; runner-ups and slice diagnostics silently vanish. Guards still read the 1.0.0 `sizing.json`. | protocol deviation, budget-bound | FIX: `readSizing` reads `sizing-AM3.json` and validates every field (plan A, runnerUps 1, diagnosticDraws 256, finite positive rates/overhead/parse, multipliers); every budget/disk guard is written NaN-refusing (`!(x <= limit)`); planned counts asserted finite integers before a job opens. |
| 3 | Disk estimate `planned × 2048` is about half the measured 3,871–4,213 bytes per evaluation. | budget-bound (disk guard) | FIX (already in the A2 working tree): `planned × ARCHIVE_BYTES_PER_EVAL (6,144) + datasetBytesOf(door)`. |
| 4 | Round B sends a door's whole P1 remainder (up to 4,375 × 257 ≈ 1.12M items) in one `evalMany`, ~550× the largest pilot call. | operational risk | FIX: chunked P1 calls in canonical order (deterministic keys; identical records; the per-call timing is summed). |
| 5 | One errored slice record on the previous fold's selection aborts the next cutoff's whole round A, although §9.4 blocks only the affected chain row. | crash (unlikely) | KEEP fail-closed: an errored slice record is an evaluation failure of an official job; the job stops, nothing is sealed, the chain controller stops for owner review. Disclosed; no silent continuation. |
| 6 | `runRoundB`/`runRoundC` never call `dropACache`, so all 462 round-A records stay in memory for the round process (~1 GB). | memory (low) | FIX: drop each door's round-A cache entry after use. |
| 7 | `tests/sd04.test.ts:352` expects a refusal at 23.6 h + 0.5 h; the AM3 ceiling is 55 h. | test | FIX: the test checks the AM3 ceiling (55 h) and the original ceiling is retained as a constant. |
| 8a | plan-C gives `rank: all.length` to every protected and centre-profit entry. | cosmetic | NOT CHANGED: plan records are not read for rank; disclosed in VERIFY. |
| 8b | `banks.ts:228` merges roles by label (the protocol says per id). Sealed banks verified unaffected (204 members, distinct ids). | cosmetic | NOT CHANGED (banks are sealed inputs; no effect). |
| 8c | `jobs.ts`: if `complete`, `release` or `dropDatasetOf` throws after `end('complete')`, a second `end` row is appended and `release` called again. | cosmetic | FIX: the end row is written once; a post-complete failure is logged as a separate `post-complete-error` row and re-thrown. |

## Checked and found correct (reviewer)

Worst-case counts (P1 centres 22,855 / 22,003 / 22,764 / 21,591; Plan A 32,475,807 requested; 5,544 jobs; 160,776 gate
charges; P2 2,996 centres = 1,180,424 requested per cutoff; census 1,388,649 / 936,209 / 1,148,099 / 1,148,099); strata
S1–S7; the sparse sampler; round A → plan-B → plan-C on synthetic data shaped like the real C19/C24 banks; the robust order
(identical to SD03); §8.2–§8.4; §9.1 slice semantics; §9.3 diagnostics order; the §6 instrument seeds; cursor alignment of
every call; identity checks; per-job planned bounds; causality (`foldGuard`, plan inputs never include slice records).
