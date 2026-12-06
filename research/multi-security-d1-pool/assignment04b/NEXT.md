# MSD1-A04B — next steps, decisions needed and the updated roadmap (record only: NOTHING below is authorized or started)

Assignment 04B stops here (brief: "Stop after the A04B handoff"). No A04C, cooldown implementation, security discovery,
new optimization or later assignment was started. Every pool stays at five books or fewer; the $100,000 non-compounding
principal, one funded slot and re-40-25-25@1.0.0 are unchanged; the retrospective validation (2025-01-01 → 2026-10-23)
stays sealed. COPX is **not** excluded and the $100,000 policy is **not** changed: both need the owner's decision.

__DECISIONS__

## 3. A04C — chronological diagnosis and causal selection design (requirements; not started)

- Diagnose the fold-chain failures (A03: 0 of 112 supported; A04 fixed caps: 9–19 of 112, VGT pools only at N ≥ 30 days;
  the chained DD above $40,000 in ≥ 92 of 112 under every policy), especially 2020–21. Separate selection instability,
  insufficient trades, long positions, risk-cap binding and **execution effects** (A04B's fold diagnostic, `REPORT.md`
  §9, gives the execution-adjusted slice figures of the 24 reference chains as the starting point).
- Design a causally restricted selection that uses only information before each cutoff (the cutoff's own training door);
  keep development-fold comparisons apart from the sealed retrospective validation (never opened in A04C).
- Carry A04B's execution assumption decision (§2 below) into every A04C fold evaluation so a chronology verdict is not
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
- If A04B's causal execution model is adopted for A05 (§2, option 3/4 below), A04D's acceptance should be planned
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
