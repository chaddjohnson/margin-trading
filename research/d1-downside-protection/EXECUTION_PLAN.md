# EXECUTION_PLAN — proposed staged execution, budgets and resources (for review; nothing launched)

Companion of OPTIMIZATION_PROTOCOL_PROPOSED.md. Every number marked *measured* comes from a recorded file; the rest are
planning estimates with their basis stated.

## 1. Readiness gates (in order; each a separate authorization point)

| Gate | What | Status at the end of Assignment 1 |
|---|---|---|
| G1 | User review of this assignment: candidate catalog (U1), pruning (U2–U5), the screening interpretation (AD3), the protocol proposal | pending |
| G2 | **RC 3 CUDA port** in `src/gpu-backend/` (gb.h / layout / encode / batch / domain / gb_d1.cuh / server capability bits), CPU/GPU parity on RC 3 (the screening design, random genomes, adversarial fixtures), sanitizer, negative and tamper tests, the fixed-seed mini-optimization (both backends, interrupted/resumed), sealed-job replays; a **new ACCEPTED acceptance record** (checklist §2, full cycle) | **port done** on a development binary (reproducible build `e515a865…`; 20,125 candidates bit-identical incl. the screening design, random genomes on D19/D24, detail and risk records, six adversarial fixture doors; perturbed-kernel negative detected); **the acceptance campaign and record are NOT done** — next assignment (ENGINEERING_VERIFICATION.md §5) |
| G3 | Merge decision: RC 3 + the new acceptance into `main` (or a long-lived campaign branch) — the user's | pending |
| G4 | Campaign protocol freeze from the proposal (after any edits), adoption manifest (optimization, gpu-required), preflight PASS, the D1-risk objective's GPU delivery (§4) | pending |
| G5 | Pilot: throughput per track shape on D19/D24, resource contract, interruption tests (graceful, unit kill, worker kill, GPU server kill) with identical resumption | pending |
| G6 | Folds C19 → C21 → C23, then C24 (independent), then C24 informed; seal each fold before its slice | pending |
| G7 | Qualification, selection, freeze of the retained catalog and the validation plan (committed) | pending |
| G8 | Validation (frozen), then the full-history / post-validation evaluation of the catalog at one pinned vintage | pending |

## 2. Budgets (base; per track; requested evaluations at the caps)

Basis: P5-NS's schedule and caps (broad 90,000; refinement 174,000; informed 171,000 requested evaluations per lane;
qualification ≈ 655 per member) and its executed means (Track F ≈ 31,700 requested per broad lane). Strata per track
(OPTIMIZATION_PROTOCOL_PROPOSED.md §2): T0 3, T1 9, T3 3, T4 3, T5 9, T6 3, T7 6 — 36 strata.

| Stage (per stratum) | Lanes | Cap per lane | Requested at cap |
|---|---:|---:|---:|
| Independent broad C19 / C21 / C23 (R = 2 each) | 6 | 90,000 | 540,000 |
| Independent broad C24 (R = 4) | 4 | 90,000 | 360,000 |
| Refinement C19 / C21 / C23 (1 each) + C24 (2) | 5 | 174,000 | 870,000 |
| Informed C24 (R = 2) | 2 | 171,000 | 342,000 |
| Qualification (3 shortlisted per lane) | — | 655 per member | ≈ 33,000 |
| **Per stratum** | 17 | | **≈ 2.15 M** |

| Track | Strata | Base cap (requested) | Expected (P5-NS executed ≈ 45% of caps) |
|---|---:|---:|---:|
| T0 (matched control) | 3 (+ mirrors of every extension) | 6.4 M | 2.9 M |
| T1 | 9 | 19.3 M | 8.7 M |
| T3 | 3 | 6.4 M | 2.9 M |
| T4 | 3 | 6.4 M | 2.9 M |
| T5 | 9 | 19.3 M | 8.7 M |
| T6 | 3 | 6.4 M | 2.9 M |
| T7 | 6 | 12.9 M | 5.8 M |
| **Total base** | 36 | **≈ 77 M** | **≈ 35 M** |
| Escalation cap (§6 of the proposal: +100% per track, mirrored in T0) | | ≈ +77 M | |

Distinct effective genomes: each broad lane proposes ≈ 512 (screen) + 2 × 256 (islands) + refinement moves; P5-NS executed
2.96 M distinct proposals for 44.6 M requested evaluations (≈ 15 neighbours and repeats per proposal); this plan expects
≈ 2.3–2.6 M distinct proposals at base. Inactive genes are canonicalized and evaluations deduplicated by the archive key
(identity + door + options + code digest), so a duplicate costs a cache hit, not a GPU evaluation.

## 3. Throughput, time, memory and disk

- **Accepted-binary GPU throughput, measured:** §3a.
- **RC 3 overhead (estimate until the port exists):** the CPU reference costs the same per evaluation with or without
  RC 3 (≈ 0.55 s per full replay with ledgers on one core in the screening; the per-minute work added is one comparison per
  completed minute while a position is open and per minute while a restriction is armed); the CUDA port is expected within
  ±10% of the existing D1 kernel cost, to be measured at G2/G5.
