# Claude Code assignment — N/original D1 GDX emergency principal-loss protection

## 0. Authorization and objective

Conduct this focused research initiative end to end on Apollo, in a single assignment, while the D1 multi-security research continues uninterrupted. Implement, verify, exhaustively evaluate, freeze development results, formally validate, perform the reserved later-data evaluation, and deliver a self-contained ZIP handoff. This assignment authorizes the bounded exhaustive experiment described below, **not** a new genetic optimization or a redesign of D1.

The objective is to protect against exceptional losses of funded trade principal while preserving the behavior of N/original as closely as possible. We particularly want to know whether an emergency exit around 8% principal loss, followed by a security-specific entry restriction released only upon evidence of stability and/or recovery, can materially reduce extreme individual and cumulative episode losses without harming previous profitable trades.

The November 2026 D1 GDX lot 45 loss of $16,225.15 motivated this research. It is not a training target. Do not use any price observations or outcomes after 2024-12-31 to choose parameters, variants, thresholds, ranking rules, or implementation semantics. Formal validation ends on 2026-10-30. Later data are reserved for a separate, descriptive final evaluation. The user wants to see the effects of **every** variation, including those that fail historical criteria, on this specific episode and on all earlier trades.

Do not change any existing phenotype, deploy any new policy, merge into `main`, or start another optimization after seeing results. A negative or underdetermined result is an acceptable conclusion.

## 1. Protect the running D1 multi-security research — mandatory

The user explicitly wants the other study to keep running. Do not pause, stop, restart, migrate, reconfigure or interfere with it. Do not ask the user to pause it as an ordinary part of this assignment.

Before doing any work, inspect repository/worktree status, active processes and systemd scopes, GPU acceptance and resource use, disk and inode availability, memory, CPU/GPU utilization, and the active study's job paths, locks and checkpoints. Use read-only inspection; do not touch the live study's state. Record only non-sensitive operational information. Determine the real project path rather than assuming it.

Create a separate Git worktree on a new branch, suggested `research/d1-gdx-emergency-protection`, from a verified commit that supports the exact N/original phenotype and the current applicable optimization standard. Prefer the accepted `main` baseline if it contains all necessary infrastructure; if a narrow dependency from the completed downside-protection branch is needed, document its provenance and use an appropriate verified base, without modifying either existing branch. Avoid bringing in unrelated experimental changes. Record the base commit and branch rationale.

### Disk and resource isolation

The existing project is approximately 500 GB, largely historical research and caches. **Do not copy or clone the full project.** A linked worktree shares the Git object database, but tracked files are checked out again, and ignored files are neither automatically copied nor shared.

- Estimate actual tracked checkout size before creation (`git ls-tree`/object sizes or equivalent), dependencies, output growth, and temporary space. Use sparse checkout if beneficial, preserving required code, configs and tests. Do not use destructive cleanup to make space. Maintain at least the existing storage safety floor (previously 40 GiB), or a stricter applicable guard. Account for the concurrent study's projected growth and temporary files, not just current free space.
- Reuse the canonical `data/GDX/data.csv` and `data/VGT/data.csv` in place via the established configurable data root or read-only file-level access/mounts. If individual symlinks are needed, remember that symlinks themselves do not enforce read-only access: use a genuinely read-only mount/permissions or an equivalent guarded read-only execution context, and verify no write-capable import/update command is invoked. Do not change permissions of the live study's data or replace its files. Keep tracked `data/partitions.json` and other versioned metadata in the new checkout; do not symlink the entire `data/` directory.
- Prefer existing verified bounded-prefix data access; never duplicate full datasets or create permanent physical partitions. If required for an authoritative read barrier, allow only minimal, study-local, verified bounded inputs, with measured footprint and documented rationale. Never modify the source data. Pin bytes, hashes, session dates and relevant corporate-action metadata; fail closed if a concurrent modification invalidates the pins. Do not refresh or append shared market data during this assignment. For final evaluation use the latest common complete session already available at the time of pinning, not an assumed calendar date.
- All writable caches, job IDs, checkpoints, result directories, temporary files, package build outputs and locks belong to the emergency study. Do not share writable `.cache`, `state`, or job archives, or symlink a writable dependency/build tree. Read-only reuse of specific immutable pinned inputs is permitted if safe. Do not start a second Strategy Lab service, modify the existing deployment, or reboot Apollo.
- Use small resource-limited worker pools, low priority, and established guarded launchers. Leave the existing research's GPU allocation, CPU/RAM and storage headroom intact. Do not launch competing GPU jobs or GPU acceptance campaigns if they would interfere. Do not weaken the official GPU-only optimization/acceptance rules. Check the current standard: reuse an accepted supported path if applicable; distinguish legitimate CPU diagnostics/report-only replays from official optimization. A small exhaustive manual diagnostic is not automatically exempt from governance simply because it is small. If the required decision-bearing run cannot be performed under the current standard and resource constraints, complete the safe preparatory work, report the exact blocker and stop rather than violating the user's instruction or silently substituting CPU. No change to other studies' GPU acceptance records or common binaries.

