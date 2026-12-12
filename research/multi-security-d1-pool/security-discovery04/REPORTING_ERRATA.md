# MSD1-SD04 — Reporting errata E1 and E2: correction and impact audit (brief §3, G6)

Scope: a **read-only** audit of the two reporting defects found in SD03 (AM2) across A04C, A04D and SD03. No sealed file,
frozen tool or earlier record was edited, re-hashed or rerun. No market data were read: every value below is recomputed
from sealed JSON records (date-level lot rows and slice calendars) and reconciled with the sealed defective value before
it is used.

- Corrected, versioned helper: `src/multi-security-d1-pool-sd04/reporting.ts` — `msd1-occupancy@1.0.0` (E1) and
  `msd1-exits@1.0.0` (E2); tests `src/multi-security-d1-pool-sd04/tests/reporting.test.ts` (12/12 pass).
- Audit tool: `tools/multi-security-d1-pool/sd04/errata_audit.ts` (GPU_POLICY_PURPOSE=diagnostic; reads JSON only).
- Machine-readable before/after rows: `errata/E1-a04c-slice-rows.json` (896 rows), `errata/E1-a04c-slice-operating-figures.json`
  (18 rows), `errata/E1-sd03-slice-rows.json` (241 rows + the AM2 check), `errata/E2-sd03-c24.json` (84 rows),
  `errata/E1-E2-audit-summary.json`.
- SD04 uses only the corrected helper for every occupancy, flat-share, productivity and cap-exit figure it reports.

## 1. Definitions (msd1-occupancy@1.0.0, msd1-exits@1.0.0)

The D1-pool engine records, for every session of a run, `heldAtClose[s]` = **−1** when the pool is flat at the close
and the **book index** (0 … books − 1) of the funded book otherwise (one funded position at a time).

| Term | Definition |
|---|---|
| window | sessions `from … to` (inclusive) of a run; a slice window is the sessions after its boundary up to the slice end |
| held | number of window sessions with `heldAtClose[s] >= 0` (explicit index test, every value range-checked: an integer in [−1, books − 1], else refusal) |
| per-book held | number of window sessions with `heldAtClose[s] = i`, per book index i; Σ per-book = held |
| flat | sessions − held |
| pool occupancy | held / sessions (null when the window is empty) |
| flat share | flat / sessions = 1 − pool occupancy |
| per-book occupancy | per-book held / sessions |
| net per occupied session | window net / held; **N/A when held = 0** (never 0, never divided by sessions) |
| boundaries | a lot entered on or before the boundary and open after it is *carried in*; its sessions after the boundary count as held in the window; a lot still open at the window end counts its held sessions and is reported *open*, not exited |
| cap exit | a lot whose exit reason is exactly `unconditional maximum hold` (src/d1-hold-cap/config.ts CAP_REASON); D1's own `maximum hold` is a different reason; emergency and trailing stops are their own reasons |
| window exits | lots whose exit date is after the boundary and on or before the window end (a carried-in lot that exits in the window counts there, once) |

## 2. The defects

