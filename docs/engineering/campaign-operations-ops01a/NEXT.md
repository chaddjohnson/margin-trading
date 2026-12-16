# OPS01A — next steps: Gate OPS01A (owner review)

OPS01A stops here. Nothing further has been started: no SD05 shortlist, A05A search, optimization, GPU acceptance
phase, external notification, reboot test or deployment.

## 1. Decisions for the owner at Gate OPS01A

| # | Decision | Recommendation |
|---|---|---|
| G1 | Accept OPS01A: policy 2.0.0, the hardened `tools/campaign/`, the handoff rule §16, and the upgraded production watchdog | Accept. 25/25 real-unit scenarios, 158/158 checks; each finding reproduced first and then fixed (`VERIFY.md`, `TRACEABILITY.md`). |
| G2 | Authorize **SD05** under its own brief | Next step. The plan is unchanged: freeze 60 distinct compositions (SD04 shortlist B's 40 + 20 evidence-driven). SD05 runs as the first production campaign under 2.0.0 (§2). |
| G3 | Off-host (phone) notifications | Remain deferred. Local notifications and the bounded delivery are ready if a sink is ever configured (OPS01 `NEXT.md` §2 has the steps). |
| G4 | Real reboot test | Remains deferred, by the owner's decision. Real host-reboot recovery stays unverified; simulated restarts pass. |

## 2. Before an SD05 or A05A campaign starts (policy 2.0.0 §15, §17)

Each research runner (job adapter) needs its own integration test, recorded in its study's checkpoint before `start`:

1. **Checkpoint.** A real checkpoint identity, and a `checkpoint.verify` command that checks the identity,
   configuration, contiguity, duplicates and result hashes. It runs before any continuation and before a stage is
   accepted.
2. **Budget.** Reservations and settlements go through `campaign.py budget` against the manifest's hard caps (A05A:
   50 M requested evaluations / 40 GPU-job hours). Exit 3 means stop at a safe point; exits 4 and 5 are fatal. Actual
   usage is reported truthfully.
3. **Storage.** `campaign.py helper disk-admit --peak-gib X` runs before each batch, with a conservative declared
   `diskPeakGiB`. Exit 77 means stop at a safe point.
4. **Progress.** Checkpoint or milestone records with a strictly increasing `done` after each job or batch.
   `progress.milestoneSeconds` sits above the longest expected job, and `timeouts.maxSeconds` is the approved hard bound.
5. **Downstream.** Analysis, verified artifacts, delivery and the gate run as stages of the same manifest. The gate
   declares the `handoff` ZIP.

The references are `tools/campaign/fixtures/job_adapter.py` (s18) and `fixtures/worker.py` (s17, s22, s23).

## 3. Handoff delivery (from now on)

Every assignment — research, engineering, maintenance; final, partial or blocked — ends with a verified ZIP attached
directly in the Claude conversation, its hash checked (`CAMPAIGN_OPERATIONS.md` §16). For a detached campaign, the gate
records the ZIP as **ready**, and the next agent session attaches it and records it with `campaign.py handoff
mark-delivered`.

## 4. Housekeeping (not authorized here; listed for completeness)

- OPS01's ZIP stays on `main` as it is. Its removal would be separate housekeeping.
- The task branch `engineering/campaign-operations-hardening` stays. It holds this assignment's evidence and ZIP.
