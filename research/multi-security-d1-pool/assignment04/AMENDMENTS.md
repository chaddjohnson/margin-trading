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
- **AM2 (2026-12-06T15:12:11Z, after the passing pilot check `results/P0/pilot-check.json` `0b99af26…`; a storage re-plan the protocol
  allows (§8: "the pilot may refine storage estimates only") and a disclosure; no rule, code or result change).**
  - **Storage re-plan (brief §6):** the 10 pilot archives measured 411,803,648 B raw for 131,286 archived evaluations
    (3,137 B each; zstd 41,372,106 B, 315 B each) against the planned 6,000 B. `storage/estimate-full-replanned.json` →
    `storage/plan-full-replanned.json`: PASS, peak 16.15 GiB, 245.75 GiB projected to remain (the first plan: peak 29.55
    GiB). Throughput measured: the S1 pilot jobs 16,754–19,362 requested evaluations in 13.8–23.2 s of job wall time (≈ 840–1,210
    per second), about 32 s per job including the official gate; the remaining upper bound (3,187,214) is therefore a few
    hours of GPU time.
  - **Disclosure (the ledger's evaluation time):** `results/ledger.jsonl` records `evalSeconds` 0 for every job: the frozen
    code (`stages.ts`) reads `lab.evalMs`, which the Lab does not report. The evaluation time IS recorded in every sealed job
    record (`compute.lab.workerSeconds` and the per-tally `ms`) and is reported from there. No code amendment: the field
    enters no result, rule or budget count (the budget counts requested evaluations, parity subjects and smoke items).
- **AM3 (2026-12-06T19:20:37Z, a sealed code amendment of the frozen closure: one file, the label of the role-matched fold rows; sealed
  record `results/amendments/AM3.json`; no grid, arm, rule, threshold, seed, budget or subject change; the gate is not
  loosened).**
  - **What happened:** the chain `msd1a04-chain-main` (15:12:33Z → 19:16:15Z) completed S1 (sizes 2–5), S1-REF and S2-CH
    (sizes 2–5): every record sealed and committed (`abcc72da` … `71c1c641`), 0 CPU-scored, 0 failed. The first S2-RM job,
    `a04-S2RM-COPX.DE.ITB-D21-C19` (19:15:49Z → 19:16:15Z; 3,190 GPU evaluations, 0 CPU-scored, 0 failed), then stopped at
    its OFF-identity gate: `{"row":false,"wholeRun":true,"sliceLots":true,"neighbourhood":true}`. No record was sealed and
    no ledger line written; the chain stopped (fail-fast) before the chronology and the diagnostic.
  - **Diagnosis:** the OFF row's `label`. A03 (`src/multi-security-d1-pool-a03/main.ts`, S5-RM) labels a role-matched
    fold row with each member's fold role (`C19:COPX:balanced+DE:robust-profit+ITB:actual-profit`); A04's `main.ts` passed
    the selection key (`COPX:A2+DE:P+ITB:A1`). The pilot's fold-OFF gate covered S2-CH only, whose label
    (`fold primaries`) is the same in both. Every numeric block of the OFF arm (whole run, slice lots, neighbourhood) was
    identical to A03's sealed record.
  - **The change:** `main.ts`'s S2-RM call builds the label with A03's own expression (sha256 `93289551…` → `763f2824…`);
    code digest `c9c062df…` → `acc8bd6b51191452948c681b62a226a5b21728dd912c939bdb74327b97f927fc` (191 closure files, one
    changed). Checked before the rerun, reading only sealed A03 records: the amended label equals A03's `configuration` and
    row label for all 36 role-matched jobs (36/36). The gate is unchanged: every S2-RM job must still match A03's sealed
    OFF row in full (label, id, boundary equity, slice net and DD, every close, every lot), whole run, slice lots and
    neighbourhood, or the chain stops.
  - **Results that existed:** the pilot (P0, P0-DET, pilot check), S1 (112 pools' jobs), S1-REF (21) and S2-CH (336), all
    sealed and committed; ledger 3,154,743 requested evaluations. None is rerun or changed.
  - **The failed attempt, preserved:** `results/superseded/S2RM-attempt-1/` (job identity, events, receipts, telemetry,
    progress, runs, the job log and the step log as `.log.txt`); its archive
    `cache/superseded/S2RM-attempt-1/a04-S2RM-COPX.DE.ITB-D21-C19/archive.sqlite` (13,864,960 B, sha256 `12f279fc…`,
    git-ignored). Its job identity carries the old label, so it cannot be resumed under the amended definition; the rerun
    opens a new job of the same name. Its 3,190 evaluations are outside the ledger (written at seal) and are added to the
    budget statement: 3,154,743 + 3,190 + the S2-RM upper bound 112,728 = 3,270,661 ≤ 4,000,000.
  - **Operational (not code):** the chain's commit step names only `assignment04/{results,storage,diagnostics}`, so the GPU
    attestation files every sealed record names (`research/multi-security-d1-pool/results/gpu-attestations/a04-*`) were not
    committed (A03's are). They are committed with this amendment and again at the close.
  - **Effect:** `chains/a04.sh s2` (the sealed S2-CH jobs are skipped), `chain` and `diag` are relaunched.
