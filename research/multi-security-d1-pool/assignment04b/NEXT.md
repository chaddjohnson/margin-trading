# MSD1-A04B — next steps, decisions needed and the updated roadmap (record only: NOTHING below is authorized or started)

Assignment 04B stops here (brief: "Stop after the A04B handoff"). No A04C, cooldown implementation, security discovery,
new optimization or later assignment was started. Every pool stays at five books or fewer; the $100,000 non-compounding
principal, one funded slot and re-40-25-25@1.0.0 are unchanged; the retrospective validation (2025-01-01 → 2026-10-23)
stays sealed. COPX is **not** excluded and the $100,000 policy is **not** changed: both need the owner's decision.

## 1. What A04B establishes for the next assignments

- COPX's canonical results rest on fills the minute bars cannot support at $100,000 (central: 47.5 % of COPX orders filled
  completely, 58 % of the target filled on average; conservative: 36.4 % / 50 %); the other five books except IYT fill in
  1–2 minutes; IYT is borderline (`REPORT.md` §5–§6).
- The best COPX-free pool matches the best COPX pool once execution is realistic (central +$1.8k for COPX, conservative
  −$0.7k), against a canonical COPX lead of $68.7k (§7.2). Smaller COPX targets lower pool net (§7.3).
- COPX's liquidity regime changed inside the development window (2017–2020 essentially unexecutable at $100k; 2021–2024
  mostly executable; §5, §7.4).
- Execution timing is a pool-wide risk: the banked-capital DD binds; exit latency and the one-slot rule cost liquid books;
  allocation is path dependent (§7.5–§7.6, §8).

## 2. Decisions needed from the owner before A05 (A04B recommends; it decides nothing)

| # | Decision | Options (brief §4) | A04B recommendation and evidence |
|---|---|---|---|
| D1 | COPX in A05 | (a) retain at reference size under a sufficiently conservative **accepted** model; (b) retain only at a separately approved lower size; (c) retain in research, segregated from the execution-qualified shortlist until a model is accepted; (d) prioritize liquid alternatives / COPX-free pools | **(c) + (d) now**; (a) only after D2. (b) is not supported: pool net falls monotonically with the COPX target in all 39 pooled COPX subjects and no size is "supported" by the minute bars. COPX stays research-eligible; deployment eligibility would additionally need an accepted execution model and post-2024 (prospective) liquidity evidence. COPX is not excluded permanently and the $100,000 policy is unchanged. |
| D2 | Canonical execution realism before any COPX-dependent official search | commission a bounded integration of A04B's semantics (participation-limited fills, partial positions, bar-end accounting, slot reserved until flat, causal exit timing) into the CPU reference **and** CUDA, with CPU/GPU parity and a fresh acceptance record (a new GPU phase); or keep canonical fills and treat every COPX result as an optimistic upper bound | **Integrate before A05 if COPX is to be optimized**: the model changes the pool's state transitions (reservation, liquidation, self-refusal) and therefore the objective; optimizing on canonical fills and qualifying on another model would be inconsistent (brief §4). Proposed frozen defaults: target $100k, participation 10 %, entry window 60 minutes (rest of the session as a sensitivity), cost 10 bps, OHLC4, exits from the minute after the trigger until flat, conservative stress 5 % / 5-minute latency. |
| D3 | Execution-timing stress in A05 qualification | report-only or a gate | At least report the causal-timing comparator (UNB) and the exit-latency stress for every finalist: 9 subjects left the caps in UNB (COPX) and a 15-minute exit delay pushed GDX one-book P out of them. Whether it gates is the owner's call. |
| D4 | Discovery liquidity gate (SD01/SD02, Gate D1) | thresholds set by the owner | A separate minute-bar gate beside the recovery ranking: coverage, minutes to fill $100k at 5 % and 10 % by development slice, full-fill share under the conservative rule, exit carryover; flag IYT-like names (partially supported) and COPX-like regime changes. |
| D5 | Storage | keep or remove A03's 35.1 GB pool datasets | Keep (A04B did not use or change them; A05 may reuse them); any deletion needs the owner's separate approval. |

## 2a. A04B code status

`src/multi-security-d1-pool-a04b/` is research code on the study branch only (not merged into `main`, not an accepted
capability). A canonical integration (D2) would be new engineering under its own brief, protocol and acceptance, reusing
A04B's semantics, tests and identity checks as a starting point — not this code as-is.


## 3. A04C — chronological diagnosis and causal selection design (requirements; not started)

- Diagnose the fold-chain failures (A03: 0 of 112 supported; A04 fixed caps: 9–19 of 112, VGT pools only at N ≥ 30 days;
  the chained DD above $40,000 in ≥ 92 of 112 under every policy), especially 2020–21. Separate selection instability,
  insufficient trades, long positions, risk-cap binding and **execution effects** (A04B's fold diagnostic, `REPORT.md`
  §9, gives the execution-adjusted slice figures of the 24 reference chains as the starting point).
