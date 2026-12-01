# EXECUTION PLAN — D1 downside-protection campaign (for Assignment 3 onward)

Engineering projections only; the method, domains, gates and budget rules are frozen in `PROTOCOL.md` and are not changed
by any measurement here (§12's predeclared rule: time = measured requested evaluations per second by door and schedule;
storage = measured archive bytes per fresh evaluation). Nothing here is a guaranteed finish time.

## 1. Order of stages

| # | Stage | Command (RUN_COMMANDS.md) | Door | Gate before it |
|---|---|---|---|---|
| 1 | C19 training: broad (all 45 strata × replicates) → escalation rounds → refine-plan → refinement | `main.ts search --cutoff C19 …`, `refine-plan`, `search --kind refine` | D19 | protocol freeze; `results/authorization/campaign-launch.json` |
| 2 | C19 qualification → selection (Q7, 95 % dual retention, roles, label, Pareto) | `qualify`, `select` | D19 | stage 1 sealed |
| 3 | C19 slice (D19 → D21) | slice runner (R11, to implement before C21) | D21 | C19 selection sealed |
| 4–9 | C21, C23 the same | | D21, D23 | previous slice sealed |
| 10 | sequential verdict | (R11) | — | C23 slice sealed |
| 11 | C24 training (broad ×4, informed ×2, refinement ×2) → qualification → selection | as stage 1–2 | D24 | sequential sealed |
| 12 | catalog freeze; validation (FULL, once) | (R11; Assignment 4) | FULL | C24 selection; the user's FULL authorization |

## 2. Budget (deterministic caps; requested evaluations)

| Track | Strata | C19 lanes / cap (M) | C21 lanes / cap (M) | C23 lanes / cap (M) | C24 lanes / cap (M) | Total cap (M) |
|---|---:|---|---|---|---|---:|
| T0 | 3 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T1 | 9 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T1V | 8 | 24 / 2.94 | 24 / 2.94 | 24 / 2.94 | 64 / 8.61 | 17.42 |
| T3 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T4 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T5 | 9 | 27 / 3.30 | 27 / 3.30 | 27 / 3.30 | 72 / 9.68 | 19.59 |
| T6 | 3 | 9 / 1.10 | 9 / 1.10 | 9 / 1.10 | 24 / 3.23 | 6.53 |
| T7 | 7 | 21 / 2.57 | 21 / 2.57 | 21 / 2.57 | 56 / 7.53 | 15.24 |
| **Total** | 45 | 153 / 18.72 | 153 / 18.72 | 153 / 18.72 | 408 / 54.88 | 111.03 |

Expected ≈ 40–55 % of the caps (P5-NS executed ≈ 45 % of its caps); escalation ceiling +54.2 M (mirrored in T0).

## 3. Time and storage projections (from the pilot's measured rates)

Rule (PROTOCOL.md §12): time = requested evaluations ÷ measured requested/s for the door and schedule; storage = fresh
evaluations × measured archive bytes per fresh evaluation.
- **Measured** (study broad schedule, 8 lanes, one job; `ENGINEERING.md` §4): D19 (1,006 sessions) 932/s, D24 (2,264
  sessions) 489/s.
- **Interpolated:** D21 (1,511 sessions) 674/s and D23 (2,012) 537/s, from the power law through the two measurements:
  rate ∝ sessions^−0.795.
- **Cache hits:** 0.4 % of requested on the study schedule, so fresh ≈ requested.
- **Not a guaranteed finish time:** these are single-job wall-clock figures with no idle time. Mode A (two jobs at once) is
  1.15 × faster in aggregate.

