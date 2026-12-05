# Report — D1-only shared-capital pools of up to five securities on the official GPU path (GPU Phase 12)

Brief: `BRIEF.md` (= `research/gpu-phase12/brief/BRIEF.md`, sha256 `70438ffad737a208e2adbae1b5679926ab3c1c5723e744fdbe39916cdc2ad756`).
Study: `research/gpu-phase12/` (DESIGN.md, CAPACITY_DECISION.md, PROTOCOL.md frozen, AMENDMENTS.md, RUN_COMMANDS.md,
results/). Engineering only: no strategy was optimized, selected or tuned, no research protocol changed, no market data
downloaded or appended, no official optimization started.

**Outcome: FIVE books accepted.** The official GPU evaluator runs D1-only pools of 1, 2, 3, 4 or 5 distinct securities
sharing one funded slot, each book with its own D1 phenotype, RC 2 controls and emergency policy (OFF, fixed or
searchable, independently per book). The record carries this as an explicit capability. The legacy topology (D1·GDX +
D1·VGT + Growth·GDX + Growth·VGT) is preserved, unchanged in behaviour and within run-to-run variance in throughput. One
CUDA implementation of the D1 rules and one allocator template serve both paths.

Acceptance record `config/gpu-backend/acceptance.json` sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d`
(ACCEPTED 2026-12-04T23:33:06Z by `research/gpu-phase12`, source commit `7ab3df15`, record commit `4da50bfa`; 70 gates
PASS, 65 evidence files hashed; `poolCapability` maxBooks 5, sizes [1, 2, 3, 4, 5], emergency [off, fixed, search],
protocol v6, dataset v3; supersedes Phase 11's `475b224d…`). Out-of-band pin:
`~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json` (0444, `pins.jsonl` entry).

## 1. Starting and final state

| Item | Value |
|---|---|
| Base | `origin/main` `53568e1e3d61a0a12e59629427c7459dfb958c31` (GPU Phase 11 merged; record `475b224d…` VERIFIED with `--rebuild --device` before any change: `evidence/baseline/verify-acceptance-phase11.log.txt`) |
| Branch | `feature/gpu-d1-pools-5`, temporary worktree `/home/chad/.local/share/margin-trading-worktrees/gpu-d1-pools-5` (removed at the end) |
| Main checkout | `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool` `e96ec5ca`: never switched, written or merged into; its untracked folders untouched |
| Identifiers chosen | GPU Phase 12; protocol v6 (batch kinds 0 legacy, 1 pool); capability bit 41 `F_D1_POOL`; statuses 54–55; dataset v3 (`GB3DSET1`). Checked unused on every branch before use |
| Device / toolchain | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` (32,607 MiB), driver 595.91.07, CUDA 13.2 user-space toolkit (nvcc 13.2.86, `--fmad=false`), Node v24.21.0 with `--no-maglev` |
| Final binary | `research/gpu-phase12/build/gb12` sha256 `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43` (git-ignored; reproducible: two builds identical, gate B1) |
| Final record | `config/gpu-backend/acceptance.json` sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (record commit `4da50bfa`; 70 gates, 65 evidence files) |
| Final `main` | merge `e3d12f17160e9a7426fd622619cda9567f79b616` (`--no-ff`, parents `53568e1e` and the feature head `9e7dbc9b`; its tree = the verified feature tree), pushed as a fast-forward `53568e1e..e3d12f17`; later commits on `main` are evidence and documentation only (no pinned file; re-verified, `WORK_RECOVERY.md`) |

Commits on the branch (oldest first): `5882fb9d` design and baseline · `b04e82a2` N-book CPU reference · `582edc7a` shared
CUDA refactor + protocol v6 · `4624daac` real-data pool doors and parity tooling · `00656f6d` capacity decision ·
`38644446` official integration · `cf3b06eb`–`707758de` acceptance tooling and protocol · `e24275ab` protocol freeze ·
`82d479a0` adoption guide · `625db75b`, `3151bd15` amendment A1 · `7ee34235` amendment A2 · `8655390f` campaign results ·
`ebbae117`, `0f2deecb` amendment A3 · `7ab3df15` attempt 4 · `4da50bfa` the record · `9e7dbc9b` post-record checks, CPU
throughput and docs · merge `e3d12f17` on `main`.

## 2. What was built

### 2.1 Architecture: one D1 implementation, one allocator template

