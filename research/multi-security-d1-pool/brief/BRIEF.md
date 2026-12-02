# Claude assignment 01 — Multi-security D1: comparable standalone optimization and research baseline

## 1. Mission and scope

Work in the existing `margin-trading` repository on Apollo. Locate the actual repository and inspect its current state; do not assume paths, CLI flags, strategy identifiers, or optimizer APIs that are not verified in the checkout.

This assignment expands the research universe using the **existing D1 engine, multi-security shared-capital allocator and GPU-accelerated optimizer**. This is a research and optimization exercise, not a software development project or a reoptimization of N/original. The objective is to identify the most profitable and robust D1-only shared-capital configurations across seven candidates, with complementary entry opportunities and acceptable downside risk after costs and interest.

Prior VGT/GDX research already exercised shared-capital execution, security-specific phenotypes, joint optimization, allocation priorities, shadow eligibility, GPU acceleration and risk reporting. Verify and reuse the current implementations. Do not design replacements or reconstruct existing infrastructure. Prioritize actual research execution.

The seven eligible securities are:

| Symbol | Exposure |
|---|---|
| COPX | Copper miners |
| ITB | US home construction |
| DE | Deere; agricultural and industrial equipment |
| DIS | Disney; entertainment |
| IYT | US transportation |
| VGT | Information technology |
| GDX | Gold miners |

**All seven are first-class candidates.** Do not require VGT or GDX to be included in any eventual pool, grant them preferential priority, reuse prior phenotypes selected under an incompatible protocol, or spend disproportionately more search effort on them. Fully comparable archived training-only searches may be reused for any symbol under Section 6; equal opportunity does not require redundant computation. Do not bias the process against them either. The initial hypothesis that COPX and ITB may complement one another comes from a visual comparison of five-year charts; it is not measured D1 evidence and must not determine eligibility or scoring. Do not consider the owner's personal investment portfolio. Growth, leverage changes, new strategy rules, and production adoption are explicitly out of scope.

**Execute assignment 01 only:** perform a lightweight operational preflight, reuse qualifying existing research, acquire missing data, execute necessary standalone GPU searches, establish comparable training-only results for all seven symbols, freeze candidates and deliver an auditable handoff. Do not perform shared-pool optimization, validation-period performance evaluation, or later stages in this assignment.

## 2. Research roadmap (context, not authorization to execute subsequent stages)

1. Comparable standalone D1 optimization and frozen baseline (this assignment).
2. Training-only independent opportunity and contention analysis, including timing of eligible entries, eligible-window overlap, recovery characteristics, and candidate rejected-opportunity diagnostics.
3. Training-only exhaustive screening of all 120 unique subsets of size 2–7, at fixed standalone primary phenotypes, using one $100,000 pool. Report all combinations, including failures and blocked cases. No simultaneous full-size positions or additional capital.
4. Independent shortlisting from four mutually exclusive categories: neither VGT nor GDX (26), VGT only (31), GDX only (31), and both (32). Retain comparable numbers of qualifying candidates per category for equally rigorous joint search where feasible. Preserve the VGT + GDX and all-seven reference cases even if they are weak. If a category has no viable candidates, report it; do not force a winner.
5. Joint phenotype optimization of shortlisted pools using the approved robust GPU-capable search methodology and comparable budgets. Frozen-phenotype screening is a heuristic, not proof that a discarded combination could never be jointly profitable.
6. Allocator experiments, including neutral deterministic first-eligible allocation, tie-break sensitivity, optional causal shadow eligibility, and feasible priority alternatives. Quantify missed opportunities, capital occupancy, incremental P&L, and concentration; no arbitrary VGT/GDX preference or hard per-symbol profit quota. Apply exactly the same allocator treatments to comparable pools. Rejected-trade counterfactuals are diagnostics, not earned profits. Shadow entries must use the actual entry price/time with fresh trade state and must never inherit hypothetical P&L or trailing stops.
7. Training-period chronological / walk-forward checks and parameter-neighborhood robustness; freeze all finalists, ranking rules, and validation protocol before opening the common validation period. Validate frozen candidates without tuning; run separate historical stress diagnostics where data permits. If any future strategy changes follow validation, label them new development and require new prospective evidence; do not relabel an inspected holdout as blind.
8. Final evaluation against comparable standalone D1 baselines, VGT + GDX D1, and frozen N/original as a reference (N/original includes Growth and must not be changed). Evaluate net profit, all risk metrics, year-to-year realized profitability, concentration, incremental contribution and opportunity economics. Leave-one-symbol-out reruns with frozen other settings first; distinguish any separately reoptimized ablation. No production deployment without approval.

