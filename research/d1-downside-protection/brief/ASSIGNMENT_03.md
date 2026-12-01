# Claude Code — Assignment 3 of 4: D1 Downside Protection Full Optimization Campaign

## 0. Authorization and scope

I approve proceeding with the full D1 downside-protection development campaign, subject to the mandatory pre-launch corrections and engineering gates below. This assignment includes implementation of those corrections, all authorized development searches, chronological procedure testing, qualification, selection and the final candidate catalog freeze. Do not start the formal validation or post-validation evaluation (Assignment 4).

I approve the base computational budget, the predeclared escalation rules, the additional budget required for complete T0 coverage and conditional T7V tracks, and verified per-job lossless archive compression. Prioritize a rigorous, adequately funded search over a short runtime. More compute is welcome when justified by the predeclared coverage/convergence rules; do not make unbounded, outcome-driven changes to the protocol. I do not approve any new numerical D1 participation gate, expansion to Growth optimization, production deployment, or merge of this research into `main`.

The repository is private; the previously disclosed email fragment in Git history is not a concern. Leave the history intact. No force-push, history rewrite, or privacy-remediation assignment is requested.

Continue on `research/d1-downside-protection`, reported HEAD `54e2bf2e`, with the remote verified equal at the end of Assignment 2. Verify actual HEAD, worktrees, services, ongoing jobs, current accepted binary and out-of-band pin before changing anything. Do not interrupt another research job or modify other branches.

## 1. Authoritative inputs and prior evidence

Read `CLAUDE.md`, the current optimization standard and GPU acceptance requirements, the prior briefs, and all relevant records before proceeding. In particular:

- `research/d1-downside-protection/ASSIGNMENT_02_REPORT.md`
- `research/d1-downside-protection/RESEARCH_RECOVERY.md`
- `research/d1-downside-protection/DECISION_REGISTER.md`
- `research/d1-downside-protection/FINAL_EVALUATION_PLAN.md` and `schemas/lot45-episode.schema.json`
- `research/d1-downside-protection-campaign/PROTOCOL.md`, `EXECUTION_PLAN.md`, `READINESS.md`, `ENGINEERING.md`, `RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`, adoption manifest, seals and protocol freeze.
- `src/d1dp-campaign/`, particularly `tracks.ts`, `space.ts`, `budget.ts`, `fold.ts`, `select.ts`, `qualify.ts`, `lanes.ts`, `search.ts`, `main.ts`, `doors.ts`, and their tests; follow actual current paths where different.
- `research/gpu-phase10/`, the accepted Phase 10 record in `config/gpu-backend/acceptance.json`, independent verification/pin and applicable GPU docs.
- `docs/research/methods/NEW_L0_METHOD.md` and the P5-NS implementation.
- `tools/d1dp-campaign/guarded-launch.sh`, storage watchdog, archive compression and bundle tooling.

Assignment 2 handoff: `d1-downside-protection-assignment-02-handoff-2026-12-01.zip` (reported source commit `b4de94c7`, final branch HEAD `54e2bf2e`). The handoff includes source and design evidence. Treat repository records as authoritative and reconcile any discrepancy. Prior evidence includes 217,021 parity subjects with no mismatches, 7,125/7,125 screening replays, 45 strata reachable, and 15 engineering pilot jobs. Acceptance `9dbf0962…` was current on the research branch; the campaign freeze `0992427c…` covered protocol hash `68ac8b33…` and code digest `f00f66d7…`. These are reference identifiers, not assumptions that later changes leave acceptance current. Do not regenerate or overwrite sealed Assignment 1/2 records.

Before launch, produce a concise preflight report identifying what is confirmed, what has changed and what gates still need satisfaction. The user approves the campaign after the corrections below; no additional confirmation is needed for routine implementation, acceptance renewal, or the predeclared jobs within this scope. Stop rather than bypass any mandatory gate or make a material new methodological decision outside this authorization.

## 2. Immutable research scope and accounting

The primary subject is the full N/original portfolio architecture:

- D1 VGT and D1 GDX: jointly optimize existing legal D1 genes plus the applicable new protection mechanisms; independent parameters per book.
- Growth VGT: exactly frozen N/original Growth phenotype `134e40dc8739b464` (Growth 1.4.0, verify exact identity); included in every primary pooled simulation, not in the genome.
- Growth GDX: OFF. No Growth changes or Growth optimization. Staged stops OFF as previously approved scope restriction.
- Existing L0 shared allocator: one exclusive fixed $100,000 slot, original D1-first/GDX-before-VGT tie priorities, no preemption, no feedback from refusals, no delayed/shadow eligibility, no position sizing changes.
- Existing execution semantics, calendar-day holding, 11% simple margin interest, 5 bps per side, market events and fill conventions unchanged. All new protections are causal and apply to D1 only. New entry restrictions act on book-level virtual trades, including unfunded virtual losses; do not redesign the allocator.
- N/original `rc1-f1a8b57cb02455c3` and New L0 `a2e385640ca61012` remain immutable controls (literal New L0 uses its own Growth). Preserve exact historical reproduction, prior study records, and current application behavior.
- No additional pruning: retain all existing supported D1 mechanisms. Candidate definition is previously reviewed/endorsed phenotypes or portfolio configurations (not every genetic genome). Existing disabled-hold choice, stop activations and decline gates remain searchable; staged stops excluded by scope, not declared useless. Conditional parameters must canonicalize away when inactive.

Reference development results (verify using authoritative records and unchanged conventions): N/original net $388,031.02, New L0 net $382,721.46, both marked DD $19,459.83. N/original worst signed D1 MAE −$8,046.67, liquidation principal loss $8,092.81, worst realized D1 trade loss −$6,455.48. Do not hardcode these as simulated outcomes.

## 3. Mandatory correction A — complete and matched T0 control

### 3.1 Defect

The frozen T0 has three protected strata: both books family A, both books protective-stop families B/C/D, and families free but at least one prolonged-decline gate ON. This omits the original legal asymmetric stop configurations when both decline gates are OFF (VGT-only stop and GDX-only stop). Challenger tracks can search these configurations. An unfairly restricted T0 compromises both the comparison and Q7/95%-retention reference.

### 3.2 Approved solution: four disjoint stop-presence strata

Replace the three overlapping/incomplete strata in the *new campaign revision* with four mutually exclusive and collectively exhaustive strata for the two D1 books. Family A is the no-protective-stop family and B/C/D are stop-enabled families under the existing RC1/RC2 legal domain; verify this against the actual code.

| T0 stratum | VGT family | GDX family |
|---|---|---|
| Neither stop | A | A |
| VGT-only stop | B/C/D | A |
| GDX-only stop | A | B/C/D |
| Both stops | B/C/D | B/C/D |

Use stable, distinct revision-specific identifiers. Within EACH stratum:

- Both prolonged-decline gates are free, independently ON/OFF. Protect coverage of all four gate combinations rather than relying solely on incidental mutation.
- For enabled stop books, retain all B/C/D families, both entry-day and next-session activation choices, legal stop thresholds and relevant hold parameters. Include legacy, disabled and adaptive hold wherever they are legal in the existing architecture.
- Preserve all existing D1 legal genes/domains and cross-gene constraints. On no-stop books, fix only truly inactive controls as required by the existing canonicalizer; do not inadvertently freeze an active base parameter. All RC3/T1V mechanisms OFF for T0.
- Ensure informed seed projection, screening factors, mutation, crossover, deduplication, refinement, qualification, lane naming, job planning, selection and reports respect the new strata.
- The conventional protective stop (T2) remains consolidated in T0. Report the conventional-stop subset without pretending it is a separate optimization or discarding asymmetric cases.

Prove coverage at the effective-genome level. Enumerate legal existing discrete architecture combinations (families, gate flags, activation choices and applicable hold choices) with representative legal ordinal settings, compare the unrestricted no-new-mechanism domain with the union of the four strata, and demonstrate every effective legal architecture belongs to exactly one stratum. Test both missing asymmetric no-gate cases explicitly. Test legal/illegal constraints, inactive parameter invariance, no RC3/T1V leakage, and round-trip seed projection/canonical identities. Use synthetic/authorized development fixtures, not later data.

### 3.3 Budget and fair controls

Keep the original T0 per-stratum multiplier of 3 for all broad, refinement and C24 informed lane counts, now across four strata, unless the code's actual budget semantics require an equivalent or more conservative accounting. This deliberately increases the control budget rather than diluting the existing per-stratum effort or starving asymmetric architectures. At ordinary base counts this gives 12 stratum-equivalents versus T1/T5's 9, so T0 is at least as well funded as the largest individual challenger track. The user approves this extra compute. Do not reduce the challenger budgets to pay for it.

As a planning cross-check only, the old T0 base cap of about 19.59M becomes about 26.12M (4/3), and unconditional base total of 111.03M becomes about 117.56M before T7V. Derive exact integers from revised lane manifests and deterministic caps, not rounded estimates. Report the stronger-control comparison honestly; include matched aggregate-budget and per-stratum diagnostics where possible without selecting a weaker T0 after results. The actual T0 reference remains the strongest eligible T0 member by the frozen Q1–Q6/robust-net rule, not a selectively chosen reference.