| Layer | Shared by both paths | Topology-specific |
|---|---|---|
| CPU reference | the sealed D1 books (`runD1BookRc2`, `runD1BookEmergency`), the record functions | `src/d1-pools/`: topology, candidate and identities, N-symbol doors, `runPoolN` (the generalization of Priority 3's `runPool`; on the legacy topology bit for bit equal, a test), records, genome |
| CUDA D1 rules | `d1Book` (`gb_d1.cuh`): entries, exits, RC 2 controls, emergency stop and restriction | `d1Kernel` (legacy) and `d1PoolKernel` (grid `blocks × GB_MAX_POOL_BOOKS`) are thin wrappers |
| CUDA allocator | `poolCore<NB,NS,…>` (`gb_pool.cuh`): one slot, ties, refusals, marks, drawdowns, risk inputs | `poolKernel` = the legacy instantiation (four books, two symbols); `poolKernelD1N` = the bounded instantiation (five slots; N ≤ 5 at run time) |
| Wire format | the legacy kind-0 layouts (`GbCandIn` 1,064 B, `GbCandOut` 752 B) unchanged | kind 1: `GbPoolIn` / `GbPoolOut` (896 B), dataset v3 with 1–5 symbols on one calendar |
| Host path, gate, Lab | `encode`, `batch`, `client`, `hostPipeline`, `pool`, `official`, `lab`, `domain`, `acceptance` carry both kinds | `encodePoolTask`, `d1PoolDomain`, the record's `poolCapability`, the pool checks of the official gate |

Maintenance rule (verified by inspection and by the parity gates): a D1 rule change is made once in the CPU book and once
in `d1Book`; an allocator change once in `runPoolN` and once in `poolCore` (`runPool` stays the frozen legacy reference).
Either is an evaluation-dependency change that needs CUDA parity evidence and a new record. Source-level map, supported
and unsupported items, identities and the adoption steps: `docs/gpu/D1_POOLS.md`; design: `research/gpu-phase12/DESIGN.md`.

### 2.2 Semantics (the CPU reference's; nothing new invented)

Each book is a D1 virtual book run standalone on its own symbol; the pool replays the books' virtual trades on one
chronological minute timeline with exactly one funded slot, deciding same-instant events in the topology's explicit tie
order. A book refused for capital stays virtual. Emergency policies are per book and never cross books: every executed
emergency exit, virtual or funded, may arm that book's restriction, with no funding feedback (Phase 11's semantics).
Whole shares stay refused with any emergency policy, as in Phase 11. Growth books are not part of the D1-only pools; the
legacy topology keeps them. Candidate identities `dp1-…` and archive keys `D1POOL|<door>|tp1-…|<options>|dp1-…` never
alias legacy identities.

### 2.3 Official integration

`openOfficialGpuSession` → `GpuPool` → `EvalLab` carries pool items (`{ pool, options, risk?, detail? }`) through the
same attested host path (worker threads or serial). The gate derives the reachable features by encoding the domain
(`d1PoolDomain`), refuses a pool size the record does not accept, a topology the server cannot hold, a v2 dataset for a
pool, features outside the capability, and runs precommitted pool parity subjects drawn from the domain. A record without
`poolCapability` (every earlier record) refuses every pool run. Official CPU-scored evaluations stay 0.

## 3. Benchmarks (report-only; P2 on the final binary, plus the engineering comparison before the freeze)

Raw records: `research/gpu-phase12/results/throughput/*.json` (P2, attempt 4 on the final binary and pins),
`results/sustained/p0|p1/summary.json` (A6), `evidence/baseline/bench-legacy-before.json` (before any edit), `evidence/bench/`
(engineering: bounded vs specialized, resource usage, and `cpu-pool-throughput.json`, the CPU reference's evaluation-only
throughput measured after the campaign on the idle machine). Tables generated by
`scripts/bench-tables.mjs` from those files. Every run: real pinned D24 doors (development data ≤ 2024-12-31), seeded
subjects, one warm-up, three repetitions, the GPU otherwise idle; device state recorded per repetition.

Summary. **Legacy path:** after the change the legacy topology runs at −1.1 % … +0.2 % of its before-change
end-to-end throughput and +0.6 … +0.9 % device kernel time, inside the runs' 0.5–3.3 % wall-time range (same tool,
seeds and doors as the baseline). **Pools:** five books evaluate at 1,269–1,391 pools/s (6,343–6,955 book-evaluations/s)
in 8,192-candidate batches, 0.92–0.94 of four books' rate; emergency policies on every book cost 8–9 % (mixed 8–12 %).
Throughput rises with the batch (32,768: 2,311/s at 23,280 MiB VRAM); 4 host workers reach 97 % of the 8-worker rate
(1 worker: 76 %); two processes share the GPU without a combined gain. Against the CPU reference on this 16-thread host (AMD Ryzen 7 9800X3D), the GPU is 115× one process and
19× a 12-process evaluation-only pool at five books. A6 ran both processes together for 32 minutes without a
failure or mismatch (peak 58 °C, 236 W).

