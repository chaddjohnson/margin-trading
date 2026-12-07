# MSD1-A04C 1.0.0 — protocol: chronological failure diagnosis and causal pooled selection (non-official diagnostic)

Study `research/multi-security-d1-pool` (branch `research/multi-security-d1-pool`), assignment 04C. Brief:
`brief/BRIEF.md` (sha256 `3c7b75afcf7ead319cd9d677b83087f76f7735c97f548cc58334d4d6a891ce6a`, 178 lines + a final line
without newline, read in full to "Complete A04C only, hand off the verified evidence, and stop."). **Adoption:**
optimization standard version 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`
(`docs/research/OPTIMIZATION_STANDARD.md`, read in full 2026-12-07T11:54Z), scope `diagnostic`, evaluation backend
non-official CPU (`STANDARD_ADOPTION.json`; departures DP1 risk caps, DP2 door-file data pins). This protocol and
`MANIFEST.json` are committed and sealed by `results/protocol-freeze.json` **before any new scored comparison** (brief §1,
§7). Amendments are append-only in `AMENDMENTS.md`; nothing is revised because a result is unattractive.

## 0. Status of this exercise (stated before any new result)

- **Retrospective method development, not preregistration of an unseen experiment.** Every development fold (C19 → 2020–21,
  C21 → 2022–23, C23 → 2024) has been inspected historically by A01–A04B. Known before this freeze: A01 0 of 7 symbols
  chronologically supported (only DE's plain-D1 D-A path supported, report-only); A03 0 of 112 pool chains supported,
  chained DD $42,965 at best, the 2020–21 slice the main failure (median reset DD $58.9k); A04 fixed common caps 9–19 of
  112 supported (34 distinct pools, 16 COPX-free; VGT pools only at N ≥ 30 days); A04B all 24 reference chains above
  $40,000 in at least one slice under every execution scenario; A02's descriptive root causes (2020 concentration, cell
  instability, sparse slices, neighbourhood non-transfer). The selector arms below were fixed from the brief's suggested
  arms and from what the archive contains (§5), not from comparing their slice outcomes, which no one has computed; but
  the brief and this protocol were written knowing the historical chain results above. No result of A04C is an untouched
  out-of-sample test.
- **Evidence category:** formal historical research on the development window 2016-01-04 → 2024-12-31 (standard §1.16),
  **non-official CPU diagnostic** (`GPU_POLICY_PURPOSE=diagnostic`): canonical fixed-configuration replays on the
  authoritative TypeScript engine (`src/d1-pools/evaluate.ts`), never official optimization, qualification or selection
  evidence. 0 new official GPU evaluations; **no search**, no new phenotype, no parameter tuning, no new engine
  functionality. Nothing is deployment-qualified.
- **Owner decisions (brief §0), binding here:** COPX is excluded from every new configuration (denylisted, refused before
  any data access, even on the CPU or as a reference; historical COPX records are only read for the baseline counts with
  their provenance); A04E is cancelled (canonical fills and friction only; A04B's research adapter is never imported); no
  cooldown logic; no discovery; no A04D, SD01–SD05, A05 or later work.

## 1. Questions and predeclared hypotheses (each may fail; a null is a result)

1. **Baselines.** Reproduce read-only from sealed records: A03 0/112; A04 9–19/112 per common cap, 34 distinct, 16
   COPX-free; A04B 24 reference chains (12 COPX-free) above $40,000 in a slice. Reconstruct the **56 COPX-free** pool
   chains under A03 OFF and A04's ten common caps from the sealed A04 S2-CH records (no excluded pool is run).
2. **Failure mechanisms (§7).** H1: the chain failures are dominated by a few market-wide episodes (above all
   February–March 2020) observed repeatedly across pools through the same funded lots; H2: lots adopted at a boundary
   (open in the new phenotype's training replay) and the governance chain's accounting contribute materially; H3: the
   fold selections are unstable across cutoffs and the training-equivalent alternatives disperse widely on the next slice
   (selection among near-equivalents); H4: fixed caps reduce marked risk mainly through VGT capital release, at a cost.
3. **Causal selection (§8).** H5: a prior-only pooled training gate alone (S0G) changes support; H6: a prior-only pooled
   ranking of an archive-derived bank (S1) supports more chains than the legacy S0; H7: the simpler plain-D1 family (S2);
   H8: a time-consistency (maximin annual net) rule (S3); H9: a prior-only common-cap choice (S4); H10: a prior-only
   topology choice across the 56 pools (U). Every arm is compared with S0 on matched pools and folds.

## 2. Universe, pools and guards

- **Active universe: DE, DIS, GDX, ITB, IYT, VGT. COPX denylisted.** A real pool has **1–5 distinct eligible books** at
  every layer (CPU diagnostics included). `src/multi-security-d1-pool-a04c/doors.ts admitSymbolsA04C` refuses zero, six or
  more, duplicates, unknown tickers and COPX **before any byte is read**; every door opening and every configuration build
  passes through it. The six eligible tickers are an inventory, never a six-book pool.
- **Pools:** the 56 subsets of 2–5 active books (15 pairs, 20 triples, 15 quadruples, 6 quintuples), canonical lexical book
  and tie order (A03's); categories: neither VGT nor GDX 11, VGT only 15, GDX only 15, both 15. One-book runs only in the
  near-equivalent diagnostic N10 (§7.4). The 3-role enumeration count (135 + 540 + 1,215 + 1,458 = 3,348 per cutoff) is an
  enumeration check only (MANIFEST.json); it is not run.
- Historical A01–A04B manifests, counts (112 pools) and records are never edited; A04C keeps its own manifest.

## 3. Economics, risk and labels (unchanged)

- One funded slot, fixed $100,000 non-compounding principal, 11 % simple interest (calendar days ÷ 365), 5 bps per
  executed side inside the fill prices, fractional shares, harmonized D1 arming from 2016-01-04, options `{}` (no funding
  start except the flat-boundary diagnostic F, §7.3), the accepted allocator (decision-time grant; decisions before
  same-instant exits; lexical ties; refused books stay virtual; no shadow funding), emergency OFF, the D1/RC 2 controls of
  each frozen phenotype, A04's optional common unconditional cap where an arm says so.
- Risk metrics: the canonical definitions (`src/vg-l0-risk-metrics`): marked DD (strict, every regular-session minute close
  while held and every session close), principal loss and banked-capital DD on the **liquidation** basis (marked twins
  report-only); policy `re-40-25-25@1.0.0` ($40,000 / $25,000 / $25,000); $35,000 marked DD secondary.
- **The legacy chain label (unchanged; A01 §11, A03 `chainOf`, `src/vg-l0-n-successor/sequential.ts chain`):** each fold's
  row is the configuration's own continuous run from 2016-01-04 on the next door, its path taken from the cutoff close;
  5 bps of $100,000 per open lot closed or adopted at a switch; the chained marked DD over every exactly observed mark;
  **supported iff every fold has a configuration, the chained net > 0 and the chained marked DD ≤ $40,000.** A fold without a
  configuration is flat (it closes the previous lots) and makes the chain **incomplete** (never supported).
- **Reported beside it, never instead of it:** (a) the **three-cap chain diagnostic** — legacy-supported and, in every
  slice, the principal loss (liquidation) of every lot alive in the slice ≤ $25,000 and the slice-reset banked DD
  (liquidation; the canonical `bankedDrawdown` windowed at the cutoff close) ≤ $25,000; (b) the $35,000 flag (chained marked
  DD ≤ $35,000); (c) the **cash-inclusive** chain of an arm with abstentions (abstained folds flat; net and DD by the same
  `chain`), reported as a separate outcome with its abstention count, never as legacy support; (d) slice nets, slice reset
  DDs and the whole-run envelopes, never summed as drawdowns. The **proposed stronger prospective criterion for A05** (§9)
  is report-only and labelled.

## 4. Data and doors

- A01's verified byte-prefix door files `research/multi-security-d1-pool/cache/doors/<SYM>-<D>.csv` (`data/DOOR_PINS.json`;
  size, sha256 and last row checked before parsing; canonical session grouping; IYT 4-for-1 on 2024-03-07 the only split):
  **D19** (through 2019-12-31) = C19's training door; **D21** = C21's training door and C19's outer door; **D23** = C23's
  training door and C21's outer door; **D24** (through 2024-12-31) = C23's outer door only. **No selection input of any
  arm comes from an outer door**; every training figure comes from a replay on the cutoff's own door, which physically ends
  at the cutoff close (2019-12-31, 2021-12-31, 2023-12-29). Every opening is logged in `results/doors.jsonl`.
- **The validation window 2025-01-01 → 2026-10-23 stays sealed** (no FULL door, no read of `data/<SYM>/data.csv` rows, no
  parse of a timestamp after 2024-12-31). The full `npm test` (which reads held-out rows through vintage tests) is not run;
  the targeted tests are listed in VERIFY.md. A03's two disclosed held-out timestamp reads remain history; no pristine
  holdout is claimed.
- Archived inputs read-only (sha256 recorded in MANIFEST.json): A01 `results/selection/<cut>/<SYM>.json`,
  `results/qualification/<cut>/<SYM>-{broad,refine}.json` (verified against the selection record's sha256 list),
  `results/slices/<cut>/<SYM>.json`; A03 `results/S5-CH/*`, `results/chronology/chronology.json`; A04 `results/S2-CH/*`,
  `results/chronology/chronology.json`; A04B `analysis/folds.csv`.

## 5. The archive and the candidate bank (audited, PROTOCOL-time facts)

- A01 sealed, for every cutoff C19/C21/C23 and active symbol: the population-D qualification evidence of ~450–560
  members (~440–530 qualified; centre net, annual marked nets, envelope, selection and confirmation families, stresses,
  open lot at the cutoff — all **standalone, on the cutoff's own door**), and the then-selected role holders
  (robust-profit = the fold primary, actual-profit, balanced, lower-drawdown; the plain-D1 population D-A's robust-profit)
  with their cfgs. **No pooled training score exists in the archive** for C19/C21/C23 (A03/A04 evaluated pools only at
  C24 on D24, and fold configurations only on the next door); standalone scores are never reused as pooled scores.
- **Pooled training scores are therefore computed here** by canonical CPU replays of a small fixed bank on the training
  door (stage T): per pool and cutoff, the five uniform-role configurations (§8.3) and the fold primaries under A04's ten
  common caps (§8.6), plus the S3 configuration — no parameter search, no perturbation, no new phenotype. The full 3-role
  enumeration (3,348 configurations per cutoff, 10,044 in all) does not fit the 5,000-replay bound together with the
  other arms; the uniform-role bank is the deterministic, prior-only reduction fixed here before any score (it keeps every
  role and every pool; it omits the mixed-role combinations, reported as an omitted cell).
- No nested inner search exists (A01 ran no search at earlier inner cutoffs). Inner checks are therefore in-sample
  sub-period statistics of the training replay (annual marked nets; §8.5), labelled as such; a genuine inner fold (the
  procedure's own result on an earlier slice, known at the later cutoff) is described in CAUSAL_SELECTION_DESIGN.md.

## 6. Stage B0 — baseline identity (gate; before any training or outer score)

- **B0-S0:** every one of the 168 COPX-free S0 fold runs (56 pools × C19/C21/C23: the then-selected fold primaries, cap
  OFF) replayed on its outer door; required equal to the sealed records **exactly**: the configuration id, A03's chain row
  (boundary equity, slice net, slice DD, every session close, every lot row), the whole-run net and four envelope values
  (A03 S5-CH), and the canonical detail-record hash (A04 S2-CH OFF `figures.detailHash`, bit-exact `canonHash`).
- **B0-CAP:** 30 capped fold runs from A04 S2-CH (each of the ten common caps × each cutoff, pool index (7·j + 19·c) mod 56
  in the size-then-lexical order of the 56 pools, j the cap index 0–9, c the cutoff index 0–2): the same equalities.
- Any mismatch **stops** every later stage (preserve the failed record; resolve only by a recorded amendment without
  weakening the identity check).

## 7. Diagnosis (brief §3; factual audit separated from new diagnostics)

1. **Factual audit (sealed records only, no replay):** the baseline counts (§1.1); the 56 COPX-free chains under OFF and
   the ten caps with denominators, support, risk-cap breaches (chained marked DD, the $35k flag, slice-lot worst marked
   principal loss, the fold runs' whole-run envelopes 2016 → slice end, labelled), profitable chains, medians, best/worst;
   the cap-versus-OFF lot comparisons (A04 S2-CH lot rows: lots that disappear or change, replacement funded lots,
   marked/banked/net changes, VGT concentration, hold durations, occupancy, net per occupied session, cap exits and
   re-entries); the parameter/role instability across C19/C21/C23/C24 (A01 cfgs: cells, structure, activation, numeric
   genes normalized to their boxes; training evidence; standalone next-slice neighbourhoods); A03/A04B's tie-order and
   execution sensitivities (cited with provenance, no new run).
2. **Trade-level and drawdown attribution (B0-S0 replays):** per fold and pool the slice DD peak/trough/recovery, the
   first instant the reset DD exceeds $40,000 and the lot then held, the trough lot (book, entry, exit, reason, net,
   MAE, carried or new), the funded lots of the slice (entry decision and price, exit, reason, net, MAE, interest, costs,
   duration), refusals by occupant, the virtual books' slice trades (labelled proxy; never added to pool P&L). Episodes are
   **grouped** by the same funded lot (book, entry) across pools and by market episode, never counted as independent.
3. **Chain and boundary audit:** the chain's switch accounting from source; the lots adopted at each boundary (open in
   the new configuration's own run at the cutoff close) and their slice P&L; the cross-boundary drawdown terms; and the
   **flat-boundary diagnostic F** (168 replays): S0's fold configurations on the outer door with the existing canonical
   option `fundFrom` = the slice's first session (the books' virtual state still runs from 2016-01-04; no lot is funded
   before the slice), chained by the same `chain` (open lots of the previous slice closed at 5 bps each). F is a
   separately reported accounting diagnostic, never the legacy label and never a selection.
4. **Near-equivalent dispersion N10 (180 one-book replays):** for each cutoff and active symbol, the first ten qualified
   members of A01's own robust ordering (THE selection ordering; distinct funded-lot signatures) replayed one-book on the
   outer door: the dispersion of their slice net and slice DD against their training selection robust nets (descriptive;
   the primary's row must equal A01's sealed slice record — an identity check).

## 8. Causal selectors (frozen; every input from the cutoff's training door or A01's sealed training records)

### 8.1 The pooled training gate G_T

On the configuration's replay on the **training door** (continuous from 2016-01-04 to the cutoff close; lots open at the
close marked, canonically): training net > 0; training marked DD ≤ $40,000; training principal loss (liquidation) ≤
$25,000; training banked DD (liquidation) ≤ $25,000; every member book funded at least once (A03's Q1, Q2 and Q6 analogues
on the centre; **nominal** — no neighbourhood exists for pools at these cutoffs, so no arm is called robust).

### 8.2 Arms

| Arm | Configuration per pool and cutoff | Gate | Bank / score | Ties | No eligible candidate |
|---|---|---|---|---|---|
| **S0** legacy | every member's fold primary (A01 robust-profit), cap OFF | none | — | — | (always present) |
| **S0G** | S0's configuration | G_T | — | — | abstain (flat) |
| **S1** pooled role ranking | the best of the ≤ 5 uniform-role configurations (§8.3) | G_T | training net | lower training banked DD (liq.), lower marked DD, lower principal loss (liq.), the role order robust-profit, actual-profit, balanced, lower-drawdown, D-A robust-profit, then id | abstain |
| **S2** simpler family | every member's D-A primary (plain D1, family A0: no optional RC 1/RC 2 control, no decline gate) | G_T | — | — | unavailable holder or gate failure → abstain |
| **S3** time consistency | every member's maximin pick (§8.5) | G_T | — | — | abstain |
| **S4** prior-only common cap | the fold primaries under the best cap N ∈ {OFF, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180} | G_T | training net | lower banked DD, marked DD, principal loss, then OFF, then the longer cap | abstain |
| **U** topology selection | ONE configuration per cutoff over all 56 pools × (S1's bank ∪ S4's bank) | G_T | training net | lower banked DD, marked DD, principal loss, fewer books, pool key, bank order | abstain |

- **Fixed across folds:** the bank definitions, gate, score and ties. Every arm uses canonical fills, the lexical tie order,
  emergency OFF. A configuration identical to another (same `dp1-` id) is replayed once and shared.
- **Ungated variants** (S2, S3: the same configuration without G_T) are reported as sensitivity, never as the arm.
- **Multiplicity (reported):** S1 chooses among ≤ 5, S4 among 11, U among ≤ 56 × 15 per cutoff; seven arms in all; the
  number of distinct configurations evaluated is counted per stage. No arm, score, threshold or bank is tuned after any
  outer result exists.

### 8.3 S1's bank (uniform roles)

For role R ∈ {robust-profit, actual-profit, balanced, lower-drawdown, D-A robust-profit}: every member takes **its own**
then-selected holder of R at the cutoff (A01's sealed selection record). A missing holder makes that bank entry
unavailable (counted). The robust-profit entry is S0's configuration.

### 8.4 S2

The D-A primary is A01's sealed report-only selection of the plain-D1 sub-population at each cutoff (the robust-profit rule
inside D-A). It is a predeclared restricted family, not a simplicity score; a simpler phenotype is not assumed safer.

### 8.5 S3 (time consistency; standalone prior-only evidence, pooled gate)

Per member symbol, over A01's **qualified** population-D members at the cutoff (the sealed qualification evidence; the
broad then the refine record, first occurrence of each label): rank by the **minimum annual marked net over the complete
training years** (2016 … 2019 / 2021 / 2023; the record's `centre.years`; a year without a profitable result scores ≤ 0, so
the rule penalizes weak sub-periods, concentration in one year and sparse trading with one transparent statistic and no
weight); ties: higher selection robust net, lower centre banked DD (liq.), lower centre DD, lower principal loss (liq.), id,
label. The pooled configuration of the members' picks then passes G_T or abstains. The annual nets are in-sample
sub-periods of the window the member was searched on, not an inner out-of-sample test.

### 8.6 S4's bank

The fold primaries (S0's members) with A04's common cap N on every book (`cap.books[b] = { mode: 'on', days: N }`),
N ∈ A04's frozen grid; OFF = S0's configuration. The cap grid is A04's (frozen before A04's results); its outer runs equal
A04's sealed S2-CH arms (checked in B0-CAP on a sample and by id for every selection).

### 8.7 Order and sealing (no look-ahead)

T (all training replays of a cutoff) → sealed `results/T/<cut>.json` → `select` (no evaluation; sealed
`results/selection/<cut>.json` and `selection-<cut>.csv` with the cutoff, the training door and its last session, the
chosen id and members, the score, the gate reasons, the protocol/policy hash and the reason) → **committed** → O (outer
replays of the selected configurations) → `chain` (sealed). The selector code reads only T records (it refuses any record
whose door is not the cutoff's training door). A test mutates the data after the cutoff and shows that the training
metrics and the selections do not change (§10).

## 9. Evaluation and reporting

- Per arm, pool and fold: the prior-only score and gate, the selected configuration (members, roles/picks, cap), the
  candidate count, abstention, slice net, slice reset marked DD, slice banked DD and principal loss (liquidation), lots,
  MAE, annual marked and realized nets, profit concentration (largest lot share), occupancy, mean/max hold, net per
  occupied session, costs and interest; per chain the legacy verdict, the three-cap diagnostic, the $35k flag, the
  cash-inclusive figures; stratified by category, size and security; matched changes versus S0 (pool by pool).
- **Proposed A05 criterion (report-only, retrospective; never a qualification here):** a complete chain whose every fold
  configuration passed G_T on its training door, chained net > 0, chained marked DD ≤ $40,000 and, in every slice,
  principal loss (liq.) ≤ $25,000 and reset banked DD (liq.) ≤ $25,000.
- **Uncertainty:** three slices of one path; 56 pools share books, lots and episodes (pools are not independent); seven
  arms (multiplicity). Counts with exact denominators and matched pool-by-pool changes are reported; no confidence interval
  treats pools or overlapping lots as independent. Per-book booked P&L is reported; leave-one-out effects are not replayed.
- Reporting: written analysis, Markdown tables, CSV/JSON (standard §7.7; no visuals).

## 10. Tests (before the freeze; `src/multi-security-d1-pool-a04c/tests/a04c.test.ts`)

Admission (COPX, 0, 6, 7, duplicates, unknown refused before any door read; no door-log line written); the 56-pool
enumeration and counts; the bank (role holders, D-A, S3 ordering and ties, missing holders); the selectors on synthetic
training metrics (gate, ties, missing, empty → abstain, U across pools); the chain with abstention (flat fold, switch
charges); the replay layer's identity with a sealed fold row and detail hash; the **future-data mutation test** (a D21
pool door with every price after 2019-12-31 altered: the pre-boundary metrics equal the D19 training replay and the
selection is unchanged); the training-door guard of the selector.

## 11. Run matrix, budget and stop conditions

| Stage | Content | Replays (upper bound) |
|---|---|---:|
| P | pre-freeze pilot (identity and timing; no selector scored) | 18 (done) |
| B0 | B0-S0 168 + B0-CAP 30 | 198 |
| T | training replays: ≤ 5 role + 10 cap + 1 S3 configurations per pool and cutoff, deduplicated | ≤ 2,688 |
| O | outer replays of selected configurations not already replayed (S1, S2, S3, S4, U) | ≤ 675 |
| F | flat-boundary diagnostic | 168 |
| N10 | near-equivalent dispersion (one-book) | 180 |
| R | repeatability (predeclared sample: 10 B0, 10 T, 10 O records recomputed in a fresh process) | 30 |
| | **total (upper bound)** | **≤ 3,957** |

- **Bounds (brief §6):** at most **5,000** fixed-configuration CPU replays and **8 hours** cumulative replay wall-clock,
  every attempt, rerun and failed replay counted in `results/ledger.jsonl`; a batch that would cross either bound is refused
  before it starts. Zero official evaluations. The measured pilot: 0.08–0.43 s per replay after door loading.
- **Resources:** one non-official process at a time in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0) via
  `tools/multi-security-d1-pool/launch.sh`; observed use reported. **Storage:** 100 GiB hard reserve, 120 GiB warning
  (`tools/storage/`); expected new data < 200 MB (JSON records); no dataset export, no archive. The 35.1 GB A03 pool
  datasets and every archive are kept untouched.
- **Stop conditions (fail closed, preserve evidence, report):** a B0 mismatch; any door outside D19–D24 or after
  2024-12-31; any COPX, 0, 6+ or duplicate-book request reaching data; a budget or storage bound; a seal failure; an
  unresolved methodology conflict. If a decisive comparison would need official evaluations, it is specified in NEXT.md
  and not run.

## 12. Outputs

`SUMMARY.md`, `REPORT.md`, `CAUSAL_SELECTION_DESIGN.md`, `VERIFY.md`, `RUN_COMMANDS.md`, `NEXT.md`, `AMENDMENTS.md`;
sealed `results/` (B0, T, selection, O, F, N10, R, chains, audit), `analysis/` (CSV/JSON, `tables.md`), `evidence/`,
`CHECKSUMS.sha256`; the study `RESEARCH_RECOVERY.md` and the study roadmap/owner-decision record `../ROADMAP.md` (new;
frozen earlier NEXT.md files are not edited); the handoff ZIP `bundle/multi-security-d1-pool-assignment04c-handoff.zip`.
Code `src/multi-security-d1-pool-a04c/`, tools `tools/multi-security-d1-pool/a04c/`. Nothing is merged into `main`.
