# Final candidates (brief Phase 5–6; PROTOCOL.md §12)

**NO QUALIFYING MSFT CANDIDATE.** No arm primary is development-qualified AND chronologically supported AND passes V1–V3
on 2025–2026 AND meets ES1–ES3. All five independent chronological procedures (D, G, C, J, S) are unsupported, because
every chained drawdown exceeds the $35,000 ceiling. Condition (b) therefore fails for every finalist before the
validation is read. The sequential verdicts were sealed and committed (`d4117aed`) before the D24 training door opened.

**Two primaries are development-qualified without chronological support.** Each passes V1–V3 and ES1–ES3:

| Arm | Identity | Label | Validation P&L / reset DD | Sequential net / DD |
|---|---|---|---:|---:|
| J | `rc2-e3599483f1a18904` | `C24/J/refine/J.D1.h0.s1/R104#1 profit` | +$41,699 / $22,568 | +$89,749 / $56,076 |
| S | `rc2-790d70a8d5a2cae1` | `C24/S/refine/S.C24F1.h2.s0/R105#1 profit` | +$5,077 / $23,661 | −$7,727 / $85,176 |

In the outcome's words they are "not deployment-qualified without an explicit user decision" (standard §1.8). **This
study recommends neither:**
- Both chronological procedures failed in 2022–2023, where 100 % of their fold primaries' training neighbourhoods
  breached the ceiling.
- About 81 % of J's validation gain is one D1 lot still open at the last close, marked +$33,635.
- S's validation gain turns negative at 20 bps (−$2,854). Its validation neighbourhood's p10 is −$10,229, and 4 of 256
  draws breach.
- Both development centres sit near the ceiling: $30,472 and $32,761, with confirmation breach shares of 6.5 % and 2.1 %.
- The fixed external controls earned about as much in the validation (J controls +$43,123 and +$44,682) with lower
  drawdowns ($20,096–$21,021). They were chosen with this history in view, so this is no independent evidence either way.

**The other primaries fail V1:** D −$4,908, G −$8,971, C −$3,037. D's evidence is also insufficient (fails ES1, ES2 and
ES3: 7 lots, 3 episodes, top episode 55.7 %), and so is G's (fails ES1: 7 lots). The insufficient-evidence list is empty:
it needs (b), and (b) fails everywhere.

**Integrity.**
- The finalist identities, labels and the (a), (b) and (d) flags were written immutably into `FROZEN_SELECTION.json`
  (sha256 `190a8b62a4fe6d9b…`, commit `2e983d14`), before the FULL door was authorized (`6755fefa`) and opened once
  (05:15:41Z).
- Freezing first needed code amendment **A1** (`AMENDMENTS.md`): a defect fix that joins the finalists' per-lot
  development rows, which the sealed evidence does not keep, for ES2's entry years. It was found when `freeze-selection`
  stopped fail-fast, and it was fixed before the FULL door opened. It changed no rule, input or selection.
- The outcome joined every validation row to its finalist by (arm, id) and fails closed (`src/research-outcome/identityJoin.ts`).
- An independent Python reconciliation re-derived the same sets: 473/473 checks and 20/20 mutation cases
  (`OUTCOME_IDENTITY_RECONCILIATION.md`).

Nothing is adopted, merged, transmitted or deployed.
