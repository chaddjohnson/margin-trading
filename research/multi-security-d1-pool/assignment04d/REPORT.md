# MSD1-A04D — the optional per-book post-cap reentry cooldown: implementation, GPU Phase 14 acceptance, `main` integration and a matched fixed-phenotype pilot over the 56 COPX-free pools (report)

Development window 2016-01-04 → 2024-12-31 only (doors D19, D21, D23, D24); the validation window 2025-01-01 → 2026-10-23
stayed sealed. COPX excluded everywhere (0 COPX door openings; A04E cancelled). Official evaluations on the attested GPU
only (GPU Phase 14 record `76ff80fd…`, gb14 `3bdfc8bd…`, RTX 5090 `GPU-ae5f222c…`; 294 attestations, CPU-scored 0); the CPU
reference appears only as the predeclared NON-OFFICIAL diagnostic, reconciled bit-exactly to the official records. Every
figure is a complete pooled replay or a reduction of one. **Nothing is selected, adopted or deployment-qualified; every
positive result is on repeatedly inspected development data.** Machine-readable results: `analysis/` (generated from the
sealed records by `tools/multi-security-d1-pool/a04d/analyze.ts`); verification: `VERIFY.md`; decisions: `NEXT.md`.

## 1. What was done

1. **Feature (generic, `main`).** An optional per-book reentry cooldown for D1-only pools: after a FUNDED exit with reason
   `'unconditional maximum hold'` on exchange session S, the book's decisions with decision session < S + N are refused
   with reason `'post-cap cooldown'` (after the blackout test, before the slot-occupied test; never queued; virtual books
   unchanged; virtual-only cap exits and every other exit reason never arm it); N ∈ 1–252 sessions; a cooldown requires the
   book's cap; OFF serializes nothing (every earlier key, record and hash byte-identical). CPU reference
   (`src/d1-cap-cooldown/`, the allocator rule in `src/d1-pools/pool.ts`), CUDA counterpart in the shared `poolCore`
   (protocol v8, feature bit 43 `F_D1_CAP_COOLDOWN`, refusal code 5), per-book OFF / fixed / searchable domains and
   conditional genes for later SD03/A05. Contract `FEATURE_CONTRACT.md` (frozen before implementation, `b07dbc5c…`).
2. **GPU Phase 14 acceptance: ACCEPTED 2026-12-08T02:39:11Z** in one campaign attempt (no amendment after its freeze),
   92 gates, 87 evidence files, record sha256 `76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87`
   (supersedes Phase 13's `50f66897…`; out-of-band pin
   `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json`). Every data-reading step ran in
   a training-only sandbox (nothing after 2024-12-31 readable; COPX not bound). Report:
   `docs/integrations/2026-12-07-d1-cap-cooldown/REPORT.md`; evidence summary in §3 below.
3. **Integration.** `--no-ff` merge `9b97ae1b` into `main` (generic code, tests, docs and acceptance evidence only; no
   study output), verified on that commit (`verify-acceptance.sh --rebuild --device` VERIFIED, record-in-force tests 122/122,
   live gates, preflight) and pushed as a fast-forward; evidence commit `1081c4d4` = `origin/main`. `main` merged into the
   study branch as `d607926e` (clean); the record VERIFIED there; study preflight PASS.
4. **Protocol frozen before any A04D evaluation** (`results/protocol-freeze.json` `03fbcd51…`, commit `31b8ac59`; protocol
   `acbadda2…`, code digest `a6656b46…`, arm manifest, job map, budget, seeds, storage plan).
5. **Pilot** (4 pools of 2–5 books: S1 and every fold stage, then graceful-stop / unit-SIGKILL / GPU-server-SIGKILL
   determinism and resume). The first pilot check failed one gate on a wrong constant in the check (3 expected fold anchors;
   every fold job correctly carries 5, all identical): preserved, corrected by the sealed code amendment AM1, re-checked
   **PASS 14/14** (`results/P0/pilot-check-AM1.json` `42e86524…`). Storage re-planned from the pilot (§10 of the protocol).
6. **The full frozen chain**: S1 (56 jobs), F19 / F21 / F23 / F24 (4 × 56), S1-SEL (8), the sealed chronology, the
   non-official CPU diagnostic (traces and stronger-criterion chains). 291 official jobs, 0 failed, 0 CPU-scored.

