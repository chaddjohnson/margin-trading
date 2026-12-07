# MSD1-A04C — causal selection design for A05 and SD03 (a proposal; nothing here is authorized)

Status: **design proposal** from A04C's evidence (`REPORT.md`). It specifies how chronology becomes part of candidate
selection in a future official joint optimization. Every number below is an estimate from measured throughput, never an
authorization; A05 and SD03 need the owner's briefs, budgets and (where marked) engine work with fresh acceptance. COPX is
excluded; A04E is cancelled (canonical fills); no six-book pool at any layer.

## 1. What A04C established that the design must respect

1. **The pooled training gate alone has no predictive power for the episode that decides the chronology.** Every C19
   configuration that passed a centre gate on 2016–2019 breached $40,000 on 2020–21 (45 of 45), as did those that failed
   (11 of 11). A design that only adds training-period risk caps will not fix the chronology.
2. **Two episodes decide everything:** the 2020 crash (sequences of losing dip-buys in a correlated crash; one slot cannot
   diversify) and 2022 (long holds without a time exit). Any selection objective must face an explicit, declared stress of
   these mechanisms — and must not be tuned on the slices that contain them.
3. **Selection among near-equivalents is noise:** training-equivalent members (within 1–15 % of robust net) span tens of
   thousands of dollars on the next slice, with no rank correlation. Picking the single maximum is the wrong statistic.
4. **Structure matters more than the pick:** the plain-D1 family lowered the chained DD in 55 of 56 pools; maximin
   "no losing year" selection chose trend holders and failed badly in 2022; prior-only cap choice preferred long caps.
5. **The legacy chain is a governance approximation** (adopted lots, cross-boundary compounding). A flat start at each
   boundary raises net (+$8.6k vs −$8.9k median) without changing any verdict.

## 2. What exists, what needs a study adapter, what needs approval

