# MSD1-SD04 — data-boundary audit (final, full O1 / Plan A campaign)

**Conclusion: no price row after 2024-12-31 was read by any SD04 process, test or export.** Every one of the 5,482 logged
door openings ends on or before 2024-12-31, and each later door was opened only after the previous cutoff's selection
was sealed and committed.

- **Recheck.** `tools/multi-security-d1-pool/sd04/boundary_check.py`, run in the final checks
  (`evidence/am4/final/boundary.log.txt`): 5,482/5,482 openings pass; latest last session 2024-12-31.
- **Earlier versions.** The audit at the original stop is preserved in `stop-original/DATA_BOUNDARY_AUDIT.md` (15
  openings, pilot only). The AM4-stop audit is preserved in `continuation-am4/DATA_BOUNDARY_AUDIT.md`.
- **Times.** UTC throughout.

## 1. Door openings (complete log `results/doors.jsonl`, 5,482 rows)

| Door | Last session (`to`) | Openings | Purposes |
|---|---|---:|---|
| D19 | 2019-12-31 | 1,003 | official rounds A/B/C C19 (462 / 462 / 64); R1a and R1b C19 (1 + 1); pilot jobs (5); AM3 timing (4); door timing, diagnostic (4) |
| D21 | 2021-12-31 | 1,477 | official rounds A/B/C C21 (462 / 462 / 85); R1a and R1b C21 (1 + 1); AM3 timing (4); slice CPU replay of the C19 selections (462) |
| D23 | 2023-12-29 | 1,472 | official rounds A/B/C C23 (462 / 462 / 80); R1a and R1b C23 (1 + 1); AM3 timing (4); slice CPU replay of the C21 selections (462) |
| D24 | 2024-12-31 | 1,530 | official rounds A/B/C C24 (462 / 462 / 58); R1a and R1b C24 (1 + 1); pilot jobs (2); AM3 timing (4); door timing (4); slice CPU replay of the C23 selections (462); recon and replay fixtures (3); **C24 export replay (71 door openings for 93 subjects)** |

- **Last rows and time zones.** The `to` column is the last session date that the door opener checked. The canonical
  minute files stamp rows in UTC, so a door's final rows can carry the next calendar day's UTC date. Example: the GDX D24
  prefix ends at `2025-01-01T00:56:00Z`, which is 2024-12-31 19:56 in New York, an extended-hours row of the 2024-12-31
  session. The prefixes are verified byte prefixes of the canonical files (size, sha256 and last row checked before
  parsing).
- **No other doors.** No FULL, validation, post-validation or prospective door exists in SD04's code, and none was
  opened. The frozen formal windows (`config/research/date-ranges.json`, R1 validation 2025-01-01 → 2026-10-30) were not
  touched.

## 2. Causal order (the fold doors)

| Selection | Sealed | Committed | Next door's first scored opening | Order |
|---|---|---|---|---|
| C19 → D21 | 2026-12-13T11:08:08.242Z | `b05c21ac` 11:08:08Z | D21 2026-12-13T11:08:19.912Z (round A1 C21) | ok |
| C21 → D23 | 2026-12-13T18:16:45.480Z | `237e44f6` 18:16:45Z | D23 2026-12-13T18:16:59.166Z | ok |
| C23 → D24 | 2026-12-14T02:44:34.951Z | `9c4939be` 02:44:35Z | D24 2026-12-14T02:44:49.573Z | ok |
| C24 | 2026-12-14T11:39:25.624Z | `261ce7a9` 11:39:25Z | none (final development selection) | — |

**The only earlier openings of D21, D23 and D24** were by the AM3 timing confirmation (2026-12-12, namespace
`results/pilot-am3/`, timing only) and the original pilot. Neither produced any score used for selection, ranking or
design (PROTOCOL.md §11.1, PROTOCOL-1.1.0 §3).

**How each fold's data was used:**

- **Slice rows.** The C19, C21 and C23 selections were run on the following slice (2020–2021, 2022–2023, 2024) inside
  the next cutoff's round A. That was only after their selection was sealed, and the slice rows never fed back into an
  earlier selection.
- **The C24 export replays** opened D24 only ("to":"2024-12-31").

## 3. How each opening is guarded (code frozen in the AM4 digest; unchanged since)

- **`src/multi-security-d1-pool-sd04/doors.ts openSd04Door`:**
  - refuses any door other than D19/D21/D23/D24;
  - builds each symbol door through SD03's spec (`doorSpecOf`, which refuses a door past 2024-12-31 before any byte is
    read);
  - requires SD03's verified prefix file;
  - opens it with `src/d1-pools/door.ts openPinnedPoolDoor`, which verifies the byte prefix, size, sha256 and last row
    before parsing and applies the pinned split ledger;
  - checks the end date and every session date against 2024-12-31;
  - logs every opening to `results/doors.jsonl`.
- **The CPU tools** (`replay.ts`, `recon.ts`, `export_replay.ts`) open doors only through the same opener. The pins are
  SD03's `security-discovery03/data/DOOR_PINS.json` (`b3d62ac4…`, pinned at the 1.0.0 freeze).
- **Official GPU jobs** additionally carry the per-job superset identity gate and their GPU attestations
  (`research/multi-security-d1-pool/results/gpu-attestations/sd04-*`).

## 4. Other reads (no market data)

These read sealed JSON records only, never price rows:

- the analysis, report and slice tools (`analysis.ts`, `report.ts`, `slice_report.py`);
- the checks (`stop_check.py`, `restore_check.py`, `boundary_check.py`);
- `errata_audit.ts`, `listings.ts` and `options.ts`.

## 5. Tests run (all data-safe)

| Suite | Result (final checks) | Data |
|---|---|---|
| SD04 targeted `src/multi-security-d1-pool-sd04/tests/*.test.ts` | 68/68 pass | fixtures and pinned training doors only |
| Policy merge gate `src/gpu-backend/tests/policy.test.ts` | 11/11 pass | none |
| SD04 tools `tools/multi-security-d1-pool/sd04/tests/*.test.ts` | 109/109 pass | fixtures |
| Unrestricted `npm test` | **not run** | it reads rows after 2024-12-31 |

## 6. Disclosure

The fold chronology is conditional, discovery-informed history. The 11-security universe and SD03's banks were formed
with knowledge of the same development years, so the slices 2020–2024 are not independent of the discovery process
(REPORT.md §0, §6).
