# D1 Downside Protection — Assignment 1: Baseline, candidate audit, mechanism engineering and development screening

## 0. Authorization and objective

Work in the `margin-trading` repository on Apollo. This is the first assignment of a multi-stage research program to reduce severe individual D1 trade losses while retaining the profitability and robustness of N/original. The intended eventual work includes substantial separate and combined genetic optimizations, not just fixed-parameter overlays. This assignment establishes a verified baseline, a defensible reduced search space, the new opt-in mechanisms, development-only fixed-phenotype diagnostics, and a concrete optimization protocol for review. Do not start the full genetic search campaign yet. Do not reject a mechanism solely because it fails on fixed incumbent parameters.

The user is willing to spend substantial compute time to obtain better coverage and robustness. Do not artificially constrain the eventual searches to a small pilot or short wall-clock budget. More computation should buy independent search coverage, meaningful structural diversity and chronological evidence, not redundant evaluations or repeated looks at validation. Measure throughput and propose generous, explicit budgets and a staged execution plan. The user will review this assignment before authorizing the full search campaign.

Read `CLAUDE.md`, the current optimization standard and adoption procedure, authoritative New L0 methodology, GPU acceptance and parity documentation, research-date-range implementation and relevant study protocols before beginning. The current checked-out repository and its verified records are authoritative. Do not assume previously reported branches, hashes, filenames or acceptance status remain current. Use an isolated research branch and avoid interfering with active worktrees, GPU jobs, ongoing research, or the permanent Strategy Lab service. Preserve all sealed artifacts and existing production configurations.

## 1. Fixed research scope

The primary optimization subject is the N/original **portfolio architecture**, not the literal incumbent vector as the only searchable point:

| Component | Primary research treatment |
|---|---|
| D1 VGT | Existing retained parameter domains and new experimental mechanisms optimized independently of GDX |
| D1 GDX | Existing retained parameter domains and new experimental mechanisms optimized independently of VGT |
| Growth VGT | Exact existing N/original phenotype and logic frozen; included in every primary pooled simulation |
| Growth GDX | Excluded |
| Shared allocator | Preserve exact N/original funding, priority, eligibility, execution and accounting policies |
| New protective exits and re-entry mechanisms | D1 only, optional, security-specific |
| Portfolio-wide re-entry lockout | Out of scope; must not block VGT Growth or the other D1 security |

Use the existing shared fixed-capital slot ($100,000 per funded position under reference assumptions; verify), original financing and execution conventions, and original calendar-day maximum-losing-hold semantics. Do not change position sizing, leverage, allocation, or shadow/delayed-entry eligibility. Do not optimize Growth or prune Growth mechanisms. Standalone D1 VGT and D1 GDX runs are useful diagnostic controls, but primary rankings and eventual selection must come from the actual pooled simulation, where Growth competes for capital. Do not sum standalone results to approximate the pool.

N/original and New L0 are immutable historical benchmarks. A successful new configuration is a separately named research challenger, not an edit to either incumbent. Reproduce each according to its authoritative protocol; do not assume New L0 and N/original have identical data endpoints, engine assumptions or configuration. Record the exact phenotype IDs, effective fields, portfolio membership, data identity, engine identity and accounting conventions.

## 2. Data access and chronology — mandatory

Preserve one canonical minute-level file per symbol and the established explicit research date-range infrastructure. No additional permanent physical partitions or duplicate datasets. Verify that R1 (or the applicable immutable range definition) enforces:

- Development: 2016-01-04 through 2024-12-31, inclusive trading dates.
- Formal validation: 2025-01-02 through 2026-10-30, inclusive.
- Reserved final holdout / post-validation: 2026-11-02 through the latest common complete session for VGT and GDX.
- Full run: continuous simulation from the established historical start through the latest common complete session.

The last two windows are for later frozen-candidate evaluation, **not this assignment's screening or search**. Market data appends must not change R1. Use pinned date/byte-prefix identities and fail-closed data doors before parsing prices, including warm-up, GPU staging, caches, diagnostics and archived evaluation access. No validation or post-validation price-performance data in development decisions. A metadata-only coverage/hash audit is permitted according to the current standard. Do not refresh market data or alter existing data in this assignment unless separately authorized.

