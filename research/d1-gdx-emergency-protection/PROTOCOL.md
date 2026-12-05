# PROTOCOL — N/original D1·GDX emergency principal-loss protection (exhaustive 4,239-row study)

Study `research/d1-gdx-emergency-protection/` (abbreviated D1GEP). Branch `research/d1-gdx-emergency-protection`, base
`main` `ef0014bc`. Authority: the user's brief `brief/BRIEF.md` (sha256 `e24dfec5d537bb0a2ef6629a6c7d1cbbe6df7183718af58563d996994559a91d`,
2026-12-02), which authorizes the whole assignment end to end (implementation, verification, the exhaustive
development grid, the development freeze, ONE formal validation of every logical row, the reserved later-data
evaluation, the ZIP handoffs, commit and push of this branch). The brief outranks this protocol (standard §0.4); this
protocol fixes every choice the brief leaves open **before any evaluation with the new policy switched on**.

Standard: `docs/research/OPTIMIZATION_STANDARD.md` 5.0.0 (sha256
`68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`, read in full 2026-12-02), adopted with scope `diagnostic`
(`STANDARD_ADOPTION.json`). Research date range R1. Reporting: written analysis, Markdown tables and machine-readable
files only (§7.7).

## 0. Classification, evidence category and what the study is not

- **No search, no selection, no adoption.** A fixed prespecified Cartesian grid (brief §5) of one new opt-in policy is
  overlaid on one fixed, informed incumbent phenotype (N/original). Every logical row is evaluated, nothing is promoted,
  qualified, tuned or deployed; N/original stays the reference whatever the results (brief §0, §7). The development
  ordering and Pareto set of §8 are **descriptive, report-only** orderings frozen before validation so that later data
  cannot change them; they are never a selection, qualification gate or recommendation.
