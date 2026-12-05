# VERIFICATION — brief requirements and how each was verified

Brief: `BRIEF.md` (sha256 `0ad048a6bc5b9685f70cdac568b80a5af8b339da1e3a758ad08ef12ae8d21504`, read in full through §10).
Acceptance: `config/gpu-backend/acceptance.json` sha256 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`
(GPU Phase 11, 53/53 gates), binary gb11 `2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c`.

## 1. Requirements

| Brief requirement | Verified by | Result |
|---|---|---|
| Generic, typed per-D1-book policy (off / fixed / optimizable), exact integer units, the sealed domain (T 700–1000 step 25; NONE / STAB / REC / AND / OR; n 1–10; r 100–800 step 50), canonical identities, fail-closed validation, versioning | `src/d1-emergency/tests/config.test.ts`, `domain.test.ts` | pass (domain = the sealed grid, 4,238 policies; malformed / off-domain refused) |
| CUDA port, bit-exact, incl. the one-ulp boundary | gates A1 (64,624 subjects with policies, 0 mismatches), EM2 (430 exact-level fills, 0 'above' triggers, 0 bad), A5 | pass |
| Capability bit; encoder, domain, Lab, pool, official gate; unsupported combinations refused, no silent CPU fallback | `gpu-interface.test.ts`; E3 (22 emergency negative cases); E4 T24–T27; the live gate with emergency domains (§2) | pass |
| OFF parity, legacy identities | A1 (Phase 9's runs without policies), A2, A3 (sealed optimizer replays identical), A4, R1–R3, Q1; `evaluate.test.ts` OFF identity | pass |
| N/emergency unchanged (`gep1-8776bac1b9faf51a`, `E-T0975-AND-n01-r0100`, AND 975 / 1 / 100) | EM1 (production replay = generic CPU = GPU); `src/gdx-emergency-overlay/` differs from the base only in `capability.ts`'s comment and refusal text and its test's stricter manifest assertion; portfolio parity 7/7 | pass |
| Sealed study files byte-identical to `d6d4a7cc` | `git diff --quiet d6d4a7cc HEAD -- src/d1-gdx-emergency-protection research/d1-gdx-emergency-protection`; the overlay test asserts it | identical |
| Vintage registry repaired | `config/market-data/vintages.json` (two entries copied verbatim from `68bf1273`); `evidence/vintage/` (prefix verification 10/10); `datasets.test.ts` | pass (npm test 0 failures) |
| Full official GPU re-acceptance (fixed-seed engineering mini-optimization, multi-security emergency tasks, negative and tamper tests, sanitizer, reliability, resume, throughput OFF vs ON) | `research/gpu-phase11/` gates A4, A4-EM, R4, A1 modes `mixed` / `both` / `d1only` / `vgtonly`, E3, E4, A5, A6, stop / SIGKILL + resume, P2 | ACCEPTED |
| Real-data anchors (three endpoints, lots, events) | EM1; REPORT §4 | the brief's figures exactly |
| No re-optimization, no N/emergency parameter study, no default enablement, no change to N/original, New L0, Growth, the allocator, date ranges or frozen protocols | `git diff 9a73a4ec` touches no research file outside `research/gpu-phase11/`, no `config/research/`, no strategy or allocator source; integrity E10 (24,205 tracked research files = base; 33 study preflights; sealed-file modes; B4/B5 freeze) | pass |
| Full test suites | npm test 2,003 / 1,999 / 0 fail / 4 skipped; root tsc 0; Strategy Lab typecheck, lint, Vitest 339, build, Playwright 84 | pass |
| Integration report with a future-research handoff | `REPORT.md`, `CAPABILITY_MATRIX.md`, `TEST_COVERAGE.md`, `RUN_COMMANDS.md`, `docs/gpu/D1_EMERGENCY.md` | written |

## 2. Post-record checks (on the feature branch, record in force)

`research/gpu-phase11/results/post-record/`: record-in-force tests 115/115; `verify-acceptance.sh --rebuild --device`
VERIFIED (19 PASS); live official gate on D24 open for the pilot domain (35 features, 18/18 parity subjects), an emergency
search domain and N/emergency's fixed policy (36 features incl. `F_D1_EMERGENCY`, 33/33); refused without
`--no-maglev` and under purpose `diagnostic` (exit 3); 34/34 study preflights; npm test 2,003 / 0 fail.

## 3. Final `main`

- `origin/main` before the merge: `9a73a4ec75891d73dcc61b55647b76cfc1f34d5d` (= local `main`, checked with
  `git ls-remote` immediately before).
- Feature branch pushed first: `feature/d1-emergency-gpu` = `832f89a713792cc4bde588c7e4ce16af8a4ca653` (ls-remote equal).
- Merge: `cd65f99028089ffe4b4786ae3dcd5486ba7ed2ba`, a `--no-ff` merge (parents `9a73a4ec`, `832f89a7`) whose tree is
  exactly the verified feature tree (`main` had not moved). Pushed as a fast-forward `9a73a4ec..cd65f990`; `git
  ls-remote origin refs/heads/main` = `cd65f990…`.
- Independent acceptance on the merged commit (`research/gpu-phase11/results/final-main/`): `verify-acceptance.sh
  --expect-record-sha256 475b224d… --binary research/gpu-phase11/build/gb11 --rebuild --device` **VERIFIED**; the
  record-in-force tests 115/115; the live official gate with an emergency search domain on D24 open (36 features, 33/33
  parity subjects); `research-preflight` of `research/gpu-phase11` PASS.
- Later commits on `main` (evidence, closing checkpoint) are documentation and evidence only; none touches a pinned file
  (re-verified after each, see `WORK_RECOVERY.md`).
