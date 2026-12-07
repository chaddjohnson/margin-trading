# MSD1-A04C — report: chronological failure diagnosis and causal pooled selection (non-official diagnostic)

Study `research/multi-security-d1-pool`, assignment 04C. Protocol `PROTOCOL.md` (MSD1-A04C 1.0.0, sha256
`fb5342c65e6999e23c53d73ebbb1eac92192f499170fc3e657f4ca34e830fd46`), frozen 2026-12-07T12:20:19Z
(`results/protocol-freeze.json` `deb15722…`, commit `e6eaa200`) **before any new scored comparison**; manifest
`MANIFEST.json` (`475382a1…`); adoption `STANDARD_ADOPTION.json` (standard 5.0.0, scope diagnostic; preflight PASS).
Amendments: none (two pre-freeze corrections disclosed in `AMENDMENTS.md`). Every table below is generated from sealed
records by `tools/multi-security-d1-pool/a04c/analyze.py` (`analysis/tables.md`, CSV/JSON beside it).

**Evidence category and status.** Formal historical research on the development window 2016-01-04 → 2024-12-31,
**non-official CPU diagnostic** (canonical fixed-configuration replays on the authoritative TypeScript engine; 0 official
GPU evaluations; no search). **Retrospective method development, not an untouched test:** every fold was inspected by
A01–A04B before this assignment (PROTOCOL.md §0). **COPX is excluded** from every new configuration by the owner's
decision (historical COPX figures are quoted only as provenance-labelled baselines); **A04E is cancelled** (canonical fills
throughout). Nothing here is deployment-qualified.

## 1. What was done

| Stage | Content | Replays | Result |
|---|---|---:|---|
| P (pre-freeze) | pilot: identity and timing of three known fold runs | 18 | identical to the sealed A03/A04 records (second attempt; the first exposed a `maeAt` formatting difference in the new replay layer, fixed before the freeze) |
| B0 | the 168 COPX-free S0 fold runs + 30 capped fold runs | 198 | **0 mismatches**: chain rows (every session close and lot), whole-run envelopes and bit-exact detail hashes equal A03 S5-CH / A04 S2-CH |
| T | training-door replays of every bank configuration (D19/D21/D23) | 2,686 | sealed per cutoff, committed before any selection |
| select | S0G, S1, S2 (+ungated), S3 (+ungated), S4 per pool; U across pools | 0 | sealed and committed before any outer replay (`selection-<cut>.csv`) |
| O | outer replays of the selected configurations | 560 | every S4 capped pick equal to A04's sealed arm (id, row, detail hash) |
| F | flat-boundary diagnostic of S0 | 168 | — |
| N10 | 10 training-near-equivalent members per symbol and cutoff, one-book | 180 | the members that are A01 slice subjects equal A01's sealed slices |
| R | repeatability in a fresh process (10 B0, 10 T, 10 O) | 30 | **30 of 30 identical** |
| attribution | exact drawdown attribution of the S0 slices (post-run report aid) | 224 | 168 sealed + one failed tool attempt (56, counted) |
| **total** | | **4,064** of 5,000 | **522 s** of replay wall-clock (bound 28,800 s) |

Historical audit (`results/audit/baselines.json`, no replay): A03 **0 of 112** supported (0 of 56 COPX-free); A04 fixed
common caps **19 / 16 / 18 / 13 / 13 / 10 / 19 / 17 / 13 / 9 of 112** (N = 5 … 180 days; 9–19), **34 distinct pools, 16
COPX-free**; A04B **24 of 24** reference chains above $40,000 in a slice under every execution scenario (**12 of 12
COPX-free**). These are the historical 112-pool figures, quoted for context only; the current denominator is the 56
COPX-free pools.

## 2. The 56 COPX-free chains as they stood (sealed A03/A04 records; no replay)

A03's OFF chains equal A04's OFF chains field by field for all 56 (`a03OffEqualsA04Off`). Legacy label: supported iff
chained net > 0 and chained marked DD ≤ $40,000.

| policy | supported | chain net > 0 | chained DD ≤ $40k | ≤ $35k | median chain net ($k) | median chained DD ($k) | 2020–21 slice > $40k | 2022–23 > $40k | 2024 > $40k |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| OFF (A03) | **0** | 24 | 0 | 0 | −8.9 | 74.7 | 56 | 48 | 0 |
| common:5 | 11 | 34 | 12 | 11 | 3.4 | 53.6 | 43 | 2 | 0 |
| common:10 | 7 | 17 | 8 | 3 | −21.6 | 56.2 | 46 | 22 | 0 |
| common:15 | 8 | 30 | 8 | 7 | 1.5 | 63.6 | 47 | 20 | 0 |
| common:20 | 5 | 27 | 6 | 1 | −4.8 | 62.6 | 50 | 20 | 0 |
| common:30 | 6 | 24 | 6 | 1 | −12.4 | 61.5 | 50 | 16 | 0 |
| common:45 | 6 | 32 | 6 | 1 | 8.0 | 59.2 | 50 | 16 | 0 |
| common:60 | 11 | 27 | 11 | 2 | −2.4 | 57.6 | 44 | 16 | 0 |
| common:90 | 9 | 32 | 9 | 1 | 4.9 | 57.3 | 44 | 17 | 0 |
| common:120 | 5 | 23 | 5 | 1 | −8.7 | 60.4 | 44 | 31 | 0 |
| common:180 | 5 | 25 | 5 | 1 | −6.0 | 61.8 | 50 | 28 | 0 |

