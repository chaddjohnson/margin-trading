# MSD1-A04 — the unconditional maximum holding period: implementation, GPU acceptance and a matched fixed-phenotype pilot over all 112 pools (report)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed (no FULL
door, no validation price read, parsed or plotted). Every official figure is an actual pooled replay on the official GPU
evaluator (GPU Phase 13, record `50f66897…`, gb13 `376a4dc5…`, RTX 5090 `GPU-ae5f222c…`; CPU-scored 0). **Nothing here is
selected, adopted or deployment-qualified**; A04 is provisional evidence for A05's design (PROTOCOL.md §1). Reports are
written analysis and tables only. Machine-readable results: `analysis/` (generated from the sealed records by
`tools/multi-security-d1-pool/a04/analyze.ts`), `diagnostics/` (non-official CPU reference, reconciled), the sealed records
under `results/`. Verification: `VERIFY.md`; commands: `RUN_COMMANDS.md`; next steps: `NEXT.md`.

## 1. What was done

| Part | Content | Outcome |
|---|---|---|
| Engineering (brief §2–§3.1) | the optional per-book unconditional maximum hold for D1-only pools (OFF, or N ∈ 1…3,650 calendar days, exit at the first session open whose age ≥ N, behind the existing exit precedence); CPU reference `src/d1-hold-cap/`, the CUDA `d1Book` cap step (protocol v7, feature bit 42 `F_D1_HOLD_CAP`, reason code 14), searchable cap genes for A05 | `docs/integrations/2026-12-06-d1-hold-cap/REPORT.md` |
| Fresh GPU acceptance (Phase 13) | the full parity checklist §2 cycle on development doors inside a training-only sandbox (80 gates; amendments A1–A3, tools only) | **ACCEPTED** 2026-12-06T14:28:19Z, record `50f66897c7be1b88…`, out-of-band pin; supersedes Phase 12 |
| Integration into `main` | generic engineering only (no study outcome) | `--no-ff` merge `293be719` pushed as a fast-forward from `09629c17`; `main` = `808c4690`; merged back into the study (`fb6ec410`, `ddb1261a`); re-verified here (`--rebuild --device`) |
| Protocol and freeze | `PROTOCOL.md` (sha256 `e490e8cd…`), adoption (standard 5.0.0), 208 starting rows, 9,709 arms, 494 jobs, budget ≤ 4,000,000 | frozen `results/protocol-freeze.json` `ecce1ed0…` (commit `bb3106f5`) before any official A04 evaluation |
| Pilot | 4 pools' S1, GDX+VGT's chronology, 3 interruption/resume jobs | pilot check **PASS** (10/10 gates, `0b99af26…`) |
| S1 | 112 pools × both starting rows: every arm's centre (detail + risk), the instrument on OFF + 10 common arms of every row and on the rule-chosen single-book arms | 112 jobs; 9,478 arms; 2,288 + 642 instrumented |
| S1-REF | the 21 one-book references × OFF + 10 common (all instrumented) | 7 jobs; 231 arms |
| S2-CH / S2-RM | fold chains under OFF and each common cap: fold primaries of 112 pools (336 jobs), the role-matched set (36 jobs) | 372 jobs; every OFF arm = A03's sealed fold record (after AM3 for S2-RM) |
| Chronology | the sealed chain verdict per policy | `results/chronology/chronology.json` (commit `9b8145e8`) |
| Diagnostics (non-official) | every centre arm replayed on the CPU reference and reconciled to its official detail hash; COPX fill-minute liquidity of changed funded COPX entries; trade and annual exports | **9,709 of 9,709 arms reconciled bit-exactly** (119 sealed diagnostic records, 0 mismatches); COPX liquidity 4,646 replays, all reconciled; exports for the predeclared subset (118 trade files) and the per-category winners/losers and cited arms (30 entries, 0 mismatches) |

