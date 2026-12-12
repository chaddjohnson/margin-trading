# SD04 O1 continuation — NEXT: the owner's decision (Gate: AM3 sizing STOP)

SD04 is **stopped before its campaign**. The frozen rule's binding forecast is 50.508 GPU-job h, above the 49.5 h
planning bound (`results/plan/sizing-AM3.json`). Nothing runs, and nothing may resume without the owner's explicit
decision; the brief forbids a silent switch to Plan B/C, a raised limit or a post-hoc rule change. Every number below
comes from `evidence/am3/sizing-independent.json`.

## Decision S5-1 — how (or whether) to continue O1

| option | what changes | binding h | requested | scientific design | process cost |
|---|---|---:|---:|---|---|
| **A1 (recommended)**: planning bound 51.0 h | `PLAN_GPU_JOB_HOURS` 49.5 → 51.0 (hard 55 h, 40 M, 36 M unchanged) | 50.508 | 32,945,057 | unchanged (full O1, Plan A, K = 1, 256 draws) | amendment AM4 + code amendment A3 (one constant) + a re-decision record; no new timing |
| A2: shape-specific P2 rate | the single-centre runner-up rate charged only to round-C runner-up P2 (1,023 × 394 per cutoff), the batched maximum to the rest | 47.085 | 32,945,057 | unchanged | a sizing-rule change made after seeing the timing (the brief warns against tuning the model to fit): AM4 + A3 + a new sizing record |
| A3: Plan B (K = 0) | no runner-ups; round C not run | 39.096 | 31,262,558 | **reduced** (no runner-up for a failed band choice) | AM4 scope amendment + A3 + new sizing |
| A4: overhead not stressed | binding = evaluation × 1.25 only | 45.695 | 32,945,057 | unchanged | weakens the owner-approved stress; **not recommended** |
| A5: cheaper jobs | e.g. one gate per round process or a cached superset dataset; needs −1.008 h (4.2 % of the binding overhead) | — | — | unchanged | new GPU capability / enforcement engineering, acceptance STALE, parity checklist; outside SD04 |
| A6: GO on the expected round-C load | rely on reprojection; fits if ≤ 91.2 % of the worst-case round-C load materializes (f = 0.75 → 47.65 h; f = 0.9 → 49.37 h) | 49.50 at f = 0.912 | — | unchanged | a rule change: worst-case sizing replaced by reprojection-only control |
| A0: close SD04 as STOPPED | nothing | — | — | — | the partial handoff is final |

**Why A1:**

- The overshoot is small (1.008 h, 2.0 %).
- It comes from two conservative choices that stay in force: the single-centre P2 call rate applied to every P2
  evaluation, and the worst-case round-C load.
- The ×1.25 stress on both evaluation and overhead is kept.
- The A2 code already reprojects after every 25 jobs, every round and every cutoff. It uses actual spend plus the
  remaining work at max(1.25, observed drift) and refuses to continue past the planning bound.
- A1 changes no scientific rule and needs no new measurement.

With A1 at 51.0 h, the planning margin is 0.49 h and the reserve to the 55 h hard ceiling is 4.0 h.

## If A1 (or A2/A3/A6) is approved — resume procedure (in order)

1. Record the owner's words in **AM4** (`AMENDMENTS.md`) and add a `PROTOCOL-1.2.0.md` delta. Never edit 1.0.0 or 1.1.0.
2. Run **code amendment A3**: the bound constant in `src/multi-security-d1-pool-sd04/context.ts`, and for A2/A3/A6 the
   sizing rule in `am3.ts`. Seal it with `SD4 code-amendment --id A3 --why "…"`, then link it with a new freeze record
   beside `protocol-freeze-AM3.json`.
3. Write a new sizing record (`sizing-AM4.json`) from the **same** sealed timing records. No new timing pilot is needed
   unless the rule asks for one.
4. Build and test the remaining campaign tools before C19 round A (brief §5/§6):
   - the durable fail-fast controller, with stub tests for failure, resume and stop;
   - the analysis/report/export/ranking tools, tested on fixtures with complete chains, abstentions, failures,
     duplicate roles, empty strata, ties and all-plain cases.

   The replay/chains tool (`tools/multi-security-d1-pool/sd04/replay.ts`) and its tested core already exist.
5. Run the campaign: C19 A → plan-B → B → plan-C → C → select → reproject → C21 … → C23 … → C24. Start the per-fold CPU
   replays after the next cutoff's round A, and the chains after the C23 slices.

## Owner-facing facts

- **Spend to date** (SD04 cumulative): 23 job sessions, 144,491 requested, 0.1645 GPU-job h (AM3 timing: 16 sessions,
  131,532 requested, 0.1258 h).
- **Sealed records:** timing D19/D21/D23/D24 and the sizing STOP. Do not rerun them.
- **Data:** no SD04 process opened a door past 2024-12-31 (32 openings, 0 late).
- **Storage:** 234 GiB free. 16 timing archives are compressed (restore: `zstd -d -o <archive> <archive>.zst`). 2.0 GB
  of rebuildable superset datasets remain in `cache/datasets/` (git-ignored).
- **Reports:** the original STOP handoff (`bundle/multi-security-d1-pool-sd04-handoff.zip`, `118d7e13…`) is preserved
  unchanged; this continuation has its own ZIP (`bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip`).