- Best OFF chain net $82.2k, worst −$112.9k; the lowest OFF chained DD is $42,965 (no OFF chain within $40,000). No result
  is missing (56 × 11 × 3 sealed fold runs).
- Supported pools under the caps are VGT pools at N ≥ 20 days; without VGT only 5–15-day caps support a chain (DE+GDX,
  DE+ITB, DE+GDX+ITB). The full lists are in `analysis/baselines-copxfree56.csv`.
- **The other two caps (sealed fields; labelled proxies, never the slice-reset figure):** under OFF, 30 of 168 fold runs
  have a slice lot whose worst marked principal loss exceeds $25,000 (all in the 2022–23 slice), and 124 of 168 fold runs
  have a whole-run (2016 → slice end) banked DD (liq.) above $25,000. Every capped policy removes the principal-loss
  breaches (0 of 168) but leaves 101–141 whole-run banked-DD breaches. The exact slice-reset banked DD exists only for the
  replayed configurations (§3, §5).

## 3. Where and why the chains fail

### 3.1 The failure is two market episodes

S0 (the legacy fold primaries, cap OFF; B0 replays = the sealed records):

| fold | pools | slice reset DD > $40k | slice banked DD (liq.) > $25k | slice principal loss (liq.) > $25k | slice net > 0 | median slice net ($k) | median slice DD ($k) | worst ($k) | passes G_T on training |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| C19 → 2020–21 | 56 | **56** | **56** | 0 | 36 | 10.4 | 61.8 | 70.9 | 45 |
| C21 → 2022–23 | 56 | **48** | 53 | 30 | 13 | −23.6 | 50.8 | 72.2 | 33 |
| C23 → 2024 | 56 | 0 | 0 | 0 | 15 | −2.8 | 22.7 | 36.0 | 37 |

- **2020–21:** 50 of 56 slice troughs fall on 2020-03-18, -19 or -23 (peaks 2020-01-09 to 03-03; four DIS pools reach a deeper trough on 2021-12-01 after a partial recovery). Every pool also breaches
  the banked-capital cap. No pool has a principal loss above $25,000: the damage is a **sequence of losing dip-buys**, not
  one catastrophic lot.
- **2022–23:** 30 of the 48 breaches share one funded lot (VGT, entered 2022-02-24; trough 2022-10-13); the principal-loss
  breaches (30) are that lot. GDX and ITB lots of 2022 make most of the rest.
- **2024:** no breach; the slice is sparse (DE's and GDX's C23 primaries never enter; median 2 lots alive in the slice).
- **The chained DD compounds the episodes:** in 40 of the 56 S0 chains the chained drawdown is a cross-boundary term (a
  2020–21 peak followed by 2022 losses), in 16 it is the minute DD inside one slice; median chained DD $74.7k against a
  median worst slice DD of $61.8k.

### 3.2 Trade-level attribution (exact; `results/attribution/`, canonical `attributeDrawdown`)

Each slice drawdown is split exactly over the funded lots (DD = Σ lots [P(peak) − P(trough)], one slot; residual ≤ $0.01).
The same lot appears in many pools, so lots are **grouped** across pools (each counted once per pool among its three
largest contributors); repeated observations of one lot are not independent evidence.

**2020–21 (C19 primaries):**

| book | entry → exit | pools | median contribution | of which profit given back / loss below principal | role |
|---|---|---:|---:|---|---|
| DE | 2020-03-06 → 03-12 (protective stop) | 26 | $19,661 | 0 / $19,661 | entered in the window |
| ITB | 2020-03-12 → 03-16 (protective stop gap) | 26 | $11,927 | 0 / $11,927 | entered in the window |
| DIS | 2020-03-17 → 03-18 | 19 | $8,702 | 0 / $8,702 | entered in the window |
| DIS | 2020-03-11 → 03-12 | 15 | $9,332 | 0 / $9,332 | entered in the window |
| IYT | 2020-03-18 → 03-19 | 15 | $8,859 | 0 / $8,859 | entered in the window |
| VGT | 2018-12-26 → 2020-02-27 | 15 | $22,723 | $22,723 / 0 | open at the peak (a 14-month winner giving back) |
| VGT | 2020-02-28 → 03-16 | 7 | $18,581 | 0 / $18,581 | entered in the window |
| GDX | 2020-03-10 → 03-12 | 7 | $17,266 | 0 / $17,266 | entered in the window |
| ITB | 2018-12-26 → 2020-02-26 | 7 | $15,363 | $15,363 / 0 | open at the peak |