| Piece | Status |
|---|---|
| D1-only pools of 1–5 books, per-book phenotypes, per-book unconditional hold cap OFF/fixed/searchable (1–3,650 d), per-book emergency OFF/fixed/searchable, on the official GPU with parity (Phase 13 `50f66897…`) | **exists** (accepted, on `main`) |
| Byte-prefix training doors D19/D21/D23/D24 (A01 pins); the canonical chain (`sequential.ts chain`); `fundFrom` (flat start) | **exists** |
| The joint Latin-hypercube pool neighbourhood (A03 instrument), Q1–Q6 qualification, A01's NL0-style lanes for one book | **exists** (A03/A01 code); a pooled NL0 lane needs the adapter below |
| Per-cutoff joint pooled search orchestration (A01's per-cutoff chain generalized from one book to a pool; sealed fold selections committed before the next door) | **study-level adapter** (no engine change) |
| The pooled training gate G_T, a declared crash-exposure instrument (§4.3), selection manifests, the procedure-level inner check (§4.4) | **study-level adapter** (report items or study gates declared in the protocol) |
| A post-cap cooldown (A04D) | **engine change + fresh acceptance + owner brief** (approved in principle; not before A04D) |
| A causal two-configuration transition (the previous configuration's open lots run under their own rules until flat while the new one waits) | **engine change + fresh acceptance** (proposal, §6) |
| Any new mandatory gate in the standard (e.g. a crash-stress gate) | **owner approval** (a departure or a new standard version) |
| Official GPU searches, their budgets, opening the validation window | **owner authorization** per stage |

## 3. The cutoff algorithm (pseudocode; one universe, one cutoff at a time)

```text
for cutoff c in [C19, C21, C23, C24]:                     # training door D(c) ends at the cutoff close
    U_c  = eligible_universe(c)                           # §4.1: causal liquidity / data-quality screen on data ≤ c
    P_c  = candidate_pools(U_c)                           # 2–5 books; never COPX; never 6+; fixed-topology track and/or
                                                          #   topology track (§4.2)
    for pool p in P_c:
        Bank(p, c) = joint_search(p, door=D(c), seeds=seed(c, p, lane), budget=B_stage)   # official GPU, §5
        Bank(p, c) ∪= frozen seeds/benchmarks (A01 roles at c, A03/A04 C24 rows only as INFORMED seeds, labelled)
        for x in Bank(p, c):
            T(x) = training evidence on D(c): centre; pooled selection/confirmation neighbourhoods; three caps;
                   crash-exposure instrument (§4.3); sub-period statistics (§4.4)
        E(p, c) = { x : gate(T(x)) }                      # §4.5; no relaxation when empty
        choice(p, c) = rule(E(p, c)) or ABSTAIN           # §4.6; deterministic ties; region-level, not the single max
    if topology track: choice*(c) = topology_rule({choice(p, c)}) or ABSTAIN
    seal + commit { c, D(c) pin and last row, U_c, P_c, bank ids, T digests, choices, scores, reasons, policy hash }
    -- only now open D(next(c)) --
    evaluate choice on the next slice (continuous run from 2016-01-04; slice boundary at the cutoff close)
chain the slices: legacy label + proposed three-cap label (§5) + flat-boundary variant (§6); report abstentions apart
C24's choice is the frozen candidate for the (separately authorized) retrospective validation; it never claims the folds
as its own out-of-sample evidence beyond the procedure-level verdict.
```

## 4. Components

### 4.1 Causal universe eligibility (SD01/SD02 interface)

Uniform, frozen thresholds applied with data ≤ c only: minute-bar coverage, median dollar volume, minutes to fill $100k at
5–10 % participation by slice (A04B's diagnostics), splits and data quality. A full-development discovery shortlist is fine
for the final frozen holdout but confers no walk-forward validity; a walk-forward claim needs the screen re-run at each
cutoff. COPX stays excluded regardless of later liquidity. IYT carries A04B's borderline flag.

### 4.2 Candidate pools

- **Fixed-topology track:** a declared list of research subjects (e.g. a stratified sample across sizes 2–5 and the four
  VGT/GDX categories; balanced original six-symbol and expanded pools). Comparing many fixed subjects on development folds
  carries multiplicity: the report counts subjects and never picks "the best" afterwards as if causal.
- **Topology track (optional):** at each cutoff choose the pool itself from training evidence only (A04C's arm U). A04C's
  U was the most overfit arm (maximum of ≈ 900 training nets); if used, rank by a region-level robust statistic and keep
  a fixed small candidate list per cutoff.

### 4.3 Training-only objective and instruments

- **Objective (unchanged principle):** pooled robust net = ½ median + ½ p10 of the pooled **selection** neighbourhood
  (A03 instrument, joint per-book perturbations), centre and neighbourhood under the three caps
  (`re-40-25-25@1.0.0`); confirmation families decide qualification only.
- **Crash-exposure instrument (new; declared, training-only):** for every finalist, the standard §5.9 D1 maximum-hold-window
  tail stress per book **and a pooled replay of a declared stress path** — the training window's own worst broad decline
  (e.g. 2018-Q4 at C19, 2020-Q1 from C21 on) and, where data exist, pre-2016 history of the same symbols (disjoint data;
  A01 fetched pre-2016 Yahoo daily data for exports) — reporting the pooled loss of a funded sequence of dip-buys through
  the episode (one slot, all books signalling). **Initially report-only**; turning it into a gate is an owner decision (a
  departure) and must be fixed before any search.
- **Hold-structure statistics (report-only):** share of training net from lots held > 60 days, the largest lot's share,
  the open-lot share at the cutoff (§5.9), mean/max hold. A04C: the 2022 failure is the long-hold structure.

### 4.4 Inner chronology

- **Procedure-level inner check (genuinely out-of-sample inside the later training window):** at C21 the procedure's own
  C19 selection and its 2020–21 result are known; at C23, C19 and C21; at C24, all three. Report them as the inner record
  of the *procedure* and, if the owner approves, use them only to choose between a small number of predeclared procedure
  variants (e.g. "plain-D1 arm" vs "full arm") — never to tune parameters.
- **Sub-period statistics** of the training window (annual nets, the worst year) are in-sample; A04C showed that ranking
  by them (maximin) selects trend holders. Report, do not rank.
- C19 (4 training years, no crash) is too shallow for nested selection; treat it as the first outer fold, not as an inner
  tuning fold.

### 4.5 Gate (eligibility)

Q1–Q6 as A03 on the pooled instrument, plus G_T's "every book funded" (Q6) and the three caps on the centre and the
confirmation p90. A04C: the centre gate alone is not predictive; it is necessary hygiene, not chronology.

### 4.6 Selection rule and ties (region-level)

- Rank by selection robust net **of a region**, not of a point: among eligible candidates within 2 % of the best robust net,
  prefer the one whose neighbourhood median slice-insensitive statistics are best — concretely the candidate with the
  highest confirmation p10 among the top cluster (a predeclared rule; no new weights). A04C's N10 shows that the single
  maximum is not better than its near-equivalents on the next slice.
- Ties: lower centre banked DD (liq.), lower marked DD, lower principal loss (liq.), fewer active controls, canonical id.
- **No eligible candidate → abstain (cash)**; never relax a cap, never substitute a later winner; abstentions and coverage
  reported apart from support.

### 4.7 Feature arms (matched; A05)

All eligible D1 parameters of every constituent independently searchable within the approved canonical domains (no frozen
standalone values; A01/A03/A04 phenotypes only as informed seeds or benchmarks). Matched arms with the same seeds and
budgets: **baseline** (cap OFF, emergency OFF); **hold-only** (per-book cap OFF or {5, 10, 15, 20, 30, 45, 60, 90, 120,
180} d); **emergency-only** (per-book ON/OFF with the fixed policy `{family: 'AND', tBps: 975, n: 1, rBps: 100}`,
virtual and funded, Phase 11 semantics); **combined**; **plain-D1 protected arm** (family A, A04C's S2 evidence); cooldown
OFF/{1, 2, 3, 5, 10} sessions only after A04D's acceptance and a new brief. No emergency numerical re-optimization at
first.

## 5. Chronology label for A05 (proposal)

Keep the legacy label unchanged for comparability (complete; chained net > 0; chained marked DD ≤ $40,000). Report beside
it the **proposed stronger prospective criterion**: every fold choice passed its training gate on its own door; chained
net > 0; chained marked DD ≤ $40,000; in every slice principal loss (liq.) ≤ $25,000 and reset banked DD (liq.) ≤
$25,000; plus the $35k flag. A04C retrospectively: 1 of all arm-pool chains meets it (S1 DE+ITB); S0 0 of 56. Whether the
proposed criterion becomes the consequence rule of A05 (standard §1.8) is the owner's decision before A05's freeze.

## 6. Boundary policy (proposal)

- Default for A05 reports: the **flat start** (fundFrom = the slice's first session; existing option) beside the legacy
  chain, with the previous slice's lots closed at the boundary close (5 bps each). A04C: +$2.5k per slice median, no verdict
  change.
- **Causal carry-forward (needs engine work, proposal only):** the previous configuration keeps managing its open lot under
  its own rules until flat; the new configuration's funding starts at that instant (its virtual books warm from 2016).
  Minimal design: a pool option `transition: { previous: PoolCandidate, until: 'flat' }` evaluated by running the previous
  configuration's open lot to its exit, then `fundFrom` = that exit instant for the new configuration; CPU reference first,
  CUDA counterpart and parity before any official use.

## 7. Costs, throughput and storage (estimates from measured figures)

| Item | Measured basis | Estimate |
|---|---|---|
| Standalone NL0-style search, one book, one cutoff | A01: 103.9 M requested over 7 × 4, 12.6 GPU-job hours | ≈ 3.7 M evaluations, ≈ 27 GPU-job minutes |
| Pooled evaluation throughput | A03: 935 (5 books) – 1,243 (1 book) fresh/s, host-bound | ≈ 1,000 evaluations/s |
| Joint pooled search, one pool, one cutoff (NL0-like schedule, pooled) | scaled from A01 | ≈ 4 M evaluations ≈ 1.1 GPU hours |
| Full per-cutoff joint search, 56 pools × 4 cutoffs | — | ≈ 900 M ≈ 250 GPU hours — **not recommended** |
| Staged plan (below) | — | ≈ 130–170 M ≈ 36–47 GPU hours |
| Archive bytes | A03: 23.57 GB raw / 5.99 M evaluations (3.9 KB each); zstd ratio 0.098 | per 4 M job ≈ 16 GB raw → 1.6 GB compressed at close |
| Free disk | 260.5 GiB now; reserve 100 GiB, warning 120 GiB | staged plan: one job raw (≤ 16 GB) + ≈ 60 GB compressed archives (160 M × 0.38 KB): fits with per-job compression at close |

**Staged plan (proposal; each stage a separate owner decision):**
1. **Stage 0 (cheap, CPU or GPU, causal):** at each cutoff, fixed-bank pooled training screening of all eligible pools
   (A04C-like: 2,686 replays took 2 minutes on the CPU) → per cutoff a frozen short list of 6–8 pools by the region-level
   rule, with a predeclared rescue/control sample of 2 pools per cutoff.
2. **Stage 1 (official GPU):** joint per-cutoff searches on the short lists, matched arms baseline + hold-only (2 arms × 8
   pools × 4 cutoffs × ≈ 2.5 M ≈ 160 M evaluations ≈ 44 GPU hours, or 1 arm ≈ 22 h): fits the owner's indicative 24–48 h.
3. **Stage 2:** confirmation of finalists (A03 instrument: ≈ 642 evaluations each), the crash-exposure instrument, the
   chain, then the decision whether emergency/cooldown arms are worth their budget.
4. **Later (A10–A12, separate authorization):** the frozen C24 choice evaluated once on the sealed retrospective window.

## 8. Benchmarks (design; no run in A04C)

- **N/original** (VGT D1 + GDX D1 + VGT Growth, the program's reference) and **N/emergency**: development-window marked
  net **$388,031.02** at 2024-12-31 for both (identical through that date), N/emergency marked DD $19,459.83 through it
  (sealed verification, `docs/integrations/2026-12-03-n-emergency/REPORT.md` §2; one $100,000 slot). Their selection used
  validation-era information (informed), so they have no independent chronology; compare only on the same capital, costs
  (5 bps per side), interest (11 %), dates and risk definitions, verified at the time (A10–A12). A pooled candidate must
  materially exceed them on comparable development *and* chronology evidence without relaxing any cap; a later benchmark
  comparison is never a reason to loosen a limit.
- **A04C's reference arms** stay benchmarks for the method: S0 (0 of 56 supported), S2 plain D1 (chained DD lower in 55 of
  56), S4 prior-only caps (4 of 56, none within three caps).

## 9. What remains unproven

- That any D1 pooled procedure survives a 2020-type crash under the three caps: no A04C arm did in more than a handful of
  pools, and none can be distinguished from multiplicity.
- That joint optimization improves generalization rather than fitting more parameters: untested (A05's matched arms).
- That a crash-exposure instrument predicts the next slice: proposed, not validated.
- That the expanded universe (SD01–SD05) changes the one-slot exposure: untested; more symbols do not diversify one slot
  in a correlated crash.
