# Capability matrix — the per-D1-book emergency principal-loss protection

The capability is OFF unless a study, a task or an evaluation item declares it. "GPU" means implemented on the official
evaluator with bit-identical parity evidence in GPU Phase 11 (`research/gpu-phase11/`).

## Paths

| Path | Status | Enforcement | Evidence |
|---|---|---|---|
| CPU reference (authoritative TypeScript) | **supported**: `src/d1-emergency/evaluate.ts` (RC 2's pooled runner with the sealed `runD1BookEmergency` per ON book; OFF calls the existing functions) | `requireEmergencySupport` before any data are read; `canonicalEmergency` fail closed | `src/d1-emergency/tests/evaluate.test.ts` (OFF identity, independence, the sealed study's own assembly, records, virtual activation, no funding inside a restriction, diagnostics) |
| Official GPU evaluator (`openOfficialGpuSession` → `GpuPool` → `EvalLab`) | **supported** with capability `F_D1_EMERGENCY` (bit 40, protocol v5) | the encoder refuses malformed / unsupported tasks; the pool withholds a batch whose emergency counters do not match its request (`emergency-output-mismatch`); the Lab validates every delivered record (`|em1:` keys need exactly their books' counters); the gate's capability check and emergency parity subjects | gates A1, R4, A4-EM, Q2, EM1, EM2, A5, A6, E3, E4 of `research/gpu-phase11/` |
| Optimizer genome (common machinery) | **supported, opt-in**: per book off / fixed / search (`src/d1-emergency/domain.ts`); no existing genome, phenotype or protocol includes it | domain validation (inside the supported domain, never wider); canonical genes; `withEmergencyDomain` derives the reachable capability by encoding | `src/d1-emergency/tests/domain.test.ts`; the emergency mini-optimization (A4-EM) |
| N/emergency's overlay object (Strategy Lab, `npm run manual-eval`) | **unchanged** CPU path; identity `gep1-8776bac1b9faf51a`; the overlay object is never an official task (`refuseGpuEvaluation`) | the overlay's own guards (unchanged semantics; its capability text now names the generic path) | `src/gdx-emergency-overlay/tests/` (18/18); gate EM1: production replay = generic CPU = GPU at the pinned endpoints |
| Legacy CPU runners, frozen studies | **unaffected** | — | sealed replays A3; integrity E10 |

## Topologies and options

| Item | Status |
|---|---|
| D1 books | the two engine slots of the accepted topology, `D1:GDX` and `D1:VGT`, each OFF / fixed / searchable, heterogeneous policies, independent state |
| Symbols | any symbol per slot through the study's door (the multi-security pattern) |
| Pools of 3+ D1 books | **not available**: the accepted GPU topology has two D1 slots and two Growth slots; an N-slot pool is separate GPU-topology engineering with its own acceptance |
| Growth books | outside the capability; on or off beside it; never blocked by a restriction |
| RC 2 controls | protective stop (next-session, entry-day), hold (legacy, disabled, adaptive), decline gate: supported |
| Options | friction stresses (costs, interest, next-open stops, stop slippage), native arming, funding start, blackouts, period boundaries, tie order, Growth first, enabled books, detail records, the risk envelope: supported |
| Whole shares | **refused** (funded lot ≠ the virtual $100,000 position the policy measures) |
| Policy on a disabled D1 book or on a Growth book | **refused** |
| Swing / breakeven D1 modes, record marks, lifecycles, shadow eligibility | refused as before (outside the domain) |

## Policy domain (initial supported domain = the sealed study's grid; exact integers)

| Parameter | Domain | Genome |
|---|---|---|
| Enabled | OFF / ON | `on` gene only when `allowOff`; OFF = book absent from the configuration |
| Threshold `tBps` | 700…1000 bps, step 25 | ordinal `t` |
| Family | NONE (exit only), STAB, REC, AND, OR | categorical `family` (when > 1 declared) |
| Stability `n` (STAB, AND, OR) | 1…10 sessions | ordinal `n`, canonical 0 when inactive |
| Recovery `rBps` (REC, AND, OR) | 100…800 bps, step 50 | ordinal `r`, canonical 0 when inactive |
