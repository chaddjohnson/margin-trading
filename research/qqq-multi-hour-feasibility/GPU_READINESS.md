# CPU/GPU readiness, parity and throughput (Priority 1C)

**Answer to brief question 7.** A GPU **can** reliably accelerate the relevant minute workload: a minimal multi-hour minute
simulator (FSW) implemented once in TypeScript (authoritative) and once in CUDA reproduced **every record of 4,096 seeded
real-door configurations and every trade of 64 full ledgers (122,881 trades) bit for bit**, and all seven adversarial
fixtures, and ran **≈ 12× faster than the best CPU pool** on this host (13,273 vs 1,080 configurations/s, kernel; 12,896/s end
to end at batch 65,536). But **no accepted official evaluator exists for these semantics**: the accepted GPU backend (record
`9ebb33ce…`) implements daily-signal D1/Growth books and refuses trading-session holds and intraday Growth resolutions; the
FSW adapter is non-official, has two entry families and no acceptance record. Before any official Priority 3 search, a real
multi-hour evaluator (its reachable domain), its CUDA port, the parity campaign and an acceptance record are required
(§6). CPU fallback for non-official work: the Priority 2 analytics take ≈ 45 s on one core; the FSW CPU pool does ≈ 1,080
configurations/s. Records: `results/gpu/*.json`, `results/engineering/*.json`. Purposes: `parity-test` / `benchmark` /
`diagnostic` — none of this is optimization evidence.

## 1. Host and environment (measured)

| Item | Value |
|---|---|
| Host | Apollo: AMD Ryzen 7 9800X3D (8 cores / 16 threads), ≈ 59 GiB RAM visible, swap 7 GiB (partly used by other host processes) |
| GPU | NVIDIA GeForce RTX 5090, 32,607 MiB, UUID `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07; ≈ 1.2 GiB in use by the desktop at idle; no other GPU job during the study |
| Toolkit | user-space CUDA 13.2 (`/home/chad/.local/share/margin-trading-gpu/cuda-13.2-toolkit`, nvcc 13.2.86); no driver or system change |
| Node | v24.21.0, every process `--no-maglev` |
| Containment | every study process a transient systemd user service in `qqqmh.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0 on the slice — see AMENDMENTS O1); observed unit peaks 0.07–1.2 GiB |
| Accepted official evaluator | `config/gpu-backend/acceptance.json` ACCEPTED (record sha256 `9ebb33ce…` = the out-of-band pin), binary `research/gpu-phase9/build/gb9`; `tools/gpu-backend/verify-acceptance.sh --binary … --device` **VERIFIED** at the start (`results/gpu/verify-acceptance-start.txt`) and at the end (`results/gpu/verify-acceptance-end.txt`); nothing in its manifest or enforcement group was touched |

## 2. Inventory and reuse (brief §4.1 item 1)