Amendments (`AMENDMENTS.md`): **AM1** (the chain's commit pathspec; operational), **AM2** (storage re-plan from the pilot;
the ledger's `evalSeconds` disclosure), **AM3** (a sealed code amendment: the label of the role-matched fold rows, §14).
No grid, arm, rule, threshold, seed, budget or subject changed; no criterion was loosened.

## 2. Findings in brief

| Question | Result (208 starting rows: 112 primary-only, 96 A03-selected; development data only) |
|---|---|
| Does a common cap (every book N) raise pooled net? | **Rarely.** Median Δ centre net vs OFF is negative at every N: −$162k (5 d), −$112k (10), −$87k (15), −$71k (20), −$63k (30), −$31k (45), **−$12k (60)**, −$24k (90), −$15k (120), −$18k (180). At most 83 of 208 rows gain (N = 60). |
| Does it raise robustness? | Same shape: median Δ selection robust −$134k (5 d) … **−$5k (60 d)** … −$15k (180 d); Δnet and Δrobust agree in sign in 88 % of the 2,722 instrumented capped arms (Pearson 0.93). |
| Where does a common cap help? | COPX pools at 45–90 days (median Δnet +$2.7k, +$10.4k, $0 at 45, 60, 90; 64 of 96 COPX rows gain at 60). COPX-free rows: no N with a non-negative median (best −$37k at 60). |
| Single-book caps | **Book-specific.** A VGT cap raises net in 57–67 of 98 rows at 5–60 days (median +$7.8k to +$23.9k); GDX at 60 days 94 of 109 (median +$3.5k); COPX at 30 days 78 of 96 (+$2.1k); IYT at 5 days 66 of 107 (+$3.0k). ITB and DE caps have a negative median at every N (ITB −$10k to −$35k; DE −$0.1k to −$23k). |
| Qualification (Q1–Q6, re-40-25-25) | 105 of 208 rows qualify under OFF. **25 primary-only rows gain qualification** under some cap (63 arms), but 56 of those 63 arms lower net (median −$71k): short common caps buy the banked-capital p90 by shrinking exposure. In 86 of the 96 OFF-qualified rows some qualified capped arm has a higher selection robust (mostly single-book GDX/IYT/VGT caps; median gain +$10.0k, interquartile +$2.2k to +$21.8k, largest +$74.4k). |
| Risk | Common caps lower the centre marked DD in 126–167 of 208 rows at N ≤ 120 (median −$1.2k to −$3.7k), but **raise the banked-capital DD (liquidation) and the realized-equity DD more often than they lower them** (5 d: banked DD higher in 160, lower in 46). Centre risk-qualified: OFF 182; common 121 (5 d) … 184 (120 d). |
| Capital and costs | Short caps add trades (+9,786 lots over the 208 rows at 5 d, +2,093 at 60), reduce refusals (−3,183 / −1,974), cut interest (−$7.1M / −$2.8M summed) and raise costs (+$0.96M / +$0.21M); median occupancy −34 / −13 points. |
| Cap firing | 69,495 funded cap exits over the 9,270 capped row-arms; realized age − N is 0–3 calendar days (the first eligible open); no open lot is ever older than its cap. Cap exits are mostly **winners** (68 % at 5 d, 94 % at 30 d, 100 % at 45 d). Virtual (standalone-trade) cap exits: 116,370 (CPU diagnostic). |
| Redeployment | Of the 68,651 cap exits followed by a funded lot, the next lot is the **same book** in 59.7 % and another book in 40.3 %; another book enters in the same session after 4.5 % of all cap exits, within one session after 8.0 %. 53 % of cap exits are followed by another cap exit of the same book (repeated capped episodes). |
| Attribution (common arms, summed) | Δnet −$130.7M = matched lots changed −$116.5M + OFF-only lots −$117.5M + arm-only lots +$103.2M (residual −$0.21). The cap truncates 10,316 matched winners (−$142.4M foregone) and improves 8,966 matched lots (+$25.9M). |
| Chronology (fixed-cap fold chains; governance label) | OFF reproduces A03 exactly (0 of 112 supported). Under a fixed common cap **9–19 of 112** chains meet the support rule (19 at 5 and 60 days); at N ≥ 30 days every supported chain is a VGT pool. The 2020–21 slice drawdown falls below OFF in 52–106 pools, but the chained DD stays above $40,000 in ≥ 92 of 112 under every policy. Role-matched: 10 of 132 (OFF 0). |
| COPX | COPX rows respond far better to common caps (positive median Δnet at 45–60 days) than COPX-free rows (no improvement at any N ≤ 30 days). The COPX entries a cap changes are as illiquid as OFF's: median 4–17× the fill minute's dollar volume, 73–100 % above it (CPU diagnostic, 4,646 reconciled replays). A03's execution caveat applies, more heavily to short caps. |

**Bottom line (provisional).** On 2016–2024, an unconditional maximum hold is not a general improvement for these frozen
D1 books: a common cap mostly cuts profitable long holds, and its marked-DD relief comes with higher banked and realized
drawdowns. The cap's value is book-specific — chiefly VGT (and GDX/COPX at particular durations) — which argues for
per-book searchable caps in A05 rather than a fixed common cap. Every positive result here is a best-of-many comparison
on one development path (§6.3) and needs A05's matched, causally selected search and, later, the sealed validation.

## 3. The cap as implemented and as observed

- **Rule (frozen, PROTOCOL.md §2):** per book OFF or N calendar days; the position's age counts from the virtual
  entry-fill session; at the first session open with age ≥ N the position exits at that open's trade unless the open
  already dictates an exit with precedence (gapped trailing / protective / emergency stop, a due legacy maximum hold, a
  buffered intraday loss), which keeps its own reason and price. OFF serializes nothing (byte-identical to A03).
- **Threshold vs realized age:** in the 7,060 capped arms (S1 and S1-REF) with at least one cap exit, the largest
  realized age − N of an arm is 0 days in 1,874 arms, 1 in 1,067, 2 in 2,993 and 3 in 1,126 — never more: the gap from the
  threshold day to the first eligible session open (weekends and holidays). In the 2,290 common arms no closed lot is held more than N + 3 days and **no open lot is older
  than N** at the door's end (0 censored violations; open lots stay reported apart).
- **Exit reasons over all capped arms** (S1 + S1-REF): trailing stop 226,200; legacy maximum hold 78,466; **unconditional
  maximum hold 71,163**; trailing-stop gap 70,999; protective stop 68,787; buffered intraday loss 26,334; protective-stop gap
  19,668; open at the end 3,798. Where precedence applied on a cap day the exit keeps its own reason (it is not counted as
  a cap exit); the engine-level precedence was proven in Phase 13 (gate CB: 27/27 planted scenarios incl. gapped stops,
  due legacy holds and buffered losses at the cap open; gate CA 0 cap-invariant violations in 105,612 capped evaluations).
- **Funded cap exits by book and N** (summed over the capped arms of each book; `analysis/capfiring.json`):

| book | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 9,931 | 5,627 | 2,783 | 1,375 | 441 | 20 | 0 | 0 | 0 | 0 |
| DE | 1,490 | 1,091 | 649 | 310 | 202 | 191 | 253 | 187 | 158 | 82 |
| DIS | 2,192 | 1,486 | 1,092 | 895 | 277 | 53 | 35 | 35 | 35 | 0 |
| GDX | 4,344 | 2,645 | 2,415 | 2,493 | 1,400 | 764 | 484 | 152 | 0 | 0 |
| ITB | 3,574 | 2,299 | 1,345 | 1,018 | 645 | 445 | 543 | 379 | 355 | 264 |
| IYT | 2,153 | 1,133 | 668 | 497 | 346 | 423 | 260 | 76 | 0 | 0 |
| VGT | 1,290 | 1,000 | 1,065 | 990 | 686 | 701 | 681 | 432 | 472 | 168 |

  COPX's frozen phenotypes rarely hold beyond 30 days (a 60-day cap never fires on COPX); VGT and ITB hold longest (a cap
  still fires at 180 days). Virtual cap exits: the cap also ends the book's standalone (virtual) trades, funded or not — 116,370 virtual cap exits
  over the same arms (CPU diagnostic, every arm reconciled):

| book | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 15,012 | 8,024 | 3,796 | 1,840 | 532 | 24 | 0 | 0 | 0 | 0 |
| DE | 3,044 | 2,356 | 1,492 | 684 | 464 | 452 | 608 | 428 | 388 | 180 |
| DIS | 4,896 | 3,390 | 2,548 | 1,990 | 642 | 242 | 42 | 42 | 42 | 0 |
| GDX | 6,118 | 3,648 | 3,282 | 3,270 | 1,924 | 1,052 | 674 | 152 | 0 | 0 |
| ITB | 5,304 | 3,502 | 2,230 | 1,890 | 1,566 | 1,210 | 1,218 | 522 | 522 | 348 |
| IYT | 4,602 | 2,706 | 1,376 | 1,246 | 818 | 856 | 474 | 84 | 0 | 0 |
| VGT | 2,202 | 1,790 | 1,666 | 1,594 | 1,092 | 1,340 | 1,196 | 758 | 758 | 222 |

  A virtual cap exit ends the book's own signal path (A03's standalone-trade convention); 50–69 % of them are funded
  depending on N (61 % at 5 days; COPX 66 %), because the pool funds only one position at a time.
- **A cap exit is not necessarily a loss.** Over the common arms the cap-exit lots' net is +$28.1M (5 d) … +$5.9M (180 d);
  wins / losses 10,556 / 4,876 (5 d), 2,199 / 141 (30 d), 1,436 / 0 (45 d), 1,159 / 86 (60 d), 257 / 0 (180 d). The cost of
  the cap is not the cap exit's own P&L but the profit the position would have made afterwards (§7).
- **Hold tails:** OFF has 727 closed lots held > 90 days and 1,137 > 60 days over the 208 rows (median per-row hold p90
  63 days, median longest hold 329 days). A common cap at N ≤ 60 removes every > 90-day hold; at 90 / 120 / 180 days 171 /
  663 / 670 lots still exceed 90 days (held to the cap). Median per-row hold p90: 7 (5 d), 15 (15 d), 30 (30 d), 47 (60 d),
  58 days (180 d).

## 4. Common caps: duration response (every book capped at N)

| N | improved / degraded (of 208) | median Δ centre net | best | worst | median Δ selection robust | qualified (instrumented) | centre risk-qualified | funded cap exits |
|---|---|---|---|---|---|---|---|---|
| OFF | — | — | — | — | — | 105 | 182 | — |
| 5 | 0 / 208 | −162,319 | −74,142 | −317,493 | −133,715 | 34 | 121 | 15,432 |
| 10 | 1 / 207 | −111,763 | +1,829 | −292,035 | −85,360 | 66 | 152 | 8,922 |
| 15 | 17 / 191 | −86,941 | +28,301 | −312,324 | −63,463 | 79 | 169 | 5,767 |
| 20 | 17 / 191 | −71,447 | +35,132 | −249,730 | −49,089 | 76 | 178 | 4,308 |
| 30 | 22 / 186 | −63,276 | +59,796 | −192,506 | −45,152 | 70 | 176 | 2,340 |
| 45 | 55 / 153 | −31,123 | +69,893 | −158,512 | −13,874 | 69 | 168 | 1,436 |
| 60 | 83 / 122 | −12,312 | +88,597 | −129,345 | −5,089 | 82 | 181 | 1,245 |
| 90 | 53 / 142 | −23,923 | +66,667 | −131,315 | −15,672 | 104 | 183 | 671 |
| 120 | 38 / 140 | −14,664 | +60,580 | −108,903 | −12,091 | 91 | 184 | 529 |
| 180 | 30 / 137 | −18,126 | +31,464 | −99,814 | −15,017 | 67 | 165 | 257 |