**2022–23 (C21 primaries):**

| book | entry → exit | pools | median contribution | profit given back / loss below principal | role |
|---|---|---:|---:|---|---|
| VGT | 2022-02-24 → open at 2023-12-29 | 30 | $28,549 | 0 / $28,549 | entered in the window (19) or open at peak and trough (11) |
| VGT | 2020-03-16 → 2022-01-24 (trailing stop gap) | 15 | $36,381 | $36,381 / 0 | open at the peak: a 679-day winner giving back |
| ITB | 2022-01-11 → 01-26 | 10 | $16,084 | $3,644 / $12,440 | mostly open at the peak |
| GDX | 2022-06-23 → 07-12 | 9 | $9,621 | 0 / $9,621 | entered in the window |
| ITB | 2022-03-29 → 04-07 | 9 | $12,259 | 0 / $12,259 | entered in the window |
| IYT | 2020-03-23 → 2022-04-07 | 3 | $36,795 | $36,795 / 0 | open at the peak: a 2-year winner giving back |

Over the distinct slice lots of the 56 S0 runs (`analysis/mechanisms.json`): 2020–21 has 122 distinct lots, 55 losers, 25
gap exits, 8 winners (best ≥ $5k) that ended as losers, 8 held > 60 days; 2022–23 has 42 lots, 29 losers, 7 held > 60
days. The **first instant the reset DD exceeds $40,000** is between 2020-03-12 and 03-16 in 52 of the 56 2020 breaches (the
others 03-18, 03-23, 03-27 and 05-01; most often while the DE 2020-03-06 lot or the ITB 2020-03-12 lot is held), and on 2022-04-26, 2022-09-30 or 2022-10-11 while the VGT
2022-02-24 lot is held in 30 of the 48 2022 breaches.

**Representative timelines** (canonical fills; UTC):
- *DE+ITB, 2020–21 (C19 primaries DE D.D0, ITB D.D1):* peak 2020-02-21 14:33. The ITB lot held since 2018-12-26 gives
  back $15,363 and exits 02-26; DE buys 03-02 (+$11), 03-06 (−$19,661, protective stop 03-12), ITB 03-12 (−$11,927, stop
  gap 03-16) — **the reset DD crosses $40,000 on 03-13 15:29 during the ITB lot** — DE 03-19 (+$3,606), DE 03-23 (+$13,487),
  ITB 03-27 (−$11,739). Trough 03-23 16:10, DD $49,155, recovered 2020-07-29.
- *DE+VGT, 2022–23 (C21 primaries DE D.B0, VGT D.C1):* VGT's lot of 2020-03-16 (adopted at the 2021-12-31 boundary) peaks
  at +$120.0k (value at the drawdown peak, 2022-01-04) and exits 2022-01-24 at +$83.6k (trailing-stop gap, 679 days); VGT re-enters 2022-02-24 and holds to the end
  of the slice (673 days, open at 2023-12-29): −$28,549 at the 2022-10-13 trough, +$9,760 at the end. The reset DD crosses
  $40,000 on 2022-04-26; slice DD $64,930, never recovered inside the slice.

**Funded versus blocked (proxies, never pool P&L):** inside the 2020 drawdown windows 39 distinct decisions were refused
(380 pool-level refusals); the refused virtual trades' standalone nets sum to +$21.9k over the distinct ones; in 2022 28
distinct refusals sum to −$39.5k. Funding conflicts are not the mechanism: what was funded and what was refused both
lost in the same crash. The virtual books' own standalone slice results (A01's sealed slices; the books never see funding)
breach too: the C19 primaries of DE, DIS, ITB and VGT have standalone 2020–21 DDs of $47.8k–$57.8k (§3.4).

### 3.3 Fixed caps versus OFF (A04 sealed lot rows; same fold configurations)

| cap | fold | slice DD lower (of 56) | slice net higher | median Δ slice net ($k) | median Δ slice DD ($k) | median Δ whole-run banked DD ($k) | cap exits in the slices | median Δ net VGT / non-VGT pools ($k) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| 5 d | 2020–21 | 54 | 20 | −6.5 | −9.1 | −4.5 | 2,990 | −10.8 / −4.0 |
| 5 d | 2022–23 | 55 | 54 | +31.9 | −27.4 | −13.6 | 2,102 | +23.2 / +36.4 |
| 5 d | 2024 | 52 | 37 | +2.8 | −21.2 | +5.3 | 60 | −3.0 / +9.7 |
| 30 d | 2020–21 | 31 | 16 | −9.6 | −0.2 | +1.8 | 257 | −12.8 / −1.4 |
| 30 d | 2022–23 | 42 | 26 | −0.9 | −11.2 | −0.5 | 201 | +2.5 / −1.1 |
| 60 d | 2020–21 | 39 | 26 | 0.0 | −7.9 | 0.0 | 116 | +5.6 / −3.2 |
| 60 d | 2022–23 | 42 | 36 | +10.6 | −15.5 | −0.5 | 104 | +10.8 / +3.1 |
| 180 d | 2022–23 | 37 | 25 | 0.0 | −1.2 | +0.7 | 60 | −1.6 / +0.5 |