Verify isolation before each major stage and at completion. Preserve the active worktree and branch exactly as found, apart from its own ongoing progress. If a separate worktree cannot be created safely, stop and report the constraint; **do not switch branches in the live study's worktree**.

## 2. Authoritative baseline and prior evidence

Read `CLAUDE.md`, the current optimization standard and adoption rules, GPU acceptance instructions, canonical dataset/vintage documentation, relevant registered phenotype configs, and the prior D1 downside-protection reports. Especially inspect:

- `research/vg-l0-full-joint/FROZEN_SELECTION.json` (N/original identity `rc1-f1a8b57cb02455c3`), the authoritative source of its complete effective configuration;
- `research/d1-downside-protection/BASELINE_AND_PRIOR_EVIDENCE.md`, `MECHANISM_SPEC.md`, `ASSIGNMENT_04_REPORT.md`, and the previous final episode analysis/ledger and execution plan in their actual repository locations;
- `src/d1-risk-controls/`, `src/d1-risk-controls-rc2/`, `src/d1-risk-controls-rc3/`, relevant pool/book/exit managers, risk-metric specifications and the established bounded replay and trade-matching tools.

Use the previous reports for engineering semantics and baseline provenance, not to choose new parameters from already observed validation or November outcomes. The prior broad optimization is closed; do not reopen T0–T7 or retune its candidates.

The previous audit identifies the following N/original settings; verify them against authoritative configuration before use, not by reconstructing a phenotype from this summary:

| Item | Expected setting |
|---|---|
| Portfolio | D1 VGT + D1 GDX + Growth VGT; no GDX Growth |
| Allocator | Existing L0 shared exclusive $100,000 funded slot; no compounding, no preemption, no delayed shadow eligibility; original priority and virtual-book behavior |
| D1 GDX conventional protective stop | 15.9% price-based, next-session activation |
| D1 GDX maximum losing hold | Adaptive: 13 calendar days initially, latched extension to 28 once post-entry high reaches entry × 1.070 |
| D1 GDX decline gate | K=3 failed virtual attempts; 70% retracement; 60-session bound |
| D1 GDX other parameters | Entire registered vector, unchanged |
| D1 VGT and Growth VGT | Entire registered phenotypes, unchanged |
| Economics | Fixed $100,000 notional, fractional shares, 5 bps per executed side, no commission, 11% simple interest using existing calendar-day convention, existing split and fill semantics |

Every existing strategy parameter, switch, execution assumption, accounting rule, and allocator setting is frozen. Only the new emergency policy parameters may differ. The existing price-based protective stop remains active and unchanged, as do the ordinary maximum losing hold, adaptive extension, buffered loss, profit-conditional trailing stop, continuation, decline gate and original entry logic. No new rate-of-decline filter, time-only cooldown release, lower-price-only release, new technical indicator, portfolio-wide restriction, Growth protection, or VGT optimization.

Expected development anchor (verify exact authoritative record): N/original net $388,031.02, strict marked DD $19,459.83, 32 funded lots, worst funded liquidation-basis D1 principal loss $8,092.81. Prior recorded reference through 2026-10-30: net $482,700.73, marked DD $20,385.99, 44 lots; through 2026-12-01: net $477,002.83, marked DD $25,794.56, 46 lots. These later figures are reconciliation anchors only, not selection inputs; verify only when the corresponding data door is authorized. If the development baseline cannot be reproduced, resolve or report the blocker before searching. New L0 may be checked as an additional engineering non-regression control, but it is not an optimized subject.

## 3. Exact emergency-exit definition

Implement the smallest maintainable, opt-in research-only extension, reusing existing causal exit and restriction infrastructure. Disabled policy must reproduce the incumbent exactly, including chronology and identity where appropriate. Do not alter the incumbent config or the existing RC semantics. Prefer an isolated extension rather than editing accepted shared code unnecessarily.

### 3.1 Loss measure and trigger

This is **principal loss**, not a decline from a post-entry high, not conventional drawdown, and not a raw price-percentage stop.

For a position with original funded principal `C`, define liquidation-equivalent net P&L using the authoritative risk-metric/accounting specification: the proceeds from selling its actual remaining shares at the observable executable price, minus principal/cost basis, accrued financing and applicable sale friction, with the established entry-cost convention. Include realized components if relevant under the actual book accounting; do not double count entry or exit friction or interest. With the existing single-lot all-in engine this reduces to its ordinary liquidation-basis net mark. Define `lossFraction = max(0, -liquidationNet / C)`. Trigger inclusively when `lossFraction >= threshold`.