### Qualitative priority pools for future stages

These are hypotheses for special reporting and, if justified by training results, more expensive joint search. They do **not** substitute for the exhaustive screen, and they must not affect assignment 01 budgets or candidate eligibility.

| Priority | Pool |
|---:|---|
| 1 | COPX + ITB + DIS |
| 2 | COPX + ITB |
| 3 | GDX + ITB + DIS |
| 4 | VGT + COPX + ITB |
| 5 | DE + ITB + DIS |
| 6 | COPX + ITB + DE |
| 7 | COPX + ITB + DE + DIS + IYT |
| 8 | VGT + ITB + DIS |
| 9 | COPX + ITB + IYT |
| 10 | GDX + COPX + ITB |
| 11 | COPX + DIS + IYT |
| 12 | VGT + GDX + COPX + ITB |
| 13 | DE + ITB |
| 14 | VGT + GDX + DIS |

The future shortlisting procedure must be data-driven and may promote groups outside this list. Avoid replacing a VGT/GDX bias with an ITB/COPX bias. For clarity, VGT + GDX and the all-seven configuration are additional reference cases, not guaranteed finalists.

## 3. Lightweight operational preflight — reuse existing infrastructure

This is a brief readiness check, not an engineering audit or implementation phase. Begin optimization as soon as relevant checks pass.

- Inspect Git state, base commit and project instructions. Locate the existing D1 runner, multi-security shared-pool runner, GPU optimization entry point, current optimization standard, existing run manifests and data tooling. Record authoritative paths and commands. Verify the appropriate current main baseline contains the latest applicable optimization-standard changes, including sealed-form outcome identity regression requirements; do not assume a prior merge occurred. Do not reconstruct historical research or review unrelated code.
- Use an isolated research branch/worktree, respecting project conventions. Do not overwrite or reset existing work, rewrite history, merge, or modify production behavior. Do not build a new engine, allocator, optimizer, GPU kernel, strategy implementation, or parallel framework.
- Reuse canonical D1 parameters, state machine, holding-time semantics, interest and execution model, risk metrics, StrategyLab/CLI reporting and existing GPU search workflow. Do not add Growth, averaging, early-exit/cooldown rules or new toggles. Identify the canonical variant and fingerprint using existing tooling.
- Reuse passing sealed-form CPU/GPU outcome-identity evidence when demonstrably applicable to the current engine/optimizer version, data semantics and parameter space. Run existing mandatory regression tests and only the additional representative checks required for new symbols, changed code or uncovered cases. Follow the current standard's coverage and tolerances. Actual trade identities, timing, exits, costs and relevant risk measures must agree; aggregate P&L alone is insufficient. Do not accept unresolved GPU mismatches or rebuild the test harness solely for this study.
- Check dataset availability, disk, GPU and existing checkpoint/resume mechanisms. Prefer existing GPU execution and valid caches. Avoid duplicating minute datasets or embarking on unrelated GPU tuning. Consider concurrency only if measured throughput and headroom justify it. Do not purge caches or install unrelated dependencies.
- Engineering is authorized only for a demonstrated blocker or essential reporting deficiency. Prefer existing configs, scripts and exports; if a narrow fix is unavoidable, document the failing behavior, smallest change and regression evidence. Missing optional diagnostics may be deferred rather than delaying optimization. Material strategy-semantic changes, new architecture or substantial engineering require separate approval. Continue unaffected research if feasible and report blockers explicitly.
- Establish a concise reuse/run matrix for the seven symbols (Section 6) before launching expensive jobs. Reference existing authoritative documentation and evidence rather than reproducing it. Record only study-specific decisions and actual results.

## 4. Data, dates, and leakage safeguards (mandatory)

### 4.1 Common chronological protocol

Use US exchange sessions and exchange-local timestamps (America/New_York) according to existing engine semantics. The requested common development/validation protocol for this study is:

| Purpose | Dates (inclusive exchange-local trading dates) | Assignment 01 |
|---|---|---|
| Development / optimization | 2016-01-01 through 2024-12-31 | Allowed for fitting and selection |
| Common retrospective validation | 2025-01-01 through 2026-10-23 | Sealed; do not evaluate performance or use for selection |
| Recent extension | After 2026-10-23 | Outside research validation; no selection use, no performance evaluation |

