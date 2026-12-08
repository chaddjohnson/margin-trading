# MSD1-A04D — amendment log (append-only)

Each amendment records: ID, UTC time (clock), the change, why, which results existed when it was made, and its effect
(standard §0.2 [A]). Criteria are never loosened. A code change to the frozen closure needs a sealed code amendment under
`results/amendments/` before any official stage continues. Failed attempts are preserved.

## Pre-freeze notes (no A04D result existed)

- The feature contract (`FEATURE_CONTRACT.md`, `b07dbc5c…`) was frozen and pushed (`d59c8e34`) before any implementation.
- The chronology keeps the S1 cap grid unchanged (caps 5, 15, 30, 60 with every cooldown): the brief prefers the same policy
  matrix and allows a uniform reduction only if necessary; the planned upper bound with the full matrix (1,543,940) fits the
  2,000,000 ceiling, so no reduction was made. The slice selection neighbourhood of A03/A04 (report-only there) is not
  evaluated in A04D's fold jobs (not required by the brief; it would add ≈ 256 items per arm and slice).
- GPU Phase 14 accepted the cooldown (record `76ff80fd…`, 2026-12-08T03:01:23Z is after it); the generic implementation was merged into
  `main` (`9b97ae1b`, evidence `1081c4d4`) and `main` into this branch (`d607926e`) before the freeze; the protocol's record,
  acceptance and integration lines were filled from the committed record and the integration evidence
  (`evidence/integration/`).
- The adoption writer first declared no objective roles; the A04D study preflight refused it ("objective.roles lacks
  actual-profit, robust-profit, balanced (§2.3)"). A04D runs A03's instrument unchanged, so the roles are A04's (actual-profit,
  robust-profit, balanced, lower-drawdown: the instrument's qualification roles, reported, never used to select); the writer
  was corrected and the adoption rewritten (2026-12-08T03:01:23Z, before the freeze; no A04D evaluation existed).

## Amendments after the freeze

- **AM1 (2026-12-08T04:03:40Z, a sealed code amendment of the frozen closure: one file, the pilot check's fold-anchor count;
  sealed record `results/amendments/AM1.json` `8ebd547d…`; no grid, arm, rule, threshold, seed, budget, subset or subject
  change; no gate loosened).**
  - **What happened:** the chain `msd1a04d-chain-p0` (03:02:43Z → 04:00:23Z) sealed and committed every pilot job: S1 of
    GDX+VGT, DE+DIS+ITB, DE+DIS+ITB+VGT and DE+DIS+GDX+ITB+VGT (`a633a82f`), their F19/F21/F23/F24 fold jobs, and P0-DET
    (stop, unit SIGKILL, server SIGKILL, each resumed; `b15add15`). The pilot check then sealed `results/P0/pilot-check.json`
    (`408b7a5c…`) with `pass: false`: 13 of 14 gates held; `foldAnchorsPresent` failed (committed `1324b0f7` with its logs,
    `evidence/pilot-check-attempt-1/`).
  - **Diagnosis (a wrong constant in the check, not a result):** the frozen `pilotCheck` required every F21/F23/F24 record to
    carry exactly 3 anchors. Each fold job slices one cutoff and its runner (`stages.ts`, fail closed) anchors OFF against
    A03's S5-CH and every chronology cap `common:N` (N = 5, 15, 30, 60: PROTOCOL.md §9, the S1 cap grid kept unchanged)
    against A04's S2-CH: 1 + 4 = 5 anchors per slice cutoff. Every one of the 12 sliced fold records carries exactly these 5
    anchors, all identical in row, whole run and slice lots (the companion gate `foldAnchors` held); the 4 F19 records have
    no slice and no anchor (`evidence/pilot-check-attempt-1/fold-anchor-census.json`, read from the sealed records only).
  - **The change:** `main.ts` (sha256 `cd63f3fd…` → `94cc8a73…`; code digest `a6656b46…` →
    `e3c9b70b449c90ae8ae2f63af98a24307ef2b0635eb5ba9cf8b859dcf6318ff9`, 204 closure files, one changed). `foldAnchorsPresent`
    now requires, for every fold record including F19, `parts.slice` = 0 cutoffs on D19 and 1 elsewhere and exactly
    `parts.slice × (1 + |CHRONO_CAPS|)` anchors (stricter than the frozen form, which skipped F19 and checked a count only).
    The first pilot check is preserved unchanged (sealed, committed, listed in `results/seals.jsonl`); the amended check is
    sealed as `results/P0/pilot-check-AM1.json`, records the superseded check's file, hash, outcome and failed gates, and is
    the file every later stage's guard reads (PROTOCOL.md §8's "passing, committed pilot check"). Every other gate is
    unchanged. The tool `tools/multi-security-d1-pool/a04d/seal-amendment.ts` (A04's, adapted; outside the closure) sealed
    the record.
  - **Results that existed:** 25 sealed records (protocol freeze; S1 4; F19, F21, F23, F24 4 each; P0-DET 3; the failed
    pilot check); ledger 148,161 requested evaluations (23 lines). None is rerun or changed; the amended check evaluates
    nothing (sealed records only).
  - **Effect:** the amended pilot check runs as its own unit (`msd1a04d-p0-check-am1`, the chain's own command); the chain's
    later stages start only after it passes and is committed.
- **AM2 (2026-12-08T15:41:58Z, a disclosure after every official stage was sealed; no rule, code, grid, seed, budget or result change).**
  - **The S1-SEL reserve was under-estimated by the frozen formula.** PROTOCOL.md §8 reserved 11,664 items for S1-SEL
    (16 × 642 instrument items + 8 gates + 8 × 145 centres: one row of a five-book pool per job). Each S1-SEL job is a pool
    job (`runPoolJobA04D`) and evaluates the centres of BOTH of its pool's starting rows (146 / 194 / 242 / 290 for 2 / 3 /
    4 / 5 books), as its own planned count stated before it ran (planned = requested for all 8 jobs). Requested 12,016 + 232
    gate items = 12,248, 584 more than the reserve. The binding control — a job refuses to start when the ledger's used plus
    its planned would exceed the 2,000,000 ceiling — held throughout; the planned upper bound 1,543,940 was exceeded by 33
    (ledger 1,543,973; headroom 456,027).
  - **Evaluations outside the ledger (the pilot's interruption tests).** The ledger writes one line per job at seal, with one
    gate. The three P0-DET jobs ran two gates each (3 × 29 = 87 items) and the unit-SIGKILL attempt's 402 receipted
    evaluations were lost with its archive and recomputed on resume; 256 items were in flight (never completed) when gb14 was
    killed. GPU evaluations including the interrupted attempts: **1,544,462** of 2,000,000 (`final_checks.py` `receipts`,
    reconciled from every job's batch receipts; the protocol's resume reserve of 551 covered 489 of them).
  - **Post-chain tools (outside the frozen closure; read sealed records only):** `tools/multi-security-d1-pool/a04d/`
    `trade_traces.py` (the representative trade traces; its choice rule is stated in the file), `ledger_summary.py` (the
    throughput and storage ledger), `seed_list.ts` (the seed list), and `final_checks.py`'s receipts reconciliation.