Maintain the original predeclared escalation logic (including mirrored T0 effort when challenger escalation runs), adapting mirroring deterministically to the four strata. Specify the exact accounting and cap per cutoff/stage, including conditional T7V escalations, before launch. Avoid repeated uncontrolled mirroring or a circular reference that changes a recorded T0 after a dependent selection. If extra mirrored T0 rounds can change the reference, predeclare when the definitive T0 reference is fixed and when Q7 and dependent decisions are recomputed from training-only qualification records. Never weaken or post hoc replace the reference. Reconcile this with the T7V trigger ordering in §4; use a fixed, explicit pre-trigger T0 reference and a final matched T0 reference if necessary, with both recorded and no retroactive cancellation of an already authorized T7V track. Choose and test the exact deterministic policy before new results are available.

## 4. Mandatory correction B — complete T7V implementation and stage ordering

The frozen protocol §5 contains a conditional volatility-normalized combination track, but the Assignment 2 source has a decision hook without a complete executable T7V track, budget or safe pre-selection orchestration. Finish it before launching any campaign search.

### 4.1 Track and protected patterns

T7V is T7's raw A1-containing patterns with volatility-normalized mode V substituted for raw A1. Implement all four:

1. V alone.
2. V + post-loss restriction B.
3. V + early deterioration A3.
4. V + A3 + B.

Every present mechanism must be active on at least one book; per-book switches otherwise free within the architecture. Raw A1 must not silently coexist with its replacement on the same book or in T7V (unless a separately authorized protocol explicitly provides such a mixed track; none is approved here). Keep volatility methods ret/atr independently searchable and ensure protected asymmetric method coverage, applicable activation choices, independent restriction methods per book, and existing family/gate freedom. Use the existing T1V reference semantics (clamp) and exact implemented causal volatility definitions. Preserve T7's seven raw/non-volatility combination patterns unchanged. T0 all-new-OFF remains the control.

Register T7V wherever needed: track IDs/types/validation, structures, seed keys and lane factories, informed projection, job/part naming, budget tables, escalation, qualification, selection/role/Pareto handling, reports, catalog and CLI/chain orchestration. Preserve all prior sealed identities and outputs. Test each structure, both methods and asymmetry, inactive parameter handling, and all applicable GPU domain features. Unconditional strata count should rise from 45 to 46 after the T0 correction; four conditional strata yield up to 50 at an eligible cutoff. Verify from the actual implementation.

### 4.2 Precommitted conditional trigger

Retain the original fold-local development-only trigger in campaign protocol §5. At a cutoff, T7V runs iff a Q1–Q7-qualified T1V member has selection robust net >=95% of the matched T0 reference AND a selection p90 D1 principal loss below every Q1–Q7-qualified T1 member (or no T1 member qualifies). Do not add a different criterion from pilot results, later folds or validation. Implement the exact rule, including ties, missing references, no eligible T1V and no qualifying T1. A missing T0 reference must be handled per predeclared fail-closed/no-qualifying-improvement policy, not by using an arbitrary benchmark.

### 4.3 Stage dependency

At each cutoff, complete the requisite T0, T1 and T1V training searches/refinement/qualification and establish the defined pre-trigger T0 reference. Compute and seal a fold-local T7V eligibility record with full provenance (qualified identities, objective inputs, reference, trigger reason). Do this BEFORE final fold selection is sealed or any next-slice door opens. If eligible, execute all four T7V strata, with ordinary T7 per-stratum base/refinement/informed budgets, escalation and matched control effort. Qualify and include T7V in the same cutoff's final selection/roles/Pareto/catalog as applicable. If ineligible, seal the reason; no jobs. Do not rerun or overwrite the fold selection to add candidates afterward. The final T0 reference, final Q7 and selection rules must be applied consistently to all candidates after any authorized matching rounds. Record the exact ordering, especially whether the trigger uses a deliberately frozen preliminary reference while final selection uses the completed reference. Seal both if used.

The C19/C21/C23/C24 trigger is evaluated independently at each cutoff. An earlier fold's result cannot alter a later trigger, seed or search design. Conditional absence in some folds is not fabricated as a qualifying primary; predeclare how the existing sequential verdict treats an absent T7V primary. If it cannot meet the existing support rule, label appropriately (not independently chronologically supported), without changing the rule to favor T7V.