Risk and resources vs OFF (sums over the 208 rows; risk Δ = arm − OFF, negative = lower; OFF medians: marked DD $28,314,
principal loss $12,735, banked DD $19,149, confirmation p90 banked DD $24,923):

| N | marked DD lower / higher (median Δ) | banked DD lower / higher (median Δ) | realized-equity DD lower / higher (median Δ) | confirmation p90 banked DD lower / higher | lots Δ | refusals Δ | interest Δ | costs Δ | median occupancy Δ |
|---|---|---|---|---|---|---|---|---|---|
| 5 | 131 / 76 (−1,950) | 46 / 160 (+3,173) | 38 / 170 (+6,516) | 28 / 179 | +9,786 | −3,183 | −7,117,723 | +962,872 | −0.34 |
| 10 | 156 / 50 (−3,512) | 52 / 128 (+1,781) | 24 / 174 (+6,205) | 85 / 119 | +5,743 | −3,108 | −6,136,282 | +564,920 | −0.29 |
| 15 | 167 / 24 (−3,732) | 41 / 94 (0) | 51 / 117 (+2,230) | 101 / 99 | +3,952 | −3,193 | −5,557,953 | +385,240 | −0.27 |
| 20 | 156 / 38 (−3,146) | 28 / 81 (0) | 26 / 137 (+1,518) | 58 / 121 | +3,808 | −3,332 | −5,007,562 | +372,857 | −0.23 |
| 30 | 137 / 35 (−2,802) | 16 / 52 (0) | 13 / 101 (0) | 49 / 123 | +3,005 | −3,322 | −4,367,693 | +294,137 | −0.20 |
| 45 | 129 / 26 (−1,441) | 8 / 69 (0) | 7 / 110 (+681) | 57 / 96 | +2,404 | −2,203 | −3,401,230 | +237,518 | −0.16 |
| 60 | 136 / 12 (−3,146) | 10 / 45 (0) | 8 / 87 (0) | 54 / 88 | +2,093 | −1,974 | −2,798,129 | +208,620 | −0.13 |
| 90 | 129 / 14 (−1,197) | 9 / 32 (0) | 4 / 56 (0) | 63 / 61 | +1,658 | −1,592 | −2,100,277 | +164,371 | −0.10 |
| 120 | 126 / 8 (−1,197) | 15 / 14 (0) | 7 / 41 (0) | 61 / 55 | +1,195 | −1,250 | −1,863,400 | +118,396 | −0.08 |
| 180 | 93 / 20 (0) | 26 / 47 (0) | 11 / 51 (0) | 3 / 123 | +612 | −835 | −1,545,636 | +60,379 | −0.08 |

Reading: a short common cap turns long holds into many short ones — more trades, fewer refusals, less interest, lower
occupancy — and caps the open-position drawdown, but it forfeits the long winners that carry these phenotypes' net and
moves drawdown from marked (open) into banked and realized capital. The response is not monotone: 60 days is the least
damaging N for primary rows (median Δnet −$0.9k, Δrobust +$0.5k); for selected rows 120 days on net (−$14.7k) and 60 days
on robust (−$12.2k); 90 days qualifies the most instrumented arms (104)
because it lowers the confirmation p90 banked DD in as many rows as it raises it while costing less net than shorter caps.

## 5. Single-book caps (one book at N, the others OFF) and the frozen two-stage rule

Δ centre net vs OFF by capped symbol and N (improved of n row-books; median):

| book | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 0/96 (−66,753) | 19/96 (−15,813) | 45/96 (−2,511) | 42/96 (−706) | **78/96 (+2,141)** | 6/96 (0) | 0/96 (0) | 0/96 (0) | 0/96 (0) | 0/96 (0) |
| DE | 24/104 (−17,094) | 25/104 (−17,690) | 19/104 (−22,506) | 21/104 (−23,179) | 22/104 (−5,523) | 33/104 (−5,523) | 28/104 (−147) | 27/104 (−573) | 22/104 (−147) | 7/104 (−147) |
| DIS | 29/100 (−11,537) | 2/100 (−22,367) | 0/100 (−15,754) | 5/100 (−10,385) | 7/100 (−8,370) | 48/100 (0) | 0/100 (0) | 0/100 (0) | 14/100 (0) | 0/100 (0) |
| GDX | 19/109 (−42,780) | 21/109 (−33,116) | 26/109 (−30,998) | 10/109 (−34,560) | 1/109 (−30,018) | 35/109 (−3,639) | **94/109 (+3,454)** | 57/109 (+399) | 0/109 (0) | 0/109 (0) |
| ITB | 11/105 (−35,457) | 15/105 (−28,070) | 11/105 (−29,750) | 16/105 (−21,047) | 14/105 (−15,833) | 8/105 (−16,907) | 8/105 (−15,288) | 0/105 (−27,050) | 0/105 (−12,601) | 4/105 (−10,366) |
| IYT | **66/107 (+3,032)** | 45/107 (0) | 27/107 (−3,153) | 18/107 (−9,360) | 20/107 (−9,320) | 43/107 (0) | 41/107 (0) | 36/107 (0) | 0/107 (0) | 0/107 (0) |
| VGT | **57/98 (+15,769)** | **64/98 (+18,940)** | **67/98 (+23,887)** | **66/98 (+15,940)** | **66/98 (+13,403)** | **56/98 (+9,837)** | **65/98 (+7,752)** | **58/98 (+5,670)** | 41/98 (−5,754) | 45/98 (−2,825) |

- **VGT is the clear case.** A03 found VGT's long holds block the shared slot (Q6 token members, VGT removal raising net
  in 3 of 6 VGT pools); a VGT cap from 5 to 90 days raises pooled net in most VGT rows by releasing that capital. The
  instrumented VGT arms (89) improve selection robust in 62 (median +$18.2k) — yet only 37 qualify (5 gained, 16 lost):
  the freed capital is redeployed into other books' risk.
- **GDX at 60 days** improves 94 of 109 rows (median +$3.5k); GDX's rule-instrumented arms (96; 56 of them at 60 days)
  improve selection robust in 84 (median +$2.5k; 54 qualified, 1 gained, 2 lost) — a small, consistent effect.
- **COPX at 30 days** improves 78 of 96 rows (+$2.1k median); COPX caps ≤ 10 days destroy net (−$66.8k at 5 days).
- **ITB and DE caps have a negative median at every N** (ITB −$10k to −$35k; DE −$0.1k to −$23k; instrumented ITB:
  24 of 88 improve robust, 12 lose qualification).
- **The two-stage rule** (§6.3): of 719 row-books, 642 had at least one centre-risk-qualified single-book duration and
  were instrumented at the rule's choice; **77 shortfalls** (no qualified duration; recorded, no backfill): COPX 0, DE 12,
  DIS 13, GDX 13, ITB 17, IYT 13, VGT 9. The rule chose COPX 30 d in 46 of 96 and 15 d in 32; GDX 60 d in 56; VGT 15 d in
  28 and 20 d in 21; IYT 5 d in 31; DE 180 d in 30 and 60 d in 26; DIS 45 d in 39 (`analysis/rule.csv`).