- Design a causally restricted selection that uses only information before each cutoff (the cutoff's own training door);
  keep development-fold comparisons apart from the sealed retrospective validation (never opened in A04C).
- Carry A04B's execution assumption decision (§2 D1–D2) into every A04C fold evaluation so a chronology verdict is not
  computed under fills that A04B found unattainable for a book.

## 4. A04D — optional per-book post-cap cooldown (requirements; not started)

- Owner-approved domain: per book OFF or 1/2/3/5/10 trading sessions, triggered **only** by that book's unconditional cap
  exit; other books and ordinary exits unaffected; virtual tracking preserved (the book's virtual trades continue; only
  funding eligibility is withheld during the cooldown).
- Explicit semantics before code: when eligibility resumes (session count from the cap-exit session; at the open), what a
  decision during the cooldown does (refused, never queued), expiry at the door's end, interaction with emergency and
  pending orders, and the same-instant convention.
- Matched pilot arms cap OFF / cap ON cooldown OFF / cap ON cooldown ON on fixed phenotypes; CPU reference, CUDA
  counterpart, fresh CPU/GPU parity and an official acceptance record before any official use; then decide whether it
  enters the A05 search domain. No mandatory cap or cooldown.
- If a canonical execution model is commissioned (§2 D2), A04D's acceptance should be planned
  together with it (both change the pool's state transitions).

## 5. Updated roadmap and mandatory owner review gates (brief §9; nothing below is authorized or started)

| Assignment | Scope | Gate before it |
|---|---|---|
| A01–A04, A04B | Completed; evidence preserved. | — |
| A04C | Chronological diagnosis and causal selection design (§3). | Owner brief. |
| A04D | Optional per-book post-cap cooldown: semantics, CPU/CUDA, parity, acceptance, bounded pilot (§4). | Owner brief. |
| SD01 | Inventory every locally available historical security; reconstruct prior studies; uniform raw-price recovery analysis (brief §9.1); no discard on old standalone D1 results alone. | Owner brief. |
| SD02 | Raw screening of ~50–100+ unleveraged ETFs (deduplicated) plus existing individual stocks with event-risk flags; inexpensive daily data first; minute SIP only for serious contenders as later authorized. **A04B's lesson: a liquidity/capacity gate on minute data (coverage, minutes-to-fill at the target size and participation, exit carryover) belongs in the screen beside the recovery metrics, separate from the ranking.** | Owner brief. |
| **Gate D1** | Owner reviews the complete ranked raw discovery report (numbered ranked list with tickers, periods, sample counts, metrics, evidence, recommendations; liquidity and data-quality gates separate from recovery ranking) and approves the candidate list and standalone optimization scope. | **Mandatory owner approval.** |
| SD03 | Comparable standalone GPU search on promising candidates (provisional 15–30), latest accepted D1 features, multiple phenotype families. | After Gate D1. |
| **Gate D2** | Owner reviews the ranked top securities and the full eligible list with actual D1 and execution evidence, the proposed expanded universe (≈ 12–20, not forced), the screening manifest and counts, the GPU/storage budget and exclusions. | **Mandatory owner approval before any multi-day/week campaign.** |
| SD04 | Approved broad expanded-universe screen, topology 2–5 only, exhaustive eligible combinations where practical, progressive filters with a predeclared rescue/control sample. | After Gate D2. |
| SD05 | Strongest diversified pools, execution-qualified alternatives, original-universe and COPX-free reference tracks. | — |
| A05A/A05B | Preliminary full joint optimization of original and expanded pools (an original-universe pilot only under its own brief; no finalists before the discovery gates). | Owner brief; execution decision (§2). |
| A05C/A05D | Matched seeded/from-scratch searches and feature ablations (hold, emergency, cooldown as approved); causal selection (A04C). | Owner brief. |
| A06/A06B | Extensive joint optimization of the strongest chronologically promising candidates. | Evidence + owner authorization of budgets. |
| A07–A09 | Allocation, shadow entry, additional robustness, full execution and historical stress. | Owner briefs. |
| A10–A12 | Frozen retrospective validation (the sealed 2025-01-01 → 2026-10-23 window, once), final comparable N/original and N/emergency benchmarks, prospective forward testing if qualified. | Owner briefs. |

Standing constraints for every later assignment: at most five books per pool at every layer (even CPU diagnostics); the
$100,000 non-compounding shared principal, one funded slot, re-40-25-25@1.0.0 unchanged (no risk-cap relaxation); official
optimization only on the attested GPU with CPU/GPU parity; the validation window sealed until A10; no forced VGT/GDX/COPX
inclusion; no trading. The owner is willing to consider an additional 24–48 hours of GPU computation for broad screening —
**not a blanket authorization**: before any large campaign, present the ranked list, the exact eligible universe, the pool
manifest (Σ C(n, k), k = 2…5; e.g. n = 12 → 1,573 pools / 239,085 three-role centres; n = 20 → 21,679 / 4,192,407 —
recomputed from the actual manifest), per-stage evaluation counts, pilot-measured throughput, wall-clock and storage
estimates, checkpoints and the breadth/depth trade-off, and wait for explicit approval.
