# Capability matrix — the D1·GDX emergency overlay (N/emergency)

Standard 5.0.0 §9.4 / §9.6 and `docs/gpu/PARITY_CHECKLIST.md` §3: a new CPU feature may exist in Strategy Lab and
diagnostics before any CUDA port, provided official optimization cannot reach it. That is the status adopted here. The
assessment, based on the repository's rules, is that a CUDA port is **not mandatory** for this integration, for four reasons:
- no file of the GPU compatibility manifest or of the enforcement group changed;
- the overlay is in no optimization genome;
- no official study can reach it;
- every request that would put it on the GPU or into official optimization is refused explicitly.

A future official study that wants to search or evaluate it needs a CUDA port, a capability bit, parity evidence and
a new acceptance (checklist §2). That needs its own authorization.

| Path | Status | Enforcement | Evidence |
|---|---|---|---|
| TypeScript/CPU engine (authoritative) | **supported**: the sealed study engine `src/d1-gdx-emergency-protection/book.ts` (code digest `f84d59f7…`, unchanged) through `src/gdx-emergency-overlay/engine.ts` | `requireOverlayCpuPurpose`: explicit purpose `strategy-lab`, `cpu-reference`, `diagnostic` or `parity-test` | the production replay of the selected row equals the sealed study's details byte for byte at 2024-12-31, 2026-10-30 and 2026-12-01 (`evidence/replay-verification.json`) |
| Strategy Lab (Portfolios → N/emergency) | **supported**, purpose `strategy-lab`, CPU | the runner re-checks the catalog entry against the registry (base subject, overlay, configuration id) | `apps/strategy-lab/tests/portfolio-emergency.test.ts`, `portfolio-parity.test.ts`, e2e `portfolios.spec.ts` |
| `npm run manual-eval -- --subject "N/emergency"` | **supported**, purpose from `GPU_POLICY_PURPOSE` (the legacy-runner gate requires a non-official one) | `legacyRunner.ts` + `requireOverlayCpuPurpose` | `evidence/cli/*/summary.json` |
| Official optimization (`GPU_POLICY_PURPOSE=official-optimization`) | **refused** | `requireOverlayCpuPurpose` throws `OVERLAY_OFFICIAL_REFUSED` (explicit argument or environment), before any data are read; the legacy-runner gate refuses the CLI too | `overlay.test.ts` "capability …" |
| GPU / CUDA evaluator (EvalLab, GpuPool, official Task) | **refused** — no CUDA code, no capability bit, no parity evidence | the overlay is not a field of the official `Task` (quad, RC 2 controls, options); `refuseGpuEvaluation` throws `OVERLAY_GPU_UNSUPPORTED`; `validateRiskConfig2` refuses an `emergency` key inside RC 2 controls; there is no conversion of an overlaid portfolio to a GPU task | `overlay.test.ts` "capability …", "cannot be smuggled …" |
| Optimizer genomes / search domains | **not reachable** — not exposed in any genome (brief §3); no search range changed; no acceptance or selection record changed | `src/gpu-backend/domain.ts` unchanged; no study genome references the overlay | `git diff main -- src/gpu-backend config/gpu-backend` empty |
| GPU acceptance record (Phase 9, `9ebb33ce…`) | **still valid** — no pinned file changed | the MERGE GATE policy test; `tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 9ebb33ce…` | `evidence/gpu-acceptance-verify.txt`, the `npm test` record; `overlay.test.ts` "outside the GPU compatibility manifest and the enforcement group" |
| Unsupported combinations (friction overrides, whole shares, funding start, blackouts, tie order, native arming, Growth·GDX on, D1·GDX off, untested policy values, other books) | **refused with an explanation** | `supportErrors`, `overlayErrors` | `overlay.test.ts` "fail closed …", "unsupported evaluation combinations …" |

What "CPU only" means for official evidence: every N/emergency figure is a non-official CPU evaluation. Through
2026-10-30 it reproduces formal historical research of the study, which was itself a non-official CPU diagnostic. After
2026-10-30 it is manual post-validation evaluation. None of it is official optimization evidence.