For virtual GDX book positions, use the same notional and economics as the incumbent virtual trade; report virtual triggers distinctly from actual funded losses. Do not use realized cumulative P&L or portfolio equity as the denominator.

The primary implementation should reuse the established resting-stop model by solving for the price at which the liquidation-equivalent loss equals the threshold using the known shares, cost basis, known session-date accrued interest, and sale friction. A stop level may change as deterministic financing accrues, but never because of the post-entry high. Establish it immediately after the fill and update it only when its inputs are causally known. Verify that the derived level matches the liquidation calculation, including inclusive threshold and floating-point boundary behavior. If the architecture cannot support a resting net-equivalent stop faithfully, do not silently substitute a price-only 8% stop: document the issue and implement the causally equivalent supported mechanism, explicitly distinguishing completed-minute decision/next executable fill from resting-stop execution. Freeze that choice before any price-performance evaluation, and provide appropriate execution sensitivity tests.

Use the existing stop-market execution conventions: opening gap through level fills at the opening trade; valid subsequent minute open through level fills at that open; a resting level reached during an eligible minute uses the established stop fill convention. Do not use observations before the entry fill or after an earlier exit; handle ambiguous fill-minute OHLC ordering conservatively. If a rule is based on a completed minute it cannot fill retrospectively within that minute. No rate-of-decline condition. Act intraday, including the entry session after a valid fill. Gaps, halts, spreads, slippage and costs may cause losses above the threshold; do not claim a guaranteed cap.

### 3.2 Active period and precedence

Primary policy: the emergency stop is active from the actual entry through the **effective maximum losing-hold horizon**, inclusive of the due session (calendar age <= current applicable H). For N/original GDX this is the original 13-day limit or the causally latched 28-day extension under the existing adaptive-hold rules. Do not use a later high to extend protection retrospectively. It is not a new unconditional time exit: after the effective horizon the original exit logic, including the 15.9% protective stop, continues unchanged. A pending emergency exit generated while eligible must still execute at its first executable fill even if this occurs after the horizon. Explicitly document exact day-count semantics and interactions with the adaptive latch; verify entry-day and age-H/age-H+1 boundary cases. This definition resolves the active-window ambiguity in the preceding discussion; do not optimize the window in this assignment.

The emergency exit takes precedence over waiting out maximum hold whenever it is the first causally executable exit. Preserve the first-executable-exit rule, existing stops, carried orders and tie handling. Do not delay a previously executable ordinary exit to relabel it an emergency. If a resting emergency level and existing stop are reached, use causal stop precedence and the established gap/open convention. Define a deterministic tie policy in the protocol, preserving incumbent behavior when the new mechanism adds no earlier executable order. Log competing triggers and chosen exit. Arm the new restriction only on an executed emergency exit (not a mere trigger, not every ordinary losing exit). Ensure no double sale, same-bar lookahead or change in ordinary entry-day exit behavior when the policy is OFF.

### 3.3 Book-level scope

Apply only to D1 GDX. Preserve the existing L0 architecture in which funding does not feed back into virtual books. Thus the primary policy acts on that book's virtual positions, and an executed virtual emergency exit (including an unfunded one) can activate the GDX book's restriction. This may block a subsequent funded opportunity even though no real principal was lost. Report these effects separately, including actual funded vs unfunded activations and their downstream consequences. Do not implement a funded-only feedback redesign or change the allocator as part of this assignment. If necessary, distinguish the user-facing financial objective from the existing book-level implementation limitation in the final report.

## 4. Exact post-emergency-entry restriction

For restricted variants, immediately after the emergency exit arm a GDX D1-only restriction. No new GDX D1 entry may arm or fill while the restriction is active. Do not block VGT D1 or Growth VGT. No existing pending GDX setup or delayed signal may bypass the restriction. Use the existing no-rearm-in-exit-session rule, reset only the new policy's episode state, and preserve the incumbent prolonged-decline gate. A fresh ordinary D1 setup and rebound confirmation are required after release, and all existing gates must still permit entry. No catch-up fills, no retroactive buys, no forced liquidation of other books.

### 4.1 Post-exit episode low and stability

Let the episode low initially equal the actual raw emergency exit fill price. Observe the security's eligible regular-session minute lows causally after the exit. Only include prices demonstrably subsequent to the fill; do not include an ambiguous earlier low from the exit candle. Include opening prices and closing prints according to existing market data conventions. Use strict new-low comparison (lower than the prior episode low, not an equal retest) and record timestamps. A new low resets the stability counter and recovery reference. Freeze a consistent comparison/tick/precision rule before evaluating.