Use the existing T7 per-stratum budgets: conditional T7V base cap across all four cutoffs approximately 8.71M if triggered everywhere, additional escalation separately. Recompute exact unconditional base, worst-case conditional base, base+escalation+matching ceilings, time, storage and jobs from the actual lane plan. Include any qualification, evaluation or orchestration costs separately. Do not hide conditional compute or count it twice.

### 4.4 Tests before launch

Use synthetic qualification records and development-door fixtures to test triggered and nontriggered branches, exact equality/tie boundaries, absent eligible members/reference, both possible gate outcomes in different folds, final reference completion, unauthorized/out-of-order attempts, idempotency/resume, and inclusion of eligible T7V roles and catalog members. A mock end-to-end sequence must show that neither selection nor a next door opens while required T7V work is pending. No new later-window performance is used.

## 5. Finish R11 and campaign orchestration BEFORE the full search

The user expressly requests that the chronological slice, sequential-verdict and candidate-catalog runners be implemented and tested before launching the expensive optimization campaign. Assignment 2 deferred these. Do not rely on an incomplete stage chain.

Implement and verify:

- Fold slice runner: consumes the sealed/committed fold selection and authorized next development door; replays the selected configurations and prescribed training neighborhoods on the next slice with the frozen carry-state/marking/accounting conventions. Never silently cold-start or reset a position at a boundary.
- Sequential verdict runner: reconstructs the frozen chronological policy, boundary transitions, switching costs and marked drawdown exactly per authoritative NL0/P5-NS/current campaign protocol. Report sequential net, minute DD, D1 loss versus matched T0, missing fold primaries, and support status. Preserve existing verdict rules; no favorable reinterpretation of a failed or incomplete fold.
- Catalog freeze runner: deterministically retains all specified C24 qualified Pareto members, track primaries and role holders, informed nominees, fold primaries and immutable controls including T0 reference, including conditional T7V when eligible. Preserve roles and provenance while deduplicating only identical effective identities. Include evaluation plan and frozen report-only ablation definitions/identities, and retain every catalog member even if it later fails validation. Do not require future data to build it.
- Validation/final evaluation runner framework and authorization gates: implement or complete the interface and test on synthetic/development-only analogues so the catalog can actually be consumed later. In this assignment do not open FULL or any post-validation price data for any new strategy evaluation, do not create the Assignment 4 authorization, and do not execute the real validation/final episode diagnostic. If finishing the full report implementation is deferred to Assignment 4, document precisely what remains; all chronological, selection, catalog, stage-order and access-control functionality needed to finish Assignment 3 must be complete before launch.
- Complete job/stage chains, deterministic job IDs, sealed stage receipts, dependency checks, archive reconstruction, manifest linking, safe checkpoint/resume after stop/kill, and guarded launch integration. Do not depend on ad hoc manual editing of sealed selection or qualification records.

Exercise a miniature complete orchestration with synthetic fixtures and authorized bounded development data where appropriate: T0/T1/T1V qualification → trigger → optional T7V completion → selection → next slice → sequential verdict → C24 → catalog freeze, including both trigger branches, partial progress/restart, missing/invalid seals, wrong doors, refusal to open future data, and failure cases. Test multiple identities/roles and absent fold primary. These are engineering checks only; no pilot results may seed or decide the research. Preserve strict chronological access even in tests; regression harnesses that read other studies' data must be isolated pass/fail engineering checks with no later-price output used for research, as in the Assignment 2 disclosure. Prefer synthetic fixtures for negative/future-door tests.

## 6. Frozen protocol amendments and GPU acceptance gate

The Assignment 2 protocol and code closure were already frozen. The above corrections are explicitly approved *pre-campaign* changes, not permission to silently edit a frozen record. Follow the authoritative standard's amendment/versioning, adoption and seal procedures:

1. Verify original frozen records and acceptance. Record the defect, approved resolution, affected files, original hashes, proposed revised code/protocol identity, changed stage/stratum/budget definitions, exact trigger/reference policy, and reasons. Preserve Assignment 2's protocol freeze, accepted GPU evidence, pilot, logs and all historical records. Do not use a command that silently overwrites the original write-once freeze.
2. Use the repository-supported append-only amendment and revised/superseding freeze mechanism, with a new version/identity if needed. If the current freeze implementation lacks a safe supersession procedure, implement and test an explicit versioned transition preserving old records and requiring the old/new hashes and authorization. Ensure preflight and all runners bind to the revised authoritative freeze. No research jobs have started; do not mix old and revised campaign search jobs or relabel old pilot results.
3. Finalize all mandatory engineering work before assessing acceptance impact, so repeated unnecessary acceptance campaigns are avoided. Determine whether the revised code, domain, host interface, official runner or parity subject identities fall inside accepted pins and code closure. Verify that every new T0/T7V configuration lies in the supported device domain and is covered by targeted CPU/GPU parity tests, including precise per-book D1 risk, trade/decision chronology, stops and restrictions. Test new strata on the accepted path if valid; engineering pilot outputs are not research evidence.
4. If any acceptance pin is stale, or new effective features require acceptance renewal, complete the authoritative official campaign (including the fixed-seed mini-optimization, independent rebuild/device verification, out-of-band pin, fault/negative/tamper checks and live gate) before search. This engineering acceptance work is authorized. Do not bypass stale/invalid gates, substitute unofficial GPU/CPU searches, edit pins to force validity, or assume passing a small parity test is sufficient. Keep acceptance branch-local, not merged into main.
5. Re-run applicable root tests, all relevant study preflights, type check/lint, targeted tests and historical replay/identity checks. Preserve sealed N/original/New L0 and existing plain/opt-in behavior; report all failures/skips. Verify revised protocol, adoption, seeds, schedule, launch and door guards. Recalculate storage admission and run readiness checks. Ensure R11 is now satisfied before any full campaign job, even though the old readiness record allowed C19 training without it.

Only after all mandatory pre-launch checks pass, commit the revised freeze/amendment and the user's campaign authorization at `results/authorization/campaign-launch.json` in the campaign folder using its actual schema and verify it against the revised version, not the superseded one. This user instruction explicitly authorizes Assignment 3 under these conditions. The authorization must not authorize FULL, post-validation data or Assignment 4. If acceptance or another mandatory guard cannot pass, stop, preserve evidence and report the blocker.

## 7. Authorized research campaign — all development tracks

Retain the underlying frozen method unless the specific corrections above require a documented amendment. Use NL0 1.0.0/P5-NS broad/refine/informed method, effective-genome identity and conditional canonicalization, independent Sobol/genetic search and protected factors, multiple deterministic seeds, two-tier island policy, fixed qualification and robustness instruments. Do not opportunistically change method after inspecting a result. No track is excluded merely because the Assignment 1 fixed-phenotype screen was weak.

| Track | Scope |
|---|---|
| T0 | Corrected complete existing D1 control, 4 strata, multiplier 3; T2 conventional protective-stop view within it |
| T1 | Raw rate-of-decline exits, 9 strata |
| T1V | Volatility-normalized decline exits, 8 strata |
| T3 | Early deterioration, 3 strata |
| T4 | Adaptive post-loss restriction, 3 strata |
| T5 | Recovery-confirmed restriction (upCloses/sma/rebound), 9 strata |
| T6 | Fixed cooldown, 3 strata |
| T7 | Raw A1, A3, B and combined patterns, 7 strata |
| T7V | Conditional volatility-combination track, 4 strata when triggered at that cutoff |

Apply the previously approved ordinary per-stratum replicate counts: C19/C21/C23 broad 2 and refinement 1; C24 broad 4, refinement 2 and informed 2. T0 receives the multiplier above. Follow lane caps and escalation triggers in the revised frozen protocol; old ordinary requested caps were 90,000 broad / 187,000 refine / 171,000 informed. Preserve the union-based >2% improvement / first feasible fit trigger and at most two extra rounds per applicable stratum/stage, unless a precise deterministic change is essential to correct control mirroring and formally predeclared. Report cap hits as budget-bound, not convergence. Use all approved compute; do not stop prematurely because a preliminary winner looks appealing.

### 7.1 Independent, refinement and informed lanes

- Independent lanes at C19, C21, C23, C24 must not seed from incumbents, later-selected values, Assignment 1 results or future slice results. Follow the frozen broad/promote/NSGA-II/island/rung schedule and independent replicate keys. Conditional T7V uses only the authorized fold-local trigger; document it as part of the procedure.
- Refinement lanes use only the authorized same-cutoff broad shortlist/focus starts. No validation feedback. Informed lanes at C24 only, deduplicated endorsed seeds and legal projection; disclose informed provenance and do not claim independent chronological evidence. Fixed Growth VGT was selected with later development history in view and the hypothesis was motivated by November; describe even from-scratch earlier-fold searches as retrospective conditional D1 procedure tests, not pristine whole-portfolio tests.
- Record requested/unique/cached/fresh/device evaluations, per-lane and aggregate effort, factor coverage, diversity, hypervolume, replicate disagreement, promotion/refinement results and termination reasons. Do not remove archive rows or omit failed structures to make results look stronger. Extra compute must follow predeclared rules, not a desire to rescue a candidate after seeing later data.

