# MSD1-A04C — amendments (append-only)

Each entry: ID, UTC time, the change, why, which results existed, and its effect. Criteria are never loosened by amendment
once results they govern exist (standard §0.2 [A]).

- **Pre-freeze corrections (not amendments; disclosed):** the pilot's first attempt (2026-12-07T12:07Z, 9 replays, counted
  in the ledger) found the replay layer's lot rows formatting `maeAt` differently from the canonical `riskInputsOfPool`
  rule for lots whose worst mark is their exit; the layer now takes the canonical rows (second attempt: every row, close and
  detail hash identical). Before the freeze the unit tests found that S4's tie order would have preferred a short cap to OFF
  on identical training metrics, contrary to PROTOCOL.md §8.2; `select.ts capRank` was corrected (OFF first, then the longer
  cap). No selector had been scored.
