# D1 downside protection — Assignment 4 report: formal validation, full-history evaluation, the lot-45 episode, research closure

Status: **COMPLETE — the D1 downside-protection research initiative is closed.** Brief: `brief/ASSIGNMENT_04.md`
(sha256 `8479e9da625ff626cdb034ed2e9d29d595cb784a7527986b1bc37470d098f03d`, 137 lines, read in full). Branch
`research/d1-downside-protection` (never merged into `main`; nothing deployed). Campaign study:
`research/d1-downside-protection-campaign/` (abbreviated `campaign/` below). Detailed tables: `campaign/reports/A4/`.

## 0. Executive summary

**The chronological result stays negative.** No D1-protection track of the frozen campaign has chronological support
(Assignment 3's sealed sequential verdict, `campaign/results/sequential.json` `9a4509e2…`, unchanged): T1V, T5 and T7
unsupported; T1, T3 and T6 chronologically incomplete; T4 and T7V without any fold primary. Nothing in this assignment
changes that. **No candidate is deployment-qualified; N/original remains the reference.**

**What ran.**
- **Formal validation.** The single formal validation of all 418 frozen catalog members ran on FULL (2016-01-04 →
  2026-10-30) on the accepted GPU path: 111,188 official evaluations. It was sealed before any later data was opened.
- **Full-history evaluation.** Every catalog member and every declared ablation ran continuously from 2016-01-04 to the
  one pinned vintage end, 2026-12-01: 1,258 declared rows, 1,075 executions. These runs are report-only CPU replays.
- **Lot-45 episode.** The forensic comparison was evaluated for every row.
- **Validation's first launch failed at an engineering defect.** It stopped before any evaluation ran (§3). The defect
  was fixed by a sealed engineering-only code amendment, AM3, and the validation then ran once.

**Validation (V1–V3, descriptive; previously examined history, not an untouched holdout).**
- All 418 members have validation P&L > 0 (V1).
- 402 pass all three tests; 9 fail only V3 (whole-run DD > $35,000); 7 fail V2 and V3.
- Every C24 primary and both controls pass all three.
- N/original through 2026-10-30: net $482,700.73, DD $20,385.99, validation change +$94,669.70. These equal the
  committed reference to the cent.
- V1–V3 are not chronological support: they describe a period the endorsed configurations were chosen with in view.

**Full history to 2026-12-01 (report-only; 2025–2026 and November 2026 previously examined).**
- N/original: net $477,002.83, DD $25,794.56, 46 lots. This equals the committed through-2026-11-25 reference; it is
  flat after 11-25.
- Post-validation window (2026-11-02 → 2026-12-01): N/original −$5,697.90. Its worst funded D1 loss is lot 45,
  −$16,225.15.
- Catalog-wide counts:
  - 49 of 418 members match or exceed N/original's full-history net.
  - 272 have a smaller worst funded D1 loss than N/original.
  - 32 do both at ≥ 95 % retention: T7 9, T6 6, T0 5, T1 5, T3 4, T1V 1, T4 1, T5 1. Five of those 32 are T0 members,
    which carry no new mechanism.
- The C24 primaries keep 78.7–93.5 % of N/original's full-history net. Their worst funded D1 loss is $8,051–$10,485,
  against N/original's $16,225.

**The November 2026 GDX lot 45 (report-only).**
- The reference was recomputed from the continuous run and matches the committed figures exactly. Entry 2026-11-12
  09:33 ET at $82.94; exit 2026-11-20 11:01 ET at $69.75254 by the 15.9 % protective stop; net −$16,225.15; MAE
  −16.23 %. The marked, liquidation and realized principal losses are all $16,225.15.
- Every C24 primary entered the same GDX decline and lost less on its matched lot (−$2,128 to −$10,432). For T0, T1, T1V,
  T4, T5 and T6 the reason is **not** a new mechanism: their matched T0-equivalent ablations behave identically. The
  smaller losses come from different existing parameters (tighter conventional protective stops, maximum holds, entry
  timing).
- The new mechanisms demonstrably shrank or avoided the matched loss in 53 members: GDX A1 raw rate-of-decline exit 28,
  GDX A3 early-deterioration exit 18, GDX T1V volatility-normalized exit 6, GDX restriction 1.
  - Re-entries in the same decline left 19 of those 53 with a larger total D1·GDX loss in the episode window than N/original.
  - Only 8 of the 53 also kept ≥ 95 % of N/original's full-history net: GDX A3 6, GDX A1 2. All 8 are C24 Pareto members.
    Identities are in §5.4.
- Across all members the window's D1·GDX marked contribution is worse than N/original's for 154, better for 246, equal
  for 18.

**Closure.** The study answered its question: no procedure that produces these phenotypes survives a chronological test,
and the new mechanisms changed the November loss only in a minority of configurations, often at a cost elsewhere. The
favourable November rows are descriptive, after the fact, and on data that motivated the study; they are not evidence of
generalization. No follow-up research is started.

## 1. Starting state and preflight (no later data read before the validation)

| Check (2026-12-02, 15:13–15:20Z) | Result |
|---|---|
| Branch / HEAD | `research/d1-downside-protection` `3fde9400` = origin; only other worktree = the Strategy Lab release (locked, not ours); unrelated untracked `research/msft-d1-growth/`, `research/qqq-multi-hour-feasibility/` never staged |
| Running | only `strategy-lab.service` |
| Authority | PROTOCOL_R2 `fe182493…`; freeze-r2 `c7ae5054…`; FROZEN_CATALOG `a0f39c76…` (418 members, 840 ablation rows); C24 selection `5faee500…`; sequential `9a4509e2…`; FINAL_EVALUATION_PLAN `24aec9e7…`; lot-45 schema `2da82723…` — all equal to the expected values |
| Seals / planner | 243/243 verified; every cutoff done; door log 273 openings, **0 FULL** |
| GPU acceptance | `9dbf0962…` (Phase 10, gb10 `1d517e6e…`) VERIFIED |
| Identities | 418/418 members and 840/840 ablation rows round-trip through canonical serialization (`cfgId(canonicalCfg(cfg)) = id`, JSON equal) |
| Subject set | 840 ablation rows = 656 unique identities, one equal to a member (ablation 247 = member 186); union 1,073 identities. Two identities (`rc3-44f7b77111200698`, `rc2-40e8bc45d33541c4`) have rows whose executable configurations differ by a GDX A3 early stop the identity treats as relationship-inert → both serializations executed (1,075 executions) and verified identical |

## 2. Engineering (S1/S2, before any FULL read; amendment AM2)

All new code is operational / reporting tooling outside the campaign's code closure (digest unchanged `9fbde500…` at
that point) and outside every GPU acceptance pin:

- `tools/d1dp-campaign/authorize-full.ts` — seals the exact `validation.ts` `FullAuthorization` schema with the campaign's
  `seal()`, validated by the frozen `fullAuthorizationErrors`; preconditions: the brief committed with its sha256, the
  catalog and C24 selection sealed and committed.
- `tools/d1dp-campaign/storage-guard.ts` — admits `validate` only when the FULL authorization exists (it refused it before).
- `tools/d1dp-campaign/final/` — `lib.ts` (window attribution, drawdowns, ledgers, setup provenance capture, money
  identities), `door.ts` (the guarded pinned-vintage door), `replay.ts` (worker pool, deterministic output),
  `episode.ts` (the lot-45 matcher), `assemble.ts` (tables, ablation joins, reconciliation, episode table), `report.py`,
  `pin.ts`, `stage-handoff.sh`, tests `tests/final.test.ts`.
- **Execution / reporting design** `campaign/FINAL_EVALUATION_EXECUTION.md` (committed `fcc591fa` before the
  authorization): stage order, windows, the marked-equity attribution and drawdown conventions, ledgers, aliasing, the
  predeclared lot-45 correspondence, outcome and cause rules, mechanism attribution from matched ablations only, guards.
- **Tests (22, synthetic chronologies and the D24 development door only):** known-answer drawdowns, lot marks and
  trade-risk notions; DST formatting; the episode state machine (entered / displaced / restriction-blocked, including a
  stale refusal that must not count / armed-not-entered / no trade / ambiguous / time-only / missing reference) and
  classification; mechanism attribution; **instrumentation neutrality** (captured vs uncaptured replays byte-identical);
  money identities and the sealed D24 targets (N/original $388,031.02 / $19,459.83); **independent per-trade MAE
  recomputation from raw minute bars** (every closed development D1·GDX lot of N/original equals the engine to the cent);
  reconciliation of a continuous CPU run with the sealed GPU C23 slice (the validation-boundary analogue) and a tampered
  row caught; the subject-set counts; byte-identical reruns; every guard (vintage before validation, wrong byte pin,
  authorization schema / tampering / missing / uncommitted / once, storage admission).
