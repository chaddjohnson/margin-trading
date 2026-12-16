# Amendments to the frozen test expectations (OPS01A)

The frozen files and their hashes are in `SHA256SUMS.txt` (first freeze and revision 2 are recorded in
`frozen-at.txt`; both came before any implementation change). Amendments made after the implementation began are listed
here. None of them weakens an assertion.

| # | Time (UTC) | File | Change | Why | Assertions affected |
|---|---|---|---|---|---|
| A1 | 2026-12-16T09:21:15Z | `tools/campaign/fixtures/worker.py` | `--quiet-phase J:S` now declares `expectSeconds = S + job-seconds + 1.5`, not `S` | The fixture declared only its silent sleep, then ran job J (0.5 s) before its next milestone. Its own declaration was therefore 0.5–1 s too short, and s22 (quiet phase) depended on poll timing. The deadline semantics are frozen by `MilestoneTests.test_bounded_phase_once_per_milestone` (now + min(expect, maxPhase)). A worker must declare the whole quiet span. | None: s22 still requires completion in one attempt with no progress-deadline, and the declared span (17 s) is still ≤ maxPhaseSeconds 20. |
| A2 | 2026-12-16T09:29:56Z | `tools/campaign/fixtures/job_adapter.py` | Creates the parent directory of `--output` before writing it (`os.makedirs(…, exist_ok=True)`) | The synthetic adapter crashed with FileNotFoundError after its last settlement when the work directory had no `out/`. The worker fixture already creates its output directory, so this was a fixture defect, found in the first trial run of s18 (every s18 campaign ended in "exit 1 has no declared class"). | None: every s18 check is unchanged. |