Use the existing project convention of the Oct 23, 2026 validation cutoff; never silently advance it. The 2016–2024 development split is the proposed common protocol for this study; verify its relationship to the current optimization standard. Earlier multi-ETF work may use another split; do not mix the two silently. If project instructions impose a conflicting binding split, document the conflict before optimizing and mark the affected work blocked pending a protocol decision rather than silently changing the dates.

- All comparisons must use a **common effective eligible trading interval** and equivalent warm-up policy. Audit actual per-symbol coverage first. If some histories start after the desired start, use available history before the first eligible entry only for causal state initialization; define an explicit common effective start only if coverage requires it and justify/report the loss of history. Never allow symbol-specific extra eligible years in the primary ranking. Report optional longer per-symbol training history separately only if it does not affect the common-window selection. Distinguish warm-up from scored trading time. Do not truncate silently to accommodate data errors.
- Keep the data end and selection boundaries explicit in configuration and tests. Freeze a manifest of raw dataset version, source, adjustment policy, effective dates, checksums/fingerprints, data coverage, engine hash, parameter domain, cost model, seed plan and scoring rule. Use training-only inputs/caches for all objective evaluations. Cache keys must encode the exact range and engine/data/config identity. If the storage format is a single file per symbol, explicitly enforce the date range on loading/evaluation; no duplicate files are required solely to enforce the split.
- It is acceptable to inspect validation-file metadata/coverage for readiness without computing or looking at validation-period returns, entries, trades, parameter rankings, charts, P&L or risk. Do not use any existing validation/full-period ranking to seed preferential candidates or tune parameters. Existing published/inspected historical VGT/GDX results (and the recent visual charts) mean this retrospective interval cannot honestly be claimed to be a pristine unseen holdout. Record known prior exposure; preserve the boundary prospectively and do not claim independent confirmation beyond what the protocol supports. Subsequent true prospective evidence is a separate matter.
- Preserve existing one-file-per-symbol and explicit date range conventions. If some required minute data is missing, use the project's established authorized provider/import path (e.g. existing Alpaca SIP tooling, if configured and appropriate) to fill the gap, without exposing credentials. Do not substitute screenshots, fabricated bars, daily approximations, different unapproved feeds, or silently switch source/adjustment policies. No unauthorized paid data purchases. If unable to obtain valid data, report the exact blocker and proceed with the remaining comparable work; mark coverage and cross-symbol conclusions provisional.

### 4.2 Data integrity

For each of the seven symbols, report source, granularity, file path/format, first/last timestamp, trading-session coverage, missing/duplicate/out-of-order bars, anomalies, trading calendar/half-days, timezone, split/corporate-action handling, and any relevant liquidity/data-quality concerns. Use the existing policy for dividends, costs, and split-adjusted execution inputs; ensure no artificial entries or returns due to splits or missing data. In particular verify IYT's historical split handling if applicable and all other symbols' corporate-action treatment rather than assuming it. Distinguish actual executable price series from adjustment conventions. Validate data and engine at date boundaries (no post-window fills or marks); explicitly document canonical end-of-window open-position treatment and report open/unrealized values separately where applicable. Do not use post-boundary prices to manufacture closed trades or to choose phenotypes.

## 5. Economics and risk protocol

Primary comparable baseline (confirm exact implementation against current project standards):

- Fixed nominal **$100,000 per trade**; no compounding, no leverage multipliers, no additional capital, no change in exposure based on personal portfolio. Standalone runs each have the same notional allocation and cost model. A subsequent shared-pool run will permit at most one full-size live D1 position across all members.
- **11% annual margin interest** using the canonical accrual convention, including weekend/calendar behavior, entry/exit handling and financed principal; document the exact convention used.
- **5 basis points per side** modeled execution cost/slippage, consistent with the recent optimization standard. Do not add a separate commission unless the canonical standard explicitly requires it; do not double-count slippage and costs. If there is a binding difference in current code, document and resolve before making comparisons, not after seeing results.
- Use the existing risk-metric implementation and its precise definitions; do not substitute close-only drawdown, realized P&L drawdown, MAE or another metric for a required risk measure.

Pilot risk thresholds (apply consistently and report feasibility for each standalone run; enforce the same caps at pool level later):

| Risk metric | Maximum |
|---|---:|
| Marked-to-market drawdown | $40,000 |
| Trade principal loss | $25,000 |
| Banked-capital drawdown | $25,000 |