The user has already inspected the November 2026 GDX loss, which motivated this hypothesis, and much of 2025–2026 has been inspected in prior research. Record that exposure. Calling the reserved period a final holdout does not make the already examined November observations independent or pristine. Do not derive thresholds, choose mechanisms or set acceptance gates to avoid that particular loss. Future genuine prospective evidence requires a prior freeze and verifiable chronology.

For this assignment reproduce the development prefix of each required benchmark deterministically. Verify historical sealed validation/full artifacts by integrity and provenance rather than reopening the validation/holdout doors to generate new comparative outcomes. If existing engineering parity fixtures require later history, use the standard's expressly authorized sealed regression path isolated from development selection, disclose exactly what was accessed and why, and do not use its outcomes to set research parameters. If a necessary access conflicts with governance, stop that stage and report it. Do not reset trading state at a historical reporting boundary in later pooled evaluation.

## 3. Reconstruct the prior evidence and the endorsed-candidate catalog

Read `research/risk-management/protective-exits/PROTECTIVE_EXITS.md`, `research/risk-management/recovery-reentry/RECOVERY_REENTRY.md`, their frozen specification, later material-loss/re-entry, risk-family, joint optimization, staged-stop and walk-forward studies as applicable. Verify that the early studies used fixed predetermined overlays on an old baseline, did not jointly optimize existing parameters, and tested the two mechanism families independently. Explain which conclusions remain applicable and which do not transfer to the current minute-level D1.

### 3.1 User's definition of a candidate

A candidate is a phenotype or set of phenotypes that the user and ChatGPT previously discussed and explicitly regarded as promising for further research or adoption. New L0 and N/original are confirmed examples. Do not automatically classify every qualified candidate, Pareto member, archived finalist, temporary genome, or Strategy Lab registration as endorsed. A study report recommending a candidate is useful evidence to investigate, but is not by itself proof of the user's endorsement.

Reconstruct an evidence-backed catalog using available repository records, prior handoffs, user-authored decisions and research documentation. Include confirmed and uncertain entries separately, with provenance, strategy family, symbols and exact phenotype versions. If the repository cannot establish which additional candidates were endorsed in conversations, say so and request a concise list in the final report; never invent endorsements. Do not prune an ambiguously used mechanism on the assumption that an incomplete catalog is exhaustive.

### 3.2 Conservative pruning policy — binding

Prune only existing D1 mechanisms that are demonstrably disabled/unused by **every** endorsed D1 candidate. If any endorsed D1 candidate enables a mechanism, retain it as an available optimization dimension for D1 on BOTH VGT and GDX, even if it is only enabled on one symbol or does not happen to trigger during a particular historical run. Usage is determined by effective enabled configuration, not just observed trigger count. Retain mechanisms when usage, semantics, catalog completeness or endorsement is uncertain. New experimental mechanisms are exempt from the historical usage rule and must receive their intended search opportunities.

This policy replaces the previously proposed ablation-driven removal of mechanisms that existing promising phenotypes actually use. Do not remove adaptive hold, intraday buffer, continuation, decline gates, protective stops or other currently useful D1 features merely because an ablation or a new mechanism seems to make them redundant. Diagnostic ablations are allowed on development; they do not authorize pruning a used feature.

Pruning means excluding a mechanism from the **search space of this study**, never deleting implementation, schema, existing parameters, historical configurations or artifacts. Do not change Growth search spaces. Features outside the agreed study scope (allocator, shadow/delayed eligibility, position sizing, etc.) remain fixed rather than being described as globally useless. Core entry and exit semantics remain intact. Distinguish fixing a switch to an existing value in a controlled track from pruning it across all tracks.

Deliver an exact inventory of current D1 mechanisms, switches, categorical methods, dependent parameters, units, ranges, resolution and effective genome dimension, including source locations and CPU/GPU support. For each mechanism report the endorsed candidates enabling it, any actual trigger evidence (secondary), proposed retain/prune/freeze decision and reason. List old-to-new genome dimensions and effective search-space reductions per security and joint portfolio. Identify inactive/dependent genes and equivalent parameterizations that can be canonicalized without excluding legal distinct outcomes. Preserve an unpruned comparison plan wherever pruning actually occurs; it is a safeguard, not permission to remove used mechanisms. Do not finalize uncertain pruning decisions without user review.

