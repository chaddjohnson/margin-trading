# OPS01B — next steps: Gate OPS01B (owner review)

OPS01B stops here. Nothing further has been started: no SD05 shortlist, A05A search, optimization, GPU work, external
notification, reboot test or new infrastructure project.

## 1. Decisions for the owner at Gate OPS01B

| # | Decision | Recommendation |
|---|---|---|
| H1 | Accept OPS01B: policy 2.1.0, `tools/campaign/` `e566dae3…` (B1–B8) and the replaced production watchdog | Accept. Each item was reproduced first, fixed against tests frozen before the fix, and verified: 29/29 real-unit scenarios (183 checks), 115 unit tests, the example (`REPORT.md`, `VERIFY.md`). The OPS01A snapshot stays installed-ready for rollback (`ROLLBACK.md`). |
| H2 | Authorize **SD05** under its own brief | The next proposed research assignment, plan unchanged: freeze 60 distinct compositions (SD04 shortlist B's 40 + 20 evidence-driven). It would be the first production campaign under 2.1.0. |
| H3 | **A05A** under a separate brief | Unchanged: 720 core jobs, 36 M core evaluations, ≈ 37.3 M in total; ceilings 50 M evaluations / 40 GPU-job hours. |
| H4 | Real reboot test; off-host (phone) notifications | Remain deferred by the owner's earlier decisions; host-reboot recovery stays unverified (simulated restarts pass). |

## 2. Before an SD05 or A05A campaign starts (policy 2.1.0 §15, §15.7, §17)

Each real runner (job adapter) passes its own integration test, recorded in its study's checkpoint before `start`:

1. **Checkpoint.** A `continue` stage's `checkpoint.verify` receives `MT_CHECKPOINT_EXPECT_DONE` and prints its verified
   count `{"done": N}`; it checks identity, configuration, contiguity, duplicates and result hashes, and both directions
   against the ledger (every completed reservation has its record, every record its closed reservation).
2. **Budget.** Per job: reserve → work → durable record bound to that reservation → settle with the measured usage →
   progress. Exit 3 stops at a safe point; 2, 4 and 5 are fatal for the job. The gate closes the ledger; open
   reservations, open incidents or a cap breach block it.
3. **Storage.** `helper disk-admit --peak-gib X` before each batch: only exit 0 permits it (77 resource refusal, 2
   invalid input). `diskPeakGiB` is a finite, non-negative, conservative estimate.
4. **Progress.** A strictly increasing `done` after each job; `progress.milestoneSeconds` above the longest job;
   `timeouts.maxSeconds` the approved hard bound; `monitor.launchGraceSeconds` / `launchQueryFailSeconds` left at their
   defaults (60 s / 600 s) unless a reason is recorded.
5. **Downstream.** Analysis, verified artifacts, delivery and the gate are stages of the same manifest; the gate declares
   the handoff ZIP with a `SHA256SUMS` or `MANIFEST.tsv` inside (§16).