## 2. Findings in brief

| Question (brief §5) | Answer from the matched pilot (C = B + cooldown, compared with its exact B) |
|---|---|
| Does the cooldown improve pooled net beyond the cap-only arm? | **Not in general.** Over all 9,440 C/B pairs the median Δnet is $0 and the mean is negative at every duration (−$1,023 at 2 sessions … −$146 at 10). Where it fires (3,451 pairs) it lowers net more often than it raises it at 2–3 sessions (174 vs 363; 294 vs 426) and is balanced at 5–10 (427 vs 428; 592 vs 447). |
| Risk and the unchanged constraints | Small and two-sided: centre risk-qualification gained / lost 7/11, 11/12, 21/10, 22/9 (2, 3, 5, 10 sessions); principal loss (liq.) lower in 285 pairs, higher in 19; marked DD lower 432 / higher 376; banked DD lower 561 / higher 448. On the instrumented subset (840 C arms) full Q1–Q6 qualification is gained 17 times and lost 25 times. |
| Capital productivity | Lower: fewer lots (−10,095), less interest (−$1.63M) and costs (−$1.01M) summed over pairs; the idle gap after a cooled cap exit rises (median 10 → 16 sessions from 1 to 10 sessions of cooldown); in the CPU traces 2,119 of 2,553 refusals (83 %) met a free slot, i.e. left capital idle. |
| Does it prevent profitable reentry? | Yes, more often than it avoids a losing one in dollars: matched-lot sums over the pairs — avoided losing cooled-book lots −$14.6M (6,064 lots) vs forgone winning lots +$32.0M (7,851 lots); the refused trades' own virtual outcomes (traces) were 1,391 winners and 1,162 losers (median +$793). Accounting, never a causal opportunity cost. |
| Does it shift losses to another book? | Little: blocked capital is redeployed to other books (1,574 lots, +$7.2M summed) and losses shifted to other books are small (2020 −$0.31M, 2022 −$1.14M summed over all pairs). |
| Where it helps | Long caps (30 days: 268 improved / 125 degraded, mean +$544; 60 days: 154 / 2, mean +$244 — it rarely fires there); the 2020 crash year (annual marked Δ 768 improved / 530 degraded); single-book cooldowns on DE, DIS, ITB, IYT (sums +$0.23M to +$1.46M). |
| Where it hurts | Short caps (5 days: 591 / 982, mean −$2,304; common:5 median −$6.3k to −$13.6k per cooldown); GDX and VGT single-book cooldowns (sums −$2.18M, −$1.53M); 2016–2017 and 2021–2022 in the full run. |
| Chronology (fixed policies, governance labels) | **Mixed, and opposite to S1 for the 5-day common cap**: common:5 + cooldown raises supported fold-primary chains from 11/56 to 14–24/56 (OFF 0/56) and plain-D1 chains from 19 to 25–30/56; the gain comes from the 2020–21 slice. For 15- and 30-day caps the cooldown lowers chained net (common:30: 45–48 of 56 degraded). Stronger criterion (A04C, carried forward): 77 of 8,520 chains pass (13 fold-primary legacy, 13 flat, 51 plain-D1), all with a 5- or 15-day common cap; 2–3 fold-primary pools per policy. |
| Shorter vs longer cooldown | Longer cooldowns fire more and are less harmful on average (mean Δnet −$1,023 → −$146; improved 174 → 592); a 1-session cooldown never fired (no D1 book decided to re-enter in the session of its own funded cap exit) and is identical to B everywhere. |
| Recommendation | **Defer** (do not include as a default; keep it available): retain it as an optional per-book searchable domain for SD03/A05 only if its interaction with the cap is searched jointly per book and judged with the causal chronology; do not enable a common cooldown. Uncertainty is large: every positive pattern is a best-of-many observation on one path (§11). |

## 3. Engineering, acceptance and integration (summary; full report `docs/integrations/2026-12-07-d1-cap-cooldown/`)

