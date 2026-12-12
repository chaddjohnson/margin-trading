# MSD1-SD04 AM4 — data-boundary audit at the stop

**Rule (unchanged):** SD04 reads only SD03's pinned byte-prefix training doors D19/D21/D23/D24
(`security-discovery03/data/DOOR_PINS.json`). No market data after 2024-12-31 is read by any SD04 process, test or
export. Earlier openings are audited in `../continuation-o1/DATA_BOUNDARY_AUDIT.md` and the original
`../DATA_BOUNDARY_AUDIT.md`.

## Doors opened during AM4

Source: `results/doors.jsonl`, the rows after the AM4 freeze (times in UTC). Each opening verifies every symbol prefix
against its pin before reading.

| Opened (UTC) | Door | Superset | Last session | Sessions | Pin | Purpose |
|---|---|---|---|---:|---|---|
| 2026-12-12T21:45:41.418Z | D24 | SD04-D24-EWA_SLV_XLV_KBE_ITB | 2024-12-31 | 2,264 | `69aace23…` | recon fixture (CPU, diagnostic), on the sealed pilot-D24 record |
| 2026-12-12T21:47:18.459Z | D24 | SD04-D24-EWA_SLV_XLV_KBE_ITB | 2024-12-31 | 2,264 | `69aace23…` | recon fixture, second run (CPU, diagnostic) |
| 2026-12-12T22:05:22.925Z | D19 | SD04-D19-DE_GDX_IBB_XME_XLB | 2019-12-31 | 1,006 | `62797d24…` | official job `sd04-C19-A-DE_GDX_IBB_XME_XLB` |
| 2026-12-12T22:09:04.327Z | D19 | SD04-D19-DE_GDX_IBB_XME_XLB | 2019-12-31 | 1,006 | `62797d24…` | R1a census reconciliation C19 (CPU, diagnostic) |

The symbol prefixes behind these openings:

| Door | Symbol | Bytes | sha256 (prefix) | Last row (UTC) | Within the door |
|---|---|---:|---|---|---|
| D19 | DE | 21,952,535 | `bb0a0d5f9c8097d6…` | 2019-12-31T21:00:00Z | yes |
| D19 | GDX | 27,600,084 | `528786451a8fa1ab…` | 2020-01-01T00:59:00Z (2019-12-31 19:59 EST) | yes |
| D19 | IBB | 21,950,299 | `56b744d00af358b0…` | 2019-12-31T21:00:00Z | yes |
| D19 | XME | 20,367,959 | `4f7185416da63b85…` | 2019-12-31T21:11:00Z | yes |
| D19 | XLB | 20,856,976 | `960269289a6b8832…` | 2019-12-31T21:28:00Z | yes |
| D24 | EWA | 41,938,272 | `f3a339f04723bb84…` | 2024-12-31T22:16:00Z | yes |
| D24 | SLV | 63,115,384 | `2719cb33fa88432c…` | 2025-01-01T00:59:00Z (2024-12-31 19:59 EST) | yes |
| D24 | XLV | 50,906,954 | `d0585e227d5a4895…` | 2024-12-31T21:48:00Z | yes |
| D24 | KBE | 46,012,498 | `821c314c7ddc2c71…` | 2024-12-31T21:36:00Z | yes |
| D24 | ITB | 46,279,252 | `28aca30e58767785…` | 2024-12-31T21:00:00Z | yes |

The two UTC timestamps after midnight are evening rows of the last session (Eastern time). No row belongs to a session
after the door's end.

## Other AM4 processes

- **Data-free:** the sizing (`size-am4`), the independent sizing check, the stop check, the gates and the tool tests
  (synthetic fixtures) read no market data.
- **No unrestricted tests:** the unrestricted `npm test` was not run.
- **Exports:** no exports exist yet.

**Causality.** No selection exists yet. The first C19 record informs nothing later. The C21 forward slice of the C19
selection does not exist yet. The D24 openings were diagnostic only: they compared CPU and GPU values of a sealed pilot
record and never fed a selection, qualification or ranking.
