# MSD1-SD04 — verification record

- **Final verification:** 2026-12-12, 16:30:51Z → 16:32:28Z (`date -u`; `evidence/final/started.txt`, `finished.txt`).
- **Branch:** `research/multi-security-d1-pool`, verified at HEAD `629dd932` plus the uncommitted deliverables.
- **Scope:** targeted and data-safe only. The full `npm test` suite was not run, because it reads post-2024 rows
  (brief §1).

## 1. Readiness (before any SD04 work)

| Check | Result | Evidence |
|---|---|---|
| Brief read in full (114 lines, 30,846 bytes, final stop rule reached) | sha256 `9ada27a6df63c7e212861b06c324a343dd6a6edeb6dd01348edb45dc7396ef12` | `brief/BRIEF.md` |
| SD03 checkpoint | study branch `61cd034f` = origin; SD03 seals 458/458; SD03 CHECKSUMS 1,083 OK; continuation ZIP sha256 `31321add…` matches; no live campaign | `RESEARCH_RECOVERY.md` (SD04 top screen) |
| `main` | `origin/main` `256b8d3f` an ancestor of HEAD (no merge needed) | `git merge-base --is-ancestor` |
| Optimization standard 5.0.0 | read in full 2026-12-12T15:09:57Z; adopted | `STANDARD_ADOPTION.json` |

## 2. Final checks

| Check | Result | Evidence (`evidence/final/`) |
|---|---|---|
| SD04 targeted tests (`GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-sd04/tests/*.test.ts`) | **32 tests, 9 suites: 32 pass, 0 fail, 0 cancelled, 0 skipped, 0 todo** | `tests.log.txt` |
| TypeScript, repository config (`npx tsc --noEmit -p tsconfig.json`, `src/**`) | **0 errors** | `tsc.log.txt` |
| TypeScript, `src/**` + `tools/multi-security-d1-pool/sd04/*.ts` (a temporary config extending `tsconfig.json`) | **0 errors** | `tsc-tools.log.txt` |
| ESLint (`src/multi-security-d1-pool-sd04`, `tools/multi-security-d1-pool/sd04`) | **0 problems** | `eslint.log.txt` |
| Study preflight (`npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery04`) | **PASS** (standard 5.0.0, scope continuation) | `preflight.log.txt` |
| GPU acceptance (`tools/gpu-backend/verify-acceptance.sh`) | **VERIFIED**: 16/16 PASS (Phase 14 record `76ff80fd…`, pinned CPU/CUDA/host/policy groups, evidence, binary gb14 sha256) | `verify-acceptance.log.txt` |
| Entrypoint audit (`src/gpu-backend/entrypoints.ts`) | `[]` (no unapproved official entrypoint) | `entrypoints.log.txt` |
| `seal-protect --check` | 1,727 sealed files, 1,673 protected, **0 content differences**, 0 restored. The 11 absent, 43 untracked-or-modified and 12 for-review entries (`.cache/vg-d1-growth-joint`, other studies) are identical to the freeze-time check | `seal-protect.log.txt`; `evidence/freeze/seal-protect.log.txt` |
| SD04 seals (`SD4 verify`) | **9/9** | `sd04-verify.log.txt` |
| Independent seal check (sha256 and mode) | SD03 **458/458**, SD04 **9/9**, every file 0444 | `seals-independent.log.txt` |
| Code digest (import closure of `main.ts`, 199 files) | `c75e7e0d…` = code amendment A1's `to`; no closure change after A1 | `code-digest.log.txt` |
| Earlier studies (A02–A04D, SD01–SD03) | unchanged: `git diff --stat 61cd034f -- …assignment0* …security-discovery0[123]` is empty; no working-tree change | — |
| Ledger | 7 sessions, all paired (no unpaired job); 12,959 requested; 0.0387 GPU-job hours; within the ceilings and the plan bound | `SD4 status` |
| Data boundary | 15 door openings, D19 (to 2019-12-31) and D24 (to 2024-12-31) only | `DATA_BOUNDARY_AUDIT.md` |
| Running jobs | none: no `sd04*` unit; `msd1.slice` idle; no SD04 process | `systemctl --user list-units`, `ps` |
| Free disk | 236 GiB on `/` (reserve 100 GiB, warning 120 GiB) | `df -h` |

## 3. Sealed records (all 0444, in `results/seals.jsonl`)