| Gate | Evidence |
|---|---|
| CDA (cooled outcome identity) | 168 runs, 110,995 cooled pool evaluations, CPU = GPU complete canonical outcome records, 0 mismatches; 0 window violations on the GPU's own funding logs; 196,828 refusals (157,294 binding) |
| CDB (planted classes) | 16 classes CPU = GPU incl. exact expiry/open boundary, holidays and sparse bars, door end, competing same-instant decisions, multiple same-book opportunities, precedence, no queue, virtual state unchanged; census 3,907 windows, 1,773 refusals, 0 violations. The optional same-session class did not occur (0 same-session refusals) — consistent with A04D's 1-session arm never firing. |
| MO (legacy identity) | the 18 COPX-free A01 candidates, both rows of the 56 COPX-free A03 pools and all 4,832 A04 S1 arms of those pools reproduce their sealed hashes on gb14 |
| CDM / Q5 | 414 cooled mini-optimization evaluations (fixed arm 143); 828 qualification assessments; CPU = GPU |
| E3 / E4 | negative suite 197/197; tamper suite 36/36 (removing the gate's, the CUDA's or the CPU allocator's cooldown check is caught) |
| A5 / A6 | 0 errors; p1 999,424 evaluations |
| Throughput | legacy −1.1 % to −3.2 % evaluations/s vs Phase 13 (different seed namespaces: a measurement with uncertainty, not a controlled A/B); pools with caps OFF −3.5 % to +2.6 % (median +0.1 %); cooled vs capped +0.7 % to +12 % faster; VRAM +2 to 28 MiB |
| Tests | record-in-force 122/122; sandboxed repository suite 2,063 tests, 1,973 pass, 16 fail (all predeclared data-bounded files or a pre-existing environment test), 28 cancelled, 46 skipped, 0 unexpected. **Not a full-suite pass** (never run outside the training-only sandbox in this task). |
| Storage | 261.6 GiB free at the start; lowest 191.6 GiB during the campaign; raw campaign archives preserved and restore-checked out of band (`~/.local/share/margin-trading-gpu/evidence/gpu-phase14/`, 27.97 GB → 1.87 GB) |

The engineering workload (acceptance campaign) is metered separately from the research ceiling (brief §4.3).

## 4. Design and execution

- **Starting rows:** 112 = the 56 COPX-free pools' primary-only configuration + their A03-selected qualified configuration
  (every COPX-free pool holds one; no deduplication needed; no synthetic winner). Pools 15 / 20 / 15 / 6 of 2 / 3 / 4 / 5
  books. Emergency OFF; canonical fills, 5 bps per side, 11 % interest; risk policy `re-40-25-25@1.0.0`.
- **Arms per row with k books:** A `OFF`; B `common:N` and `single:<book>:N` (N = 5, 15, 30, 60 calendar days); C every B
  with the cooldown M = 1, 2, 3, 5, 10 sessions on exactly its capped book(s). **11,440 arms** (112 A, 1,888 B, 9,440 C),
  every C with its exact B (`results/arm-manifest.json`).
- **Identity anchors (fail closed, all held):** every A = A03's sealed evidence; every A and B arm's detail hash = A04's
  sealed S1 record of the same label; every fold-primary legacy A slice = A03's S5-CH and every common B slice = A04's
  S2-CH (row incl. every close and lot, whole run, slice lots: 5 anchors per sliced fold job).
- **Instrument:** A03's joint neighbourhood (selection 2 × 128, confirmation 3 × 128; robust = ½ P50 + ½ P10 of the pooled
  selection draws), cap and cooldown fixed within the arm, on the predeclared stratified subset of **1,120 arms** (13 per
  primary row, 7 per selected row; every size, category, row type, common and single cap and every cooldown), plus the
  labelled selection-only extension S1-SEL (8 extreme C arms with their B arms).
- **Chronology:** every fold-primary arm (A, B, C) and the plain-D1 reference's A and common arms on C19 → 2020–21 (D21),
  C21 → 2022–23 (D23), C23 → 2024 (D24), legacy and flat-start conventions, A03's `chainOf`; 8,520 chains.
- **Execution:** one job at a time, each its own systemd unit; 291 official jobs, 0 failed; pilot 03:02:43Z → 04:00:23Z,
  full chain 04:06:33Z → 13:45:11Z, CPU diagnostic 13:45:11Z → 15:32:01Z (2026-12-08).