### 7.2 Fitness, qualification and selection (unchanged)

Use exactly the frozen objective instrument: maximize centre net and robust net (1/2 median + 1/2 p10 neighborhood net), minimize neighborhood p90 of worst FUNDED D1 liquidation-basis principal loss. Same method across all tracks including T0; preserve marked DD ceiling $35,000 and all existing feasibility gates, per-book funding and costs. D1 risk includes D1 GDX and VGT funded lots only, including appropriate open/partial/exit marks, costs charged once; do not conflate marked MAE, liquidation loss and largest realized loss. Preserve no-funded-D1 null semantics, with separate diagnostics for zero-risk neighbors that never trade D1.

Retain the P5-NS qualification instrument, selection 2×128 and confirmation 3×128 common-random-number families, stress and causal removal scenarios, Q1–Q7 and 95% dual robust-profit retention selection rule. T0 reference = highest selection robust net among Q1–Q6-eligible T0 members with prescribed ties. Q7 compares confirmation p90 worst funded D1 loss against the matched T0 reference. Primary = lowest selection p90 D1 loss among eligible candidates retaining at least 95% of both N/original and the definitive T0 robust net; apply frozen tie rules. 90%/100% are sensitivity reporting only. Preserve all role holders, material-risk-improvement label, Pareto definitions, and honest no-qualifying-improvement outcome. Do not alter hard gates or choose a weaker reference after seeing results.

No new numerical participation gate beyond the existing approved ones. However, perform every required per-book participation/anti-avoidance diagnostic (§9.4 of protocol), including standalone and pooled net, trades, exposure/capital-days, D1 and Growth contribution, principal loss/MAE tails, largest realized losses, recovery participation, rejected/refused signals, losses on virtual unfunded trades that arm restrictions, release reasons and downstream funding. Distinguish genuinely smaller losses on matched entries from reduced exposure, skipped trades and displacement by Growth; allow mixed mechanisms and ambiguous matches rather than force attribution. Use matched causal comparisons, not summed standalone P&L. Report low/zero participation and any apparent risk reduction driven by avoidance explicitly.

## 8. Chronological execution and strict data boundaries

R1 formal development through 2024-12-31, validation 2025-01-02 through 2026-10-30, reserved final holdout after 2026-10-30 (first session 2026-11-02). Canonical files remain one file per symbol; data doors use exact pinned historical prefixes and existing session semantics. Appends never change these cutoffs.

Execute the revised stage chain:

1. C19 training D19 (2016–2019); complete all unconditional tracks, conditional T7V decision/work, matching, qualification, and seal the final selection. Commit before opening C19's next development slice.
2. C19 next-slice evaluation on D21 (2020–2021 slice with causal historical state), seal/commit. No results inform subsequent search design, seeding or gates.
3. C21 training D21 (2016–2021), followed by authorized next slice D23 (2022–2023) in the same strict order.
4. C23 training D23 (2016–2023), followed by authorized next slice D24 (2024). Again freeze prior to slice.
5. Seal the cross-fold sequential verdict before C24 training according to the existing protocol. Report missing primaries and failure cases. No post hoc rescue or method changes.
6. C24 development-only training D24 (2016–2024): all unconditional tracks, from-scratch/refinement and informed lanes, conditional T7V where triggered; complete qualification and selection. Seal/commit all stage records.
7. Freeze and commit the final catalog, roles, nominations, evaluation plan, ablation set and provenance, with complete coverage of the protocol's retained candidates and controls. This is the end of Assignment 3.

Never read FULL or later rows to design, optimize, qualify, select, rank, diagnose or revise anything in Assignment 3. Do not unlock validation or final holdout. Earlier fold evaluation is authorized only within development under the sealed chronological procedure. Do not use earlier fold slice results to tune later search. Data access must be enforced at the input/door, not merely by suppressing output. No re-download or data refresh is required here. If unrelated regression tests verify existing sealed historical outputs on broader files, restrict them to documented integrity checks as in §5; no later-window performance is consumed or printed as new research. Treat prior November exposure honestly.

If a required fold cannot produce a primary, use the frozen protocol's incomplete/no-support semantics and continue only as authorized by its rules; no hidden substitution. If T0 or selection data is invalid, do not manufacture a reference. Distinguish an infrastructure blocker from a negative empirical result.

## 9. Storage, compute and reliable execution on Apollo

