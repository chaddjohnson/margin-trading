# MSD1-SD03 — verification record

All times are UTC, from `date -u` or the records. Branch `research/multi-security-d1-pool`.

## 1. Readiness and integrity

| Check | Result | Evidence |
|---|---|---|
| Brief read in full (76 lines, final section present) | yes; sha256 `60291f6bdd50d41f20574afbcdf36db14118c68f79ef632fc32f621e818a7a25` | `brief/BRIEF.md` |
| `main` reconciled (merge, no rewrite) | `origin/main` `256b8d3f` is an ancestor of HEAD (re-verified by fetch 2026-12-09) | `git merge-base --is-ancestor` |
| GPU Phase 14 acceptance | VERIFIED: binary gb14 `3bdfc8bd…`, reproducible rebuild, device `GPU-ae5f222c…`, record `76ff80fd…` | `evidence/readiness/verify-acceptance.log.txt` |
| Optimization standard 5.0.0 | read in full 2026-12-09T14:29:40Z; registered sha256 `68487de7…` | `STANDARD_ADOPTION.json` |
| Study preflight | **PASS** (standard 5.0.0, scope continuation; notices only) | `npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery03` |
| Entrypoint audit | `[]` (no unapproved official entrypoint) | `src/gpu-backend/entrypoints.ts` |
| Sealed-file protection (`seal-protect --check`) | 1,727 sealed files, 1,673 protected; 0 content differences; 0 restored; 11 absent and 43 untracked/modified-in-Git entries, identical before the freeze (14:35Z) and at the stop (re-run 14:53Z); the 12 listed for review are `.cache/vg-d1-growth-joint` copies whose actual hash equals the recorded one | `tools/gpu-phase5/seal-protect.ts --check` |
| Earlier sealed records modified | none (A01–A04D, SD01–SD02 untouched) | `git diff --stat 96af554b -- research/multi-security-d1-pool/{assignment*,security-discovery0[12]}` is empty |

## 2. Data

| Check | Result |
|---|---|
| Door pins | 88 / 88. Every symbol has 1,006 / 1,511 / 2,012 / 2,264 sessions, equal to the NYSE calendar (0 missing, 0 extra). DE, GDX and ITB D24 prefixes equal A01/A04D's pins. `data/DOOR_PINS.json` sha256 `b3d62ac4…` |
| Liquidity (prior-only) | 11 / 11 CLEAR PASS at C19, C21, C23 and C24. `results/data/liquidity.json` sha256 `3e6e39a8…` |
| EWA import | 790,334 rows, sha256 `f3a339f0…`, 2016-01-04 → 2024-12-31 only |
| Data boundary | no row after 2024-12-31 read (`DATA_BOUNDARY_AUDIT.md`) |

## 3. Code and tests (targeted only; no full-suite claim)

| Check | Result |
|---|---|
| `src/multi-security-d1-pool-sd03/tests/sd03.test.ts` | **13 tests: 13 pass, 0 fail, 0 skipped, 0 cancelled** |
| TypeScript (`npx tsc --noEmit -p tsconfig.json`) | 0 errors |
| ESLint on SD03's code and tools | 0 errors; 6 warnings (unused names, use-before-define); formatting applied with `--fix` before the freeze |
| `tools/multi-security-d1-pool/sd03/analyze.ts` | prepared for the continuation; **never run** (no C24 banks exist) |

The full `npm test` suite was not run. Targeted tests only, as the brief requires.

## 4. Freeze, pilot and the sizing gate

| Record | sha256 | Commit |
|---|---|---|
| `PROTOCOL.md` (1.0.0) | `e40d0fb87e8c74f6653953a5afc5e127feebfbcd1c4a7a9e6be185d8641654e9` | `3aa68d9d` (before any official evaluation) |
| `STANDARD_ADOPTION.json` | `b11e7ff8a598c4f77c545eaa7a731214b671fae2dcaa3cfa438cb5c00b5dc5b5` | `3aa68d9d` |
| `results/protocol-freeze.json` (code digest `260d2156…`) | `226742144bda4f55785b549ab089926d48b946d17cfa95172ea036bdf3677820` | `0eed4471` (before the pilot) |
| `results/pilot/DE-D19.json` | `52e28c04a80b9250…` | `321525d7` |
| `results/pilot/DE-D24.json` | `bca083cb1c959eac…` | `321525d7` |
| `results/pilot/ITB-D19.json` | `65af57f3fc22a36c…` | `321525d7` |
| `results/pilot/ITB-D24.json` | `ce4b5b3e5979d7d6…` | `321525d7` |
| `results/plan/sizing.json` (decision: STOP) | `e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204` | `720f3885` |

- Every sealed record is 0444 and listed in `results/seals.jsonl`.
- Every pilot job passed the official gate: purpose, acceptance, server, binary and device, pool capability coverage (cap search, emergency search), smoke kernel, the attested host path, and parity subjects on its own door.
- The attestations are in `research/multi-security-d1-pool/results/gpu-attestations/sd03-pilot-*.json`.

**Sizing projections reproduced independently.** A separate script, using the sealed measurements and the frozen formula, gives L = 8: 171.8 M / 56.4 h and L = 3: 104.8 M / 34.4 h. Both equal the sealed record.

## 5. Accounting (official GPU, pilot included)

| Job | Wall s | Requested | Fresh | Archive hits |
|---|---:|---:|---:|---:|
| sd03-pilot-DE-D19 | 136.4 | 162,874 | 161,943 | 931 |
| sd03-pilot-DE-D24 | 244.8 | 182,187 | 181,046 | 1,141 |
| sd03-pilot-ITB-D19 | 153.4 | 157,680 | 156,643 | 1,037 |
| sd03-pilot-ITB-D24 | 234.3 | 145,290 | 144,110 | 1,180 |
| **Total** | **768.9 (0.214 GPU-job hours)** | **648,031** | **643,742** | **4,289** |

- Against the ceilings: 0.53 % of 40 GPU-job hours and 0.29 % of 220 M requested evaluations.
- Failed or interrupted jobs: 0.
- CPU replays: 0.

## 6. Storage

Compress-at-close was applied to every completed job (`storage/JOB_ACTIONS.jsonl`). For each archive:

- the original sha256 is recorded;
- `zstd -t` passes;
- a full restore is made, and its sha256, row counts, `PRAGMA integrity_check` and the Store consumer digest equal the original;
- the original is removed only after that.

| Archive | Original bytes | zstd bytes |
|---|---:|---:|
| DE-D19 | 310,784,000 | 27,863,084 |
| DE-D24 | 405,327,872 | 38,178,609 |
| ITB-D19 | 295,354,368 | 22,429,245 |
| ITB-D24 | 326,336,512 | 30,932,886 |

- Measured archive size: ≈ 1.9–2.2 KB per evaluation uncompressed, ≈ 0.17 KB compressed.
- Free disk stayed at ≈ 251 GiB throughout (reserve 100 GiB, warning 120 GiB; never crossed).
- Restore an archive with `zstd -d -o <archive> <archive>.zst`.

## 7. Delivery

Final branch, commits, remote match and the handoff ZIP are recorded in `RESEARCH_RECOVERY.md` (SD03 top screen) after the push.
