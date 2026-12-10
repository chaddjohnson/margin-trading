# MSD1-SD03 continuation — owner approval of P1 (AM1)

## 1. Assignment and authorization

Resume the existing SD03 campaign in `/home/chad/projects/margin-trading`, branch `research/multi-security-d1-pool`. This is a continuation of the already implemented and frozen SD03 study, **not a new study, redesign, or engineering assignment**.

The owner has accepted the recommendation to proceed with option **P1** in `security-discovery03/NEXT.md` §2. The owner's actual response was: “I’ll go with your recommendations”. This authorizes P1 as clarified below, including the limited planning-budget amendment. Record the quotation verbatim and separately record the specific decisions it approves; do not manufacture a more detailed owner quotation.

The objective is to complete comparable standalone D1 optimization of all eleven approved non-technology securities and deliver the actual ranked results and phenotype banks for Gate D2. Standalone phenotypes are references and possible seeds for subsequent pool screening and joint optimization, not mandatory parameters for later pooled trading. The ultimate research objective remains to discover a robust, highly profitable D1-only configuration of **one to five securities**, ideally materially exceeding N/original and N/emergency without relaxing risk constraints. No preferred pool size.

## 2. Recover the exact checkpoint

Start by reading the repository's current instructions (including AGENTS.md and applicable research/recovery documents) and the existing SD03 brief, PROTOCOL.md, NEXT.md, AMENDMENTS.md, RUN_COMMANDS.md, VERIFY.md, SUMMARY.md, DATA_BOUNDARY_AUDIT.md, recovery/checkpoint documents, and the current ROADMAP and owner decision record. Read the optimization standard in force and verify its registered adoption. Do not rely on this continuation prompt as a substitute for the frozen protocol.

Study directory: `research/multi-security-d1-pool/security-discovery03/`.

Expected checkpoint from the handoff:

- Final pushed study commit `51648924`; deliverables commit `dcc5e16e`. Verify the actual current branch and remote; reconcile only if necessary, without rewriting history or disturbing unrelated work.
- Original protocol v1.0.0 SHA-256 `e40d0fb87e8c74f6653953a5afc5e127feebfbcd1c4a7a9e6be185d8641654e9`.
- Original freeze SHA-256 `226742144bda4f55785b549ab089926d48b946d17cfa95172ea036bdf3677820` (commit `0eed4471`).
- Original sizing STOP record SHA-256 `e05440742edb657e5fcf9bdba69a4f6507e0dfb9930eca7e5c44c6084fdd4204` (commit `720f3885`).
- Phase 14 GPU acceptance SHA-256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87`.
- Pilot completed: DE and ITB × D19 and D24, timing-only replicate R901; 648,031 requested official evaluations, approximately 0.214 GPU-job hours, including 4,289 archive hits. Use exact ledger totals, not rounded estimates, in enforcement.
- All 11 securities passed prior-only liquidity at all four cutoffs and all 88 door-pin checks passed. EWA minute data already imported. No study optimization lanes, selections, slices, or banks existed at the STOP.
- Handoff ZIP SHA-256 `1a19800d2a8419ffb254239b724098ffb696d65717179aeeae911ab75f10e308`.

Verify the above against actual repository evidence. Preserve the original STOP, pilot, protocol freeze, previous sealed results and historical study artifacts. Do not overwrite or refreeze them. No completed stage should be rerun merely because this is a new Claude session. Check for active jobs and conflicting work before starting. If the branch or accepted implementation has materially changed, stop and explain the incompatibility rather than silently migrate the frozen study.

## 3. P1 amendment — exact changes

| Item | Authorized continuation |
|---|---|
| Broad replicates per cell | 6 instead of 8 (54 base lanes per symbol/cutoff across 9 cells) |
| Additional replicate rounds | Original triggers unchanged; at most 2 rounds, up to 18 additional lanes per symbol/cutoff |
| Refinement lanes per refined cell | L = 3 |
| Securities | All 11, no substitutions |
| Chronological searches | All 4 cutoffs per security (44 symbol-cutoff searches) |
| Hard cumulative GPU-job hours | 40, unchanged |
| Hard cumulative requested official evaluations | 220,000,000, unchanged |
| Prior pilot | Included in both ceilings; timing only, never a seed or strategy evidence |
| Expected allocation (1 round / 2 rounds) | 90.6M / 97.7M requested evaluations; 29.8 / 32.1 GPU-job hours (rounded projections, pilot included) |
| Evaluation planning bound | Retain 165M requested evaluations as a conservative planning limit |
| GPU-hour planning bound | Replace the original 30 h sizing gate for this specifically approved P1 allocation with a bound accommodating the documented 32.1 h worst-case projection at the reported one-decimal precision |

P1's worst-case projected margin is approximately 7.9 hours (19.75% of the 40-hour ceiling), not 25%. Do not claim a 25% time reserve. The 30-hour planning threshold is expressly amended by the owner **before any actual search/selection outcome exists**. This amendment does not relax any scientific qualification criterion, data boundary, or hard resource ceiling. P2 and P3 are not authorized. Do not silently change the allocation to a different lane count, reduce the universe, skip a fold, or select based on incomplete work.

Implement only the minimal changes needed to apply P1 and its revised sizing rule. Preserve deterministic seed construction and the existing replicate-round semantics. Verify the exact lane counts and stopping conditions against the frozen code and `NEXT.md`. Keep the original protocol file and existing sealed records byte-identical. Append AM1 to `AMENDMENTS.md` with the actual UTC time, owner's quotation, explicit change table, rationale, results already available (timing-only pilot and STOP), and effect on comparability. Record the planning-reserve correction. Seal the code amendment through the existing guarded official runner (`code-amendment --id A1 --why ...`, as documented in RUN_COMMANDS.md), commit it and run sizing again under the amended rule **as a new sealed record**. The original `results/plan/sizing.json` remains intact. Use the existing amendment-aware mechanism; do not bypass the guard or manually substitute a digest.

Add or update narrowly scoped tests to verify the amended allocation, both replicate-round bounds, sizing math, unchanged hard ceilings, preservation of original STOP record and rejection of over-budget execution. Re-run the targeted study tests, typecheck, applicable lint, preflight and acceptance verification before the first search. If the newly sealed sizing projection materially exceeds the approved P1 projection or cannot fit the planning bound, stop with the exact discrepancy and a proposal. Do not re-pilot or renegotiate without cause.

## 4. Scientific methodology — unchanged

Approved universe: **DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB**. No additions or preferential treatment. COPX excluded; no technology-heavy candidates (NVDA, AMD, SMH, SOXX, EWT, QQQ, VGT, IGV); VIG deferred. Do not rerun discovery or add replacement candidates.

- Existing canonical simple execution model; fixed $100,000 non-compounding principal, 11% simple annual margin interest, 5 bps per side baseline costs. No execution-model engineering.
- Risk policy `re-40-25-25@1.0.0`: $40,000 marked drawdown, $25,000 maximum trade principal loss and $25,000 banked-capital drawdown. Retain the $35,000 marked-DD secondary report-only flag and the exact protocol liquidation basis.
- All eligible core D1 genes independently searchable in each symbol's standalone optimization. Preserve approved domains, protected plain-D1 cell P.A0, eight full D cells, seeded refinement and broad search; no forcing any previous phenotype's parameter values. Unconditional maximum hold independently searchable (OFF, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 calendar days). Emergency protection independently searchable ON/OFF, numerical policy fixed per frozen protocol (verify it against the existing implementation; no expansion). Post-cap cooldown OFF, excluded from all search domains. A04E remains cancelled.
- Preserve the frozen search schedules, qualification criteria Q1–Q6, selection band rule, neighbourhood radii, selection and independent confirmation instruments, matched references, bank roles and causal chronological methodology. Confirmation is qualification only, never a tie-breaking or selection instrument. Do not select candidates using subsequent-fold outcomes.
- Preserve bank roles (up to 3–5 distinct qualified phenotypes where evidence permits), rather than fabricating roles or relaxing qualification. Record abstentions and incomplete or budget-limited searches accurately; never call a budget-bound lane converged. Do not force a candidate to qualify or replace a failing security.
- Strict chronological three-cap qualification and continuous banked-capital DD reporting as prescribed; distinguish flat-start and inherited-position chains, gated abstentions and ungated behavior. Preserve all failed and negative results. Report crash sensitivity per existing protocol; do not add retrospective gates.

### Data boundaries

Use the existing pinned development doors only, no strategy process reads, parses or hashes prices after 2024-12-31. The SD02 full-history discovery authorization did not authorize SD03 strategy evaluations beyond 2024. The 2025–2026 period is discovery-informed at security selection level and is not an independent holdout; it remains unopened by SD03. No future information in fold training, qualification or ranking. Preserve earlier seals, including the prior retrospective window ending 2026-10-23. Do not run any unrestricted test suite or data utility that accesses the barred dates. No additional downloads, spending, or canonical data changes are necessary for the approved continuation.

| Cutoff | Optimization history | Subsequent chronological evaluation |
|---|---|---|
| C19 | 2016–2019 | 2020–2021 |
| C21 | 2016–2021 | 2022–2023 |
| C23 | 2016–2023 | 2024 |
| C24 | 2016–2024 | Final development banks; no later evaluation |

Keep the original data doors, session boundaries, carry rules and chronological selections. Each fold must be completed and its choices sealed before the next applicable stage, using the existing pipeline. Full-history discovery has already influenced the universe; label all results as conditional, discovery-informed chronological evidence, not independent validation.

## 5. Execution, resource enforcement and recovery

Use the accepted Phase 14 official GPU route only, `openOfficialGpuSession` / `GpuPool` / `EvalLab` via the repository's `officialRunner.ts`, with the exact adopted purpose, node flags (including `--no-maglev`), attestation, per-job parity and accepted host path. No unofficial GPU or CPU fallback. CPU replays are non-official identity diagnostics, not optimization. Maintain the existing one-job-at-a-time policy, `msd1.slice` memory restrictions and official launch/chain tooling. No GPU engine modifications or fresh acceptance campaign unless a concrete blocker requires separate owner authorization.

Resume from stage R4 (`fold C19`), using `RUN_COMMANDS.md` and the existing `chains/sd03.sh` pipeline:

1. C19: 11 symbol jobs, seal selection, 11 slices, identity replays and slice commit.
2. C21: same procedure.
3. C23: same procedure.
4. Construct chronological chains with the sealed choices.
5. C24: 11 symbol jobs, final bank selection, reports and Gate D2 planning.

Treat the existing RUN_COMMANDS.md as authoritative for exact command syntax and execution sequence. Use sealed checkpoints and `--resume` as supported. Verify results of each stage before continuing. Preserve logs, official attestations and job archives, including failed/interrupted attempts. Maintain the durable recovery document and checkpoint after every logical stage so context compaction or process interruption does not lose the study state.

Hard limits are cumulative from the original pilot, not fresh allowances: 40 GPU-job hours and 220M requested official evaluations (fresh plus archive hits). Account for gate work, qualification, retries and every other official evaluation according to the existing ledger, disclosing any separately counted interrupted work. Before launching each job, evaluate its worst-case evaluation allowance and expected duration against remaining budget and storage. Monitor actual throughput and cumulative job hours during execution, not only after completion; use supported safe stop/checkpoint mechanisms before crossing a ceiling. If existing enforcement cannot guarantee a safe stop, do not launch the at-risk job. Reproject the remaining balanced campaign at each fold boundary, accounting for slower securities and replicate rounds. If the full campaign can no longer fit, stop with sealed resumable state and a proposal; do not privilege securities or cut scientific controls to fit. Actual wall-clock time may exceed GPU-job hours; report both. Do not impose an additional undocumented wall-clock ceiling.

Storage policy: 100 GiB hard reserve; 120 GiB warning. Recheck actual free space and campaign peak using the adopted storage helper before execution. The prior 251 GiB free is historical, not guaranteed current. Compress completed archives at close with zstd, integrity check and full restore/hash/consumer verification before removal of originals. Reuse verified datasets and preserve canonical data, seals and acceptance evidence. No broad cleanup or removal of active archives. Stop safely if storage becomes insufficient.

## 6. Required final report and Gate D2

Exercise the existing export/ranking tool (`tools/multi-security-d1-pool/sd03/analyze.ts`); it was implemented but never exercised at the STOP. Verify its output against actual sealed evidence. If a reporting bug is found, make the smallest documented and sealed amendment, without changing search or selection results. Do not claim a full-suite pass if only targeted suites are run.

Deliver the original protocol's reporting commitments in `SUMMARY.md`, `REPORT.md`, `RANKINGS.md`, `VERIFY.md`, `NEXT.md`, `DATA_BOUNDARY_AUDIT.md`, per-trade and annual exports, phenotype listings and identifiers, every fold selection, and the updated ROADMAP, owner decision record and recovery state. Provide a complete numbered list of **all 11 securities**, including failures/abstentions, with separate development robust-net, nominal-net, chronological and risk-qualified rankings. Report for each security and role:

- net profit after interest and costs, selection and confirmation robustness statistics (do not confuse nominal, robust or chronological net), drawdowns and principal loss, annual realized/marked results, MAE, win/loss counts, trades and holding-time/occupancy statistics, capital productivity and concentration;
- exact phenotype, strategy family, cap and emergency settings, bank role, evidence IDs, qualification and chronological support, and any budget limitation;
- fold-specific results including 2020–2021 and 2022–2023 failures, continuous and slice-based risk metrics where prescribed; no conflation of C24 historical profitability with the causal fold-selection chain;
- relationship to SD02 raw-price ranks without retuning the discovery methodology, including where the discovery screen failed to predict D1 performance.

Compare like-for-like against the sealed N/original and N/emergency development benchmarks (2016-01-04 through 2024-12-31, $388,031.02 marked net each, $19,459.83 marked DD, $10,335.73 banked DD, $8,092.81 maximum trade principal loss, 32 lots, as documented in NEXT.md). Verify definitions and source before comparison. These are multi-book informed references, not independent validation, and no new reference replay is authorized merely for reporting.

At Gate D2, show the recommended universe for subsequent screening, with reasons and reserves, but do not assume a single security or multi-security pool is superior a priori. Show actual eligible C24 bank counts, all singleton and 2–5-security subsets, and the precise frozen-phenotype configuration count `sum over eligible subsets S with 1 <= |S| <= 5 of product of b_i for i in S`, where b_i is the actual distinct eligible bank size. For 11 eligible securities this is 1,023 security subsets, including 11 singletons, and 143,979 phenotype configurations if each has exactly three. Report actual counts, not assumed ones. Distinguish a security without a qualified bank from one that has a bank but lacks chronological support. Do not treat either as deployment-qualified. Explain proposed progressive screening, preserving all singles and broad pool coverage, a protected plain-D1 stratum, rescue/control samples, and measured cost estimates (GPU-job hours, wall time, evaluation counts, storage). The indicative additional 24–48 GPU-hour screening allowance is **not authorization to start SD04**. The owner must approve the actual ranked report, universe and computational budget first.

## 7. Completion and stop rule

Verify study results, sealed evidence, data-boundary audit, targeted tests, typecheck/lint, and official acceptance/preflight. Account for all deviations, failures, retries, skips/cancellations and any decisions not explicitly authorized. Commit and push study-specific results to the existing research branch (no force push, no research merges into main). Prepare the handoff ZIP with its checksum manifest, verify extraction, integrity and hashes, and report exact branch/commit, path, SHA-256, file size, excluded large artifacts and recovery instructions. Preserve all previous handoffs; use a distinct continuation bundle or versioned name if necessary. Update recovery and roadmap status to SD03 complete only if the campaign and required reporting actually complete.

Stop at **Gate D2** (or earlier if a hard blocker occurs). No SD04, SD05, A05, A06, expanded-universe research, new strategy functionality, validation or live deployment. If incomplete, report precise completed stages, sealed checkpoints, remaining budget, reason for stopping and the smallest proposed next decision. If complete, provide the ranked results and recommended next step for owner review.
