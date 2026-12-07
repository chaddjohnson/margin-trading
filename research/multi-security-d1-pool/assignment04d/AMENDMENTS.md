# MSD1-A04D — amendment log (append-only)

Each amendment records: ID, UTC time (clock), the change, why, which results existed when it was made, and its effect
(standard §0.2 [A]). Criteria are never loosened. A code change to the frozen closure needs a sealed code amendment under
`results/amendments/` before any official stage continues. Failed attempts are preserved.

## Pre-freeze notes (no A04D result existed)

- The feature contract (`FEATURE_CONTRACT.md`, `b07dbc5c…`) was frozen and pushed (`d59c8e34`) before any implementation.
- The chronology keeps the S1 cap grid unchanged (caps 5, 15, 30, 60 with every cooldown): the brief prefers the same policy
  matrix and allows a uniform reduction only if necessary; the planned upper bound with the full matrix (1,543,940) fits the
  2,000,000 ceiling, so no reduction was made. The slice selection neighbourhood of A03/A04 (report-only there) is not
  evaluated in A04D's fold jobs (not required by the brief; it would add ≈ 256 items per arm and slice).