## 6. Qualification and robustness

### 6.1 Changes in qualification

| set | rows | OFF qualified | common instrumented: qualified (gained / lost) | single instrumented: qualified (gained / lost) | rows with any qualified capped arm | rows qualified only when capped |
|---|---|---|---|---|---|---|
| all | 208 | 105 | 738 of 2,080 (53 / 365) | 313 of 642 (10 / 44) | 130 | 25 |
| primary | 112 | 9 | 122 of 1,120 (53 / 21) | 27 of 315 (10 / 3) | 34 | 25 |
| selected | 96 | 96 | 616 of 960 (0 / 344) | 286 of 327 (0 / 41) | 96 | 0 |
| COPX | 96 | 40 | 259 of 960 (9 / 150) | 129 of 359 (0 / 18) | 47 | 7 |
| COPX-free | 112 | 65 | 479 of 1,120 (44 / 215) | 184 of 283 (10 / 26) | 83 | 18 |

- **The 25 rows qualified only when capped are all primary-only** (63 capped arms). Their OFF failures: Q3 in 23 (alone
  in 17), Q5 in 6, Q2 in 4, Q6 in 2. **56 of the 63 arms lower centre net** (median −$70.8k), e.g. COPX+DE+GDX+ITB primary at `common:10`
  (selection robust $245k vs OFF $338k). The exceptions are capital-release single-book caps that raise net and robust:
  DE+ITB+IYT+VGT `single:VGT:60` (+$92.4k net, +$52.1k robust), DE+GDX+ITB+VGT `single:VGT:10` (+$39.7k, +$38.1k),
  ITB+VGT `single:VGT:60` (+$26.6k, +$11.7k), DE+DIS+GDX `single:DIS:5` (+$24.8k, +$16.2k).
- **Among the 96 OFF-qualified rows, 86 have a qualified capped arm with a higher selection robust** (single-book GDX
  23, IYT 21, VGT 14, ITB 6, DIS 6, DE 4, COPX 1; common 11); the gain's median is +$10.0k (interquartile +$2.2k to
  +$21.8k; 36 of 86 ≤ $5k). At the top the gains are small: the strongest A03 configuration,
  COPX·A1+DE·P+GDX·A2+ITB·A2 (selected), goes from $427,081 (OFF) to $431,295 at `single:COPX:45` (+$4.2k; net +$6.0k;
  same marked DD $31,666). The largest COPX-free gain: DE+GDX+ITB+VGT (selected) `single:GDX:15` $346,494 (+$74.4k;
  net +$85.6k), above A03's best COPX-free selection DE+GDX+ITB ($339,131).
- **Secondary $35,000 rule** (report-only; A01's marked-DD-only policy, without the banked-capital cap): OFF 84 of 208
  rows; 1,548 of the 2,722 instrumented capped arms (marked DD is what a cap lowers).

### 6.2 Nominal vs robust

Over the 2,722 instrumented capped arms Δ centre net and Δ selection robust correlate at 0.93 and agree in sign in 88 %:
the cap's effect is not a centre artifact — the perturbed neighbourhoods move with it. Selection and independent
confirmation robust nets agree (median selection − confirmation −$125). The 10 bps stress keeps net positive in 2,721 of
2,722 instrumented capped arms.

### 6.3 Multiplicity

Each row has 11 + 10k arms (up to 61) and the comparison spans 208 rows: picking the best arm of a row after the fact is a
selection over up to 60 alternatives on one 2016–2024 path. The per-row "best capped arm" tables (`analysis/rowbest.json`)
are descriptive; A04 selects nothing. The common-cap and per-book duration responses (all rows at each N) are the
multiplicity-safe summaries; the row-level winners are hypotheses for A05.

## 7. Redeployment, re-entry and matched-lot attribution

### 7.1 What happens after a funded cap exit (69,495 cap exits over the 208 rows' capped arms)

| sessions until the next funded lot | same book | another book |
|---|---|---|
| same session | 0 | 3,151 |
| ≤ 1 | 5,682 | 2,379 |
| ≤ 5 | 9,401 | 5,796 |
| ≤ 10 | 4,734 | 3,312 |
| > 10 | 21,194 | 13,002 |

- The cap releases the shared $100,000 slot: another book is funded in the same session after 4.5 % of cap exits and
  within one session after 8.0 %; within five sessions after 16.3 %. The **same book re-enters** within five sessions
  after 21.7 % (its own next decision, usually a new episode of the same trend), and **36,896 cap exits (53 %) are
  followed by another cap exit of the same book** — repeated capped episodes, typical of short caps on trend-following
  books (no cooldown in A04).
- **The same book's next decision after a funded cap exit** (CPU diagnostic; 69,495 cap exits): within one session
  7,082 (5,798 granted, 1,284 refused), within five 11,919 more (9,822 / 2,097), within ten 6,669 (5,351 / 1,318), later
  40,497 (32,281 / 8,216), none 3,328. **12,915 of the 66,167 next decisions (19.5 %) are refused** — the slot the cap
  released is already held by another book. Refusals by occupant (`analysis/books.csv`): under OFF, VGT holds the slot in **60 % of
  the refusals of VGT rows** (3,436 of 5,757; 32 % of all 10,710 OFF refusals); a single VGT cap cuts VGT-occupied
  refusals to 812 (5 days), 1,348 (15), 1,288 (30), 2,106 (60), 2,404 (90) — the capital-release mechanism behind §5 and
  the VGT chains of §9.

### 7.2 Matched lots vs OFF (same job; key = book, entry session, raw entry price)

| kind | arms | Δnet | matched lots changed | OFF-only lots (lost) | arm-only lots (new) | capped matched lots truncated (foregone) | capped matched lots improved (gain) | residual (max abs) | interest Δ | costs Δ | lots Δ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| common | 2,080 | −130,747,392 | −116,524,774 | −117,470,107 | +103,247,488 | 10,316 (−142,421,254) | 8,966 (+25,896,480) | −0.21 (0.01) | −39,895,885 | +3,369,310 | +34,256 |
| single | 7,190 | −83,707,745 | −118,250,731 | −135,671,837 | +170,214,822 | 10,435 (−144,800,841) | 9,293 (+26,550,109) | +0.70 (0.01) | −30,670,411 | +2,658,042 | +26,946 |

These are reconciliations of complete pooled replays (the Δnet column is exact; the residual is cent rounding), **not
causal profit**: a lost or new lot depends on the whole changed state (slot occupancy, the books' next decisions). What
they show is the mechanism: the foregone profit of truncated winners (−$142M over the common arms) far exceeds the gain
on matched lots the cap improved (+$26M); the capital it frees funds new lots (+$103M) that do not replace the lost
ones (−$117M). Single-book caps redeploy more (+$170M new against −$136M lost), consistent with their milder outcome.

## 8. Cross-pool differences

| group | rows | OFF qualified | common: improved / degraded (median Δnet) | common qualified (gained / lost) | single: improved / degraded (median Δnet) | single instrumented qualified (gained / lost) |
|---|---|---|---|---|---|---|
| all | 208 | 105 | 316 / 1,677 (−53,447) | 738 (53 / 365) | 1,754 / 3,594 (0) | 313 (10 / 44) |
| primary | 112 | 9 | 216 / 868 (−46,776) | 122 (53 / 21) | 1,073 / 1,835 (0) | 27 (10 / 3) |
| selected | 96 | 96 | 100 / 809 (−59,962) | 616 (0 / 344) | 681 / 1,759 (−3,639) | 286 (0 / 41) |
| COPX | 96 | 40 | 266 / 638 (−16,689) | 259 (9 / 150) | 1,078 / 1,459 (0) | 129 (0 / 18) |
| COPX-free | 112 | 65 | 50 / 1,039 (−76,187) | 479 (44 / 215) | 676 / 2,135 (−7,823) | 184 (10 / 26) |
| size 2 | 41 | 27 | 39 / 333 (−59,276) | 232 (12 / 50) | 127 / 500 (−14,401) | 54 (2 / 2) |
| size 3 | 67 | 34 | 88 / 555 (−58,476) | 267 (33 / 106) | 424 / 1,094 (−3,582) | 99 (6 / 9) |
| size 4 | 64 | 29 | 109 / 515 (−50,888) | 159 (8 / 139) | 682 / 1,229 (0) | 96 (2 / 22) |
| size 5 | 36 | 15 | 80 / 274 (−38,079) | 80 (0 / 70) | 521 / 771 (0) | 64 (0 / 11) |
| neither | 50 | 26 | 34 / 433 (−56,161) | 203 (7 / 64) | 242 / 798 (−5,701) | 66 (0 / 4) |
| VGT only | 49 | 24 | 92 / 398 (−50,562) | 168 (17 / 89) | 432 / 841 (−111) | 66 (4 / 13) |
| GDX only | 60 | 31 | 76 / 470 (−61,471) | 241 (11 / 80) | 441 / 1,063 (−687) | 103 (2 / 6) |
| both | 49 | 24 | 114 / 376 (−40,175) | 126 (18 / 132) | 639 / 892 (0) | 78 (4 / 21) |

(arms counted over all N; "single" counts every single-book arm, instrumented or not.)

- **Primary-only vs selected:** selected rows (re-mixed alternates, all OFF-qualified) lose more from a common cap
  (median −$60k vs −$47k) and never gain qualification; primary rows (9 OFF-qualified) gain 53 qualified common arms. The
  best common N for a row is 60 days in 44 of the 57 primary rows a common cap improves and spreads over 15–180 days for
  selected rows.
- **Common vs single:** a single-book cap is neutral or positive far more often (1,754 improved vs 3,594 degraded,
  median $0) than a common cap (316 vs 1,677, median −$53k): most books are better uncapped, a few (VGT, GDX at 60, COPX at
  30, IYT at 5) are better capped.
- **Size:** larger pools lose less from a common cap (median −$59k for pairs → −$38k for quintuples) and are improved by
  single-book caps more often (size 5: 521 improved / 771 degraded) — more books to redeploy into.
- **Category:** "both" (GDX and VGT present) responds best (114 improved common arms, median −$40k), GDX-only worst (−$61k).
- **COPX vs COPX-free:** COPX rows' common-cap response is much milder (median −$17k; 266 improved) and turns positive at
  45–90 days; COPX-free rows lose at every N (median −$76k; 50 improved). See §10.
- **Contribution concentration and participation:** the largest single episode's share of net (median over rows) is 0.33
  under OFF, 0.44 at 5 days (net shrinks, so one episode is a larger share of it), 0.29 at 20–60 days, 0.31 at 180 days.
  Token members (A03's label: funded, but < 5 % of the pool's principal-days): 58 OFF rows
  hold one; 43 / 30 / 43 / 31 / 34 / 22 / 22 common arms at 5 / 10 / 20 / 30 / 60 / 90 / 180 days — caps reduce token
  participation slightly; unfunded members appear only at long caps (16 arms at 180 days). Per arm × book:
  `analysis/books.csv` (funded and virtual counts, grants, refusals, principal-days, participation status).

## 9. Chronology (fold chains under fixed policies; governance label, never validation)

A03's convention, unchanged (PROTOCOL.md §9): for each pool and cutoff (C19 → slice 2020–21 on door D21, C21 → 2022–23 on
D23, C23 → 2024 on D24) a continuous run from 2016-01-04 of A01's then-selected **fold primaries** (selected at each
cutoff from data before it), chained with A03's `chainOf` (5 bps per open lot at a switch); **supported** iff the chained
net is positive and the chained marked DD ≤ $40,000. Each common cap N is a **fixed policy applied identically at every cutoff** — never
chosen on a slice. The OFF chains reproduce A03 exactly (every S2-CH and S2-RM OFF arm = A03's sealed record, field by
field; 0 of 112 supported, best chained DD $42,965). Sealed: `results/chronology/chronology.json` (commit `9b8145e8`).