The user approves ample compute, including the corrected base budget and deterministic escalation. Assignment 2 reported ~261 GB free, C19 admission ~185.3 GB, 932 requested/s D19 and 489/s D24, two concurrent jobs 1.15× aggregate throughput, and 4.4% lossless compression ratio. These are past measurements, not guaranteed capacity or completion time. Recalculate all figures after amendments, including conditional T7V and T0 extra jobs, qualification and temporary compression/restore space. Use actual current free space and contention. Print expected and maximum totals (requested/unique/fresh) and measured throughput assumptions, time ranges, peak disk occupancy and per-cutoff admission. Do not start if the revised storage admission is unsafe.

- Every official campaign job must go through `tools/d1dp-campaign/guarded-launch.sh` and official acceptance gates (`openOfficialGpuSession` → `GpuPool` → `EvalLab`), no CPU fallback or direct unguarded command. Enforce the tested 40 GiB free-storage safety floor, admission with 1.5× estimated archive bytes, other running jobs' remaining growth and compression/restoration scratch headroom. Verify guard applies to all revised track/stage commands; storage watchdog must checkpoint and stop safely below floor.
- Respect the existing resource slice (MemoryHigh 44G, MemoryMax 48G, swap 0) and tested max two simultaneous jobs; only use two when safe given actual GPU/VRAM, memory, I/O, storage and other active workloads. Do not kill unrelated jobs. Preserve deterministic resume after interruption and accepted state; use stable job IDs, no accidental duplicate search.
- Compress each completed, sealed, closed archive losslessly with the established Zstandard workflow, SHA-256/size/SQLite integrity and a verified restoration before removing the uncompressed original. Never compress an active/incomplete DB or delete unverified artifacts. Preserve reproducible retrieval commands and pin histories; restore only to isolated scratch where necessary. Account for readers/dependencies before compression and avoid repeated wasteful decompression. No market data or unrelated research cleanup. The separate `cleanup/storage-2026-11-30` decision is not a prerequisite or authorization here.
- Keep a durable recovery checkpoint and per-job manifests, timestamps, status, deterministic seed/track/stage details and verified resume commands. Commit/push coherent stage records and important checkpoints as established by repo conventions. Do not fake completion or skip failed lanes; if a run is stopped by storage guard, preserve it and resume only once safe. If disk or acceptance blocks progress, report the exact blocker instead of bypassing controls.
- No arbitrary runtime cut-off; execute approved stages through completion when practical. If operationally interrupted, deliver a truthful partial handoff with the next safe resume action and no claim that the campaign finished. Never launch later-window work just to demonstrate readiness.

## 10. Final catalog and explicit later evaluation contract

The user wants results on the full available data for EVERY retained candidate phenotype, not every ephemeral genetic genome. Freeze the complete catalog and all controls/roles/ablation identities before any formal validation. Keep intermediate development evaluations archived. Every catalog member, including those that eventually fail validation or look worse, must remain eligible for reporting in Assignment 4; no secondary winner-only catalog. Include executable configurations, exact effective parameters, engine/acceptance/data provenance and standalone/pooled applicability, sealed selection and qualification evidence. Keep candidate identities and roles even when deduplicated. Include predeclared per-book and all-new-mechanisms-OFF matched ablations per `FINAL_EVALUATION_PLAN.md`. They are diagnostic, never promoted, ranked or used for retuning.

Assignment 4 is separate authorization. It will run formal validation once using the frozen catalog through 2026-10-30; seal those records; then use a pinned latest common complete endpoint for reserved post-validation and continuous full history. Preserve positions, setup/restriction/allocator state, interest and boundary marks, with per-period attribution. The November interval is previously examined and motivated this hypothesis; label it manual post-validation evaluation, not pristine independent or prospective evidence.

The user's specific question is whether any new mechanism or candidate mitigates the D1 GDX loss on N/original lot 45 (entry 2026-11-12, exit 2026-11-20 protective stop, net −$16,225.15, $100k principal). It was a realized principal loss including costs, not merely unrealized giveback; verify maximum marked and liquidation principal-loss metrics separately later. This episode is strictly report-only, already described in the frozen `FINAL_EVALUATION_PLAN.md`. Preserve the exact schema, episode window, provenance-based match logic, no forced lot matching, causal exit and restrictions, subsequent pooled path effects and ablations. Do not examine its price trajectory, trigger times, candidate outcomes or any counterfactual in Assignment 3. Do not fit thresholds, choose tracks, re-rank, filter or rescue candidates to avoid it. All retained candidates and ablations must eventually receive the same complete reporting, including worse outcomes. No validation authorization, FULL authorization, post-validation unlock, or real lot-45 run in Assignment 3.