- **E1 (A04C `src/multi-security-d1-pool-a04c/replay.ts` outer slice metrics; reused by SD03's slice replays).** The slice
  `occupancy` counted sessions with `heldAtClose[s]` **truthy**: −1 (flat) and every index 1…4 are truthy, index 0 is
  not. The sealed value is therefore (flat + sessions held by books 1…4) / sessions, and `netPerOccupiedSession` divides
  the slice net by that count. For a **one-book** pool (SD03) the sealed value is the flat share, and AM2's correction
  `1 − sealed` is right. For **multi-book pools (every A04C row)** `1 − sealed` is **not** the occupancy: it equals the
  share held by book 0 only (true for just 57 of 896 A04C rows, those where books 1…4 never held in the slice).
- **E2 (SD03 `tools/multi-security-d1-pool/sd03/analyze.ts`).** `capExits` used a regular expression that matches
  neither `unconditional maximum hold` nor D1's `maximum hold`: every sealed value is 0. **Correction to AM2's wording:**
  AM2 says the expression "would also wrongly match D1's own maximum hold"; it does not match it (`legacyRegexCapCount`
  over every C24 exit reason: 0 matches). The count is simply always zero.

## 3. Method and reconciliation

For each sealed row the held vector is rebuilt from the sealed date-level lot rows (`heldFromLots`: the lot funded at
each slice close, book order = the pool's sealed book order) over the slice calendar (A04C: the row's own `closes`
dates; SD03: the same fold calendar, verified identical across all A04C rows of a fold). Before a corrected value is
used, the identity **sessions − (sessions held by book 0) = sealed defective count** must reproduce the sealed
`occupancy` to its 4 decimals.

| Source | Rows | Reconciled | Note |
|---|---:|---:|---|
| A04C O (outer of every causal choice) C19 / C21 / C23 | 193 / 180 / 187 | all | 2–5 books |
| A04C F (flat-boundary diagnostic) C19 / C21 / C23 | 56 each | all | |
| A04C B0 (baseline references) C19 / C21 / C23 | 56 each | all | |
| **A04C total** | **896** | **896** | books 2: 231, 3: 324, 4: 245, 5: 96 |
| SD03 slice replays C19 / C21 / C23 | 241 | 241 | one book |

No CPU replay was needed: the reconstruction reproduces every sealed defective value exactly from the sealed lot rows,
so the corrected values rest on the same evaluated trades (0 of the provisional 5,000 diagnostic replays used here).

## 4. Impact on A04C

**Consumers traced.** `outer.slice.occupancy` and `outer.slice.netPerOccupiedSession` are written by the outer replay,
which runs **after** each fold's causal selection is sealed; selection, gates, roles, abstention, attribution and the
chained verdicts use training metrics (engine `sessionsHeld`, correct) and slice nets/drawdowns (not occupancy). The only
consumer is the report-only table "Slice operating figures" (`assignment04c/analysis/tables.md`, produced by
`tools/multi-security-d1-pool/a04c/analyze.py`, medians per arm and fold over the pools the arm traded). A04C's REPORT and
SUMMARY quote no occupancy figure. **No selection, qualification, gate, role, ranking or chain value changes.**

Corrected table (medians; corrected productivity excludes pools with no held session, which are N/A — the sealed medians
included them as 0):

| Arm | Fold | Pools | Occupancy sealed | Occupancy corrected | Net/occupied session sealed | corrected | N/A (no held session) | Cap exits sealed = exact |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| S0 | C19 | 56 | 0.7594 | 0.6653 | 26.06 | 27.80 | 0 | 0 = 0 |
| S0 | C21 | 56 | 0.9760 | 0.9281 | -48.68 | -50.91 | 0 | 0 = 0 |
| S0 | C23 | 56 | 1.0000 | 0.7262 | -11.30 | -15.99 | 1 | 0 = 0 |
| S1 | C19 | 56 | 0.7782 | 0.6921 | -0.06 | -0.07 | 0 | 0 = 0 |
| S1 | C21 | 53 | 0.8224 | 0.4531 | -19.25 | -28.71 | 0 | 0 = 0 |
| S1 | C23 | 56 | 1.0000 | 0.3730 | -11.35 | -30.43 | 11 | 0 = 0 |
| S2u | C19 | 56 | 0.7663 | 0.7367 | 5.08 | 2.37 | 0 | 0 = 0 |
| S2u | C21 | 56 | 0.9581 | 0.4880 | 13.13 | 22.14 | 0 | 0 = 0 |
| S2u | C23 | 56 | 1.0000 | 0.8214 | -41.71 | -50.78 | 11 | 0 = 0 |
| S3u | C19 | 56 | 0.6832 | 0.6822 | 37.53 | 39.49 | 0 | 0 = 0 |
| S3u | C21 | 56 | 0.9581 | 0.4810 | -144.36 | -317.84 | 0 | 0 = 0 |
| S3u | C23 | 56 | 1.0000 | 0.5754 | -38.91 | -73.97 | 0 | 0 = 0 |
| S4 | C19 | 56 | 0.7842 | 0.6802 | 40.80 | 67.98 | 0 | 63 = 63 |
| S4 | C21 | 47 | 0.9621 | 0.5190 | -48.68 | -50.91 | 0 | 191 = 191 |
| S4 | C23 | 55 | 1.0000 | 0.0794 | -2.59 | -32.59 | 15 | 4 = 4 |
| F | C19 | 56 | 0.7337 | 0.6535 | 37.31 | 43.26 | 0 | 0 = 0 |
| F | C21 | 56 | 0.9900 | 0.9281 | -5.35 | -5.64 | 0 | 0 = 0 |
| F | C23 | 56 | 1.0000 | 0.4087 | -1.93 | -4.72 | 1 | 0 = 0 |

Row level: median |occupancy error| 0.26, maximum 1.00 (all-flat slices sealed as 1.0); no row's productivity changes
sign; 39 rows have no held session (corrected productivity N/A, sealed 0.00). The C23 "1.0000" medians were an artefact
(the 2024 slice was largely flat), not full occupancy.

**E2 in A04C:** cap exits use `reason === CAP_REASON` on the sealed lot's exit; the recount from the lot reasons agrees
on 896/896 rows (S4 63 / 191 / 4 as published). **A04C is unaffected by E2.**

## 5. Impact on A04D

Traced in code, not only in reports: A04D occupancy is `sessionsHeld / sessions` of each whole run (engine count,
`src/multi-security-d1-pool-a04d/metrics.ts` line 133; A04 `metrics.ts` line 170), and cap exits, cooldown-trigger lots
and repeated cap exits use `reason === CAP_REASON` (A04D `metrics.ts` line 38; A04 `metrics.ts` lines 109, 116, 150,
270, 285). A04D never uses the A04C outer replay's slice fields. **A04D is unaffected by E1 and E2.**

## 6. SD03 (AM2) verified independently

- Occupancy: the reconstruction equals AM2's corrected occupancy on 241/241 rows (one-book pools, `1 − sealed` is exact).
- Net per occupied session: AM2 computed `sealed × occ / (1 − occ)` from 4-decimal rounded shares; the exact values
  (net / held sessions) differ from AM2's by at most $1.72 per session (144 of 241 rows differ by ≥ $0.01, all rounding).
  The exact values are in `errata/E1-sd03-slice-rows.json`.
- E2: all 84 sealed C24 `capExits` are 0; the exact count from the sealed exit-reason tallies totals 654 cap exits; the
  regular expression matches 0 reasons (§2 correction to AM2's wording).
- AM2's statement that no gate, rank, selection, three-cap or chain value used these fields is confirmed.

## 7. Helper location

The generic fix is **study-local** (`src/multi-security-d1-pool-sd04/reporting.ts`, versioned). The defective code is
MSD1 study code on the study branch (A04C replay.ts, SD03 analyze.ts), not on `main`; both are frozen and pinned by sealed
records, so neither is edited. No `main` file needs a change, and the acceptance-pinned evaluation manifest is untouched.

## 8. Conclusion

The defects are reporting-only. They did not affect any selection, qualification, gate, role, ranking, attribution or
chain verdict in A04C, A04D or SD03; the SD04 stop condition of brief §3 does not apply. A04C's slice-operating table is
superseded by §4 above; SD03's AM2 stands with the two refinements of §6.