(All ten caps × three folds: `analysis/caps-vs-off.csv`, `tables.md`.)
- **Short caps cut the 2022 long holds** (the VGT lots of 2020-03-16 and 2022-02-24 are capped and replaced): 5–20-day caps
  lower the 2022–23 slice DD in 44–55 of 56 pools and raise the slice net in 36–54; but in 2020–21 they **lose money in most
  pools** (net higher in only 13–20) because capped lots are replaced by new dip-buys into the crash, and the 2020 slice DD
  falls only modestly (median −$0.4k to −$9.1k; 43–50 pools still above $40,000).
- Caps of 60–120 days lower the 2020–21 DD by a median $7.8–7.9k (the long-held 2018 winners are capped before the
  crash) but leave 44 of 56 pools above $40,000; the damaging 2020 lots were short, so no cap length removes them.
- The banked DD over the whole run changes little: marked risk improves partly at the expense of realized losses
  (repeated cap exits and re-entries). The gains are not VGT-only: in 2022–23 non-VGT pools gain as much from 5–20-day
  caps; at 30–90 days the gains are larger in VGT pools (120–180 days: small or negative). A04's post-cap re-entry findings stand as motivation for A04D (no
  cooldown is tested here).

### 3.4 Parameter and selection instability (A01 sealed selections; N10 replays)

| symbol | role | C19 | C21 | C23 | C24 | distinct cells | A01 distance C19→C21 / C21→C23 / C23→C24 |
|---|---|---|---|---|---|---:|---|
| DE | fold primary | D.D0/n | D.B0/e | D.B0/e | D.A1 | 3 | 1 / 0.52 / 1 |
| DIS | fold primary | D.B0/n | D.A1 | D.D0/n | D.D0/e | 3 | 1 / 1 / 1 |
| GDX | fold primary | D.C1/e | D.A0 | D.D1/n | D.B1/e | 4 | 1 / 1 / 1 |
| ITB | fold primary | D.D1/n | D.B1/e | D.C0/e | D.B1/e | 3 | 1 / 1 / 1 |
| IYT | fold primary | D.D1/n | D.B0/n | D.D0/e | D.B0/n | 3 | 1 / 1 / 1 |
| VGT | fold primary | D.D1/n | D.C1/n | D.C0/e | D.C0/e | 3 | 1 / 1 / 0.07 |
| (all) | plain-D1 (D-A) primary | D.A0 | D.A0 | D.A0 | D.A0 | 1 | numeric L∞ 0.10–0.98 of the box |

(Cells: family A none / B protective stop / C stop, hold disabled / D stop, adaptive hold; 0/1 = the decline gate; `n`/`e`
= the control activation pattern. Distance = A01 `cfgDistance`, normalized L∞, 1 across cells.)

- **The selected structure changes at almost every cutoff** for every symbol; only VGT keeps one structure from C23 to
  C24. Even inside the plain-D1 family the numeric genes move by 50–98 % of their box between cutoffs for most symbols.
- **Neighbourhood robustness did not transfer:** the C19 primaries' selection neighbourhoods breached $40,000 in 0 % of
  draws in training (VGT 16 %) and in 86–100 % on the 2020–21 slice for DE, DIS, ITB and VGT (A01 sealed slices).
- **Selection among near-equivalents is noise for the next slice (N10).** The ten best qualified members per symbol (A01's
  own ordering, distinct ledgers) sit within 0.8–14.5 % of each other in training robust net, yet span e.g. GDX C19
  −$22.3k to +$107.1k, VGT C21 −$65.6k to −$3.5k, ITB C21 −$57.5k to −$18.2k on the next slice; the Spearman correlation
  of training rank with slice net is between −0.84 and +0.60 (median −0.04; undefined where no member traded). For DIS, ITB and VGT at C19 and VGT at C21,
  **all ten** near-equivalents breach $40,000: the breach is a property of the family's exposure to the episode, not an
  unlucky pick. The primary is not systematically better than its near-equivalents (its rank by slice net 1–10).
- **Shallow history and sparse trades:** C19 selects on 4 years containing no crash comparable to 2020 (the 2018 Q4 decline
  was the worst); the 2024 slice is nearly empty (DE and GDX: no trade). The members' training nets are concentrated (A01:
  2020 is 46–59 % of the C24 net of GDX, IYT, DE, VGT).