| Record | sha256 | Commit |
|---|---|---|
| `PROTOCOL.md` 1.0.0 | `69983a643924d72f2fecc3d1dbf55a7f5b64a3f9cfe602704f15d989634d4ce5` | `edf49df5` (before any evaluation) |
| `STANDARD_ADOPTION.json` | `9ff856d179dc2e652f4577898dee7e53e25a3393c51e6684851d5830c879dec7` | `edf49df5` |
| `results/protocol-freeze.json` (code `3d21400c…`) | `c9430f05276dd2faf8e91f77c4423189840311ef50e8dbc40b8623fb4f651506` | `e2f13d76` (before the pilot) |
| `results/pilot/pilot-negative.json` | `82a0b54d981fc5948bf9d250752578e3d174a17608b8558d2128ea03793fc1af` | `cb2f47c3` |
| `results/pilot/pilot-D19.json` | `766678af91d817887d4b6e72527ab2d93ae2bbd4e500fd0e37b707716645e6a0` | `cb2f47c3` |
| `results/pilot/pilot-D24.json` | `8715d3037dd86ae2b25a683103a8a28bf8d34e48dc2560d36233756931925e0d` | `cb2f47c3` |
| `results/pilot/pilot-D19-rerun.json` | `fa92b2110653672f86b355a97bd5489cffccdc264ccf82a17cb8bfcb77db72d8` | `cb2f47c3` |
| `results/pilot/pilot-D24-rerun.json` | `929c10e2a29320daedfaf65c407afe9331f1d3551970064f715482e8e164b526` | `cb2f47c3` |
| `results/amendments/A1.json` (code `3d21400c…` → `c75e7e0d…`) | `db9669ba90b45595788f7722b3bcfbfc5ecd77ff5953edfd4bb1dfdc2de41be6` | `cb2f47c3` |
| `results/pilot/pilot-D19-stop.json` | `fd54cfd318f4cd6413d175a06dd5654025b98f54f64129ff3e5b729df6be0e7a` | `629dd932` |
| `results/plan/sizing.json` (decision STOP) | `425f0a180c918546d9a3d4ec1d230f6a9eb44145a6d18b8c3fb69024df037d69` | `629dd932` |

**Sizing reproduced independently.** `tools/multi-security-d1-pool/sd04/options.ts` applies the frozen rule's rates
and overheads to independently recomputed exact counts. It gives Plan A = 32,813,525 requested (identical) and
114.78 GPU-job hours, against the sealed 114.77 h. The 0.01 h difference comes from the actual D21/D23 session counts
(1,511 / 2,012) replacing the record's fallback 1,510 / 2,011 (AMENDMENTS AM2 D-a).

## 4. Official sessions (attestations in `research/multi-security-d1-pool/results/gpu-attestations/sd04-pilot-*`)

All 7 sessions passed the official gate:

- 17/17 checks: purpose official-optimization; Node v24.21.0 with Maglev disabled; acceptance ACCEPTED (Phase 14); and
  the rest;
- smoke kernel OK;
- parity mini-set 28/28 identical on the session's own dataset (D19 `ecad7c53…`, D24 `af340ea6…`);
- binary gb14 `3bdfc8bd…`, device `GPU-ae5f222c…`, host path parallel.

## 5. What could not be verified, and why

- **The campaign checks were not exercisable.** The CPU detail-identity replays, chain assertions, per-cutoff
  selection seals and reprojections belong to stages that did not run (sizing STOP). The tools for them were not built
  (AMENDMENTS AM2 D-c).
- **Counts.** Coverage and count assertions are verified at the enumeration level (targeted tests;
  `RANKINGS.md` counts equal the brief's census 4,621,056).

## 6. Delivery

| Item | Value |
|---|---|
| Deliverables commit | `1a2308c5`; data-boundary note `3d1d7650`; both pushed by fast-forward to `origin/research/multi-security-d1-pool` (`git ls-remote` equal to HEAD after each push) |
| Handoff ZIP | `bundle/multi-security-d1-pool-sd04-handoff.zip`: **766,833 bytes**, sha256 `118d7e13fbbc79cf6c99a973259f4624f04abbc1a825ce06885491e48640f6ea`; built from `3d1d7650` by `tools/multi-security-d1-pool/sd04/bundle_sd04.sh`; 90-file SHA-256 manifest verified on two fresh extractions by the script and a third after the copy; `unzip -t` clean; no archive, dataset, market-data, cache or credential file |
| ZIP contents | IDENTITY.txt, EXCLUSIONS.txt (SD03 door pins of the symbol-doors read; SD04 datasets; compressed archives with restore commands; other git-ignored state), CHECKSUMS.sha256, the committed SD04 study tree, SD04 code, tools and tests, the SD04 attestations, the study ROADMAP and checkpoint |
| Study checksums | `CHECKSUMS.sha256` (every committed study file except itself and `bundle/`) |
| Free disk at delivery | 236G on `/` (2026-12-12T16:34:52Z) |
| Running jobs at delivery | none (no `sd04*` unit, no SD04 process; `msd1.slice` idle; no watcher) |