### 3.1 Legacy path before / after (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)

Before: research/gpu-phase11/build/gb11 `2607f2bfa27d8abb…` (Phase 11 host path, head 53568e1e). After: research/gpu-phase12/build/gb12 `0b5828e784aa6842…` (head 0f2deecb).

| Topology / emergency | Eval/s before | Eval/s after | Change | Device kernel ms before | after | Change | Wall rel. range before / after |
|---|---|---|---|---|---|---|---|
| joint/off | 1,423 | 1,407 | −1.1 % | 4,803 | 4,837 | +0.7 % | 1.6 % / 1.6 % |
| joint/both | 1,385 | 1,380 | −0.4 % | 4,870 | 4,906 | +0.7 % | 2.0 % / 2.9 % |
| joint/gdx | 1,414 | 1,400 | −1.0 % | 4,840 | 4,878 | +0.8 % | 0.5 % / 0.9 % |
| d1-2book/off | 2,223 | 2,200 | −1.0 % | 2,943 | 2,969 | +0.9 % | 2.3 % / 3.2 % |
| d1-2book/both | 2,000 | 1,986 | −0.7 % | 3,322 | 3,346 | +0.7 % | 3.3 % / 1.7 % |
| d1-2book/gdx | 2,006 | 2,004 | −0.1 % | 3,324 | 3,347 | +0.7 % | 2.0 % / 2.3 % |
| d1-1book/off | 2,425 | 2,430 | +0.2 % | 2,592 | 2,611 | +0.7 % | 0.8 % / 1.5 % |
| d1-1book/gdx | 2,196 | 2,195 | −0.0 % | 2,959 | 2,978 | +0.6 % | 0.6 % / 2.0 % |

### 3.2 D1-only pool by size (D24: the first N of GDX, VGT, COPX, ITB, IYT; 8,192 candidates × 3; 8 host workers; medians)

| Size / emergency | Eval/s | Book-eval/s | Wall s | Encode s | Device round trip s | Decode s | D1 kernel ms | Pool phase ms | Device total ms | Wall rel. range | Peak VRAM MiB | Host RSS MiB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1/off | 2,393 | 2,393 | 3.423 | 0.029 | 3.027 | 0.370 | 1,285 | 2,782 | 2,838 | 4.7 % | 6,817 | 3,949 |
| 1/all | 2,176 | 2,176 | 3.765 | 0.033 | 3.378 | 0.367 | 1,641 | 3,121 | 3,178 | 4.2 % | 6,817 | 4,258 |
| 1/mixed | 2,104 | 2,104 | 3.894 | 0.027 | 3.487 | 0.373 | 1,794 | 3,239 | 3,295 | 1.4 % | 6,817 | 3,738 |
| 2/off | 2,156 | 4,312 | 3.799 | 0.041 | 3.329 | 0.436 | 1,304 | 3,044 | 3,100 | 3.3 % | 6,981 | 5,658 |
| 2/all | 1,951 | 3,903 | 4.198 | 0.045 | 3.732 | 0.421 | 1,669 | 3,442 | 3,500 | 2.2 % | 6,981 | 5,958 |
| 2/mixed | 1,914 | 3,829 | 4.279 | 0.039 | 3.851 | 0.388 | 1,787 | 3,564 | 3,621 | 0.3 % | 6,981 | 5,408 |
| 3/off | 1,775 | 5,326 | 4.615 | 0.050 | 4.122 | 0.441 | 1,349 | 3,767 | 3,830 | 1.2 % | 7,129 | 6,097 |
| 3/all | 1,623 | 4,869 | 5.047 | 0.051 | 4.532 | 0.463 | 1,728 | 4,166 | 4,233 | 2.3 % | 7,129 | 6,759 |
| 3/mixed | 1,584 | 4,753 | 5.170 | 0.049 | 4.580 | 0.538 | 1,831 | 4,215 | 4,280 | 2.4 % | 7,129 | 6,113 |
| 4/off | 1,505 | 6,020 | 5.443 | 0.064 | 4.872 | 0.507 | 1,470 | 4,517 | 4,582 | 1.0 % | 7,342 | 7,391 |
| 4/all | 1,366 | 5,464 | 5.997 | 0.071 | 5.369 | 0.551 | 1,896 | 4,996 | 5,066 | 1.4 % | 7,342 | 7,133 |
| 4/mixed | 1,379 | 5,515 | 5.942 | 0.068 | 5.406 | 0.466 | 1,972 | 5,045 | 5,112 | 2.3 % | 7,342 | 7,428 |
| 5/off | 1,391 | 6,955 | 5.889 | 0.075 | 5.342 | 0.482 | 1,506 | 4,981 | 5,044 | 2.4 % | 7,444 | 8,653 |
| 5/all | 1,278 | 6,390 | 6.410 | 0.080 | 5.777 | 0.556 | 1,911 | 5,406 | 5,473 | 2.5 % | 7,444 | 9,021 |
| 5/mixed | 1,269 | 6,343 | 6.458 | 0.073 | 5.841 | 0.539 | 2,021 | 5,483 | 5,547 | 0.5 % | 7,444 | 8,365 |