- **Time:** base ≈ 35 M requested (expected) ÷ ≈ 1,200/s ≈ 8 GPU hours; caps 77 M ≈ 18 h; with escalation ≈ 36 h. Two concurrent jobs (Mode A, docs/gpu/README.md §4a) add ≈ 25% aggregate throughput.
- **Memory:** ≈ 5 GB RAM per job (host path with 8 workers; Phase 3: 4.8 GiB peak), two jobs ≈ 10–12 GB inside the slice
  (MemoryHigh 44G / MemoryMax 48G / swap 0); VRAM ≈ 6 GiB per job at 8,192 on D19 + 3 GiB headroom (admission check
  `tools/gpu-phase4/admit.ts`), the desktop ≈ 1.2 GB.
- **Disk (measured basis: P5-NS's 29 job archives = 196.0 GB for 44.6 M requested ≈ 4.4 KB per evaluation):** 35 M expected
  ≈ 150 GB uncompressed, 77 M ≈ 340 GB — **more than the 310 GB free at 2026-11-30**. Retention plan: (i) compress each job's
  `archive.sqlite` with zstd as soon as its stage is sealed (the 2026-11-21 cleanup's procedure; archives kept, never
  deleted; sha256 manifest), keeping at most the two running jobs uncompressed (peak ≈ 30 GB); (ii) the separately pending
  ≈ 326 GiB storage-cleanup package (branch `cleanup/storage-2026-11-30`) needs the user's approval and is not assumed;
  (iii) a resource guard stops dispatch at 40 GB free disk. Sealed archives of earlier studies are never touched.

### 3a. Measured accepted-GPU throughput (2026-11-30, non-official benchmark, `tools/d1-downside-protection/gpu-throughput.ts`)

Accepted binary `research/gpu-phase9/build/gb9` (sha256 `36dcc251…`), RTX 5090 `GPU-ae5f222c…`; T0-shaped random genomes
(Study 8 D1 box, RC 1/RC 2 families A–D, gate, activation; N/original's Growth·VGT frozen); batch 8,192; 8 host workers;
batches submitted one after another (no pipelining, no optimizer latency); `results/throughput/gpu-D24.json`, `gpu-D19.json`.

| Door | Compact records | With the risk-envelope inputs | VRAM in use (incl. desktop ≈ 1.2 GB) |
|---|---:|---:|---:|
| D24 (2016–2024) | **1,541 evaluations/s** | 1,372/s | 6.7 GB |
| D19 (2016–2019) | **3,462/s** | 2,833/s | 6.3 GB |

A real search is latency-bound by its lanes (P5-NS executed ≈ 1,300–1,460 requested evaluations/s over whole folds, with
D24 at ≈ 1,140/s at 128 lanes). Planning rate for this campaign: **≈ 1,200 requested evaluations/s** on average over all
folds (two concurrent jobs ≈ +25%). Base expected 35 M ≈ 8 GPU hours; base caps 77 M ≈ 18 h; with the escalation cap
≈ 36 h. RC 3 adds per-minute work only while a position is open or a restriction is armed; its device cost is measured at
G2/G5 before the budgets are frozen.

## 4. Engineering still needed before G4

- RC 3 in the official path: the CUDA port (G2), `encode.ts` / `domain.ts` coverage of every RC 3 structure the genome can
  reach (no feature silently removed), the D1-risk objective (worst D1 trade principal loss, liquidation) delivered per
  evaluation — the existing `risk: true` envelope already computes trade principal loss for all lots; a D1-only variant
  needs a small host-path change (part of G2's acceptance).
- A campaign runner (new `src/<campaign>/` through `officialRunner.ts`, `openJob`, `openOfficialGpuSession`) reusing
  P5-NS's lane machinery (`src/vg-l0-n-successor/`) with the T-tracks' strata; outcome joins through
  `src/research-outcome/identityJoin.ts` (fail closed) and a pre-freeze test of the outcome code on sealed-form records.

## 5. Commands (proposed; the runner does not exist yet)

```bash
# G2 (next assignment): build and verify a development GPU binary with the RC 3 port
D=$(node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest)
tools/gpu-backend/build.sh research/<acceptance-study>/build/<bin> "$D"
# G4: preflight of the campaign study
npm run research-preflight -- --study research/<campaign>
# G6: one fold of one track as a contained official job (two at most at once)
tools/d1-downside-protection/launch.sh <unit> <abs log> -- /usr/bin/env GPU_POLICY_PURPOSE=official-optimization \
  <abs node> --no-maglev --experimental-transform-types src/gpu-backend/officialRunner.ts research/<campaign> <runner> --track T1 --cutoff C19
```

## 6. Recovery

Every job is an `openJob` namespace (identity, records, archive, checkpoint, lock); an interrupted job resumes with
`--resume` after passing the official gate again; folds and selections are sealed write-once and committed before the next
stage opens; the campaign's RESEARCH_RECOVERY.md records each job's state.