- **Trend capture:** the time-consistency rule S3 picks members with no losing training year; at C21 four of six picks are
  family C (no time exit), which held through 2022 (§4). Rewarding steady training-years selects secular trend capture.

### 3.5 Chain and boundary accounting (source audit + flat-boundary diagnostic F)

- **Source (`src/vg-l0-n-successor/sequential.ts chain`):** each slice uses the new configuration's own continuous run
  from 2016-01-04; at a switch, 5 bps of $100,000 is charged per open lot of the previous slice (closed) and per open lot of
  the new run at the boundary (adopted); the chained DD is the maximum of every slice's minute reset DD and every
  cross-boundary term over exactly observed marks. It is a **governance approximation**, not an implementable switching
  rule: the adopted lot is a position the previous live configuration did not hold, carried at its own historical entry,
  stop and hold state, with its mark at the boundary (it can exceed the $100,000 principal in market value).
- **Adopted lots are common:** at the boundary the new fold configuration holds an open lot in 41 (2019-12-31), 40
  (2021-12-31) and 52 (2023-12-29) of 56 pools; median adopted mark $40.4k / $9.8k / $18.2k; median slice P&L of the
  adopted lot −$5.1k / −$7.6k / −$2.4k (gains given back).
- **F (fund only from the slice's first session; existing canonical option):** slice net higher than legacy in 36 / 30 /
  52 pools (median +$2.5k / +$2.8k / +$2.4k), slice DD lower in 37 / 26 / 52; **slice DD still above $40,000 in 46 and 51
  pools** in 2020–21 and 2022–23 (legacy: 56 and 48 — flat starts help 2020 and slightly hurt 2022). Chained (same `chain`, previous lots closed at 5 bps): median chain net **+$8.6k vs −$8.9k**
  (net higher in 50 of 56 chains), median chained DD $65.1k vs $74.7k, **0 supported**. The boundary convention shifts net
  but does not cause the failures. A truly causal carry-forward (the live previous configuration's lots kept under their
  own rules until flat, then the new configuration) needs a two-configuration transition the engine does not have; its
  minimal design is in CAUSAL_SELECTION_DESIGN.md §6.

### 3.6 Execution and allocation sensitivity (existing evidence; no new run)

- A04B (COPX-free reference chains, causal fills, provenance `assignment04b/analysis/folds.csv`): all 12 COPX-free chains
  stay above $40,000 in a slice under every execution scenario; their median Σ slice net moves $6.2k → $11.5k (P10) /
  $9.1k (P5 L5): the failures are not execution artefacts of liquid books. The −$114.9k allocation path dependence
  (A04B §7.6: one minute of exit timing on the 2020-03-16 halt morning, COPX-free capped row DE+DIS+GDX+ITB+VGT DIS:5) and
  the GDX −$42.5k 15-minute exit-delay stress (A04B §8) show that timing reshuffles the one slot, but both are
  development-window diagnostics of specific rows, not causes of the chronology failures.
- A03 tie order (S5-TIE): 7 of 48 verdicts changed on the full window (COPX shortlist; descriptive). No tie-order or
  execution run was needed here: every A04C comparison uses canonical fills and the lexical tie order.
- **IYT caveat (unchanged):** A04B found IYT "partially supported" at $100k (79–93 % complete fills, p90 30 minutes); the
  minute-volume evidence is borderline, not clearly inadequate, so IYT stays in the universe with the caveat; the same
  uniform liquidity screen should apply to every name in SD01/SD02.

### 3.7 Failure causes, ranked (evidence and uncertainty)

1. **One-slot exposure to market-wide crash episodes (2020).** Every pool and every policy breaches in 2020–21: the D1
   books buy dips; in a correlated crash every book signals together, and the one slot rotates through a sequence of
   dip-buys, several of them stopped out at a loss within days, plus long-held winners giving back their gains.
   Pooling cannot diversify a single slot. Evidence: 56/56 S0 breaches, troughs on three dates, the grouped lots of
   §3.2; standalone virtual books breach too. *Uncertainty:* one episode in the development window.
2. **Long holds without a time exit (2022).** Family C (stop, hold disabled) primaries and long adaptive holds kept lots
   for ~2 years: winners from March 2020 gave back $36k, a new VGT lot lost $28.5k at the trough; 30 of 48 2022 breaches
   are the same VGT lot. Short caps fix this part (§3.3) and hurt 2020. *Uncertainty:* one bear market; VGT dominates.
3. **Selection instability among near-equivalents.** Structures change every cutoff; training-equivalent members disperse
   by tens of thousands of dollars on the next slice with no rank correlation; neighbourhoods that never breached in
   training breach in 86–100 % of draws next. The procedure selects noise around a family-level exposure. *Uncertainty:*
   three folds, two of which are dominated by the two episodes.
4. **Chain accounting.** Adopted boundary lots and cross-boundary compounding cost ≈ $2.5k per slice and raise the chained
   DD (40 of 56 chained DDs are cross-boundary), but a flat boundary supports no chain. Secondary.
5. **Not supported as causes here:** execution/fills (A04B: liquid books essentially unchanged), allocation conflicts
   (refused trades lost in the same crash), training-sample sparsity alone (C23's sparse 2024 slice does not breach).

## 4. Causal selectors (frozen arms; PROTOCOL.md §8)

Inputs: only the sealed training-door records (T, committed before selection) and A01's sealed training evidence. Every
selection was sealed and committed before its outer replay. Legacy label beside the three-cap diagnostic, the $35k flag,
the cash-inclusive chain (abstained folds flat) and the proposed A05 criterion (§5).

| arm | complete chains | abstained folds | **supported (legacy)** | three-cap | ≤ $35k | cash-incl. within $40k | proposed A05 | chain net > 0 | median chain net ($k) | median chained DD ($k) | net higher / lower than S0 | DD lower / higher than S0 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| S0 legacy | 56 | 0 | **0** | 0 | 0 | 0 | 0 | 24 | −8.9 | 74.7 | — | — |
| S0G (S0 + G_T) | 23 | 53 | **0** | 0 | 0 | 2 | 0 | 21 | −2.8 | 64.9 | 23 / 10 | 21 / 0 |
| S1 pooled role ranking | 53 | 3 | **1** | 1 | 1 | 1 | 1 | 23 | −9.2 | 60.3 | 31 / 25 | 42 / 11 |
| S2 plain D1 (gated) | 25 | 47 | **3** | 0 | 1 | 3 | 0 | 16 | −8.1 | 48.1 | 35 / 21 | 55 / 1 |
| S2u plain D1 (ungated) | 56 | 0 | 3 | 0 | 1 | 3 | 0 | 30 | +1.6 | 53.4 | 39 / 17 | 55 / 1 |
| S3 maximin (gated) | 21 | 44 | **0** | 0 | 0 | 4 | 0 | 16 | −10.7 | 61.4 | 20 / 36 | 40 / 16 |
| S3u maximin (ungated) | 56 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | −68.1 | 104.0 | 9 / 47 | 13 / 43 |
| S4 prior-only cap | 46 | 10 | **4** | 0 | 1 | 5 | 0 | 29 | +6.7 | 66.1 | 35 / 9 | 34 / 5 |
| F (accounting diagnostic) | 56 | 0 | 0 | 0 | 0 | 0 | — | 31 | +8.6 | 65.1 | 50 / 6 | 42 / 7 |
| U topology choice | 1 chain | 0 | **0** | 0 | 0 | 0 | 0 | — | +8.5 | 58.9 | — | — |

Per fold (abstained / slice DD > $40k / median slice net $k / median slice DD $k):

| arm | 2020–21 | 2022–23 | 2024 |
|---|---|---|---|
| S0 | 0 / 56 / +10.4 / 61.8 | 0 / 48 / −23.6 / 50.8 | 0 / 0 / −2.8 / 22.7 |
| S0G | 11 / 45 / +11.2 / 59.3 | 23 / 27 / −24.4 / 63.1 | 19 / 0 / −2.8 / 22.7 |
| S1 | 0 / 53 / −0.0 / 48.5 | 3 / 31 / −6.8 / 42.0 | 0 / 0 / −2.9 / 18.7 |
| S2 | 22 / 28 / −6.3 / 48.3 | 25 / 12 / +6.4 / 34.8 | 0 / 0 / −10.5 / 25.7 |
| S2u | 0 / 46 / +0.9 / 48.1 | 0 / 36 / +6.2 / 43.9 | 0 / 0 / −10.5 / 25.7 |
| S3 | 12 / 34 / +6.6 / 51.1 | 31 / 22 / −42.6 / 64.9 | 1 / 0 / −9.8 / 26.9 |
| S3u | 0 / 40 / +14.2 / 49.9 | 0 / 53 / −62.4 / 74.2 | 0 / 0 / −9.8 / 26.9 |
| S4 | 0 / 48 / +18.6 / 50.8 | 9 / 28 / −24.4 / 50.2 | 1 / 0 / −0.7 / 8.6 |
| F | 0 / 46 / +15.5 / 58.2 | 0 / 51 / −2.7 / 44.6 | 0 / 0 / −0.5 / 13.0 |

**Every legacy-supported chain** (`analysis/selectors.csv`):

| arm | pool | chain net | chained DD | three-cap | choices C19 / C21 / C23 | slice banked DD liq. ($k) | slice principal loss liq. ($k) |
|---|---|---:|---:|---|---|---|---|
| S1 | DE+ITB | $90,494 | $28,135 | **yes** | actual-profit / balanced / actual-profit | 15.7 / 7.4 / 9.5 | 13.4 / 3.8 / 9.5 |
| S2 (= S2u) | DE+ITB | $76,122 | $32,306 | no (2020–21 BD $26.1k, PL $25.1k) | D-A / D-A / D-A | 26.1 / 23.2 / 0.0 | 25.1 / 12.1 / 0.0 |
| S2 (= S2u) | GDX+IYT | $7,156 | $36,804 | no | D-A ×3 | 36.5 / 33.1 / 7.3 | 36.5 / 13.3 / 7.3 |
| S2 (= S2u) | GDX+ITB+IYT | $33,911 | $36,804 | no | D-A ×3 | 36.5 / 23.2 / 7.3 | 36.5 / 13.3 / 7.3 |
| S4 | GDX+VGT | $47,587 | $34,053 | no | 90 d / 180 d / OFF | 29.9 / 17.4 / 9.4 | 22.1 / 17.4 / 9.4 |
| S4 | DE+GDX+VGT | $48,946 | $36,133 | no | 120 d / 180 d / 60 d | 29.9 / 17.4 / 0.0 | 22.1 / 17.4 / 0.0 |
| S4 | GDX+ITB+VGT | $36,667 | $37,605 | no | 90 d / 90 d / OFF | 29.9 / 32.1 / 9.4 | 22.1 / 13.3 / 9.4 |
| S4 | GDX+ITB+IYT+VGT | $35,517 | $39,106 | no | 90 d / 90 d / 60 d | 34.9 / 32.1 / 0.0 | 22.1 / 13.3 / 0.0 |

Findings per arm:
- **S0G — the pooled training gate alone:** it never helps support. At C19 all 45 configurations that pass G_T breach on
  2020–21 (and all 11 that fail it); at C21 27 of 33 passing vs 21 of 23 failing breach. Abstention lowers drawdowns
  mechanically (21 lower DD) at the cost of 53 flat folds. **G_T has no predictive power for the 2020 episode.** Its
  failures are mostly "a member book never funded" (11 / 19 / 4 pools) and training banked DD (0 / 8 / 15).
- **S1 — pooled role ranking (nominal):** picks the actual-profit configuration in most pools (40 / 29 / 36 at the three
  cutoffs: the highest training net). It lowers the chained DD in 42 of 56 pools (median −$9.9k) but not below $40,000:
  2020–21 still breaches in 53. One chain is supported and passes all three caps (DE+ITB, $90.5k, DD $28.1k).
- **S2 — plain D1:** the most consistent risk improvement: **chained DD lower than S0 in 55 of 56 pools** (ungated median
  −$14.2k; net higher in 39), 2020–21 breaches 46 (ungated) instead of 56, 2022–23 36 instead of 48. Still only 3 chains
  supported, none within the three caps. Gating it (G_T) abstains 47 folds and adds nothing.
- **S3 — maximin annual net:** a **negative result**. The members with no losing training year are trend holders (C21: DE,
  DIS, VGT D.C1, ITB D.C0 — no time exit); ungated, 2022–23 breaches in 53 of 56 with median slice net −$62.4k, median
  chain −$68.1k. Gated, it abstains 44 folds.
- **S4 — prior-only common cap:** the training doors favour long caps or OFF (C19: 120 d ×13, 180 d ×8, 90 d ×9, 60 d ×8,
  OFF ×17; C21: OFF ×22, 5 d ×6, 180 d ×6, abstain 9; C23: 60 d ×16, OFF ×21, 45 d ×10). It never chose A04's best
  fixed policy (5 days) where it mattered. Median chain net +$6.7k (net higher than S0 in 35 of 56) and 4 supported VGT+GDX
  chains, none within three caps (2020–21 banked DD $29.9–34.9k). **A04's fixed-cap support (5 days: 11 of 56 COPX-free)
  could not have been chosen from prior data.**
- **U — topology choice across 56 pools:** the highest training net picks DE+GDX+ITB+IYT+VGT with a 120-day cap at C19
  ($174k training; next slice +$52.4k, DD $41.2k), DE+GDX+ITB actual-profit at C21 ($296k; −$41.0k, DD $48.3k) and
  DE+DIS+GDX+ITB actual-profit at C23 ($416k; −$2.9k). Chain +$8.5k, DD $58.9k: unsupported. The maximum of 781 / 489 /
  691 eligible training nets is the most overfit choice available.
- **Strata** (`tables.md`): supported chains concentrate in DE+ITB (neither category), GDX+IYT pools (S2) and VGT+GDX
  pools (S4); no arm supports a DIS chain; S4 and F lift the VGT-only and both-categories median chain nets to +$20.9k to
  +$35.5k, while GDX-only medians stay negative except S2 (+$7.2k).
- **Operating figures:** S0's 2022–23 slice is held 98 % of sessions with a mean hold of 344 days (the carried VGT/IYT
  lots); S1, S2u and S4 cut the mean hold to 25–32 days there; the 2020–21 slice trades a median 30–51 lots per pool under
  every arm.

## 5. Proposed stronger prospective criterion for A05 (report-only; retrospective count)

A complete chain whose every fold configuration passed the pooled training gate on its own training door, chained net >
0, chained marked DD ≤ $40,000 and, in every slice, principal loss (liq.) ≤ $25,000 and reset banked DD (liq.) ≤ $25,000.
Retrospectively **1 chain of all arms meets it (S1 DE+ITB)**; S0 meets it in 0 of 56. It is never applied here to qualify
anything; it is the proposed A05 chronology label (CAUSAL_SELECTION_DESIGN.md §5).

## 6. Uncertainty, multiplicity and dependence

- **Two episodes decide the verdicts.** 2020–21 breaches in 40–56 of 56 pools under every arm; 2022–23 is decided by a
  handful of lots (the VGT 2022-02-24 lot alone appears in 30 pools). The 56 pools share books, lots and episodes: they are
  not 56 independent tests. Effective independent evidence is closer to 2 episodes × 6 books.
- **Multiplicity:** 7 arms + 2 ungated variants + F; 2,686 distinct training configurations; U is a maximum over ≈ 900
  per cutoff. A single supported chain (S1 DE+ITB, or the 3–4 of S2/S4) is within what multiplicity alone would produce;
  DE+ITB appears in two arms and A02 already found DE's plain-D1 procedure supported standalone (history known before this
  protocol). No confidence intervals are computed: pools and overlapping lots are not independent, and three slices of one
  path do not support a defensible interval.