## 4. Baseline reconstruction and MAE diagnostics

Audit the authoritative N/original ledgers and the actual current configuration. Previously reported reference figures (verify rather than hardcode): $482,700.73 net and $20,385.99 marked drawdown through 2026-10-30; manual extension through 2026-11-25 $477,002.83 net, $25,794.56 marked DD and 46 funded lots. The reported post-validation lot 45 was D1:GDX, entry 2026-11-12, protective exit 2026-11-20, net loss $16,225.15, MAE −16.23%. Treat those later figures as prior-exposure context only. Do not rerun November to design or tune the new mechanisms.

On development-only funded ledgers report MAE per lot, timestamp/time from entry, principal, return, exit reason and final net; summarize by D1 symbol, trade outcome and severity. Reconcile price-only loss, the existing signed worst minute mark (which may be positive), conventional adverse magnitude floored at zero, and established marked/liquidation-equivalent principal-loss definitions. Accrued interest, friction, actual fills, gaps, share units and sampling convention must be explicit. Do not silently change old MAE fields or equate realized loss with MAE. Investigate recovery trades that would be interrupted by fixed or rapid-decline exits, with attention to the first minutes after entry. The previously seen March 2020 GDX fast-recovery lots illustrate why a rapid decline is not automatically a bad trade. Use only development evidence for design decisions.

## 5. Mechanisms — implement and screen opt-in research variants

Audit existing functionality first. Reuse existing stop and restriction state machines, parameter schemas, trade identities and accounting wherever possible. Do not implement duplicate filters just because they have different labels. Maintain exact disabled-feature parity and preserve existing registered phenotypes. Keep experimental changes isolated and default OFF; do not deploy, migrate incumbent configs, or merge to main.

### A1. Rate-of-decline protective exit — highest priority

The primary hypothesis is that a large loss accompanied by sufficiently rapid deterioration is more informative than a static loss threshold alone. The rule must work intraday, **not wait for the next trading day or end-of-day close**. Example for a funded long position with entry fill E and latest observable completed-minute price P(t):

```
entryLoss(t) = 1 - P(t)/E
windowDecline(t,k) = 1 - P(t)/R(t,k)
trigger = entryLoss(t) >= L && windowDecline(t,k) >= Q
```

Define `R(t,k)` precisely. Primary reference: completed session close k exchange sessions back, with an explicit position-local reference treatment for insufficient post-entry history (e.g. clamp to entry fill) and a separate market-context reference including pre-entry history if justified. Do not conflate clamping to entry with a full k-session return; label the shortened-window policy and compare a full-window-only alternative. An entry guard is essential so pre-entry selling cannot automatically liquidate an otherwise healthy new position. Reference-price method and observation timing are structural choices, not hidden implementation details. Use current minute close or other causally observable price; no future session close, no completed-day high/low used during that day. Use an executable fill after the decision (normally next eligible trade); do not award an exact threshold fill retroactively from a minute's OHLC. If a stop level was causally established before a bar, the existing stop-market/gap model may apply. Define missing minutes, holidays, early closes, overnight gaps, split handling and session counting.

Provisional parameter domains for protocol design: entry loss 2–10%; lookback 1–5 trading sessions; decline 2–15%. Derive final ranges and grid resolution from authorized development data and established conventions; freeze before running variants. Test entry-session active vs next-session active as protected structural alternatives where lawful under existing D1 execution rules; never silently change legacy exit eligibility. If an engine currently prohibits same-day exits, design and test a narrowly scoped opt-in exception or explicitly document why it cannot be safely supported. No same-minute buy/sell based on unknown high-low ordering. Consider volatility-normalized decline only as a distinct optional research subtrack with a clear rationale and bounded dimensions; do not turn the primary mechanism into a large uncontrolled indicator search.

Keep the original max losing hold, trailing stop, conventional protective stop, buffer and other exit mechanisms as applicable. Define precedence for coincident orders, one actual exit per funded lot, costs, gaps, and interaction with virtual/shadow books and allocator state. New exit behavior must be causal and must not forcibly close any other book's funded position.

### A2. Conventional unconditional protective stop — control

