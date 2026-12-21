# Research roadmap — D1 + Growth shared-pool priorities

The sequence the user agreed (Priority 1 brief, 2026-11-08; reordered by the Priority 3 brief, 2026-11-08; Priority 3
split into 3A/3B by the Priority 3A brief, 2026-11-09; the bounded Growth-lifecycle comparison brought forward as 5A and
Priority 4 split into 4A/4B by the Priority 5A brief, 2026-11-09; 3B commissioned with C4 as the preferred benchmark by
the Priority 3B brief, 2026-11-09; 3C placed after 3B and before 4A by the Priority 3C brief, 2026-11-10; 4A commissioned
after the user's review of 3C by the Priority 4A brief, 2026-11-10; the bounded optimization-process audit run now, with 4B
and broader funding research deferred, by the process-audit brief, 2026-11-10; the matched L0/L1/L2 lifecycle
optimization (5B) approved as the next study, and Growth screening of other ETFs planned after its review, by the 5B
brief, 2026-11-11; 5B reviewed with L0 kept as the working funding model, **Strategy Lab pooled-candidate viewing made
Priority 6**, and Growth for other ETFs renumbered **Priority 7**, to follow only once Priority 6 works and is reviewed,
by the Priority 6 brief, 2026-11-11; Priority 6 reviewed and Priority 7 split into the 7A screening and a 7B focused
optimization pending review, by the Priority 7A brief, 2026-11-11; the New L0 trading-session re-optimization commissioned
as the next optimization study after the user reported Priority 7 complete, by the Priority 8 brief, 2026-11-12; the New
L0 shadow-position eligibility study (row 9) commissioned by the shadow-eligibility brief, 2026-11-12; the New L0 risk-aware
successor foundation (row A1: standard 2.2.0 and the optional D1 risk controls) commissioned by the Assignment 1 brief,
2026-11-13), with status and outcome as of 2026-11-13. Every priority follows the [optimization standard](OPTIMIZATION_STANDARD.md)
(current version 5.0.0, effective 2026-11-27, with evidence categories — formal historical research, manual
post-validation evaluation, controlled prospective (shadow) evaluation, live trading (§0.3, §1.13–§1.16); 4.0.0, effective
2026-11-27, with explicit research date ranges (§1); 3.0.0, effective 2026-11-19, made
official optimization GPU-only (§9); reports are text and tables only, §7.7):
- development 2016-01-04 → 2024-12-31 for all optimization and selection;
- 2025-01-01 → 2026-10-30 (the explicit validation end of research date range R1, `config/research/date-ranges.json`)
  only for validating frozen selections, which is validation on previously examined history, not an untouched holdout;
  data appended later (VGT/GDX through 2026-11-25 on 2026-11-27, `docs/data-updates/2026-11-27/`) are for manual
  post-validation evaluation only and never extend it;
- a maximum minute drawdown of $35,000 on one fixed $100,000 principal budget.

Each priority is commissioned and reviewed separately. Nothing starts automatically after another finishes.