- A full development-door dress rehearsal (1,075 executions on D24 with a 2023-12-29 boundary analogue, 267 s): accounting
  clean, every catalog subject present in the GPU C23 slice reconciled exactly (10/10). It exposed one matching defect
  before any later data (restriction refusals were scanned from the reference high instead of the episode window, the
  rule the design states); fixed before the freeze of results.
- Campaign + RC 3 tests 204/204; tsc 0 errors (src and the new tools); study preflight PASS.

## 3. FULL authorization and the formal validation (S3/S4)

- **Authorization:** `campaign/results/doors/FULL-authorization.json` sha256 `28caf7958e762fae73c2bfec5dd3c03982bac4111b2ef66d2eb4977a627536cb`
  (schema 1, assignment 4, authority = the brief and its sha256, by "the user (Assignment 4 brief §0 …)", catalog
  `a0f39c76…`, C24 selection `5faee500…`, once), sealed, committed and pushed (`5795989c`) before the launch;
  `validationReadiness()` → ready.
- **Attempt 1 failed before any evaluation (disclosed).** Unit `d1dpc-C24-validation`, job `C24-validation`, launched
  15:43:11Z with `guarded-launch.sh … -- $OFF validate`. It opened FULL (15:43:18Z), passed the official gate (its
  precommitted parity subjects on FULL; engineering booleans) and failed at `src/d1dp-campaign/stages.ts:230`
  (`Cannot read properties of undefined (reading 'pins')`): the revision-2 copy of P5-NS's `withOfficialJob` had lost the
  FULL branch of the Lab's door pin, so the frozen validation path could never have run on FULL (Assignment 3 exercised it
  only on D24). No Lab, no validation evaluation, no archive, no result; the hung process (open GPU session) was stopped.
- **AM3 / code amendment A1** (`campaign/results/amendments/A1.json` `35dbfa85…`, chained from the revision-2 digest
  `9fbde500…` → `2486829a…`): `doorPinOf` = P5-NS's exact expression (FULL: the opened door's verified data sha256); the job
  renamed `C24-validation-2` because the failed job's records are never overwritten (`openJob` refuses a reused name and a
  resume across a code change). No trading, rule, identity, gate, selection or catalog change; no acceptance pin; tests
  204/204 + 22/22; acceptance VERIFIED; preflight PASS.
- **The validation (once):** unit `d1dpc-C24-validation-2`, 15:49:19 → 15:52:11Z, 111,188 official GPU evaluations
  (≈ 775/s, 0 failed, 0 CPU-scored), every member in catalog order as one continuous causal run from 2016-01-04 with the
  2024-12-31 boundary (no reset), the detailed centre, the frozen eight stresses and the regenerated 2 × 128 selection
  family. Sealed `campaign/results/validation/validation.json` sha256
  `d37f7594be5b5bfaeb8ca76ea3c2c9a6f51b462f5907aba667544b2cbe70160c` (459 sessions 2025-01-02 → 2026-10-30), committed and
  pushed (`8f38c497`) **before any post-validation byte was read**; job bundle; stage ZIP (§9).

**V1–V3 by track** (`reports/A4/validation.md` has every member and the named subjects with neighbourhood statistics):

| Track | Members | V1 | V2 | V3 | All three | Median validation net |
|---|---:|---:|---:|---:|---:|---:|
| T0 | 87 | 87 | 87 | 84 | 84 | 86,766 |
| T1 | 66 | 66 | 66 | 65 | 65 | 74,406 |
| T1V | 45 | 45 | 45 | 43 | 43 | 67,773 |
| T3 | 32 | 32 | 32 | 32 | 32 | 72,439 |
| T4 | 37 | 37 | 35 | 35 | 35 | 65,103 |
| T5 | 50 | 50 | 48 | 46 | 46 | 70,711 |
| T6 | 42 | 42 | 42 | 42 | 42 | 79,600 |
| T7 | 57 | 57 | 54 | 53 | 53 | 66,478 |
| controls (N/original, New L0) | 2 | 2 | 2 | 2 | 2 | 96,884 |