Test tighter and broader existing absolute protective-stop levels (illustrative 3–25%, plus disabled only where already legal and safe for a comparison). Audit current optimization domains; if the existing full D1 optimizer already covers the same effective space, consolidate T2 with T0 rather than double-counting it as a new mechanism. Distinguish fixed-percentage price stops from net liquidation loss thresholds; do not claim a stop guarantees a hard loss cap after gaps/costs.

### A3. Early deterioration exit

Test a tighter entry-relative stop active during only the first N trading sessions after entry, with the original protective stop still active thereafter (and other ordinary exits throughout). Example domains 2–10% loss, 1–10 sessions. Define entry session inclusion and priority, with causal gap handling. This is distinct from a rolling rate-of-decline exit. Preserve existing exit semantics when disabled.

### B1. Existing material-loss / lower-reentry / reset / decline-gate mechanisms

Audit existing material-loss thresholds, deeper entry requirement, recovery/retracement resets, decline gates, any loss-count and cooldown rules, latch/expiry, and which exit reasons arm them. Determine whether existing behavior already implements some proposed B methods. Reuse it, and optimize retained existing parameters in the later tracks. A protective exit should interact correctly with ordinary loss restrictions; no unreviewed changes to legacy behavior.

### B2. Adaptive post-severe-loss restriction — preferred new entry hypothesis

For the affected D1 security only, arm a restriction after a predefined material/severe realized loss or explicitly defined severe exit reason (classify consistently). Do not arm it on tiny financing-only losses by default. Release when either a genuinely deeper opportunity exists OR a sufficient recovery from the causal post-exit running low is confirmed. Normal D1 entry conditions still must hold after release; release is not a buy signal. Illustrative domains: severe loss 0.5–12%, additional decline 1–10%, recovery 1–8%. Define reference basis (exit/failed-entry price as justified), running-low reset, latch expiry, re-arm on a new low, and interaction with existing restriction. Explicitly compare extension vs replacement of overlapping restriction logic if these differ semantically; do not silently stack redundant conditions. Do not retrospectively fund rejected signals or inherit virtual P&L.

### B3. Recovery-confirmed re-entry

Revisit the earlier three methods using optimized parameters eventually: consecutive positive completed session closes (1–5), close above a moving average (3–30 sessions), and rebound from post-exit low (1–8%). Use a categorical method selector with conditional parameters or separate protected structural tracks. Do not infer the final close before it occurs. Evaluate whether the rule blocks the original dip signal as recovery progresses, delays or misses major rebound trades, or leaves stale eligibility. Keep arming focused on material losses, and retain ordinary entry requirements. Do not add a portfolio-wide block.

### B4. Fixed cooldown control

Block new D1 entries for the affected security for a defined number of trading sessions after a qualifying material loss (illustrative 1–15 sessions). Precisely define the exit session and first eligible re-entry time. Existing other-book eligibility remains unchanged. Compare against adaptive and recovery-confirmed rules; it is a useful simple control, not a presumed winner.

### Separation and interactions

Initially test A mechanisms with the existing D1 re-entry behavior, and B mechanisms with the existing D1 exit mechanisms present. “Independently” means without the *new* A exits, not without trailing stops, maximum losing hold or other incumbent protections. Later combined variants test selected A and B together. Controlled optional-exit ablations can be investigated to explain interactions, but any feature enabled in an endorsed candidate remains available in the eventual D1 optimization search space. Do not create a no-exit primary strategy or disable Growth. Do not introduce portfolio-wide restrictions.

## 6. Engineering requirements and acceptance

Implement only what is needed to express and evaluate the approved opt-in mechanisms. Establish implementation and synthetic regression tests before opening development screening results. At minimum:

- Disabled new features reproduce the existing D1 and pooled behavior exactly, including chronology, fills, state transitions, exit reasons, interest, costs, risk metrics, effective outcome identity and registered phenotype compatibility.
- Rapid vs slow loss of equal magnitude; decline from pre-entry vs post-entry references; entry-day activation; no look-ahead; gaps; missing bars; holidays/early closes; corporate actions; simultaneous exit triggers; fill-minute ambiguity; maximum hold; position already profitable; ordinary and severe exits; tiny financing-only losses; cooldown expiry; rebound and deeper release; repeat losses; continuation; rejected entries; actual funding; competing Growth and other D1 book unaffected by security-specific lockouts.
- Existing D1 and Growth implementations, allocator policies, Strategy Lab and manual evaluation must not regress. Preserve old result identities and make new effective parameter identities/caches distinct. Canonicalize inactive genes so equivalent genomes do not incur duplicate expensive evaluations, while preserving active values and valid method mutation transitions.
- Verify exact supported CPU/GPU semantic and outcome parity on new features, including complete lot ledger and all risk metrics; include threshold equality and negative/tamper cases. Follow current acceptance checklist, sealed-form outcome identity regression requirement and official GPU job authorization. No silent CPU fallback, no bypass of stale acceptance, no unaccepted GPU kernel for official research. Use only authorized paths. If the new mechanics require shared evaluator/GPU acceptance renewal, document scope and prepare the required engineering work; do not launch the large genetic campaign or official GPU optimization under invalid acceptance. If a fixed-seed mini-optimizer is required for final GPU acceptance and not covered by current authorization, identify it for the next assignment. Synthetic tests and allowed engineering diagnostics are not formal research selection. Clearly separate engineering blockers from research results.

## 7. Development-only fixed-phenotype screening (execute in this assignment if gates pass)

Before inspecting variant results, commit a screening protocol defining exact grids, structural arms, data pins, execution assumptions, metrics, comparisons, compute/storage plan, and reporting. Use the actual incumbent D1 VGT/GDX vectors with Growth frozen and the existing allocator. Run reasonably dense, prespecified sweeps of the new active parameters, not a full genetic re-optimization. Give each method meaningful coverage. Use official accepted GPU paths for official sweeps/optimization as required by the standard; if unavailable, stop the gated work and report what is needed rather than bypassing it. Small independent deterministic manual diagnostics are allowed only as the standard permits. Do not use prior validation/holdout performance to select grid bounds or prune families.

Required experimental arms: unchanged benchmark; A1 only; A2 absolute-stop controls; A3 early-window stop; B1 existing-restriction comparison where nonredundant; B2 only; B3 each distinct method; B4 only; prespecified representative A1+B combinations, with A2/A3 combinations where informative. Evaluate standalone D1 VGT and D1 GDX as diagnostics, then pooled runs with one or both D1 books modified. VGT and GDX may use different settings. Keep all other incumbent parameters fixed here, except the explicitly swept fields; distinguish the controls from variants. Include exposure-matched comparisons if needed, not as a change to the primary sizing policy. Do not use a fixed-phenotype failure as the sole reason to exclude a family from later joint optimization. Report what did not work as thoroughly as what did.

Report full development trajectory, net, marked DD, marked/liquidation trade-principal loss, banked-capital DD, worst realized trade loss, MAE distribution, tail losses, consecutive losses, profit/DD, trades, wins/losses, hold and exposure, costs/interest, per-year and crash/recovery attribution, and per-book incremental changes. Export complete funded-lot and decision ledgers including trigger timestamps/reference price, loss and velocity values, lockout/release reason, missed/delayed opportunities, later fills and incumbent trades interrupted. Identify recovered winners lost and risk reductions obtained only by trading less. Changed shared-capital paths must be reconciled via the continuous marked-equity ledger, not naive matched trade IDs or a truncated baseline ledger. No validation or holdout runs in this stage.

## 8. Prepare the eventual optimization protocol (do not launch full searches yet)

Deliver a detailed proposed protocol under the current optimization standard, with exact parameter inventory, legal bounds/resolution, effective dimensions, structural arms, budgets, seeds, initialization, objective/qualification policy and staged chronology. Preserve established New L0 exploration/refinement and acceptance practices unless a deliberate protocol deviation is justified. The planned primary optimization tracks are:

| Track | Existing retained D1 parameters | Experimental architecture |
|---|---|---|
| T0 | Jointly optimize VGT and GDX | Existing D1 only; matched-budget re-optimized control |
| T1 | Jointly optimize VGT and GDX | Rate-of-decline exit; existing re-entry mechanisms |
| T2 | Jointly optimize VGT and GDX | Conventional stop control, consolidate with T0 if equivalent |
| T3 | Jointly optimize VGT and GDX | Early deterioration exit; existing re-entry mechanisms |
| T4 | Jointly optimize VGT and GDX | Adaptive re-entry; existing exits |
| T5 | Jointly optimize VGT and GDX | Recovery-confirmed re-entry, protected methods; existing exits |
| T6 | Jointly optimize VGT and GDX | Cooldown; existing exits |
| T7 | Jointly optimize VGT and GDX | Selected A/B mechanisms combined with ON/OFF or categorical choices |

T0 is not just N/original replay: it evolves new D1 phenotypes using the same risk objectives and comparable search budget, without new mechanisms. Retain immutable N/original and New L0 as separate controls. T1–T6 each give their mechanism a real joint optimization opportunity regardless of weak fixed-phenotype results, barring demonstrable redundancy, semantic invalidity or an explicitly reviewed engineering blocker. Protect active structural populations (and entry-day variants/recovery method choices) from early extinction, include matching OFF controls; avoid an enormous unconstrained Boolean product. T7 should allow selected features to turn ON/OFF independently for each symbol with active conditional domains; do not require both symbols to use the same mechanism. Combined exploration must not merely pick parameters that won fixed sweeps. Where the pruned space differs, propose an unpruned comparator to detect useful novel interactions, not a permanent removal of features. Include full joint D1 searches in the actual portfolio, not optimizing each security independently then treating the pair as globally optimized. Growth VGT is frozen in all tracks; Growth GDX and portfolio-wide lockout are excluded.

For each major track propose both:

- **Informed lane:** seed from N/original, New L0 and other relevant endorsed/robust archived D1 regions, mapping active parameters legally. Incumbent-derived seeds chosen using later data must be labeled informed and must not contaminate earlier chronological folds or independent claims.
- **From-scratch lane:** independent broad space-filling exploration (e.g. established Sobol procedure), multiple independent GA seeds, no incumbent/later-outcome seeds. Fold-specific independent selection may use only knowledge authorized at that cutoff; fixed incumbent Growth and hypothesis family known from later research mean the procedure is conditional/retrospective, not an entirely independent full-portfolio discovery.

Use sufficient search coverage for each structural family; protect diversity, canonicalize inactive parameters, deduplicate effective genomes with correctly scoped data/config identities, avoid illegal combinations, record objective vectors and deterministic seeds, preserve informative failures. Propose matched-budget comparisons per track/lane and a predeclared escalation/convergence policy based only on development diagnostics (coverage, multiple-seed agreement, feasible diversity, robust-region discovery, hypervolume, etc.). Include broad exploration, refinement, neighborhood qualification, independent confirmation perturbations, chronological re-optimization folds and sensitivity to execution costs/gaps. Do not replace robust selection with peak net profit. Quantify how many genuinely distinct effective genomes each stage will evaluate, measure accepted GPU throughput, estimate elapsed GPU hours and peak disk/VRAM/RAM, define checkpoint/resume and retention/compression plan, verify current available disk and protect sealed archives. Additional compute is welcomed; no arbitrary tiny budget or artificial time cap, but not unbounded unattended search. Produce concrete proposed base and escalation budgets per track/fold, with resources and stopping criteria for review. Do not launch those searches in Assignment 1.

### 8.1 Risk objective and acceptance design

Primary objective: reduce severe individual D1 losses while retaining portfolio profitability. Use the canonical risk-envelope definitions (marked and liquidation-equivalent individual principal loss, banked-capital DD, conventional marked DD). Report worst realized loss separately from worst adverse excursion. Distinguish per-lot funded-principal denominators from initial shared allocation and portfolio peak equity. Preserve the existing applicable $35k marked-DD research ceiling (verify strict/inclusive convention); do not silently substitute the separate pilot's $40k/$25k/$25k policy. Do not launch or alter the risk-envelope pilot.

Propose a Pareto-based or protected multi-objective/constraint policy that preserves economically useful candidates across net profit and downside severity, with matched T0 objectives and meaningful neighborhood/chronological qualification. Include D1-specific principal-loss metrics and full-pool constraints so Growth cannot mask weak D1 behavior. Discuss illustrative 90%/95%/100% profit-retention tradeoffs against development-only controls; prefer approximately 95% or better if robustly attainable, but no threshold fitted to November or fixed permanent adoption target without review. Candidate ranking/nomination rules and all decision-bearing gates must be predeclared before applicable search/qualification; no rescue tuning after validation. If no qualifying improvement exists, report that rather than force a successor.