| policy | supported (of 112) | COPX-free | VGT pools / non-VGT | chained DD ≤ $40k | median chained net | median chained DD | median 2020–21 slice DD | 2020–21 slice DD below OFF | chained net above OFF |
|---|---|---|---|---|---|---|---|---|---|
| OFF | 0 | 0 | 0 / 0 | 0 | 7,771 | 66,262 | 58,933 | — | — |
| common:5 | 19 | 11 | 12 / 7 | 20 | 22,067 | 53,591 | 53,591 | 106 | 80 |
| common:10 | 16 | 7 | 14 / 2 | 17 | 5,284 | 56,750 | 53,429 | 72 | 54 |
| common:15 | 18 | 8 | 15 / 3 | 18 | 31,571 | 56,627 | 49,014 | 87 | 86 |
| common:20 | 13 | 5 | 12 / 1 | 14 | 27,497 | 58,859 | 55,937 | 67 | 77 |
| common:30 | 13 | 6 | 13 / 0 | 13 | 16,791 | 59,508 | 56,374 | 59 | 60 |
| common:45 | 10 | 6 | 10 / 0 | 10 | 40,475 | 59,154 | 56,374 | 59 | 99 |
| common:60 | 19 | 11 | 19 / 0 | 19 | 36,354 | 55,692 | 49,923 | 73 | 90 |
| common:90 | 17 | 9 | 17 / 0 | 17 | 34,826 | 55,373 | 49,923 | 71 | 91 |
| common:120 | 13 | 5 | 13 / 0 | 13 | 30,616 | 57,013 | 49,923 | 71 | 82 |
| common:180 | 9 | 5 | 9 / 0 | 9 | 32,125 | 59,747 | 56,374 | 52 | 78 |

- **The 2020–21 drawdown improves but mostly stays above the ceiling.** The C19 slice's marked DD (reset at the cutoff
  close) falls below OFF's in 52–106 of 112 pools depending on N; the median falls from $58,933 to $49,014–$56,374. The
  chained DD stays above $40,000 in at least 92 of 112 pools under every policy.
- **9–19 of 112 chains meet the support rule under a fixed cap (0 under OFF).** Over the ten capped policies 147
  supported chains fall in 34 distinct pools (18 with COPX, 16 COPX-free); median supported chained net $70.8k (max
  $190.0k), median chained DD $35.7k.
- **VGT carries it.** At N ≥ 30 days every supported chain is a VGT pool; without VGT only 5–20-day caps support any chain
  (13 chains in 8 pools: COPX+DE, COPX+ITB, DE+GDX, DE+ITB, COPX+DE+GDX, COPX+DE+ITB, DE+GDX+ITB, COPX+DE+GDX+ITB). Seven
  pools are supported under 9 or 10 of the 10 caps — COPX+VGT, COPX+ITB+VGT, DE+VGT, GDX+VGT, COPX+DE+VGT, COPX+IYT+VGT,
  GDX+IYT+VGT — the same capital-release mechanism as the single-book VGT caps on the full window (§5).
- **Role-matched chains** (A03's S5-RM set: 12 shortlisted pools whose selection holds an alternate, 36 jobs, every cutoff
  available): 10 of 132 supported (OFF 0 of 12): COPX+DE+ITB under 7 caps (5, 10, 45, 60, 90, 120, 180 days),
  COPX+DE+GDX+VGT at 10 and 15 days, COPX+DE+GDX at 5 days.