An earlier standalone D1 study used a $35,000 marked drawdown criterion. Do not silently mix that older threshold with the newer pilot caps; use $40k/$25k/$25k as the primary research screen, and report pass/fail at $35k marked DD as a secondary diagnostic. These are research screens, not guarantees of future maximum loss. Report exact metric definitions, equity series, sampling resolution, sign conventions, treatment of costs/interest, and peak/trough timestamps. Calculate true intratrade/minute-sampled values where the canonical engine supports them; if only a proxy is available, mark it clearly and do not claim risk qualification. If a risk metric is ambiguous or missing, resolve against existing tested definitions or flag a blocker rather than creating a new interpretation. Preserve over-cap and negative results, with reasons; do not silently discard them.

## 6. Comparable standalone optimization (execute in this assignment)

### 6.1 Freeze the search specification before results

For the identical D1 architecture, use one justified, documented common parameter domain and comparable budgets per symbol, with per-symbol phenotypes. Inspect and reuse the project's established robust optimization method (including its current GPU implementation, convergence budgets, fixed seeds, sealed-form outcome identity tests, and chronological qualification). The previous Study 8-style sequence used broad Sobol coverage, multiobjective NSGA-II, staged parameter-neighborhood evaluation (16/64/128 samples), local refinement, and a robust-profit statistic such as `(median + 10th percentile) / 2`; verify the approved implementation and exact formulas rather than assuming these historic details remain current. Use the equivalent approved sequence as appropriate for D1. Document any necessary departures and why before the run. Do not recreate a weaker ad hoc grid or favor a previously optimized security.

- Use comparable initial sampling, optimizer population/evaluation limits, number of independent seeds, refinement and neighborhood budgets, chronological qualification rules, and convergence criteria for all symbols. Equal opportunity to search, not necessarily equal wall-clock time. If the approved workflow uses adaptive stopping, apply the same criteria and record realized budgets. If additional rounds are needed for fair convergence, use a predefined rule, not post-hoc favoritism. No invented hard trade-count/annual-return thresholds: adopt current documented qualification rules; if none exist, use an explicitly prespecified, conservative training-only viability criterion and report trade-count/annual/chronological coverage as diagnostics rather than quietly optimizing away bad periods.
- Use independent, causally evaluated chronological blocks within the development interval (as prescribed by the current robust method). Record precise cutoffs, initialization and carry policy. Do not reuse the official validation period for early stopping, optimizer decisions, parameter selection, thresholds or ranking. Avoid using future prices when constructing features or fills.
- Evaluate the same objective and risk constraints across all seven. Primary intent: maximize robust net P&L after costs and interest, under the three pilot risk caps, with training-only chronological and neighborhood robustness. Retain the risk/profit Pareto frontier and raw nominal results as well as robust scores. Use the approved selection/tie-break rule; if absent, prespecify a deterministic ordering by qualification/feasibility, robust net profit, lower banked and marked drawdown, lower principal loss, then stable phenotype identifier, all before performance runs. Do not optimize the user's profit-concentration preference at the single-symbol stage.
- Prior VGT/GDX phenotypes may be rerun as **separate historical references** if they can be evaluated on the identical development window without accessing sealed data. Label their known selection history. Do not grant extra warm-start budgets or use prior results selected on the validation/full-period window as primary candidates. Reuse an archived training-only search as the primary baseline instead of repeating it when equivalence can be demonstrated. This applies to every symbol, not just VGT/GDX. Record existing baseline references but do not alter them.

**Mandatory reuse-first decision per symbol:**

1. Locate existing standalone D1 searches, including any previous work on the five newly emphasized symbols. Record run IDs, source paths and original selection history. A historical phenotype alone is not evidence of a comparable optimization.
2. Verify identical effective scored interval/warm-up, data version or proven data equivalence, canonical D1 semantics and fingerprints (or tested outcome equivalence), costs, risk caps, parameter domain, objective, robustness/qualification rules and comparable search budget/coverage. Confirm selection did not use sealed or full-period data and required outputs and regression evidence are available or reproducible. Different Git hashes alone do not require a rerun when tested equivalence is established; undocumented equivalence is insufficient.
3. Classify each symbol as `REUSE`, `REUSE_WITH_TARGETED_REPLAY`, `NEW_GPU_SEARCH` or `BLOCKED`. Prefer targeted training-only replay/export or bounded missing-stage work over a fresh search when equivalence can be established without changing selection or granting additional unfair search effort. If an archived search is substantively incompatible or its selection provenance is unknown, execute a fresh comparable search. Do not cherry-pick favorable archived results; apply one predeclared selection procedure to eligible archives.
4. Execute missing searches using the existing GPU optimizer. For reused results report original effective search budget, provenance, applicable verification evidence and any targeted replay. For new results report actual budget and commands. Equal methodological opportunity matters, not equal amounts of newly consumed GPU time. Do not force a full VGT/GDX rerun merely because this is a new study.
- Use the existing verified GPU optimizer as the default for all new expensive searches. If unavailable or required identity checks fail, identify the specific blocker; use the verified canonical CPU path only if comparable methodology and budgets remain feasible. Do not quietly cut a budget for one symbol to finish. If time/resources/data prevent full comparable optimization, checkpoint and report completed versus pending work and the exact restart command, rather than claiming completion. No arbitrary changes to optimization architecture, scoring, or constraints after observing results.

