# Test coverage map — brief §8 requirement → where it is verified

Gates are those of `tools/gpu-phase12/accept.ts` (PROTOCOL.md §6); their evidence is under `research/gpu-phase12/results/`.
The unit tests run in `npm test` (E8) and, for the policy, enforcement, layout, dataset, jobs, emergency and pool files,
again in P5. Engineering runs made before the freeze are diagnostics only (`evidence/engineering/`); none of them counts
as acceptance evidence.

## §8.1 Existing topology and sealed anchors

| Requirement | Unit / repository tests | GPU acceptance campaign |
|---|---|---|
| One- and two-book D1 and D1/Growth parity against Phase 11 on unchanged option sets, ordinary and emergency | `src/d1-emergency/tests/*` (Phase 11's, unchanged except the protocol number); `src/gpu-backend/tests/layout.test.ts` (legacy layouts byte-equal to `gb.h`) | A1: Phase 11's parity campaign rerun on the final binary (112 runs, 209,773 subjects, 0 mismatches, the emergency coverage checks included); D1 dataset identity; A2 finalists |
| Old-path identities, chronology, prices, costs, interest, records, marks, risk envelopes, qualification, ranking | `src/d1-pools/tests/pool.test.ts` "runPoolN on the legacy topology = runPool, bit for bit" | A1; R1–R3 and R4 (risk delivery, both qualification policies); A3 (three sealed search replays, with and without the risk envelope); A4, A4-EM (mini-optimizations); Q1, Q2 |
| No behavioural drift from the shared-helper refactor | the same tests | A1 to A6 on the refactored kernels; `growthKernel` SASS byte-identical to gb11 (`evidence/bench/resource-usage-*.txt`, CAPACITY_DECISION.md) |
| N/original and N/emergency anchors at 2024-12-31, 2026-10-30 and 2026-12-01: totals, marked drawdown, 46 funded lots (44 unchanged, lots 40 and 45 altered), virtual and funded emergency events, restriction chronology | `src/gdx-emergency-overlay/tests/` (unchanged) | EM1: production overlay = generic CPU = GPU, against the brief's figures |
| New L0 and the other sealed benchmarks; Strategy Lab and manual evaluation unchanged | Strategy Lab Vitest and Playwright; no UI file changed | E7 (every catalog candidate = its sealed records); E9; E10 (tracked research files, 34 study preflights, sealed-file modes) |
| The expanded path at the overlapping sizes equals the CPU and the legacy GPU | `pool.test.ts` "overlap: a GDX/VGT pool door = the legacy D1-only path" | PO: D19 and D24, sizes 1–2 (GDX, VGT, GDX+VGT), emergency OFF, mixed and both, base and next-open with slippage: pool GPU = legacy GPU = CPU |

## §8.2 Expanded topology (sizes 3–5; sizes 1–2 on the pool path too)

| Requirement | Unit tests | Campaign |
|---|---|---|
| Every size, every slot, real distinct symbols and synthetic adversarial doors | `pool.test.ts` "N = 3…5: one funded slot …" | PA: 139 runs, 118,336 evaluations (118,144 unique seeded candidates), 0 mismatches; sizes 1–5; synthetic dense, sparse and boundary doors and real D19, D21, D23 and D24 with sizes 3–5; every slot of the five-book pools funded, with funded and virtual emergency exits |
| Every emergency family; active and inactive combinations; fixed and searchable policies; mixed D1 controls | `genome.test.ts` (inactive genes canonical, fixed books unchanged, OFF books carry no gene) | PA coverage checks (every family with exits; every restricting family with activations, releases and refused sessions; NONE never restricts); PM (searchable, narrowed and fixed phenotypes; OFF, fixed and searchable policies per book) |
| Simultaneous signals (three or more at one instant), tie precedence, exits and freed-slot entries, allocator refusal, at most one funded position | `pool.test.ts` "one funded slot …" | PA: three or more books deciding at one instant; slot, blackout and funding-start refusals; book orders door, reverse and rotate; tie orders default, reverse and rotate |
| Unfunded virtual exits, several virtual emergencies in one session, independent lows, counters and release dates, a restricted book competing with eligible ones, no leakage across books | `pool.test.ts` "a policy on one book never changes another book" | PA coverage checks (several virtual emergencies in one session; a restricted book while another is funded; restrictions open at the door end) |
| Inclusive threshold at, one ulp above and one ulp below the stop level; entry-session protection; incumbent-stop ties; maximum hold, adaptive extension and disabled hold; trailing stops; gaps and next-open fills; slippage and costs; session-close release and next-session eligibility; consecutive lows and reset; AND, OR and NONE; restriction open at the end | — | PB pool census (sizes 3–5, all 12 book slots: 0 bad, 0 triggers one ulp above, ≥ 100 exact-level fills, ≥ 50 above-level holds); EM2 legacy census; PA (every exit-reason class with its gap variant; entry-session exits; incumbent-stop ties; option sets nextopen, slip25, cost0/10/20, rate14, all) |
| Gaps, sparse bars, early closes, corporate actions, causal chronology; different symbol streams, funding starts, blackouts, windows, economic stresses | `pool.test.ts`; `poolDataset.test.ts` (the v3 payload is the v2 per-symbol payload) | PA (sparse and boundary doors; option sets fund, blackout, periods, native, whole, enabled); PD (pool dataset identity on four doors) |
| Complete event chronology, per-book counters, trade P&L, interest, costs, marks, drawdown peaks and troughs, D1 liquidation and marked risk metrics, banked-capital metrics; independent replay and reconciliation | `pool.test.ts` "reconciled records" | PA with `--detail --risk` (books, pooled replay, records and risk envelopes compared as canonical bit patterns; a mismatch is attributed to its first differing field); Q3; PM (risk envelope on every evaluation) |
| Repeatability across batch sizes, candidate order, host-worker counts, job concurrency and checkpoint/restart | — | PA determinism runs (14,304 identical); PM (w0 = w8; stop with exit 75 and resume; SIGKILL and resume; two pool jobs at once, five books on D19 and four on D21, each equal to its isolated reference) |

## §8.3 Fail-closed and engineering tests

| Requirement | Unit tests | Campaign |
|---|---|---|
| Sizes 6, 7 and above the maximum; duplicate or unknown symbols; invalid book mappings; bad tie orders; malformed layouts and record versions | `genome.test.ts` "topology: … every malformed shape refused", "candidate: validation …"; `pool.test.ts` "refusals …" | E3 pool group (45 cases, the official gate included) |
| Old server with a new client; unknown bits, statuses or reason codes; emergency on a disabled book; whole shares with a policy; a domain that can reach an unsupported configuration | the same tests; `gpu-interface.test.ts` | E3 (the accepted Phase 11 server given a v6 pool batch; an unknown batch kind; wrong dataset kinds; an unknown capability bit; records without or beyond the pool capability) |
| Device receipts, cache and archive identity, stale acceptance, source / record / binary / data tamper, invalid resume, interrupted batches, worker or server failure; no CPU fallback | `hostPipeline.test.ts`, `enforcement.test.ts`, `jobs.test.ts`, `policy.test.ts` | E3 (job, runtime and risk-delivery groups); E4 (31 tamper cases, T28–T31 for pools, with the out-of-band pin); A6 (official CPU-scored evaluations 0) |
| memcheck with leak check, racecheck, initcheck and synccheck: zero errors | — | A5: both the legacy batch and a five-book pool batch (mixed policies, detail, risk, a disabled book, blackouts, periods) |
| Negative and tamper suites rerun on the final pins after any amendment | — | E3 and E4 reran after A3 (the generator is in the policy pin set); `AMENDMENTS.md` A3 |
| No record can bless an unsupported topology | `acceptance.ts` `poolCapabilityProblem` | E4 T31; E3 (records without or beyond the pool capability) |
| Fixed-seed mini-optimizations: exact CPU/GPU outcomes, selection, qualification, ordering, checkpoint and resume, on the legacy and expanded topologies, with mixed search, fixed policies and OFF controls | — | A4 (nine), A4-EM (five), PM (seven), Q1–Q3 |
| Sealed optimizer replays, sustained reliability and full suites | — | A3; A6 (p0 legacy and p1 five-book pool, concurrently, about 32 min each); E7–E10 |

Amendments A1 (the pool reference worker's detail flag), A2 (the pool reliability tool's handling of candidates both
engines refuse under the stop-slippage stress) and A3 (the generator's P5 run serially) are in
`research/gpu-phase12/AMENDMENTS.md`. Every failed attempt is preserved under `research/gpu-phase12/results/superseded/`.