- **Multiplicity and status.** These are 11 fixed policies × 112 pools on three slices of one path; counting the best
  policy per pool after the fact would select on the chronology itself. The phenotypes inside each fold were chosen
  causally (A01's fold selection), the cap grid was frozen before any result, and no cap was chosen on a slice — but the
  grid and the decision to test caps were informed by A02/A03's development-window diagnostics (long VGT holds). The
  chronology is a governance label, never fitness, qualification or validation; it does not show that a cap solves the
  overfitting A03 found, and A05 cannot treat it (or A04's D24 results) as independent validation.

## 10. COPX (A03's execution caveat stands)

A03's caveat is preserved: the model fills each $100,000 entry at the fill minute's price regardless of volume; A03 found
COPX's entries a median 3.3–11.2× the fill minute's dollar volume. A04 adds no execution model (A04B) and makes no
capacity claim; friction-only sensitivity would not establish capacity either.

**COPX and COPX-free rows side by side (common cap at N; 96 COPX rows, 112 COPX-free rows; OFF qualified 40 and 65):**

| N | COPX rows: improved / 96 (median Δnet) | median Δ robust | qualified | COPX-free rows: improved / 112 (median Δnet) | median Δ robust | qualified |
|---|---|---|---|---|---|---|
| 5 | 0 (−175,212) | −158,677 | 6 | 0 (−146,336) | −116,002 | 28 |
| 10 | 1 (−77,050) | −79,303 | 28 | 0 (−126,025) | −92,652 | 38 |
| 15 | 17 (−51,756) | −49,160 | 29 | 0 (−109,655) | −74,942 | 50 |
| 20 | 17 (−31,698) | −35,202 | 27 | 0 (−90,367) | −65,686 | 49 |
| 30 | 22 (−29,395) | −22,351 | 28 | 0 (−83,139) | −68,608 | 42 |
| 45 | 51 (+2,733) | +1,727 | 26 | 4 (−59,962) | −30,011 | 43 |
| 60 | 64 (+10,409) | +7,520 | 26 | 19 (−37,105) | −25,906 | 56 |
| 90 | 44 (0) | +1,609 | 33 | 9 (−45,792) | −33,877 | 71 |
| 120 | 25 (−686) | +682 | 31 | 13 (−44,377) | −26,516 | 60 |
| 180 | 25 (−33) | −2,401 | 25 | 5 (−39,653) | −27,972 | 42 |

- COPX's frozen phenotypes exit quickly on their own (no COPX cap exit at ≥ 60 days; 20 at 45 days), so a 45–90-day common cap
  leaves COPX (almost) untouched and caps only its partners — the cap's capital release then favours the COPX book. COPX-free rows have no
  such short-holding book: **no COPX-free row improves under any common cap ≤ 30 days**, and the best COPX-free N (60
  days) improves 19 of 112.
- The single-book COPX cap helps only at 30 days (78 of 96 rows, +$2.1k median); at ≤ 10 days it destroys net.
- The strongest qualified arms in the whole pilot remain COPX pools (top: COPX+DE+GDX+ITB selected, `single:COPX:45`,
  selection robust $431,295); the strongest COPX-free qualified arm is DE+GDX+ITB+VGT selected `single:GDX:15` ($346,494).

**Liquidity of the COPX entries a cap changes** (non-official CPU diagnostic, `diagnostics/copx-liquidity/summary.json`;
D24 training minutes only; 4,646 replays of every arm of the 96 COPX rows, **all reconciled** with their sealed official
centres; a "changed" entry is a funded COPX lot the OFF replay does not fund):

| arms | changed funded COPX entries | order ÷ fill-minute dollar volume: median (p10, p90) | entries exceeding the fill minute's dollar volume | order ÷ session dollar volume: median |
|---|---|---|---|---|
| OFF (every funded COPX entry, 96 rows) | 4,299 | 6.0 (0.57, 52.2) | 83 % | 2.2 % |
| common 5 days | 4,275 | 8.4 (0.77, 43.0) | 87 % | 2.8 % |
| common 10 days | 2,851 | 7.0 (0.59, 49.5) | 86 % | 6.5 % |
| common 30 days | 1,640 | 5.0 (0.54, 48.8) | 85 % | 2.2 % |
| common 60 days | 1,019 | 4.0 (0.54, 50.1) | 82 % | 1.2 % |
| common 180 days | 455 | 4.1 (0.43, 55.1) | 84 % | 9.6 % |
| single COPX 5 days | 1,449 | 9.9 (0.92, 43.0) | 90 % | 7.3 % |
| single COPX 30 days | 49 | 16.5 (16.5, 28.7) | 100 % | 8.9 % |
| single, another book capped (5–180 days) | 455–1,973 per N | 3.9–4.8 | 81–85 % | 1.2–9.6 % |

A cap does not make COPX's entries more executable: the entries it adds or moves are as large relative to the fill
minute's volume as OFF's (median 4–17×; 73–100 % above it), and short caps multiply them (9,931 funded COPX cap exits at
5 days, each followed by new entries). Every COPX-dependent A04 result therefore carries A03's execution caveat, more
heavily for short caps. Per-entry rows for the named references and the shortlist: `entries-reference-rows.csv` (10,021
rows).

## 11. Reference rows (named, A03 shortlist, COPX-free references; OFF and the best common arm by Δ centre net)

| row | set | OFF net | OFF robust | OFF qualified | best common | Δnet | Δrobust | qualified | best single (Δnet) |
|---|---|---|---|---|---|---|---|---|---|
| GDX+VGT · primary | named | 185,005 | 158,546 | yes | common:60 | -15,229 | -33,295 | yes | single:D1:GDX:60 (12,295) |
| GDX+VGT · selected | named | 265,260 | 220,389 | yes | common:60 | -11,600 | -16,609 | yes | single:D1:GDX:60 (12,295) |
| COPX+DE+GDX+ITB · primary | named | 381,985 | 338,488 | no | common:60 | 27,747 | 6,386 | no | single:D1:GDX:5 (25,600) |
| COPX+DE+GDX+ITB · selected | named | 527,732 | 427,081 | yes | common:180 | -8,660 | -38,650 | yes | single:D1:COPX:45 (5,990) |
| COPX+DE+GDX · primary | shortlist | 373,175 | 328,216 | no | common:60 | 36,129 | 24,554 | no | single:D1:GDX:15 (25,284) |
| COPX+DE+GDX · selected | shortlist | 468,369 | 409,344 | yes | common:60 | -55,462 | -45,957 | yes | single:D1:COPX:30 (2,819) |
| COPX+DE+DIS · primary | shortlist | 322,576 | 303,349 | no | common:60 | -5,488 | -8,229 | no | single:D1:DIS:5 (15,106) |
| COPX+DE+DIS · selected | shortlist | 321,291 | 312,035 | yes | common:60 | -48,188 | -17,072 | yes | single:D1:DIS:5 (5,366) |
| COPX+DE+ITB · primary | shortlist | 363,441 | 298,779 | no | common:180 | -18,192 | -18,052 | no | single:D1:COPX:15 (5,007) |
| COPX+DE+ITB · selected | shortlist | 374,573 | 335,086 | yes | common:180 | -45,349 | -30,293 | no | single:D1:COPX:15 (4,835) |
| COPX+GDX+VGT · primary | shortlist | 274,389 | 217,169 | no | common:60 | 56,015 | 38,899 | no | single:D1:VGT:15 (71,045) |
| COPX+GDX+VGT · selected | shortlist | 353,109 | 277,801 | yes | common:60 | 60,374 | 35,441 | no | single:D1:VGT:20 (53,519) |
| COPX+IYT+VGT · primary | shortlist | 223,040 | 183,829 | no | common:60 | 50,271 | 61,067 | no | single:D1:VGT:15 (48,239) |
| COPX+IYT+VGT · selected | shortlist | 264,310 | 222,269 | yes | common:90 | 141.37 | 11,717 | yes | single:D1:COPX:15 (11,035) |
| COPX+DE+DIS+ITB · primary | shortlist | 360,285 | 311,262 | no | common:60 | -12,314 | -15,918 | no | single:D1:DIS:5 (15,106) |
| COPX+DE+DIS+ITB · selected | shortlist | 361,244 | 324,333 | yes | common:60 | -27,856 | -26,518 | no | single:D1:DIS:5 (5,366) |
| COPX+DE+GDX+VGT · primary | shortlist | 260,423 | 209,417 | no | common:60 | 74,133 | 71,828 | no | single:D1:VGT:15 (71,045) |
| COPX+DE+GDX+VGT · selected | shortlist | 364,056 | 311,958 | yes | common:45 | 54,272 | 8,510 | no | single:D1:VGT:20 (65,300) |
| COPX+ITB+IYT+VGT · primary | shortlist | 244,199 | 214,948 | no | common:60 | 21,042 | 14,419 | no | single:D1:VGT:15 (29,429) |
| COPX+ITB+IYT+VGT · selected | shortlist | 312,459 | 250,876 | yes | common:120 | -15,726 | -3,269 | no | single:D1:IYT:10 (3,433) |
| COPX+DE+DIS+GDX+ITB · primary | shortlist | 414,698 | 343,976 | no | common:60 | 23,247 | 3,447 | no | single:D1:DE:60 (21,081) |
| COPX+DE+DIS+GDX+ITB · selected | shortlist | 483,972 | 420,225 | yes | common:60 | -55,778 | -46,231 | yes | single:D1:DIS:5 (12,681) |
| COPX+DE+ITB+IYT+VGT · primary | shortlist | 240,580 | 214,657 | no | common:60 | 40,620 | 22,606 | no | single:D1:VGT:15 (103,652) |
| COPX+DE+ITB+IYT+VGT · selected | shortlist | 301,808 | 247,377 | yes | common:60 | -6,465 | 2,165 | no | single:D1:IYT:10 (86,817) |
| COPX+GDX+ITB+IYT+VGT · primary | shortlist | 245,234 | 225,993 | no | common:60 | 62,559 | 22,931 | no | single:D1:VGT:15 (60,623) |
| COPX+GDX+ITB+IYT+VGT · selected | shortlist | 360,964 | 280,815 | yes | common:60 | 15,428 | 8,723 | no | single:D1:ITB:20 (34,785) |
| DE+DIS+GDX+ITB+VGT · primary | COPX-free | 228,143 | 179,114 | no | common:180 | -33,092 | -18,588 | no | single:D1:VGT:15 (59,708) |
| DE+DIS+GDX+ITB+VGT · selected | COPX-free | 321,320 | 264,000 | yes | common:60 | -36,332 | -57,989 | no | single:D1:DIS:5 (38,044) |
| DE+GDX · primary | COPX-free | 231,409 | 215,239 | yes | common:60 | 31,695 | 15,499 | yes | single:D1:GDX:15 (61,980) |
| DE+GDX · selected | COPX-free | 358,212 | 317,484 | yes | common:180 | -60,681 | -54,514 | yes | single:D1:GDX:60 (2,047) |
| DE+ITB · primary | COPX-free | 311,569 | 236,796 | no | common:180 | -85,204 | -62,142 | no | single:D1:DE:180 (-37,447) |
| DE+ITB · selected | COPX-free | 204,016 | 192,079 | yes | common:180 | -57,271 | -49,307 | yes | single:D1:ITB:10 (12,451) |
| DE+DIS+ITB · primary | COPX-free | 301,310 | 248,871 | no | common:60 | -80,159 | -71,628 | no | single:D1:DIS:20 (3,391) |
| DE+DIS+ITB · selected | COPX-free | 207,988 | 198,242 | yes | common:60 | -36,969 | -42,689 | yes | single:D1:ITB:15 (0) |
| DE+DIS+VGT · primary | COPX-free | 220,627 | 186,471 | no | common:90 | -94,185 | -55,599 | yes | single:D1:DIS:5 (2,991) |
| DE+DIS+VGT · selected | COPX-free | 220,237 | 209,903 | yes | common:90 | -84,121 | -83,803 | yes | single:D1:DIS:5 (927.65) |
| DE+GDX+ITB · primary | COPX-free | 306,839 | 270,918 | no | common:180 | -39,653 | -30,354 | yes | single:D1:GDX:15 (74,997) |
| DE+GDX+ITB · selected | COPX-free | 387,251 | 339,131 | yes | common:180 | -60,681 | -55,137 | yes | single:D1:ITB:10 (12,451) |
| DE+ITB+IYT · primary | COPX-free | 264,366 | 192,121 | no | common:180 | -85,204 | -53,958 | no | single:D1:IYT:30 (31,216) |
| DE+ITB+IYT · selected | COPX-free | 259,893 | 195,299 | yes | common:180 | -40,344 | -38,678 | yes | single:D1:IYT:10 (89,157) |
| DE+DIS+GDX+ITB · primary | COPX-free | 268,643 | 227,604 | no | common:180 | -39,653 | -31,717 | no | single:D1:GDX:15 (49,398) |
| DE+DIS+GDX+ITB · selected | COPX-free | 465,066 | 298,098 | yes | common:180 | -60,681 | -33,088 | yes | single:D1:DIS:120 (6,840) |
| DE+DIS+GDX+VGT · primary | COPX-free | 194,994 | 175,867 | no | common:90 | -24,023 | -17,900 | no | single:D1:GDX:15 (77,299) |
| DE+DIS+GDX+VGT · selected | COPX-free | 271,932 | 252,189 | yes | common:60 | -36,332 | -60,429 | no | single:D1:DIS:5 (44,538) |
| DE+DIS+ITB+VGT · primary | COPX-free | 269,537 | 179,491 | no | common:180 | -69,371 | -22,437 | no | single:D1:VGT:15 (55,984) |
| DE+DIS+ITB+VGT · selected | COPX-free | 248,966 | 218,586 | yes | common:90 | -84,121 | -80,054 | yes | single:D1:ITB:15 (0) |
| DE+GDX+ITB+VGT · primary | COPX-free | 216,694 | 171,417 | no | common:60 | -18,373 | -3,204 | no | single:D1:VGT:10 (39,694) |
| DE+GDX+ITB+VGT · selected | COPX-free | 283,689 | 272,073 | yes | common:60 | 2,021 | -29,191 | no | single:D1:GDX:15 (85,626) |
| DE+ITB+IYT+VGT · primary | COPX-free | 186,995 | 152,932 | no | common:60 | -35,587 | -25,823 | yes | single:D1:VGT:60 (92,410) |
| DE+ITB+IYT+VGT · selected | COPX-free | 275,684 | 189,724 | yes | common:180 | -29,203 | -30,401 | no | single:D1:VGT:180 (3,765) |

One-book references (21 A01 candidates × OFF + 10 common, all instrumented): 213 of 231 arms qualify
(`analysis/references.json`).

## 12. Accounting, throughput and storage

**Official evaluations** (`results/ledger.jsonl`, one line per sealed job; every job on the official GPU path):

| stage | jobs | requested | parity subjects | smoke | job wall time |
|---|---|---|---|---|---|
| S1 (incl. 4 pilot pools) | 112 | 1,890,538 | 3,136 | 112 | 1,832 s |
| S1-REF | 7 | 148,533 | 196 | 7 | 76 s |
| S2-CH (incl. 3 pilot folds) | 336 | 1,052,128 | 9,408 | 336 | 7,918 s |
| S2-RM | 36 | 112,728 | 1,008 | 36 | 839 s |
| P0-DET | 3 | 50,262 | 84 | 3 | 283 s |
| **ledger total** | **494** | **3,254,189** | **13,832** | **494** | **10,948 s** |

- **Budget:** ledger 3,268,515 + the failed S2-RM attempt outside the ledger (3,190 requested + 28 parity subjects + 1
  smoke; AM3) = **3,271,734 ≤ 4,000,000** (frozen upper bound 3,318,790). S1 requested 49,434 fewer than its upper bound
  because the two-stage rule instrumented 642 of 719 row-books (77 shortfalls). The three interrupted P0-DET first runs'
  gates fall in the frozen resume reserve.
- **No CPU scoring:** every job's telemetry (495 job directories incl. the superseded attempt) records `cpuScored` 0,
  `gpuReturned` = `submitted` (3,252,903), 0 capacity retries, no device mismatch; 256 evaluations failed in flight, all in
  the P0-DET GPU-server-kill job (failed closed by design, then resumed).
- **Gates:** 498 attestations (one per official job opening: 494 jobs, 3 P0-DET resumes, the failed S2-RM attempt), every one purpose
  `official-optimization`, acceptance `50f66897…`, binary `376a4dc5…`, device `GPU-ae5f222c…`, 28/28 parity subjects
  identical; every sealed record's attestation present.
- **Throughput and time:** S1 ≈ 1,030 requested evaluations per job-second (2–5 books, caps on); a fold job ≈ 24 s
  (≈ 3,100 evaluations, fixed per-job cost dominates). Elapsed for the official stages 2026-12-06T14:56:30Z → 19:43:39Z
  (4 h 47 min, incl. the AM3 stop 19:16–19:21Z); one official job at a time; the official gate ≈ 9 s per job; peak job RSS
  7,557 MiB (MemoryHigh 44G).
- **Storage** (`storage/`, docs/research/STORAGE_POLICY.md): `/` had 264.67 GiB available at A04's start; the lowest
  monitored reading during the campaign was 260.79 GiB (reserve 100 GiB, warning 120 GiB: never approached). 494 job
  archives compressed at close: 12,634,202,112 B → 1,098,204,693 B (ratio 0.087), each with quick_check, the Store
  consumer digest, streaming sha256, `zstd -t` and streamed-decompression equality, 13 full restore tests (one per batch),
  originals removed only after verification (`storage/JOB_ACTIONS.jsonl`). No dataset written: A03's 686 pool-dataset files
  (35,147,535,504 B) reused read-only (none modified since the freeze), A03's compressed archives (2.48 GB) retained;
  nothing of A01–A03 deleted. Sealed A04 records in Git: `results/` 368 MB (S2-CH 209 MB, S1 108 MB). Diagnostics in Git: 31.7 MB (119 sealed records, the COPX liquidity summary and per-entry CSV, 147 trade/annual export files).

## 13. Interpretation and limits

- **Nominal, robust and chronological results are different evidence.** The nominal (centre) and robust (instrument)
  results above agree closely (§6.2); both are on the same 2016–2024 path that selected the phenotypes (A01) and the
  configurations (A03). The chronology (§9) replays fold-time configurations under fixed caps — a governance check of
  fixed policies, not an out-of-sample test, and no cap was chosen on its slices. The retrospective validation
  (2025-01-01 → 2026-10-23) is sealed and was not used.
- **Phenotypes are frozen.** Every D1 parameter is A01's; a cap interacts with each book's own exits (trailing stops,
  legacy maximum holds). A05's joint search may find phenotypes for which a cap behaves differently — A04 measures the
  cap on today's phenotypes only.
- **Execution:** fills are the model's ($100,000 at the minute price, 5 bps per side, 11 % interest); COPX entries far
  exceed the fill minute's volume (§10). No partial fills, participation limits or delays (A04B).
- **Concentration:** results lean on few episodes (largest-episode share 0.28–0.44); a cap that cuts one long winner can
  dominate a row's Δnet.
- **Multiplicity:** §6.3. Row-level best arms are hypotheses.
- **Scope:** one-slot, $100,000 shared capital, five books at most, no cooldown, no emergency policy (OFF everywhere).

## 14. Deviations, amendments and disclosures

- **Departures (frozen with the protocol):** DP1 (A01's risk budget re-40-25-25), DP2 (`dataPins` = the D24 door files,
  preventing A03's disclosed held-out timestamp mechanism). Adaptations AD1–AD8 (PROTOCOL.md §0).
- **AM1** (operational): the chain's `git commit` named the then-empty `diagnostics/` path; fixed in the chain script (not
  the frozen code); the sealed pilot jobs were kept, nothing rerun.
- **AM2** (storage and disclosure): storage re-planned from the pilot's measured 3,137 B per evaluation (PASS, peak
  16.15 GiB). The ledger's `evalSeconds` is 0 in every line (the frozen code reads a Lab field that does not exist); the
  evaluation time is in every sealed record (`compute.lab`) and is reported from there.
- **AM3** (sealed code amendment `results/amendments/AM3.json` `5fe7dd17…`): the first role-matched fold job stopped at its
  OFF-identity gate on the row **label** (A04 passed the selection key `COPX:A2+DE:P+ITB:A1` where A03 labels the fold
  role `COPX:balanced+DE:robust-profit+ITB:actual-profit`); every numeric block was identical. `main.ts` now builds A03's
  label (one file; code digest `c9c062df…` → `acc8bd6b…`); the gate was unchanged and passed for all S2-RM jobs. The
  failed attempt (3,190 GPU evaluations, no record) is preserved in `results/superseded/S2RM-attempt-1/` and counted in
  the budget (§12).
- **The chain did not commit the GPU attestations** (`research/multi-security-d1-pool/results/gpu-attestations/a04-*`);
  they were committed with AM3 and at the close.
- **Non-official door openings outside the chain** (all D24 training doors, logged in `results/doors.jsonl`): a timing
  probe (2026-12-06T19:26:45Z, three CPU replays of COPX+DE+DIS+GDX+ITB, no record), two one-pool test runs of the COPX
  liquidity tool (outputs in the git-ignored `cache/`), the COPX liquidity run and the supplementary exports.
- **Diagnostic coverage completed by two supplementary tools (non-official, not frozen code):** `diagnostic.ts` did not
  implement two items of PROTOCOL.md §7 — the per-category representative winners/losers exports and the COPX fill-minute
  liquidity of changed funded COPX entries. They were added as `export_arms.ts` (every export reconciled to its official
  detail hash) and `copx_liquidity.ts` (every replay reconciled to its sealed centre); `analyze.ts` was extended to read
  the S1-REF diagnostic too. No sealed record changed.
- **Analysis tool fix before reporting:** the first draft of `analyze.ts` labelled a positive drawdown delta "improved";
  risk deltas are now reported as lower / higher (no sealed record involved).
- **Tests:** A04's targeted tests 8/8; the repository suite was not run outside the Phase 13 training-only sandbox (no
  full-suite pass is claimed; Phase 13: 2,037 tests, 0 unexpected failures, the data-bounded files classified).
- **A03's disclosure** (two held-out timestamp accesses during its vintage verification) is preserved unchanged; A04 had
  no such access (VERIFY.md).
