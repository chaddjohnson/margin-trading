# RESEARCH_RECOVERY — MSD1-A01: multi-security D1 comparable standalone baseline (assignment 01)

## Top screen

- **Updated:** 2026-12-02T18:01:13Z (clock, UTC). **Status: INCOMPLETE** — engineering gates in progress; no official evaluation has
  run; the protocol is NOT frozen (PROTOCOL.md + STANDARD_ADOPTION.json written; preflight PASS).
- **Brief:** `brief/BRIEF.md` (sha256 `687d84fc…cdc25`, 178 lines, read in full incl. §9). Assignment 01 only.
- **Branch:** `research/multi-security-d1-pool` from `main` `ef0014bc` (main checkout). Nothing committed yet.
- **Gates so far:** E1 PASS (acceptance VERIFIED with rebuild); E2 PASS (rerun under code digest `6a72f7ac…` after the
  stages.ts rank fix + eslint --fix; superseded record kept in cache/E2-data.superseded-1.json); pilot (E9): single DIS
  2,181 req/s; concurrent DIS+DE 2,750 req/s (×1.26 ≥ 1.25) → **MSD1_PARALLEL=2**; ≈ 13.6k requested per broad lane;
  4,036 bytes per fresh evaluation; VRAM 6.0 GB (one job) / 11.3 GB (two).
- **Running:** units `msd1-e4` (CPU/GPU parity, 7 symbols × D19/D24) and `msd1-e6` (identities); harness wait task bdk395nuj.
- **Next:** E5 → tests chain (`chains/tests.sh`, E7) → record E7 → commit code+docs → `msd1 -- gates` → commit →
  `msd1 -- freeze` → commit → chain C19…C24 with MSD1_PARALLEL=2.

## Environment

- Node via fnm (`.node-version`), every evaluating process `node --no-maglev`. Credentials: `.env` (git-ignored; never printed).
- Untracked, NOT ours, never stage: `research/d1-downside-protection/`, `research/d1-downside-protection-campaign/`,
  `research/gpu-phase10/` (ignored caches of the d1dp branch whose .gitignore lives on that branch), `research/msft-d1-growth/`,
  `research/qqq-multi-hour-feasibility/`.

## Decisions (pre-freeze; to be recorded in PROTOCOL.md)

- Code lineage: P9-MSFT's study code (`research/msft-d1-growth` @ `0e5d943b`) arm D → `src/multi-security-d1-pool/`; the
  symbol is a job dimension; search lane re-derived mechanically from the pilot lane (byte-identical to MSFT's but header/type).
- Policy: `re-40-25-25@1.0.0` (pilot EXP arm) = the brief's caps; secondary $35k = pilot CTRL verdict (report-only).
- Primary rule: robust-profit with the brief's tie-breaks; up to 2 alternates (distinct ledgers); diagnostic candidate
  when no qualified member.
- Seeds: symbol-free lane keys (common random numbers across symbols).
- Dates: development 2016-01-04 → 2024-12-31 (R1; = brief's 2016-01-01 in trading days); validation end fixed at the
  brief's 2026-10-23 (earlier than R1's 2026-10-30, permitted by standard §0.3) — never opened (no door beyond D24).

## Data (canonical files; git-ignored)

| Symbol | Rows | sha256 | First → last row (UTC) |
|---|---:|---|---|
| COPX | 572,425 | 2ed2187f3daeeaa5a04e87680ff3cfbb9aaaa29ee7f56c1fa6fe1318e75999a3 | 2016-01-04T14:30Z → 2026-10-30T20:38Z |
| ITB | 1,056,672 | 79f3d1efcdcd5b9c15f23c07bc726cc46d6a099fa1b512c713bd608854cf2354 | 2016-01-04T09:00Z → 2026-10-30T20:46Z |
| DE | 1,056,071 | 2bb5c10ee6467d07f1e9f626975392bd3b506247b55a03c4d7749ef63341afd8 | 2016-01-04T10:59Z → 2026-10-30T20:00Z |
| DIS | 1,283,882 | 26c1490790e72df6ab08738f6b40f0f5f470a65f0b607f4c2e959c8bd232b01e | 2016-01-04T09:00Z → 2026-10-30T23:53Z |

## Guards

- Do-not-rerun: the four imports (verified). No sealed stage yet.
- Never open any door beyond 2024-12-31; never compute validation-period returns.