## 5. The cap context (B vs A) and the cooldown's matched effect (C vs B), S1 on D24 (2016-01-04 → 2024-12-31)

**The cap itself (A04's finding, reproduced on the COPX-free subset):** B vs A over 1,888 B arms: 348 improved, 1,392
degraded, median −$23,766, mean −$40,161; every common cap of 5–30 days lowers net in all 112 rows. In the 6,960 C/B pairs
whose B arm loses to A, the cooldown does not rescue the cap: C beats A in 52 (0.7 %).

**C vs B by cooldown (all 9,440 pairs; Δ = C − B, $):**

| cooldown | pairs | fired | improved | degraded | median Δnet | mean Δnet | p10 | p90 | worst | best | centre-qualified gained/lost | $35k flag gained/lost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 1,888 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 | 0/0 |
| 2 | 1,888 | 597 | 174 | 363 | 0 | −1,023 | −5,530 | 0 | −40,342 | 46,420 | 7/11 | 12/7 |
| 3 | 1,888 | 792 | 294 | 426 | 0 | −1,159 | −8,238 | 2,433 | −44,581 | 47,635 | 11/12 | 17/13 |
| 5 | 1,888 | 945 | 427 | 428 | 0 | −576 | −8,163 | 4,526 | −33,101 | 110,563 | 21/10 | 27/12 |
| 10 | 1,888 | 1,117 | 592 | 447 | 0 | −146 | −8,947 | 6,492 | −42,008 | 110,563 | 22/9 | 26/15 |

**By cap kind and cap (median Δnet; improved/degraded):**

| policy | cd 2 | cd 3 | cd 5 | cd 10 |
|---|---|---|---|---|
| common:5 | −6,268 (21/91) | −6,553 (38/74) | −8,430 (28/84) | −13,587 (25/87) |
| common:15 | −389 (23/60) | −2,826 (46/62) | −1,407 (53/58) | −4,765 (48/63) |
| common:30 | 0 (36/5) | 0 (33/22) | 0 (44/16) | +4,837 (63/15) |
| common:60 | 0 (0/0) | 0 (0/0) | 0 (21/0) | +550 (66/1) |
| single:5 | 0 (59/145) | 0 (102/171) | 0 (155/165) | 0 (163/165) |
| single:15 | 0 (21/60) | 0 (61/75) | 0 (83/83) | 0 (139/94) |
| single:30 | 0 (14/2) | 0 (14/22) | 0 (22/22) | 0 (42/21) |
| single:60 | 0 (0/0) | 0 (0/0) | 0 (21/0) | 0 (46/1) |

By cap over all kinds and cooldowns: 5 days 591 improved / 982 degraded (mean −$2,304); 15 days 474 / 555 (−$807); 30 days
268 / 125 (+$544; when firing median +$1,296); 60 days 154 / 2 (+$244; fires in 159 of 2,360 pairs). Common caps (2,240
pairs): 545 / 638, mean −$1,944; single-book caps (7,200): 942 / 1,026, mean −$157.

**Risk deltas (C vs B, all pairs; lower = less risk):** marked DD lower 432 / higher 376 (mean −$10); principal loss
(liq.) lower 285 / higher 19 (mean −$50); banked DD (liq.) lower 561 / higher 448 (mean −$40). With 5-day caps the
cooldown lowers and raises each risk about equally often; with 30-day caps it raises marked DD (3 lower / 52 higher) and
banked DD (12 / 58) and loses 16 centre qualifications (0 gained). Centre risk-qualification over all pairs: both 6,618,
gained 61, lost 42, neither 2,719.

**Heterogeneity.** By pool size the mean Δnet is −$584 / −$601 / −$669 / −$348 (2 / 3 / 4 / 5 books; improved vs degraded
324/371, 529/579, 426/507, 208/207); by row type primary −$1,033 (808/840), selected −$129 (679/824); by category: both
VGT and GDX −$1,441, neither +$799, VGT only −$136, GDX only −$881. **Single-book cooldowns by book** (1,200 pairs each;
sum of Δnet over pairs): DE +$601k (149 improved / 101 degraded), DIS +$232k (148/83), ITB +$286k (175/97), IYT +$1.46M
(127/118), GDX −$2.18M (237/279), VGT −$1.53M (106/348). Sums over pairs repeat the same lots across pools: a
direction, not an amount.

## 6. Firing, windows, idle capital and redeployment

- **Firing:** 3,451 of 9,440 C arms refuse at least one decision (15,914 refusals: 0 / 2,035 / 2,996 / 4,311 / 6,572 at
  1 / 2 / 3 / 5 / 10 sessions) over 421 distinct cap-exit episodes; **0 rule violations** (no same-book funded entry inside
  any window: the minimum observed same-book gap equals N at every duration, 1 / 2 / 3 / 5 / 10).
- **Windows** (every funded cap exit of a cooled book; repeated observations across arms and pools, not independent):

| cooldown | windows | next funded ≤ 1 session | ≤ 5 | ≤ 10 | same book next | other book next | no next lot | median idle sessions |
|---|---|---|---|---|---|---|---|---|
| 1 | 16,925 | 3,339 | 6,697 | 8,655 | 10,676 | 5,979 | 270 | 10 |
| 2 | 15,812 | 1,351 | 5,252 | 7,526 | 9,125 | 6,417 | 270 | 11 |
| 3 | 15,186 | 1,304 | 4,310 | 6,732 | 8,332 | 6,585 | 269 | 12 |
| 5 | 14,672 | 1,268 | 3,444 | 5,858 | 7,700 | 6,703 | 269 | 14 |
| 10 | 14,009 | 1,070 | 2,665 | 4,277 | 6,827 | 6,859 | 323 | 16 |

  The cap-exit lots themselves are mostly winners (common caps: 36,012 of 46,178 windows, median +$3,846); the next
  same-book lot after a window is a loser slightly more often than a winner (median −$230 to −$324). The cooldown thus
  removes some losing quick reentries, but it also delays the next funded entry by several sessions.
- **CPU traces** (non-official, 400 replays: 7 representative arms of every primary row + the S1-SEL arms; every replay
  reconciled to its official detail hash): 2,553 cooldown refusals, 2,119 with the slot free (capital idle at the decision),
  434 with the slot occupied by another book. The refused trades' own virtual outcomes: 1,391 winners, 1,162 losers,
  median +$793, p10 −$4,146, p90 +$6,224 (descriptive; a refused trade's capital would have displaced other trades). By
  arm: common:5+cd:3 835 refusals (707 binding; 456 winners / 379 losers), common:5+cd:10 1,627 (1,330; 901 / 726),
  common:30+cd:3 40 (40; 7 / 33).

## 7. Matched-lot attribution and the 2020 / 2022 episodes

Sums over pairs of the matched C-vs-B lot accounting (pools share lots: the same lot appears in several pools; never a
causal profit and never an opportunity cost; residual 0 in every pair, i.e. Δnet is fully explained by changed lots,
interest and costs):

| cooldown | avoided losing cooled lots | $ | forgone winning cooled lots | $ | redeployed to other books (lots) | $ | displaced other-book $ |
|---|---|---|---|---|---|---|---|
| 2 | 708 | −1,532,027 | 1,201 | 5,256,576 | 244 | 953,474 | 226,719 |
| 3 | 1,142 | −2,507,672 | 1,693 | 7,419,518 | 354 | 1,543,420 | 515,539 |
| 5 | 1,563 | −4,287,584 | 2,186 | 8,423,773 | 384 | 1,717,747 | 563,827 |
| 10 | 2,651 | −6,299,766 | 2,771 | 10,887,386 | 592 | 2,968,254 | 891,898 |

**2020 (crash):** annual marked P&L Δ (C − B) improved in 768 pairs, degraded in 530 (mean +$421); by cooldown 91/119
(2), 153/109 (3), 244/116 (5), 280/186 (10). Avoided losing cooled lots −$4.08M vs forgone winning $6.74M; reentry
shifted to other books $3.36M, losses shifted to other books −$0.31M. **2022 (long holds):** 1,093 improved, 1,219
degraded (mean −$158); avoided −$6.91M vs forgone $13.55M; shifted to other books $2.82M, losses shifted −$1.14M. The
cooldown helps somewhat in the crash and does not help in the long-hold year; reentry did not merely move to another
book in the crash (losses moved to other books are small next to the cooled books' own avoided and forgone lots).

**Why S1 and the chronology disagree for the 5-day common cap:** in S1's full 2016–2024 run the cooldown's gains on
common:5 are concentrated in 2020 (summed annual marked Δ +$90k to +$680k over the 112 rows) while 2016–2017 (−$628k to
−$828k) and 2021–2022 (−$299k to −$445k) lose; the chronology's slices start in 2020 (and use each cutoff's own
phenotypes), so they see the crash benefit and not the 2016–2017 cost.

Representative trades: `analysis/trade-traces.md` (fixed rule: the primary-row pair common:5 vs common:5+cd:3 with the
largest C − B — DIS+IYT+VGT, +$21,371: 13 refusals, mostly losing 2020 and 2022 reentries avoided —, the smallest —
GDX+IYT+VGT, −$42,130: 19 refusals, 18 with capital idle, mostly winning GDX reentries in 2016–2017 forgone — and the
changed pair nearest the median — DE+DIS+GDX, −$12,672).

## 8. Robustness and qualification (instrumented subset, §6.2; S1-SEL apart)

- **Subset (1,120 arms):** qualified (Q1–Q6) A 65 of 112, B 55 of 168, C 267 of 840. C vs B selection robust: 840 pairs,
  253 improved, 258 degraded, 329 unchanged; median 0, mean −$1,082, p10 −$8,818, p90 +$4,147. By cooldown mean −$2,038
  (2), −$1,613 (3), −$988 (5), −$768 (10). Common caps mean −$2,000 (173 / 212); single-book caps +$756 (80 / 46).
  Qualification C vs B: gained 17, lost 25, both 250, neither 548. Robust and nominal move together; no robustness claim
  is made for uninstrumented arms.
- **S1-SEL (selected by a nominal outcome: a selection effect, reported apart):** the 8 extremes (largest and smallest
  nominal Δnet per pool size among primary-row C arms outside the subset) and their B arms. The four positive extremes keep a
  higher selection robust than their B (+$10.3k to +$17.7k), the four negative ones a lower one (−$14.5k to −$29.2k); 1 of 8 C arms
  qualifies (GDX+IYT single:GDX:5+cd:10, whose B also qualifies with a higher robust). The extremes are not
  regression-to-the-mean free: they were chosen on nominal Δnet.

## 9. Chronology (fixed policies on C19 → 2020–21, C21 → 2022–23, C23 → 2024; governance labels, never validation)

**Supported chains** (legacy support: chained net > 0 and chained marked DD ≤ $40,000) per policy, 56 pools each
(single-book policies: 180 book-pools):

| policy | fold primaries legacy | stronger passes | flat start | plain-D1 legacy | median chained net (legacy) | median 2020–21 | median 2022–23 |
|---|---|---|---|---|---|---|---|
| OFF | 0 | 0 | 0 | 3 | −8,897 | 10,396 | −23,600 |
| common:5 | 11 | 2 | 11 | 19 | 3,396 | −8,931 | 12,567 |
| common:5+cd:2 | 14 | 2 | 14 | 26 | 22,743 | 10,438 | 7,173 |
| common:5+cd:3 | 14 | 2 | 14 | 25 | 25,408 | 14,555 | 7,243 |
| common:5+cd:5 | 17 | 3 | 17 | 26 | 16,721 | 8,882 | 6,413 |
| common:5+cd:10 | 24 | 2 | 24 | 30 | 31,787 | 12,348 | 17,365 |
| common:15 | 8 | 0 | 8 | 13 | 1,535 | −16,585 | −98 |
| common:15+cd:2 … 10 | 6–9 | 0 | 5–7 | 8–12 | −17,678 … −7,115 | −28,077 … −20,294 | 1,489 … 9,571 |
| common:30 | 6 | 0 | 6 | 15 | −12,390 | −4,813 | −14,073 |
| common:30+cd:2 … 10 | 3 | 0 | 3 | 13–15 | −27,646 … −25,674 | −5,947 … −4,435 | −22,793 |
| common:60 | 11 | 0 | 11 | 12 | −2,442 | 6,161 | −11,588 |
| common:60+cd:2 … 10 | 8 | 0 | 11 | 12–15 | −69 | 6,161 | −12,387 |
| single:<book>:N (+cd) | 1–5 of 180 | 0 | — | — | −16,339 … −7,313 | 478 … 8,174 | −22,552 … −3,135 |

(the 1-session arms equal their B arms everywhere and are omitted). Full table: `analysis/tables.md`; every chain:
`analysis/chains.csv`.

**C vs B (fold primaries, legacy; chained net):** common:5 with 2 / 3 / 5 / 10 sessions improves 43 / 39 / 34 / 35 of 56
chains (median +$9,875 / +$7,227 / +$2,354 / +$8,454; support gained 5 / 5 / 6 / 15, lost 2 / 2 / 0 / 2), driven by the
2020–21 slice (median +$10k to +$16k) while 2022–23 is slightly worse at 2–5 sessions. common:15: 25–34 improved, 22–31
degraded; common:30: 5–10 improved, 45–48 degraded (support lost 3); common:60: 10 / 20 (support lost 3). Single-book:
5- and 15-day caps more often improved than degraded (mean +$1.4k to +$4.0k), 30- and 60-day caps more often degraded.
The plain-D1 bank shows the same pattern more strongly for common:5 (42–50 of 56 improved, median +$20.5k to +$28.4k;
support gained 7–13, lost 1–2) and the opposite for common:15 (15–19 improved, 36–41 degraded).

**Stronger criterion** (A04C, carried forward: complete chain; every fold configuration passed its own pooled training gate;
chained net > 0; chained marked DD ≤ $40,000; every slice principal loss (liq.) and reset banked DD (liq.) ≤ $25,000 from
the CPU diagnostic): 494 chains have every GPU-observable component; all 494 were replayed (1,482 slice replays, 0
mismatches, none "not established" by budget); **77 pass, 417 fail on a slice risk**. Passes: fold primaries 2–3 pools
per common:5 policy (DE+ITB, DE+VGT; ITB+VGT also at 5 sessions) in both conventions; plain-D1 2 pools at common:5 and 8
pools at common:5 + 2 / 3 / 5 / 10 sessions, 2–3 pools at common:15 policies. No passing chain without a cap; none with a
30- or 60-day cap. **Continuous banked DD (liq.) across the boundaries** of the replayed chains: median $29.9k–$32.6k by
group; ≤ $25,000 in exactly the 77 chains that pass (the same set). The A arm's slice risks are A04C's sealed B0-S0 replays.

**Interpretation and multiplicity:** 1 + 6 (4 + 4k) fixed policies per pool × 56 pools × 2 banks (21,360 policy × cutoff
configurations), one market path, pools sharing books and lots: counts of supported chains are labels with denominators,
not evidence that a cooldown would have been selected in advance. The policies that look best (common:5 + cooldown) are
exactly those whose 2016–2024 S1 outcome is worst; nothing here is a causally selected procedure.

## 10. Accounting, throughput and storage

| | Value |
|---|---|
| Official GPU evaluations (ledger) | **1,543,973** of 2,000,000 (requested 1,535,534 + parity subjects 8,148 + smoke 291); 291 jobs, 0 failed, CPU-scored 0 |
| Including the interrupted pilot attempts | **1,544,462** (+402 recomputed after the unit-SIGKILL lost its archive, +87 gate items of the three resumed attempts); 256 items in flight when gb14 was killed never completed |
| Planned upper bound | 1,543,940 (exceeded by 33: the S1-SEL reserve formula counted one row's centres per job; disclosed AM2) |
| Non-official CPU diagnostic | 1,882 of 5,000 replays (traces 400, chains 1,482); 0 mismatches |
| GPU job wall time | 35,050 s (9.7 h): S1 704 s (1,038 requested/s), F19 147 s, F21 12,681 s, F23 11,988 s, F24 9,289 s (16–25/s: every slice item a full run with detail), P0-DET 205 s, S1-SEL 37 s |
| Elapsed | pilot 03:02:43Z → 04:00:23Z; chain 04:06:33Z → 13:45:11Z; CPU diagnostic → 15:32:01Z (2026-12-08); assignment start 2026-12-07T16:45:25Z (brief read) |
| Archives | 291 compressed at close (24 restore tests), 6.68 GB → 315 MB (4,352 → 205 B per archived evaluation); 0 uncompressed left |
| Disk | start 261.6 GiB available; lowest 191.6 GiB (Phase 14 campaign), 254.7 GiB during the A04D study; final in `SUMMARY.md` |
| Committed results | sealed records and job directories 1.78 GB (git-compressed about 7.7×); D19 exports 3.04 GB git-ignored (write-once cache) |

Per-stage table and chain step times: `analysis/throughput-storage.md` / `.json`.

## 11. Interpretation, recommendation and limits

- **What the cooldown does:** it removes some quick losing reentries after a cap exit, especially in crashes, but it
  equally removes quick winning ones and mostly leaves the capital idle (83 % of refusals met a free slot). Because cap
  exits are themselves mostly winners exiting into continuing moves, a short cap plus a cooldown amounts to exiting
  winners and then waiting: on 2016–2024 this costs more than it saves, except in 2020.
- **Include / exclude / defer:** **defer.** Not as a default or a common policy (median 0, mean negative at every
  duration; short caps hurt most). Keep the accepted capability and its conditional per-book genes available to SD03/A05
  only as a jointly searched per-book option (cap × cooldown), judged by the causal chronology and the stronger criterion,
  never chosen on a slice; the books where it looks useful (IYT, DE, ITB, DIS single-book; long caps) and harmful (GDX,
  VGT) differ, and the 2020-driven chronology gain for common:5 is a single-episode pattern.
- **Uncertainty:** 11,440 arms × 2 starting rows × one market path; pools share books and lots; best-of-many patterns;
  the chronology repeats development folds and its C24 outcomes are not validation; repeated observations are not
  independent episodes; matched-lot sums are accounting.
- **Limits and missing diagnostics:** emergency OFF throughout (interaction covered only by acceptance tests); 1-session
  cooldown never exercised by the data; mixed cap/cooldown vectors not searched (A05); the slice-selection neighbourhood of
  A03/A04 was not evaluated in the fold jobs (pre-freeze note); robustness exists only for the 1,120 instrumented arms and
  the 16 S1-SEL arms; the CPU traces cover 7 arms per primary row; a full repository test suite outside the training-only
  sandbox was not run.

## 12. Sealed-data access audit

| Check | Result |
|---|---|
| Door openings | 1,832 (D19 56, D21 550, D23 550, D24 676; official and diagnostic); 2–5 symbols each; COPX 0; FULL / validation 0; door last ≤ 2024-12-31 in every opening (`lastAfterDevelopment` 0) |
| Latest row read | 2025-01-01T00:56:00Z UTC = 2024-12-31 19:56 ET, the last extended-hours minute of the 2024-12-31 session inside D24's verified byte prefix |
| Canonical files | `data/<SYM>/data.csv` not read by any A04D path; the all-studies preflight not run; the A04D study preflight pins the D24 door files |
| Acceptance | all data-reading steps in the training-only sandbox (nothing after 2024-12-31; COPX not bound) |
| Analysis, traces, reports | sealed records and reconciled CPU exports only |
| Unexpected accesses | none recorded (`results/data-access-disclosures.jsonl` was never created) |

## 13. Deviations, amendments, errors and retries

- **AM1** (sealed code amendment): the pilot check's fold-anchor count; failed check preserved; re-check PASS. **AM2**
  (disclosure): the S1-SEL reserve and the evaluations outside the ledger; post-chain tools. Pre-freeze notes: the
  integration, and the adoption's objective roles (A04's four).
- **Retries:** none in the official chain beyond the pilot's three planned interruption tests (graceful stop, unit SIGKILL,
  GPU-server SIGKILL; each resumed and identical). The failed first pilot check was not rerun; a corrected check was
  sealed under a new name.
- **Errors:** 0 failed jobs; 0 CPU-scored; 0 reconciliation mismatches; 0 rule violations; 256 items in flight at the
  deliberate server kill.
- **Formatting:** eslint reports 98 Prettier formatting warnings (0 errors) in the frozen A04D code; not reformatted (any
  change to the frozen closure needs a sealed amendment).
- Engineering corrections during Phase 14 (before its record; documented there): report wording (benchmark seeds, the
  pool median, the lowest free space), a documentation typo (gb13 → gb14 in Phase 14's RUN_COMMANDS), the preserve script's
  pattern. None touched a pinned file after the record.