Five versus four books: off 0.92 of the evaluations/s, 1.16 of the book-evaluations/s; all 0.94 of the evaluations/s, 1.17 of the book-evaluations/s; mixed 0.92 of the evaluations/s, 1.15 of the book-evaluations/s.

Device state across the pool benchmark (nvidia-smi before and after each repetition): temperature 48–54 °C, SM clock 2865–2880 MHz, power 97–123 W; device NVIDIA GeForce RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`.

### 3.3 CPU reference beside the GPU (the same subjects; mode mixed)

| Size | CPU one process eval/s (P2) | CPU 12-process reference pool eval/s (P2: replay twice + hashes) | CPU 12-process evaluation-only pool eval/s (after the campaign) | GPU eval/s (mixed) | GPU / one process | GPU / 12-process evaluation-only pool |
|---|---|---|---|---|---|---|
| 1 | 34.3 | 67.7 | 220.9 | 2,104 | 61× | 10× |
| 2 | 26.7 | 45.2 | 141.1 | 1,914 | 72× | 14× |
| 3 | 19.7 | 36.8 | 109.5 | 1,584 | 80× | 14× |
| 4 | 12.6 | 27.1 | 79.3 | 1,379 | 109× | 17× |
| 5 | 11.1 | 23.2 | 67.0 | 1,269 | 115× | 19× |

### 3.4 Sensitivity (five books, D24, mixed policies; medians of 3 repetitions)

| Run | Batch | Host workers | Concurrent processes | Eval/s | Book-eval/s | Wall s | Device total ms | Peak VRAM MiB | Host RSS MiB |
|---|---|---|---|---|---|---|---|---|---|
| reference (P2 pool) | 8,192 | 8 | 1 | 1,269 | 6,343 | 6.458 | 5,547 | 7,444 | 8,365 |
| batch 2,048 | 2,048 | 8 | 1 | 375 | 1,875 | 5.462 | 5,177 | 3,468 | 2,919 |
| batch 32,768 | 32,768 | 8 | 1 | 2,311 | 11,555 | 14.179 | 10,787 | 23,280 | 10,697 |
| host workers 1 | 8,192 | 1 | 1 | 970 | 4,850 | 8.446 | 5,563 | 7,430 | 3,475 |
| host workers 4 | 8,192 | 4 | 1 | 1,234 | 6,171 | 6.638 | 5,557 | 7,430 | 4,017 |
| host workers 12 | 8,192 | 12 | 1 | 1,274 | 6,369 | 6.431 | 5,568 | 7,430 | 6,454 |
| two processes: a | 8,192 | 8 | 2 | 634 | 3,172 | 12.913 | 11,694 | 14,098 | 5,300 |
| two processes: b | 8,192 | 8 | 2 | 636 | 3,178 | 12.891 | 11,708 | 14,098 | 5,380 |

Two concurrent processes together: 1,270 evaluations/s (one process alone: 1,269).

### 3.5 Sustained (A6, Mode A: the two processes concurrently, about 32 minutes each)

| Process | Rounds | Evaluations | Round seconds by door | Evaluations/s by door (round wall time, sharing the GPU with the other process) | CPU parity samples / mismatches | Repeat checks / mismatches | Peak temperature °C | Peak power W | Peak VRAM MiB | Peak host RSS MiB |
|---|---|---|---|---|---|---|---|---|---|---|
| p0 legacy (joint, GDX/VGT) | 56 | 1,835,008 | D19 228, D21 248, D23 315, D24 338, FULL 436 | D19 2,158, D21 1,453, D23 1,042, D24 971, FULL 752 | 2,688 / 0 | 5 / 0 | 58 | 221 | 14,974 | 8,621 |
| p1 five-book pool | 68 | 1,114,107 | D19 191, D21 231, D23 301, D24 376 | D19 1,720, D21 1,136, D23 870, D24 697 | 3,264 / 0 | 13 / 0 | 58 | 236 | 14,974 | 9,159 |

### 3.6 Engineering estimate of research duration (evaluation time only; NOT an authorization of any run)

Measured: the P2 single-process throughput on D24 (8,192-candidate batches, 8 host workers) by size and emergency mode. Excluded: the official gate (seconds to minutes per job: build/device checks and the precommitted parity subjects), dataset export (once per door, write-once), qualification and validation replays, archive writes, cache hits (an optimizer's duplicate candidates cost nothing), and the CPU-side search logic. Longer doors cost proportionally more device time (A6 p1: D19 fastest, D24 slowest of the four).

| Books | Emergency | Eval/s (measured) | 1M evaluations | 10M evaluations |
|---|---|---|---|---|
| 2 | off | 2,156 | 8 min | 1.3 h |
| 2 | all | 1,951 | 9 min | 1.4 h |
| 2 | mixed | 1,914 | 9 min | 1.5 h |
| 3 | off | 1,775 | 9 min | 1.6 h |
| 3 | all | 1,623 | 10 min | 1.7 h |
| 3 | mixed | 1,584 | 11 min | 1.8 h |
| 4 | off | 1,505 | 11 min | 1.8 h |
| 4 | all | 1,366 | 12 min | 2.0 h |
| 4 | mixed | 1,379 | 12 min | 2.0 h |
| 5 | off | 1,391 | 12 min | 2.0 h |
| 5 | all | 1,278 | 13 min | 2.2 h |
| 5 | mixed | 1,269 | 13 min | 2.2 h |
| 5 | mixed, batch 32,768 | 2,311 | 7 min | 1.2 h |

### 3.7 Bounded kernel versus compile-time specialization (engineering, before the freeze)

Equivalent inputs, the same tool and seeds (`evidence/bench/pool-bounded.json` vs `pool-specialized.json`): the per-size
specialization of the same template was at most +8.3 % end to end at N = 1, +3–4 % at N = 2–3, ≤ 1.5 % at N = 4 and
±0.3 % at N = 5 — below the predeclared 10 % threshold (`DESIGN.md` §5). One instantiation (`poolKernelD1N`) serves every
size; the specialization build flag was removed. Full decision: `research/gpu-phase12/CAPACITY_DECISION.md`.

### 3.8 Compiler resources and occupancy

`cuobjdump --dump-resource-usage` of gb12 and gb11 (`evidence/bench/resource-usage-gb12.txt`, `-gb11.txt`); Nsight
Compute (`ncu`) is not installed in the user-space toolkit, so no profiler counters (achieved occupancy, memory
bandwidth, branch efficiency) are reported. Theoretical occupancy below is computed from the register counts and the
launch size (64 threads per block), not measured.

| Kernel | gb12 registers | Stack B | Local / spill | gb11 registers | Theoretical warps per SM (65,536 registers) |
|---|---|---|---|---|---|
| `d1Kernel` (legacy D1 books) | 255 | 48 | 0 | 255 | 8 (16.7 %) |
| `d1PoolKernel` (pool D1 books) | 255 | 48 | 0 | — | 8 (16.7 %) |
| `poolKernel` (legacy allocator) | 154 | 1,360 | 0 | 155 | 12 (25 %) |
| `poolKernelD1N` (pool allocator, five slots) | 166 | 1,424 | 0 | — | 12 (25 %) |
| `growthKernel` | 255 | 960 | 0 | 255 (SASS byte-identical) | 8 (16.7 %) |

No kernel uses local memory (gate B1). Both D1 kernels sit at the 255-register ceiling, as in Phase 11; the allocators
are latency-bound per candidate (one thread walks the merged timeline), which is why device time grows only
sub-linearly with books and why throughput rises with the batch size (more candidates in flight; batch 32,768 peaked
at 23,280 MiB of the 32,607 MiB device memory).

## 4. Acceptance (GPU Phase 12, `research/gpu-phase12/`)

Protocol frozen at `e24275ab` (`results/protocol-freeze.json` sha256 `d6e5cbacbaced3534f0e3e0d07ae2056b2c243ffaacf307f0ef93aa995184a34`);
61-step chain `chains/final.sh`; generator `tools/gpu-phase12/accept.ts`. Classification: full cycle (CUDA, host ABI
and CPU closure changed); Phase 6's job-isolation campaign carried with its unchanged-file condition; the atomic dataset
export fresh (v2 and v3).

| Gate | Evidence (`research/gpu-phase12/results/`) | Result |
|---|---|---|
| S0–S2 | the superseded Phase 11 pin; the declared change only; the carried set | pass |
| A0, B1 | every evidence record under `--no-maglev`; gb12 reproducible, no local memory | pass |
| D1 | `dataset-identity.json` | 38/38 exports (12 doors) byte-identical to Phase 9's datasets; 34/34 with emergency policies |
| A1 legacy parity | `parity/final/SUMMARY.json` | 112 runs, 209,773 subjects (205,296 seeded random genomes; 64,644 with emergency policies), 0 mismatches; 105,756 risk envelopes compared; determinism checks 464 |
| A2 | `parity/finalists.json` | Assignment 3's sealed finalists on D24: CPU = GPU = sealed figures |
| PA pool parity | `parity/final/POOL-SUMMARY.json` | 139 runs, 118,336 evaluations (118,144 unique), 0 mismatches, 153 refused identically by both engines; determinism 14,304/14,304; by size 1: 17,165 · 2: 17,001 · 3: 23,010 · 4: 24,219 · 5: 36,941; every predeclared coverage check true |
| PB | `boundary/pool-census.json` | 3,766 targets, sizes 3–5, all 12 book slots: 888 exact-level fills, 415 above-level holds, 0 triggers one ulp above, 0 bad |
| PD | `pool-dataset-identity.json` | GDX+VGT pool doors on D19, D21, D23, D24 = Priority 3's doors; v3 payload = v2 per-symbol payload |
| PO | `overlap/overlap-D19.json`, `-D24.json` | 1,800 subjects per door: pool GPU = legacy GPU = CPU, 0 mismatches |
| R1–R4 | `risk-parity/*.json` (six runs) | delivered risk values GPU = CPU; records unchanged; both qualification policies identical |
| A3 | `compare/a3-*-vs-sealed.json`, `a2-plain-vs-sealed.json` | three sealed optimizer replays identical (with and without the risk envelope) |
| A4 (nine) | `compare/mini-*.json` | 30,749 archived evaluations, identical in every comparison (CPU = GPU, workers 1 = 8 = serial, stop/kill + resume, two jobs at once) |
| A4-EM (five) | `compare/emmini-*.json` | 179/179 identical; the fixed arm 7/7 |
| PM (seven) | `compare/pm-*.json` | five-book pool mini-optimization, 414/414 identical (CPU = GPU, serial = 8 workers, stop and kill + resume, a five-book and a four-book job at once); fixed phenotypes and policies 124/124 |
| Q1, Q2, Q3 | `qualify/*.json` | 61,498, 358 and 828 assessments compared (Q3: 414 pool evaluations), 0 differing |
| EM1 | `anchors/anchors.json` | N/original and N/emergency at 2024-12-31, 2026-10-30, 2026-12-01 (and 2026-11-20): production overlay = generic CPU = GPU; sealed details reproduced; the brief's figures |
| EM2 | `boundary/census.json` | 1,697 targets: 442 exact-level fills, 0 above-level triggers, 0 bad |
| A5 | `sanitizer-final/sanitizer.json` | memcheck (leak check), racecheck, initcheck, synccheck: 0 errors; legacy batch 97/97 and five-book pool batch 32/32 identical |
| A6 | `sustained/p0`, `sustained/p1` | Mode A, both processes concurrently for about 32 min: p0 legacy 56 rounds, 1,835,008 evaluations, CPU parity 2,688/0 mismatches, repeat 5/0; p1 five-book pool 68 rounds, 1,114,107 evaluations, CPU parity 3,264/0, repeat 13/0; stress screen 17 rounds / 278,528 tasks, 5 candidates refused identically by both engines set aside (A2: "a profitable protective exit", D23/D24, all-options mix); no process failure |
| E3 | `policy/negative-final.json` | 140/140 negative cases refused as required on the final pins (pool sizes 6–7, duplicate / malformed symbols, invalid mappings and tie orders, raw batches, wrong dataset kinds, a v5 server, records without or beyond `poolCapability`, the perturbed kernel, plus every earlier job / runtime / risk / emergency case) |
| E4 | `policy/tamper-final.json` | 31/31 source-tamper cases (T1–T31; T28–T31 the D1-pool cases) detected in a sandbox clone; baseline ok; out-of-band pin |
| P2 | `throughput/*.json` | measured (§3) |
| E7–E10 | `tests/`, `integrity/` | E7 Strategy Lab portfolio parity: 7/7 catalog candidates = their sealed records; E8 `npm test` 2,018 tests, 2,011 pass, 3 fail (exactly the record-in-force tests before the new record), 4 skipped, root `tsc` 0 errors; E9 Strategy Lab typecheck 0, lint 0, Vitest 339/339, build, Playwright 84/84, the live release untouched; E10 integrity 5/5 (historical research files, 34 study preflights, sealed-file modes, the B4/B5 freeze, exactly the declared CPU/CUDA/host change) |
| P1, P5 | the standard 5.0.0; `policy/policy-tests.txt` | policy text unchanged; P5 (run serially, A3) 101 tests, 99 pass, 2 fail = exactly the two record-in-force tests before the record (criterion) |

### 4.1 Amendments (every failed attempt preserved under `results/superseded/`)

| Amendment | Gate | What failed | Cause | Change | Rerun |
|---|---|---|---|---|---|
| A1 | PA (step 2) | `PF0-n1-off`: 400 mismatches, all on lot excursion fields (worst/best marks) | the pool CPU reference worker always replayed in detail mode; both engines take lot excursion marks and the funding log only in a detailed replay | the worker passes the task's own `detail` flag (`src/gpu-phase12/poolRefWorker.ts`, a parity tool; no engine, port or enforcement change) | the whole parity campaign (`START=2`) |
| A2 | A6 p1 (step 57) | the five-book reliability process stopped on one candidate at round 26 | under the 25 bps stop-slippage stress both engines refuse a candidate whose protective exit is profitable ("a profitable protective exit"); the official pool correctly stops a job on it; the reliability tool had no rule for such candidates | rounds carrying the stress are screened on the GPU; a candidate is set aside only if the CPU reference refuses it with the same reason; each is recorded; criteria unchanged | A6 and the rest of the chain (`START=57`) |
| A3 | P5 (record generation) | the Maglev positive-control test failed once while 16 test files ran in parallel | a timing-sensitive control (the probe must see Maglev in an unprotected process) under CPU contention; 0/8 isolated failures, 0/3 serial | the generator runs P5's files with `--test-concurrency=1`; criterion unchanged | E3, E4 and the rest of the chain (`START=55`), since the generator is in the policy pin set |

No mismatch between the CPU reference and the CUDA port occurred in the acceptance campaign; the CPU reference was never
changed to agree with the GPU.

## 5. Tests, post-record checks, merge

### 5.1 Test suites

| Suite | When | Result |
|---|---|---|
| Unit tests of the new and changed modules (`src/d1-pools/tests`, `src/gpu-backend/tests`, `src/d1-emergency/tests`) | every commit; map in `TEST_COVERAGE.md` | pass |
| `npm test` (E8, before the record) | attempt 4 | 2,018 tests: 2,011 pass, 3 fail = exactly the record-in-force tests before the new record (the generator's criterion), 4 skipped; root `tsc` 0 errors |
| `npm test` with the record in force | post-record | 2,018 tests: 2,014 pass, **0 fail**, 4 skipped |
| Strategy Lab (E9) | attempt 4 | typecheck 0, lint 0, Vitest 339/339, build, Playwright 84/84; the live release untouched (no UI change, no deployment needed) |
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools; serial) | post-record; final `main` | 60/60; 60/60 |

### 5.2 Post-record checks (feature branch, record in force)

`VERIFICATION.md` §2: the independent verifier with a reproducible rebuild and the device VERIFIED; the live official
gate opened for the legacy pilot domain (18/18 parity subjects), an emergency search domain (33/33) and four D1-pool
domains on pinned D24 doors (28/28 each): **five books GDX, VGT, COPX, ITB, IYT with every policy searchable**, the same
five books with **N/emergency's policy fixed**, **four books DE, DIS, GDX, VGT searchable**, three books COPX, ITB, IYT
OFF; a non-official purpose and a process without `--no-maglev` were refused (exit 3); every study's preflight passed
(35/35).

### 5.3 Merge into `main`

Before the merge: `git ls-remote origin main` = `53568e1e` (= local `main`, unchanged since the base); the worktrees
were the user's checkout (`research/multi-security-d1-pool` `e96ec5ca`, untouched), the two locked Strategy Lab release
worktrees and this task's; no job or unit of this task was running. The feature branch was pushed first
(`feature/gpu-d1-pools-5` = `9e7dbc9b`, ls-remote equal), then `main` was merged `--no-ff` in this task's worktree
(`e3d12f17`, tree identical to the verified feature tree), verified (below) and pushed as a fast-forward
(`53568e1e..e3d12f17`, ls-remote equal). No force push.

On the merged commit (`research/gpu-phase12/results/final-main/`): `verify-acceptance.sh --rebuild --device` VERIFIED;
record-in-force tests 60/60; the live official gate open for the legacy pilot domain (18/18), five books with
N/emergency's policy fixed (28/28) and four books searchable (28/28); `research-preflight` of `research/gpu-phase12`
PASS.

### 5.4 Trial merge into the research branch (isolated)

`git merge-tree --write-tree research/multi-security-d1-pool main` (no checkout, no ref changed; the research branch
stays `e96ec5ca`): **clean, 0 conflicts** (merged tree `0cf17b36`). It would bring Phase 11, the N/emergency integration
and Phase 12 into that branch (2,628 files, mostly `research/gpu-phase11/` and `research/gpu-phase12/` evidence) and
changes **no file of `research/multi-security-d1-pool/`**. Not performed: merging into the research branch is not
authorized; its owner merges `main` when its next assignment is authorized (`docs/gpu/D1_POOLS.md` §4). Output:
`results/final-main/trial-merge-research-branch.txt`.

## 6. Supported and unsupported

`CAPABILITY_MATRIX.md` (this directory) and `docs/gpu/FEATURE_MATRIX.md`. In short: 1–5 distinct D1 books on one session
calendar, every Phase 11 D1 option and per-book emergency OFF / fixed / searchable, accepted; six or more books, Growth
inside a D1-only pool, whole shares with a policy, a policy on a disabled book, malformed topologies, refused before
evaluation.

## 7. Future research adoption

`docs/gpu/D1_POOLS.md` §4 (verified example: five books with fixed and searchable phenotypes, N/emergency's policy FIXED
on one book, searchable and narrowed policies on others, OFF books; four books with everything searchable) and §6 (the
illustrative MSD1 adapter, `docs/gpu/examples/msd1-pool-adapter.example.ts`, verified on a synthetic door). Merging `main`
into a research branch activates nothing in a frozen study: a study adopts the topology, its domain hash and the record
through its own protocol or amendment, passes `npm run research-preflight`, and needs the user's authorization before any
official optimization. Remaining study-specific work for MSD1: its brief and protocol (topology, tie order, options, which
books are fixed or searchable, budget), its own pinned pool doors, its selection and qualification rules.

## 8. Storage and cleanup

| Item | Value |
|---|---|
| Free space at the start | 155 GiB after the worktree and its environment (7.8 GiB) |
| Peak footprint of this task | about 53 GiB: the worktree 51 GiB (the campaign's job archives 24 GiB, restored copies of the sealed Assignment 2/3 archives 10 GiB, pool doors and datasets 4.7 GiB, working caches) plus the preserved bundles 1.7 GiB; lowest free space observed 111 GiB, never near the 40 GiB floor |
| Preserved (lossless, outside every checkout) | `~/.local/share/margin-trading-gpu/evidence/gpu-phase12/`: `gpu-phase12-jobs.tar.zst` (the campaign's `cache/jobs`, sha256 `56c7dc3b2cdcc524…`) and `gpu-phase12-raw-large.tar.zst` (the jobs' raw JSONL, `6c27205d629d70fc…`): 482 files, 27,567,411,986 bytes → 1,804,454,287 bytes (zstd -9); every member streamed back out of the bundles and hashed equal to the source (`RESTORE-CHECK.txt`, `FILES.sha256`); the binary `gb12` (`0b5828e7…`, 0555); all read-only. Procedure: `scripts/preserve-archives.sh` |
| In git | every evidence file the record hashes (65), the gate outputs, logs (force-added), superseded attempts, post-record and final-main checks |
| Removed with the temporary worktree (created by this task, regenerable) | the restored copies of the sealed archives (the originals stay compressed in the user's checkout, untouched), the pool doors and datasets and every `.gb2ds` / `.gb3ds` export (write-once exports of pinned canonical data), the sustained / overlap / anchors / pre-check / smoke / bench working directories, the worktree's dataset cache, `node_modules` copies, and the test binaries `gb12-dev`, `gb12-perturbed`, `gb12-stale`, `gb12-wip` (rebuilt by the tools that use them) |
| Untouched | the user's checkout and its untracked folders, the shared canonical data, the Strategy Lab release worktrees and live state, every earlier job cache, acceptance pin and handoff |
| Final | no extra checkout folder; free space after the removal is recorded in `WORK_RECOVERY.md` |

Rebuild: `RUN_COMMANDS.md` (tested in a fresh blob-less clone of `origin/main` from GitHub: `verify-acceptance.sh
--rebuild --device` VERIFIED, and the build command it prints produced gb12 = `0b5828e7…` byte for byte;
`research/gpu-phase12/results/final-main/fresh-clone-verify.txt`).

The handoff ZIP (`~/Downloads/gpu-phase12-d1-pools-handoff.zip`) holds this directory, the study, the changed sources and
tools, the source diff and the pin; its size and sha256 are in `WORK_RECOVERY.md` (written after its fresh-extraction
check). No Strategy Lab deployment was needed: no file of the application or its evaluator changed behaviour (E7, E9).
