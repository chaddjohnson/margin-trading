# AMENDMENTS — GPU Phase 11 (append-only)

Each entry: ID, UTC time, the change, why, which results existed, and its effect (standard 5.0.0 §0.2 [A]).

- **A1 (2026-12-04T00:55Z, gate D1, during the campaign; a defect of the adapted identity tool's run filter, not of the data,
  the evaluator or the enforcement).**
  - **What happened:** step 4 (`tools/gpu-phase11/dataset-identity.ts`) failed at 00:53:36Z: "38/38 named real-data runs
    and 34/42 emergency runs: dataset identical to GPU Phase 9 — FAIL". The 8 runs not "identical" are `B0-em` …
    `B7-em`, the one-ulp boundary doors.
  - **Why:** PROTOCOL.md §6 (step 4, gate D1) covers **real-data** runs ("every real-data run's dataset = Phase 9's (38
    named runs) and every emergency real-data run's = its door's"). The boundary doors are synthetic
    (`src/gpu-phase11/boundary.ts`: seeded one-ulp modifications of the Phase 5 fixtures, this study's own, like the
    fixtures S0–S7). Phase 9 has no such door, so no accepted dataset exists to compare them with. The tool adapted from
    Phase 9 excluded only `S<n>-` runs from the real-data scope.
  - **What did not fail:** all 38 named real-data runs are identical to Phase 9 (dataset, per-symbol data hashes,
    sessions, first and last session); all 34 emergency real-data runs deliver their door's accepted dataset; one
    binary. The boundary doors' parity is gate A1 (the summary's `emergencyBoundaryDoors` check passed).
  - **Results that existed:** steps 1–3, sealed or recorded, unaffected and kept: B1 (gb11 `2607f2bf…`, reproducible),
    the parity campaign 112 runs, 209,773 subjects, 0 mismatches, every summary check true.
  - **The change:** the tool excludes `B<n>-` runs alongside `S<n>-` from the real-data scope and lists them under
    `synthetic` (run, door, dataset, binary; the binary still counts towards "one binary"). Nothing else changed: no
    criterion, count, expectation, tolerance, data or code of the evaluator. Tool sha256 now `df9be901061936f9…`. An
    independent re-computation on the same files before the resume gave 38/38, 34/34, one binary.
  - **The failed attempt's evidence is preserved** in `results/superseded/dataset-identity-attempt-1/`: its sealed
    record `dataset-identity.json` (sha256 `7fb44919…`, also in `results/seals.jsonl`), the step log and the chain log
    through step 4.
  - **Effect:** the chain resumes with `START=4`, which reruns D1 and continues. Steps 1–3 are not rerun.
