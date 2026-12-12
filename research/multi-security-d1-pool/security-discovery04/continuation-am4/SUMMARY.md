# MSD1-SD04 AM4 — summary of the stop after the first campaign job (partial handoff)

**Status: STOPPED by the frozen reprojection rule (exit 3) after the first of about 5,500 campaign jobs. The controller is
waiting for the owner. SD04 is INCOMPLETE.** All completed work is sealed, committed and pushed. Your decision is in
`NEXT.md` §3; the recommendation is **D1: resume unchanged**. Written 2026-12-12 (UTC).

## 1. What AM4 delivered before the stop

| Item | Result | Evidence |
|---|---|---|
| AM4 amendment, PROTOCOL 1.2.0, code amendment A3, AM4 freeze | sealed and committed (freeze `397f7108…`, A3 `ab1846e3…`) | `AMENDMENTS.md` AM4, `PROTOCOL-1.2.0.md`, `results/protocol-freeze-AM4.json` |
| Sizing AM4 from the sealed AM3 inputs | **GO**: expected 40.439 h, evaluation × 1.25 45.695 h, binding 50.508 h ≤ 53.0 h, requested 32,945,057 ≤ 36 M; identical to AM3's figures | `results/plan/sizing-AM4.json` (`87048b79…`); independent check `sizing_check.py` |
| Durable controller, reconciliation tools R1a/R1b/R2, analysis/ranking/export core | built and fixture-tested: 81/81 tool tests (controller 10, recon 20, analysis 19, replay 32) | `tools/multi-security-d1-pool/sd04/`, `evidence/am4/gates/`, `evidence/am4/stop/` |
| First official campaign job, C19 round A, door DE+GDX+IBB+XME+XLB | complete and sealed: 3,750 census rows, 7,334 fresh GPU evaluations, 16.7 s | `results/C19/A/DE_GDX_IBB_XME_XLB.json.gz` (`280473d9…`) |
| **R1a: real-data CPU/GPU whole-run reconciliation** on that record | **48/48 census rows, 1,095/1,095 fields bit-identical, including the GPU whole-run envelope fields**; largest dollar difference $0; 96 CPU engine runs | `results/recon/R1a-C19-DE_GDX_IBB_XME_XLB.json` (`b94852cb…`) |

R1a is the first real-data evidence of CPU/GPU envelope parity on an official scored record. The AM3 pilot had shown
detail-hash identity only. R1a covers whole-run census rows only. Detail identity with metric values (R1b) and the
slice-level envelope and chain semantics (R2) come later in the campaign and are still pending.

## 2. Why it stopped (the precise blocker)

After every round process, `round` reprojects the remaining work (PROTOCOL-1.1.0 §5, unchanged by AM4). After this
one-job process the reprojection gave **60.17 GPU-job h against the 53.0 h bound**. Requested was 32,921,598, under
36 M. The frozen rule stops the round with exit 3, and the controller then stops "for the owner".

The 60.17 h comes from a drift sample of one job, measured on a different basis from the model:

| Part | Model (expected) | This job (actual) | Drift | Multiplier used |
|---|---:|---:|---:|---:|
| Evaluation | 10.078 s | 4.624 s | 0.459 | 1.25 (floor) |
| Overhead, sealed basis (wall − evaluation) | 6.890 s | 12.076 s | **1.753** | **1.753** |
| Overhead, model's basis (the job's own symbol parse excluded) | 6.890 s | 7.121 s | 1.034 | 1.25 (floor) |

- **Why the bases differ.** The model's per-job overhead excludes the job's own symbol parse; the parse is charged per
  round process instead. The first job of a process carries that parse: a door phase of 4.955 s for five symbols.
- **What it does to the forecast.** The sealed drift adds the parse to that job's overhead. The 1.753 multiplier then
  falls on all 19.06 h of remaining modelled overhead.
- **What it would have been.** With the overhead multiplier at its 1.25 floor, the same rule projects **50.49 h**. That
  fits, with 2.51 h to the bound and 4.51 h to the hard ceiling.
- **When it bites.** The projection reaches 53 h only if the overhead multiplier exceeds **1.380**.
- **Why only now.** The one-job process exists for the R1a checkpoint (PROTOCOL-1.2.0 §7 step 1). Only this first
  reprojection depends on a single job; every later one averages over hundreds.
- **Not anticipated.** The controller fixtures stub the reprojection. This is disclosed in AMENDMENTS (AM4 as-run).

The stop is mechanically correct under the frozen rule. Nothing was changed to get past it: no rule, model, bound or
code. The figures are recomputed independently by `tools/multi-security-d1-pool/sd04/stop_check.py`
(`evidence/am4/stop/stop-check.log.txt`).

## 3. Spend, storage, state

- **Spend** (cumulative since the start of SD04, ledger never reset): 24 job sessions, 151,854 requested, 0.1691 GPU-job
  hours. The hard ceilings are 55 h and 40 M.
- **CPU:** 48 of the 5,000 replay subjects used (96 engine runs, 15.5 s).
- **Storage:** 233.9 GiB free; reserve 100 GiB, warning 120 GiB. The job's superset dataset was removed after sealing.
  Round A is not closed, so no zstd archive exists yet.
- **State:** no unit or process is running (`sd04-campaign` inactive; `msd1.slice` has 0 tasks). Pending doors:
  - C19: A 461, B 462.
  - C21, C23 and C24: A 462 and B 462 each.
  - C: after plan-c.
- **Seals:** 21/21 verify. Data: only the D19 prefixes, last row 2019-12-31.

## 4. Work remaining

Everything after the first job:

- **Campaign:** the rest of C19 (A 461 jobs → plan-B → B → plan-C → C → select → reproject), then C21, C23 and C24 in the
  same order.
- **Reconciliation checkpoints:** R1a at three cutoffs, R1b at four, R2 at C21.
- **Replays:** the fold replays, the chains and the C24 export replays.
- **Tooling to build (fixture-tested):** the analysis I/O layer and the C24 export replay tool. They are not built yet; the
  analysis core is.
- **Delivery:** the final reports, the final handoff ZIP and Gate D3.

No rankings or pooled results exist yet: one job's census rows are not a result.

## 5. Files

- `NEXT.md`: your decision.
- `VERIFY.md`: checks run.
- `DATA_BOUNDARY_AUDIT.md`: the doors read.
- `DELIVERY.md`: the ZIP.
- `CHECKSUMS.sha256`: this directory and the cited records.
- `../AMENDMENTS.md`: "AM4 as-run".
- `../RUN_COMMANDS.md`: AM4 section and the resume command.
- `../../RESEARCH_RECOVERY.md`: the checkpoint.

The earlier STOP handoffs (`bundle/multi-security-d1-pool-sd04-handoff.zip` `118d7e13…`,
`bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip` `0baf14e5…`) and their documents are unchanged.
