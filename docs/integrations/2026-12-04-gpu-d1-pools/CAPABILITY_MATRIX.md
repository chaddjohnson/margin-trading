# Capability matrix — GPU Phase 12 (D1-only pools of up to five books; the legacy topology preserved)

Status legend: **accepted** = in the record's capability, GPU = CPU bit for bit in the named gates; **refused** = an
explicit refusal before evaluation (CPU validator, encoder, server admission or official gate; negative suite E3);
**n/a** = outside the evaluator's domain. Gate names are `tools/gpu-phase12/accept.ts`'s (PROTOCOL.md §6).

## Topologies

| Topology | Sizes | Emergency per book | Status | Evidence |
|---|---|---|---|---|
| Legacy: D1·GDX + D1·VGT + Growth·GDX + Growth·VGT (Priority 3's pool, RC 2, Growth 1.4.0) | 2 D1 + 2 Growth slots | OFF / fixed / searchable on each D1 book (Phase 11) | **accepted** (preserved) | A1, A2, R1–R4, A3, A4, A4-EM, Q1, Q2, EM1, EM2, A5, A6 p0, P2 legacy |
| D1-only pool, protocol v6 kind 1 | **1, 2, 3, 4, 5** books, any distinct symbols on one calendar, explicit book and tie order | OFF / fixed / searchable on each book independently, heterogeneous | **accepted** (`poolCapability.maxBooks` 5, `sizes` [1…5], `emergency` [off, fixed, search]) | PA, PB, PD, PO, PM, Q3, A5 (pool batch), A6 p1, E3 pool group, E4 T28–T31, P2 pool |
| D1-only pool of 6 or more books | — | — | **refused** (topology validator, `GB_MAX_POOL_BOOKS`, record capability, official gate) | E3 pool group (sizes 6, 7) |
| Growth books inside a D1-only pool | — | — | n/a (the legacy topology carries Growth) | — |

## Per-book features on the pool path (each book independently)

| Feature | Status | Evidence |
|---|---|---|
| Assignment 3's D1 structures (families A–D, decline gate, activation next-session / entry-day) with RC 2 controls (protective stop, hold legacy / disabled / adaptive) | accepted | PA (every family's exits; maximum hold, trailing, protective with gaps, buffer) |
| Fixed phenotype vs searchable book in one domain | accepted | PM (mixed and fixed domains) |
| Emergency stop (inclusive level, entry-session protection, incumbent tie label, gaps, next-open, slippage) | accepted | PA, PB (one-ulp census: at / below trigger, above never) |
| Restriction families NONE, STAB, REC, AND, OR (activation, refused sessions, releases, open at the door end) | accepted | PA coverage checks |
| A disabled book (never run or funded) | accepted | PA (`enabled` option set), A6 p1 (disabled-book mix) |
| A policy on a disabled book; whole shares with any policy; a malformed policy | refused | E3 |

## Pool-level options

| Option | Status | Evidence |
|---|---|---|
| Costs 0 / 10 / 20 bps, interest 14 %, next-open stops, stop slippage 25 bps | accepted | PA option sets cost0, cost10, cost20, rate14, nextopen, slip25, all |
| Native arming, funding start, blackouts, period boundaries | accepted | PA native, fund, blackout, periods |
| Whole shares (without policies) | accepted | PA whole |
| Explicit tie order differing from the book order; book order differing from the door's symbol order | accepted | PA (tie default / reverse / rotate; books door / reverse / rotate) |
| Detail records (funding log, series) and the risk envelope (`risk: true`) | accepted | PA (`--detail --risk`), PM (risk envelope on every evaluation), Q3 |

## Host path and enforcement

| Item | Status | Evidence |
|---|---|---|
| Serial (0 host workers) and parallel host path; batch sizes; candidate order; restarted server | accepted | PA determinism runs; PM w0 = w8 |
| Checkpoint / graceful stop / SIGKILL + resume; two jobs at once (five- and four-book) | accepted | PM comparisons |
| Official gate for pool doors (record capability, server slots, v3 dataset, precommitted pool parity subjects) | accepted | E3, E4 (gate-pool probe, T28, T31); post-record live gate (3, 4, 5 books; fixed and searchable policies) |
| The accepted Phase 11 server (protocol v5) given a v6 pool batch; an unknown batch kind; a pool batch on a v2 dataset or a legacy batch on a v3 dataset; an unknown capability bit; the pool bit on a legacy candidate; 6-book, duplicated-slot, out-of-dataset, non-permutation or present/enabled-inconsistent pool candidates; decoded results that lost or gained emergency counters; a delivered record with another identity; a job resumed with another topology | refused | E3 pool group (45 cases) |
| A record without `poolCapability` (every earlier record) | refuses every pool run | E4 T31; `poolCapabilityProblem` |
