# SD04 O1 continuation — DATA BOUNDARY AUDIT

Rule: no SD04 process, test or export reads market data after 2024-12-31 (brief §1). SD04 opens only SD03's pinned
byte-prefix training doors D19/D21/D23/D24 (`security-discovery03/data/DOOR_PINS.json`). The opener verifies size,
sha256 and last row before parsing, and `doorSpecOf` refuses any door past 2024-12-31 before a byte is read. The guards
are described in the original `../DATA_BOUNDARY_AUDIT.md` §2 and are unchanged by code amendment A2. This file is
generated from the door log and the pins.

**Timestamps.** The pins stamp rows in **UTC**; sessions are New York (exchange) dates. A last row after midnight UTC is
an extended-hours row of the door's last session: for example, GDX D24 ends `2025-01-01T00:56:00Z` = 2024-12-31 19:56
New York (UTC−5). The check below therefore compares the **New York date** of each last row with the door end (same
convention as the original audit, commit `3d1d7650`).

## 1. Door openings in this continuation (17; every `to` = the door end ≤ 2024-12-31)

| time (UTC) | door | superset | to | sessions | purpose |
|---|---|---|---|---:|---|
| 2026-12-12T19:40:31 | D19 | SD04-D19-DE_GDX_XME_KBE_XBI | 2019-12-31 | 1,006 | pilot-am3 job sd04-am3t-D19-J1 |
| 2026-12-12T19:40:50 | D19 | SD04-D19-IBB_XLB_EWA_SLV_XLV | 2019-12-31 | 1,006 | pilot-am3 job sd04-am3t-D19-J2 |
| 2026-12-12T19:41:02 | D19 | SD04-D19-DE_GDX_IBB_XME_XLB | 2019-12-31 | 1,006 | pilot-am3 job sd04-am3t-D19-J3 |
| 2026-12-12T19:41:16 | D19 | SD04-D19-DE_GDX_XME_KBE_XBI | 2019-12-31 | 1,006 | pilot-am3 job sd04-am3t-D19-J4 |
| 2026-12-12T19:41:45 | D21 | SD04-D21-DE_GDX_XME_KBE_XBI | 2021-12-31 | 1,511 | pilot-am3 job sd04-am3t-D21-J1 |
| 2026-12-12T19:42:17 | D21 | SD04-D21-IBB_XLB_EWA_SLV_XLV | 2021-12-31 | 1,511 | pilot-am3 job sd04-am3t-D21-J2 |
| 2026-12-12T19:42:36 | D21 | SD04-D21-DE_GDX_IBB_XME_XLB | 2021-12-31 | 1,511 | pilot-am3 job sd04-am3t-D21-J3 |
| 2026-12-12T19:43:00 | D21 | SD04-D21-DE_GDX_XME_KBE_XBI | 2021-12-31 | 1,511 | pilot-am3 job sd04-am3t-D21-J4 |
| 2026-12-12T19:43:39 | D23 | SD04-D23-DE_GDX_XME_KBE_XBI | 2023-12-29 | 2,012 | pilot-am3 job sd04-am3t-D23-J1 |
| 2026-12-12T19:44:19 | D23 | SD04-D23-IBB_XLB_EWA_SLV_XLV | 2023-12-29 | 2,012 | pilot-am3 job sd04-am3t-D23-J2 |
| 2026-12-12T19:44:45 | D23 | SD04-D23-DE_GDX_IBB_XME_XLB | 2023-12-29 | 2,012 | pilot-am3 job sd04-am3t-D23-J3 |
| 2026-12-12T19:45:14 | D23 | SD04-D23-DE_GDX_XME_KBE_XBI | 2023-12-29 | 2,012 | pilot-am3 job sd04-am3t-D23-J4 |
| 2026-12-12T19:46:01 | D24 | SD04-D24-DE_GDX_XME_KBE_XBI | 2024-12-31 | 2,264 | pilot-am3 job sd04-am3t-D24-J1 |
| 2026-12-12T19:46:45 | D24 | SD04-D24-IBB_XLB_EWA_SLV_XLV | 2024-12-31 | 2,264 | pilot-am3 job sd04-am3t-D24-J2 |
| 2026-12-12T19:47:12 | D24 | SD04-D24-DE_GDX_IBB_XME_XLB | 2024-12-31 | 2,264 | pilot-am3 job sd04-am3t-D24-J3 |
| 2026-12-12T19:47:43 | D24 | SD04-D24-DE_GDX_XME_KBE_XBI | 2024-12-31 | 2,264 | pilot-am3 job sd04-am3t-D24-J4 |
| 2026-12-12T19:54:03 | D24 | SD04-D24-EWA_SLV_XLV_KBE_ITB | 2024-12-31 | 2,264 | slice CPU replay fixture (diagnostic; pilot-D24 slice items) |