- Local stability ≠ chronological reliability (standard §5.4): neighbourhoods and near-equivalents confirm it directly.

## 7. Limits

- Development window only; folds previously inspected; the validation window was never opened (D19/D21/D23/D24 door files
  only; no FULL door; no timestamp after 2024-12-31 parsed).
- Canonical fills (A04E cancelled): minute-bar fills at the next minute's open; A04B showed liquid books essentially
  unchanged by a causal model, COPX excluded.
- The bank is A01's archive (role holders and qualified standalone members); no pooled phenotype was searched. The
  uniform-role bank omits mixed-role combinations (an omitted cell, PROTOCOL.md §5). Inner checks are in-sample sub-periods.
- Pooled training scores are centre-only (nominal): no pooled neighbourhood exists at C19/C21/C23.
- The flat-boundary diagnostic changes the funding start only; a two-configuration transition is not modelled.

## 8. Accounting, resources and storage

- **Replays:** 4,064 of 5,000 (pilot 18, B0 198, T 2,686, O 560, F 168, N10 180, R 30, attribution 224 incl. one failed
  attempt of 56 counted at its upper bound); **522 s** replay wall-clock (bound 8 h). 0 official evaluations; no GPU
  process. Door openings logged in `results/doors.jsonl` (D19/D21/D23/D24 only; COPX never opened).
