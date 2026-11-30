# Claude Code assignment — QQQ multi-hour trading research: Priorities 1 and 2

## Assignment and stopping point

Execute **Priority 1 (data and infrastructure)** and **Priority 2 (market-behavior and execution-feasibility study)** of a new, independent QQQ short-term trading research program. Do the work in this assignment, not merely propose how it could be done. Deliver a reproducible backend research package and a written report. Stop at the end of Priority 2 for user review.

The central question for the overall program is:

> Can a long-only strategy explicitly designed to capture multi-hour momentum or dip-recovery movements in QQQ generate enough gross edge to overcome realistic execution costs and deliver substantial, chronologically persistent net profit with acceptable drawdown?

Our intended trading horizon is **1–4 regular-session trading hours**, with 6–8 trading hours and occasional overnight holding investigated separately. The goal is NOT to maximize trade frequency, force a particular win rate, capture an arbitrary 0.5% profit per trade, or find another multiweek strategy disguised as intraday trading. Net profitability and risk are central. More compute is welcome if it improves the quality of the research; compute is not itself evidence of a market edge.

**This assignment is a data/infrastructure and development-only descriptive feasibility study, not a strategy search or phenotype-selection study.** It does not authorize optimizing entry or exit parameters, choosing a winning strategy, evaluating new setups on 2025–2026 prices, beginning Priority 3, or deploying anything. The purpose is to establish a reliable foundation and determine which hypotheses merit a subsequent explicitly authorized optimization.

## 0. Scope, governance and repository protection

### 0.1 Mandatory read and adoption workflow

Before substantive work, identify the actual repository, branch, working tree, and relevant project instructions. Read in full:

- `CLAUDE.md` and any applicable nested instructions; repository research workflow and context-recovery instructions.
- `docs/research/OPTIMIZATION_STANDARD.md` **as currently registered in this checkout**, its version registry, `STUDY_PROTOCOL_TEMPLATE.md`, the `STANDARD_ADOPTION` template, and the preflight implementation. The last version supplied to the user was 2.0.0 (2026-11-09); do not assume it is still current, or copy historical rules over a newer registered standard.
- The current GPU optimization documentation, benchmark and parity records, implementation notes, recovery procedures, and any newer optimization-methodology documents that govern this repository. Discover their real paths; do not assume a particular GPU backend, machine path, or measured speedup.
- The completed prior VGT studies and their relevant source, as described in §1.

Use the current standard as the authority for all applicable requirements. Create a new study-local protocol from the current template (or the documented diagnostic equivalent), a `STANDARD_ADOPTION.json` where required, a compliance map with explicit [M]/[S]/[R] coverage and justified non-applicability, and run the prescribed preflight. Use the actual registered hashes and UTC read/adoption times. Enforce the applicable adoption and door checks in new runners. Do not edit the standard, its registry, the preflight, or existing frozen studies to obtain a pass.

This assignment intentionally makes no search, ranking, threshold selection or architecture selection based on market outcomes. Fixed, predeclared diagnostic measurements are not selectable phenotypes. Use the repository's appropriate scope for development-only diagnostics and infrastructure work; if the current standard requires an adoption manifest/preflight for this scope, satisfy it. If its schema is designed for search studies, record the exact non-applicability and use its supported diagnostic path, if one exists. Do not fabricate a primary, a shortlist, earlier-fold optimization results or a user-approved departure. If a desired diagnostic is classified as a new optimization by the actual standard, do not perform it under a diagnostic label: document the issue and leave it for Priority 3. No mandatory requirement is waived by silence in this assignment.

Freeze the measurement protocol, diagnostic settings, baseline comparisons, inference plan and resource contract before substantive market-outcome analysis. Engineering fixtures, data-quality checks and performance pilots may precede the freeze as the standard permits; keep outputs and provenance and do not use outcome-bearing pilot results to choose diagnostic settings. Preserve failures, record amendments append-only, and never loosen a criterion after seeing results. Use the repository's required write-once records, checksums, seals and local commits, where applicable.

### 0.2 Isolation and authority

