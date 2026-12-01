# FINAL_EVALUATION_PLAN — validation, full runs and the November 2026 lot-45 diagnostic (design only)

Status: **design, predeclared in Assignment 2 (2026-12-01) before the campaign launches; nothing here is executed now.**
No price, mark or outcome after 2024-12-31 has been opened for it; the lot-45 figures below are copied from existing
committed evidence (`BASELINE_AND_PRIOR_EVIDENCE.md` §4, a committed manual run) and are **not** recomputed. Execution belongs
to the final-evaluation assignment (Assignment 4), after the campaign's catalog, rankings and this plan are frozen and
formal validation is complete and sealed. Machine-readable schema: `schemas/lot45-episode.schema.json`.

## 1. Order of operations (later assignment)

1. Freeze and commit the complete retained catalog (every C24 qualified Pareto member, track primaries, role holders,
   informed nominees, fold primaries) and the controls (N/original, New L0 literal, T0's reference), their identities,
   vectors, origins, gates, rankings, the **diagnostic ablation set** (§4) and this plan's descriptive rules.
2. Formal validation 2025-01-02 → 2026-10-30 on FULL: one continuous causal pooled run per frozen configuration from
   2016-01-04; validation P&L = marked change from the 2024-12-31 close; reset and whole-run DD; sealed and committed.
3. Pin ONE evaluation vintage (the latest common complete session of VGT and GDX at that moment; byte-prefix pins of both
   canonical files) for every candidate, ablation and control; never advanced afterwards.
4. Run every catalog member, ablation and control continuously 2016-01-04 → the pinned end (no reset at 2026-11-12 or at any
   boundary). Report development, validation, final holdout (2026-11-02 → end) and full-run figures separately:
   marked-equity attribution by boundary (a position spanning a boundary is attributed by its marked change on each side,
   never double counted), costs, interest, conventional and banked DD (reset and continuous), open state at each boundary.
5. Then, and only then, the lot-45 diagnostic (§3) — report-only.

Labels: the post-validation window is **previously examined manual post-validation evaluation** (the November episode
motivated this study), never pristine, prospective or selection evidence. No ranking, selection, threshold or catalog
changes after it; no secondary catalog; every member is reported, including failures and worse results.

## 2. Per-candidate full-run outputs

For every candidate, ablation and control: the complete funded position ledger (entry/exit times and prices, reason, shares,
principal, net, costs, interest; per-trade MAE in $ and % with its timestamp; marked and liquidation principal loss; realized
loss), per-year and per-book attribution, the D1 virtual ledgers (decisions, armings, refusals, restriction arm/release),
the open state at each boundary and at the end, and the summary metrics of the campaign's reports.

## 3. The lot-45 episode diagnostic (report-only)

**Reference event (existing committed evidence only):** N/original D1·GDX lot 45 — entry 2026-11-12 09:33 ET at $82.94,
exit 2026-11-20 11:01 ET at $69.75254 by its 15.9 % protective stop; reported net −$16,225.15; canonical MAE −16.23 % of the
$100,000 funded principal. A realized loss of principal in the modelled trade (costs included) — not a giveback of unrealized
profit. Its exact marked and liquidation principal-loss values are verified in the later assignment from the frozen run (a
realized net loss is not in general the maximum intratrade principal loss).

**The question (recorded, never optimized):** would a frozen candidate or a protective mechanism have mitigated that specific
loss, and at what cost elsewhere? It is never an optimization target, filter, gate, domain-design input, seed or promotion
criterion; it never selects, re-ranks, re-fits or creates a candidate. It is evaluated for EVERY retained candidate,
ablation and control (never selectively for winners).

**Windows (predeclared):** the episode window 2026-11-12 → 2026-11-20 (sessions inclusive) and the cumulative marked change
from the 2026-10-30 close to the pinned end; marked boundary attribution as §1.4.

**Per candidate / ablation — the episode table and decision trace** (continuous run, no reset on 2026-11-12):

| Field | Content |
|---|---|
| opportunity | whether a GDX D1 opportunity corresponding to N/original's 2026-11-12 entry was identified, armed, entered, rejected, restriction-blocked or displaced by another funded book; actual vs virtual state; the reason. Matched by **decision provenance and time** (the arming / rebound decision instants and the setup's reference high), never by lot number and never forced; ambiguous matches flagged; "no corresponding trade" stated |
| entry / exit | entry and exit times and prices; the earliest actionable protective trigger (mechanism, signal minute, decision time); the mechanism that actually exited (incl. pre-existing exits and coincident triggers); exit reason; fill (actual causal execution, never a hypothetical threshold fill) |
| money | principal deployed, net, MAE ($, %, timestamp), marked and liquidation principal loss, interest, friction |
| restriction | arm / release events (reason, time), refused armings, the next funded D1·GDX entries |
| consequences | subsequent D1·GDX re-entries; VGT / Growth funding, displacement and recovery participation; episode-window and whole-period net and DD |
| difference | vs N/original and vs the candidate's matched ablations (§4), for the episode window, the whole post-validation window and the full run |
| attribution class | avoided / reduced / unchanged / worsened loss, and whether directly attributable to the exit, an altered entry, a restricted entry, or portfolio funding / path effects. A causal claim about one filter needs its matched ablation replay; otherwise "not attributable" |

Every outcome is summarized, including worse ones. A candidate that skips lot 45 but loses more elsewhere is not an
unqualified improvement. Unmatched decisions are listed rather than forced into a same-trade comparison.

## 4. The diagnostic ablation set (frozen with the catalog)

For every catalog candidate with at least one RC 3 / T1V mechanism: (a) each new mechanism OFF individually (A1 or T1V, A3,
the restriction — per book where it is ON), every other parameter unchanged; (b) all new mechanisms OFF, every other
parameter unchanged (the candidate's T0-equivalent). Identities by `riskId3`; ablations equal to an existing catalog member
are deduplicated (labelled). Ablations are report-only: never ranked, selected or promoted.

## 5. Tests (Assignment 2)

The schema is fixed; the episode-alignment and attribution code is written and tested on synthetic chronologies and
development-door subjects in the final-evaluation assignment, before any later-window data is opened (a synthetic test
cannot use the real episode). No test here reads data after 2024-12-31.