- **Evaluation backend: non-official CPU, purpose `diagnostic`** (standard §9.1, §9.8, §9.11). Justification: (1) no
  official optimization exists in or depends on this study (brief §0: "not a new genetic optimization"; §11: no
  promotion); (2) the accepted GPU path (Phase 9 record `9ebb33ce…`, gb9) has no CUDA implementation of the new policy,
  and a port would need a new acceptance campaign on the single RTX 5090 that the running multi-security study occupies
  at 100 % (brief §1: no competing GPU jobs or acceptance campaigns); (3) precedent: the D1 downside-protection study's
  Assignment 1 screened 7,125 fixed-incumbent overlay configurations the same way (its AD3), which the user accepted
  as "a non-official development diagnostic" (that study's DECISION_REGISTER D1). Every result here is labelled
  "non-official CPU diagnostic"; none is, or may be presented as, official optimization evidence (brief §10).
- **Evidence categories** (standard §0.3, §1.13, §1.16). Development and formal-validation results: *formal historical
  research* (non-official CPU diagnostic). Everything after 2026-10-30 (2026-11-02 → the pinned final endpoint):
  *manual post-validation evaluation*, informational only; it never feeds back into rankings, rules or choices.
- **Prior exposure** (§1.6). 2016–2024 selected N/original (an informed incumbent, chosen with hindsight); 2020, 2022
  and 2025–2026 were examined by many studies; 2025-01-02 → 2026-10-30 is previously examined validation history, not
  an untouched holdout; November 2026 (lot 45, −$16,225.15) was examined by the user and motivated this study. The 7–10 %
  threshold grid, the release families and every value are the brief's, not derived from those outcomes.

## 1. The subject (immutable)

N/original = `rc1-f1a8b57cb02455c3`, Assignment 3 `C24/informed/GD.VB/R2#1 profit`, read only from
`research/vg-l0-full-joint/FROZEN_SELECTION.json` (sha256 `4080d4b1ca4db93296876f009307ce7cd055e1ab04f16133f7761c40a288f2d7`)
and checked by identity (`cfgId(canonicalCfg(cfg)) = rc1-f1a8b57cb02455c3`, cell GD1.VB0), never rebuilt from prose.
Verified effective configuration (2026-12-02):

| Book | Setting |
|---|---|
| D1·GDX grid | X 277, Y 2, trailing stop 61, hold 13 d, L 232, buffer 24, P 152, W 10 (tenths of a point / days / sessions) |
| D1·GDX controls | protective stop 159 tenths (15.9 %), next-session; hold adaptive 13 → 28 d once the post-entry high ≥ entry raw × 1.070 (latched); decline gate K 3, recovery 700 (70 %), 60 sessions |
| D1·VGT grid / controls | 237, 2, 73, 15 d, 70, 42, 103, 41; protective stop 120 (12.0 %), next-session; legacy hold; no gate |
| Growth·VGT | `134e40dc8739b464` (frozen); Growth·GDX OFF (`{ enabled: { 'G:GDX': false } }`) |
| Allocator | Priority 3's L0 pool (`src/vg-d1-growth-joint/pool.ts`): one exclusive $100,000 slot, no compounding, no preemption, D1 first then GDX before VGT at one instant, refusals never feed back into a book |
| Economics | 5 bps per executed side, no commission, 11 % simple interest on principal by calendar days ÷ 365 from the entry session's date, stop fill `stop` (level / gapped open), no stop slippage, fractional shares, price-only data, VGT 8:1 split 2026-04-21 forward-adjusted by the loader |
| Chronology | arming from the door's first session, accounting from the 2016-01-04 close (harmonized) |
| Engine path | RC 2 `runWithControls2` (Priority 3 books and pool, `recordOf`), the path of `npm run manual-eval` |

Nothing of this changes in any row. The only difference between a row and N/original is the new policy of §2 on the
D1·GDX book. D1·VGT and Growth·VGT run their unchanged code; their virtual books are identical in every row (books
never depend on funding), but their **funding** may change through the shared slot (reported as indirect effects).

Reconciliation anchors (verify, never select): development (2016-01-04 → 2024-12-31) net $388,031.02, strict marked DD
$19,459.83, 32 funded lots, worst funded D1 liquidation-basis principal loss $8,092.81; through 2026-10-30 net
$482,700.73, DD $20,385.99, 44 lots (checked only when that door opens); through 2026-12-01 net $477,002.83, DD
$25,794.56, 46 lots (only on the final door).

## 2. The policy (opt-in, research-only, D1·GDX only)

Implementation: `src/d1-gdx-emergency-protection/` extends — never edits — RC 1 (`src/d1-risk-controls/`), RC 2
(`src/d1-risk-controls-rc2/`), the frozen ShadowBook and ExitManager. With the policy OFF the row runs RC 2's own book
runner (`runD1BookRc2`) unchanged; the policy-ON book is a subclass whose every addition is inert when the policy is
OFF (proved by tests, §10).

### 2.1 Loss measure, trigger and resting level (E1)

For a D1·GDX position (virtual; a funded lot is the same trade at the same $100,000 notional) with raw entry fill e,
shares q = C ÷ (e × (1 + 5/10,000)) (the established entry-cost convention: the cost is inside the basis), principal
C = $100,000, accrued interest I(s) = C × 0.11 × (date(s) − entry date) ÷ 365 d (the engine's `interestOn`, constant
within a session), the liquidation-equivalent net at raw price P in session s is the engine's realized-net formula of a
sale at P:

    liq(P, s) = q × (P × (1 − costBps/10,000)) − C − I(s)        (the ShadowBook.close arithmetic, same operation order)

lossFraction = max(0, −liq/C). **Trigger (inclusive), frozen integer form:** `−liq(P, s) × 10,000 ≥ T_bps × C`, where
T_bps ∈ {700, 725, …, 1000} is the threshold in basis points (exact integers; no 0.1-point grid). No realized cumulative
P&L, no portfolio equity, no post-entry high, no rate of decline enters the measure.

**Resting level.** For each session s in which the stop is active, L_e(s) is the largest IEEE-754 double P with the
trigger true: P0 = (C + I(s) − T_bps × C ÷ 10,000) ÷ (q × (1 − costBps/10,000)), then moved by single ulps until
trigger(L_e) holds and trigger(next double above L_e) fails. Because every operation is monotone, a price P triggers iff
P ≤ L_e(s). The level is fixed at the fill for the entry session (I = 0) and recomputed at each later session start from
inputs known then (q, C, I(s), costBps); it never depends on any high or later price. A stop slippage stress (§9) is
applied to emergency fills exactly as RC 1 applies it to protective fills.

**Execution** (the existing stop-market model, RC 1 `protectiveTrigger` with level L_e): the session's opening print at
or below the level fills at the opening print (`emergency stop gap`); a later minute opening at or below it fills at
that open; a minute whose low reaches it fills at the level under the `stop` fill (the next minute's open under the
`next-open` stress). Gaps, halts and costs can make the realized loss larger than T; there is no loss cap.

### 2.2 Active period (E2) and the entry session (E3)

- Active from the actual fill through every session with calendar age a(s) = (date(s) − entry date) in days ≤ H(s),
  where H(s) is the incumbent's effective maximum losing hold read at the session start: 13 days, or 28 days once the
  adaptive latch has fired (post-entry high through the previous session ≥ e × 1.070; RC 1 `holdAt`, called first and
  idempotent within a session). The due session (a = H) is included; from a > H the stop is off and every original exit
  (including the 15.9 % stop) continues unchanged. A later high never extends protection retrospectively: H(s) is the
  value at session s. Because the stop rests and fills inside the session in which it triggers, an emergency order never
  carries past the horizon (recorded; tested).
- **Entry session:** active after the fill on observations demonstrably after it (RC 2 `entryDayTrigger`: the fill
  minute's low strictly below the fill price, then every later minute; a closing-print fill has nothing after it). The
  incumbent's protective stop keeps its next-session activation; nothing else changes on the entry session.

### 2.3 Precedence and ties (E4)

- Outside the entry session the session's single exit decision is RC 1's unchanged `RiskExitManager.evaluate` with the
  effective protective level max(L_p, L_e(s)) while the emergency stop is active (L_p = entry × (1 − 0.159)), L_p
  otherwise. Hence RC 1's precedence applies verbatim: an active trailing stop gapped through keeps the opening print;
  a gap through the effective level takes the opening print; a buffered sale carried from an earlier session fills at
  the opening trade first; the maximum hold (decided at the open, filling at bar k_H) wins unless the stop's trigger
  minute is strictly earlier; a trailing stop reached in an earlier-or-equal minute wins; a buffered loss signalled at
  minute k_S wins unless the stop is reached by k_S (or at the open of k_S + 1).
- **Tie policy (labelling):** the executed protective-type decision is an **emergency exit** only if the incumbent alone
  (level L_p) would not have produced the identical fill (same bar, instant and price) in that session. Otherwise the
  exit keeps the incumbent's label (`protective stop` / `protective stop gap`): the new mechanism added no earlier
  executable order, so it is not an emergency exit and arms nothing. Every session in which both levels are reached is
  logged as a competing trigger.
- One sale per position; no double sale; no same-bar look-ahead; a decision never fills at a price of an earlier
  instant. With the policy OFF nothing above is executed.

### 2.4 Restriction (families STABILITY, RECOVERY, AND, OR)

- **Arming:** only at an executed emergency exit (label `emergency stop` / `emergency stop gap`) of the D1·GDX book —
  virtual, funded or not (L0: funding never feeds back; unfunded activations are reported separately). Not at a
  trigger alone, never at another exit. NONE arms nothing.
- **Blocking:** while active, no D1·GDX arming takes place (the frozen entry machine is not called for the minute,
  exactly as the RC 1 decline gate refuses; the book is flat with no setup, order or continuation window — asserted).
  No pending setup or delayed signal can bypass it (none can exist after a losing exit; asserted). D1·VGT, Growth·VGT
  and the allocator are untouched. The incumbent decline gate keeps running and is evaluated independently; when both
  block, the refusal is counted as a restriction refusal (the gate's own counters count only minutes the gate alone
  blocks; counters never change state). The no-re-arm-in-exit-session rule still applies.
- **Episode low (strict, causal):** starts at the raw emergency fill price X. Observations: (a) in the exit session,
  minute lows of bars strictly after the fill bar, plus the fill bar's own low only when the fill was that bar's
  opening print (gap / minute open: every other trade of the bar is later); a low-triggered fill at the level excludes
  its bar (ambiguous order); (b) every minute low of later sessions; (c) each session's close (`sClose`: the closing
  print when present, else the last bar's close). A new low is strictly lower than the current low (an equal retest is
  not); the instant is recorded. Prices are the door's (split-adjusted) doubles, compared with `<` (no tick rounding).
- **Stability S:** at the exit session's close S = 0 (the exit session never counts). At each later session close:
  S = 0 if that session set a new low, else S + 1. A session without bars or a finite close (missing / incomplete)
  neither increments nor resets S and evaluates no release.
- **Recovery R:** at each completed session close after the exit session, with the running low through that close:
  recovery holds iff `close × 10,000 ≥ low × (10,000 + r_bps)` (frozen integer form of R = close ÷ low − 1 ≥ r).
- **Release** (evaluated at the same close, contemporaneously): STABILITY S ≥ n; RECOVERY recovery; AND both; OR
  either. A release at the close of session s makes the book eligible from session s + 1 (a fresh ordinary arming and
  rebound decision, every existing gate still applies; no catch-up fill). Once released the book stays released until
  another emergency exit. No forced expiry, no time-only release, no deeper-price release. A restriction still active
  at a door's end is recorded with its age (sessions since the exit) and tracked low.

### 2.5 Logs (per row, D1·GDX)

Per virtual trade: entry, the emergency level schedule (per session: date, age, H, level, active), the trigger (kind,
minute, price, loss fraction at the trigger price and at the fill) and every competing trigger, the executed exit.
Events: `emergency exit`, `restriction armed`, `new low` (instant, old/new low, S reset), `close` (S, R, release
condition values per family), `arming refused (restriction)` (per session: first minute, setup kind, close, minutes,
decline-gate state), `restriction released` (reason, close, low, S, R), `restriction open at end`, plus the incumbent
decline gate's own events.

## 3. Grid and identities (brief §5)

T_bps ∈ {700, 725, …, 1000} (13); n ∈ {1, …, 10} (10); r_bps ∈ {100, 150, …, 800} (15).

| Family | Rows | Logical id (stable, canonical) |
|---|---:|---|
| Baseline (policy OFF) | 1 | `BASE` |
| NONE | 13 | `E-T0800-NONE` |
| STABILITY | 130 | `E-T0800-STAB-n03` |
| RECOVERY | 195 | `E-T0800-REC-r0250` |
| AND | 1,950 | `E-T0800-AND-n03-r0250` |
| OR | 1,950 | `E-T0800-OR-n03-r0250` |
| **Total** | **4,239** | |

The effective identity is the canonical JSON of the active parameters only (`{family, tBps[, n][, rBps]}`), so inactive
parameters never alter it; the logical id is a function of it. **Every logical row is executed physically** (no
aliasing); behaviourally identical rows are grouped afterwards by a behaviour signature (sha256 of the funded ledger,
every D1·GDX virtual trade and every restriction event), never removed. Results are keyed by (logical id, code digest,
door pin, stage).

## 4. Windows, doors and guards

| Stage | Door | Sessions | Read barrier |
|---|---|---|---|
| Development (S2) | DEV: canonical files, access `development` (R1), end 2024-12-31 | 2016-01-04 → 2024-12-31 | only the bytes through 2024-12-31 are read; the prefix must equal the D24 pins (GDX 63,940,594 bytes `f78dbe2a…`, VGT 42,469,694 bytes `c144619f…`) or the run refuses |
| Formal validation (S4) | VAL: canonical files read as the verified byte prefix through 2026-10-30 (GDX 80,036,100 `77dba9b2…`, VGT 53,395,054 `2ee06310…`) | 2016-01-04 → 2026-10-30 continuous, boundary 2024-12-31 | refuses unless the sealed development freeze is committed and the validation authorization record exists and matches it |
| Final (S5) | FINAL: canonical files read as the verified byte prefix through the latest common complete session at pinning (vintage record written and committed before the first final read) | 2016-01-04 → that endpoint, boundaries 2024-12-31, 2026-10-30, 2026-11-11, 2026-11-20 | refuses unless the sealed validation record is committed |

- Canonical files are read in place, `/home/chad/projects/margin-trading/data/{GDX,VGT}/data.csv`, only through the
  established loader (`loadDatasetSessions`, bounded `maxBytes`), inside a bwrap sandbox that mounts that data
  directory and the live checkout read-only. No copy, no partition, no refresh, no append. A changed prefix (hash
  mismatch) fails closed. Every door opening is appended to `results/doors.jsonl`.
- Every evaluation is one continuous causal simulation from the first session to its door's end; boundaries only mark
  the equity, attribute windows and reset period drawdowns.

## 5. Execution and resources

- Runners in `tools/d1-gdx-emergency-protection/`, started as `node --no-maglev … src/gpu-backend/legacyRunner.ts
  d1gep-<stage> tools/d1-gdx-emergency-protection/<runner>.ts` with `GPU_POLICY_PURPOSE=diagnostic`, inside
  `systemd-run --user` units in the slice `d1gep.slice` (MemoryHigh 10G, MemoryMax 12G, MemorySwapMax 0, CPUWeight 20,
  Nice 19, IOWeight 20), at most 4 worker threads; no GPU. Storage guard: refuse to start or continue a stage when the
  filesystem has < 60 GiB free (the 40 GiB floor plus headroom for the running study).
- Outputs persist per row as they finish (JSONL, then gzip); a stage resumes by skipping rows already present with the
  same key; the final stage record is written once and sealed (0444, sha256 in `results/seals.jsonl`).

## 6. Metrics (all on the funded portfolio replay)

- Net (marked: realized + open lot at the window end), window P&L = marked-net change between boundary closes; strict
  marked minute DD (continuous and reset per window); liquidation-basis DD; banked-capital DD (marked and liquidation);
  realized DD; worst realized trade (all books, D1·GDX); per-trade principal loss marked and liquidation (risk-metrics
  `tradeRisk`, close/minute-close sampling: the lot's own minute closes and each session close), signed MAE (engine
  `worst`), its instant; the worst funded **D1·GDX liquidation-basis principal loss** (primary risk statistic).
  Sampling convention stated in every table: MAE / principal loss are minute-close and session-close sampled; an
  emergency trigger reads minute opens and lows and is reported separately (loss at trigger, loss at fill).
- Counts: funded lots per book, wins/losses, emergency exits (virtual, funded), competing triggers, restriction
  activations (funded / unfunded source), refused armings (sessions, minutes), releases by reason, restrictions open at
  the end, decline-gate episodes/blocks/refused minutes.
- Exposure, interest, costs, per-book booked net and per-window marked contribution.

## 7. Trade matching (every row, every window)

- **Virtual level, per book.** D1·VGT and Growth·VGT virtual trades are identical in every row (asserted). D1·GDX:
  an incumbent virtual trade v and a row's trade v′ correspond iff they come from the same setup provenance
  (setup kind, arming instant, reference high to the cent, anchor high). The pair is `identical` when decision, fill
  and exit (instant, raw price, reason) are equal, `changed exit` when decision and fill are equal and the exit
  differs, `altered entry` when the setup is the same but the decision or fill differs.
- **Without a same-setup trade** the incumbent trade is classified from the row's own logs: `prevented by new
  restriction` (the row refused an arming at that setup's arming instant because of the restriction — read from the
  refusal log, never inferred from timing), `prevented by decline gate` (refused by the incumbent gate, a path effect),
  `no qualifying setup` (the row's book was in a position, had an order or another setup at that instant, or the
  machine did not arm), `ambiguous` (anything not established by the logs). Row trades without an incumbent
  counterpart are `new` virtual trades.
- **Funded level.** An incumbent funded lot (book, virtual trade) is matched through its virtual correspondence: the
  corresponding row trade funded → paired (`identical` / `changed exit` / `altered entry`); corresponding but refused →
  `displaced by allocator occupancy` (occupant named); no corresponding trade → the virtual class above. Row funded lots
  with no incumbent funded counterpart → `newly funded` (the incumbent had the same virtual trade unfunded) or `new
  trade`. Lot ordinals are never a key. One-to-many effects are shown by window attribution (§8), never by re-pairing.
- **Harm** (incumbent profitable funded lots, baseline net > $0.01): paired → harm = max(0, baseline net − row net)
  (negatively affected iff harm > $0.01; a pair earning more is helped, still counted as changed); eliminated (no funded
  counterpart) → harm = its baseline net (foregone profit), not offset by unrelated profits. Ambiguous cases are
  counted apart with a lower bound (0) and an upper bound (full baseline net). Also reported: winners helped, prior
  losers improved / worsened, unchanged trades, newly funded lots, per book (direct D1·GDX vs indirect D1·VGT / Growth).
  Descriptive sensitivity columns: winners harmed by > $100, > $500, > $1,000; aggregate profit sacrifice > 1 % and
  > 5 % of the baseline window net (never gates).
- **Windows.** A lot straddling a boundary contributes its marked change inside each window (boundary marks); the open
  lot at a door end is marked there. Σ per-lot window contributions = the window's marked-net change (checked).

## 8. Development reporting (S2–S3; frozen before validation)

- **Lexicographic development ordering** (descriptive): (1) min count of negatively affected or eliminated incumbent
  profitable funded trades; (2) min aggregate harm to them ($, cents); (3) min worst funded D1·GDX liquidation-basis
  principal loss (cents); (4) max portfolio net (cents); (5) min count of changed incumbent funded trades (anything but
  `identical`); then the logical id for display only. Rows equal on (1)–(5) share a dense rank and a tie-group label;
  behaviour-identical rows (same signature) are listed as one behaviour group.
- **Pareto set** (non-dominated, all ties kept) over: min # negatively affected incumbent winners, min $ harm to them,
  min # eliminated incumbent winners, min worst funded D1·GDX liquidation-basis principal loss, max net.
- **Exact subsets:** zero negatively affected winners; zero eliminated winners; zero changed incumbent trades; per
  family; every exact-8 % row (T_bps 800) and the 8 % NONE control highlighted.
- **Support / insufficiency labels.** Per row: `inert` (no emergency exit), `exit-only` (emergency exits, no refused
  arming), `restriction-active` (≥ 1 refused arming). Per (family, T): the number of independent informative episodes —
  emergency exits (merged when within 20 sessions of the previous one) after which at least one row of the family at that
  T refused a fresh arming — and the number of distinct behaviours across its release parameters; release parameters
  are **underdetermined** when that number of episodes is < 3 or all settings behave identically. No row is ever labelled
  reliable or optimal.
- **Local sensitivity (report-only):** for every row, its grid neighbours (±25 bps T; ±1 n; ±50 bps r; and joint
  ±1-step cells within the family), with the actual neighbour count (truncation at the grid edge disclosed), the number
  of behaviour-identical neighbours, and min / median / max neighbour net, worst D1·GDX loss and harm count.
- **Paired comparisons (report-only):** each restricted row versus the NONE row at the same T, and AND vs OR vs
  STABILITY vs RECOVERY at the same (T, n, r): Δ net, Δ worst D1·GDX loss, Δ harm, Δ episode contribution.
- **Emergency episodes (report-only).** A row's virtual emergency exits are clustered (a new episode when > 20 sessions
  after the previous emergency exit). Window of an episode: from the first stopped trade's entry instant to the close of
  the 20th session after its last emergency exit (clipped to the door end). Reported per episode and summed: the
  row's D1·GDX funded marked contribution in the window, the incumbent's over the same window, their difference
  (cumulative episode loss avoided, signed), the initial stopped trade's funded net versus the incumbent's same-setup
  trade (initial trade loss avoided), re-entries and their nets, refused armings and post-release entries. Net signed
  contributions are kept apart from sums of losing trades.

## 9. Development execution stresses (report-only, predeclared)

On DEV, for BASE and every T_bps = 800 row (327 rows): (a) stop fill `next-open`; (b) 20 bps stop slippage on
emergency, protective and trailing fills; (c) 10 bps per side; (d) 20 bps per side; (e) 14 % interest. The emergency
level uses the stressed cost and rate (it is the liquidation formula of that run). Each stressed row is compared with
BASE under the same stress. Never a gate or ranking input.

## 10. Engineering gates (before S2; sealed `results/engineering/gates.json`)

Synthetic known-answer tests and D24 checks (brief §10): disabled policy byte-identical to RC 2 (books, logs, keys,
pool, record, ledger, risk) and N/original's development anchors to the cent; determinism of repeated execution;
instrumentation neutrality; level/threshold arithmetic and boundaries; fills, gaps, missing minutes, early closes,
entry day, horizon boundaries (age H, H + 1, latch), precedence and ties; restriction state machine (stability, recovery,
equal retest, exit-session exclusion, incomplete sessions, AND/OR contemporaneity, no expiry, release without entry,
decline gate preserved, repeated episodes, open at the end); book independence and pool effects; grid count and
identities; door guards (later-byte refusal, freeze / authorization / seal requirements, wrong hash, tampering,
incomplete endpoint, no shared write) and causal prefix equality; matcher and accounting identities. The engineering
pilot reads only synthetic fixtures and the DEV door; its D24 checks report pass / fail and accounting identities, and
the code digest of `src/d1-gdx-emergency-protection/` + the runners is frozen in the gates record before S2.

## 11. Stage order and freezes

1. S1 engineering (this protocol committed first). 2. S2 development grid (4,239 rows) + §9 stresses + §8 reports.
3. S3 **development freeze**: the complete catalog of 4,239 rows with parameters, development results, ordering, tie and
behaviour groups, Pareto set, labels and every comparator — sealed and committed; nothing is added, removed, promoted or
tuned afterwards. 4. S4 validation authorization record (citing brief §0 / §6, bound to the freeze's sha256), sealed
and committed; ONE validation run of every row on VAL; sealed and committed before any later byte is read. 5. S5 vintage
pin (latest common complete session, no refresh), committed; full continuous runs of every row on FINAL; reconciliation
of the development and validation prefixes; the lot-45 episode; all descriptive tables. 6. S6 reports, ZIPs, push.

## 12. The lot-45 episode (S5 only; rules frozen here)

- **Reference:** N/original's funded D1·GDX lot in the FINAL run whose entry instant is 2026-11-12 09:33 ET (by instant
  and book, never lot number), verified against entry raw $82.94, exit 2026-11-20 11:01 ET at ≈ $69.75254 (protective
  stop), net −$16,225.15. Its virtual trade gives the reference setup (kind, reference high H — the prior campaign
  reported H = $117.175 set 2026-03-02 — arming instant, decision instant). If it cannot be identified, the episode
  analysis stops and reports the discrepancy.
- **Correspondence** (the prior campaign's predeclared rule, `research/d1-downside-protection-campaign/FINAL_EVALUATION_EXECUTION.md`
  §5 on `research/d1-downside-protection` `fca4382a`): a row's D1·GDX virtual trades from a setup with reference high H
  to the cent armed no later than the episode end; the corresponding opportunity is the earliest such trade whose
  decision falls at or before the episode end and whose funded holding or decision intersects [setup arming, episode
  end]; more than one → all listed, the earliest reported, `ambiguous`; none → `time-only` correspondence (ambiguous)
  if a funded D1·GDX lot or refused decision falls inside the window, else `restriction-blocked` (the new restriction
  or the decline gate refused a GDX arming inside the window or was active at its start), `armed-not-entered`, or
  `no-corresponding-trade`. States: entered / displaced / restriction-blocked / armed-not-entered /
  no-corresponding-trade.
- **Episode window:** fixed, 2026-11-11 close → 2026-11-20 close (identical for every row), plus the continuous
  post-validation window 2026-10-30 close → final endpoint, and the pre-episode comparison through the 2026-11-11 close.
  No other follow-up window is used.
- **Per row:** entered or not and the entry (instant, price, principal); emergency trigger / fill / loss at trigger /
  realized loss / marked MAE / liquidation principal loss versus the reference (initial trade loss avoided, `null` when
  not entered — never a fictitious $0 trade); every D1·GDX funded lot and virtual trade in the window, restrictions
  armed (funded / virtual source), refused armings, releases, later losses; the window's D1·GDX marked contribution and
  the continuous post-validation contribution (cumulative episode loss avoided); whether an avoided initial loss was
  given back by re-entries, versus the same-T NONE row; the other books, portfolio net, DD and recovery participation.
  Outcome classes as the prior rule (tolerance $1): unchanged / reduced / avoided / worsened.
- **Descriptive intersections** with full denominators: (a) reduces the corresponding trade loss, (b) reduces the
  cumulative D1·GDX episode loss, (c) both, (d) harms no prior profitable trade (through 2026-10-30), (e) (a)–(d) with
  development and full-history net ≥ 95 % of N/original's (a reporting threshold, never a gate); each for all rows and
  the T_bps 800 subset. Never a selection.

## 13. Deliverables

As brief §11: README, this protocol, adoption / authorization / freeze manifests, BASELINE_AND_MECHANISM_SPEC,
ISOLATION_AND_RESOURCES, VERIFICATION, RUN_COMMANDS, development / validation / final reports, LIMITATIONS_AND_CONCLUSION,
AMENDMENTS; `all-configurations.csv` and `.jsonl` (exactly 4,239 rows, explicit null reasons, signed P&L apart from loss
magnitudes); per-row ledgers, matching, events and window attribution (gzip JSONL) with a manifest and an expansion
command; stage ZIPs and a final consolidated ZIP in `~/Downloads/` with SHA-256 manifests, integrity-tested.

## 14. Amendments and failures

Append-only `AMENDMENTS.md` (ID, UTC time, change, reason, results existing, effect). Failed runs, tests and records are
kept. A rule is never changed in response to its validation or later-data performance. An engineering defect found after
S2 began is fixed only by an amendment that discloses which rows ran under the defect and reruns every affected stage
completely.