No member's validation net exceeds N/original's by much (the controls' 94,670 / 96,884 are at the top of the
distribution; the maximum is T4's 102,146); the earlier development verdicts and labels are unchanged.

## 4. The evaluation vintage and the continuous runs (S5–S7)

- **Vintage** (`campaign/results/final/vintage.json` sha256 `9ff74a2a8c15305dc791269c3b8eadb85cc349ac7e5759b8c088e9871e1db8fc`,
  committed `68bf1273` before any run): VGT and GDX appended with the established workflow (Alpaca SIP, `scripts/download.sh`
  2026-11-25 → 2026-12-01 into a scratch directory, `npm run datasets -- append VGT GDX --dry-run --keep-source`, append,
  `verify`, `vintages`, `market-events verify`): one-session overlap identical (VGT 589 rows, GDX 808), the earlier files
  exact byte prefixes, training / holdout partitions unchanged, 1,440 / 2,109 new rows, 10/10 recorded vintages verified.
  Pinned end **2026-12-01** (the latest completed common session; 2026-12-02 was in progress), 2,744 common sessions;
  VGT 54,059,045 bytes `7a65befc…`, GDX 80,853,143 bytes `f5115089…`; split metadata: VGT 8:1 on 2026-04-21
  (forward-adjusted by the loader, as on FULL), GDX none; the largest overnight moves after 2026-10-30 (2026-11-23: VGT
  10.1 %, GDX 8.0 %) are not split-like and were already in the 2026-11-25 vintage. The lot-45 window is complete.
  GPU acceptance re-verified after the append (VERIFIED: no pinned input is a canonical file).
- **Runs:** `tools/d1dp-campaign/final/replay.ts --door vintage` in the contained unit `d1dp-a4-final-runs`
  (16:03:48Z, 1,075 executions in 329.6 s, 10 workers); non-official CPU (`GPU_POLICY_PURPOSE=diagnostic`, the canonical
  engine `replay3`), one continuous causal run per execution 2016-01-04 → 2026-12-01 with marks at 2024-12-31,
  2026-10-30, 2026-11-11 and 2026-11-20 (no reset). Output `campaign/results/final/runs-vintage-2026-12-01.jsonl.gz`
  (28.5 MB, sha256 `2ab36dce…`; every window, ledger, virtual decision, setup, control event).
- **Accounting:** 1,075 executions, 1,073 identities, 418 member rows, 840 ablation rows (656 unique, 1 equal to a
  member), both identity variants identical, 0 self-check failures (Σ lots = net; path end = net; minute DD = the
  engine's; period equities and DDs; Σ per-lot window contributions = window change), 0 accounting problems.
- **Reconciliation with the official validation: 418/418 exact** (boundary equity at 2024-12-31, validation change and
  reset DD, historical net and DD, every lot through 2026-10-30 incl. the open lot's mark; tolerance $0.01) —
  `reports/A4/reconciliation.md`. N/original against the committed references: through 2026-10-30 $482,700.73 / DD
  $20,385.99 / 44 lots ✓; through 2026-11-25 $477,002.83 / DD $25,794.56 / 46 lots ✓ (flat from 11-25 to 12-01).

## 5. Results (report-only; marked-equity attribution; DD = the conventional marked minute DD reset at each window start)

### 5.1 Named subjects (catalog roles; `reports/A4/final-evaluation.md` has every member and window)

Mechanism pattern: per book, `A1` raw rate-of-decline exit (`c` reference clamp, `f` full, `m` market), `V` T1V
volatility-normalized exit (`ret` / `atr`), `A3` early-deterioration exit, `B` post-loss restriction (adaptive / rebound /
sma / upCloses / cooldown; `+M` its expiry bound M ON), `.n` / `.e` next-session / entry-day activation, `-` none.

| Subject | Identity | Mechanisms (catalog pattern) | Development | Validation | Post-validation | All history | All-history DD | Post-val. DD | Worst funded D1 loss (liq., all) | Worst realized D1 | Retention vs N/original |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| N/original (control) | `rc1-f1a8b57cb02455c3` | `GDX:-\|VGT:-` | 388,031 | 94,670 | −5,698 | 477,003 | 25,795 | 25,795 | 16,225 | −16,225 | 100.0 % |
| New L0 literal (control) | `a2e385640ca61012` | `GDX:-\|VGT:-` | 382,721 | 96,884 | −5,781 | 473,824 | 25,630 | 25,630 | 17,921 | −17,406 | 99.3 % |
| C24 T0 reference (final = pre-trigger) | `rc1-f7d3f2dd…` | `GDX:-\|VGT:-` | 325,387 | 80,932 | +5,715 | 412,034 | 28,164 | 27,425 | 20,767 | −14,337 | 86.4 % |
| T0 primary | `rc1-04075c8f…` | `GDX:-\|VGT:-` | 337,005 | 82,381 | −9,344 | 410,042 | 27,874 | 26,854 | 9,041 | −9,041 | 86.0 % |
| T1 primary | `rc3-0f6a3bfa…` | `GDX:-\|VGT:A1m.n` | 352,925 | 78,855 | −858 | 430,922 | 27,451 | 25,676 | 9,041 | −9,041 | 90.3 % |
| T1V primary | `rc3-277b3b72…` | `GDX:Vatr.n\|VGT:Vret.n` | 303,731 | 66,318 | +5,558 | 375,606 | 28,853 | 26,880 | 10,485 | −9,321 | 78.7 % |
| T3 primary | `rc3-c74c0028…` | `GDX:A3.n\|VGT:A3.e` | 363,443 | 83,686 | −1,286 | 445,843 | 28,055 | 25,998 | 8,051 | −7,390 | 93.5 % |
| T4 primary | `rc3-03dfaced…` | `GDX:Badaptive+M\|VGT:-` | 327,517 | 74,032 | +2,802 | 404,352 | 30,514 | 24,074 | 9,041 | −9,041 | 84.8 % |
| T5 primary | `rc3-076b3771…` | `GDX:Brebound+M\|VGT:-` | 341,541 | 84,462 | +8,012 | 434,015 | 26,032 | 21,037 | 10,432 | −10,432 | 91.0 % |
| T6 primary | `rc3-ebbfa215…` | `GDX:-\|VGT:Bcooldown` | 340,716 | 87,300 | +9,988 | 438,004 | 24,636 | 24,636 | 10,186 | −8,182 | 91.8 % |
| T7 primary | `rc3-feaab4e8…` | `GDX:A1c.e+A3.n\|VGT:A1c.n+A3.e` | 352,402 | 77,431 | −5,712 | 424,121 | 24,259 | 17,657 | 8,093 | −7,579 | 88.9 % |

Every primary has a chronological label "no chronological support" (T1V, T5, T7 unsupported; T1, T3, T6 incomplete; T4
no fold primary; T0 primary: matched control) and is an informed-lane C24 selection without an independent chronological
test. Role holders, informed nominees and fold primaries are in `final-evaluation.md` and `subjects.csv`.

### 5.2 Catalog-wide distributions (descriptive; no ranking, no winner)

- All-history net (418 members): minimum 184,154, quartiles 333,762 / 402,659 / 454,969, maximum 500,576; 49 members ≥
  N/original's 477,003; 359 with all-history DD ≤ $35,000.
- Post-validation net: minimum −18,795, quartiles −4,823 / +386 / +5,677, maximum +17,530; 214 positive; 331 above
  N/original's −5,698 (whose window contains lot 45).
- Worst funded D1 liquidation loss (all history): 272 members below N/original's 16,225 (lot 45 is N/original's worst
  D1 loss since 2016); 32 members combine ≥ 95 % all-history retention with a smaller worst D1 loss (T7 9, T6 6, T0 5,
  T1 5, T3 4, T1V 1, T4 1, T5 1) — five without any new mechanism.
- Per-track distributions, per-year marked P&L, four-window per-book attribution (D1·GDX, D1·VGT, Growth·VGT),
  funding / refusal counts, exposure, banked-capital and continuous-peak DDs, win rates with denominators, profit factors:
  `subjects.csv`, `windows.csv`, `per-year.csv`; every funded position with MAE ($, %, instant), marked / liquidation
  principal loss, realized loss, costs, interest and open status at each boundary: `ledgers.csv.gz`; virtual D1 decisions,
  setups, funding outcomes and RC 1–3 events: the runs file.

**No candidate meets the previously frozen criteria for chronological support, and none is promoted by these figures.**

### 5.3 Ablations (`reports/A4/ablations.md`, `ablation-joins.csv`)

For the 329 members with new mechanisms, all 840 ablations (each new mechanism OFF per book; all new OFF = the
T0-equivalent) ran on the same vintage. Over the whole run 294 of 840 ablations are identical to their parent (the
mechanism never acted), 530 change at least one funded entry (the pooled path moves), and only 16 change exits of
otherwise identical entries; VGT-side mechanisms never changed the GDX episode. On the episode, the all-new-OFF ablation
differs from its parent for **55 of 329** members (no effect for 274); single-mechanism OFF ablations that change the
episode: GDX A1 28, GDX A3 19, GDX T1V 7, GDX restriction 1.

### 5.4 The November 2026 GDX lot-45 episode (`reports/A4/episode-lot45.md`; full trace `results/final/episode-lot45.json`)

**Rules** (predeclared in `FINAL_EVALUATION_EXECUTION.md` §5, before any later data): the corresponding opportunity is
matched by decision provenance — a D1·GDX setup with the same reference high ($117.175, set 2026-03-02) armed by the
episode end, whose trade's holding intersects the window (2026-11-11 close → 2026-11-20 close) — never by lot number;
several such trades → the earliest is reported and the row is flagged ambiguous; a trade without that provenance is
reported only as a time-only (ambiguous) correspondence. Outcomes compare the matched funded lot's net with N/original's
−$16,225.15 ($1 tolerance); unentered rows have no comparable funded trade (never a zero return). Mechanism attribution
uses only the frozen matched ablations.

**Named subjects:**

| Subject | Opportunity | Matched entry → exit (control) | Matched lot net | Outcome / cause | Mechanism attribution | All funded GDX lots in window (n / Σ net) | Window D1·GDX marked contribution | Window portfolio net |
|---|---|---|---:|---|---|---:|---:|---:|
| N/original | entered | 11-12 09:33 → 11-20 11:01 (protective stop 15.9 %) | −16,225 | reference | — | 1 / −16,225 | −16,225 | −18,409 |
| New L0 | entered | 11-12 09:32 → 11-25 09:31 (maximum hold; no GDX stop) | −17,406 | worsened / altered entry | no new mechanism | 1 / −17,406 | −17,468 | −17,468 |
| C24 T0 reference | entered | 11-11 09:38 → 11-23 09:31 (maximum hold) | −14,337 | reduced / altered entry | no new mechanism | 1 / −14,337 | −19,947 | −19,947 |
| T0 primary | entered (ambiguous: 3) | 11-11 15:23 → 11-16 09:31 (maximum hold) | −6,491 | reduced / altered entry | no new mechanism | 3 / −18,335 | −18,067 | −18,067 |
| T1 primary | entered (ambiguous: 2) | 11-12 09:32 → 11-18 09:30 (protective stop) | −7,773 | reduced / altered entry | inactive (= T0-equivalent) | 2 / −15,396 | −15,396 | −18,329 |
| T1V primary | entered (ambiguous: 3) | 11-11 09:34 → 11-16 13:35 (protective stop) | −8,243 | reduced / altered entry | inactive (= T0-equivalent) | 3 / −6,554 | −18,947 | −18,947 |
| T3 primary | entered (ambiguous: 3) | 11-12 09:32 → 11-16 15:38 (early stop, A3) | −4,616 | reduced / altered entry | **attributable to GDX A3** | 3 / −14,551 | −14,551 | −18,430 |
| T4 primary | entered (ambiguous: 2) | 11-12 09:32 → 11-18 09:30 (protective stop) | −7,238 | reduced / altered entry | inactive (= T0-equivalent) | 2 / −13,661 | −13,661 | −16,594 |
| T5 primary | entered | 11-11 15:23 → 11-18 09:30 (protective stop) | −10,432 | reduced / altered entry | inactive (= T0-equivalent) | 1 / −10,432 | −10,066 | −13,076 |
| T6 primary | entered (ambiguous: 2) | 11-11 15:09 → 11-17 09:31 (maximum hold) | −7,366 | reduced / altered entry | inactive (= T0-equivalent) | 2 / −12,336 | −16,821 | −16,821 |
| T7 primary | entered (ambiguous: 4) | 11-12 09:32 → 11-13 11:04 (early stop) | −2,128 | reduced / altered entry | joint (no single mechanism) | 4 / −9,580 | −9,973 | −9,973 |

(Times ET, 2026. The window contribution differs from a lot's lifetime net when a lot crosses a window edge: e.g. the T0
reference's lot was −$19,947 marked at the 11-20 close and closed −$14,337 on 11-23.)

**Counts — members (418):** outcome reduced 219, avoided 133, worsened 47, unchanged 19; state entered 292,
restriction-blocked 66 (the existing RC 1/2 decline gate or the RC 3 restriction refused GDX armings inside the window or
was active at its start), no corresponding trade 46, armed without a decision 12, displaced by D1·VGT 2; ambiguous 121;
cause altered entry 221, exit 113, restricted entry 66, portfolio path 2, not attributable 16; mechanism: no new
mechanism (T0 / controls) 89, new mechanisms inactive on the episode 274, attributable to a single new mechanism 54,
joint 1. **Ablation rows (840):** reduced 423, avoided 258, worsened 104, unchanged 55; ambiguous 262. On the window's
marked D1·GDX contribution, 246 members did better than N/original, 154 worse, 18 equal.

**Where the new rules demonstrably mitigated the loss** (outcome avoided / reduced AND the named mechanism's OFF
ablation reproduces the T0-equivalent): **53 members** — GDX A1 raw rate-of-decline exit 28, GDX A3 early-deterioration
exit 18, GDX T1V volatility-normalized exit 6, GDX restriction (T6 cooldown) 1. Of these, 34 also had a smaller total
D1·GDX window loss than N/original, 19 a larger one (re-entries in the same decline), 43 a better post-validation window,
16 ≥ 95 % all-history retention, and **8 all of: smaller matched loss, smaller window GDX loss and ≥ 95 % retention**:

| Identity | Track / role | Mechanisms | Attributable to | Matched lot | Window GDX | Post-val. | All history | Retention |
|---|---|---|---|---:|---:|---:|---:|---:|
| `rc3-74e80c6acd4099ef` | T3 C24 role actual-profit; informed nominee; Pareto | GDX A3 \| – | GDX A3 | −3,027 | −13,080 | −2,195 | 480,797 | 100.8 % |
| `rc3-47eeb3c8fb3949e9` | T7 Pareto | GDX A3 + B adaptive \| A3 | GDX A3 | −4,716 | −14,750 | +218 | 473,467 | 99.3 % |
| `rc3-61fcccb0ce53cd44` | T7 Pareto | GDX A1 clamp + B adaptive \| A1 full + B adaptive | GDX A1 | −8,772 | −14,740 | −10,378 | 463,981 | 97.3 % |
| `rc3-c463140c6d147295` | T7 Pareto | GDX A1 clamp + A3 \| A1 clamp + A3 | GDX A1 | −11,696 | −15,285 | +8,967 | 463,903 | 97.3 % |
| `rc3-23e5df28f49a5409` | T7 Pareto | GDX A3 \| A3 | GDX A3 | −5,116 | −15,550 | +3,192 | 461,028 | 96.7 % |
| `rc3-a165134808edef2d` | T3 Pareto | GDX A3 \| A3 | GDX A3 | −5,016 | −15,350 | −4,823 | 457,414 | 95.9 % |
| `rc3-0ab12647d0eea52f` | T3 Pareto | GDX A3 \| A3 | GDX A3 | −4,217 | −13,751 | −3,224 | 456,035 | 95.6 % |
| `rc3-3818a8be1b00e8b7` | T7 Pareto | GDX A3 \| A3 | GDX A3 | −2,727 | −12,780 | −3,162 | 455,180 | 95.4 % |

All eight pass V1–V3; none is a C24 primary; T3 and T7 have no chronological support. **This is descriptive forensic
reporting of an episode that motivated the study, not a selection or a recommendation for live use.** Even in these rows
the window's GDX loss was −$12,780 to −$15,550 against −$16,225: the early exits cut the first lot, and the re-entries in
the continuing decline gave much of the saving back.

**Reading.** The large majority of the smaller November losses come from existing parameters already available to T0
(protective stops of 6–8 % instead of 15.9 %, shorter holds, different entry timing) and from path effects, not from the
new mechanisms; where the new GDX exits did act, they cut the matched lot but frequently re-entered into further losses;
and the configurations that fared best in November mostly did not keep N/original's whole-history profit. A smaller
November loss is not evidence of generalization.

## 6. Strategy Lab (research-only inspection)

The application (identical on this branch and `main`) evaluates only its own fixed catalog (default L0 and the sealed
RC 2 subject N/original) and imports only Growth / Study 8 phenotype exports; it has no RC 3 replay and no read-only
import of externally computed ledgers (`apps/strategy-lab/runner/portfolio-catalog.ts`, `importers/phenotypes.ts`,
`shared/portfolio.ts`). Supporting the frozen candidates would require a new `rc3-replay` engine kind in the application —
an engineering expansion the brief excludes — so **no frozen RC 3 candidate is inspectable in Strategy Lab**, and the
live service, its state and `main` were not touched. The research-only inspection set is the exported tables (every
funded position with identities, windows, MAE and evidence labels: `ledgers.csv.gz`, `subjects.csv`, `windows.csv`,
`episode-lot45.csv`), usable without Strategy Lab; `campaign/reports/A4/STRATEGY_LAB.md` gives the exact safe commands
for an isolated scratch instance that shows the already-supported N/original reference (not run here, so not verified
against the ledger).

## 7. Verification, resources, deviations, limitations

- **Seals and hashes:** all earlier records unchanged (catalog, selections, sequential verdict, both freezes, launch
  authorization, every Assignment 3 record); final seal verification and test results in §8.
- **Stage order and access:** FULL opened only by the two authorized validation launches (door log: 2 FULL openings, both
  `validation` use); post-validation data first read at 15:55Z for the vintage, after the validation commit `8f38c497`
  was pushed; every vintage-door opening logged in `results/final/access.jsonl`; no optimization, qualification, selection
  or catalog change after C24; T7V not rerun.
- **Compute:** validation 2 min 52 s on the GPU (111,188 evaluations); continuous runs 329.6 s CPU (10 workers, contained
  unit); the D24 rehearsal 267 s; storage free 211–227 GB throughout (the 40 GiB guard never approached).
- **Deviations (all disclosed above):** AM2 (engineering / reporting tools); AM3 / A1 (the FULL door-pin defect, attempt
  1 without evaluation, job renamed); the lot-45 matcher's restriction window fixed during the development rehearsal;
  Strategy Lab not usable for RC 3.
- **Limitations:** (1) 2025–2026 and November 2026 are previously examined history; every later-window figure is
  descriptive. (2) The continuous full runs are non-official CPU replays (report-only, as the frozen plan permits); their
  parity with the official path is shown by the 418/418 reconciliation through 2026-10-30. (3) The validation record
  carries no session-close series (the frozen `validation.ts` passes none) and does not itself name its job or
  attestation — those are in `results/jobs/C24-validation-2/` and `results/gpu-attestations/`. (4) Coincident exit triggers
  are not recorded by the engine (reported unavailable, never inferred). (5) The frozen documents define no numeric
  "recovery participation"; a descriptive post-loss re-entry record is reported instead. (6) No partial exits occur in the
  catalog. (7) One identity class depends on an inert-setting canonicalization; both serializations were executed and are
  identical.

## 8. Final verification and Git

- Sealed records: the campaign's `main.ts verify` — every seal of the study (Assignment 3's 243 plus Assignment 4's FULL
  authorization, code amendment A1, validation, vintage and the final-evaluation manifest
  `results/final/MANIFEST.json` `1144f28a…`, which lists the sha256 of every final output file) — re-verified at the end.
- Tests: campaign + RC 3 204/204; Assignment 4 23/23; tsc 0 errors. The first full `npm test` after AM3 had 5 failures, all
  in `src/d1dp-campaign/tests/freeze.test.ts` — a test-isolation defect exposed by the sealed amendment A1 (the tests' virtual
  file state met the real `results/amendments/` directory); fixed tests-only (AM5) and the full suite rerun on the committed
  tree (result in the campaign checkpoint). Its regression tests read other studies' sealed doors, including validation
  windows; only pass / fail counts were used.
- Acceptance `9dbf0962…` VERIFIED (after the code amendment and after the data append); study preflight PASS.
- Git: every stage committed and pushed as it completed (authorization `5795989c`, AM3 `a7c92660` / `2c5b7b1c`,
  validation `8f38c497`, vintage `68bf1273`, …); never merged into `main` (untouched), no force-push or history rewrite.
  The final ZIP (path, bytes, sha256, file count, source commit) and the remote-verified final HEAD are recorded in the
  campaign checkpoint by the follow-up commit (the ZIP is built from the committed, pushed tree).

## 9. Handoffs

- Validation stage: `~/Downloads/d1-downside-protection-assignment-04-validation-2026-12-02.zip` (1,767,231 bytes, sha256
  `db0ca9ec6396f9210fc5a66aff0f6ceac7554cd8cfda9642f05e0fa18a133e8c`, 24 files, built from `4d5e9bc4`).
- Final consolidated ZIP: `~/Downloads/d1-downside-protection-assignment-04-handoff-2026-12-02.zip` (87,321,946 bytes, sha256 `536231507a8088a8e80a842dcd421b46feeb76ee93d3400d204c05cd3f04497d`, 1,887 files, built from `c9484c11` = the remote-verified HEAD; `zip -T` / `unzip -t` clean; checksums OK after extraction, re-verified independently in a fresh directory; REPORT.md = this report; no database, market data, binary or secret). Recorded by the follow-up commit, which changes nothing else.