### 6.2 Candidate freezing

For each symbol, freeze one primary feasible phenotype (if one exists) selected by the predeclared method, plus up to two genuinely distinct robust alternatives if supported by the search. Preserve full parameter JSON, stable identity/fingerprint, rank, training objective, neighborhood evidence and reason for selection. Primary selection must not favor signal timing versus other symbols at this stage. Record rejected, infeasible and no-trade candidates in the frontier/diagnostics.

If a symbol has no qualified primary, do not force a production-worthy phenotype, exclude it silently, or substitute a parameter set derived from the validation period. Freeze a clearly labeled diagnostic candidate from the prespecified training ranking when available (even if infeasible), for later exhaustive screening with appropriate caveats; otherwise mark it blocked. Standalone weakness does not by itself prove a symbol cannot contribute to a shared pool. The later 120-combination ledger must distinguish executable qualified candidates, diagnostic-only candidates, and missing-data/engineering-blocked combinations. Preserve all seven as research universe members until the appropriate screening step.

### 6.3 Required training reports

For every symbol's primary (and any diagnostic fallback; alternate summaries as appropriate), produce reproducible full-period training results and annual/per-trade tables. Include at minimum:

- Gross P&L, modeled costs, margin interest, net realized P&L, unrealized/end-of-window treatment, total and annual net returns using explicit denominator, trade count, win rate, mean/median trade P&L, profit factor, largest winning and losing trade, holding duration in calendar days and sessions, average and maximum hold, time invested/eligible-session utilization, and exposure/idle time. Distinguish no trades from missing values, and undefined ratios from zeros. Include years with zero trades.
- The three canonical downside metrics, peak/trough and worst-trade identifiers, maximum realized losing streak/cumulative realized-equity drawdown if already supported (distinct from banked-capital/principal-loss definitions), and per-trade MAE in dollars and percent, timestamp of MAE, and peak-to-trough trade drawdown when supported. Include the metrics for profitable trades too. Do not conflate principal loss with giveback of unrealized gains.
- Full machine-readable trades with symbol, phenotype ID, entry/exit timestamps (ET with timezone or explicit UTC), execution/mark prices, quantity/notional, entry/exit reason, durations, gross and net P&L, costs, interest, MAE and peak-to-trough measurements, and relevant status flags. Identify terminal open or synthetic-close rows explicitly according to canonical policy. Report any unavailable metric with its reason; do not manufacture values.
- Annual chronological breakdown; sample sizes; subperiod/seed results, search evaluation counts, convergence traces and timings, neighborhood median/P10/robust score and risk qualification as applicable, nominal-versus-robust results, and reproducibility checks. Include exact command/config to reproduce each frozen result with explicit range.
- Training-only raw D1 signal/eligibility event trace or the closest canonical diagnostic export available, if it can be generated without changing trading semantics. Record what event types mean (entry opportunity versus actual standalone entry, re-entry/continuation, eligible window, end reason, trade state). Avoid enormous dense minute exports; use event/interval formats or existing reproducible command references. If the engine cannot currently expose all relevant independent eligibility events, document how a later assignment can instrument them without altering semantics; do not implement a new allocator or infer actionable future signals from actual fills alone. This is preparation for assignment 02, not overlap analysis.

## 7. Future shared-pool metrics to preserve in the schema (do not run now)

