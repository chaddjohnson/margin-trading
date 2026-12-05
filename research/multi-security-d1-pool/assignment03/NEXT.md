# MSD1-A03 — roadmap after A03 and decisions needed (record only: NOTHING below is authorized or started)

Assignment 03 stops here. Each later assignment needs the owner's separate brief. No configuration of A03 is authorized
for deployment, whatever its chronological label. The five-book cap applies throughout; Growth is excluded from
optimization (reference comparisons only, later).

## 1. Roadmap (brief §6, recorded as given; refined only where A03's evidence bears on it)

| # | Assignment | Content | Inputs from A03 |
|---|---|---|---|
| A04 | Optional unconditional maximum holding period per security | Implement `unconditionalMaxHold` per `assignment02/HOLD_AND_EMERGENCY_DESIGN.md` §3; OFF must preserve existing behaviour exactly (byte-identical records); CUDA counterpart; CPU/CUDA parity; a fresh acceptance record (GPU parity checklist §2). A matched fixed-phenotype pilot across **all 112** eligible pools (not only A03's leaders): OFF plus caps 5–180 calendar days (exact refinement frozen later). Default cap exit follows the ordinary continuation/re-entry rules; measure immediate re-entry and repeated cap exits; an optional post-cap cooldown is deferred. | A03's occupancy, hold-duration (> 30/60/90 days) and refusal-by-occupant evidence; the provisional shortlist (context only, never a filter) |
| A05 | Matched joint optimization | Baseline, hold-only, emergency-only and combined arms with equal seeds and budgets; all constituents' D1 parameters re-optimized at pool level (COPX included). Per-book independent hold setting and emergency ON/OFF with the fixed numerical policy `{AND, 975, 1, 100}` (9.75 % threshold, 1 % recovery, one trading session, AND, virtual/funded; verify the canonical encoding). Numerical emergency search separate and later. A03 executed no emergency mask (the 1,596 fixed mask domains of `assignment02/amendment/A03-emergency-masks.csv` stay unexecuted). | the shortlist and its category coverage; A03's robust/primary baselines as the "baseline" arm's reference |
| A06 | Extended finalist optimization | Larger budgets on A05's finalists under the standard's extension rules. | — |
| A07 | Allocation, shadow entry, cooldown | Neutral first-eligible baseline; tie-order alternatives (A03 S5-TIE), late-funded (shadow) entries (needs an engine change + fresh parity), cooldowns. | S5-TIE collisions and allocation changes; surviving refused opportunities (descriptive) |
| A08 | Chronology and selection improvements | A02's root causes (regime concentration, cell instability, sparse slices, non-transferring neighbourhoods) and A03's pooled chronology (fold chains, role-matched chains, the multiplicity of selecting among up to 243 role combinations). | A03 chronology table; selection-vs-confirmation gaps |
| A09 | Realistic liquidity, participation, delay and stress | Per-symbol costs, delays, participation caps with partial fills; COPX first. | A03 COPX liquidity diagnostics and the uniform 20/50 bps arms |
| A10 | Freeze and validation | Freeze finalists, rules and the validation plan; separately authorize opening the sealed 2025-01-01 → 2026-10-23 retrospective validation window once. | — |

## 2. Decisions needed before A04

1. **Which configuration per pool enters A04's matched hold pilot** (A04 covers all 112 pools by the brief): (a) each
   pool's primary-only configuration (uniform, no selection effect; 103 of them fail qualification today), (b) the A03
   selection where one exists and the primary-only configuration otherwise (16 pools have no qualified configuration), or
   (c) both. Recommended: (c) for the 12 shortlisted pools and (b) for the rest, fixed before A04's outcomes.
2. **COPX execution before any COPX-dependent decision.** All 12 shortlisted pools contain COPX, whose $100k entries are a
   median 3.3–11.2× the fill minute's dollar volume. Options: move A09's participation/partial-fill/delay work for COPX ahead
   of A05; or carry a predeclared **COPX-free reference shortlist** into A04/A05 beside the A03 shortlist (best qualified
   non-COPX pools: DE+DIS+ITB, DE+ITB+IYT, DE+ITB · DE+DIS+ITB+VGT, DE+DIS+VGT, DE+ITB+IYT+VGT · DE+GDX+ITB, DE+GDX,
   DE+DIS+GDX+ITB · DE+GDX+ITB+VGT, DE+DIS+GDX+ITB+VGT, DE+DIS+GDX+VGT). Recommended: both; the frozen A03 shortlist is not
   changed by either.
3. **The banked-capital DD cap binds** (Q3 failures are mostly the confirmation p90 banked-capital DD > $25,000). A03 did not
   and must not change it. Whether A05 keeps `re-40-25-25` unchanged is the owner's decision (recommended: keep it; report
   the $35,000 secondary rule as now).
4. **Chronology:** every fold-primary chain fails on the 2020–21 drawdown. A08's options (simpler families, structure-stable
   selection, pooled fold chains of a re-optimized pool) should be scheduled before any shortlist is frozen for A10.
5. **Tie order:** keep the lexical baseline for A04/A05 (A03 found 7 qualification changes out of 48 permuted runs); A07 owns
   priority alternatives.
6. **Storage:** keep A03's 35.1 GB of shared pool datasets for A04 (they are D24/D23/D21 exports of the same pinned doors;
   A04's new acceptance may change the dataset version, in which case they can be removed by the owner's decision) and the
   2.31 GiB of compressed archives (never delete).
7. **Validation end** stays 2026-10-23 (study-specific; R1 unchanged); the window stays sealed until A10.

## 3. Status

Assignment 03 is complete; nothing above is started. The checkpoint is `../RESEARCH_RECOVERY.md`; commands are in
`RUN_COMMANDS.md`.