- Use a new research namespace, suggested `research/qqq-multi-hour-feasibility/`, and a separate source namespace if new code is necessary. Save this assignment verbatim in `brief/BRIEF.md`. Select an appropriate new branch/worktree according to repository conventions; preserve all unrelated work.
- Do not modify daily D1, existing Growth strategies, N/original, the completed VGT intraday studies, frozen phenotypes, prior data pins, or prior CPU/GPU implementations merely to support this investigation. Prefer read-only reuse of proven utilities. If new backend adapters are needed, isolate them and prove non-regression.
- No GDX, SPY, IWM, VGT optimization, stock screening, pooling, new leverage, options, short selling, ML, or live execution. QQQ is the explicitly chosen research symbol. Existing VGT study numbers may be quoted as historical context, not reselected or treated as a matched QQQ control.
- Do not push, merge, open a PR, or deploy unless separately authorized. Local commits needed for auditability are allowed. Do not make paid subscriptions, purchases, or data-provider changes without approval. Use existing authorized data access and never expose credentials in reports or logs.
- All research is headless/backend work. Deliver Markdown, JSON/JSONL, CSV and code only. **No charts, plots, images, screenshots, dashboards, HTML visual reports or PDFs.** No Strategy Lab or browser-driven backtesting.

## 1. Reconstruct the prior evidence (brief, not a new VGT study)

Inspect the actual completed artifacts for `research/intraday-d1-vgt/` and `research/intraday-dip-recovery-vgt/` (or their verified current locations), including their protocols, reports, detailed tables, audits, sealed selections and execution code. Also inspect the relevant daily D1 and Growth rule definitions and current optimizer/GPU records. Record source paths and revisions. Do not reopen their sealed stages or change them.

Verify the following starting evidence; these are context, not QQQ performance assumptions:

- The first VGT Intraday D1 study retained canonical D1 semantics with intraday periods and found no qualifying robust configuration; the best near-miss was daily-like, with long holds and inadequate neighborhood profit.
- The second VGT short-term study enabled unconditional protective stops and same-period trading, tested legacy H/U and continuation separately, and used completed-minute trailing updates. The unconditional-stop ablations substantially reduced profits for several fixed vectors. Do not interpret that as proof that unconditional stops fail for every possible architecture.
- The exploratory high-frequency VGT phenotype had a median hold of about 104 minutes, approximately 145 trades/year, development net of about $98,690 at 2 bps/side, $20,688 at 5 bps/side and −$108,784 at 10 bps/side; validation at 2 bps was weak and historical $100,000 order capacity was questionable.
- The second study's primary earned about $85,809 in development and $5,645 in 2025–2026 validation; 2020 supplied about 66% of development net. Its independent earlier-cutoff procedure exceeded the $35,000 drawdown ceiling and lost money in 2022–2023. Verify rather than blindly reproduce these figures.
- The previous studies do not establish that all multi-hour strategies are unviable. They tested specific VGT entry/exit designs. The new research tests different market behavior in QQQ and keeps both momentum and reversal hypotheses open.

Record which tools and algorithms are reusable and which assumptions must change for a genuine multi-hour engine. Do not claim that later GPU optimization performance, profitability or chronological robustness transfers automatically to QQQ minute data.

## 2. Priority 1A — QQQ data audit and canonical research inputs

### 2.1 Data coverage and chronology

Use the canonical QQQ input and the repository's approved ingestion/refresh workflow (Alpaca SIP 1-minute OHLCV where available). Locate and inspect data manifests, feed, bar timestamp convention, adjustment mode, corporate-action registry and calendar coverage. If QQQ is not present or is incomplete, acquire missing data using the already-authorized repository workflow if possible. Verify actual symbol identity and feed. Preserve all earlier pinned inputs; do not silently overwrite an existing canonical file or truncate history. Follow the established single-file-per-symbol convention where applicable; study-local immutable byte-prefix projections/doors are allowed and do not replace canonical storage. If acquisition is blocked, report exact missing intervals, provider/access limitations and the work that can still be completed. Do not substitute another ETF or data feed silently.

