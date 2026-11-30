# Protocol — D1 downside protection, Assignment 1: development-only fixed-phenotype screening (S6)

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 and the design hash (written and
committed before any screening variant is evaluated). Afterwards it is never edited; changes go to `AMENDMENTS.md`
(append-only). This protocol governs only this assignment's screening (stage S6) and freezes the optimization domains of
Appendix A. The later optimization campaign has its own proposal (`OPTIMIZATION_PROTOCOL_PROPOSED.md`) for the user's
review; it is not authorized here.

## 0. Standard adoption

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` version `5.0.0`, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` |
| Read / adopted (UTC) | 2026-11-30T21:41:03Z / at the freeze (`STANDARD_ADOPTION.json`) |
| Adoption manifest | `research/d1-downside-protection/STANDARD_ADOPTION.json` (`npm run research-preflight -- --study research/d1-downside-protection`) |
| Scope | `diagnostic` (no search, no selection, development data only) |
| Brief | `research/d1-downside-protection/brief/BRIEF.md`, sha256 `795302a59d201a2ca365501b96a6afe620f07ba5c774cab2581c359529766943` |
| Branch / base commit | `research/d1-downside-protection` from `main` `ef0014bc` |
| Evaluation backend | non-official CPU diagnostic (`GPU_POLICY_PURPOSE=diagnostic`, `node --no-maglev`), the authoritative TypeScript engine; justification in AD3. A CUDA port of RC 3 is cross-checked on the identical design in S7 with purpose `parity-test` (never official) |
| Reference method | none |

### Adaptations and departures

| ID | Standard § | Kind | What and why | User agreement |
|---|---|---|---|---|
| AD1 | §2.3–§2.5 | adaptation | No roles, no primary, no Pareto selection: the screening selects, ranks for adoption and excludes nothing (brief §7: "not a full genetic re-optimization"; "Do not use a fixed-phenotype failure as the sole reason to exclude a family") | — |
| AD2 | §4, §1.8 | adaptation | No search and no chronological verdict: fixed, prespecified grids on fixed incumbents over the development door only; earlier-cutoff folds belong to the later campaign | — |
| AD3 | §9.1, §9.8 | adaptation | CPU evaluation under the non-official purpose `diagnostic`. The screening is not an official evaluation in §9.1's sense: no fitness, promotion, qualification, selection or optimization validation depends on it; the later optimization's domains, seeds, lanes and gates are frozen in Appendix A **before** any screening result exists and cannot be changed by it except through a recorded amendment shown to the user. The official GPU path cannot evaluate RC 3 until a new acceptance (ENGINEERING_VERIFICATION.md), which this assignment does not run. Labelled everywhere "development diagnostic, non-official, CPU reference". | brief §7 (execute screening if gates pass; small deterministic diagnostics as the standard permits) — the user's review of this interpretation is requested (RESEARCH_RECOVERY.md decisions) |
| AD4 | §1.2–§1.7 | adaptation | Validation (2025-01-02 → 2026-10-30) and post-validation data are not opened; no continuous full-history run in this assignment (deferred to the frozen-candidate stage, brief §8.2) | — |

## 1. Question and outcomes

- **Question:** on the development door, how do the opt-in D1 downside-protection mechanisms (A1 rate-of-decline exit,
  A2 conventional protective stop, A3 early-deterioration stop, B1 the existing decline gate, B2 adaptive post-loss
  restriction, B3 recovery-confirmed re-entry, B4 cooldown, and prespecified combinations) change the pooled N/original
  portfolio's severe individual D1 losses and its profitability, when overlaid on fixed incumbent phenotypes?
- **Outcomes:** descriptive tables and machine-readable records only. A negative or inert family is a result and is
  reported as thoroughly as a positive one. No outcome selects, nominates or excludes anything.

## 2. Prior knowledge and exposure

- 2016–2024 has been the development window of every VG L0 study; N/original and New L0 were selected on it (informed,
  hindsight). 2025–2026 (validation) and the November 2026 post-validation sessions (including N/original's D1·GDX lot 45,
  2026-11-12 → 2026-11-20, −$16,225.15, protective stop) were examined before this study; none of them is read here, and
  no threshold, range, grid or arm was derived from them.
- **Disclosed engineering exposure (2026-11-30T22:0xZ):** before this freeze an RC 3 smoke test printed two variant
  outcomes on D24 (RESEARCH_RECOVERY.md disclosures). Both are mid-range points chosen before any result; they are
  ordinary members of the grids below.
