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
- GPU Phase 14 accepted the cooldown (record `76ff80fd…`, 2026-12-08T03:01:23Z is after it); the generic implementation was merged into
  `main` (`9b97ae1b`, evidence `1081c4d4`) and `main` into this branch (`d607926e`) before the freeze; the protocol's record,
  acceptance and integration lines were filled from the committed record and the integration evidence
  (`evidence/integration/`).
- The adoption writer first declared no objective roles; the A04D study preflight refused it ("objective.roles lacks
  actual-profit, robust-profit, balanced (§2.3)"). A04D runs A03's instrument unchanged, so the roles are A04's (actual-profit,
  robust-profit, balanced, lower-drawdown: the instrument's qualification roles, reported, never used to select); the writer
  was corrected and the adoption rewritten (2026-12-08T03:01:23Z, before the freeze; no A04D evaluation existed).
