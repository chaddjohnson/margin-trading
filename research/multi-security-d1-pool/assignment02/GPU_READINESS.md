# MSD1-A02 — GPU Phase 12 readiness for the multi-security study

**Verdict: the accepted Phase 12 infrastructure is applicable to MSD1 without any engineering. No semantic difference was
found.** MSD1 has **not** adopted it. Adoption is the draft amendment `amendment/AMENDMENT_A03_DRAFT.md`, which needs the
user's authorization. Until then no official gate is opened for any MSD1 candidate: this assignment opened none, ran no
GPU job and evaluated no candidate on the GPU. Nothing here is a performance campaign; throughput figures are Phase 12's
own measurements.

## 1. The record in force on the merged branch (verified, not trusted)

| Claim (brief §1.3) | Verified by | Result |
|---|---|---|
| `main` = `b047017c`; merge `e3d12f17` of `feature/gpu-d1-pools-5` `9e7dbc9b` | `git fetch` (2026-12-05) and `git rev-parse` | `origin/main` = `b047017c`. `e3d12f17` has parents `53568e1e` (Phase 11 main) and `9e7dbc9b`, and is an ancestor of the study HEAD. |
| Record sha256 `16ca0f29…` | `sha256sum config/gpu-backend/acceptance.json` | equal. ACCEPTED 2026-12-04T23:33:06Z by `research/gpu-phase12`; supersedes Phase 11 `475b224d…`; source commit `7ab3df15` (an ancestor of HEAD). |
| Out-of-band pin | `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json` | byte-identical to the record |
| 70 gates, 65 evidence files | `research/gpu-phase12/results/logs/record/accept.log.txt`; the record's `evidence` | 70 `PASS` lines, 0 `FAIL`; 65 evidence entries, all `pass: true`, all intact (verifier) |
| Binary, rebuild, device | `tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f29… --binary research/gpu-phase12/build/gb12 --rebuild --device` | First run: VERIFIED with the binary SKIPPED (not built here). gb12 was then built locally with `tools/gpu-backend/build.sh research/gpu-phase12/build/gb12 0c4bb8de…` (the command the verifier prints) to `0b5828e7…`, equal to the record and to the preserved copy in `~/.local/share/margin-trading-gpu/evidence/gpu-phase12/gb12`. Second run: **VERIFIED, 19/19 PASS**, including the reproducible rebuild and device `GPU-ae5f222c…` (RTX 5090). Logs: `evidence/phase12/`. |
| Pool capability: sizes 1–5 | record `poolCapability` | `{ maxBooks: 5, sizes: [1,2,3,4,5], emergency: [off, fixed, search], protocol v6, dataset v3 }`. `poolCapabilityProblem` accepts 1–5 and refuses 0, 6 and 7 (`results/gpu-readiness/readiness.json`). |
| 2,018 tests, 0 failures | full `npm test` on the merged study branch | see `VERIFY.md` §5 (this branch adds the A02 tests) |
| Study preflight | `npm run research-preflight -- --study research/multi-security-d1-pool` | PASS (standard 5.0.0; acceptance ACCEPTED, `0b5828e7…`, device `GPU-ae5f222c…`). This only says A01's frozen manifest is valid. **Merging `main` did not adopt Phase 12 for MSD1**: A01's adoption still names Phase 9 as the backend of its own (complete) official runs. |

No newer record supersedes Phase 12: `origin/main` = `b047017c` and the record in force is `16ca0f29…`.

## 2. Applicability to MSD1 (checked on MSD1's own data and candidates)