- **Resources:** one process at a time in `msd1.slice`; peak memory 4.0–5.9 GB per stage (systemd); no swap.
- **Storage:** 260.6 GiB free at the start, 260.5 GiB at the end (reserve 100, warning 120 GiB); new data: sealed results ≈ 66 MB
  JSON, analysis ≈ 5 MB; no archive, no dataset export; the 35.1 GB A03 datasets and every earlier archive untouched.

## 9. Deviations, amendments and disclosures

- **Amendments:** none. The frozen protocol, manifest and code digest (`62cad34d…`) were used unchanged.
- **Disclosures:** (D1) pre-freeze corrections: the pilot's first attempt (9 replays, counted) exposed a `maeAt` formatting
  difference in the new replay layer; a unit test caught an S4 tie-order error (OFF must precede a cap on identical
  metrics) — both fixed before the freeze, no selector scored. (D2) The post-run attribution tool
  (`tools/multi-security-d1-pool/a04c/attribution.ts`) replays B0's 168 configurations for the exact drawdown attribution
  (§7.2 of the protocol, B0's own replays lacked per-lot marks at the peak and trough); its first attempt crashed in the
  report tool (a `Math.max` spread over a 2-year lot's minute marks) after C19 was sealed: 56 C21 replays counted at their
  upper bound, then fixed and rerun. (D3) `logs/` are git-ignored; run logs are copied to `evidence/runlogs/`. (D4) The
  A01 slice records give the virtual books' standalone slice results (books never see funding), used as the blocked-
  opportunity proxy instead of a separate virtual-trade export. (D5) No visuals (standing preference).
- **Not done (by the brief's design):** no official GPU evaluation, no search, no new phenotype, no COPX configuration, no
  execution model, no cooldown, no discovery, no A04D/SD/A05 work, no validation access, nothing merged into `main`.