- **Development:** first actual session on or after 2016-01-01 through 2024-12-31 (normally 2016-01-04 onward). All market-behavior analysis in this assignment must stay inside this period.
- **Future validation:** 2025-01-01 through the latest verified complete 2026 session. Record the endpoint from metadata/timestamps/approved ingestion validation, not from analysis of post-2024 prices. Do NOT run strategy or opportunity analysis on this window now.
- Prepare or verify physically bounded development doors and, where useful for later work, earlier-cutoff prefixes matching the current standard (historically C19, C21, C23). Their existence does not authorize a search or a fold-selection procedure now.
- Hash and record file provenance, byte count, row count, first/last timestamp, complete regular sessions, feed, adjustment mode, and cutoff. Verify that every development analytics/benchmark runner can only access the development prefix, not merely filter a fully parsed full-history file. Metadata-only integrity/coverage verification of later data is allowed; do not print or analyze post-2024 price/return values. Ingestion integrity checks should not expose validation-period market outcomes to design decisions. Keep prior-exposure disclosure explicit. This is not a universally untouched holdout.

### 2.2 Audit and fix only study-local data defects

Check duplicates, ordering, OHLC consistency, negative/invalid prices or volume, timezones and DST, holidays, early closes, missing entire sessions, missing individual minute bars, the closing print and extended-hours handling. Distinguish legitimate no-trade minutes from possible missing data. Record regular-session completeness by year, available-bar share and any suspect sessions. Do not manufacture bars or fills. Investigate outliers and corporate actions using the official repository registry and source metadata, not manual price smoothing. Explain the treatment of distributions, ex-dividend gaps, splits and held positions; do not mistake a corporate action for a tradable dip. For price-return diagnostics without dividends, label the convention. If data quality is inadequate, do not produce a confident feasibility verdict.

The main analysis uses regular-session observations (09:30 ET to scheduled close) including the repository's documented closing-print convention. Extended hours are not an execution venue in this study. Compare same-session and cross-session observations separately. Define trading time as scheduled regular-session minutes, not elapsed wall time and not count of nonempty bars. Report actual elapsed time as well. If a requested horizon ends during a missing minute, predeclare a conservative next-observed executable rule and tolerance; report actual delay, censor unavailable observations, and never interpolate.

## 3. Priority 1B — Execution economics and capacity

We intend to compare later strategies on a **single fixed $100,000 principal/notional slot**, no compounding, no overlapping funded positions, long-only QQQ. The reference risk ceiling for later optimization is **maximum minute-marked drawdown ≤ $35,000 on that fixed $100,000**, not percent of peak equity. Verify current standard wording. No claim that an isolated event's MAE or a sample of forward returns establishes compliance with this portfolio-level drawdown limit.

Use harmonized research assumptions of 11% simple annual margin interest (calendar-night convention as in D1, zero for same-day round trips; disclose broker-specific settlement/debit assumptions), and 5 basis points per side for the comparable base case. Include 0 (idealized), 2, 10 and 20 bps per side and 14% financing sensitivities as applicable. These are execution-friction scenarios, not commissions, and do not establish realized execution cost. If the current standard prescribes further stresses, retain them in the protocol where applicable. Round-trip friction is approximately twice the per-side rate; use exact price/share accounting in any funded replay.

### 3.1 Liquidity and execution evidence

Measure for QQQ using development data:

- Regular-session dollar volume by year, time of day and volatility regime: median, p10, p25, p75, p90; sparse-minute coverage; opening/closing and early-close effects.
- For a $100,000 order, the ratio to observed minute volume and trailing causal volume (e.g. preceding 5 and 30 regular-session minutes). Report the proportions above 5%, 10%, and 25% of these proxies, and the distribution of notional implied by 5% and 10% participation. These thresholds are diagnostics, not liquidity guarantees or strategy gates.
- Distinguish information known before a decision from ex-post realized volume. If estimating capacity over a future 5-minute execution window, label it a descriptive execution feasibility proxy, not information available at order placement. Do not assume one can fill the full order at a single bar price.
- Minute high-low ranges and a documented spread proxy if useful, with limitations. A bar's range is not its bid-ask spread. If an estimator such as Roll's is used, disclose its assumptions, non-estimable cases and regime/time sensitivity; do not assert that it measures actual spread.
- Audit whether historical SIP quotes or tick-level trades are already accessible with current authorized credentials/data. If accessible without a new paid service, a bounded, predeclared development-only sample may be used to estimate contemporaneous spread, quote coverage and execution proxies by year/time/regime. Record quote feed, timestamps, as-of alignment, NBBO definitions, stale/locked/crossed quote policy, quote sizes and sample coverage. Do not conflate quote size with executable depth for an entire order. If absent, clearly label OHLCV-only limitations and specify what a later quote-data study would need. No live or validation quotes are needed.

Distinguish a passive target fill, marketable exit and protective stop-market execution in the feasibility discussion. Touching a bar high is not proof a resting limit order fills. Gaps can produce losses beyond a stop threshold. Do not promise attainable 2 bps/side, or claim QQQ is immune to slippage simply because it is liquid.

## 4. Priority 1C — CPU/GPU readiness, parity and throughput

Apollo is the intended research host; check actual hardware and software rather than assume their state. The user has an RTX 5090 and has implemented GPU optimization for other trading workloads. Reuse the current supported GPU backend when it is semantically compatible. A fast daily or pooled kernel is not automatically suitable for a stateful minute engine. Do not conflate a genetic optimizer, a point-evaluation backend, and vectorized descriptive analytics.

### 4.1 Benchmark scope (no strategy optimization)

1. Inventory available CPU evaluator, GPU kernel/backend, data packing, device memory limits, dispatch and batching model, cache identity, numeric precision, determinism, timing methodology, CPU fallback, and checkpoint/recovery support. Determine what can genuinely be reused for 1-minute QQQ. Document known gaps (minute-level state transitions, active stops, sparse bars, trading clocks, stop/target event ordering, financing, same-bar ambiguities, and marks).
2. Benchmark the actual Priority 2 analytics on representative development-only data. If a verified minute-level simulator already exists, also benchmark representative *fixed*, predeclared stateful workloads resembling later momentum/reversal use (no ranked P&L output). If the existing GPU path cannot execute these semantics, implement only a minimal isolated benchmark/proof-of-parity adapter if useful and reasonably bounded. Do not build an entire new strategy engine, full genetic optimizer, or all exit architectures now. A documented CPU-only finding is an acceptable result.
3. Use representative mixtures of quiet and active inputs, plus synthetic fixtures with known outcomes. If using real development windows in timing runs, report throughput and equality/checksum information rather than selecting parameters from performance results. Measure both kernel-only and end-to-end time (data transfer, packing, initialization, batching, synchronization, result aggregation, any cache effects). Distinguish fresh evaluations from cache hits. Use repeat runs, warm-up, varied batch sizes, CPU worker counts, and sustained workload measurements. Report wall time, evaluations/s or observations/s as appropriate, CPU/GPU utilization, device memory/VRAM, aggregate process/cgroup memory, I/O and numerical parity. Do not multiply throughput by an assumed 10× speedup.
4. Parity is required before calling a GPU path usable. Test same inputs/outputs against the canonical or independently verified CPU reference, including exact decisions, state transitions, fill timestamps, reasons, trade counts, marked P&L and drawdown wherever a simulator is benchmarked. Follow the standard's numeric tolerance/cent-level or exact requirements; disclose differences, do not hide floating-point decision discrepancies behind matching aggregate returns. Include adversarial cases near thresholds, a missing bar, a gap through a stop, entry near close, overnight financing, a split fixture, stop/target touched in the same bar (where supported), and carry across boundaries. Benchmark only semantics actually implemented and proven. Do not claim parity for future features that have not been built.
5. Document which later architecture(s) can run on GPU as-is, which need a new kernel or changes, and what verification must precede any substantive strategy search. Estimate later computational effort from measured throughput, with assumptions and uncertainty, not a committed Priority 3 budget.

### 4.2 Resource and recovery contract