- The grids were drafted from the S2 baseline path statistics (`results/diagnostics/paths.json`, sealed; no variant), the
  brief's provisional domains and the existing genome's units, before the smoke test.

## 3. Data, door and windows

- Research date range R1 (`config/research/date-ranges.json`): development 2016-01-04 → 2024-12-31.
- **Door:** D24 only — Priority 3's physical byte prefixes of the canonical files through 2024-12-31
  (`src/vg-d1-growth-joint/context.ts` doorSpecs.D24): GDX 63,940,594 bytes, sha256 `f78dbe2a…094c`, last row
  2025-01-01T00:56Z; VGT 42,469,694 bytes, sha256 `c144619f…9ecb`, last row 2024-12-31T21:11Z; 2,264 sessions. Each file
  is verified by size, sha256 and last row before parsing; every opening is logged in `results/doors.jsonl`. No other door
  is opened by S6 (the study's `assertDevelopmentDoor`).
- Manifest data pins (standard 4.0.0 §1.3; hashes only, nothing parsed): the canonical files' verified prefixes through
  the R1 validation end 2026-10-30 (`STANDARD_ADOPTION.json` `dataPins`).
- Continuous single run from the door's first session; accounting from the 2016-01-04 close (the benchmarks'
  convention). No boundary reset.

## 4. Subjects and controls

| Subject | Role | Identity | Development reproduction |
|---|---|---|---|
| N/original | primary fixed incumbent (all arms) | `rc1-f1a8b57cb02455c3` (A3 frozen selection, pinned) | $388,031.02 / DD $19,459.83 / 32 lots (S1, = sealed) |
| New L0 | secondary fixed incumbent (representative points only) and immutable benchmark | `a2e385640ca61012` | $382,721.46 / DD $19,459.83 / 34 lots (S1, = sealed) |

Growth·VGT is frozen at each subject's own vector in every run; Growth·GDX is OFF; the allocator is Priority 3's L0 pool
(one exclusive $100,000 slot, D1 first, GDX before VGT at one instant, refusals never feed back, no preemption). All
incumbent parameters other than the swept fields are fixed.

## 5. Design (exact; `src/d1-downside-protection/grid.ts`; 7,125 canonical configurations)

Targets: each arm is run with the overlay on **D1·GDX only**, **D1·VGT only** and **both books with the same setting**
(BOTH), unless stated. Every overlay keeps the subject's existing controls (N/original: VGT stop 12.0% next-session; GDX
stop 15.9% next-session, adaptive hold 13 → 28 days at +7.0%, decline gate K 3 / r 70% / c 60) except the field it sweeps.
Configurations with the same canonical identity (`riskId3`) are run once (the first id).