- **A2 (2026-12-04T02:12Z, gate EM2, during the campaign; a defect of the census tool's position identity, not of the engine, the
  port or the boundary doors).**
  - **What happened:** step 37 (`tools/gpu-phase11/boundary-census.ts`, seeds 0–7) failed at 02:09:20Z with 1,633
    targets and `bad: 1`: seed 6, `BOUNDARY-6:coarse:7`, D1:VGT, a 'below' low (one ulp under L_e = 2.5118856303151573)
    at bar 2 (14:32Z) of 2017-08-02 → "NO EXIT BY A LOW AT OR BELOW THE LEVEL".
  - **Cause (CPU diagnostic, scripts preserved below):** on the base fixture, that subject's trade #5 entered 2017-08-02
    at bar 1 (14:31Z), so the plan planted its low at bar 2. On the boundary door, another subject's planted 'below' low
    in session 132 creates a new trade (#9, stopped at once) for this subject, after which its next position (#10)
    enters session 134 at **bar 3** (14:33Z) at the same raw price 2.75 (the synthetic session's opens are all 2.75).
    The census identified "the same position" by entry session and raw entry only, so it took #10 for #5. The planted
    low precedes #10's fill and cannot trigger it. #10 behaved exactly per the sealed semantics: stopped the next session
    at its own level L_e(age 1) = 2.5127152266201587, loss exactly 8.75 %. The GPU reproduces the CPU bit for bit on
    this door (gate A1, run B6-em).
  - **The change:** the census identifies a target's position by entry session, **entry bar** (from the base-fixture
    run, which the census now repeats exactly as the plan does) and raw entry. Nothing else changed: no criterion, count,
    door, seed, subject, policy or code of the engine or the port. Tool sha256 now `a05921da79eedd45…`.
  - **Effect on the census (development run outside `results/` before the resume):** pass, `bad: 0`. Exactly 21 of
    1,633 rows are reclassified, all to "position moved by another planted low (not a check)": the bad row, and 20 rows
    whose earlier verdict described a different position (10 "trigger at the target minute", 7 "exited before", 3 "no
    trigger one ulp above"). No other row changed. Totals: 430 triggers at the target minute, all 430 filled at exactly
    L_e; 189 'above' lows held, 0 triggered; 269 pre-empted; 700 moved.
  - **Results that existed:** steps 1–36, unaffected and kept (A1; D1 after A1; A2; R1–R4; A3; A4 9/9; A4-EM 5/5;
    Q1; Q2; EM1 anchors, 0 failures).
  - **The failed attempt's evidence is preserved** in `results/superseded/boundary-census-attempt-1/`: `census.json`
    (sha256 `1aaccc98…`; the census writes no seal. Corrected 02:12Z: first written here as `cda91c07…`, which is the
    step log's sha256), the step log, the chain log through step 37 and the two diagnostic
    scripts (`diagnostic-census-*.ts.txt`).
  - **Effect:** the chain resumes with `START=37`, which reruns EM2 and continues. Steps 1–36 are not rerun.
- **A3 (2026-12-04T03:10Z, gates A4-EM (fixed arm), E7 and E10, after the chain completed; defects of the generator and of two
  record tools adapted from Phase 9, found by `accept.ts --dry-run` before the record; no test, engine, port or data
  defect).**
  - **What happened:** the chain completed at 03:06:02Z (step 43 rc 0). The dry run of the generator reported
    NOT_ACCEPTED with exactly three blockers; every other gate passed.
  - **A4-EM, fixed arm (generator):** `compare/emmini-fixed-gpu-vs-cpu.json` is identical (7 = 7 archived evaluations, 0
    differing) but the generator applied the mixed arms' minimum of 40 archived evaluations to it. The fixed arm
    searches only the `base` gene (PROTOCOL.md §6 steps 26–33: "fixed: only base is searched"), whose space has exactly
    7 points (N/original + the job's default 6 seeded bases). The run evaluated all 7, so 40 was unattainable. **Change:**
    the fixed arm must evaluate its whole 7-point space (exactly 7); the mixed arms keep >= 40.
  - **E7 (tests-record.ts):** the portfolio parity log says "ALL VERIFIED", `allVerified` is true and all 7 catalog
    candidates are verified, N/emergency included (net 481,378.60, minute DD 21,550.66: the brief's figures). The record
    tool still required Phase 9's count of **6** candidates. N/emergency joined the catalog in merge `08b86cca`, before
    this study's base `9a73a4ec`. **Change:** 7 candidates, all verified, N/original **and** N/emergency named; the
    generator's gate text names N/emergency.
  - **E10 (integrity.ts):** 4 of 5 checks passed. The sealed-file check failed only on `seal-protect.ts --check`'s exit
    status, which is 1 iff any seal is "writable (verified)". The baseline (21:34:04.546Z, before anything was sealed)
    already counted **6** such seals, all of `research/d1-gdx-emergency-protection/` (gates.json, MANIFEST.json,
    vintage.json, development-freeze.json, authorization.json, validation-record.json; contents verified against their
    seals). Git checked them out 0664 at the worktree's creation, because the main checkout that the worktree's mode
    mirror reads is on a branch without that study. Every count equals the baseline's. The two requirements "exit 0"
    and "counts = baseline" therefore contradicted each other. **Change:** the exit status must be the one the counts
    imply (a crash or any other status still fails), the counts must equal the baseline's as before, and every
    writable seal of another study must have an inode change time (updated by any chmod or write) before the baseline
    check's time. The six were last changed at 2026-12-03T20:41:59Z, the worktree checkout. Nothing was chmodded:
    the campaign stays read-only towards other studies.
  - **Checked before the rerun (read-only, on the files on disk):** fixed arm 7/7, identical; 7 candidates verified; 6
    writable seals of other studies, all changed before the baseline; own seals 0444.
  - **Tool sha256 now:** `accept.ts` `692829a600f7cf8b…`, `tests-record.ts` `c058801e6da6604f…`, `integrity.ts`
    `854bde5384540177…`. Nothing else changed: no other criterion, count, test, expectation, tolerance or evaluation
    code.
  - **Results that existed:** steps 1–43, kept. Step 43's records are preserved in `results/superseded/tests-attempt-1/`
    (`tests/`, `integrity/`: `integrity.json` `eb309bcc…`, `strategy-lab-portfolio-parity.json` `c3fa4b24…`), with the
    chain log through step 43 and the dry run's output.
  - **Effect:** the chain resumes with `START=43`, which reruns E7–E10 (`chains/tests.sh`). Steps 1–42 are not rerun.
    The record is then generated (`accept.ts`).
- **A4 (2026-12-04T03:24Z, gates E3 and E4, a consequence of A3; no new defect).**
  - **What happened:** after A3's step-43 rerun passed and the evidence was committed (`de37b97a`), a second generator
    dry run gave exactly two blockers. E3 (negative, 95/95) and E4 (tamper, 27/27) both passed, but at `302f0de4`,
    before A3. Gate E3/E4 requires the suites to have run on the **final pinned files**. The generator
    `tools/gpu-phase11/accept.ts` is itself in the policy pin set (`policySources([...ENFORCEMENT_EXTRAS, generator])`),
    and A3 changed it.
  - **The change:** none to any file. Steps 39–43 run again on the current pins. The chain only resumes from a step to
    its end, so A6, P2 and E7–E10 run again too (as in Phase 9's A1).
  - **The earlier outputs of steps 39–43 are preserved** in `results/superseded/steps-39-43-before-a3-pins/` (`policy/`,
    `sustained/`, `throughput/`, `tests/`, `integrity/`; the chain log; the second dry run's output). Each passed its
    own checks.
  - **Effect:** the chain resumes with `START=39`. Steps 1–38 are not rerun.