Stability `S` is the number of consecutive **completed exchange sessions** after the emergency-exit session during which no new episode low occurred. The exit session never counts. A session establishing any new low ends with S=0, even if it subsequently recovers. Each later full session without a new low increments S by one. Weekends and holidays do not count; an early close is a completed session. Do not count missing or incomplete sessions as evidence of stability. Update once at each official session close.

### 4.2 Recovery

At each completed session close after the emergency-exit session, compute `R = close / runningEpisodeLow - 1`. The running low includes causally observed prices through that session close. Recovery is confirmed only at a completed close, not a transient intraday bounce. No release on the exit session. A new low updates the reference, so do not latch a past recovery reading independently of the current close. The threshold is inclusive. Stability and recovery are evaluated contemporaneously at the same close; use next-session eligibility, subject to all original entry rules.

### 4.3 Release families

- **NONE:** emergency exit only; no new entry restriction. Existing gate and normal entry logic remain intact.
- **STABILITY:** release when `S >= n`.
- **RECOVERY:** release when `R >= r`.
- **AND:** release when both `S >= n` AND `R >= r` at the same close.
- **OR:** release when either `S >= n` OR `R >= r` at the same close.

No forced expiry, no purely time-since-exit release, no deeper-price release. Stability is a conditional absence of new lows, not a calendar cooldown. Once released, stay released until another emergency exit. Do not claim that release evidence guarantees safety. Record if a restriction remains active at a dataset boundary, including its age and tracked low. Log changes in both the new restriction and existing decline gate separately.

## 5. Exact exhaustive grid — 4,239 logical configurations

Use integer units for exact thresholds (basis points or equivalent); no lossy conversion into an existing 0.1-point grid if it cannot represent quarter-point steps. No genetic optimization. Evaluate every Cartesian combination below, including all configurations with poor performance or no historical activation. Give each a stable canonical identity; preserve all logical rows even if two are behaviorally identical. Caching/deduplication of exactly equivalent executions is allowed only with proven equivalence and explicit logical-to-physical mapping. Inactive family parameters must not alter effective identity. No performance-based early stopping.

- Emergency threshold `T`: 7.00, 7.25, 7.50, 7.75, 8.00, 8.25, 8.50, 8.75, 9.00, 9.25, 9.50, 9.75, 10.00 percent (13 values).
- Stability `n`: every integer 1 through 10 (10 values).
- Recovery `r`: 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0 percent (15 values).

| Family | Grid | Logical rows |
|---|---|---:|
| Immutable baseline | policy OFF | 1 |
| NONE | T | 13 |
| STABILITY | T × n | 130 |
| RECOVERY | T × r | 195 |
| AND | T × n × r | 1,950 |
| OR | T × n × r | 1,950 |
| **Total** | | **4,239** |

Exactly 8% is the user's primary risk-tolerance reference; highlight every 8% variant and the 8% exit-only control, not a post-hoc best result. The grid already gives fine coverage near 8%. Do not expand ranges after examining validation or November outcomes. This assignment is for the exact initial grid; report any proposed additional development-only refinements separately rather than silently increasing scope. All primary simulations use the complete three-book N/original portfolio; standalone GDX book diagnostics are supplemental (not a substitute for shared allocation).

## 6. Research governance and execution order

Adopt the current repository standard and preserve R1 and all sealed prior studies. Treat this as a new independent study, not an amendment to the closed downside-protection campaign. Write, hash, commit and freeze the exact protocol, parameter grid, data-access policy, execution semantics, matching rules, ranking and reporting criteria **before the first development search**. Include the user's authorization from this brief. Where governance permits a predeclared engineering pilot, use synthetic and development-only fixtures. If implementation fixes are required, follow the formal amendment process and retain failures; never correct a rule in response to its later-data performance.

| Window | Session dates | Usage |
|---|---|---|
| Development | 2016-01-04 to 2024-12-31 inclusive | All grid evaluations, comparison and development-only ranking |
| Formal validation | 2025-01-02 to 2026-10-30 inclusive | One authorized frozen evaluation of every logical row |
| Reserved post-validation / final holdout | 2026-11-02 to latest pinned common complete session | Descriptive final evaluation of every logical row |
| Full | 2016-01-04 to that same endpoint | Continuous results for every logical row |

Use bounded data doors before parsing, exact historical prefix hashes and session calendars. Development may inspect only development prices for decision-bearing research; do not load later prices and filter afterward. Audit metadata and hashes without revealing price performance. No fresh validation performance, neighborhood checks on validation, or prior later-period reports may be used for parameter selection. Previously known November facts are prior exposure; this is not a pristine statistical holdout. N/original itself is an informed incumbent; do not pretend its earlier historical selection was independent. Preserve the distinction between formal historical evidence and manual post-validation evaluation according to the current standard.