| Cutoff | Door | Requested/s | Caps (M) | Time at caps | Expected 40–55 % of caps | Archive at caps (uncompressed) | Compressed (zstd 0.044) |
|---|---|---:|---:|---:|---:|---:|---:|
| C19 | D19 | 932 | 18.72 | 5.6 h | 2.2–3.1 h | 93.5 GB | 4.1 GB |
| C21 | D21 | 674 | 18.72 | 7.7 h | 3.1–4.2 h | 93.8 GB | 4.1 GB |
| C23 | D23 | 537 | 18.72 | 9.7 h | 3.9–5.3 h | 94.1 GB | 4.1 GB |
| C24 | D24 | 489 | 54.88 | 31.2 h | 12.5–17.1 h | 276.3 GB | 12.0 GB |
| **Base plan** | | ≈ 570 (mean) | 111.03 | **54.1 h** (Mode A ≈ 47 h) | **21.7–29.8 h** | 557.7 GB | 24.3 GB |
| Escalation ceiling | mixed | ≈ 570 | +54.2 | +26.4 h | (only if triggered) | +272.9 GB | +11.9 GB |

- **Qualification** (Q-D19: 2,620 evaluations in 2.4 s), **selection and slices** are seconds to minutes per cutoff. Slices
  are R11 runners, so their time is not yet measured.
- **Wall-clock budget:** with the runs' own overheads (job start, the gate's parity subjects ~10 s, sealing, compression)
  and the user's review between cutoffs, plan ~1.5–2 days of GPU time for the expected base. The caps take up to ~2.5
  days, and the escalation ceiling up to ~3.5 days.
- **Uncertainty:**
  - Escalation rounds and refinement change the mix of lanes.
  - Few-lane refinement or informed jobs are latency-bound (§4).
  - The compression ratio was measured on one pilot archive; the study archives may compress differently.
  - Each cutoff's measured rate replaces these figures as soon as its first job completes.

## 4. Concurrency, memory, storage guard

- **Concurrency (Mode A):** at most two jobs at once, each a contained transient unit in `d1dp.slice` (MemoryHigh 44 G,
  MemoryMax 48 G, swap 0, re-applied at each launch). Measured on two TP-D19 jobs:
  - 1.15 × the throughput of one job;
  - 85 % GPU utilization each;
  - 11.5 GiB VRAM in total, of 32 GiB;
  - 3.7–3.9 GiB RSS per job;
  - results identical to the isolated job.
- **Memory:** ≤ 4.2 GiB RSS and ≤ 5.7 GiB unit peak per job (`--max-old-space-size=14000` is headroom, not need).
- **The storage guard (PROTOCOL.md §13; ≥ the protocol's 40 GB).** Every Assignment 3 job launches through
  `tools/d1dp-campaign/guarded-launch.sh`.
  - **Admission:** free disk must be ≥ 40 GiB + the job's expected archive (its deterministic requested cap × the largest
    measured bytes per fresh evaluation, 5,505) × 1.5 + the running jobs' remaining growth + the compression working space
    of the largest uncompressed completed archive. Otherwise the launch is refused (exit 3).
  - **Watchdog:** the unit `d1dpc-storage-watch` polls every 30 s. Below 40 GiB free it stops every campaign job unit
    gracefully: SIGTERM → checkpoint → exit 75 → `--resume`.
  - **Tested live** (`chains/guard-test.sh`): admission admitted at 44.4 GB needed vs 260.8 GB free, and refused under a
    test override; a watchdog stop after 3 batches resumed = the uninterrupted reference (7,044 rows).
- **Compression (D3):** every completed job's sealed archive is compressed losslessly, with its restoration test,
  before the next stage's jobs start. Never a live DB or an incomplete checkpoint. Peak live footprint is two running
  jobs uncompressed plus every completed archive compressed:
  - the largest single job at caps is one C24 track at 9.68 M ≈ 48.7 GB uncompressed;
  - two at once ≈ 97 GB, plus ≤ 36 GB compressed (base + escalation), plus the 40 GiB guard (≈ 43 GB) ≈ **176 GB**;
  - free now: 260.8 GB.
