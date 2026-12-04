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