## 11. Deliverables and recurring ZIP bundles

Every completed official job/stage must generate a self-contained compact ZIP handoff, as in Assignment 2. Use the established `tools/d1dp-campaign/stage-bundle.py <job>` and `results/bundles/BUNDLES.jsonl` or the correctly revised equivalent; ensure new T0/T7V, fold slices, sequential and catalog stages are covered. Each completed stage's bundle must include useful results (not just success status), summary/receipts, relevant seals/verification, effective inputs and commands. Preserve compressed raw archives separately on Apollo, referenced by path, bytes, original/compressed hashes and restore commands, not copied into every ZIP.

At assignment completion, create a consolidated ZIP via `tools/d1-downside-protection/build-handoff.sh 03 <remote-verified commit>` (verify exact actual invocation), under `~/Downloads/` with an unambiguous date/versioned name. Ensure the source commit actually contains the reported final state; if build metadata intentionally requires a later commit, document relationship without falsely claiming coverage. Include:

- Assignment 3 executive report and detailed research results, decisions, revised protocol and append-only amendments, readiness and execution plan, exact freeze/adoption records and acceptance evidence/impact decision.
- T0 coverage proof and budget/matching analysis; T7V implementation, trigger tests, per-cutoff trigger decisions and stage-order proof; R11 orchestration tests and all verification evidence.
- Per-cutoff/track/stratum/lane summaries, informed vs independent results, actual and cap compute, convergence, diversity, escalation, qualification/selection/role/Pareto and sensitivity tables, negative results, chronological slice results and sequential verdicts.
- Per-candidate development and chronological diagnostics including participation, virtual restriction effects, trade ledgers/MAE and all three D1 loss notions, relevant cost and robustness results, final catalog and exact parameters/identities, report-only ablation plan. Include enough compact machine-readable results to permit independent review without collecting files manually. Do not include unapproved later-window outputs.
- Resource/storage and compression/restore manifests, job and stage bundle inventory, verified commands, recovery checkpoint, final Git state, test counts/failures/skips, limitations and Assignment 4 readiness/remaining tasks. Include relevant source diffs/files as needed for independent audit.
- Hash manifest and privacy/integrity checks. No credentials, tokens, raw market files, large binaries, raw giant archives or unrelated artifacts. Avoid putting user-identifying search patterns in committed code. The earlier private Git-history issue is closed for this assignment; do not rewrite history.

Verify ZIP via `unzip -t`, validate every included checksum and manifest, and print the exact absolute path, byte size, SHA-256, source commit, and what is included/excluded. Do not commit generated ZIPs or huge archives. Provide the same bundle on a blocked/incomplete assignment, clearly labelled partial with recovery instructions. This recurring requirement applies to every completed run/stage and future assignments, including Assignment 4.

## 12. Definition of done and hard stop

Assignment 3 is complete only when:

1. The corrected T0 union provably covers the existing legal search space, the two asymmetric no-gate cases are tested, and the control budget is at least the previous/matched aggregate and per-stratum effort.
2. Conditional T7V is executable, fully budgeted and ordered before final fold selection, with exact fold-local decisions recorded and all triggered work completed.
3. All necessary R11 and access-control runners are implemented/tested before launch, the revised protocol/adoption and acceptance are valid, and the campaign authorization is correctly bound to the amended freeze.
4. All authorized development tracks/lane budgets and required escalations/qualification are completed or explicitly resolved according to frozen negative/incomplete-result rules. All chronological slices and sequential verdicts are sealed, and all C24 outcomes and selection recorded.
5. The final candidate catalog is sealed and committed, with immutable N/original/New L0, retained controls, all required research candidates and later report-only ablations. No validation or post-validation price/result is used in this campaign. No modifications to Growth or existing phenotype/allocator semantics.
6. Storage safeguards and archive integrity, reproducible checkpoints and stage bundles are verified. No unrelated cleanup or Git history rewrite. All intended changes and reports are committed and pushed on the research branch; remote = local, report actual commit and status. Nothing merged into main or deployed.
7. The consolidated self-contained Assignment 3 ZIP is ready for my review, with clear recommendation, unresolved issues, and exact Assignment 4 readiness.

STOP after development selection and catalog freeze. Do not start Assignment 4, open FULL, access post-2026-10-30 prices for new research, evaluate the November lot-45 event, promote a phenotype to production, or initiate another optimization study. A negative result is an acceptable research conclusion. If you cannot complete a mandatory gate, fail closed and provide the complete partial handoff rather than claiming success.