- **R9 (first fold):** C19's projected archive at caps is 93.5 GB. × 1.5 = 140.3 GB, + 40 GiB guard (42.9 GB), +
  compression headroom (one zst of the largest C19 job ≈ 2.1 GB) = **185.3 GB ≤ 260.8 GB free**, so it passes.
- **No dependence on cleanup:** neither the base plan nor the escalation depends on the pending
  `cleanup/storage-2026-11-30` package, which is not assumed approved.

## 5. Handoffs

Each completed job/stage: a compact report bundle (job summary, receipts summary, seals); each assignment: the consolidated
ZIP (`tools/d1-downside-protection/build-handoff.sh <NN> <remote-verified commit>`), verified with `unzip -t`, never committed.

## Revision 2 (Assignment 3; PROTOCOL_R2.md §8, §13) — order, budget, time and storage

**Order per cutoff** (the stage planner, `plan.ts`; the orchestrator runs it): unconditional broad bases (C24: and
informed bases) → main-phase round decisions and their jobs (T0 mirrored) → refine-plan and refinement per track →
qualification per track → the T7V trigger (sealed, committed) → [fired] T7V base, T7V-phase rounds with T0 matching rounds,
T7V refinement, [C24] T7V informed; T7V qualification; T0 matching qualification → selection (sealed, committed, pushed)
→ the next slice (sealed, committed, pushed). After C23's slice: the sequential verdict (committed) before C24 training.
After C24's selection: the frozen catalog — the end of Assignment 3.

**Budget at the deterministic caps (requested; exact):**

| Cutoff | Unconditional base | T7V base (if triggered) | Escalation ceiling (unconditional + T7V) | Base time at caps (measured rate) | Base expected (40–55 % of caps) | Base archive at caps (5,505 B/fresh) | T7V + escalation archive at caps |
|---|---:|---:|---:|---:|---:|---:|---:|
| C19 (D19, 932/s) | 19,818,000 | 1,468,000 | 10,440,000 | 5.9 h | 2.4–3.2 h | 109.1 GB | 65.6 GB |
| C21 (D21, 674/s) | 19,818,000 | 1,468,000 | 10,440,000 | 8.2 h | 3.3–4.5 h | 109.1 GB | 65.6 GB |
| C23 (D23, 537/s) | 19,818,000 | 1,468,000 | 10,440,000 | 10.3 h | 4.1–5.6 h | 109.1 GB | 65.6 GB |
| C24 (D24, 489/s) | 58,104,000 | 4,304,000 | 30,276,000 | 33.0 h | 13.2–18.2 h | 319.9 GB | 190.4 GB |
| **Total** | **117,558,000** | **8,708,000** | **61,596,000** | **57.3 h** (Mode A ≈ 50 h) | **22.9–31.5 h** | 647.2 GB | 387.0 GB |

- The T7V and escalation work adds up to 34.3 h at the caps only if every trigger fires; qualification (≈ 655 per member,
  ≈ 1–2 min per track at measured rates) and slices (≈ 10–20 thousand evaluations per fold) are separate and small.
- Rates are Assignment 2's measured single-job requested/s (D21, D23 interpolated); each cutoff's first jobs replace them.
  Few-lane jobs are latency-bound. These are not guaranteed finish times.
- **Storage:** archives are compressed per completed job (zstd ≈ 0.044, restoration test first), so the peak is two
  running jobs plus compressed archives: the largest job at caps is T0's C24 refinement (24 lanes, 4,488,000 requested ≈
  24.7 GB); two at once ≈ 50 GB + the 40 GiB guard (≈ 43 GB) + compressed archives (≤ 46 GB for everything at caps) +
  one compression workspace (≤ 26 GB) ≈ **165 GB worst case ≤ 260.2 GB free** (2026-12-01 18:43Z). Per-job admission:
  40 GiB + expected × 1.5 + running jobs' remaining growth + workspace (guard, `storage-guard.ts`).
- **Ledger:** every job checks used + its deterministic bound ≤ the authorized 200,000,000 requested.