Stage order:

1. Isolation, source audit, protocol and engineering tests; baseline reproduction on development.
2. Evaluate the entire grid on the development door. Run the predeclared robustness and reconciliation checks below. Archive every logical result and exact parameters.
3. Freeze and commit the complete candidate catalog, development rankings, tie groups, support/insufficiency labels and all report-only comparators. No candidate may be added, removed, promoted or tuned after this freeze.
4. Open the bounded formal validation door only after the freeze and required authorization. Evaluate every row with the same execution semantics; seal and commit validation outputs before opening the reserved later-data door.
5. Pin the latest existing common complete VGT/GDX endpoint (no shared dataset refresh) and perform the full continuous runs for all logical rows. Reconcile all historical prefixes with the prior stages. Generate all final descriptive comparisons, including Lot 45. Do not feed any of these results back into search, ranking, rule design or adoption.
6. Produce final report and self-contained ZIP, then stop. No deployment, no automatic promotion, no further optimization.

Every evaluation should be one causal simulation from the established historical arming/accounting start through its authorized end. State, open positions, virtual books, high-water marks, pending setups, financing, adaptive hold, allocator state and restrictions carry across date boundaries; do not start fresh in 2025 or November. Window P&L is the change in marked equity at the boundaries; separately report realized/marked/liquidation risk, reset window DD and continuous historical DD. For trades straddling a boundary use boundary marks rather than double counting or looking beyond the door. Record the endpoint and any open position/restriction.

## 7. Development objectives and limits of inference

The primary objective is **preservation of existing behavior, especially profitable trades, while reducing extreme principal losses and repeated losses during a deterioration episode**. Do not select solely on total net profit, and do not treat a lower worst trade loss as sufficient if cumulative losses increase.

Predeclare the following evaluation and comparison policy, implementing exact definitions before reading performance:

- Report a development-only Pareto set over: number of incumbent profitable trades negatively affected, dollar harm to those winners, number of eliminated incumbent winners, worst funded GDX D1 liquidation-basis principal loss, and net portfolio profitability. Retain the complete grid, not just the Pareto set. Report worst marked DD, banked-capital DD, worst realized loss, activation frequency, total negative episode contribution, and trade-trajectory change counts as additional diagnostics. Lower risk obtained by avoiding nearly all D1 exposure is not automatically an improvement.
- Report the exact subset with zero negatively affected baseline winners; separately show zero lost winners and zero changed prior trades. Use a $0.01 money reconciliation tolerance (not an economically meaningful harm threshold); report sensitivity to $100, $500 and $1,000 per-trade harm and 1% and 5% aggregate profit sacrifice as descriptive columns, not as moving qualification gates. Report both counts and dollars. A changed winner that earns more is not a negatively affected winner, though its trajectory still counts as changed.
- For a reproducible descriptive development ordering, use lexicographic priority: minimize count of eliminated or harmed incumbent winners, minimize aggregate harm to these winners, minimize worst funded D1 GDX liquidation loss, maximize portfolio net, then minimize count of all changed incumbent trades. Use canonical ID only for display ordering of remaining ties; preserve tied and behavior-equivalent groups rather than suggesting precision. Produce separate tables for every exact-8% policy and each release family. Report the risk/profit trade-off frontier even if this preservation-first ordering favors baseline-like policies.
- Report stop-only vs matched restriction variants at the same threshold, plus matched AND vs OR vs single-condition variants. No causal claim that a restriction helps unless the corresponding paired replay supports it. Evaluate initial trade loss and cumulative episode loss independently; show costs of missed recovery and delayed or prevented entries.
- Perform local sensitivity analysis directly on the exhaustive development grid: adjacent quarter-point loss thresholds, adjacent stability counts, adjacent half-point recovery thresholds, and joint adjacent cells within each family, with actual neighbor support and boundary truncation disclosed. Group configurations that produce identical trading behavior. Do not manufacture evidence from duplicated trajectories.
- Count independent emergency episodes, triggered virtual positions, triggered funded positions, and episodes in which the restriction actually alters a fresh entry. If development has too few informative events to distinguish release parameters, explicitly classify those parameters as underdetermined. Do not label a best historical setting as reliable simply because it has the most favorable result among thousands of combinations. Discuss the existing prior-examined history and search multiplicity. A policy at 8% may still be a reasonable independently stated risk-control preference, but distinguish that from evidence of trading edge or optimality.

The full-history and November tables are descriptive only. Do not revise development rankings, nominate a new winner based on November, or use the final evaluation as a new search. The user may inspect all variations; do not turn that inspection into an automatic recommendation to deploy any specific variation. If no convincing superiority is established, retain N/original as the reference.

