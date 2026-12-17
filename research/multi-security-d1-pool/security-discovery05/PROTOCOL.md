# MSD1-SD05 — protocol 1.0.0: evidence-only freeze of 60 D1 pool compositions

**Status:** frozen before any addition is computed (hash in `freeze/protocol-freeze.json`). Machine-readable rules:
`RULES.json` (same version; its hash is frozen together with this file). Brief: `brief/BRIEF.md`
(sha256 `cf3d7ed889bbea2a1b62ff2958a8cfe81335235a50b3535db2ab227a0077d874`), §4–§6.

**Optimization standard:** version 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`
(`docs/research/OPTIMIZATION_STANDARD.md`; scope `diagnostic`; `STANDARD_ADOPTION.json`). No search, no
optimization and no strategy evaluation: deterministic transformations of sealed SD04 records only.

## 1. Question, scope and evidence class

- **Deliverable.** An immutable list of 60 distinct security sets (compositions) for a later joint optimization
  (A05A, separately authorized): all 40 of SD04 Shortlist B plus 20 additions outside B in the slot groups of brief §4.2
  (5 / 5 / 3 / 4 / 3). Membership only. No phenotype, feature setting, cutoff rank or SD04 centre becomes an A05
  parameter.
- **Evidence.** Sealed SD04 records only (§3). No market data, no replay, no evaluation, no GPU, no new cutoff. Nothing
  after 2024-12-31 is read (the SD04 records end there).
- **Retrospective, evidence-informed design.** These rules were written after reading SD04's final `REPORT.md`,
  `RANKINGS.md` and `NEXT.md` (which publish the top of the rankings, the chain table and the Shortlist C proposal).
  The rules are therefore retrospective and evidence-informed (brief §4.1). The *additions* themselves are computed only
  after this protocol and `RULES.json` are frozen and committed. Each rule cites its historical source (§6).
- **Conditional chronology.** The 60 are informed by full SD04 development results (2016-01-04 → 2024-12-31) and by
  the broader discovery history (SD01–SD03). Chronology on this retrospectively selected universe is conditional. No
  claim of independent validation, future profitability or deployment readiness.

## 2. Unchanged decisions

Universe DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB; one to five distinct securities, equally eligible; no
COPX, technology-heavy additions or new securities; no Growth, cooldown search, A04E, execution-realism work, new
feature or allocator search; `re-40-25-25@1.0.0` (marked DD ≤ $40,000; per-lot principal loss ≤ $25,000; banked DD ≤
$25,000; liquidation basis) with the $35,000 report-only flag; SD04's chain definitions (PROTOCOL.md 1.0.0 §9.2);
C24 is the final development selection. SD04's qualification and labels are never altered.

## 3. Inputs (pinned; `RULES.json` `inputs`)

All under `research/multi-security-d1-pool/security-discovery04/`, each listed with its sha256 in SD04's sealed
`CHECKSUMS.sha256` (verified before use):

| Input | Used for |
|---|---|
| `NEXT.md` | Shortlist B (§2 table, parsed; 40 names) |
| `analysis/rankings.json` | per-subset overall rank, separate-ranking positions, C24 selection summary, chains (legacy, flat), trades |
| `results/C24/selection.json` | raw C24 selections, abstentions and the robust order of the 895 qualified centres |
| `results/C19/selection.json`, `results/C21/selection.json`, `results/C23/selection.json` | fold selections (chain completeness, the G5 strata) |
| `results/chronology/chains.json.gz` | raw chain records: parts, cross terms, slice caps, continuous banked DD (legacy) |
| `analysis/C24-tested.json.gz` | the 2,446 P2-tested C24 centres: strata S1–S7, qualification, lots |
| `analysis/exports.json` | SD04's predeclared export subjects (reference only; cross-check of rescue/control/median rows) |

## 4. Reconciliation (before any selection; any failure stops the freeze)

- **R1 identity.** Canonical identity of a set = its unordered set of tickers; canonical name = tickers in universe
  order joined by `+`. Every SD04 subset string must equal its canonical name (the original book order is SD04's string
  order and is kept as `bookOrder`). Exactly the 1,023 non-empty subsets of size ≤ 5 of the universe, each once, in
  every input that lists subsets; sizes 11 / 55 / 165 / 330 / 462; no alias, duplicate, unknown ticker or missing
  record.
- **R2 C24.** 606 selections and 417 abstentions in `rankings.json` and in `results/C24/selection.json`, with
  identical selected centre keys per subset.
- **R3 chains.** Legacy-basis chain classes 8 strict / 12 legacy-only / 184 unsupported / 819 incomplete / 0 blocked,
  identical per subset in `rankings.json` and `chains.json.gz`; complete chains = subsets selected at C19, C21 and C23
  (204); RANKINGS' 775 incomplete + 44 nominal-only = 819.
- **R4 B.** 40 distinct canonical names; sizes 11 / 12 / 8 / 6 / 3; all 8 strict subsets included.
- Missing data are never read as zero return; an abstention is never read as a proven failure of joint optimization.

## 5. Selection of the 20 additions (`RULES.json` `groups`)

Candidate pool P = the 983 subsets not in B. Groups are processed in table order G1 → G5 (the default priority of
brief §4.2). Within a group, candidates are taken in the group's order; a candidate already selected by an earlier group
is logged as an overlap (it keeps a secondary label) and the next eligible candidate is taken.

**Feasibility guard (coverage of scarcer categories).** Before a group accepts a candidate, every later group must
still have at least its quota of eligible, unselected candidates without it (checked per group; G4's 2 + 2 source split
follows its own fill rule). A candidate that would break this is skipped for the current group (logged `deferred for
coverage`) and remains available to later groups. If a group cannot fill its quota, the freeze stops with a
demonstrated shortfall and a proposed smallest change for the owner (no padding, no silent quota change).

| Group | Slots | Eligible (in P) | Order (ascending unless stated; every order ends on overall rank, then canonical name) |
|---|---:|---|---|
| G1 omitted strong nominal or robust leaders | 5 | in SD04's published top 20 of the robust ranking or of the nominal ranking (`positions.robust` ≤ 20 or `positions.nominal` ≤ 20) | the better of the two positions (missing = ∞), then the other position |
| G2 profitable chronological risk near-misses | 5 | complete legacy chain (C19, C21, C23 all selected; not blocked), legacy chained net > 0, not strict | worst single excess over a cap in dollars, then total excess, then legacy chained net (descending) |
| G3 promising legacy-supported or incomplete pools | 3 | legacy chain label legacy-only, or legacy chain incomplete with a C24 selection | SD04 overall rank |
| G4 rescue and control representatives | 4 (2 rescue + 2 control) | a P2-qualified C24 centre from stratum S6 (rescue) or S7 (control) in `C24-tested.json.gz` | per source: the rank of the subset's best such centre in the C24 robust order (`results/C24/selection.json` `ranking`); rescue processed first; a set with both probes counts once |
| G5 weaker representatives for from-scratch search | 3 (one per stratum) | any remaining set of P | per stratum, the median member by overall rank (see below) |

- **G1 report labels.** `neighbourhood-supported` (robust position ≤ 20), `exceptional centre` (nominal position ≤ 20
  and robust position > 20 or missing), or both. Shown with eligibility, C24 qualification, the centre vs robust R
  gap, the number of qualified centres and risks, separately.
- **G2 excesses** (legacy, continuing basis; SD04's strict definition): chained marked DD − $40,000; per slice principal
  loss (liq.) − $25,000; per slice banked DD (liq., slice reset) − $25,000; each floored at 0. Worst = the largest;
  total = the sum; affected slices and failed caps are listed. Flat-start results are reported beside them, separately.
- **G3** states exactly what passed, failed or was unavailable (folds abstained, chain parts, slice caps) and the
  independent reason for a joint fit.
- **G4 split.** 2 + 2; if one source has fewer than 2 eligible candidates, the other fills the rest (logged).
- **G5 strata** (processed W1, W2, W3): W1 = subsets with a C24 selection; W2 = C24 abstentions selected at C19, C21 or
  C23; W3 = subsets never selected at any cutoff. The stratum's members over all 1,023 subsets are ordered by overall
  rank; the target is the lower median (index ⌊(n − 1) / 2⌋). The target is taken if eligible, else the nearest eligible
  member by index distance (ties: the better rank). No winner selection: the median by construction.
- **Audit examples** (brief §4.2; not guaranteed slots): DE+GDX+XME+SLV+KBE, DE+GDX+XME+XLV+KBE, DE+GDX+XME+KBE+ITB,
  DE+GDX+XME+KBE+XBI, GDX+XME+SLV+KBE+XBI, GDX+XME+SLV+XLV+XBI, DE+XLB+EWA+SLV+XLV, DE+GDX+IBB+XME+ITB: evidence,
  eligibility and position in every group, disposition and reason.
- **Logs.** Per group: the accepted rows, the overlaps (already selected, by which group), deferred rows, and the five
  nearest excluded alternatives with their evidence.

## 6. Historical sources of the rules

| Rule | Source |
|---|---|
| B = 40 retained; 20 additions 5/5/3/4/3; table-order priority; overlap, replacement and shortfall rules | SD05 brief §4.2; OPS01 brief (Gate D3 decision 3); ROADMAP 2026-12-15 |
| Top-20 leaders (G1) | SD04 `RANKINGS.md` "Separate rankings (top 20 each)"; Shortlist C proposal "the rest of the C24 robust top 20" (SD04 NEXT §2) |
| Chain completeness, legacy/strict labels and caps (G2, G3) | SD04 PROTOCOL.md 1.0.0 §9.2; `src/multi-security-d1-pool-a04c/chains.ts` |
| Rescue S6 / control S7 probes, the C24 robust order (G4) | SD04 PROTOCOL.md §6 strata; Shortlist C "top 5 rescue and top 5 control qualifiers"; `results/C24/selection.json` `ranking` |
| Median representatives (G5) | SD04 export rule "per-size median representative" (`analysis_core.ts`); Shortlist C "one median representative per size" |
| Overall rank | SD04 `analysis_core.ts` `overallRanking` (predeclared before the SD04 campaign) |

## 7. Continuous-risk classification (supplementary; report-only; never a requalification)

For every complete chain, legacy (continuing) and flat-start bases kept separate:

- **Continuous marked DD** = SD04's chained marked DD (A01/A03 chain: the running peak over observed marks is carried
  across slice boundaries, `sequential.ts` `chain`): the maximum over slices of the in-slice drawdown and the cross
  term from an earlier peak. Cumulative through slice k = the maximum of those terms over slices 1…k (exact: the same
  formula truncated; the full-chain value is recomputed and must equal the sealed value).
- **Continuous principal loss** = the maximum over the chain's slices of the slice principal loss (liq.). Principal
  loss is a per-lot measure (maximum over funded lots of the lot's worst liquidation loss of its principal;
  `src/risk-envelope/policy.ts`), not a path drawdown, so the chain value is exactly that maximum. Cumulative through
  slice k likewise.
- **Continuous banked DD** (liq.) = the sealed `continuousBankedDdLiq` (A04D rule: no reset at the boundaries).
  Available for the 204 legacy chains; **unavailable** for flat-start chains (not computed by SD04) and for cumulative
  values through slices 1 and 2 (the slice paths were not retained); never inferred from per-slice maxima.
- **Classification.** Pass if continuous marked DD ≤ $40,000, continuous principal loss ≤ $25,000 and continuous banked
  DD ≤ $25,000; the $35,000 banked flag reported; positive chained net shown separately; previously strict chains that
  fail are highlighted. Diagnostic: DE+XBI legacy continuous banked DD must equal $54,511 within $1.

## 8. Further analysis (report-only)

Nominal centre net, selected-centre net, neighbourhood robust R, confirmation P10/P50/P90 and forward-slice returns are
kept distinct (R = ½ P50 + ½ P10 of 2 × 128 selection draws; confirmation decides qualification and never ranks).
Where the records support it: drawdowns, principal loss, occupancy, lots, net per held session, book contribution
(largest book share), the best calendar year's share of booked lot net (lot nets by exit year, from the C24-tested
lots of the selected centre; a book or a year holding ≥ 50 % is flagged as over-reliance), counts and Wilson intervals. Exposure by size, symbol, high-overlap cluster (single
linkage at Jaccard ≥ 0.6 between sets of size ≥ 3) and group; B versus the 20. Comparators only with equivalent
period, economics and capital (N/original = N/emergency, nominal 2016-01-04 → 2024-12-31, SD04 REPORT §8), and only
against nominal centre figures.

## 9. Reproducibility, verification and sealing

- Deterministic code (`tools/multi-security-d1-pool/sd05/`), standard library only; canonical JSON (sorted keys,
  compact separators, ASCII); the reproducible content hash excludes timestamps and absolute paths.
- An independent verifier (separate code, reading the raw sealed records rather than the selector's outputs or
  `rankings.json` where a raw record exists) reconstructs the 60 and asserts: 60 unique sets; exact B membership; 20
  additions with 5/5/3/4/3; all singles; all 8 strict chains; sizes 1–5; valid source links; eligibility; zero forbidden
  tickers. Determinism: identical hashes over reruns with permuted input order; synthetic tie fixtures.
- The canonical freeze is sealed (sha256 sidecars, `CHECKSUMS.sha256`, read-only). No post-freeze substitution without
  an explicit owner decision recorded in `AMENDMENTS.md`.

## 10. Execution

A supervised campaign (`docs/research/CAMPAIGN_OPERATIONS.md` 2.1.1) chains preflight, selection, analysis,
verification, reporting, sealing, storage accounting, commit/push, packaging and the terminal owner gate **Gate SD05**.
Zero strategy evaluations and zero GPU time are charged. Nothing after the gate starts; A05A is not begun.
