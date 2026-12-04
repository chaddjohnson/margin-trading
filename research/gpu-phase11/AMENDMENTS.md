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