| # | Priority | Status | Study | Outcome |
|---|---|---|---|---|
| 1 | D1 entry eligibility (VG #2 Balanced) | **Complete** (2026-11-08) | [`research/vg-balanced-entry-eligibility/`](../../research/vg-balanced-entry-eligibility/REPORT.md) | No useful benefit at the fixed control: eligibility stays OFF. The cost came from capital displacement, not the delayed trade. |
| 2 | VGT D1 + Growth in one shared $100,000 pool, and its separate-then-pooled follow-up | **Complete** (2026-11-08) | [`research/vgt-d1-growth-joint/`](../../research/vgt-d1-growth-joint/REPORT.md); [follow-up](../../research/vgt-d1-growth-separate-pooled/REPORT.md); [standard 1.0.0](OPTIMIZATION_STANDARD.md) | A working combination, but no robust improvement: the plain D1 primary + Growth #4 combination beat the joint primary; the joint procedure was chronologically unsupported; architecture A supported. The separately optimized pair pooled was weaker still. |
| 3 | **VGT + GDX D1 + Growth** in one shared $100,000 pool (four components) | **Complete** (2026-11-09) | [`research/vg-d1-growth-joint/`](../../research/vg-d1-growth-joint/REPORT.md) | **Negative result.** The frozen primary (an informed four-component refinement: $338,642.84 / DD $20,393.61 on development) lost $32,190.25 on 2025–2026 with a $57,568.06 DD (V1–V3 fail). The independent joint procedure was chronologically unsupported (−$61,544.61, sequential DD $102,257.90), although its C24 primary passed validation (+$76,802.05) without funding Growth·GDX. No combined system credibly improved on VG #2 (validation +$74,688.80). The unchanged VG #2 + Growth #4 + Appendix A combination failed the development tail gate (Q3) but did best afterwards, descriptively (+$139,887.46). Searched GDX Growth books were mostly unfunded. The original result is preserved unchanged. |
| 3A | Diagnostic of Priority 3: GDX Growth participation and neighbourhood risk | **Complete** (2026-11-09) | [`research/vg-d1-growth-diagnostic/`](../../research/vg-d1-growth-diagnostic/REPORT.md); [standard 1.1.0](OPTIMIZATION_STANDARD.md) | **GDX Growth went unfunded for three compounding reasons.** (1) The selected GDX books barely decided: 0 decisions in 10 of 28 finalists, 1–4 in 16, as trend-filter and recovery-gate blocks silenced them. (2) Their few decisions met a slot held by Growth·VGT or D1·VGT, with no idle overlap in 11 of the 12 refused-only cases. (3) In the Growth-only search, pairs funding both books earned less on development, so promotion chose VGT-only pools. That penalty is partly architectural: a short GDX lot can lock VGT's long Growth trade into an unfunded virtual hold for hundreds of idle sessions. **A's and B's Q3 misses** come from a narrow Growth·GDX timing cliff (Appendix A's trailing stop 7% → 7.3% gives a $38.2k DD) with modest severity: mean excess about $4k, worst $55,963.54, every draw profitable. B's p90 is within finite-draw uncertainty of $35,000; A's is not. The informed primary has a rarer but deeper tail (worst-10% mean $41,591 against A's $40,207). The Q3 verdicts stand; A and B remain user-directed candidates. **Recommendation:** a bounded current-versus-funding-aware comparison (Priority 5, brought forward) before 3B. |
| 5A | **Brought forward from Priority 5:** bounded comparison of Growth funding lifecycles (L0 current virtual book, L1 actual funding with fresh canonical opportunities only, L2 one retained refused opportunity: 20 sessions, 5%) on unchanged phenotypes; the three VG #2 + Growth combinations; matched and standalone neighbourhoods | **Complete** (2026-11-09); **reviewed** (the user commissioned 3B under L0) | [`research/vg-growth-funding-lifecycle/`](../../research/vg-growth-funding-lifecycle/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **The lifecycle does little, and where it matters it mostly hurts.** L1's paired median effect is within ±$2,500 for all nine core Growth subjects. L2 helps A but hurts B and C85, and its one centre re-entry (08500a60, April 2020) lost $4,609.29. Freeing a refused Growth book lets it displace better D1 trades (A −$11,696.39, IP −$83,057.12 at their centres). The GDX-to-VGT cost is the refusal at VGT's trend entry, which no post-refusal lifecycle recovers. No combination dominates: E (VG #2 + GDX Growth) has the highest development centre net, C4 (VG #2 + #4) the best risk evidence, and B is dominated. Standalone: 08500a60 has the strongest matched local stability, then #4; Appendix A alone is fragile (52% of nearby draws > $35,000 DD). **Recommendation:** 3B under L0 with protected both-symbol exploration; neither L1 nor L2 for 3B. |
| 3B | Larger-budget VGT + GDX portfolio optimization under L0, with **C4** (VG #2 + VGT Growth #4, GDX Growth OFF) as the user's preferred benchmark and fallback | **Complete** (2026-11-10); awaiting review | [`research/vg-d1-growth-expanded/`](../../research/vg-d1-growth-expanded/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **Keep C4.** A 4.6× larger independent search (131,072 base proposals per cutoff; 5.83 M evaluations in all) and informed fixed-D1 and joint lanes found configurations earning more than C4 on development: the formal primary, a C4 relative with refined D1 books, +$79,377.88. **None dominated C4**, so there is no replacement candidate. The formal primary is a higher-profit trade-off with a heavier tail (p90 DD $31,814.77 against $24,519.07) and earned $3,454.28 less than C4 in validation. The closest challenger keeps VG #2's D1 books and refines #4 (trend filter OFF, 5.7% trailing stop; *clarified 2026-11-10: that parenthesis is incomplete — this VGT Growth vector, later aliased C4-refined, differs from #4 in 17 settings, including the initial stop OFF, `research/c4-gdx-growth-partner/CONTROL_MANIFEST.json` `c4Refined.differencesFromGrowth4`; its recorded results are unchanged*): +$57,783.80 at the centre, p90 DD $189.64 worse (within instrument noise), validation $7,568.69 below C4. C4 qualified under the fresh instrument. E, A and B failed Q3 again as near misses. The independent procedure was chronologically unsupported (sequential DD $60,874.87). GDX Growth contributed causally only where substantively funded, and there it cost VGT trend entries. |
| 3C | **Fixed-anchor GDX partner search:** Growth·GDX searched alone beside fixed **C4-refined** (3B's `C24/informed-fixed#1 profit`, the lead), fixed original **C4**, and fixed VGT Growth #4 without D1 (companion) | **Complete** (2026-11-10); **reviewed**: the user declined adopting a GDX Growth partner (Priority 4A brief, 2026-11-10) | [`research/c4-gdx-growth-partner/`](../../research/c4-gdx-growth-partner/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **Keep GDX Growth OFF beside every baseline.** Searching GDX alone (116,928 new GDX proposals over four cutoffs, 66.7% for C4-refined; 1.57 M evaluations) raised development net by ≈ $39,000 beside C4-refined and C4 and by ≈ $120,000 beside #4 alone, but **no partner dominated C4-refined or C4** (several were within finite-draw noise of doing so: equal DD, higher p10, p90 DD $47–$298 worse). The gains rest on one or two GDX trades (the 2019 gold rally is 80% of the C4-refined primary's increment); the selected GDX books barely traded in 2025–2026 (validation equal to C4-refined and #4 alone; +$144.73 beside C4 — *clarified 2026-11-10: this describes the arms' primaries; not every 3C partner added nothing in validation: R's robust-profit and balanced holders each added +$1,766.52 beside C4-refined with one GDX lot, and the user still declined adoption*), and the descriptive fold repeats trailed every baseline (C4 arm −$108,057.54 with a $45,937.90 DD). C4-refined's GDX books transfer to C4; #4-alone's do not. Appendix A failed Q3/Q7 beside C4 and #4 again. C4 and C4-refined stay distinct baselines; no preference is recorded. |
| 4A | Dedicated standalone GDX Growth optimization | **Complete** (2026-11-10); awaiting review | [`research/gdx-growth-standalone/`](../../research/gdx-growth-standalone/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **Qualified on development, not reliable forward.** An independent search (16,384–20,480 proposals per cutoff at C19–C24) and an informed lane (Appendix A + 13 predeclared 3B/3C GDX vectors; 8,192) found 24 qualified standalone books at C24; the primary, independent `C24/indep-rise#1 profit`, earns $139,668.45 / DD $17,483.62 (conf. p10 $63,711.46, p90 DD $24,504.45) and dominates Appendix A on matched development evidence (Appendix A fails Q3/Q4: p90 $55,405.46, 51.8% breaches). But the selected books trade only on violent rebound days (minimum-strength eligibility invalidates ordinary crossings): the March 2020 episode is 52–82% of their net, they made no trade in 2016–2019, and the **primary made no trade in 2025–2026** (validation $0.00, fails V1); only the robust-profit holder `informed#2` traded (+$39,487.05). The independent procedure is **chronologically unsupported** (2020–2024 −$16,537.03, sequential DD $47,820.43 in 2022). Appendix A (browser-chosen with 2025–2026 in view) earned +$87,340.87 and reproduced its native target exactly ($141,157.37). 4B export set frozen: the primary, `informed#2`, P08, P09 (3C vectors, research controls only) and Appendix A. |
| PA | **Bounded optimization-process audit** (a separate workstream from the original Priority 5 funding research): archive reselection on 3B and 4A's actual independent cutoff candidate sets, the original selection rule against three frozen alternatives (tail severity, subperiod consistency, episode sensitivity), a frozen hindsight cohort per cutoff; no new search | **Complete** (2026-11-10); reviewed (the user approved 5B next, 2026-11-11) | [`research/optimization-process-audit/`](../../research/optimization-process-audit/REPORT.md); **[proposal for review](../../research/optimization-process-audit/PROCESS_PROPOSAL.md)**; [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **No demonstrated improvement; stop investing in selection-formula changes of this kind.** None of the three alternatives improved 2020–2024 selections; none kept the sequential DD within $35,000 in either subject; the futility rule stopped the audit before any new 2025–2026 evaluation. Useful alternatives existed but ranked low in training (3B 2020–2021: the 4 acceptable shortlisted members ranked 19th–39th of 39) and no training feature distinguished them consistently; 85 of 96 3B cohort members breached $35,000 in 2020–2021. Neighbourhood stability reflected one reproduced episode (overlap 0.78–1.00 from C21 on). No engine defect; 4A's dormancy is the specified minimum-strength rule (a documentation sentence is incomplete). Proposals (reporting only, not adopted): episode-overlap and clipping disclosure, a post-fold hindsight cohort, stronger limitation wording, less broad optimization on 2016–2024. |
| 5B | **Matched L0/L1/L2 lifecycle optimization** (the user's approved next study after clarifying 5A's limitation; separate from the failed ranking-formula audit): the VGT + GDX D1 + Growth portfolio optimized separately under L0, L1 and L2 with matched budgets, paired seeds and identical gates; independent lanes at C19/C21/C23/C24 and an informed C24 lane centred on C4 and C4-refined; a phenotype × lifecycle cross-test matrix | **Complete** (2026-11-11); **reviewed** (Priority 6 brief, 2026-11-11): L0 remains the working funding model; the original evidence labels and results stand unchanged | [`research/vg-lifecycle-matched-optimization/`](../../research/vg-lifecycle-matched-optimization/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **No demonstrated improvement over a freshly optimized L0.** With identical proposals per arm (8,192 base per cutoff; 4,034 informed) the C24 primaries were 3B's formal primary or close relatives under every lifecycle ($382,721.46 L0; $382,163.79 L1 and L2). Frozen labels: **L1 harmful** (same profit, confirmation p90 DD $33,599.14 vs $30,182.14); **L2 conditional profit/risk trade-off** (no development gain; its independent 2020–2024 path was supported, +$49,518.36 / DD $29,279.04, while L0's breached at $67,214.22 and L1's at $106,883.44 — but each L2 replicate's own path breached, and its 2020–2021 gain came from one retained re-entry). L1 can produce lifecycle-adapted phenotypes (an independent B pool earning $126,455.98 under L0 and $214,405.77 under L1); differences stayed within search variability. Validation (examined history): all primaries passed and trailed C4 (+$99,081.34). Engine end-of-door case fixed by amendment A1. **Recommendation:** keep L0; run the ETF screening under L0. |
| 4B | GDX-only D1 + Growth optimization | **Deferred** (process-audit brief, 2026-11-10; 5B brief, 2026-11-11: not a prerequisite of the ETF stage; not cancelled) | — | VG #2's GDX D1 book and the existing GDX Growth as controls; same windows and standard. If resumed, the audit recommends a bounded comparison of 4A's frozen export set by complete pooled reruns (no new search). |
| 5 | Remaining alternative pooling and funding behaviour | **Deferred** until a specific evidence-backed hypothesis exists (process-audit brief, 2026-11-10; not cancelled); 5A complete and unchanged; 5B (matched lifecycle optimization) approved separately; broader allocation / reassessment / preemption studies stay deferred and are not prerequisites of the ETF stage | — | D1 funding-aware state, other refusal lifecycles and allocation or capacity alternatives, if still worthwhile after 5A. The current virtual-book behaviour stays the production model; the 5A lifecycles are experimental study policies, not defaults. |
| 6 | **Strategy Lab pooled-candidate viewing** (application integration, not an optimization): select any of five frozen candidates — the **new L0 primary** (5B `C24/L0/informed/R1#1 profit`), **C4-refined**, **original C4**, **VGT-only D1 primary + Growth #4**, **VGT-only D1 primary + Growth 08500a60** — and inspect its actual funded D1 and Growth trades from ONE replay of the research engine | **Complete** (2026-11-11); **reviewed** (Priority 7A brief, 2026-11-11: the five-candidate viewer works; its service, code, catalog, data, saved runs and caches are preserved) | [`docs/strategy-lab/POOLED_CANDIDATES.md`](../strategy-lab/POOLED_CANDIDATES.md); [report](../strategy-lab/reports/2026-11-11-pooled-candidates/REPORT.md) | A **Portfolios** tab: a frozen read-only catalog built from the research records, a thin bridge from the verified pooled engine (5B `runLife` L0 = Priority 3's `run`), a validated replay cache, VGT/GDX tabs with D1 (square) and Growth (round) markers, partial and final exits, an expandable positions ledger, the portfolio's equity and minute drawdown, refused signals optional (OFF). **All five reproduce their archived figures to the cent** (full-history net, minute DD, 2025–2026 net, development checks, every archived record field and ledger). No search, retuning, substitution or deployment. |
| 7A | **Bounded Growth suitability screening across other ETFs** (standalone Growth per ETF under L0; the same 1,024-proposal search per eligible ETF at C19/C21/C23/C24, the whole ETF-and-phenotype selection repeated at every cutoff; an informed transfer lane of nine exact VGT/GDX vectors at C24; ≤ 3 new ETFs shortlisted by a frozen development rule) | **Complete** (2026-11-12); **awaiting the user's review** | [`research/growth-etf-screening/`](../../research/growth-etf-screening/REPORT.md); [standard 2.0.0](OPTIMIZATION_STANDARD.md) | **No convincing new-ETF opportunity.** 60 of 64 inventoried ETFs eligible (GDXJ, OIH, XLRE, XLF untested: history or an unadjusted XLF special distribution). Development profits were widespread (51 ETFs had a qualified C24 book) but concentrated in US technology funds that duplicate VGT. The complete ETF-and-phenotype procedure was **chronologically unsupported** (SMH → XLK → IGV: +$1,292.58, sequential DD $57,711.81 in 2022–2023). Only five own procedures were supported (EEM, GDX, GLD, IAU, XHB). The frozen shortlist **XHB, EEM, GLD** mostly failed 2025–2026: XHB −$14,552.44, EEM no trade, **GLD +$6,152.97 with a $32,933.23 reset DD** (passes, near the ceiling). The universe primary SMH#1 (a near miss) earned +$35,685.87. ETF-specific search beat the fixed transfers in 17 of 24 ETFs where both qualified. Native targets reproduced exactly; 1,188,014 fresh simulations of the 2,000,000 ceiling. **Recommendation:** stop broad ETF Growth expansion; at most a narrow gold-only 7B with prospective shadow observation. |
| 8 | **New L0 trading-session re-optimization:** recover and lock in the method that produced New L0 (reference method NL0 1.0.0); add an explicit, experimental NYSE-session maximum-hold unit (calendar days stay the default); re-optimize New L0's VGT + GDX D1 + Growth combination (Growth·GDX OFF) under sessions with NL0 at ≈ 3× its effort; compare A (New L0, calendar), B (New L0, sessions), C (re-optimized, sessions) | **Complete** (2026-11-12); **awaiting the user's review** | [`research/vg-l0-session-hold/`](../../research/vg-l0-session-hold/REPORT.md); [method NL0](methods/NEW_L0_METHOD.md); [standard 2.1.0](OPTIMIZATION_STANDARD.md) | **Calendar-day holds remain preferable.** Sessions hurt the fixed phenotype (B − A −$41,863.67 on development; B fails Q3, as does every incumbent under sessions) by extending losing D1·GDX maximum-hold exits and displacing later trades from the one slot. Re-optimization (132,890 proposals, 1.46 M requested evaluations: 2.7–3.0× the original L0 arm) recovered +$32,818.88 but C trails New L0 by $9,044.79 on development, $8,118.44 in 2025–2026 (examined history) and $17,163.23 over full history; frozen labels B vs A and C vs A *harmful*, C vs B *conditional trade-off*; the session procedure is chronologically unsupported (+$25,237.54, DD $58,866.62). New L0 stays the frozen benchmark; no replacement. |
| 7B | Focused Growth optimization of the promising ETFs | **Pending the user's review of 7A**; not started; nothing starts automatically | — | 7A's proposal (`REPORT.md` §9): stop, or a narrow **7B-gold** (standalone GLD at 4A's scale, IAU substitute control, GDX reference) whose forward evidence would come from prospective shadow observation (2025–2026 is now examined). |
| 9 | **New L0 shadow-position entry eligibility:** an experimental, allocator-level option (a refused entry stays eligible while its hypothetical trade is open; at a capital release live shadows compete after fresh signals; a delayed entry is a new, independent position) with three toggles (D1·GDX, D1·VGT, Growth·VGT; default OFF); the 8 combinations on New L0's fixed parameters; four NL0 optimization tracks — A1 informed joint, A2 informed sequential (D1 pair, then Growth), B1 fresh joint, B2 fresh sequential (B1, B2 each ≥ 3B's scale: 6.8 / 7.0 M evaluations) | **Complete** (2026-11-13); **awaiting the user's review** | [`research/vg-l0-shadow-eligibility/`](../../research/vg-l0-shadow-eligibility/REPORT.md); [method NL0](methods/NEW_L0_METHOD.md); [standard 2.1.0](OPTIMIZATION_STANDARD.md) | **No material improvement; keep New L0 (all toggles OFF).** On New L0's parameters Growth·VGT eligibility is inert and every D1 combination is *harmful* (−$50,827 to −$137,628 on development: delayed D1 entries displace New L0's larger fresh trades). Re-optimized, the nominee (A1, Growth·VGT ON) earns +$3,654.58 on development — *inconclusive* (not replicated; weaker p10) — and A2's primary +$1,400.61 — *no material difference*; both gains are one 2023 delayed Growth entry net of costlier parameters. Fresh tracks find different, far worse phenotypes (*harmful*) and both fresh procedures are chronologically unsupported (DD $80,475 / $74,307). Joint vs sequential: no consistent difference; informed beats fresh. Validation (examined): nominee $94,336.06 / full $480,712.10; A2 $100,436.47 / $484,558.55; New L0 reproduced exactly ($96,883.72 / $479,605.18). No replacement, no deployment. |
| WF | **Walk-forward robustness failure investigation** (a diagnostic, not an optimization): why the earlier-cutoff procedures behind New L0 (5B L0 arm, the trading-session study, shadow-eligibility B1/B2) repeatedly selected portfolios breaching $35,000 in 2020–2024; bug audit; recommendations before TSLA/MSFT | **Complete** (2026-11-13); **awaiting the user's review**; nothing adopted | [`research/vg-l0-walk-forward-diagnostic/`](../../research/vg-l0-walk-forward-diagnostic/REPORT.md); [standard 2.1.0](OPTIMIZATION_STANDARD.md) (scope diagnostic) | **No software defect; the failures are methodological and fundamental.** Every breach sits in the 2020 crash or the 2022 bear, regimes absent from the training windows (2024, training-like: 3/58 fold winners and 0/1,024 neighbourhood draws breach). The profit-first objective credited open winners at the cutoff (at C21 one lot bought near the 2020 bottom = 33–53% of the winners' training net, 2.4–2.5× exposure, given back in January 2022; training net ρ +0.54 with the 2022–2023 DD), and D1's net-profit stop leaves no loss exit before the maximum hold (strings of maximum-hold losses; removing the D1 pair fixes 7 of 8 failing slices). Local neighbourhoods breached in 0–8% of training draws but 54–100% on the next slice. Hindsight check: New L0 would have passed every C21 gate and ranked first on 2016–2021 data, so C21 is partly a search-coverage failure. All 4 anchors reproduced to the cent; 190 replays equal their sealed records. Recommendations for review: a precommitted chronological verdict with consequences, exposure-at-cutoff disclosure, a D1 hold-window tail stress on unseen history, routine next-slice neighbourhood checks, coverage over more ranking formulas, split adjustment and longer history for TSLA/MSFT; a proposed standard 2.2.0 (report-only) is drafted, not applied. |
| A1 | **New L0 risk-aware successor foundation (Assignment 1):** adopt the approved standard 2.2.0 (§1.8 [S] precommitted consequence of the chronological verdict; §5.9 [R] chronological exposure disclosure, report-only); specify, implement and verify three optional per-book D1 risk controls — an unconditional protective loss stop, maximum-hold policies (legacy calendar, disabled with the stop, progress-extended adaptive) and a prolonged-decline entry gate — with exact legacy parity; an Assignment 2 design draft. No optimization. | **Complete** (2026-11-13); **awaiting the user's review** (Assignment 2 needs approval) | [`research/vg-l0-risk-controls-foundation/`](../../research/vg-l0-risk-controls-foundation/REPORT.md); [standard 2.2.0](OPTIMIZATION_STANDARD.md) (scope diagnostic); code `src/d1-risk-controls/` (research branch only) | **Foundation ready; nothing selected or deployed; New L0 unchanged.** Standard 2.2.0 registered (minor: no [M] rule changed; 14/14 studies pass the preflight, earlier pins retained). The controls extend the frozen D1 engine without editing it (Priority 3, 5B and shadow evaluation digests unchanged). Legacy parity is exact: New L0 on FULL $479,605.18 / $20,385.99 / 46 lots equals 5B's sealed record in every field, and the controlled runner equals Priority 3's engine in every virtual trade, funded lot, funding decision and mark (also on D19–D24 and 120 random configuration runs). Non-default controls pass every invariant on 120 random (configuration, controls) pairs (causality, determinism, accounting, independence, stops, holds, gate); by protocol no performance of any control on real data was computed into a report. 74 synthetic tests and deterministic demonstrations; a protective stop is shown not to be a loss cap (gaps). |
| G2 | **GPU acceleration Phase 2:** a complete CUDA evaluator for the official optimization domain (D1 with the RC controls, Growth 1.4.0 in full, the L0 pool with every option, the risk-envelope inputs), bit-exact with the TypeScript engine; mandatory GPU-only official optimization with no CPU fallback and a permanent CPU/GPU parity policy (standard 3.0.0 §9); verification and benchmarks. No optimization. | **Complete** (2026-11-19); **ACCEPTED** (`config/gpu-backend/acceptance.json` on the research branch); awaiting the user's review — no official GPU optimization started | [`research/gpu-phase2/`](../../research/gpu-phase2/GPU_PHASE2_HANDOFF.md); [standard 3.0.0](OPTIMIZATION_STANDARD.md) (§9, [docs/gpu/](../gpu/README.md)); code on `research/gpu-phase2` only | **Bit-exact and ≈ 5× faster end to end.** The final parity campaign compared 144,795 candidates (141,600 seeded random genomes, every door, window, episode and adversarial fixture, 18 option sets; books trade by trade, the pooled replay, compact and detailed records, risk inputs) with 0 mismatches; two sealed Assignment 3 jobs (C19 broad1 search, 1.24 M evaluations; C19 broad qualification) were replayed identically 5.22× / 5.24× faster than on 12 CPU workers; Assignment 3's 48 sealed finalists, the fixed-seed mini-optimization (incl. a resume) and 121 determinism runs are identical; sanitizer clean; 35/35 negative tests; endurance 8 h (shortened from 24 h by the user) with 23.95 M evaluations and 0 errors. Projections: Assignment 3 scale 44 h → 8–10 h; the risk-envelope pilot ≈ 20–30 min. The limit is the Node main thread, not the GPU. |
| G3 | **GPU Phase 3 — host-pipeline acceleration, final acceptance, merge:** the GPU host path (request encoding, response decoding and the canonical record reductions) moved onto worker threads with one shared batch codec; the enforcement trust boundary hardened (the acceptance pins the enforcement code and the Git source revision; an independent verifier; a tamper suite); a fresh acceptance campaign; the accepted GPU engine merged into `main`. No optimization; the risk-envelope pilot not started. | **Complete** (2026-11-19; accepted 23:02Z UTC); **ACCEPTED** (`config/gpu-backend/acceptance.json`, schema 2, record sha256 `b08738bea6f40aa2…`); **merged into `main`** | [`research/gpu-phase3/`](../../research/gpu-phase3/GPU_ENGINE_FINAL_HANDOFF.md); [docs/gpu/](../gpu/README.md) | **Same results, ≈ 2× faster again.** Assignment 3's sealed C19 broad1 search replayed identically in ≈ 582 s (10.1× its sealed 12-worker CPU run, 9.9× a re-measurement on the same machine; 1.9× the Phase 2 path); Assignment 2's C19 base search (Growth fixed) in ≈ 725 s (6.5×, 2.3×); the C19 qualification in 164 s (7.6×). The parity campaign through the new host path: 144,795 candidates, 0 mismatches, 176 determinism runs (incl. host workers 0/1/3/12) all 0; sanitizer clean; 45/45 negative and 14/14 tamper tests; a 45-min sustained run without error. The kernels are byte-identical to Phase 2's. Pilot readiness: the official pool does not yet deliver the risk-envelope inputs to a search (a small host-path change needing a fresh acceptance). |
| G4 | **GPU Phase 4 — concurrency, batching, final acceptance and handoff:** how best to use the RTX 5090 for independent optimization jobs (one vs two, three, four at once; host workers per job; batch 4,096 / 8,192 / 16,384; one study split into parallel jobs; the kernel batch curve and the shared-queue question), correctness and isolation under concurrency, the root TypeScript fix (`hostPipeline.ts` `Transferable`) and one acceptance campaign on the final code. No optimization; no strategy change; the risk-envelope pilot not started. | **Complete** (2026-11-20); benchmarks verified bit-identical (86 jobs, 27.4 M archived evaluations); the TypeScript fix implemented (type-only); **acceptance renewal pending the user's decision** (one unattributed, non-reproducible parity mismatch in 146,356 candidates); the Phase 3 acceptance stays in force on `main`; no merge | [`research/gpu-phase4/`](../../research/gpu-phase4/GPU_CONCURRENCY_FINAL_HANDOFF.md); [docs/gpu/](../gpu/README.md) §4a | **Two jobs at once is the throughput optimum; one job is fastest per study.** Separate processes time-slice the GPU: aggregate 1.25× at two Assignment 3-shaped jobs (1.31× measured with two complete jobs; 1.30× at three, 1.29× at four), 1.55× / 1.72× for the Growth-fixed Assignment 2 job, ≈ 1.0× for small-batch or device-saturated work; each job 1.6× slower at two. Splitting one study into parallel jobs does not help (+6–7 % at two, slower beyond). Batch 8,192 with 8 host workers stays best for a single job (583 s). Merging two jobs' batches into one launch would give 1.22× over time-slicing (not built). |
| G5 | **GPU Phase 5 — parity root cause, atomic dataset cache, performance audit, final acceptance and integration:** find and resolve the one CPU/GPU record mismatch of Phase 4's campaign; make the dataset export safe under concurrent writers; profile the accepted GPU path for implementation-only gains; one acceptance campaign on the final code; conditional merge. No optimization; no strategy change; the risk-envelope pilot not started. | **Complete** (2026-11-21); **ACCEPTED** (record sha256 `49e95d7a…`, binary `f444c521…`); **merged into `main`** (`dc926536`) and verified | [`research/gpu-phase5/`](../../research/gpu-phase5/GPU_FINAL_HANDOFF.md); [docs/gpu/](../gpu/README.md) §3a | **The mismatch was a JavaScript-engine defect, not a GPU error.** Under Node 24's V8 with the Maglev compiler, two objects created by one object literal can share the storage of their number fields; it reproduced the historical signature on the historical candidate on the CPU reference side and disappears with `--no-maglev` (0 of 1,170 cold processes against 9 of 1,180), which every official process now requires. Parity 144,795 of 144,795 candidates and the original run 1,561 of 1,561 twice; 2,040 fresh CPU workers and 170 fresh GPU contexts without a mismatch. The dataset export is write-once and atomic (100 of 100 concurrent loads verified, where Phase 4 measured 34 refused). No performance change was retained (×1.00 against Phase 3): about half of a job's host time is parameter canonicalization in the canonical CPU engine, an estimated 15–30 % of a job for a separately authorized change. |
| G6 | **GPU Phase 6 — final infrastructure hardening:** extend the `--no-maglev` protection to Strategy Lab and the legacy CPU runners (and their child processes and worker threads); automatic, recoverable per-job isolation (identity, ownership lock, records, checkpoint, dataset cache) for concurrent optimization jobs; enforcement-only re-acceptance; integration. No optimization; no strategy change; the risk-envelope pilot not started. | **Complete** (2026-11-21); **ACCEPTED** (record sha256 `3610caaf…`, binary `f444c521…` unchanged) | [`research/gpu-phase6/`](../../research/gpu-phase6/GPU_INFRASTRUCTURE_HARDENING_REPORT.md); [docs/gpu/](../gpu/README.md) §3a, §4c | Legacy runner gate + child-process guard (frozen runners fork workers with an explicit execArgv that dropped the flag — shown by V8 tier probes), every npm script and Strategy Lab's server/runners refuse Maglev. `src/gpu-jobs/`: kernel-locked job namespaces; the official gate requires a held job. Two concurrent real jobs (A3 + A2), a SIGKILLed and a stopped job resumed, a shared-cache pair: every result identical to its isolated reference or sealed record; 210/210 isolation checks; parity 5,038/5,038; 48 sealed finalists to the cent. |
| G7 | **GPU Phase 7 — risk-envelope pilot prerequisites:** deliver the four risk-envelope inputs (trade principal loss and banked-capital DD, marked and liquidation) through `GpuPool`/`EvalLab` (`risk: true`, own archive identity, fail-closed), one central interpretation (`src/risk-envelope/`), full re-acceptance; the pilot's protocol, decision register, diagnostics, scaling checks and execution plan for review. No optimization; no strategy change; **the pilot not started**. | **Complete** (2026-11-22) on branch `research/gpu-phase7-risk-envelope-readiness` (not merged); **ACCEPTED** (record `bb0e3fcf…`, binary `cb2ff30b…`) | [`research/gpu-phase7/`](../../research/gpu-phase7/PREREQUISITES_READY.md); [`research/vg-l0-risk-envelope-pilot/`](../../research/vg-l0-risk-envelope-pilot/README.md) | Parity 144,795/144,795 (64,033 envelopes); risk-delivery R1–R3 0 differing incl. 2,000 threshold-edge subjects from the restored C21/C24 archives; A3 C19 broad1 with the envelope requested = sealed; negative 73/73, tamper 23/23, reliability 2 × 32 min. Awaits the user's review (decisions D-0 … D-14). |
| G9 | **GPU Phase 9 — acceptance renewal for the research-date-boundaries integration** (Assignment 2, `docs/data-updates/2026-11-27-assignment-2/`): a full checklist §2 cycle on the final integration tree (the FULL door as a verified byte prefix and the loaders' bounds; the TSLA identity fix; the legacy-test fix); staged trailing stops excluded. The only optimization was the fixed-seed engineering mini schedule on D19. | **Complete** (2026-11-28); **ACCEPTED** (record `9ebb33ce8620dead…`, binary gb9 `36dcc251…`, 48/48 gates; supersedes Phase 7's `bb0e3fcf…`), **merged into `main`**. Amendments A1 (the tamper fixture's standard) and A2 (the campaign checkout's environment) |
| G11 | **GPU Phase 11 — the per-D1-book emergency principal-loss protection as an official GPU capability** (the user's brief of 2026-12-03, `docs/integrations/2026-12-03-d1-emergency-gpu/BRIEF.md`): the policy N/emergency adopted on D1·GDX (the sealed study `research/d1-gdx-emergency-protection/`) generalized to every D1 book as a versioned, fail-closed configuration with off / fixed / searchable modes and conditional genes (`src/d1-emergency/`), its CUDA port (protocol v5, `F_D1_EMERGENCY`), a full acceptance campaign and the vintage-registry repair. Engineering, not research | **complete 2026-12-04, ACCEPTED** (record `475b224d…`, binary gb11 `2607f2bf…`, supersedes Phase 9's `9ebb33ce…`; merged into `main`): [report](../integrations/2026-12-03-d1-emergency-gpu/REPORT.md) | [`research/gpu-phase11/`](../../research/gpu-phase11/PROTOCOL.md); [usage](../gpu/D1_EMERGENCY.md); [standard 5.0.0](OPTIMIZATION_STANDARD.md) (scope diagnostic) | **A capability, not a result:** no study, phenotype or protocol enables it; N/original and N/emergency are unchanged (N/emergency's policy reproduced on the generic CPU path and on the GPU at its three pinned endpoints). Future multi-security D1 research can opt in per book under its own protocol; pools of more than two D1 books still need N-slot GPU engineering. |
| G12 | **GPU Phase 12 — D1-only shared-capital pools of up to five distinct securities as an official GPU capability** (the user's brief of 2026-12-04, `research/gpu-phase12/brief/BRIEF.md`): an N-book CPU reference (`src/d1-pools/`, `runPoolN`, bit for bit equal to `runPool` on the legacy topology), one shared CUDA D1 implementation (`d1Book`) and one allocator template (`poolCore`) for the legacy and the bounded five-slot pool path (protocol v6, `F_D1_POOL`, dataset v3), official integration with the record's explicit `poolCapability`, and a full acceptance campaign (amendments A1–A3, all in tools). Engineering, not research | **complete 2026-12-04, ACCEPTED** (record `16ca0f29…`, binary gb12 `0b5828e7…`, supersedes Phase 11's `475b224d…`; merged into `main`): [report](../integrations/2026-12-04-gpu-d1-pools/REPORT.md) | [`research/gpu-phase12/`](../../research/gpu-phase12/PROTOCOL.md); [usage](../gpu/D1_POOLS.md); [standard 5.0.0](OPTIMIZATION_STANDARD.md) (scope diagnostic) | **A capability, not a result:** five books accepted (sizes 1–5, every book with its own phenotype and emergency OFF / fixed / searchable); the legacy topology unchanged; no study, phenotype, registry or protocol enables it. The multi-security D1 research (MSD1) can adopt it under its own protocol or amendment and the user's authorization (D1_POOLS.md §4–§6). |
| OPS01 | **Persistent campaign supervision, recovery and operational standards** (the owner's brief of 2026-12-15, `docs/engineering/campaign-operations-ops01/brief/OPS01_BRIEF.md`; before SD05/A05): long-running work supervised automatically through its whole authorized workflow, without the owner having to ask whether it is still running | **Complete** (2026-12-15); **Gate OPS01 resolved** 2026-12-16 by the OPS01A brief (architecture and `main` integration accepted, subject to the OPS01A corrections) | [`docs/engineering/campaign-operations-ops01/`](../engineering/campaign-operations-ops01/SUMMARY.md); policy [CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) 1.0.0; tool [`tools/campaign/`](../../tools/campaign/README.md) | A repository standard and a working tool: every long or multi-stage assignment runs as a campaign (one manifest up to its owner gate) under systemd user units, with a persistent supervisor and an independent 60 s watchdog. It provides verified-checkpoint recovery, bounded classified retries, atomic hard-cap admission, the corrected advisory forecast (SD04's 60.17 h → 50.49 h reproduced), per-stage memory with preapproved steps, and local notifications (off-host delivery optional, owner-configured, not set up). Accepted on Apollo with 17/17 real-unit scenarios. No research, GPU evaluation or market data. |
| OPS01A | **Focused campaign reliability hardening and the permanent downloadable-handoff policy** (the owner's brief of 2026-12-16, `docs/engineering/campaign-operations-ops01a/brief/OPS01A_BRIEF.md`; before SD05): corrections F1–F6 of the OPS01 review (budget-ledger integrity, verified checkpoint recovery, no unsupervised worker, notification delivery after terminal states, meaningful progress, runtime disk reserve) and a mandatory handoff-delivery rule for every assignment | **Complete** (2026-12-16); **Gate OPS01A resolved** 2026-12-16 by the OPS01B brief (accepted conditionally; closure B1–B8 in OPS01B) | [`docs/engineering/campaign-operations-ops01a/`](../engineering/campaign-operations-ops01a/README.md) (reports, evidence and the handoff ZIP on branch `engineering/campaign-operations-hardening`); policy [CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) **2.0.0** (§15 guarantees, §16 handoff delivery); tool [`tools/campaign/`](../../tools/campaign/README.md) | All six findings reproduced on the OPS01 tool and fixed: strict budget values with incidents and fail-closed replay; checkpoints verified before any continuation; ownership-verified safe stop of a worker left without supervision, an unresolved critical state otherwise; delivery passes over terminal campaigns; only strictly increasing progress resets the milestone deadline; runtime disk breaches stop at a safe point. Accepted on Apollo with 25/25 real-unit scenarios (158 checks), 61 unit tests and the end-to-end example. Handoff ZIPs are now attached directly in the conversation (§16). Real reboot recovery and phone delivery remain unverified (owner decisions). No research, GPU evaluation or market data. |
| OPS01B | **Campaign reliability closure** (the owner's brief of 2026-12-16, `docs/engineering/campaign-operations-ops01b/brief/OPS01B_BRIEF.md`; before SD05): items B1–B8 of the independent OPS01A review — bounded and persisted supervisor relaunches, uncertain worker launches kept under control and accounting, ledger meaning and lost history, checkpoint tails, ambiguous inputs, the terminal gate's accounting, truthful elapsed time, and the completed handoff policy | **Complete** (2026-12-16); **Gate OPS01B resolved** 2026-12-17 by the SD05 brief (the independent OPS01B review accepted; OPS01B accepted conditionally; the review's F1–F3 corrected in SD05's preliminary phase: policy **2.1.1**, `main` `aad74708`, watchdog snapshot `ad6d5ffc…` deployed) | [`docs/engineering/campaign-operations-ops01b/`](../engineering/campaign-operations-ops01b/README.md) (reports, evidence and the handoff ZIP on branch `engineering/campaign-operations-ops01b`); policy [CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) **2.1.0** (§15.7, §16); tool [`tools/campaign/`](../../tools/campaign/README.md) | All eight items reproduced on the OPS01A tool (the review probes byte-identical to the brief) and fixed with assertion-based tests frozen before the fix (54; 41 failures + 3 errors on the baseline). Accepted on Apollo with 29/29 real-unit scenarios (183 checks: OPS01A's 25 with their assertions plus four new scenarios with injected launch, query, timeout and watchdog faults), 115 unit tests and the end-to-end example. Real reboot recovery and phone delivery remain unverified (owner decisions). No research, GPU evaluation or market data. |
| MSD1 | Multi-security D1 pools of 1–5 securities (branch `research/multi-security-d1-pool`; the study-level roadmap and owner-decision record is its `research/multi-security-d1-pool/ROADMAP.md`) | SD04 **complete** (2026-12-14) and **accepted at Gate D3** (2026-12-15); **SD05 complete** (2026-12-17): 60 compositions frozen (B's 40 + 20 additions 5/5/3/4/3), evidence only, as the supervised campaign `msd1-sd05`; stopped at **Gate SD05** (owner review); **A05A not started** (proposal only; its own brief, pilot and sizing gate); 2026-12-18 the A05A preparation draft stopped **blocked at Gate SD05** (no recorded owner decision; `assignment05a/`); **Gate SD05 resolved 2026-12-18** by the owner's preparation authorization; **A05A preparation complete** (2026-12-18), stopped at **Gate A05A-PREP** (`assignment05a/preparation/`; spend 0 / 0; pilot proposed, not authorized; campaign tool: RF1 fix and the opt-in D1 host guard on the study branch); **A05A engineering complete offline** (2026-12-19), stopped at **Gate A05A-ENG-READY** (`assignment05a/engineering/`; real acceptance requested with itemized limits, not approved; spend 0 / 0); **A05A offline engineering continuation complete** (2026-12-21; brief of 2026-12-20, allowance 0 / 0), stopped at **Gate A05A-ENG-READY-2** (`assignment05a/engineering2/`; status WAIT FOR PLATFORM EVALUATION; candidate campaign-tool repairs not installed; spend 0 / 0) | `research/multi-security-d1-pool/` (research branch; SD05: `security-discovery05/`) | See the SD05 and Gate D3 decisions below. |

**Decisions recorded (SD05 brief, 2026-12-17; Gate OPS01B resolved, rows OPS01B and MSD1).**
- **The independent OPS01B review accepted; OPS01B accepted conditionally.** Its three reproduced defects F1–F3 were
  corrected in SD05's preliminary phase: per-campaign supervision, worker enumeration, usage telemetry. Policy 2.1.1,
  focused `main` integration `aad74708`, watchdog snapshot deployed. There was no intervening gate and no OPS01C.
- **SD05 authorized through its handoff:** an evidence-only freeze of 60 distinct security sets. That is SD04
  shortlist B's 40 plus 20 additions: 5 omitted leaders, 5 chronological near-misses, 3 incomplete promising pools,
  2 + 2 rescue/control probes and 3 weaker representatives. It used no market data and no evaluation, and selected no
  phenotype. It stops at **Gate SD05**.
- **A05A** stays a proposal for a separate brief: 720 core jobs × 50,000, 36 M core evaluations, ≈ 37.3 M in total;
  planning ceilings 50 M evaluations / 40 GPU-job hours, with a pilot and sizing gate. Nothing here authorizes A05A.

**Decisions recorded (OPS01B brief, 2026-12-16; Gate OPS01A resolved, rows OPS01A, OPS01B and MSD1).**
- **OPS01A accepted conditionally**; the closure B1–B8 is OPS01B, which stops at **Gate OPS01B** (owner review). The
  OPS01A watchdog stays in service until a replacement is accepted on Apollo.
- **No reboot, logout or off-host notification** within OPS01B; the earlier deferrals stand.
- **SD05 remains the next proposed research assignment**, after Gate OPS01B and under its own brief, with the plan
  unchanged (60 distinct compositions: SD04 shortlist B's 40 + 20 evidence-driven); **A05A** separately (720 core jobs,
  36 M core evaluations, ≈ 37.3 M in total; ceilings 50 M evaluations / 40 GPU-job hours). Each real runner passes its
  own checkpoint, budget, progress, storage and downstream integration checks before launch. No new infrastructure
  project. Nothing here authorizes execution.

**Decisions recorded (OPS01A brief, 2026-12-16; Gate OPS01 resolved, rows OPS01, OPS01A and MSD1).**
- **OPS01 accepted** (architecture and `main` integration), subject to the OPS01A corrections; OPS01A stops at
  **Gate OPS01A** (owner review).
- **No reboot test** (Apollo serves other work): simulated restarts suffice for OPS01A, and actual host-reboot recovery
  stays **unverified**. Deferred; not to be requested again within OPS01A.
- **Off-host (phone) notifications deferred** unless separately authorized: local notifications only; no account,
  topic, production sink or off-host data.
- **Every handoff ZIP is attached directly in the Claude conversation** (final, partial and blocked alike):
  [CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md) §16. Task ZIPs and bulk evidence stay on their task branches.
- **SD05 is next after Gate OPS01A** under its own brief, with the plan unchanged: freeze 60 distinct compositions
  (SD04 shortlist B's 40 + 20 evidence-driven). **A05A** follows under a separate brief: 720 core search jobs, 36 M
  core evaluations, ≈ 37.3 M in total; hard ceilings 50 M requested / 40 GPU-job hours. None of this authorizes
  execution.

**Decisions recorded (OPS01 brief, 2026-12-15; Gate D3 resolved, rows OPS01 and MSD1).**
- **SD04 complete** as conditional, discovery-informed development screening only. No strategy has been
  deployment-qualified.
- **OPS01 before SD05/A05.** From now on, long-running and multi-stage work runs as supervised campaigns
  ([CAMPAIGN_OPERATIONS.md](CAMPAIGN_OPERATIONS.md)).
- **SD05** (next, once OPS01 is reviewed; not started) freezes a modified broad shortlist of **60 distinct
  compositions**: SD04 shortlist B's 40, plus 20 across robust leaders, chronological near-misses, legacy/incomplete
  promising pools, rescue/control and weaker representative pools. The exact 60 selections are SD05's work.
- **A05A direction** (a later assignment, subject to its own frozen protocol, sizing and acceptance; **not run now**):
  - 60 compositions × 4 cutoffs × 3 arms × 50,000 search evaluations: 720 search jobs, ≈ 37.3 M requested evaluations
    including confirmation and overhead.
  - Hard ceilings: **50 M requested evaluations / 40 GPU-job hours**.
  - Search domain: A05 independently searches every eligible core D1 gene per book, the hold cap, and emergency ON/OFF
    (fixed AND 975/1/100).
  - Arms: seeded, from-scratch and protected plain-D1.
  - Chronology: no later-cutoff seeds in earlier searches, and no forward results in the training objective.
  - Risk: the policy `re-40-25-25@1.0.0` and the strict chronological criterion are kept; a supplementary continuous
    banked-capital risk classification is added; there is no retroactive requalification.
  - A05B–D / A06 follow only if the evidence warrants.
- **Scope unchanged:**
  - The 11 eligible non-technology names, unchanged: DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB.
  - 1–5 distinct securities per pool, no cardinality preference.
  - Excluded: COPX, technology-heavy candidates, cooldown, new strategy features, an elaborate execution model, and an
    expanded GPU dataset capability.
  - Economics: one funded slot, $100,000 non-compounding, 11% simple annual margin interest, 5 bps per side.
  - Data: development through 2024-12-31. 2025–2026 is discovery-informed, not an independent holdout.
  - No validation or deployment is authorized.

**Decisions recorded (shadow-eligibility brief, 2026-11-12; row 9).**
- The New L0 shadow-position eligibility study (row 9) was commissioned and completed; New L0 stays the frozen benchmark; no
  candidate is adopted or deployed (adoption needs the user's decision). The eligibility option exists only in the study's
  own allocator (`src/vg-l0-shadow-eligibility/`), default OFF; it is not merged into `main` or wired into Strategy Lab.
- **Documentation preserved on `main`** (Phase 0, documentation only, `2346a1b5`): NL0 1.0.0, standard 2.1.0 and its
  companions, this roadmap and the trading-session study's records. The trading-session engine change stays on
  `research/vg-l0-session-hold` only; historical integrity checks are unchanged (Priority 3's digest is its sealed value on
  the shadow-eligibility branch).
- **Unresolved decision (the user's; to be revisited after reviewing row 9):** after reviewing the shadow-position
  eligibility study, decide whether the subsequent from-scratch calendar-day versus trading-session comparison should
  **A.** hold the selected shadow-eligibility configuration fixed under both holding-period conventions, or **B.** allow the
  three eligibility toggles to be optimized independently under both conventions. The two holding-period conventions must
  receive symmetric treatment. Neither option is selected; that study is **not started** and needs the user's authorization.

**Decisions recorded (Priority 8 brief, 2026-11-12).**
- The user reported Priority 7 complete and commissioned the **New L0 trading-session re-optimization** (row 8) as the next
  optimization study; this roadmap records 7B's own status unchanged (not started).
- **Method preserved:** the procedure that produced New L0 is a versioned reference method (`methods/NEW_L0_METHOD.md`,
  NL0 1.0.0); standard 2.1.0 (minor) adds §3.5 (convention changes) and §4.8 (reproducing a reference method).
- **Engine:** an explicit, experimental `holdUnit = 'sessions'` option; calendar days remain the default and every frozen
  result reproduces. No candidate, catalog entry or deployment changed.

**Decisions recorded (Priority 7A brief, 2026-11-11).**
- **Priority 6 is reviewed:** the five-candidate Strategy Lab viewer is complete; its working service, code, catalog,
  data, saved runs and caches are preserved (7A changed none of them).
- **Priority 7A (bounded Growth suitability screening across other ETFs) ran and is complete**; **7B (focused
  optimization) is pending the user's review** of 7A and starts only if commissioned.
- **Still deferred:** Priority 4B and broader allocation / reassessment / preemption experiments. **Concluded:** the
  separate short-term dip-recovery project. Neither was started.
- **Unchanged:** every existing candidate identity and prior verdict; the optimization standard (2.0.0); 7A adopted none
  of the process audit's ranking formulas and no new activity, concentration or tail-severity gate.

**Decisions recorded (Priority 6 brief, 2026-11-11).**
- **The matched lifecycle optimization (5B) is reviewed; L0 remains the working funding model.** 5B's original evidence
  labels (L1 harmful, L2 conditional profit/risk trade-off) and results are preserved unchanged.
- **Priority 6 is Strategy Lab pooled-candidate viewing** (this roadmap's row 6): the five named candidates, the new L0
  primary included, viewable as complete pooled portfolios. It is application integration only — no optimization, ETF
  screening or next-priority work starts with it.
- **Priority 7 is Growth for other ETFs**, only after the Priority 6 functionality is working and reviewed. This
  explicitly supersedes the ETF-first sequence in 5B's brief and report (kept there as history).
- **Still deferred:** 4B and the broader allocation / reassessment / preemption research. **Still declined:** the 3C GDX
  partner.
- **Catalog inclusion is permission to inspect**, not a live-trading instruction or a new favourite designation; the
  catalog's order is not a safety ranking.

**Decisions recorded (5B brief, 2026-11-11).** *(Its next-stage sequence is superseded by the Priority 6 brief above: the
ETF stage is now Priority 7, after Priority 6.)*
- **The process audit is complete.** Its ranking-formula experiment failed; none of its formulas (tail severity,
  best-year-excluded, top-episode-excluded) is adopted. Its observations (episode dependence, parameter clipping, sparse
  decisions, local stability versus later periods) are carried as reporting only.
- **The matched L0/L1/L2 lifecycle optimization (5B) is the approved next study**, a specific experimental comparison
  separate from the audit: 5A changed funding behaviour on unchanged phenotypes, so it did not compare the best portfolios
  a matched search finds under each lifecycle. **5A remains complete and unchanged.** L0 stays the production model; no
  experimental lifecycle becomes a default; no deployment is implied.
- **After the review of 5B, Growth suitability screening for other ETFs is the next planned stage**, followed by focused
  optimization of the promising ETFs. *(Superseded 2026-11-11: now Priority 7, after Priority 6.)* **Priority 4B and broader allocation, reassessment and preemption studies remain
  deferred** and are not prerequisites for the ETF stage. The 3C GDX partner stays declined; C4 and C4-refined stay
  distinct baselines. Nothing starts automatically.

**Decisions recorded (process-audit brief, 2026-11-10).**
- **Sequencing approved by the user:** the bounded optimization-process audit now; **Priority 4B deferred**; **broader
  funding research deferred** until there is a specific evidence-backed hypothesis; **Priority 6 (other ETFs) remains
  pending** *(renumbered Priority 7 on 2026-11-11; Priority 6 is now Strategy Lab pooled-candidate viewing)*. Neither deferred item is cancelled; none starts automatically. The audit is a separate workstream from the
  original Priority 5 funding research: **5A is complete** and its L0/L1/L2 comparison was not repeated.
- **Unchanged:** C4 and C4-refined (3B `C24/informed-fixed#1 profit`) stay distinct research baselines; the frozen GDX
  candidates (4A's export set; `informed#2 robust` a research candidate) stay as frozen; the 3C GDX partner stays
  **declined** (not adopted).
- **The audit's result** (row PA): no demonstrated improvement from three alternative selection formulas; its process
  proposals are in `research/optimization-process-audit/PROCESS_PROPOSAL.md` and await the user's review. The
  optimization standard is unchanged (2.0.0); no experimental policy becomes a rule.

**Decisions recorded (Priority 4A brief, 2026-11-10).**
- **Priority 3C is reviewed and complete.** The user **declined** to adopt its additional GDX Growth partner, particularly
  because the earlier-cutoff selections underperformed their GDX-off baselines. Its results and candidate records are
  preserved; non-adoption does not mean every candidate failed qualification (all 3C partners qualified on
  development). Its GDX vectors may serve as labelled research controls or informed seeds, never as an approved
  addition under another name.
- **C4-refined is the accepted alias** for Priority 3B's `C24/informed-fixed#1 profit` (`0f017f0ab9b26f24`, Priority 3
  quad `07443ffaeef41e85`), not a different candidate: VG #2 Balanced's unchanged D1·VGT and D1·GDX books plus the refined
  VGT Growth phenotype (17 settings differ from #4, the initial stop OFF among them), GDX Growth OFF. Original **C4**
  uses VGT Growth #4. Both stay separate research baselines; no deployment instruction and no final choice between them
  is recorded.
- **The research sequence:** 4A standalone GDX Growth → 4B GDX-only D1 + Growth → the remaining Priority 5 funding,
  allocation and optimization-process investigation → Priority 6 other ETFs *(now Priority 7)*. Nothing starts automatically.
- **The separate short-term dip-recovery project is complete with no interesting results**, by the user's report (not
  restarted).

**Decisions recorded (Priority 3C brief, 2026-11-10).**
- **3C next, then the unchanged order:** 3C (fixed-anchor GDX partner search) runs after the completed 3B and before 4A;
  afterwards **4A standalone GDX Growth → 4B GDX-only D1 + Growth → the remaining Priority 5 allocation/funding work →
  Priority 6 other ETFs** *(now Priority 7)*. Nothing starts automatically.
- **Two distinct, immutable baselines:** C4 (VG #2 + VGT Growth #4, GDX Growth OFF, `f324035d15f69610`) and
  **C4-refined** (an alias in 3C for 3B's `C24/informed-fixed#1 profit`, `07443ffaeef41e85`; VG #2's D1 books unchanged,
  a refined VGT Growth book). The user is *considering* C4-refined as a new favourite; no final preference is recorded
  (C4 stays the recorded preferred configuration until the user states otherwise), and no preference is a deployment
  authorization.
- **The separate short-term dip-recovery track is complete with no interesting results**, as the user reported in the
  Priority 3C brief (2026-11-10). It is recorded from that report, not from an independent audit; it was not restarted.
- **Approved for the remaining Priority 5 work (recorded, not launched): a targeted optimization-process
  investigation** — trace the causes of the chronological drawdown failures (Priorities 2, 3 and 3B); investigate whether
  severe neighbourhood outcomes deserve a different role in selection; and test proposed selection or risk-control
  changes across successive periods before adopting them. The approval is for the investigation only, not for a
  predetermined new threshold or an automatic liquidation rule, and it changes no gate of 3C. If a later agreed process
  change is supported, the optimization standard and its companions are updated and versioned (standard §7.4, §8).

**Decisions recorded (Priority 3B brief, 2026-11-09).**
- **C4 is the user's preferred configuration** (VG #2 Balanced's VGT + GDX D1 pair plus VGT Growth #4, GDX Growth OFF),
  the preferred benchmark and no-improvement fallback, unless the user explicitly changes it. This is a research
  preference, not a deployment approval; C4's archived phenotype is never modified or replaced by an approximation.
- **3B ran under L0 only** (one exclusive slot; no funding-aware lifecycle, reservations by family, sharing, dynamic
  sizing, ranking or allocation search); a higher historical profit alone never establishes a better or safer
  replacement.
- **Next order (unchanged):** 4A standalone GDX Growth → 4B GDX-only D1 + Growth → the remaining Priority 5 funding and
  allocation work → Priority 6 other ETFs *(now Priority 7)*. Nothing starts automatically.

**Decisions recorded (Priority 5A brief, 2026-11-09).**
- **Bounded Growth-lifecycle comparison brought forward** before 3B, replacing the blanket deferral of funding-behaviour
  changes; automatic replacement of the current model is not authorized.
- **The objective includes comparing the three shared-capital combinations:** VG #2 + GDX-only Growth, VG #2 + VGT-only
  Growth and VG #2 + both Growth books. Both strategy families must be represented in a combined system; funding every
  possible component is not the objective.
- **A dedicated standalone GDX Growth optimization** is Priority 4A, then GDX-only D1 + Growth (4B).
- **Reporting preference:** written analysis, Markdown tables and machine-readable results only, no visuals (standard
  2.0.0 §7.7, `CLAUDE.md`); earlier visuals are preserved.
- **No production lifecycle change and no new hard risk threshold** without a concrete proposal for review.

**Decisions recorded (Priority 3A brief, 2026-11-09).**
- **Sequencing depends on the evidence:** 3A came next; it could recommend bringing forward the relevant bounded part
  of Priority 5 before 3B. No study is reordered or started automatically: the user reviews 3A first.
- **Candidate consideration is not qualification** (standard 1.1.0 §2.8). The unchanged VG #2 + Growth #4 + Appendix A
  and VG #2 + Growth 08500a60 + Appendix A combinations stay user-accepted candidates for investigation. Their sealed
  Q3 verdict stays "fail". This is not deployment approval, a new p90 tolerance or a change of the $35,000 budget.
- **Severity beside frequency, participation attribution, protected both-symbol exploration:** standard 1.1.0 §5.8,
  §2.9, §4.7 (report-only or [S]; no new gate).

**Decisions recorded (Priority 3 brief, 2026-11-08).**
- Funding-behaviour changes are deferred to Priority 5 (superseded on 2026-11-09 by the 5A brief for the bounded
  Growth-lifecycle comparison only). Through Priorities 3 and 4 a refused entry still starts the component's virtual
  trade, funding never feeds back into a book, and freed capital never revives a refusal.
- The as-is (unchanged) benchmark is retained beside any joint refinement: combining unchanged phenotypes and refining
  them are separate experiments, and the unchanged combinations stay in every comparison.

## VG #2 Balanced is already a jointly optimized VGT + GDX D1 pool

**Identity.**
- Runner alias `s8-vg-balanced` (equivalently `s8-vg-3`); configuration **`S8-VG-F24-3`**. The config file is
  `config/research-pools/study8-expanded-regime-d1/S8-VG-F24-3.json`, sha256 `27cbadf9…6c0da`.
- Do not confuse its shortlist suffix 3 with its overall rank 2. Do not confuse it with Study 7's older `vg-balanced`
  alias.

**What it is: a paired phenotype.**
- Study 8's track VG optimized **all 16 parameters of both books jointly** (8 per book), scored on the executed
  shared-pool replay; standalone P&L was never summed.
- It is not two independently chosen D1 books. It must be preserved, and reused, as the pair below together with its
  allocator conventions.

| D1 parameter | VGT book `d1-bd80e32ee4` | GDX book `d1-7b99d2833d` |
|---|---:|---:|
| targetPercentChange (X) | 23.5% | 27.6% |
| trailingBuyPercentage (Y) | 0.9% | 0.1% |
| trailingStopPercentage | 7.4% | 5.7% |
| maximumHoldDays | 15 | 12 |
| tickWindowSize (L) | 78 | 243 |
| intradayLossBuffer | 4.4% | 2.9% |
| pullback (P) | 11.0% | 15.2% |
| continuationWindow (W) | 55 | 12 |
| `parametersSha256` | `078c4339…e570a8` | `95e0dd80…e83696a` |

**Allocator conventions** (Study 8 PROTOCOL.md §1.5; `src/study8-runners/README.md`):
- **Funding:** one funded $100,000 slot shared by both books, no compounding, no simultaneous funded positions.
- **Books and priority:** shadow books keep their virtual state when a signal is refused. The first executable signal
  wins, with reservations and no preemption; same-minute ties go in alphabetical order.
- **Economics:**
  - 11% simple interest on principal (365-day year);
  - 5 bps per side, $0 commission;
  - stops at the stop or the gapped open, with no extra slippage.
- **Calendar:** accounting from the close of 2016-01-04, arming on 2017-06-15.

**Provenance.**
- **Selection:** Study 8 primary fold F24 (search 2016-01-04 → 2024-12-31): rank 2, tier strong, role balanced,
  shortlist #3.
- **Hashes:** protocol sha256 `22eebc37…`; selection body `5d266eea…`; test body `f85b4d7a…`.
- **Training centre:** net $260,223, minute DD $17,281, 36 lots.
- **Its one-time 2025-01-02 → 2026-10-29 test:** T gates PASS, test net $79,925, run net $340,148, run DD $21,304.
- **Priority 2's external context:** $334,911.93 through 2026-10-30 with a $21,303.61 DD.
- **Status:** research only, not deployed.

## Priority 3 (complete) — what it implies for Priority 4

- **The study:** [`research/vg-d1-growth-joint/REPORT.md`](../../research/vg-d1-growth-joint/REPORT.md). It ran four
  arms in one shared $100,000 slot (architecture A):
  - the unchanged controls;
  - a Growth-pair search combined as-is with VG #2;
  - an informed four-component refinement;
  - an independent four-component search with C19/C21/C23 folds.
- **What it suggests for GDX alone:**
  - the searches rarely funded a GDX Growth book next to D1·GDX;
  - Appendix A's browser-selected GDX Growth (reproduced to the cent: $141,157.37 / $17,709.96, flat at the end) was
    the only substantively funded one.

  Priority 4 can test GDX D1 + Growth without VGT, with VG #2's GDX book and Appendix A as controls.
- **Both failures traced to long Growth holds occupying the exclusive slot.** Priority 5A (2026-11-09) tested the
  Growth refusal lifecycle on the unchanged phenotypes: neither funding-aware variant repaired it (the cost is the
  refusal at VGT's trend entry), so the virtual-book behaviour stays the model for 3B and Priority 4; D1 funding-aware
  state and allocation alternatives remain Priority 5.
- **Priority 4 is now 4A (standalone GDX Growth optimization) then 4B (GDX-only D1 + Growth).** 5A's common standalone
  instrument found the existing GDX Growth (Appendix A) locally fragile alone on 2016–2024, so 4A's independent and
  informed lanes both matter.
- **Priority 3B (2026-11-10) adds:** directly searched as pooled components, GDX Growth books were mostly token or never
  funded. The few substantive ones trailed C4 by $82,637.60–$94,668.42 of development net. The existing GDX Growth
  (E) failed the neighbourhood tail gate again under a fresh instrument (p90 DD $35,057.52). A funded GDX book keeps
  costing VGT Growth trend entries. A GDX Growth book with a stable neighbourhood therefore still has to be found
  standalone (4A), then tested beside D1·GDX without VGT competition (4B).
- **Priority 4A (2026-11-10) adds:** standalone, GDX Growth has locally stable 2016–2024 phenotypes far stronger than
  Appendix A on matched development evidence, but they are dormant outside violent rebounds (no trade in 2016–2019 or
  2025–2026 for the primary) and the procedure that selects them failed chronologically. For 4B: test the frozen export
  set beside VG #2's GDX D1 book by complete pooled reruns, and report dormancy and episode concentration beside profit;
  a pooled benefit cannot be inferred from standalone profit. For the Priority 5 process investigation: another case of
  neighbourhood stability not transferring forward, and of selection favouring an eligibility filter that makes a book
  nearly inactive.
- **Priority 3C (2026-11-10) adds:** a GDX Growth book searched beside fixed anchors fills whatever capital the anchors
  leave idle — a lot beside VGT Growth #4 alone, little beside C4 or C4-refined — and its development gains were
  episodic (a few GDX trades) and absent in 2025–2026. A GDX book tuned beside #4 alone lost money beside C4 and
  C4-refined. For 4A and 4B this argues for reporting the number of independent GDX episodes beside profit (standard
  §2.6) and for evaluating any pooled use by complete reruns beside the intended anchors; no rule changes.
