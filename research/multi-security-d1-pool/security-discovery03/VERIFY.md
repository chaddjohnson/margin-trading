# MSD1-SD03 — verification record

> Updated at the end of the P1 (AM1) continuation, 2026-12-11. Sections 1, 2 and 4 are the stop-time record of 2026-12-09,
> with the continuation's re-checks added. Sections 3 and 5–9 describe the final state. The stop version is at commit `dcc5e16e`.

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

## 3. Code and tests (final, 2026-12-11; targeted only; no full-suite claim)

| Check | Result | Evidence |
|---|---|---|
| `tests/am1.test.ts` + `tests/sd03.test.ts` | **23 tests: 23 pass, 0 fail, 0 skipped, 0 cancelled** | `evidence/final/tests.log.txt` |
| TypeScript (`npx tsc --noEmit -p tsconfig.json`) | **0 errors**, after the type-only fix of `am1.test.ts` (AM2 D-d) | `evidence/final/tsc.log.txt` |
| ESLint (`src/multi-security-d1-pool-sd03`, `tools/multi-security-d1-pool/sd03`) | **0 errors in `src`** and in the new report helpers. 2 `no-explicit-any` errors in `tools/…/sd03/analyze.ts` (lines 263, 266) are pre-existing: unchanged since `dcc5e16e`, left as is to keep the exercised tool byte-identical. The stop-time record said "0 errors" for code and tools, but that covered only `src`. 6 warnings. | `evidence/final/eslint.log.txt` |
| Study preflight | **PASS** (standard 5.0.0, scope continuation) | `evidence/final/preflight.log.txt` |
| GPU Phase 14 acceptance (`verify-acceptance.sh`) | **VERIFIED** (pinned files unchanged; gb14 sha256) | `evidence/final/verify-acceptance.log.txt` |
| Entrypoint audit | `[]` | `evidence/final/entrypoints.log.txt` |
| `seal-protect --check` | 1,727 sealed files, 1,673 protected, **0 content differences**, 0 restored. 11 absent and 43 untracked/modified are the same as at the freeze; the 12 for review are `.cache/vg-d1-growth-joint` copies whose hash equals the recorded one. | `evidence/final/seal-protect.log.txt` |
| Code digest | `a3a3baa4…` = A1's `to`. No change to the closure after A1. | `results/amendments/A1.json` |
| Earlier sealed records | unchanged: `git diff --stat 96af554b -- assignment* security-discovery0[12]` is empty | — |

The full `npm test` suite was not run, because it reads embargoed data. Targeted tests only, as the brief requires.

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

## 5. The AM1 continuation records

| Record | sha256 | Commit |
|---|---|---|
| `brief/CONTINUATION_P1_AM1.md` (114 lines, read in full) | `9ec7387dfb4598c9c44d5ebc7614a40c036651c646253d6d47b804f0c3bf77c1` | `aaa69f1b` |
| `results/amendments/A1.json` (code `260d2156…` → `a3a3baa4…`) | `eae798787e8c5fd6efe4a18566ba9313f8739411c0258f965bbc1026aa50f0ba` | `9956fb93` |
| `results/plan/sizing-AM1.json` (L = 3; 90,631,648 / 29.81 h one round; 97,692,392 / 32.12 h two rounds) | `bc4aacb3ca4e340d6395dbdab71b4813a3df9461876d282bdb6520bd5f9a6340` | `fdca81f5` |
| `results/plan/sizing.json` (original STOP, unchanged) | `e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204` | `720f3885` |
| `results/selection/C19.json` | `7360400d3fe454f6b380d531079b5284125d620ce7a437513af501deec08be3c` | `87ef2d3f` |
| `results/selection/C21.json` | `4406861dcf4565a004f58fd379e358144509d30837fa6e227ab33b521edbe474` | `fea524ae` |
| `results/selection/C23.json` | `9929a76daff72fa5880f57d1dccaa5397e03d45d270fde32b1c5c461d1045a5e` | `dd747cb6` |
| `results/selection/C24.json` (the final banks) | `48d52bae0d70eb7332d90797284b6ffbbfe006aff5f5d38fb57f5b40f7b35432` | `0e707412` |
| `results/slices/C19.json` | `8ed5630117c20cc79c2345847d65177e0a97e08c993cf0fe308416cff5436849` | `5413eab4` |
| `results/slices/C21.json` | `867eaf9da2c576e4f116eda8f6f7d836fcb4eac5cf997ffd66c97297c5cff095` | `1ed263c8` |
| `results/slices/C23.json` | `c7bd3ceaad46155b3bd98739d4e4dcdf3e6e6817a18e66c4b69aae030a3a481a` | `2b409fb9` |
| `results/chronology/chains.json` | `58521edcaf7f9e84031b7520d12e0d1edcbcc2f1c49cfafbb5180b1c878b9674` | `3b411ae8` |

- **Seals:** `verify` reports **458 / 458** seals ok (`results/seals.jsonl`, 458 lines). Every sealed record is 0444.
- **Official gate:** every one of the 81 jobs passed it, with an attestation per job in
  `research/multi-security-d1-pool/results/gpu-attestations/sd03-*.json`.
