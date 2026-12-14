# MSD1-SD04 — verification record (final, full O1 / Plan A campaign)

**Result: every check passes.**

- **When.** The final checks ran 2026-12-14T16:31:21Z → 16:32:04Z at HEAD `f646a40c`
  (`tools/multi-security-d1-pool/sd04/final_checks.sh`, logs in `evidence/am4/final/<check>.log.txt`, each ending
  "exit <code>"). Two follow-ups were run after that pass; their logs sit beside the others:
  - the full restore of every archive (16:32:39Z → 16:34:11Z);
  - the code-digest check, now part of the script.
- **One rerun.** The seal/amendment check first exited 1 on a division by zero. Its post-campaign projection divided by
  the remaining overhead, which is 0 once the campaign is complete. The check was guarded (break-even multiplier `None`)
  and rerun; the logged result is the rerun. Nothing else was changed to make a check pass.
- **Earlier records** are preserved: `stop-original/VERIFY.md`, `continuation-o1/VERIFY.md` and
  `continuation-am4/VERIFY.md`.

## 1. Final checks

| Check | What it verifies | Result |
|---|---|---|
| seals-amendments (`stop_check.py`) | every row of `results/seals.jsonl` (sha256 and bytes of the file as it is now); `AMENDMENTS.md` at the AM4 freeze commit `f58b5bc2` hashes to the freeze pin `e90eaf9a…` and is a byte prefix of the current file (15,384 → 23,190 bytes); the last sealed reprojection reproduces (23.223 h) | **5,414/5,414 seals verify; append-only OK; reprojection reproduces** |
| code-digest (`digest_check.ts`) | the evaluation code digest (import closure of `main.ts`) equals the AM4 freeze and code amendment A3 | **`c7cb2a5c…` = freeze = A3** |
| restore (`restore_check.py`), first and last per group | streamed zstd decompression hashes to the recorded original sha256 and size | 46/46 |
| restore-all (`restore_check.py --all`) | the same for every archive | **4,005/4,005** (34 groups) |
| boundary (`boundary_check.py`) | every logged door opening ends on or before 2024-12-31 | **5,482/5,482**; latest last session 2024-12-31 |
| tests | `src/multi-security-d1-pool-sd04/tests/*.test.ts` (E2: enumeration and counts, admission refusals, banks, candidates = SD03's, cap/emergency/no-cooldown, instrument determinism and CRN, sampling, door assignment, band rule, protected list, door refusals, prefix mutation/truncation, guards, AM3/AM4 constants) | **68 pass, 0 fail, 0 skipped** |
| policy | `src/gpu-backend/tests/policy.test.ts`, including the merge gate (the recorded acceptance matches the tree) | **11 pass, 0 fail** |
| tools-tests | `tools/multi-security-d1-pool/sd04/tests/*.test.ts` (controller, recon, replay, analysis, rendering, tables incl. the leader detail) | **109 pass, 0 fail** |
| tsc / tsc-tools | the repository typecheck and the SD04 tools typecheck | clean |
| eslint | `src/multi-security-d1-pool-sd04`, `tools/multi-security-d1-pool/sd04` | clean |
| preflight | `npm run research-preflight -- --study …security-discovery04` | **PASS** (standard 5.0.0, scope continuation; GPU acceptance ACCEPTED `3bdfc8bd…` on `GPU-ae5f222c…`) |
| entrypoints | `src/gpu-backend/entrypoints.ts` audit | clean (`[]`) |
| verify-acceptance | `tools/gpu-backend/verify-acceptance.sh` (Phase 14 record; pinned files; binary `gb14` sha256) | **VERIFIED** |
| seal-protect | repository-wide sealed-file protection, `--check` | 0 restored, 0 content differs. The 43 "untracked or modified" entries are pre-existing git-ignored `.cache/vg-d1-growth-joint/` pilot files of another study, with content equal to their seals; none is SD04's |
| sd04-status | ledger 4,006 attempts, 23.223 GPU-job h, 30,892,582 requested; sizing GO (AM4, Plan A); AM3 and AM4 frozen; pending doors 0 at every cutoff and round; seals 5,414 OK | OK |
| bash-syntax | `campaign.sh` | OK |
| units | no `sd04*` unit, no official runner, no controller process; `msd1.slice` loaded with 0 tasks | **none running** |
| main-unchanged | `main` and `origin/main` | `256b8d3f…` both, unchanged |
| df | free space on `/` | 226 GiB |

Every SD04 sealed file is mode 0444: 5,414 of 5,414.

## 2. Checks made during the campaign (sealed records)

| Check | Rule | Result | Record |
|---|---|---|---|
| E3 per-job GPU gate | purpose, acceptance, server/binary/device, capability coverage, smoke kernel, memory, attested host path, pool parity subjects on the job's own door | every attempt passed its gate (4,006 attestations for 4,006 attempts, 4,005 jobs) | attestations `research/multi-security-d1-pool/results/gpu-attestations/sd04-*` |
| Census identity | a centre re-requested in round B / P2 equals its census record (net; P2 also detail = centre and signature) | no failure | the round records |
| R1a ×4 | ≤ 48 census rows of the first round-A record per cutoff: every census field CPU = GPU | 4 × 48 rows; 1,095 + 3 × 1,093 fields bit-identical; max $0 | `results/recon/R1a-*.json` |
| R1b ×4 | the first ≤ 6 P2 centres: CPU detail hash = GPU and every centre metric equal | 3 / 4 / 4 / 4 centres; 84 / 120 / 128 / 132 fields bit-identical | `results/recon/R1b-*.json` |
| R2 | every C19 slice row of the first C21 round-A record: detail hash and envelope within $0.01, chain semantics | 2 rows OK | `results/recon/R2-C21-*.json` |
| §9.4 fold slice replays | every official slice row (legacy and flat): CPU detail hash = GPU | 854 + 370 + 485 subjects, 0 blocked, 0 semantics failures | `results/replay/C19|C21|C23.json` |
| C24 export replays | 93 leaders and representatives against their P2 detail | 93/93 identical; 3,069/3,069 fields; max $0 | `results/exports/C24.json` (`edc97768…`) |
| Reprojection and drift | after every round process, every 25 jobs and at every cutoff boundary: ≤ 53.0 h and ≤ 36 M | 23 reprojections and 154 drift checks after S6-1, all fitting (projected 23.26–50.43 h). The only stop is the AM4 one-job exit 3, resolved by S6-1 | `results/plan/reprojections.jsonl` |
| CPU subject cap | ≤ 5,000 | 2,009 (protocol count; tools' guard 2,011) | TABLES §3 |
| Resource ceilings | ≤ 55 GPU-job h and ≤ 40 M requested; disk reserve 100 GiB | 23.223 h; 30,892,582; minimum free 225.72 GiB | `results/ledger.jsonl`, `evidence/am4/campaign-status.jsonl` |

## 3. Pre-campaign gates (AM4, 2026-12-12)

`evidence/am4/gates/`:

- targeted tests 68/68, policy 11/11, tools tests 81/81;
- tsc and eslint clean, preflight PASS, entrypoints clean;
- acceptance VERIFIED, seal-protect clean.

## 4. What could not be verified, and why

- **The unrestricted `npm test`** was deliberately not run: it reads market data after 2024-12-31, which the brief
  forbids for SD04. The targeted suites above cover SD04's code; the policy merge gate covers the GPU acceptance.
- **Validation, holdout and prospective evidence** do not exist for any SD04 result. That is by design (Gate D3; the
  standard's evidence categories).
- **The superset datasets** removed after each job are not kept. They are rebuildable from the pinned doors and the
  sealed job identities; their sha256 are in `storage/DATASET_ACTIONS.jsonl`.

## 5. Delivery

- Branch `research/multi-security-d1-pool`; push verified with `git ls-remote origin research/multi-security-d1-pool`.
- `main` unchanged.
- ZIP `bundle/multi-security-d1-pool-sd04-am4-handoff.zip`, verified from a fresh extraction.
- The commit, path, size and sha256 are in `bundle/DELIVERY_AM4_FINAL.md` and in the final chat report.