| Item | Evidence | Result |
|---|---|---|
| CPU oracle and mapping: legacy VGT-named slot → `D1:<SYM>` | `tools/multi-security-d1-pool/a02/baseline.ts` → `results/baseline/baseline.json` | For all 21 frozen candidates, the one-book Phase 12 pool (`d1['D1:<SYM>'] = cfg.d1.VGT`, `controls['D1:<SYM>'] = cfg.controls.books['D1:VGT']`, emergency OFF) reproduces the legacy replay's funded lots and virtual trades field for field. It matches the sealed GPU centre (net, DD, lots) and the sealed envelope (BD/PL on both bases, relative 1e-9), and is deterministic. **21/21.** |
| Legacy regression on the merged code | the same tool | The legacy path still reproduces A01's sealed `trades/` and `signals/` exports **byte for byte** (21/21) |
| Session calendar, session times and close times | `baseline.json calendarCheck` | Identical for all seven D24 doors (2,264 sessions; dates, open and close instants), so `poolDoorOf` accepts any 1–5 of them. Nothing is aligned or mutated. |
| Door identity | `tools/multi-security-d1-pool/a02/manifest.ts` door proof | `openPinnedPoolDoor` on a five-book D24 spec (COPX+DE+DIS+GDX+ITB) gives the same `poolDoorPin` and identical bar/session arrays as the manifest's construction from A01's verified doors. Phase 12's `POOL_DOOR_PINS.json` equals MSD1's `DOOR_PINS.json` for all 7 symbols × 4 doors. |
| Tie order | `results/complementarity/emulator-verification.json` | The CPU reference allocator's funding decisions equal the trace emulator's in 28/28 predeclared pools, including reversed tie orders. With the frozen primaries no exact decision tie occurs, so the tie order never changes a pair's outcome (21/21 pairs). |
| Phenotype grid limits | `src/d1-pools/config.ts` `MAX_L = 300` | The largest frozen `tickWindowSize` is 244 (GDX A1), so every frozen candidate is inside the evaluator's reference-high table |
| Risk and detail fields | baseline envelopes; the detail-mode funding log | available and equal to the sealed figures |
| Whole shares with emergency | `amendment/A03-emergency-masks.csv` | refused for all 1,596 mask domains with a policy, as documented. MSD1 uses fractional $100,000 lots (A01's sizing), so it is unaffected. |
| Capability coverage of the reachable domains | `results/gpu-readiness/readiness.json` | The A03 fixed OFF domains (2 and 5 books), a reversed tie order (`POOL_TIE_ORDER`), fixed emergency masks (`D1_EMERGENCY`) and an A05-shaped 5-book domain (D1 and emergency searchable, 110 genes) are all within the record's capability mask and the compiled `SUPPORTED` mask, at accepted sizes |
| Documented adapter example | `docs/gpu/examples/msd1-pool-adapter.example.ts --ref HEAD` | exit 0. It maps the five primaries, builds the fixed and searchable domain and checks the CPU fixture identity. Illustrative only (synthetic door). |
| Phase 12 parity coverage of MSD1's symbols | `research/gpu-phase12/results/parity/final/POOL-SUMMARY.json` | Real pinned doors D19–D24 cover every MSD1 symbol, including `D24:COPX+DE+DIS+ITB+IYT` (1,800 evaluations), with **0 mismatches** over 139 runs. A02 did not rerun it: Phase 12's tools log into Phase 12's own study directory. |

**Mapping rule (for A03's adapter; verified above):**

- `cfg.d1.VGT` → `PoolCandidate.d1['D1:<SYM>']`.
- `cfg.controls.books['D1:VGT']` → `controls['D1:<SYM>']`.
- `cfg.d1.GDX`, `cfg.g` and the Growth books are dropped. A01's engine disabled them, and A01 gate E6 proved them inert.
- `emergency = null` (OFF).
- Options `{}` (5 bps, 11 %, fractional shares, harmonized arming from 2016-01-04, no blackouts).
- The values come from the sealed `frozen_candidates.json` (raw `cfg`), never re-derived.

## 3. What A03 would run (once authorized) and what is still pending

- **Domains.** One fixed domain per pool: `fixedPoolDomain(candidate)`, 0 genes. Its hash, the topology id, the candidate
  id and the door pin are precomputed for all 112 pools in `amendment/A03-pools.csv`.
- **Gate.** The gate is opened by
  `openOfficialGpuSession({ study, job, purpose: 'official-optimization', door, domain: d1PoolDomain(pd, { risk: true }), poolDomain: pd, plannedBatch })`
  through A03's own official runner, with a job per pool group (`src/gpu-jobs/jobs.ts` `openJob`) and an attestation per
  job.
- **Pending:**
  - the user's authorization;
  - the adoption of the amendment: a new continuation-scope `STANDARD_ADOPTION.json` for `assignment03/`, the A03
    protocol freeze, and A03's preflight PASS;
  - A03's runner (admission through `src/multi-security-d1-pool-a02/pools.ts` `admitPool`, so the 5-book cap is enforced
    before any door opens);
  - the dataset export cache `.cache/gpu-backend/datasets`, which must be writable and local.
- **Live gate.** It was not opened in A02. The brief says to report rather than open an official candidate session when
  adoption needs authorization. For a fixed domain the gate's parity subjects would be the candidates themselves, i.e. an
  official evaluation of MSD1 pools.

## 4. Throughput for planning (Phase 12's measurements; conditional estimates, not promises)

Source: `docs/integrations/2026-12-04-gpu-d1-pools/REPORT.md` §3.2 and §3.4 (P2 on the final binary gb12). Benchmark
conditions:

- door D24, the first N of GDX, VGT, COPX, ITB, IYT;
- seeded random subjects, 8,192-candidate batches, 8 host workers, one process;
- one warm-up and three repetitions (medians), the GPU otherwise idle;
- "all" = an emergency policy on every book.

| Books | OFF eval/s | all ON eval/s | Peak VRAM (8,192) |
|---:|---:|---:|---:|
| 2 | 2,156 | 1,951 | 6,981 MiB |
| 3 | 1,775 | 1,623 | 7,129 MiB |
| 4 | 1,505 | 1,366 | 7,342 MiB |
| 5 | 1,391 | 1,278 | 7,444 MiB |
| 5 (mixed, batch 32,768) | 2,311 | — | 23,280 MiB |

These are **evaluation throughput**, not campaign wall-clock. Per job, the official gate (build and device checks plus the
parity subjects: seconds to minutes), the write-once dataset export per door, archive writes, encode/decode and the search
logic come on top. Two processes share the GPU without a combined gain. Batch 32,768 uses 23.3 GiB of 32.6 GiB, and the
desktop holds about 0.8 GiB, so **plan batch 8,192–16,384** for memory headroom.

Illustrative device time for A03 (OFF), using a per-candidate instrument of about 650 evaluations as in A01 (selection
2 × 128 + confirmation 3 × 128 + centre and stresses). The exact instrument is A03's protocol decision:

| Screen | Candidates | Evaluations (≈) | Device time at the measured rates (≈) |
|---|---:|---:|---:|
| Primary-only, 112 pools | 112 | 72,800 | 45 s (sizes weighted) |
| Primary + two alternates per member | 9,072 | 5.9 M | 67 min (2-book 1.0 min, 3-book 5.8, 4-book 20.4, 5-book 39.8) |
| Three fold slices per candidate with 256-draw slice neighbourhoods (primary-only) | 112 × 3 | 86,000 | 1 min |
| Emergency ablation, all 1,596 fixed masks of the primaries | 1,596 | 1.04 M | about 13 min (ON rates) |

Even the 9,072-candidate screen is about an hour of device time at the measured rates. The costs are gate overhead,
archive size and evidence volume, not the GPU. Avoid duplicating evidence: keep compact records, and request detail and
risk envelopes only for shortlisted candidates.

## 5. Limitations that remain

- No pool of 6 or 7 books (the record, the generic API and this study's admission all refuse it; the study cap stays 5).
- No Growth book inside a D1-only pool.
- Whole shares are refused with any emergency policy.
- **The unconditional maximum hold does not exist on either engine.** An official domain that reaches it needs A04's
  implementation, CUDA counterpart and a new acceptance record.
- Phase 12's benchmark used the GDX/VGT/COPX/ITB/IYT order. Throughput for MSD1's other combinations was not re-measured
  (none was needed for planning).
