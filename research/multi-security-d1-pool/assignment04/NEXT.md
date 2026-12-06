# MSD1-A04 — roadmap after A04 and decisions needed (record only: NOTHING below is authorized or started)

Assignment 04 stops here (brief: "Stop after A04 handoff; do not proceed to A04B, A04C or A05"). Each later assignment
needs the owner's separate brief. No A04 arm or configuration is authorized for deployment or for a production strategy
configuration. Every pool stays at five books or fewer; the risk caps (re-40-25-25) and the sealed retrospective
validation (2025-01-01 → 2026-10-23) are unchanged. All 112 pools stay eligible for later joint optimization: A04's
results are provisional, not rankings.

## 1. Recommended next assignments (grounded in A04's evidence; none started)

| # | Assignment | Recommendation | A04 evidence it rests on |
|---|---|---|---|
| **A04B** | Realistic COPX execution | Model partial fills, participation limits, entry/exit delays, order sizes and costs for COPX (then the other six books) **before** any COPX-dependent A05 search; carry the predeclared COPX-free reference shortlist (A03 NEXT §2: DE+DIS+ITB, DE+ITB+IYT, DE+ITB, DE+DIS+ITB+VGT, DE+DIS+VGT, DE+ITB+IYT+VGT, DE+GDX+ITB, DE+GDX, DE+DIS+GDX+ITB, DE+GDX+ITB+VGT, DE+DIS+GDX+ITB+VGT, DE+DIS+GDX+VGT) beside it. Friction-only sensitivity does not establish capacity. | COPX rows respond to caps very differently from COPX-free rows (§8, §10 of `REPORT.md`): a COPX cap at 30 days helps 78 of 96 rows, short COPX caps destroy net, and every changed funded COPX entry inherits A03's caveat (§10: the $100k order is a multiple of the fill minute's dollar volume). A cap multiplies COPX entries (9,931 funded COPX cap exits at 5 days), so execution realism matters more with caps than without. |
| **A04C** | Diagnose chronological failures; causally restricted selection | Diagnose the fold-chain failures (A03: 0 of 112; A04's fixed-cap chains: 9–19 of 112 per cap, VGT pools only at N ≥ 30 days, the chained DD above $40,000 in ≥ 92 of 112 under every policy) and the 2020–21 drawdown concentration; propose a causally restricted selection method (simpler families, structure-stable selection, selection only on data before each cutoff, multiplicity-aware choice among roles and caps). Keep the risk caps and the retrospective validation sealed. | `REPORT.md` §9; the cap is a fixed policy in A04's chains, so it tests whether a cap repairs the chronology without choosing it on the slices. |
| **A05** | Matched joint optimization | Arms **baseline / hold-only / emergency-only / combined** with equalized seeds and budgets. **All eligible D1 parameters independently searchable for every constituent** (seeded and from-scratch searches within approved domains; no frozen standalone value as a constraint). **Per-book independent cap** (OFF or the A04 grid, searchable per book; the genes exist in `src/d1-pools/genome.ts`) and independent emergency ON/OFF where the arm permits; the emergency numerical policy initially fixed at `{family: 'AND', tBps: 975, n: 1, rBps: 100}` (9.75 % liquidation-loss threshold, one-session stability, 1 % recovery, both conditions, virtual and funded; verify the canonical encoding and exact semantics before freezing). Numerical emergency search later only. Incorporate A04C's causal selection in the design; A04's D24 results are **not** independent validation and must not be presented as such. Needs its own protocol and the owner's authorization. | A common cap is rarely better than OFF (median Δnet negative at every N); the value is per book (VGT 5–90 d, GDX 60 d, COPX 30 d, IYT 5 d) and depends on the phenotype it caps (frozen here). A per-book searchable cap with re-optimized phenotypes is the matched next question; a fixed common cap is not recommended as an arm. Budget sizing: cap genes add at most 11 values per book; A04 measured ≈ 1,000 GPU evaluations/s for 2–5 books with caps. |
| A06 | Extended finalists | Larger budgets on A05's finalists with chronological evidence (A04C's method). | — |
| A07 | Allocation, shadow entry, cooldown | A post-cap cooldown belongs here (A04 added none): 53 % of funded cap exits are followed by another cap exit of the same book, and the same book re-enters within five sessions after 21.7 % of cap exits. Tie-order and shadow-entry alternatives as in A03 NEXT. | `REPORT.md` §7 |
| A08 | Further chronology if needed | After A04C. | — |
| A09 | Full execution and historical stress | After A04B; per-symbol costs, delays, participation with partial fills for every book. | — |
| A10 | Frozen retrospective validation | Separately authorized; open the sealed 2025-01-01 → 2026-10-23 window once for frozen finalists, rules and plan. | — |

## 2. Decisions needed before the next assignment

1. **Order of A04B, A04C and A05.** Recommended: A04B and A04C before A05 (A05's search space depends on both: whether
   COPX stays at its modelled fills, and how A05 selects causally).
2. **Cap domain for A05.** Recommended: per-book OFF + {5, 10, 15, 20, 30, 45, 60, 90, 120, 180} days (the A04 grid; no
   new values without evidence), searched per book; no common-cap arm.
3. **The banked-capital DD cap** keeps binding (Q3) and a short cap raises banked/realized drawdowns in most rows: keep
   `re-40-25-25` unchanged (recommended) and keep reporting the $35,000 secondary rule.
4. **Cooldown** after a cap exit stays out of A05 unless the owner moves it from A07.
5. **Storage:** A04's 494-job archives are compressed (`storage/JOB_ACTIONS.jsonl`); A03's 35.1 GB of pool datasets are
   still used read-only by A04 and A05 could reuse them — any deletion needs the owner's separate approval.

## 3. Status

Assignment 04 is complete; nothing above is started. The checkpoint is `../RESEARCH_RECOVERY.md`; commands are in
`RUN_COMMANDS.md`; verification in `VERIFY.md`.