- **Slice replays:** **33 / 33** slice CPU replays reconcile to the GPU's detail hashes (G5; `results/replay/<C>/<S>.json`,
  every row `reconciled`, 0 mismatches). The aggregated slice records required them.
- **Causal order:** each cutoff's selection was sealed and committed before its slice door opened (`DATA_BOUNDARY_AUDIT.md`).

## 6. Reporting tools exercised and verified (brief §6)

| Tool | Result |
|---|---|
| `analyze.ts exports` (first run ever; diagnostic) | **84 CPU replays** (every C24 bank member and diagnostic seed of the 11 symbols on D24). **0 mismatches** against the sealed GPU evidence: centre net, marked DD and lots to the cent, and every lot row (entry, exit, reason, net). 84 per-trade and 84 yearly CSVs, `phenotypes.json`, `c24-metrics.json`. |
| `analyze.ts tables` | `rankings.json` / `.csv`: 11 rows, 0 abstentions |
| `report_data.ts` (new, read-only) | Checks every sealed file a record names against its sha256. Every slice replay reconciled. For every symbol, `rankings.json` equals the sealed C24 selection and chronology: the leader label, robust R, P50, P10, p90 DD, confirmation P10, centre net and marked DD (CPU = sealed), the $35k flag, trades = lots, chain net/DD/three-cap, flat and plain chain nets, and the plain-D1 net. The four ranks recomputed from their stated rules are equal. **0 problems** (exit 0). |
| `report_tables.ts` (new, read-only) | `analysis/tables.md` (T1–T12) and erratum E1 |

**One reporting bug found: erratum E1** (AMENDMENTS.md AM2). Slice occupancy in the sealed replays is the flat share. It is
corrected in reporting only. Nothing sealed changes.

| Output | sha256 |
|---|---|
| `analysis/rankings.json` | `42c684809f7c9bbe6ebea82081f8fb6cb03412a48fefe0b2811c8f576bbb2143` |
| `analysis/rankings.csv` | `56bf39cfe59f682b0a85d391aed60e38a7c99aad4b1ff01928e6847440ebffba` |
| `analysis/c24-metrics.json` | `84cff224ff51f639392ec89bf65a1aa8364639217f96013b5b0ba8058c253d69` |
| `analysis/exports/phenotypes.json` | `ac457b42a7753a944ad77eba5209e183e2715499edd8380583a39d562797a33f` |
| `analysis/tables.md` | `6b1459e43819e0cee9c4977e19528b9556155e2d60f2c69d760626ba75abc852` |
| `analysis/errata/E1-slice-occupancy.json` | `590c3b07ab7e1df396fc039b2e9fa0e41392c843d4d11b21f183ea9b06f32d56` |

`analysis/report-data.json` carries its generation time; its hash is in `CHECKSUMS.sha256`.

## 7. Accounting (ledger; official GPU; pilot included)

| | Value | Ceiling / planning bound |
|---|---|---|
| Jobs | 81: pilot 4, symbol 44, slice 33. All complete, all start/end rows paired, 0 failed, 0 retried, 0 cancelled. | — |
| GPU-job hours | **13.6142** | 40 (hard) / 32.1 (AM1 planning) |
| Requested evaluations | **87,390,346** (fresh 85,231,926 + archive hits 2,158,420) | 220 M (hard) / 165 M (planning) |
| Replicate rounds fired (round 1 / round 2) | C19 0/0; C21 1/0 (GDX); C23 5/1 (DE, ITB, KBE, XBI, XLV; XBI); C24 5/1 (ITB, KBE, SLV, XBI, XLB; KBE) | ≤ 2 per symbol-cutoff |
| Abstentions | 0 at every cutoff | — |

Per stage: `analysis/tables.md` T10. Reprojections at every boundary: `evidence/budget/REPROJECTIONS.md`. The worst case
after C19 was 28.7 h / 94.9 M. Measured throughput was ≈ 0.42–0.47 × the pilot's projected hours per symbol job.

## 8. Storage

- **Archives:** 81 job archives, 168.53 GiB uncompressed, were compressed at close to 14.44 GiB (zstd). There were 81
  restore tests and every one passed (`storage/JOB_ACTIONS.jsonl`). That is 2,123 B per fresh evaluation before
  compression and 182 B after.
- **Free disk:** the lowest observed was 236 GiB, never below the 120 GiB warning or the 100 GiB reserve. The final
  `cache/jobs` is 15 GB (git-ignored).

## 9. Delivery

- Deliverables commit `8fa12eda6b1c5213097397637bdad1ed7bc74b1e`, pushed; remote equal.
- `bundle/multi-security-d1-pool-sd03-continuation-p1-handoff.zip`: 51,279,370 bytes, sha256 `31321add…05653`, built from
  that commit. Its 1,193-file manifest was verified on three fresh extractions.
- The stop-time ZIP (`1a19800d…`) is unchanged.
- Details: `../RESEARCH_RECOVERY.md` top screen.