The subsequent stages must be able to compute aggregate net P&L after costs, all three risk measures at pool level, year-by-year realized results, per-security executed trade count, signed net contributions and share of positive contributions, realized losses, occupancy both as a fraction of pool occupied time and total tradable time, entry collisions, rejected opportunities, shadow eligibility, and counterfactual net P&L of rejected trades with limitations. Avoid misleading percentages when aggregate net profit is nonpositive or offset by large losses; report absolute contributions alongside shares. Use a fixed-allocation, causal simulation and preserve deterministic tie-break ordering. Assess marginal contribution by leave-one-symbol-out reruns (not by simply subtracting a constituent's booked P&L); report differences in net P&L, risk and utilization. Profit concentration is a preference/diagnostic when comparing otherwise comparable outcomes, not a hard cap or mandatory equal weighting. A rough 40% single-symbol profit-share flag can be reported later, not used as a gate.

## 8. Required deliverables and handoff

Use a new research directory consistent with the actual repo conventions (suggested: `research/multi-security-d1-pool/`, subject to verified conventions). Do not overwrite existing `research/multi-etf-d1` or other artifacts. Keep large raw input datasets and regenerable large caches outside Git and the handoff ZIP. Use machine-readable results with schema/units documented. At minimum produce the following (equivalent existing convention names acceptable; list actual paths):

| Artifact | Required contents |
|---|---|
| `REPORT.md` | Executive summary; exact scope/status; preflight; data readiness; economics/splits/risk definitions; method, budgets, GPU/CPU parity and outcome-identity evidence; seven-symbol comparable table; risk/robustness findings; negative/blocked results; limitations; next assignment recommendation. No conclusions based on validation data. |
| `PROTOCOL.md` | Frozen design, primary/secondary criteria, data and dates, canonical strategy/engine and cost semantics, parameter domains, search schedule/seeds/budgets, chronological checks and explicit leakage guards. Record predeclared changes, if any, with timestamps/reasons. |
| `manifest.json` | Research/run IDs; Git base and final commit or working tree identity; commands/configs; dataset hashes/coverage; engine/optimizer fingerprints; cost/risk definitions; date boundaries; seed/budget plan and actual execution status; reproducibility/checkpoint locations. No secrets. |
| `DATA_AUDIT.csv` or JSON | One record per symbol with common-window eligibility, metadata, data integrity results and blockers; include a reuse/run decision matrix here or in the manifest. |
| `standalone_summary.csv` | All seven symbols, actual scoring ranges, candidate status, primary/diagnostic IDs, robust and nominal performance, risk metrics, threshold flags, interest/costs, activity and counts. |
| `frozen_candidates.json` | Versioned parameter JSON, canonical identifiers, primary and alternate/diagnostic flags, eligibility/qualification, frozen selection rationale, hashes and reproduce commands. Explicitly record missing candidates. |
| `trades/`, `annual/`, `robustness/`, `signals/` | Full primary/diagnostic training trade logs, annual tables, neighborhood/frontier/seed/convergence evidence, available event traces and schema or reproducible command references. No validation-period outputs. |
| `VERIFY.md` | Tests and exact commands/results; CPU/GPU sealed-form outcome identity; leakage/date-range regression; data/action boundary handling; deterministic rerun verification; limitations. Include actual measured evidence or references to verified applicable existing evidence, not just planned tests. |
| `NEXT.md` | Precise handoff for assignment 02, unresolved issues, expected next-stage inputs, recommended event-instrumentation approach if missing, and reproducible restart commands for incomplete work. |
| Checksum manifest | SHA-256 for delivered handoff files and references to external large data/checkpoints. |

Create a compact ZIP handoff containing the report, protocol, manifest, summary, candidates, trades, annual results, robustness/verification/next-step evidence, schemas, and necessary small artifacts. If a large export is impractical to include, provide a reproducible command, exact local path and checksum in the ZIP and explicitly list exclusions. Verify ZIP integrity and checksum manifest. Include the resulting absolute ZIP path, file size, SHA-256, branch/commit status, and a concise terminal summary. Commit narrowly scoped appropriate research code/configs and small documents on the isolated branch if consistent with project conventions; never commit raw datasets, credentials or large caches; do not push/merge/deploy without approval.

## 9. Completion criteria and stop rule

Assignment 01 is complete only if the canonical strategy, date isolation, economics and risk definitions are verified; all seven symbols have valid common-window data and comparable training searches (qualified archived searches or newly executed searches); selected primary/diagnostic phenotypes are frozen reproducibly; required tests and evidence pass; and the handoff ZIP is valid. Negative or infeasible optimization results are scientifically valid and do not by themselves make an otherwise correctly executed study incomplete.

If blocked or partially complete, state precisely what was completed, what was not, why, whether comparisons remain fair, and how to resume. Never fabricate data, metrics, test passes, optimizer output, or presumed execution. Do not continue automatically into assignment 02 or beyond. Stop after the deliverables and summary. The next research assignment will be authorized separately.
