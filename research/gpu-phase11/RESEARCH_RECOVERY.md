# RESEARCH_RECOVERY — GPU Phase 11 (acceptance of the per-D1-book emergency protection)

## Top screen

- **Updated:** 2026-12-03T21:45Z (clock, UTC). **Status: INCOMPLETE** — pre-checks running; protocol not yet frozen.
- **Protocol:** `PROTOCOL.md` (its sha256 in `STANDARD_ADOPTION.json`; frozen by `results/protocol-freeze.json` when
  written). Amendment head: none.
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu`, branch `feature/d1-emergency-gpu`
  (integration checkpoint: `docs/integrations/2026-12-03-d1-emergency-gpu/WORK_RECOVERY.md`).
- **Running:** pre-check units `d1em-pre-parity`, `d1em-pre-tamper` (outputs in
  `/home/chad/.local/share/margin-trading-worktrees/scratch-d1em/`, never in `results/`).
- **Next step:** finish the pre-checks (negative rerun, npm test, Strategy Lab typecheck/lint), commit, protocol freeze,
  then `chains/final.sh` (RUN_COMMANDS.md).

## Stage table

| Stage | Status | Output |
|---|---|---|
| Baseline (integrity) | complete 2026-12-03T21:36Z | `results/baseline/` (base 9a73a4ec, 33 studies, 1,473 sealed files of other studies) |
| Archive restore | complete | `results/restore/restore-record.json` (C21 1,276,425 rows, C24 1,013,181 rows; scratch copies in `cache/restore/`) |
| Edge subjects | complete | `results/risk-parity/edge-subjects-D21.json` (`15c5e8e6…`), `-D24.json` (`9fd66ab2…`) |
| Pre-checks | running | scratch only; `results/pre-checks/` keeps the negative pre-check's gate attestations and two job records (moved there, not mixed with the campaign's) |
| Protocol freeze | not started | `results/protocol-freeze.json` |
| Campaign `chains/final.sh` | not started | `results/**` |
| Generator | not started | `config/gpu-backend/acceptance.json` |

## Guards

- Never rerun a sealed step; a failed gate → an amendment and a resume (`START=<n>`), never an edit of evidence.
- Never write the main checkout; never chmod sealed files of other studies.
- The real-data anchors read the pinned endpoints only under the engineering purpose parity-test (PROTOCOL.md §4).
