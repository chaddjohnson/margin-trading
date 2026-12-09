# MSD1-SD03 — amendments (append-only)

Every change after the protocol freeze (`results/protocol-freeze.json`) is recorded here: ID, UTC time (from `date -u`),
the change, why, which results existed, and its effect. Criteria are never loosened by amendment once results they govern
exist. Code amendments are also sealed under `results/amendments/A<n>.json` (the code-digest chain the guards accept).

(none)

## Incident I1 — the sealed sizing rule stopped the study (2026-12-09T14:50:02Z; no amendment)

- **What:** the frozen rule of PROTOCOL.md §8.3 (`results/plan/sizing.json`, sha256
  `e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204`, commit `720f3885`) projected every allocation over
  the planning bound of 30 GPU-job hours (L = 8: 56.4 h; L = 6: 47.6 h; L = 4: 38.8 h; L = 3: 34.4 h; all ≤ 171.8 M requested,
  i.e. the evaluation bound of 165 M was not binding for L ≤ 6). Decision `refineLanes: null` → **STOP with a proposal**
  (brief §4: "If full balanced plan cannot fit, stop with a proposal").
- **Results existing:** the protocol freeze, the four timing-only pilot jobs (DE and ITB × D19/D24, replicate R901; never
  study evidence) and the sizing record. No study lane, selection, slice or chain exists.
- **Effect:** no criterion, bound or allocation was changed after the projection: the 30-hour planning bound is a frozen rule
  whose result exists, so it is not loosened by amendment. The continuation options and their projections are in `NEXT.md`
  §2 for the owner; any of them is a new amendment (AM1) that needs the owner's explicit agreement before any further
  official evaluation. The study code already implements the whole campaign; only the allocation constants change.