Follow the current optimization standard and actual GPU project safety instructions. The last supplied standard required one aggregate systemd user slice with `MemoryHigh=44G`, `MemoryMax=48G`, `MemorySwapMax=0` for all study processes combined, with Claude, tmux and host services outside. Apply the current registered contract; do not raise these limits without separate authorization. Establish a pre-limit dispatch guard, bounded queues/caches and controlled GPU batching with VRAM headroom for concurrent host activity. Benchmark safe worker counts and batch sizes instead of allocating RAM/VRAM merely to fill them. Do not stop or interfere with other active user research jobs; identify contention and report it or use a safe reduced configuration.

For sustained jobs, persist incremental records, bind caches to input/code/protocol digests, checkpoint deterministic state, test interruption and worker failure/resumption as applicable, fail cleanly rather than hang, and avoid automatic OOM restart loops. Report actual observed resource usage and the chosen execution path. No unapproved operational changes to host-wide services or GPU drivers.

## 5. Priority 2 — Development-only market-behavior measurements

The analytical aim is to determine whether there is enough **causally observable, economically meaningful** QQQ movement at multi-hour horizons to justify designing a strategy. Do not confuse the existence of a large realized price range with a signal that could have captured it. Both upward momentum and dip recovery must receive comparable analytical attention; neither can be dismissed solely because the earlier VGT reversal study failed.

### 5.1 Freeze the diagnostic design before reading outcomes

Define a modest, fixed diagnostic panel rather than a large combinatorial parameter search. The following is the proposed measurement design; use exact formulas and a fixed grid in the frozen protocol. Adapt only for implementation correctness, actual data availability, or requirements of the current standard, before substantive outcomes are read, and document why. The example thresholds below are **diagnostic bins, not optimal strategy settings**. No cell is selected as a winning phenotype, no ranking by future returns, no profit-driven grid extension or post-hoc narrowing. Publish every predeclared cell, including empty cells.

- Observation horizons: 15 and 30 minutes as comparison/control; **60, 120, 180 and 240 trading minutes as primary**; 360 and 480 trading minutes as extended. Include optional next-session open/close reference outcomes only if predeclared. Keep same-day and overnight/cross-session results distinct. For the primary panel, require the entire forward horizon to fit in the entry session; do not turn an infeasible 8-hour same-session observation into a fabricated session. The 480-minute horizon necessarily spans sessions. Report late-session signals and their censoring separately rather than letting eligibility produce hidden selection bias.
- Lookback scales for descriptive setups: 15, 30, 60 and 120 trading minutes, plus opening-range behavior using a fixed first 30-minute window. Use completed observations only; do not use an unfinished future high/low. For event lookbacks, specify whether cross-session history is included; default same-session for primary diagnostics, separately labeled cross-session comparison if justified. Require adequate historical coverage and warm-up.
- Fixed return/drawdown bins in percentage points: e.g. 0–0.25, 0.25–0.5, 0.5–1, 1–2 and ≥2% (sign handled separately); define edge inclusivity and report all bins. Use predeclared volatility-normalized descriptions based on trailing observable volatility, not future market information, if useful. Do not optimize the bin edges.
- Predetermine annual reporting, broad regime/time-of-day strata, nonoverlap and clustering rules, and comparison methodology. Estimate descriptive uncertainty with a day/week/block-aware method rather than treating minute rows as independent trials. Record seed, block length and number of bootstrap replicates if used. If inference is not credible for sparse cells, label insufficient evidence rather than invent a significance threshold.

### 5.2 Baseline: how much movement actually occurs?

Measure distributions of trailing and forward returns, high-low range, directional movement, MFE and MAE over each horizon on a fixed clock sample (e.g. completed 15-minute anchors) and/or a nonoverlapping sensitivity sample. Define executable entry proxy as the first eligible observed trade after the anchor; time exits use the first eligible observed trade at or after the horizon, not the most favorable future price. Respect session closing and missing data rules.