| Aspect | Accepted evaluator (`src/gpu-backend/`) | Fit for 1-minute multi-hour QQQ work |
|---|---|---|
| Evaluation model | one GPU thread walks one (candidate, book) over the whole door; one-slot pool; compact records by the unchanged CPU reductions | the model fits (FSW uses it); the semantics do not |
| Data packing | GB2 dataset v2 from the CPU loader's arrays (present bars only), daily signal bars; FULL's split adjustment | a scheduled-minute layout with present flags (this study's `Panel`) is needed for trading-minute clocks; the export/cache mechanics are reusable |
| State machines | D1 deep entry + trailing buy, net-profit trailing stop, calendar-day hold, buffered loss, RC 1/2, Growth 1.4.0 | **missing:** trading-minute holds, fixed targets, multi-hour entry families, flat-at-close vs carry option, stop/target same-bar ordering, intraday (non-daily) signals |
| Precision / determinism | binary64, `--fmad=false`, IEEE div/sqrt, JS operation order, V8 log/exp; deterministic across batch sizes and host workers | reusable as is (FSW uses the same flags and is deterministic) |
| Dispatch / batching | `GpuPool` batches all lanes' requests (default 8,192), pipelining, 8 host worker threads, receipts, conservation, 20-min batch timeout, 300-s kernel watchdog | reusable; the kernel latency floor (§4) makes large merged batches essential |
| Cache identity, recovery | EvalLab archive bound to (study, job, door, pin, code digest, backend); job isolation; resume passes the gate again | reusable |
| CPU fallback | none for official runs (standard §9.2); CPU only under non-official purposes | unchanged |

Known gaps for a minute engine (brief §4.1): minute-level state transitions with active stops (FSW: implemented), sparse bars
(FSW: present-bar iteration; analytics: 5-minute tolerance), trading clocks (FSW: global scheduled-minute index), stop/target
ordering (FSW: stop first; analytics: ambiguous both ways), financing (FSW: calendar nights), same-bar ambiguity, marks
(FSW: every present minute close while held and every session close). **Not implemented anywhere yet:** trailing profit stops
with delayed activation, volatility-scaled levels, two-stage exits, partial exits, multi-entry families, limit-order fill
models.

## 3. Priority 2 analytics: measured cost (CPU, single process)

| Stage | Wall | CPU | Peak RSS | Work |
|---|---:|---:|---:|---|
| door open + verify + panel | 3.7 s | — | 0.65 GiB | 1,685,349 rows → 2,264 sessions × scheduled minutes |
| liquidity (Appendix A) | 3.8 s | — | 0.92 GiB | ≈ 870 k anchors × 4 proxies, ranges, Roll |
| matched-baseline cells | 0.1 s | — | — | 869,210 every-minute anchors × 10 exits |
| B0 clock anchors (full paths) | 3.9 s | — | — | 55,859 anchors × 10 exits × 4 barrier levels |
| M1 binning + summaries | 14.3 s | — | — | 40 bins × strata × bootstrap |
| 42 event types (paths + summaries + bootstrap) | 16.7 s | — | 0.85 GiB | 93,095 events |
| **market stage total** | **44.4 s** | 47.0 s user | **1.15 GiB** | 33,761 summary rows, 11,272 barrier rows |

The analytics are not GPU-worthy: a complete fixed panel costs under a minute on one core. A GPU version would add parity
burden without decision value. The interruption test (SIGKILL after 26 s, then a replay) reproduced every sealed CSV and the
event ledger byte for byte (`results/engineering/interruption-test.json`).

## 4. The fixed stateful workload (FSW) — CPU vs GPU

**Workload** (PROTOCOL.md §12.3; `src/qqq-multi-hour-feasibility/bench/fsw.ts` and `bench/cuda/fsw.cu`): one $100,000 slot;
entries dip-rebound (session running high, arm at DD ≥ d, signal at close ≥ Lmin(1 + r)) or breakout (W ∈ {30, 60, 120},
edge + refractory); exits stop gap → target gap → time at a bar's open, then stop before target intrabar (conservative), time
exit exactly at the close, flat-at-close or overnight carry; costs, calendar-night financing, marked net and strict minute DD.
Configurations: seeded uniform draws (d 0.25–3 %, r 0.1–1 %, T off or 0.2–3 %, S 0.2–3 %, H 15–480 min, carry, c 0–20 bps).
D24 analysis region: 871,530 scheduled minutes. **No P&L, configuration or ranking is reported** — only parity, counts and
time. Binary: `research/qqq-multi-hour-feasibility/build/fsw` (git-ignored), sha256
`901fa6327b6b685abcf0c9969eedce8df89442562c4cf3f3c651d261b2ce096f`, reproducible (a rebuild gave the same sha256).

### 4.1 Parity (zero tolerance; `results/gpu/fsw-parity-*.json`)

| Gate | Result |
|---|---|
| Adversarial fixtures (F1 threshold-exact rebound + missing entry minute + stop and target in one bar; F2 weekend carry with a gap through the stop and 3 nights of financing; F3 entry at the last bar, flat at the close, and a last-bar signal that expires; F4 a synthetic 2:1 split adjusted by the door (canonical `adjustSessionsForSplits`) before both engines; F5 carry across the 2019→2020 year boundary with a time exit due exactly at the close; F6 target gap at the open; F7 time exit landing on missing minutes + a close equal to the reference high) | **7/7 PASS**: every record field and every trade (entry/exit minute, reason, prices) identical; the CPU reference also matches each fixture's hand-derived expected trade (`tests/fsw.test.ts`) |
| Real door D24, 4,096 configurations (2,056 dip / 2,040 breakout; 54–11,647 trades each, median 1,756; 8,163,285 trades in total) | **4,096/4,096 records bit-identical** (13 fields incl. two 32-bit FNV hashes over every trade's minutes, reason and price bits); record digests CPU = GPU = `984b2aa1…` |
| Full ledgers of 64 configurations | **122,881/122,881 trades identical** |
| Run 1 (preserved: `fsw-parity-real-run1-ledger-capacity.json`) | records 4,096/4,096 identical; the ledger check failed only because one configuration had more than the 8,192-trade detail buffer (its overflow flag was set and the excess counted as "missing"); rerun with a 16,384 buffer: PASS. Not a semantic difference |
| Determinism | identical records for the shared prefix at batch sizes 256 → 65,536 and block sizes 64/128/256; GPU batch 1,024 = the CPU pool's records |
| After formatting the sources | the committed CPU reference reproduces the sealed digest (`fsw-reverify.json`) |

### 4.2 Throughput (`results/gpu/fsw-throughput.json`, `fsw-gpu-utilization.json`)

| Path | Configs | Wall / kernel | Configs per second | Minute-steps per second |
|---|---:|---:|---:|---:|
| CPU main thread | 32 | 183 ms | 175 | 0.15 G |
| CPU 1 worker thread | 120 | 0.80 s | 150 | 0.13 G |
| CPU 4 workers | 960 | 1.54 s | 625 | 0.54 G |
| **CPU 8 workers** | 960 | 0.89 s | **1,080** | 0.94 G |
| CPU 12 workers | 960 | 0.89 s | 1,079 | 0.94 G |
| CPU 15 workers | 960 | 0.96 s | 996 | 0.87 G |
| GPU kernel, batch 256 | 256 | 1,550 ms | 165 | 0.14 G |
| GPU kernel, batch 1,024 | 1,024 | 1,608 ms | 637 | 0.56 G |
| GPU kernel, batch 4,096 | 4,096 | 1,615 ms | 2,537 | 2.2 G |
| GPU kernel, batch 16,384 | 16,384 | 1,617 ms | 10,132 | 8.8 G |
| **GPU kernel, batch 65,536** | 65,536 | 4,937 ms | **13,273** | **11.6 G** |
| GPU end to end, batch 65,536 (one run: process start, context 62 ms, file read, transfer 2 ms, kernel, D2H 0.3 ms, write, Node decode) | 65,536 | 5,082 ms | 12,896 | — |
| GPU, batch 16,384, block 64 / 256 | 16,384 | 1,618 / 2,510 ms | 10,127 / 6,528 | — |
| GPU sustained (5 consecutive 65,536 kernels) | 65,536 | 4,954 ms best, 4,957 mean | stable | — |

- **CPU:** the 8 physical cores saturate at 8 workers; more threads add nothing (SMT) — consistent with the VGT study's pilot.
- **GPU:** a single sequential thread needs ≈ 1.55 s for one configuration over 871,530 minutes, so the **latency floor is
  ≈ 1.6 s per batch**: batches below ≈ 16,384 configurations waste the device; 65,536 is ≈ 3 waves. Block 128 (or 64) is
  best; 256 is 55 % slower (occupancy/registers).
- **Speedup actually measured:** ≈ **12.3×** (kernel) / ≈ **11.9×** (end to end) at batch 65,536 vs the best CPU pool; at
  batch ≤ 4,096 the GPU is only 0.15–2.3× the CPU pool. No 10× multiplier is assumed anywhere else.
- **Memory:** device memory used by the process 58–70 MB (dataset 50 MB + configurations + records); nvidia-smi showed
  +570 MiB over the 1,221 MiB idle level (context included) and 100 % "utilization" (a kernel resident, not SM occupancy)
  while kernels ran. The first throughput record has 0 nvidia-smi samples (a sampler defect: `spawnSync` blocked the event
  loop); fixed and measured in the supplementary `fsw-gpu-utilization.json`.

### 4.3 Recovery (`results/gpu/fsw-recovery.json`, PASS)

- GPU process SIGKILLed 2.05 s into a 20-repeat 65,536 batch: exit by signal, **no output and no temporary file** (atomic
  write), the device immediately usable (next batch OK).
- A CPU worker crashing after 5 configurations: the run **rejected in 164 ms** with the worker's error and every worker
  terminated (no hang, no partial result).
- Analytics: SIGKILL + replay → byte-identical outputs (§3). Runner guards refuse a missing/official purpose, a process
  without `--no-maglev`, a failing preflight or a changed frozen file (E4).

## 5. What can run on GPU as-is, what needs a new kernel

| Later architecture (brief §8) | As-is on the accepted evaluator? | Needs |
|---|---|---|
| Daily D1 / Growth with daily signals | yes (official) | — (not this program's target) |
| Multi-hour momentum entries (trailing-return, breakout, ORB, pullback-in-uptrend) | **no** | new entry kernels on a scheduled-minute clock |
| Multi-hour dip-recovery entries (session/cross-session reference highs, stabilization, rebound) | **no** (D1's deep entry uses L-session reference highs and calendar holds) | new kernels; FSW's dip-rebound is a template |
| Exits A–D of Priority 4 (fixed target, trailing, both, neither) + protective stop + bounded time | **no** (no target, no trading-minute hold) | new exit kernels: target/stop ordering, delayed/two-stage/volatility-scaled trailing logic |
| Funded one-slot replay with minute DD | the pool exists for D1/Growth books | a pool for the new books or a single-book kernel like FSW |

## 6. Required before any substantive Priority 3 search (official)

1. Specify the reachable domain (entry families, exits, structural genes) and implement it in TypeScript first, with
   synthetic and real-data tests (the authoritative reference).
2. Port it to CUDA line for line in an official location (a new evaluation path ⇒ compatibility manifest and capability
   bits), with the FSW lessons: binary64, no FMA, same operation order, scheduled-minute clock, present flags, conservative
   same-bar ordering, overflow-safe ledgers.
3. Run the full checklist (docs/gpu/PARITY_CHECKLIST.md §2): parity campaign (≥ 100,000 random genomes, every structural
   value, adversarial fixtures, determinism across batch sizes and host workers), sanitizer, negative tests, fixed-seed
   mini-optimization on both backends with interrupt/resume, then a new acceptance record. This is a GPU acceptance study
   of its own and needs the user's authorization.
4. Design the search so batches are large (merge islands/lanes into ≥ 16k–64k-candidate batches) — the latency floor
   dominates otherwise.

## 7. Effort estimate for later work (assumptions stated; not a Priority 3 budget)

Basis: FSW on D24 ≈ 13,000 configurations/s on the GPU at large batches and ≈ 1,080/s on the CPU pool. A real multi-hour
evaluator with richer exits (trailing logic, several exit legs, more state) is assumed to cost **2–5×** FSW per evaluation
(uncertain; to be measured). A search of the VGT study's size (≈ 2 million evaluations including neighbourhoods and earlier
cutoffs) would then need **≈ 5–13 GPU-minutes of kernel time** (2.6 at FSW's own cost) (plus host overhead; with the existing pool's 8 host
workers, encode/decode is unlikely to dominate at this record size), versus **≈ 1–2.6 CPU-hours** on 8 cores (31 minutes at FSW's own cost). Neighbourhood
fidelity (384 draws per candidate) and earlier-cutoff folds (shorter doors are proportionally cheaper) scale linearly.
Compute will not be the binding constraint; parity engineering and acceptance will be.