## 8. Trade-by-trade reconciliation — every logical configuration

This is a central deliverable, not an optional summary. Reuse the prior campaign's proven provenance-based matching and episode analysis where applicable, with tests for this narrowly frozen phenotype design. Do not match by lot ordinal alone: early exits and changes in pool occupancy alter later lot numbers.

For every row and every reporting endpoint/window:

- Export the complete funded trade ledger (including unchanged trades, and open positions at the endpoint), plus virtual-book signals/decisions sufficient to explain refusals and trajectory changes. Include stable ID, book, entry kind, setup provenance, entry/exit timestamps ET/UTC, raw and adjusted price units, funded principal, shares, hold duration in calendar days and sessions, exit reason, gross/net P&L, interest, entry/exit costs, mark at endpoint, per-trade signed MAE, marked and liquidation principal-loss magnitude, and corresponding worst observation timestamp. State the established mark sampling convention; do not silently conflate a minute low that triggers a resting stop with close-sampled MAE. Include actual realized exit in risk metrics. No imaginary post-exit marks.
- Match exact trade identities where possible. Otherwise use frozen signal/setup provenance and deterministic temporal/causal correspondence rules. Classify each incumbent trade as identical, changed exit, delayed/altered entry, prevented by new restriction, displaced by allocator occupancy, no qualifying setup, ambiguous, or otherwise unmatched. Distinguish new trades and unmatched trades. Do not falsely attribute a missing trade to a restriction just because it happened during its lifetime; inspect actual refusal/decision logs. Explicitly identify ambiguous matches and never force a misleading one-to-one pairing.
- Provide an exact or conservatively bounded count of **previously profitable trades negatively affected**. For reliable pairs compute `harm = max(0, baselineNet - variantNet)` for a baseline profitable trade. For a truly eliminated winner with no corresponding funded position, count its foregone net profit; do not treat unrelated subsequent profits as if that trade was preserved. Report ambiguous cases separately and use an honest lower/upper bound if necessary. Where one-to-many paths occur, use a separately labeled episode/window comparison with continuous marked-equity attribution; do not count replacement profit twice. Distinguish winner harm from the total portfolio opportunity-cost effect. Report winners helped, prior losers improved/worsened, unchanged trades and newly funded lots.
- Apply these diagnostics across all three books, not merely GDX D1. A changed GDX virtual trajectory can free or occupy the pool differently and therefore alter VGT or Growth funding even though their phenotypes are unchanged. Report GDX direct vs indirect shared-pool effects and standalone GDX diagnostics separately.
- Export a chronological event ledger: emergency stop activation/threshold and effective hold horizon, trigger and fill, modeled loss at trigger/fill, gap/slippage, funded/unfunded status, old/new episode low, stability counter, recovery percentage, simultaneous AND/OR evaluation, restriction start/release, release reason and timestamp, blocked fresh armings/attempts, existing decline-gate status, post-release new signal and funded outcome. Record a restriction still open at the endpoint. Summaries must reconcile against the underlying ledgers, with no silent dropping of zero-event or unsuccessful variants.

For the historical trade-preservation question, show the development results separately and a complete pre-November report through October 30 (including all prior incumbent trades, with the open boundary lot marked appropriately). Additionally show pre-episode comparison through the November 11 close, separately identified as post-validation descriptive evidence. Highlight the previously discussed June/July 2026 GDX losses and the near-threshold profitable trades **only in the later reporting stages**, not as search objectives. Preserve all rows, even when the policy changes nothing.

## 9. Reserved November GDX episode analysis

After validation is sealed and the final data door is authorized, use the incumbent D1 GDX trade that entered 2026-11-12 09:33 ET at $82.94 and exited 2026-11-20 11:01 ET at approximately $69.75254, net -$16,225.15, as a descriptive reference. Verify this against the pinned ledger rather than assuming these anchors. Use the existing final-campaign episode matcher and its reference window where appropriate; define and freeze the correspondence/window methodology before opening later prices, drawing only on the already known reference dates. The exact lot ordinal is not a matching key.

For **every** variant report:

1. Whether it entered the corresponding trade, and at which time, price and principal. Classify exactly matched, genuinely prevented, delayed, displaced, nonmatching or ambiguous; never equate absence with successful protection automatically.
2. Whether an emergency exit actually executed on that trade, trigger/fill time and price, loss at trigger, realized loss, marked MAE, liquidation-basis worst principal loss, and differences from baseline. Report initial trade loss avoided separately from cumulative episode loss avoided. If it did not enter, individual-trade loss may be not applicable rather than a fictitious $0 trade.
3. All subsequent GDX trades within the reference decline episode, including open positions and their marked contribution at the boundary, any restrictions triggered by funded or virtual trades, blocked entries, releases, and later losses. Compare **total GDX net episode contribution** over an identical fixed window (November 11 close to November 20 close) and a separately reported continuous post-validation-to-final-endpoint contribution, preserving boundary state. If useful, show a fixed subsequent follow-up window only when the data support it and it was predeclared. No variable episode endpoints chosen to favor a variant. Use net signed contributions and clearly distinguish net losses from summed gross losing trades.
4. Quantify whether a loss avoided on the initial trade was subsequently lost through re-entry, and whether the restriction reduces that effect vs the same-threshold stop-only variant. Record the effects on the other two books and total portfolio net, DD and subsequent recovery participation. Compare to the stop-OFF baseline and paired stop-only/release variants, not to an unrelated optimized phenotype.
5. Report release timing, price and the evidence actually available at release. If the restriction never releases, report this explicitly. Do not claim that remaining flat is costless.

Summarize how many configurations (a) reduce corresponding trade loss, (b) reduce cumulative GDX episode loss, (c) accomplish both, (d) harm no prior profitable trade, and (e) accomplish these jointly with comparable pre-cutoff/full profitability. Show full counts and denominators, including non-entered/ambiguous cases; include exact 8% family subsets. These are **descriptive intersections**, not new selection gates. Provide complete sortable results for the user, with clear pre-cutoff and later columns and no omissions based on results.

## 10. Verification and engineering requirements

Before official decision-bearing work, establish all necessary standard adoption, acceptance and resource gates under §1. Preserve existing fail-closed behavior. If modifying GPU-pinned code is unavoidable, document acceptance impact and do not run an acceptance campaign that would disrupt the active multi-security study; never bypass the gate. If legitimate supported CPU diagnostic runs are the only available path, report their exact evidence category and do not misrepresent them as officially accepted optimization. Prefer minimal research-local changes and reuse known exact paths. Do not create a second canonical dataset or change the current optimization standard to exempt this experiment.

Required tests, including synthetic known answers and actual D24 reproduction:

- Disabled policy exactly reproduces N/original (and relevant existing RC control records) including trade list, state, accounting and risk; original phenotype hashes unchanged. Verify instrumentation neutrality and deterministic repeated execution.
- Liquidation threshold computation and unit normalization: entry costs, accrued interest, sale costs, $100k denominator, exact quarter-point representation, equality boundaries, below/above threshold, loss from entry rather than from peak. Compare with independent accounting reconstruction.
- Intraday entry/fill, fill-minute ambiguity, exit-day chronology, opening gaps, missing minutes, early closes, holiday/weekend financing, pending order at session end, tie/precedence with existing protective/trailing/hold/buffer exits, one sale per position, no lookahead, no rate filter. Check 13-day and extended 28-day horizons with causal latch, near-horizon carry, and no new emergency action after horizon; original 15.9% stop remains intact.
- Stability count, same-session new low/reset, equal retest, exit session exclusion, incomplete session, running low updated only after observation, recovery threshold equality, next-session release, AND contemporaneity, OR, no automatic expiry/deeper-price release, release without a valid entry, no bypass of old decline gate, repeated emergency episodes, open restriction at boundary.
- Funded vs virtual loss and restriction scope, allocator and other book independence, all three original books remain configured identically; demonstrate path changes are caused only by the new policy and consequent allocation, not modifications to other strategy logic.
- Grid count 4,239 logical rows, stable identities, complete domain, no inactive-parameter duplicates in effective identity, cache keys include code/config/data-door identity and effective parameters; no stale results; one logical result per row. If deduplicating executions, prove exact equivalence before aliasing.
- Data-access gates: reject later price reads by development runner, reject formal validation without committed freeze and authorization, reject later door until validation sealed, wrong hash/tampered prefix or changed vintage, incomplete common endpoint, no shared file writes, bounded data parsing (not merely output trimming). Prove identical pre-cutoff trajectory when later bars appended in synthetic or authorized prefix replay.
- Trade matcher and accounting: unchanged/worsened/improved/eliminated winners, displaced/ambiguous cases, one-to-many episodes, boundary straddlers, independent MAE reconstruction, sums of trade and window contributions, episode attribution and same-threshold pair matching. Reconcile all 4,239 logical rows across doors to appropriate precision; investigate and disclose exceptions.
- Current applicable type checks, lint, test suites, and acceptance/parity verification, scoped so as not to disrupt ongoing work. Use an engineering negative test for invalid/stale acceptance when required; do not weaken existing tests or regenerate frozen references. If full suites would compete unacceptably with the other study, report the exact subset run and outstanding checks rather than claiming success.

