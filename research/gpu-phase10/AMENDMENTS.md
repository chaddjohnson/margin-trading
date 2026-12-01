# AMENDMENTS — GPU Phase 10 (acceptance for the D1 downside-protection campaign evaluator)

The protocol (`PROTOCOL.md`, sha256 `2d96b9d8…`) and its freeze (`results/protocol-freeze.json`, sealed at `a099659e`)
are unchanged. Each entry corrects a defect found while running the frozen campaign. It says what changed, why, and
what evidence the change touches. PROTOCOL.md §6: "a failed gate keeps the record in force; the failure is diagnosed
within scope and the applicable procedure rerun."

## AM1 — the parity summary's door list (2026-12-01T08:53:47Z)

- **Found:** `chains/final.sh` step 3 (`tools/gpu-phase10/parity-summary.ts`) failed at 2026-12-01T08:51:48Z with
  `everyDoorAndWindow: false`. Every other check passed: 57 runs, 217,021 subjects, 0 mismatches, 148,600 random genomes,
  one binary (gb10 `95dc8c7c…`), every determinism run at 0.
- **Cause:** the tool is a copy of Phase 5's summary. Its required-door list still contained `FULL` and `E-2025`.
  PROTOCOL.md §4 makes this study read development doors only: D19, D21, D23, D24, W-QUIET, W-CRASH, W-BEAR, W-TREND,
  E-2020, E-2022, and the fixtures S0–S7. `chains/parity.sh` (frozen) correctly runs exactly those doors. The tool's own
  comment says it checks "every door/window of §4". The list was wrong; the campaign was not.
- **Change:** the required list is now the §4 list, and a new check `noDoorAfter2024` fails if FULL or E-2025 appears.
  This makes the gate stricter than before on the data door. `tools/gpu-phase10/parity-summary.ts` sha256 changes from
  `046614506f6a195131125f1c51f49831aa9c5fcc84c405c19aaaf122ece7806b` (the freeze) to
  `564e9240ccd55416d153a957c43de3994e0a195d12634ce8c4c39326f8106d03`.
- **Not changed:** no parity run, subject, seed, binary, threshold, door or other tool. The parity records in
  `results/parity/final/*.json` are the ones written by the frozen chain. Only `SUMMARY.json` is recomputed from them.
  `accept.ts` (the generator, frozen) is unchanged; its A1 gate reads `SUMMARY.json` `pass` and its own totals.
- **Procedure:** commit the tool and this entry, then resume the frozen chain at the failed step:
  `tools/gpu-phase10/launch-slice.sh p10chain-final2 <abs log> -- /usr/bin/env START=3 /bin/bash research/gpu-phase10/chains/final.sh`.
  Steps 1 (build) and 2 (parity campaign) are complete and are not rerun.
