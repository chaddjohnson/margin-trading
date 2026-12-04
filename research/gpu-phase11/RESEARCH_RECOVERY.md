# RESEARCH_RECOVERY — GPU Phase 11 (acceptance of the per-D1-book emergency protection)

## Top screen

- **Updated:** 2026-12-04T03:24Z (clock, UTC). **Status: INCOMPLETE** — steps 39–43 rerunning on the final pinned files (amendment A4); then the generator.
- **Protocol:** `PROTOCOL.md` (its sha256 in `STANDARD_ADOPTION.json`; frozen by `results/protocol-freeze.json` when
  written). Amendment head: A4.
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu`, branch `feature/d1-emergency-gpu`
  (integration checkpoint: `docs/integrations/2026-12-03-d1-emergency-gpu/WORK_RECOVERY.md`).
- **Running:** `p11chain-final` (systemd user unit; `results/logs/final/chain.txt`), resumed `START=39` (after A4; `START=43` after A3, earlier `START=37` after A2, `START=4` after A1).
- **Next step:** watch the chain to its end; a failed step → an amendment and `START=<n>`; then `accept.ts` (RUN_COMMANDS.md).

## Stage table

| Stage | Status | Output |
|---|---|---|
| Baseline (integrity) | complete 2026-12-03T21:36Z | `results/baseline/` (base 9a73a4ec, 33 studies, 1,473 sealed files of other studies) |
| Archive restore | complete | `results/restore/restore-record.json` (C21 1,276,425 rows, C24 1,013,181 rows; scratch copies in `cache/restore/`) |
| Edge subjects | complete | `results/risk-parity/edge-subjects-D21.json` (`15c5e8e6…`), `-D24.json` (`9fd66ab2…`) |
| Pre-checks | complete (scratch builds of the then-current tree; never evidence) | negative 95/95 (after fixing three copied-tool defects: a Phase 9 regex, two emergency gate cases without the held job's name; a first rerun on builds of an older digest was refused `preflight-compat`, correctly); tamper 27/27; 8 sample parity runs identical (boundary B0, FULL, allem, vgtonly, d1only, Growth first, S3 allem, OFF); emergency risk parity R1–R3 0; emmini stop (75) + resume = reference, CPU = GPU, Q2 pass; sanitizer memcheck/initcheck 0 errors; sustained smoke 229,376 evaluations, parity 336/0; npm test 2,001 / 1,994 / 3 (the record-in-force tests) / 4; generator dry-run S0, S1, S2, P1, P5 PASS. Records in `results/pre-checks/` |
| Protocol freeze | complete 2026-12-03T21:48:20Z | `results/protocol-freeze.json` (`b88c41f5…`, commit `4ac1c9f8`) |
| Campaign `chains/final.sh` | steps 1–42 complete (B1 gb11 `2607f2bf…`; A1 112 runs, 209,773 subjects, 0 mismatches; D1 38/38 + 34/34 after A1; A2; R1–R4 0 differing; A3 3 replays identical; A4 9/9; A4-EM 5/5; Q1; Q2; EM1 0 failures; EM2 0 bad after A2; A5 4 tools 0 errors; E3 95/95; E4 27/27; A6 2 × 48 rounds 0 failures; P2 measured); step 43 rerunning after A3 | `results/**` |
| Generator | not started | `config/gpu-backend/acceptance.json` |

## Guards

- Never rerun a sealed step; a failed gate → an amendment and a resume (`START=<n>`), never an edit of evidence.
- Never write the main checkout; never chmod sealed files of other studies.
- The real-data anchors read the pinned endpoints only under the engineering purpose parity-test (PROTOCOL.md §4).