| Arm | Grid (tenths of a % unless stated) | Per target |
|---|---|---|
| Benchmarks | N/original, New L0 unchanged | 2 total |
| A1 decline exit | L ∈ {20,30,40,50,60,80,100}; Q ∈ {20,30,40,50,60,80,100,120,150}; k ∈ {1…5} sessions; reference ∈ {clamp, full, market}; activation ∈ {next-session, entry-day} (full: next-session only) | 1,575 |
| A2 protective stop (existing; consolidated with T0 later) | d ∈ {30,40,50,60,80,100,120,150,159,200,250} × activation {next-session, entry-day}, and stop OFF (GDX: the adaptive hold kept, outside the A–D cells; labelled) | 21–22 |
| A3 early stop | e ∈ {20,30,40,50,60,70,80,100}; N ∈ {1,2,3,5,7,10} sessions; activation {next-session, entry-day} | 96 |
| B1 decline gate (existing) | gate OFF; gate ON with K ∈ {1,2,3,4} × r ∈ {300,500,700,900} × c ∈ {20,60,120,240} sessions (Assignment 3's projection grid) | 63–64 |
| B2 adaptive restriction (extension: the gate kept) | S ∈ {5,10,20,30,50,80,120}; D ∈ {10,20,30,50,70,100}; U ∈ {10,20,30,50,80}; expiry M ∈ {none, 60 sessions} | 420 |
| B3 recovery-confirmed | S as B2 × {upCloses n ∈ {1…5}; sma n ∈ {3,5,10,15,20,30}; rebound U ∈ {10,20,30,50,80}} | 112 |
| B4 cooldown | S as B2 × n ∈ {1,2,3,5,7,10,15} sessions | 49 |
| B replacement (D1·GDX: the gate OFF, the restriction ON) | S ∈ {5,20,50} × {adaptive D {20,50} × U {20,50}; upCloses 2; sma 10; rebound 30; cooldown {3,7}} | 27 (GDX only) |
| Combinations | 14 prespecified pairs/triples of representative points (below) | 14 |
| New L0 (secondary) | the representative points A1m, A1t, A1w; A2 stop 6/10/15% next-session; A3m, A3t; B2m, B3m, B3s, B4m; A1m+B2m, A3m+B2m | 14 |

**Representative points** (fixed a priori as mid-range or tight settings; never chosen from results): A1m (L 5.0%, Q 5.0%,
k 2, clamp, next-session); A1t (3.0%, 4.0%, k 1, clamp, entry-day); A1w (8.0%, 8.0%, k 3, clamp, next-session); A3m (5.0%,
3 sessions, next-session); A3t (3.0%, 2 sessions, entry-day); A2t (stop 6.0% next-session); B2m (adaptive S 2.0%, D 3.0%,
U 3.0%); B3m (rebound S 2.0%, U 3.0%); B3s (sma S 2.0%, n 10); B4m (cooldown S 2.0%, n 5). Combinations: A1m+B2m, A1m+B3m,
A1m+B3s, A1m+B4m, A1t+B2m, A1t+B4m, A1w+B2m, A3m+B2m, A3m+B4m, A3t+B2m, A2t+B2m, A2t+B4m, A1m+A3m, A1m+A3m+B2m.

**Why these grids.** They span the brief's provisional domains (A1 L 2–10%, k 1–5, Q 2–15%; A3 2–10%, 1–10 sessions;
B2 S 0.5–12%, D 1–10%, U 1–8%; B3 1–5 closes, MA 3–30, rebound 1–8%; B4 1–15 sessions; A2 3–25%) at a resolution
denser where S2 shows D1 paths live: development D1 virtual trades' deepest close-based entry losses have median ≈ 2.7%
(GDX) / 1.1–1.7% (VGT), p90 ≈ 7.7% / 5.6–5.8%, worst 12.1%; joint (entry-loss ∧ window-decline) severities reach
≈ 6.5% for winners and ≈ 10.8% for losers. Values above ≈ 11% are expected to be inert on this history and are kept
because the brief's domain includes them (inertness is itself reported).

## 6. Metrics (per configuration; `src/d1-downside-protection/analysis.ts`, risk-metrics definitions)

Net (realized + marked), realized/unrealized; conventional marked minute DD (strict tracker) and its liquidation twin;
banked-capital DD (marked, liquidation); realized-equity DD; worst trade principal loss (marked, liquidation; and its
book); worst realized trade loss; mean losing lot; profit ÷ DD; lots, wins, losses (by book); signed and floored MAE
distributions (all lots; D1 lots: median, p90, p95, worst, worst-10% mean); longest/deepest losing streak; mean hold;
exposure (sessions with a funded lot at the close ÷ sessions); interest and costs; per-year marked P&L; named-episode
marked P&L (2018Q4, 2020 crash 02-19 → 03-23, 2020 rebound 03-24 → 06-30, 2022 bear 01-03 → 10-14, 2022Q4–2023Q1);
booked P&L by book and year; decisions, grants and refusals by book; D1 books' standalone net and DD (book-level
diagnostic, never summed into a pool figure); the RC counters (protective, early, decline, entry-session exits; gate
episodes/blocks; restriction arms, blocked sessions/minutes, releases by reason).

**Comparisons with the subject's unchanged benchmark** (descriptive): Δ of every metric; the continuous marked-equity
path's reconciliation (every run's ledger is rebuilt and reconciled to the engine's minute marks: `reconcile`); funded
lots matched by (book, entry instant) only for attribution: **missed** benchmark lots (and their benchmark net and winners),
**added** lots, **interrupted** lots (same entry, different exit; Δ net), and **recovered winners lost** (a benchmark
winner cut to a smaller net by a decline, early or protective exit). Changed capital paths are never reconciled by
matched ids: the P&L attribution is the marked path.

