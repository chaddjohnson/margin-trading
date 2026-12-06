# MSD1-A04 — amendment log (append-only)

Each entry states the change, why, the results that existed and its effect (standard §0.2 [A]; PROTOCOL.md §13). No grid,
arm, rule, threshold, seed, budget or subject is changed by any entry below; criteria are never loosened.

## Post-freeze (after `results/protocol-freeze.json` `ecce1ed0…`, commit `bb3106f5`)

- **AM1 (2026-12-06T15:01:08Z, operational: the stage chain's commit step; not the frozen code closure, not a rule).**
  - **What happened:** `chains/a04.sh p0` ran the official pilot jobs (`msd1a04-p0`, 14:56:30Z → 15:00:17Z, exit 0): the S1 jobs
    of GDX+VGT, COPX+DE+GDX, COPX+DE+GDX+ITB and DE+DIS+GDX+ITB+VGT and the S2-CH jobs of GDX+VGT (C19, C21, C23), every
    record sealed, 0 CPU-scored, 0 failed; their archives were compressed, restore-tested and the originals removed
    (`storage/JOB_ACTIONS.jsonl`). The chain then stopped at its `commit` step: `git commit -- <paths>` named
    `assignment04/diagnostics`, an empty directory not yet known to Git ("pathspec … did not match any file(s) known to
    git"), so the sealed pilot records stayed staged but uncommitted and P0-DET and the pilot check did not start.
  - **The change:** `commit()` passes to `git commit` only the paths that hold a tracked or staged file (sha256
    `6802bf8f…` → `0c9ac347…`). Nothing else changed: no stage, job, seed, rule or file of the frozen code closure
    (`codeDigest` `c9c062df…` is the import closure of `src/multi-security-d1-pool-a04/main.ts`; the chain script is not
    part of it).
  - **Results that existed:** the seven sealed pilot job records above (not rerun: the runner skips a sealed job).
  - **Effect:** the chain `p0` is relaunched; it skips the sealed jobs, commits them, then runs P0-DET and the pilot check.
