# GPU Phase 14 — amendment log (append-only)

Each amendment records: ID, UTC time, the change, why, which results existed, and its effect (standard §0.2 [A]). A failed
attempt's outputs are preserved under `results/superseded/`.

## Pre-freeze notes (no result of the campaign existed)

- The campaign tooling is Phase 13's (`tools/gpu-phase13/`, `src/gpu-phase13/`, `research/gpu-phase13/chains/`) copied to this
  namespace and extended for the cooldown (pool subjects and parity census, the COOLDOWN summary, the planted scenarios and
  census, the cooled mini domains, MO's A04 arms, negative, tamper, sanitizer, reliability, bench). Every real pool door of
  the copied tools was made COPX-free (owner decision, brief §2). Development runs of the new tools on a scratch build of the
  candidate tree (`gb14-dev`, outside `results/`) are pre-checks only, never evidence; their door-log lines and job folders
  were moved out of the evidence tree to the session scratchpad.