Report mean, median, quantiles (at least p10/p25/p75/p90), positive share, net return under declared cost scenarios and sample counts by horizon and year. For intrahorizon maximum/minimum, report extrema as descriptive potential and adverse excursion, **not attainable realized profit**. Measure how often excursions reach +0.25%, +0.5%, +1%, and +2% after entry and the corresponding adverse excursions; optionally first-passage ordering and time-to-target if determinable. Do not turn target-hit frequency into a trading win rate.

### 5.3 Growth-style momentum diagnostics

Measure forward return distributions and adverse excursions after observable upward behavior, separately for at least:

- Positive trailing returns at fixed lookback scales and magnitude bins, including comparison with neutral/negative return bins.
- First completed-minute close above a fixed previous-window high (breakout), excluding current minute's high from the reference; opening-range breakout after the first 30 minutes are completed.
- Pullbacks within an already observable positive trend, followed by a confirmed recovery. Define the trend, pullback and recovery causally using fixed reference windows/bins. A pullback recognized only after a future rebound is not an eligible historical signal; the anchor must be at the confirmation time.

The outcome must begin **after** the setup has been observed, at an executable proxy price. Report continuation and failed-breakout behavior, horizon dependence, return distribution versus matched baseline, and MAE/MFE. Do not use the final return of the current session to classify an entry-time regime.

### 5.4 Dip-recovery diagnostics

Measure the behavior after declines from an eligible prior high, keeping simple dip entry, stabilization, and rebound confirmation distinct:

- First completed-minute close into a fixed drawdown bin below a causal trailing high.
- A predeclared stabilization observation (e.g. no new observed low for a fixed short interval) after a qualifying dip; observation time is when stabilization is actually known.
- A predeclared rebound confirmation after the dip, relative to a low observed up to that time. The arming and subsequent rebound semantics must be causal; record the actual signal time, confirmation delay, reference high and low. Do not buy at the retrospectively identified trough.

Compare confirmed outcomes to unconfirmed dips and to the relevant unconditional baseline. Keep the timing differences explicit; a confirmation is a new anchor, not permission to credit the preceding rebound. Use a fixed common set of bins or clearly justified diagnostic settings for momentum and reversals. Measure further declines after entry, time to recovery, forward drift and conditional excursions by depth, horizon and observable trend/volatility state.

### 5.5 Descriptive target/stop economics, not optimized exits

For each major event class and horizon, report how frequently an executable entry is followed by enough favorable movement to cover the modeled round-trip friction, and the time and adverse movement associated with such excursions. A fixed predeclared barrier panel may be used for descriptive first-passage counts (e.g. +0.25/0.5/1/2% favorable barriers with matched adverse bins); do not optimize the levels, select a best pair, generate a parameter frontier or call a barrier an executed strategy. If favorable and adverse barriers are touched in the same OHLC minute, classify as ambiguous and report conservative adverse-first and optimistic bounds separately; never assume the favorable ordering. Open gaps and missing minutes must be explicit.

This analysis is meant to inform later testing of fixed take-profit targets, trailing exits and protective stops. It is not a substitute for causal, capital-constrained replay. If an illustrative fixed-horizon cohort return is included, make clear whether it represents overlapping observations rather than trades. Do not sum simultaneous opportunities, annualize their mean as portfolio profit, or claim a backtested P&L/DD. Any future funded replay must obey one slot and the risk accounting standard.

## 6. Statistical interpretation and regime reporting

