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
- Pre-checks on a scratch build of the candidate tree (`3bdfc8bd…`, from `b3958639`; outside `results/`, never
  evidence; 2026-12-07T18:16:28Z): negative 197/197; tamper 36/36 with the baseline OK (an earlier tamper pre-check against an older scratch
  build reported T31's baseline STALE — the build's compatibility digest predated the formatter commit; rebuilt, no code
  change); the sandboxed test chain (npm test 2,063 tests, 0 unexpected failures; root tsc, ESLint, Strategy Lab typecheck,
  lint, vitest (data-bounded only), build OK). The integrity tool failed one check only because `EXPECTED_STUDIES` was
  Phase 13's 35 (its base `09629c17`); this study's base `808c4690` has 36 studies (Phase 13 added
  `research/gpu-phase13`), so the constant is 36 (a copied count, not a criterion change); re-run 5/5 PASS. The
  pre-check outputs were moved to the session scratchpad.
