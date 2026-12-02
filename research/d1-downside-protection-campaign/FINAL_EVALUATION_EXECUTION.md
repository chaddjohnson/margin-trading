# FINAL_EVALUATION_EXECUTION — Assignment 4 execution and reporting design (engineering / reporting only)

Status: **execution and reporting design for Assignment 4, written and committed BEFORE the formal validation opens FULL
and before any price, mark or outcome after 2024-12-31 is read.** It implements, without changing any decision-bearing
rule, `research/d1-downside-protection/FINAL_EVALUATION_PLAN.md` (sha256 `24aec9e7…`, frozen with the catalog),
`PROTOCOL_R2.md` §11 (sha256 `fe182493…`), `src/d1dp-campaign/validation.ts` and the user's Assignment 4 brief
(`research/d1-downside-protection/brief/ASSIGNMENT_04.md`, sha256 `8479e9da…`). Where it fixes a reporting convention that
the frozen documents leave open, it says so and the convention is fixed here **before** any later-window data are read.
Nothing here ranks, selects, re-labels, gates or promotes a catalog member or ablation; the catalog
(`FROZEN_CATALOG.json` `a0f39c76…`) is the authoritative subject set and is never edited.

## 1. Stage order (fail closed at every gate)

| # | Stage | Data | Evaluator | Record |
|---|---|---|---|---|
| S1 | engineering: tools and tests (this document's code), synthetic and development-door (D24) analogues only | ≤ 2024-12-31 | CPU `diagnostic` (tests) | commits |
| S2 | this design committed (the reporting freeze) | none | — | commit |
| S3 | FULL authorization: `tools/d1dp-campaign/authorize-full.ts` builds the exact `validation.ts` `FullAuthorization` schema, validates it with `fullAuthorizationErrors`, seals it with the campaign's `seal()` (0444 + `results/seals.jsonl`); committed and pushed | none | — | `results/doors/FULL-authorization.json` |
| S4 | the ONE formal validation: `$OFF validate` through `guarded-launch.sh` (unit `d1dpc-C24-validation`); `validation.ts` unchanged (code digest = the revision-2 freeze's `9fbde500…`) | FULL 2016-01-04 → 2026-10-30 (Priority 3's verified byte prefix; nothing after 2026-10-30 is read) | accepted GPU (official) | `results/validation/validation.json` sealed, committed, pushed, bundled — before any later data |
| S5 | the evaluation vintage: the latest common complete VGT/GDX session (append through `npm run datasets -- append` if safe), ONE pin for every subject, sealed + committed | canonical files (prefix facts only) | — | `results/final/vintage.json` |
| S6 | continuous full runs of every unique effective configuration (418 members + 840 ablation rows → 1,073 unique identities; each declared row kept with its alias) from 2016-01-04 to the pinned end | the pinned vintage door only | CPU `diagnostic` (report-only) | `results/final/runs-*.jsonl.gz` + sealed manifest |
| S7 | reconciliation of the continuous runs through 2026-10-30 with the sealed GPU validation centres; the canonical baseline (N/original) against its committed reference figures | records | — | `results/final/reconciliation.json` |
| S8 | the lot-45 episode diagnostic (report-only; FINAL_EVALUATION_PLAN.md §3; `schemas/lot45-episode.schema.json`) | from S6 outputs | — | `results/final/episode-lot45.json` |
| S9 | Strategy Lab research-only inspection (optional; §8) | — | — | docs |
| S10 | reports, handoff ZIPs (per stage and final), commit, push | — | — | `reports/A4/`, `ASSIGNMENT_04_REPORT.md` |

**Evaluators.** The formal validation is official and runs only on the accepted GPU evaluator (`openOfficialGpuSession` →
`GpuPool` → `EvalLab`, acceptance `9dbf0962…`). The GPU path has no door beyond FULL, and adding one would change pinned
acceptance files, so the post-validation full runs are a **non-official, report-only CPU replay**
(`GPU_POLICY_PURPOSE=diagnostic`, the canonical TypeScript engine `replay3`, the authoritative reference). They are never
official optimization evidence. Their consistency with the GPU path is shown by S7: the continuous CPU run's
2024-12-31 and 2026-10-30 boundary equities and its lots through 2026-10-30 against the sealed GPU validation centre of
every member. Any unexplained difference blocks a parity claim.

## 2. Windows and accounting (marked-equity boundary attribution; America/New_York session dates)

| Window | Interval | Attribution |
|---|---|---|
| development | 2016-01-04 → 2024-12-31 | E(2024-12-31 close) − 0 |
| validation (formal interval) | 2025-01-02 → 2026-10-30 | E(2026-10-30 close) − E(2024-12-31 close) |
| historical research run | 2016-01-04 → 2026-10-30 | E(2026-10-30 close) |
| post-validation (the user's final holdout; previously examined) | 2026-11-02 → pinned end | E(end) − E(2026-10-30 close) |
| all available history | 2016-01-04 → pinned end | E(end) |
| lot-45 episode (diagnostic window) | 2026-11-12 → 2026-11-20 (sessions inclusive) | E(2026-11-20 close) − E(2026-11-11 close) |

- E(T) is the marked net of the ONE continuous run at T: the realized net of every lot closed by T plus the open lot's
  marked P&L (shares × price − principal − accrued interest; no exit cost), i.e. the engine's period equity. No reset at
  2024-12-31, 2026-10-30, 2026-11-12, 2026-11-20 or any boundary; virtual and funded state, stops, pending armings,
  restrictions, interest and the open position carry through.
- A lot spanning a boundary is attributed by its marked change on each side (contribution of lot ℓ to window (a, b] =
  mark_ℓ(b) − mark_ℓ(a); mark_ℓ(T) = 0 before its entry, its marked P&L while open, its final net after its exit). The
  per-lot contributions of a window sum to the window's change (checked to the cent); per-book attribution sums them by
  book. This is the **period contribution**; the **lifetime net of lots entering / exiting** in a window is reported
  separately and labelled.
- Drawdowns per window: (i) conventional marked minute DD **reset** at the window start (the engine's strict tracker
  from the starting equity; for the whole run from 0); (ii) **continuous historical-peak** DD inside the window (the
  running peak carried from 2016-01-04); (iii) daily (session-close) DD reset; (iv) the risk-metrics path conventions
  (A1, `src/vg-l0-risk-metrics/metrics.ts`): marked and liquidation path DD, **banked-capital DD** (marked and
  liquidation; the window's starting banked R as the high-water start), realized DD. Cross-checks: the whole-run minute
  DD equals the engine's `dd`; the post-validation reset DD equals the engine's period DD at 2026-10-30; the validation
  reset DD equals the sealed GPU validation `sliceDd` (S7).
- Per window also: realized and unrealized change, boundary marks and the open lot at each boundary; entries, exits,
  carried-in, open at the end; wins / losses / win rate with its denominator (lots whose final exit is in the window);
  profit factor (Σ winning ÷ |Σ losing| lifetime nets of those lots; undefined without a loss); gross P&L (net + costs +
  interest of those lots); interest and friction of those lots; exposure (sessions with a funded lot at the close ÷ the
  window's sessions); mean holding days; funding decisions per book (total / granted / refused by reason); the worst
  funded D1 trade principal loss (marked and liquidation, lifetime of every D1 lot whose funded holding intersects the
  window; a lot crossing a window edge is flagged) and the worst realized D1 loss (lots exiting in the window); the same
  for any book (overall trade); per-year marked P&L (year-end closes) and booked net per book and exit year.
- **Recovery participation**: the frozen documents define no numeric metric, so none is invented. Reported
  descriptively: per D1 book, every losing funded exit and the book's next funded entry (time, days later, net), the
  RC 3 restriction's armings / releases / refused armings, and the frozen §9.4 per-book participation class
  (`participationOf`: disabled / unfunded / token / funded) of the full run.
- Unavailable quantities are `null` with the reason; nothing is estimated.

## 3. Ledgers (every funded position of every subject)

Per lot (the A1 analysis `lotRows` over the risk-metrics ledger of the same run, plus identities): subject id, lot id
(funding order), book, setup kind, virtual trade id, entry and exit instants (UTC and ET), raw and costed prices, shares,
principal, every fill (instant, raw, price, shares, principal, interest, proceeds, net, reason, partial), costs,
interest, final net, exit reason, **MAE**: the engine's canonical signed MAE (min of the lowest minute mark and the final
net), the floored adverse magnitude, % of funded principal and its instant; marked and liquidation principal loss and
realized loss (`tradeRisk`); open status at 2024-12-31, 2026-10-30, 2026-11-11, 2026-11-20 and the end; per-window
contributions. The marks are the engine's causal minute marks inside the funded holding only (no bar outside it, no
inferred OHLC order). Cost conventions: canonical MAE and the marked loss exclude the exit cost (the marked-net
convention), the liquidation loss includes it, the realized loss is the final net (costs and interest included).
Separately (never mixed with funded losses): every D1 virtual trade (setup id, kind, arming instant and price,
reference high, decision instant and price, entry / exit, virtual net), its funding outcome (granted / refused, reason,
occupant), the D1 setups (armed / filled / cancelled), and the RC 1–3 control events (decline-gate episodes and
refusals; restriction armings, releases and refused armings). A virtual loss is never a funded principal loss.

**Instrumentation.** The setup provenance (reference high, arming) exists on the engine's shadow book but is not copied
to the pooled trade record. The runner reads it by registering each shadow-book instance at its first
`beginSession` call (a pass-through wrapper; no argument or return value changes). Test T-CAP proves the
instrumented replay's record (net, signature, DD, periods, lots, funding) is identical to the uninstrumented one.

## 4. Subjects, aliases and ablation joins

Every catalog member (418, catalog order) and every ablation row (840, catalog order) is represented. Execution is
per unique effective identity (`cfgId` = `riskId3`) and exact executable serialization: 1,075 runs = 1,073 identities + 2
second serializations of one identity. Two identities (`rc3-44f7b77111200698`, `rc2-40e8bc45d33541c4`) have rows whose
configurations differ only by a GDX A3 early stop that the identity canonicalizes away as relationship-inert (the
catalog itself labels ablation 247 equal to member 186); both serializations are executed and must give identical
outcomes (checked; any difference is a blocker). Each declared row carries its identity, its kind
(control / candidate / ablation), its roles and origins (members) or `of` / `which` (ablations), and `executedAs` (the
shared run). Counts are verified against the catalog (418 / 840 / 656 unique ablation ids / 1 ablation equal to a
member). For each member with new mechanisms the table joins its per-mechanism-OFF ablations and its all-new-OFF
ablation (T0-equivalent) with the differences per window. Ablations are never ranked, selected or promoted.

## 5. The lot-45 episode (report-only; FINAL_EVALUATION_PLAN.md §3) — matching and attribution rules

**Reference.** N/original's funded D1·GDX lot in the continuous run on the pinned vintage whose entry instant is
2026-11-12 09:33 ET (identified by instant and book, never by lot number); verified against the committed figures
(entry raw $82.94, exit 2026-11-20 11:01 ET, protective stop, net −$16,225.15, MAE −16.23 %). If no such lot exists
in the run, the diagnostic stops and reports the discrepancy. Its virtual trade gives the reference setup: kind, setup
reference high H, arming instant A, decision instant D.

**Correspondence for a subject X** (D1·GDX only; matched by decision provenance and time):
1. *Same setup provenance*: X's D1·GDX setups whose reference high equals H to the cent and whose arming instant is
   no later than the episode end (2026-11-20 close) and no earlier than the instant of that high (the last GDX minute
   at or before A whose high equals H, located on the vintage data). For each such setup its virtual trades (decisions)
   and their funding are listed in time order.
2. The **corresponding opportunity** is the unique same-provenance virtual trade whose decision falls at or before the
   episode end and whose funded holding (if granted) or decision instant (if refused) intersects the window from the
   setup's arming to the episode end. Zero such trades → step 3. More than one → every one is listed, the earliest is
   reported as the primary row, and `ambiguous = true`.
3. Without a same-provenance trade: a funded D1·GDX lot of X whose holding intersects the episode window, or a refused
   D1·GDX decision inside it, is reported as a *time-only* correspondence (`matchedBy: decision-provenance-and-time` is
   NOT claimed; `ambiguous = true`, reason stated). Otherwise the state is: `restriction-blocked` (a decline-gate or
   RC 3 restriction refused a GDX arming inside the episode window or was active at its start), `armed-not-entered`
   (a same-provenance setup armed without a decision by the episode end), or `no-corresponding-trade` (no signal).
4. Opportunity states (schema enum): `entered` (granted and filled), `displaced` (refused: the slot was held by another
   book, occupant named), `rejected` (refused for another reason), `restriction-blocked`, `armed-not-entered`,
   `no-corresponding-trade`; `not-identified` only if the reference itself cannot be identified.

**Money.** For an entered corresponding lot: fill, entry / exit instants, the earliest actionable protective trigger
(the engine exits at the first actionable trigger of any active exit control, so this is the executed exit decision —
its control, signal minute and fill; the engine does not record other controls whose condition held at the same
minute, so coincident triggers are reported as unavailable, never inferred), the exit mechanism actually executed, MAE ($, %, instant), principal loss marked and
liquidation, realized net, interest and friction, open at the episode end (2026-11-20 close) and at the vintage end.
Never a hypothetical threshold fill; an unentered trade is never given a zero return as "the same trade" (money fields
`null`, "no comparable funded trade" and the reason).

**Outcome class** (vs N/original's lot 45 realized net N\*; tolerance $1): `unchanged` — same entry instant and the
matched lot's net within $1 of N\*; `reduced` — entered, net > N\* + $1 and < 0; `avoided` — no funded corresponding
lot, or the corresponding lot's net ≥ 0; `worsened` — entered with net < N\* − $1; `not-applicable` — the reference
itself is missing. The window figures (episode, post-validation, full) are always reported beside it: an avoided loss
that cost gains elsewhere is shown as such.

**Cause class.** `exit` — same entry instant, different exit; `altered-entry` — a different entry instant or no signal
(different D1 parameters); `restricted-entry` — restriction-blocked; `portfolio-path` — displaced or refused by the
pool; `not-attributable` — none of these can be established. **Mechanism attribution** (separate field) uses only the
frozen matched ablations: X versus its all-new-OFF ablation (T0-equivalent) on the episode's corresponding-opportunity
facts (state, entry, exit, net). If identical, the new mechanisms had no effect on the episode ("inactive / no effect");
if different, each per-mechanism-OFF ablation that reproduces the T0-equivalent's episode facts identifies that
mechanism as necessary; if none or several do, "joint / not attributable to a single mechanism". A member without new
mechanisms (T0, controls) has no ablation: its difference from N/original is labelled "existing parameters / path (no
new mechanism)". Matched ablation rows get the same treatment against their own parent where meaningful.

**Counts.** Over all declared rows (members and ablations separately): avoided, reduced, unchanged, worsened,
no-corresponding-trade, ambiguous; split by cause and by mechanism attribution. No aggregate money comparison mixes
funded and unfunded rows.

## 6. Reconciliation (S7) and integrity

- Per member: CPU E(2024-12-31), E(2026-10-30) and the validation interval change versus the sealed GPU validation row
  (`boundaryEquity`, `wholeNet`, `sliceNet`); the CPU validation reset DD versus `sliceDd`; the whole-run DD through
  2026-10-30 versus `wholeDd`; the lots through 2026-10-30 (entry, exit, net, MAE) versus the GPU detailed centre's
  lots (a lot open at the FULL end is compared by its mark: endpoint semantics). Tolerance: $0.01 (cent rounding).
- N/original: through 2026-10-30 versus the committed reference (net $482,700.73, DD $20,385.99, 44 lots) and through
  2026-11-25 versus (net $477,002.83, DD $25,794.56, 46 lots) when the vintage covers it (report-only, never a rerun of
  the validation).
- Money identities per subject: Σ lot nets = final net; dev + validation = historical; historical + post-validation =
  full; Σ per-lot window contributions = window change; Σ books = total.

## 7. Guards (tools, all fail closed)

- `authorize-full.ts`: refuses if the authorization exists, the brief is not committed with the named sha256, or the
  catalog / C24 selection are not sealed and committed.
- The storage guard admits `validate` only when the FULL authorization exists (job `C24-validation`, fixed 3 GiB).
- `final/vintage.ts pin`: refuses unless `results/validation/validation.json` is sealed and committed, and refuses a
  second pin.
- `final/door.ts`: the vintage door opens only with the sealed, committed validation record and vintage record, verifies
  both byte pins before parsing, and logs every opening in `results/final/access.jsonl`.
- The runner refuses without purpose `diagnostic`; it never opens FULL (the validation's GPU rows are read from the
  sealed record) and never writes into a sealed record.

## 8. Strategy Lab (S9)

The existing application (identical on this branch and `main`) evaluates only its own fixed catalog (default L0 and the
sealed RC 2 subject N/original) and imports only Growth / Study 8 phenotypes; it has no RC 3 replay and no read-only
import of externally computed ledgers. Adding either would broaden the engineering scope and touch the application, so
the frozen candidates are made inspectable through the research-only exports (CSV / JSON ledgers with identities, the
vintage, windows and evidence labels), and the limitation is documented with exact safe commands for an isolated
scratch instance showing the existing N/original reference. No application, service, state or `main` change.