- **Avoid pseudo-replication.** Minutes and nested horizons are correlated. Define first-crossing/episode IDs, suppress repeated anchors from the same unresolved event under a frozen rule, report raw events, unique entry times, independent trading days/weeks/episodes and nonoverlapping sensitivity results. If setup types overlap, keep per-type counts and their intersections; do not add them as independent opportunities. Do not equate 734k or more minute observations with independent training examples.
- **Baseline comparisons:** use contemporaneously eligible unconditional clock anchors or a predeclared matched sample with similar time of day, year and trailing observable volatility. Report both absolute forward returns and differences relative to baseline. Long-only market drift can look like momentum or recovery; the conditional uplift must be distinguished from unconditional positive drift. Do not use a baseline selected for looking bad.
- **Market regimes:** report by calendar year (2016–2024), broad predeclared historical periods including 2020 crash/recovery and 2022 decline, and trailing observable volatility/trend categories. If using hindsight-defined regime labels for description, label them as noncausal and never feed them into entry rules. Show results with 2020 excluded as a descriptive concentration check, plus distribution across years rather than allowing one crisis to dominate.
- **Time of day:** separate opening, midday, late-session and cross-session effects. Report eligible population and censoring by horizon, since 4-hour same-session trades cannot be initiated at arbitrary times. Compare on matched eligibility or explicitly disclose selection effects.
- **Uncertainty:** provide block/cluster-aware confidence intervals or equivalent descriptive uncertainty for central estimates and conditional uplift where sample size permits. Record multiple-comparison risk, all fixed cells and null/negative findings. Do not claim a statistically validated edge from a favorable extreme, a positive historical median or a large sample of overlapping rows. No significance fishing, p-value-based pruning or automatic hypothesis selection.
- **Economics:** provide after-cost fixed-horizon outcome distributions and idealized/realistic sensitivity, not merely high-low excursions. Include financing for overnight observations under the agreed convention. Report the gross movement and cost headroom as distinct quantities. State whether net outcomes remain small relative to plausible execution friction, and whether $100,000 capacity evidence is credible. Actual market impact is unresolved unless supported by appropriate data/model.

## 7. Priority 2 report and decision checkpoint

Answer these questions directly, with tables and references to machine-readable evidence:

1. Is QQQ's 2016–2024 data adequate, and what is the verified future validation endpoint? Which issues remain?
2. How liquid is QQQ for $100,000 orders on the relevant historical minutes? Do the observed proxies materially reduce the capacity concern from the old VGT study? If no matched VGT data was analyzed, distinguish the comparison with the historical VGT report from a controlled comparison.
3. What is the distribution of 1–4-hour directional movements, separately for unconditional anchors, momentum and dip-recovery observations? Are 6–8 trading hours or overnight windows substantially different? Do not label the best-looking historical cell the winner.
4. How frequently do favorable moves exceed plausible round-trip friction, and how large are adverse excursions? How much does the conclusion depend on assuming 2 rather than 5 bps/side or on the fill assumptions?
5. Are effects visible in ordinary years, or mostly in a small number of crash/recovery episodes? What is the evidence strength in independent days/episodes, rather than minute-row counts?
6. Which *research hypotheses* should be carried forward to Priority 3 (both families remain in scope by default; findings can justify a user decision about effort)? What remains unproven? This is a reasoned recommendation for a later assignment, not an automated strategy/architecture selection or authorization to change future search ranges based on validation.
7. Can a GPU backend reliably accelerate the relevant minute workload? What speed was actually measured, what code is ready, and what must still be implemented and verified? If no suitable backend exists, identify a concrete next engineering step and CPU fallback.

Use the following qualitative verdict for the decision checkpoint (not a new optimization gate): **sufficient evidence to justify further research**, **tentative / execution- or data-dependent**, or **insufficient evidence for the tested horizon and observations**. Explain separately for momentum and dip recovery, and explain the practical economic evidence. Do not add numeric profit/activity gates, choose a phenotype, or promise deployment. A negative or inconclusive result is acceptable.

## 8. Future roadmap — context only, NOT authorized for execution now