Whole SD04 door log: 32 openings, 0 past 2024-12-31.

## 2. Symbol-door prefixes read in this continuation (last row of each pinned prefix)

| door | symbol | prefix bytes | sha256 (prefix) | last row (UTC) | last row (New York) | door end | NY date ≤ door end ≤ 2024-12-31 |
|---|---|---:|---|---|---|---|---|
| D19 | DE | 21,952,535 | `bb0a0d5f9c8097d6…` | 2019-12-31T21:00:00Z | 2019-12-31 16:00 EST | 2019-12-31 | yes |
| D19 | EWA | 17,994,073 | `201746a724f4a12f…` | 2019-12-31T21:00:00Z | 2019-12-31 16:00 EST | 2019-12-31 | yes |
| D19 | GDX | 27,600,084 | `528786451a8fa1ab…` | 2020-01-01T00:59:00Z | 2019-12-31 19:59 EST | 2019-12-31 | yes |
| D19 | IBB | 21,950,299 | `56b744d00af358b0…` | 2019-12-31T21:00:00Z | 2019-12-31 16:00 EST | 2019-12-31 | yes |
| D19 | KBE | 20,227,636 | `4a7afd9171351c1a…` | 2019-12-31T21:00:00Z | 2019-12-31 16:00 EST | 2019-12-31 | yes |
| D19 | SLV | 24,279,308 | `8f046314465114ea…` | 2019-12-31T23:48:00Z | 2019-12-31 18:48 EST | 2019-12-31 | yes |
| D19 | XBI | 21,600,492 | `b134b4a1158e072d…` | 2019-12-31T21:03:00Z | 2019-12-31 16:03 EST | 2019-12-31 | yes |
| D19 | XLB | 20,856,976 | `960269289a6b8832…` | 2019-12-31T21:28:00Z | 2019-12-31 16:28 EST | 2019-12-31 | yes |
| D19 | XLV | 21,373,269 | `62a80313df4b8ed3…` | 2020-01-01T00:07:00Z | 2019-12-31 19:07 EST | 2019-12-31 | yes |
| D19 | XME | 20,367,959 | `4f7185416da63b85…` | 2019-12-31T21:11:00Z | 2019-12-31 16:11 EST | 2019-12-31 | yes |
| D21 | DE | 33,139,275 | `70ac27ec3bef2246…` | 2021-12-31T21:21:00Z | 2021-12-31 16:21 EST | 2021-12-31 | yes |
| D21 | EWA | 27,617,925 | `55b6d8c83ba519cf…` | 2021-12-31T21:00:00Z | 2021-12-31 16:00 EST | 2021-12-31 | yes |
| D21 | GDX | 42,003,277 | `3f98c79b4f8d20b5…` | 2021-12-31T23:00:00Z | 2021-12-31 18:00 EST | 2021-12-31 | yes |
| D21 | IBB | 33,282,369 | `b7d9281caf64e545…` | 2021-12-31T22:02:00Z | 2021-12-31 17:02 EST | 2021-12-31 | yes |
| D21 | KBE | 30,611,705 | `fe69056dcb03c22e…` | 2021-12-31T21:05:00Z | 2021-12-31 16:05 EST | 2021-12-31 | yes |
| D21 | SLV | 40,254,387 | `f86590e00ddd3fcb…` | 2021-12-31T22:58:00Z | 2021-12-31 17:58 EST | 2021-12-31 | yes |
| D21 | XBI | 33,582,581 | `2b472c9fb52556c1…` | 2021-12-31T22:28:00Z | 2021-12-31 17:28 EST | 2021-12-31 | yes |
| D21 | XLB | 31,583,515 | `f3525591671d387c…` | 2021-12-31T21:00:00Z | 2021-12-31 16:00 EST | 2021-12-31 | yes |
| D21 | XLV | 33,057,989 | `71d2d6d480b0f069…` | 2021-12-31T21:53:00Z | 2021-12-31 16:53 EST | 2021-12-31 | yes |
| D21 | XME | 30,792,278 | `d8c38bf41493aefb…` | 2021-12-31T22:07:00Z | 2021-12-31 17:07 EST | 2021-12-31 | yes |
| D23 | DE | 44,199,033 | `1a71c1a1c40ab38f…` | 2023-12-29T21:46:00Z | 2023-12-29 16:46 EST | 2023-12-29 | yes |
| D23 | EWA | 37,394,193 | `81197dd1bcd0cb7e…` | 2023-12-29T21:00:00Z | 2023-12-29 16:00 EST | 2023-12-29 | yes |
| D23 | GDX | 56,299,545 | `a9ea93aaace8f2a7…` | 2023-12-30T00:56:00Z | 2023-12-29 19:56 EST | 2023-12-29 | yes |
| D23 | IBB | 44,346,250 | `dbb5dbc4f205a864…` | 2023-12-29T21:00:00Z | 2023-12-29 16:00 EST | 2023-12-29 | yes |
| D23 | KBE | 40,932,809 | `5eb7139f67567428…` | 2023-12-29T21:00:00Z | 2023-12-29 16:00 EST | 2023-12-29 | yes |
| D23 | SLV | 54,842,120 | `34434a7aee4fb6b4…` | 2023-12-30T00:42:00Z | 2023-12-29 19:42 EST | 2023-12-29 | yes |
| D23 | XBI | 45,899,464 | `7a7c07f139c90460…` | 2023-12-30T00:55:00Z | 2023-12-29 19:55 EST | 2023-12-29 | yes |
| D23 | XLB | 42,224,239 | `0a3fe1f7e6c74692…` | 2023-12-29T21:12:00Z | 2023-12-29 16:12 EST | 2023-12-29 | yes |
| D23 | XLV | 45,042,694 | `1e854e8b146c2fee…` | 2023-12-29T21:46:00Z | 2023-12-29 16:46 EST | 2023-12-29 | yes |
| D23 | XME | 41,247,312 | `86dbe12c70147ccb…` | 2023-12-29T23:21:00Z | 2023-12-29 18:21 EST | 2023-12-29 | yes |
| D24 | DE | 49,472,387 | `989b370f966c8bfd…` | 2024-12-31T23:05:00Z | 2024-12-31 18:05 EST | 2024-12-31 | yes |
| D24 | EWA | 41,938,272 | `f3a339f04723bb84…` | 2024-12-31T22:16:00Z | 2024-12-31 17:16 EST | 2024-12-31 | yes |
| D24 | GDX | 63,940,594 | `f78dbe2a1f88666b…` | 2025-01-01T00:56:00Z | 2024-12-31 19:56 EST | 2024-12-31 | yes |
| D24 | IBB | 49,773,297 | `186986546280a11f…` | 2025-01-01T00:21:00Z | 2024-12-31 19:21 EST | 2024-12-31 | yes |
| D24 | ITB | 46,279,252 | `28aca30e58767785…` | 2024-12-31T21:00:00Z | 2024-12-31 16:00 EST | 2024-12-31 | yes |
| D24 | KBE | 46,012,498 | `821c314c7ddc2c71…` | 2024-12-31T21:36:00Z | 2024-12-31 16:36 EST | 2024-12-31 | yes |
| D24 | SLV | 63,115,384 | `2719cb33fa88432c…` | 2025-01-01T00:59:00Z | 2024-12-31 19:59 EST | 2024-12-31 | yes |
| D24 | XBI | 52,003,696 | `5591efd5a984dcc2…` | 2024-12-31T22:27:00Z | 2024-12-31 17:27 EST | 2024-12-31 | yes |
| D24 | XLB | 47,519,699 | `1204afbf4f0620eb…` | 2024-12-31T22:06:00Z | 2024-12-31 17:06 EST | 2024-12-31 | yes |
| D24 | XLV | 50,906,954 | `d0585e227d5a4895…` | 2024-12-31T21:48:00Z | 2024-12-31 16:48 EST | 2024-12-31 | yes |
| D24 | XME | 46,389,037 | `8277aa86fce22b24…` | 2024-12-31T21:18:00Z | 2024-12-31 16:18 EST | 2024-12-31 | yes |

41 symbol-door prefixes; New York last-row dates after their door end: 0.

## 3. Other reads

- The timing pilot and the sizing read only SD04/SD03 records, the ledger and these doors. The independent
  recomputation (`sizing_check.py`) and the table generator (`am3_tables.py`) read sealed JSON only, no market data.
- The §4.1 real-data fixture (CPU, purpose diagnostic) opened D24 EWA+SLV+XLV+KBE+ITB once (last row of §1).
- The fixture tests are synthetic. The SD04 test suites read no market data after 2024-12-31. The unrestricted
  `npm test` was not run: it reads held-out data.
- No validation door, no FULL door and no data after 2024-12-31 (New York session date) was opened.
