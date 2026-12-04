# RESEARCH_RECOVERY — GPU Phase 11 (acceptance of the per-D1-book emergency protection)

## Top screen

- **Updated:** 2026-12-04T04:29Z (clock, UTC). **Status: COMPLETE** — ACCEPTED 2026-12-04T04:18:55Z (53/53 gates): record `config/gpu-backend/acceptance.json` sha256 `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`, binary gb11 `2607f2bf…`, out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase11-475b224d.json`; post-record checks in `results/post-record/`.
- **Protocol:** `PROTOCOL.md` (its sha256 in `STANDARD_ADOPTION.json`; frozen by `results/protocol-freeze.json` when
  written). Amendment head: A4.
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu`, branch `feature/d1-emergency-gpu`
  (integration checkpoint: `docs/integrations/2026-12-03-d1-emergency-gpu/WORK_RECOVERY.md`).
- **Running:** nothing.
- **Next step:** none in this study. The integration (merge into `main`, final-main verification, ZIP) continues in `docs/integrations/2026-12-03-d1-emergency-gpu/WORK_RECOVERY.md`. Never rerun a step: every record is sealed.

## Stage table

| Stage | Status | Output |
|---|---|---|
| Baseline (integrity) | complete 2026-12-03T21:36Z | `results/baseline/` (base 9a73a4ec, 33 studies, 1,473 sealed files of other studies) |
| Archive restore | complete | `results/restore/restore-record.json` (C21 1,276,425 rows, C24 1,013,181 rows; scratch copies in `cache/restore/`) |
| Edge subjects | complete | `results/risk-parity/edge-subjects-D21.json` (`15c5e8e6…`), `-D24.json` (`9fd66ab2…`) |
| Pre-checks | complete (scratch builds of the then-current tree; never evidence) | negative 95/95 (after fixing three copied-tool defects: a Phase 9 regex, two emergency gate cases without the held job's name; a first rerun on builds of an older digest was refused `preflight-compat`, correctly); tamper 27/27; 8 sample parity runs identical (boundary B0, FULL, allem, vgtonly, d1only, Growth first, S3 allem, OFF); emergency risk parity R1–R3 0; emmini stop (75) + resume = reference, CPU = GPU, Q2 pass; sanitizer memcheck/initcheck 0 errors; sustained smoke 229,376 evaluations, parity 336/0; npm test 2,001 / 1,994 / 3 (the record-in-force tests) / 4; generator dry-run S0, S1, S2, P1, P5 PASS. Records in `results/pre-checks/` |
| Protocol freeze | complete 2026-12-03T21:48:20Z | `results/protocol-freeze.json` (`b88c41f5…`, commit `4ac1c9f8`) |
| Campaign `chains/final.sh` | complete 2026-12-04T04:17:53Z (43 steps; amendments A1–A4, each preserving its failed attempt in `results/superseded/`) | `results/**` |
| Generator | complete 2026-12-04T04:18:55Z: ACCEPTED, 53/53 | `config/gpu-backend/acceptance.json` `475b224d…`; `results/accept-generator.log.txt` |
| Post-record | complete | `results/post-record/` (record-in-force tests 115/115; verify-acceptance VERIFIED; live gate incl. emergency domains; 34/34 preflights; npm test 0 fail) |

## Guards

- Never rerun a sealed step; a failed gate → an amendment and a resume (`START=<n>`), never an edit of evidence.
- Never write the main checkout; never chmod sealed files of other studies.
- The real-data anchors read the pinned endpoints only under the engineering purpose parity-test (PROTOCOL.md §4).