- **Priority 3:** independently develop Growth-style momentum and Dip Recovery (D1-inspired) entry architectures for QQQ, with common bounded baseline exits, protected structural coverage and distinct behavior retention. Do not merely copy daily D1/Growth parameters. Do not eliminate an entry architecture solely because one baseline exit was unfavorable; later joint searches must retain a broad independent lane.
- **Priority 4:** study exit mechanisms separately, then compatible combinations. Fixed take-profit and trailing-profit stop are independently optional; protective downside control and an enforced upper holding-time bound remain mandatory in the proposed future architectures. The four profit-taking cases are (A) fixed target only, (B) trailing only, (C) both, (D) neither (protective stop plus bounded time exit). Test conventional, delayed-activation, volatility-adjusted, bounded-recovery and two-stage exit approaches in controlled structural tracks before introducing combinations. If both profit exits are enabled, first causally executable exit wins; ambiguous same-bar priority must be conservative and frozen. Net versus gross target definition, activation, fills and holding-time upper bounds must be specified later. Inactive conditional genes must not consume search budget.
- **Priority 5:** GPU-assisted independent discovery and informed joint entry/exit refinement within each strategy family; broad search and fair protected budgets, diverse phenotypes, no silent dependence on the top historical result. No cross-family pooled allocation here.
- **Priority 6:** final robustness and chronological evidence under the then-current standard: required earlier-cutoff repeats, parameter neighborhoods, qualification, execution stresses, tail-risk and cost sensitivity, continuous state, and one-time evaluation of development-frozen candidates on 2025–2026. **These requirements must be designed and frozen before any search in each later optimization study; Priority 6 is the final assessment, not permission to delay mandatory safeguards.** The current study does not open validation data for market analysis.
- **Priority 7:** compare and decide whether further prospective evaluation is warranted. No deployment approval is implied. Other symbols, pooling and portfolio integration remain separate future decisions.

## 9. Deliverables and acceptance

Put deliverables under the new research directory using the repository's actual conventions. At minimum:

- `brief/BRIEF.md`, `PROTOCOL.md`, `AMENDMENTS.md`, adoption manifest and compliance/preflight evidence where applicable, plus protocol/data/code identity and sealed outputs as prescribed by the current standard.
- `PRIOR_EVIDENCE_AND_INFRA_AUDIT.md`: source-backed VGT findings, current D1/Growth mechanism inventory, GPU/optimizer reuse map and known gaps.
- `DATA_AUDIT.md` and machine-readable data/door manifests: coverage, defects, corporate actions, source metadata, actual common complete endpoint and validation access policy.
- `GPU_READINESS.md` and benchmark CSV/JSON: workload definitions, tested paths, parity results, timing, throughput, memory/VRAM, containment, recovery and readiness limitations.
- `EXECUTION_FEASIBILITY.md` with cost assumptions, quote availability, capacity and spread diagnostics, and evidence versus assumptions.
- `MARKET_BEHAVIOR.md` and CSV/JSONL evidence: fixed diagnostic grid, event definitions, event/episode counts, baseline comparison, outcome distributions, same-session versus cross-session, year/regime/time-of-day attribution, censoring, uncertainty, costs, and negative/empty cells. Preserve a reproducible event ledger or sufficient row-level evidence to audit sampling and attribution.
- `REPORT.md`: concise executive summary, detailed findings, qualitative verdicts for both families, unresolved blockers, and a proposed Priority 3 scope for user review (not a new implementation prompt unless requested).
- `RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`, exact reproduction steps, tests, git/revision identity, result hashes, worktree status, resource usage and any remaining running jobs. If large data or logs are stored outside git according to repository policy, include exact paths and retention notes. A fresh reader must be able to resume later without redoing completed work.

Acceptance criteria:

1. QQQ canonical data coverage and development door verified, or missing access/data clearly identified without fabricating results. No analysis of new setup returns in 2025–2026.
2. Reusable backend and GPU capability measured, not assumed; any new code isolated, parity tested, and documented. CPU fallback allowed; no unrelated regressions or unauthorized host changes.
3. Momentum and dip recovery measured with causal, fixed diagnostic definitions, common horizons, baseline controls, and realistic economic interpretation. Forward extrema are not misrepresented as capturable profits. No strategy parameter optimization, architecture ranking/selection, or phenotype nomination.
4. Capacity and execution uncertainty at $100,000 transparently quantified; cost/financing assumptions distinguished from observed facts.
5. Current standard read and applied to this scope; no unauthorized departure; applicable governance, resource containment, provenance and reproducibility evidence retained; written and machine-readable output only.
6. Report sufficient evidence, tentative evidence, or insufficient evidence for the later research decision. Explicitly stop after Priorities 1 and 2. Do not proceed to Priority 3, tune any strategy, open validation for new candidates, or deploy without a new user instruction.
