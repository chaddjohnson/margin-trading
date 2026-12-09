# MSD1-SD03 — data boundary audit

**Verdict: no SD03 process read, parsed or hashed a market-data row dated after 2024-12-31 (New York).**

## 1. Windows

| Use | Window | Source |
|---|---|---|
| Strategy evaluation (pilot; and the campaign once continued) | 2016-01-04 → 2024-12-31 | brief §2; PROTOCOL.md §3; R1 development |
| Fold doors | D19 → 2019-12-31, D21 → 2021-12-31, D23 → 2023-12-29, D24 → 2024-12-31 | `data/DOOR_PINS.json` |
| Validation (R1) | 2025-01-01 → 2026-10-23 | declared (A01 AD7); **never opened** by SD03 (DP3) |
| 2025–2026 | discovery-informed (SD02 read full histories through 2026-12-08 to choose the universe) | ROADMAP 2026-12-09; not a pristine holdout |

## 2. How the boundary is enforced

**Door files.** Every evaluation opens a door file. A door file is a byte prefix of the canonical `data/<SYM>/data.csv`: every row before the New York midnight after the door's last session.

- For D24 that cap is `2025-01-01T05:00:00Z`.
- The latest row in any SD03 door is `2025-01-01T00:59:00Z`, which is 2024-12-31 19:59 ET (extended hours of the last session).
- `tools/multi-security-d1-pool/sd03/data.ts pins` scans each canonical file sequentially and stops at the first row ≥ the D24 cap. That row is never parsed past its timestamp and never hashed.

**Opening guards.**

- `src/multi-security-d1-pool-sd03/doors.ts doorSpecOf` refuses any symbol outside the eleven and any door after D24.
- `openPinnedPoolDoor` verifies byte size, sha256, last row < cap, the split events and the session count before use. It fails closed.
- **88 of 88 pin checks passed** (11 symbols × 4 doors × {opens, last row < cap}).

**Logged openings** (`results/doors.jsonl`):

| t (UTC) | Symbol | Door | To | Sessions | sha256 | Purpose |
|---|---|---|---|---:|---|---|
| 2026-12-09T14:36:28Z | DE | D19 | 2019-12-31 | 1,006 | `bb0a0d5f9c8097d6…` | pilot job sd03-pilot-DE-D19 |
| 2026-12-09T14:38:57Z | DE | D24 | 2024-12-31 | 2,264 | `989b370f966c8bfd…` | pilot job sd03-pilot-DE-D24 |
| 2026-12-09T14:43:14Z | ITB | D19 | 2019-12-31 | 1,006 | `01d656024f184a51…` | pilot job sd03-pilot-ITB-D19 |
| 2026-12-09T14:45:59Z | ITB | D24 | 2024-12-31 | 2,264 | `28aca30e58767785…` | pilot job sd03-pilot-ITB-D24 |

**Liquidity.** `data.ts audit` read only the D24 prefixes. The eligibility at each cutoff uses only the cohorts that end on or before that cutoff (prior-only). This is tested in `tests/sd03.test.ts` (prior-only liquidity).

**Tests.** The tests read only the DE D19 door (CPU engine test) and the door pins.

## 3. New canonical data

EWA was imported this branch by the normal `npm run datasets` import (Alpaca SIP 1-minute bars). The request was limited to **2016-01-04 → 2024-12-31**:

| Item | Value |
|---|---|
| Rows | 790,334 |
| First row | 2016-01-04T14:30:00Z |
| Last row | 2024-12-31T22:16:00Z |
| sha256 | `f3a339f04723bb84d17b3e4199455b2db0ab3eea9784561bb1bb8270da2c52aa` |
| Download and import logs | `evidence/data/ewa-download.log.txt`, `evidence/data/ewa-import.log.txt` |

- No row after 2024-12-31 was requested or stored.
- No other canonical file was written.

## 4. Not read

- Any SD02 cache or 2025–2026 minute tail.
- Any sealed record of A01–A04D or SD01–SD02, apart from SD02's `results/scores/rankings.csv` (ranks only) for the rank correspondence.
- The validation window.
- Any N/original or N/emergency trade data. Their figures are quoted from `docs/integrations/2026-12-03-n-emergency/VERIFICATION.md`.