Document all command lines, data/code/config hashes, job IDs, toolchain, execution mode, CPU/GPU resource consumption, elapsed measured durations, and test outputs. Check storage before launch, periodically during execution, and after completion. No active job cleanup; use isolated study-local compression only if needed and verify the resulting archive. Leave the other study running.

## 11. Deliverables and user-facing report

Create a dedicated `research/` study directory and isolated result paths according to existing repository conventions. Use coherent commits on the new research branch only; do not alter any sealed prior evidence, existing configs, unrelated tracked/ignored files, active worktree, deployment or other branch. Do not commit raw market data, large generated caches, credentials or sensitive operational details. If pushing is conventional, push only the new research branch after checking size and repository rules; no force-push. Preserve reproducibility and provide exact recovery/replay commands.

At minimum provide:

- `README.md`, `PROTOCOL.md`, adoption/authorization and freeze manifests, `BASELINE_AND_MECHANISM_SPEC.md`, `ISOLATION_AND_RESOURCES.md`, `VERIFICATION.md`, `RUN_COMMANDS.md`, development/validation/final reports, `LIMITATIONS_AND_CONCLUSION.md`, and any formal amendments/failed-attempt records.
- A single complete `all-configurations.csv` (and JSON or JSONL) with exactly 4,239 logical rows, including baseline and all failed/inert policies. Include stable IDs, all effective parameter values, development rank/tie label, every window's net and risk metrics, D1 GDX/VGT/Growth counts and contribution, emergency and restriction counts, prior winners harmed/eliminated and dollars, changed/identical trades, prior losers improved/worsened, pre-November profit delta, corresponding Lot 45 outcome and loss/MAE, subsequent GDX losses, total episode loss and loss avoided, restriction/release outcome, and full portfolio post-validation and cumulative net. Use explicit null/NA reasons and separate signed P&L from positive loss magnitudes. Provide sortable CSVs, not only selected Markdown tables.
- Complete per-configuration trade ledgers, matching records, event ledgers and window attribution outputs in compressed machine-readable form. If physically deduplicated, the bundle must contain an exact manifest mapping every logical configuration to a complete accessible ledger and a simple verified command to expand it; no user-side hunt through local caches. Include a compact per-trade comparison table focused on prior winners harmed and prior losing trades affected, plus all trades in complete exports.
- Readable summary tables: unchanged N/original vs exact 8% stop-only; exact 8% stability/recovery/AND/OR summaries; all release-family development and validation profiles; pre-cutoff behavior preservation; sensitivity surfaces and support counts; separate November episode table and detailed examples of same-entry loss mitigation, repeated stop-outs and missed recoveries. Include representative adverse outcomes, not merely improvements. Explain the difference between initial trade loss avoided and cumulative GDX episode loss avoided.
- Clearly report which variants remain behaviorally identical to the incumbent before November, which harm zero previous winners but affect losers, which reduce individual principal loss yet worsen cumulative episode loss, and which reduce both. Show the magnitude of all changes and indirect VGT/Growth effects. Do not equate exact historical trade preservation with proof of future safety.
- Final state: branch and commit, study readiness/closure, any blockers, resource isolation evidence, actual completed endpoint, check that the original multi-security job is still running or note if it naturally completed independently, original worktree/caches untouched by this study, no merge/deployment. If the assignment could not complete without affecting the other study, report partial results, sealed stages, and exact safe next action; do not interrupt it.

### ZIP handoffs (mandatory)

Produce a self-contained ZIP at each completed major stage (engineering/protocol, development freeze, formal validation, final evaluation), with a final consolidated ZIP containing the review materials, frozen configs/catalog, relevant code/diff or reproducible commit references, reports, verification records, all sortable result tables, and complete compressed ledgers/mapping needed to review all 4,239 variants. Do not include existing huge optimization archives, canonical market files, dependencies or credentials. Include a file manifest with SHA-256 hashes, test each archive's integrity, and report exact local paths, archive sizes and final archive SHA-256. The user should not need to manually collect `.md` files, CSVs or other evidence.

## 12. Definition of done

The assignment is complete when the multi-security research has not been interrupted; the baseline is exactly reproduced; the narrow, opt-in emergency loss/recovery policy is implemented and verified; the complete 4,239 logical configurations are evaluated under the applicable research governance; the development selection records are sealed before validation; validation is sealed before later-data evaluation; every variation has full-history and detailed historical/November trade-level comparisons; and a verified final ZIP is available.

Keep the original N/original and New L0 untouched. Do not adopt a new phenotype, merge into `main`, refresh shared market data, modify the active multi-security worktree, reopen previous optimization campaigns, or fit any rule to the November outcome. Report negative or inconclusive findings without attempting to rescue the hypothesis. End the assignment with the evidence and limitations, not a new unrequested research program.