### 8.2 Later validation and full-run deliverables — mandatory in proposed protocol

Freeze the complete retained candidate catalog, development selection/ranking rules, nominees, parameter vectors, code/data identities and validation/holdout evaluation plan before opening validation. Formal validation ends exactly 2026-10-30. Do not retune, reselect, promote or silently discard candidates based on validation or final holdout results; report failures. After validation records are sealed, evaluate **every retained research candidate portfolio/phenotype set**, including failed validation candidates, and immutable controls against all available common complete data as of a pinned evaluation vintage. This does not mean running millions of intermediate optimizer genomes on later data; archive those development records separately. If the meaning of retained catalog is ambiguous, define its membership and roles before validation and preserve it.

Produce one continuous causal pooled trajectory per frozen configuration with carried positions, eligibility, stops, interest and allocator state across dates. Report development, validation, reserved final holdout and full-history metrics separately; attribute P&L through marked-equity differences, avoid double counting straddling trades, distinguish period-reset DD from continuous DD, identify open positions and use correct within-period vs lifetime MAE. Full-run trade ledgers must include every funded lot and its MAE, entry/exit, costs/interest and reasons; include per-year and per-book attribution and baseline comparisons, plus Strategy Lab-compatible export plan for finalists. Freeze the holdout vintage once across candidates; no selective dates or outcome-based refresh. Post-cutoff results descriptive only for this study; November is not pristine. No new physical data partitions. No changes to the immutable benchmark phenotypes.

## 9. Deliverables and stop point

Create a coherent research directory and reviewable commits following current repository conventions. Suggested report names (adapt to actual conventions):

1. `BASELINE_AND_PRIOR_EVIDENCE.md`: verified architecture, prior fixed-study limits, development benchmark parity, data identities, prior exposure disclosures, MAE and risk definitions.
2. `ENDORSED_CANDIDATES_AND_PRUNING.md` plus machine-readable inventory: candidate provenance, uncertainty, per-strategy effective mechanism usage, exact search domains/dimensions, retain/prune/freeze rationale, questions requiring user confirmation. Do not prune uncertain/used mechanisms.
3. `MECHANISM_SPEC.md`: causal formulas, parameter domains, state machine, exact activation and release semantics, exit precedence, feature dependencies, security scope and edge cases. Include what already exists and what was newly implemented.
4. Frozen development-screening protocol/manifest, `SCREENING_RESULTS.md`, complete machine-readable results/ledgers/diagnostics and deterministic commands (or explicit blocker and completed partial outputs if screening cannot lawfully run).
5. `ENGINEERING_VERIFICATION.md`: disabled-feature and sealed outcome identity regression, unit/integration tests, CPU/GPU parity and acceptance status, affected dependencies, required follow-up actions, no incumbent/production regressions.
6. `OPTIMIZATION_PROTOCOL_PROPOSED.md` and `EXECUTION_PLAN.md`: exact proposed T0–T7 tracks/subtracks, both lanes, prune/unpruned comparisons, risk objectives, selection, fold boundaries, legal data doors, evaluation budgets, measured throughput, storage plan, escalation criteria, full retained-catalog reporting, reproducible official commands and readiness gates.
7. `RESEARCH_RECOVERY.md` / concise handoff: current branch/HEAD, commits, checkpoint, what has been run, what has not, failures/blockers, decisions requested, artifact inventory and the recommended next Claude assignment.

Commit and push the isolated research branch if consistent with repository rules and existing worktree safety; report final Git status and remote verification. Do not modify `main`, overwrite production/endorsed phenotypes, start any large official genetic optimization, open validation/final-holdout doors for new candidates, deploy new mechanisms, launch a risk pilot, remove data, or disturb other work. If a gate prevents completion, stop only the affected stage, preserve verified partial deliverables and provide exact recovery steps. The first assignment is complete when the baseline and conservative pruning audit, implemented/tested mechanisms or explicit engineering blockers, development screening where authorized, and an actionable high-quality full optimization protocol are ready for review.
