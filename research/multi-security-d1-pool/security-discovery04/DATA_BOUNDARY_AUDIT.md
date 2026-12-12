# MSD1-SD04 — data-boundary audit

**Conclusion: no price row after 2024-12-31 was read by SD04.**

- **Doors:** no door later than D24 (ending 2024-12-31) was opened. No FULL, validation or post-validation door exists
  in SD04's code. D21 and D23 were never opened.
- **Market data:** the only market data read were SD03's pinned training prefix files, through the pinned-door opener.
- **Tests:** no unrestricted test suite was run.

## 1. Door openings (complete log `results/doors.jsonl`, 15 rows)

| Door | Last date | Sessions | Openings | Purpose | Symbols read |
|---|---|---:|---:|---|---|
| D19 | 2019-12-31 | 1,006 | 5 official pilot sessions + 4 diagnostic | pilot jobs `sd04-pilot-D19`, `-rerun`, `-stop`, `-stop-r2` (two sessions); door timing (diagnostic) | DE, GDX, IBB, XME, XLB, EWA |
| D24 | 2024-12-31 | 2,264 | 2 official pilot sessions + 4 diagnostic | pilot jobs `sd04-pilot-D24`, `-rerun`; door timing (diagnostic) | EWA, SLV, XLV, KBE, ITB, DE, GDX, IBB, XME, XLB |
| D21, D23 | — | — | 0 | — | — |

XBI was not read at all.

**Timestamps of last rows.** The pins of the canonical minute files stamp rows in UTC. For example, the GDX D24 prefix
ends at `2025-01-01T00:56:00Z`, which is 2024-12-31 19:56 in New York (UTC−5), an extended-hours row of the
2024-12-31 session. Every door's last session date is 2019-12-31 (D19) or 2024-12-31 (D24): the session dates checked
by the door opener, and the `to` column of the log.

## 2. How each opening is guarded (code, frozen in digest `c75e7e0d…`)

- **`src/multi-security-d1-pool-sd04/doors.ts openSd04Door`:**
  - refuses any door other than D19/D21/D23/D24;
  - builds each symbol door through SD03's own spec (`doorSpecOf`, which refuses a door past 2024-12-31 before any byte
    is read);
  - requires SD03's already-verified prefix file to exist (SD04 never writes into SD03's cache);
  - opens it with `src/d1-pools/door.ts openPinnedPoolDoor`: byte prefix of the canonical minute file, size + sha256 +
    last row verified BEFORE parsing; pinned split ledger;
  - checks the door's end date and every session date against 2024-12-31;
  - logs every opening.
- **Pins:** SD03's `security-discovery03/data/DOOR_PINS.json` sha256 `b3d62ac496f2f34778609ca11c099cb64bcacee69c77d26f5ae99fcfb6ea7967`
  (pinned at the freeze, `results/protocol-freeze.json`). Seven distinct superset pool-door pins appear in the log.
- **Datasets built** (official sessions; attestations in `research/multi-security-d1-pool/results/gpu-attestations/sd04-pilot-*`):
  - D19 DE+GDX+IBB+XME+XLB, dataset sha256 `ecad7c5336b322da…`;
  - D24 EWA+SLV+XLV+KBE+ITB, `af340ea6f5298c13…`.
- **Negative checks** (sealed `results/pilot/pilot-negative.json`): 9/9 checks pass, among them the refusal of an unknown door and
  of a FULL door.
- **Targeted tests** (`src/multi-security-d1-pool-sd04/tests/`): door refusals; prefix mutation, append and
  truncation invariance.

## 3. Other reads

- **E1/E2 errata audit** (`tools/multi-security-d1-pool/sd04/errata_audit.ts`): JSON records of A04C, A04D and SD03
  only (ledgers, sealed records); no market data (`REPORTING_ERRATA.md`).
- **Banks and listings** (`listings.ts`): SD03's sealed selection JSON files, verified against SD03's seal log; no
  market data.
- **Options** (`options.ts`): SD04's sealed pilot and sizing records and `analysis/door-timing.json`; no market data,
  no scores.

## 4. Tests run

| Suite | Command | Result | Data |
|---|---|---|---|
| SD04 targeted | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev … --test src/multi-security-d1-pool-sd04/tests/*.test.ts` | see `VERIFY.md` | fixtures and pinned training doors only |
| Unrestricted `npm test` | not run | — | it reads post-2024 rows (brief §1; memory of the repository) |

## 5. Causality

- **No selection was made, so no door transition happened.**
- **The pilot was not a scored screen.** It evaluated D19 (C19 banks) and D24 (C24 banks). On D24 it also timed
  the slice mode: legacy and flat-start detail runs with the C23 boundary, on C24-bank configurations. That is a
  shape measurement, not a causal slice. No outcome of the pilot is used for any selection or design choice
  (PROTOCOL.md §11.1).
- **Disclosure:** earlier folds were examined in SD03 and earlier assignments (conditional, discovery-informed
  evidence).
