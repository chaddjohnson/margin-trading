# RESEARCH_RECOVERY — GPU Phase 11 (acceptance of the per-D1-book emergency protection)

## Top screen

- **Updated:** 2026-12-03T21:47Z (clock, UTC). **Status: INCOMPLETE** — pre-checks complete (all pass); protocol freeze next.
- **Protocol:** `PROTOCOL.md` (its sha256 in `STANDARD_ADOPTION.json`; frozen by `results/protocol-freeze.json` when
  written). Amendment head: none.
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu`, branch `feature/d1-emergency-gpu`
  (integration checkpoint: `docs/integrations/2026-12-03-d1-emergency-gpu/WORK_RECOVERY.md`).
- **Running:** nothing.
- **Next step:** `python3 -I tools/gpu-phase11/protocol-freeze.py`, then `chains/final.sh` (RUN_COMMANDS.md).

## Stage table

| Stage | Status | Output |
|---|---|---|
| Baseline (integrity) | complete 2026-12-03T21:36Z | `results/baseline/` (base 9a73a4ec, 33 studies, 1,473 sealed files of other studies) |
| Archive restore | complete | `results/restore/restore-record.json` (C21 1,276,425 rows, C24 1,013,181 rows; scratch copies in `cache/restore/`) |
| Edge subjects | complete | `results/risk-parity/edge-subjects-D21.json` (`15c5e8e6…`), `-D24.json` (`9fd66ab2…`) |
| Pre-checks | complete (scratch builds of the then-current tree; never evidence) | negative 95/95 (after fixing three copied-tool defects: a Phase 9 regex, two emergency gate cases without the held job's name; a first rerun on builds of an older digest was refused `preflight-compat`, correctly); tamper 27/27; 8 sample parity runs identical (boundary B0, FULL, allem, vgtonly, d1only, Growth first, S3 allem, OFF); emergency risk parity R1–R3 0; emmini stop (75) + resume = reference, CPU = GPU, Q2 pass; sanitizer memcheck/initcheck 0 errors; sustained smoke 229,376 evaluations, parity 336/0; npm test 2,001 / 1,994 / 3 (the record-in-force tests) / 4; generator dry-run S0, S1, S2, P1, P5 PASS. Records in `results/pre-checks/` |
| Protocol freeze | not started | `results/protocol-freeze.json` |
| Campaign `chains/final.sh` | not started | `results/**` |
| Generator | not started | `config/gpu-backend/acceptance.json` |

## Guards

- Never rerun a sealed step; a failed gate → an amendment and a resume (`START=<n>`), never an edit of evidence.
- Never write the main checkout; never chmod sealed files of other studies.
- The real-data anchors read the pinned endpoints only under the engineering purpose parity-test (PROTOCOL.md §4).