**Descriptive reporting bands** (never gates): profit retention ≥ 100%, ≥ 95%, ≥ 90% of the benchmark's development net,
against the change of the worst D1 trade principal loss (liquidation) and of the marked DD (and the $35,000 ceiling,
strict ≤ as the standard's §2.1). **Exposure check:** exposure, lots and funded principal-days beside every DD change; a
risk reduction no larger than the exposure reduction is labelled "trading less".

## 7. What the screening cannot do (firewall)

- It cannot exclude a family, a method, a reference or an activation from the later optimization, set or narrow a domain
  bound, choose a seed or a representative point, or set a gate. **Appendix A freezes the optimization domains now.**
- Its results are labelled "development diagnostic (non-official CPU), fixed incumbents, previously examined
  development history" in every table.
- No validation or post-validation run of any variant exists or will be made in this assignment.

## 8. Compute, storage and recovery

- Runner: `src/d1-downside-protection/screen.ts` (refuses without this freeze, a changed protocol or a changed design hash;
  refuses a rerun after `complete.json`), 12 worker threads (`screenWorker.ts`), batch 6, inside one transient systemd user
  unit with MemoryHigh 44G / MemoryMax 48G / MemorySwapMax 0 (`tools/d1-downside-protection/launch.sh`).
- Measured pilot (benchmarks only, no variant): ≈ 0.55 s per configuration per worker (replay, ledger rebuild,
  reconciliation, metrics); ≈ 6–8 minutes for the design.
- Resume: completed ids in `cache/screening/summaries.jsonl` are skipped; a torn last line is dropped; identical
  deterministic results.
- Storage: summaries of all configurations (≈ 3 KB each, ≈ 22 MB) → `results/screening/summaries.jsonl.gz` (sealed,
  committed). Complete ledgers (funded lots with every MAE convention; D1 virtual trades with trigger time, P, R, entry
  loss, window decline, early level, gate state; restriction armings, refusals and releases; gate events), ≈ 57 KB each
  (≈ 400 MB raw): all of them in `cache/screening/ledgers.jsonl` with their sha256 in the sealed completion record, and a
  committed subset `results/screening/ledgers-subset.jsonl.gz` (every configuration except the A1 and B2 grids, plus A1 and
  B2 points on the representative values). The full file is reproducible deterministically by the same command.

## 9. GPU cross-check (S7, after the CUDA port)

The identical design is replayed through a development build of the GPU evaluator with the RC 3 port (purpose
`parity-test`); every compact record must be bit-identical to the CPU record. This is parity evidence, not official
evidence, and not a new result.

## 10. Reporting

`SCREENING_RESULTS.md`: per family and target, the distribution over the grid (min/median/max of Δ net and of the risk
metrics; counts per band), the inert share (configurations identical in ledger to the benchmark), the representative
points and combinations in full, the funded-lot and decision ledgers of representative points, per-year and episode
attribution, interrupted and missed trades, recovered winners lost, and exposure checks; what did not work is reported as
thoroughly as what did. Written analysis, Markdown tables and machine-readable files only.

## Appendix A — optimization domains frozen before the screening (for OPTIMIZATION_PROTOCOL_PROPOSED.md)

Integer grids in tenths of a percentage point (step 1, the fine schema grid of the existing control genes) unless stated.
Every existing D1 gene and RC 1/RC 2 control keeps its existing box (Study 8's D1 box; d 30–250, hx 6–60 repaired ≥ hold
+ 3, g 10–150, K 1–4, r 100–1000 step 10, c 5–250; activation next-session/entry-day).

| Gene (per D1 book) | Domain | Active when |
|---|---|---|
| A1 on/off | categorical | — |
| A1 L | 20–100 | A1 on |
| A1 Q | 20–150 | A1 on |
| A1 k | 1–5 sessions | A1 on |
| A1 reference | {clamp, full, market} | A1 on |
| A1 activation | {next-session, entry-day} | A1 on and reference ≠ full |
| A3 on/off | categorical | — |
| A3 e | 20–100 | A3 on (inert when ≥ an always-on protective d of equal/broader activation: canonicalized) |
| A3 N | 1–10 sessions | A3 on |
| A3 activation | {next-session, entry-day} | A3 on |
| B on/off | categorical | — |
| B method | {adaptive, upCloses, sma, rebound, cooldown} | B on |
| B S | 5–120 | B on |
| B D | 10–100 | method adaptive |
| B U | 10–80 | method adaptive or rebound |
| B upCloses | 1–5 | method upCloses |
| B sma | 3–30 sessions | method sma |
| B cooldown | 1–15 sessions | method cooldown |
| B expiry on/off; M | categorical; 5–250 sessions | method ≠ cooldown; expiry on |

No screening result can change this table except by an amendment that states the change, the reason and the results
that existed, shown to the user before any search.
