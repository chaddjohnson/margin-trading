# GPU Phase 12 — capacity and architecture decision (recorded before the acceptance protocol is frozen)

Decision rule: `DESIGN.md` §5 (committed `5882fb9d` before any edit). Engineering evidence only (non-official, purposes
`benchmark` / `parity-test`); nothing here selects or tunes a strategy. Raw records:
`docs/integrations/2026-12-04-gpu-d1-pools/evidence/{bench,engineering,baseline}/`.

## Decision

1. **Accepted maximum: FIVE D1 books** in one shared-capital pool (sizes 1–5 on the pool path). None of the four
   exclusion criteria holds at five (table below): no correctness defect (every engineering parity run identical), no
   resource failure (peak VRAM 7.4 GiB at 8,192 candidates of five books; registers 255 / stack 48 B for the D1 kernel and
   166 / 1,424 B for the pool kernel, no local-memory spills), five-book throughput is **91 % of four-book**
   (1,385 vs 1,515 evaluations/s; book-evaluations/s **rise** to 6,923/s), and no duplication (one D1 book function, one
   allocator template).
2. **Architecture: the BOUNDED kernel** — one instantiation of the shared template at five slots serves every size. The
   per-size specialization of the same template (build flag `GB_POOL_SPECIALIZED`, commit `4624daac`, removed afterwards)
   was at most **+8.3 % end to end (N = 1)**, +3–4 % at N = 2–3, ≤ 1.5 % at N = 4 and ±0.3 % at N = 5: below the
   predeclared 10 % threshold. One instantiation is the simpler artefact to accept and maintain.
3. **Legacy path preserved**: before/after on identical workloads (same tool and seeds; gb11 + Phase 11 host path vs the
   refactored kernels + v6 host path): −1.3 % … +0.3 % end to end, device kernel time +0.6–0.8 % — below the 5 %
   investigation flag and within run-to-run variance (wall relative range 0.5–3.3 %). `growthKernel` SASS is byte-identical to
   gb11; `d1Kernel` (now a wrapper of the shared `d1Book`) keeps 255 registers and 48 B of stack (+48 instructions,
   +0.5 %); `poolKernel` 154 registers (gb11: 155), the same 1,360 B stack.

## Evidence

### Pool path by size (real pinned D24 doors: the first N of GDX, VGT, COPX, ITB, IYT; 8,192 candidates × 3 after warm-up; 8 host workers)

| Size / emergency | Eval/s (bounded) | Book-eval/s | D1 kernel ms | Device total ms | Wall rel. range | Peak VRAM MiB | Eval/s (specialized) | Specialized gain |
|---|---|---|---|---|---|---|---|---|
| 1/off | 2,408 | 2,408 | 1,274 | 2,813 | 0.032 | 6,816 | 2,607 | +8.3 % |
| 1/all | 2,202 | 2,202 | 1,629 | 3,151 | 0.040 | 6,816 | 2,362 | +7.3 % |
| 1/mixed | 2,136 | 2,136 | 1,779 | 3,266 | 0.008 | 6,816 | 2,305 | +7.9 % |
| 2/off | 2,165 | 4,331 | 1,300 | 3,078 | 0.030 | 6,980 | 2,260 | +4.4 % |
| 2/all | 1,963 | 3,926 | 1,662 | 3,477 | 0.012 | 6,980 | 2,041 | +4.0 % |
| 2/mixed | 1,931 | 3,861 | 1,780 | 3,604 | 0.015 | 6,980 | 1,991 | +3.1 % |
| 3/off | 1,790 | 5,370 | 1,344 | 3,814 | 0.018 | 7,128 | 1,838 | +2.7 % |
| 3/all | 1,630 | 4,890 | 1,722 | 4,215 | 0.019 | 7,128 | 1,688 | +3.6 % |
| 3/mixed | 1,600 | 4,800 | 1,823 | 4,260 | 0.029 | 7,128 | 1,669 | +4.3 % |
| 4/off | 1,515 | 6,061 | 1,466 | 4,577 | 0.010 | 7,342 | 1,526 | +0.7 % |
| 4/all | 1,370 | 5,482 | 1,889 | 5,053 | 0.013 | 7,342 | 1,390 | +1.5 % |
| 4/mixed | 1,394 | 5,575 | 1,965 | 5,100 | 0.021 | 7,342 | 1,395 | +0.1 % |
| **5/off** | **1,385** | **6,923** | 1,502 | 5,038 | 0.019 | 7,444 | 1,381 | −0.3 % |
| **5/all** | **1,271** | **6,355** | 1,906 | 5,468 | 0.016 | 7,444 | 1,269 | −0.2 % |
| **5/mixed** | **1,275** | **6,377** | 2,015 | 5,544 | 0.007 | 7,444 | 1,279 | +0.3 % |

Five vs four (bounded): 0.91 (OFF), 0.93 (all ON), 0.91 (mixed) of the evaluations/s; 1.14, 1.16, 1.14 of the
book-evaluations/s. The device time grows sub-linearly with books (the D1 kernel runs 5 × 8,192 threads in parallel; the
pool kernel's per-candidate timeline merge grows with the symbols).

### Correctness evidence available at the decision (engineering, scratch binary gb12-wip `38202a1a…`)

| Run | Result |
|---|---|
| `tools/gpu-phase12/smoke.ts --n 20` (legacy OFF/ON = CPU; pools N = 1–5 on synthetic doors, OFF/mixed/all × 4 option sets, detail, risk, series; 4-worker host path at N = 5) | 2,720 / 2,720 identical (11 refused by both engines) |
| `pool-parity.ts` real D19, five books (GDX, VGT, COPX, ITB, IYT), mixed policies, base / slip25 / all / enabled, detail + risk | 480 / 480 identical; determinism 4 × 120 identical |
| `pool-parity.ts` synthetic N = 5 / 4 / 3 (rotated tie order), next-open / periods / funding start | 3,600 / 3,600 identical; 3-book same-minute decision groups 533; open restrictions at the end 1,456 |
| `src/d1-pools/tests/pool.test.ts` | runPoolN = runPool bit for bit (legacy topology, every option); GDX/VGT pool = legacy D1-only path (books, replay, records, rc, em, risk inputs) |

### CPU reference throughput (the same five-book subjects; for the matched speedup, report-only)

| Size | One process (eval/s) | GPU (eval/s, OFF) | GPU / one CPU process |
|---|---|---|---|
| 1 | 36.0 | 2,408 | 67× |
| 2 | 26.8 | 2,165 | 81× |
| 3 | 19.7 | 1,790 | 91× |
| 4 | 12.5 | 1,515 | 122× |
| 5 | 11.1 | 1,385 | 125× |

The 12-process figure of this engineering run is not a clean evaluation throughput (each parity reference task runs the
pooled replay twice and hashes it); the final benchmark (P2) measures a dedicated evaluation-only CPU pool.

## What would have changed the decision

A five-book defect only fixable by a second D1 or allocator implementation, a VRAM or spill failure at the planned batch,
or five below 50 % of four's normalized throughput. None occurred; the assignment's preference (five) is met without
sacrificing any Phase 11 capability.
