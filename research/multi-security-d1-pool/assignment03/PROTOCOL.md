# Protocol MSD1-A03 1.0.0 — the official frozen-phenotype shared-capital screen of the 112 supported pools

Status: **FROZEN** once `results/protocol-freeze.json` records this file's sha256 (sealed and committed before the first
official evaluation). Afterwards it is never edited; changes go to `AMENDMENTS.md` (append-only) and, for code, to a sealed
code amendment under `results/amendments/`. Research only: nothing here adopts a candidate, changes an official
configuration, deploys, sends an order or touches a broker. Reports are written analysis, Markdown tables and
machine-readable results only (standard §7.7).

- **Study / sub-study:** `research/multi-security-d1-pool/assignment03/` (scope `continuation` of MSD1). Official code
  `src/multi-security-d1-pool-a03/` started by `npm run msd1-a03 -- <command>` through `src/gpu-backend/officialRunner.ts`;
  non-official tools `tools/multi-security-d1-pool/a03/`; the stage chain `research/multi-security-d1-pool/chains/a03.sh`.
- **Brief:** `brief/BRIEF.md` (the owner's "Claude assignment MSD1-A03", 107 lines, 25,834 bytes, sha256
  `827f9c41ae67007103f70a85742bfb6d113007025a5c4db0ae95f770d6b90322`, read in full to §7 "Stop conditions"). It resolves the
  open decisions of A02's draft `assignment02/amendment/AMENDMENT_A03_DRAFT.md` and supersedes its counts (9,184) and
  ceilings (2 M / 12 M).
- **Branch:** `research/multi-security-d1-pool`, after merging `main` `09629c17` (merge `1779cb6c`).
- **Unchanged and authoritative:** A01's `PROTOCOL.md` (freeze `57e134d6…`), `frozen_candidates.json` (`1ada4ff8…`), sealed
  selection/slice records and A01's adoption manifest (it keeps naming the Phase 9 backend of A01's own completed runs);
  A02's records. Nothing of A01 or A02 is edited, re-hashed or rerun.

## 0. Standard adoption, adaptations and departures

| Item | Value |
|---|---|
| Standard | `docs/research/OPTIMIZATION_STANDARD.md` **5.0.0**, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (current; the version A01/A02 pinned; no migration needed), read in full 2026-12-05 (completed 15:23:52Z, clock) |
| Adoption manifest | `STANDARD_ADOPTION.json` (this directory), scope `continuation`; `npm run research-preflight -- --study research/multi-security-d1-pool/assignment03`; every official job calls `requireStandardAdoption` (jobs.ts) |
| Research date range | **R1**: development 2016-01-04 → 2024-12-31; this study's validation window 2025-01-01 → **2026-10-23** (A01 AD7; the brief): sealed, never opened in A03 |
| Data pins (§1.3) | A01's byte-prefix pins through 2026-10-23 (hash only; `dataPins`); the doors are A01's verified prefixes D21, D23, D24 (`data/DOOR_PINS.json`, `8ef0ccdb…`) |
| Evaluation backend (§9) | GPU Phase 12 record `config/gpu-backend/acceptance.json` sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (= the out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json`; poolCapability maxBooks 5, sizes 1–5, protocol v6, dataset v3), binary `research/gpu-phase12/build/gb12` `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43` (reproducibly rebuilt), device `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4` (RTX 5090); verified 2026-12-05 by `tools/gpu-backend/verify-acceptance.sh … --rebuild --device`: **VERIFIED 19/19**. `openOfficialGpuSession` → `GpuPool` → `EvalLab`, `openJob`, `node --no-maglev`, attestations, `d1PoolDomain(pd, { risk: true })` with `poolDomain: pd`. **No CPU fallback.** |
| Reference method | none (A03 runs no search; NL0 is A01's) |

| ID | Standard § | Kind | What and why |
|---|---|---|---|
| **DP1** | §2.1 [M] | **departure** | The risk budget is A01's three caps, policy `re-40-25-25@1.0.0` (liquidation basis): marked DD ≤ $40,000, every funded trade's principal loss ≤ $25,000, banked-capital DD ≤ $25,000; the $35,000 marked DD is a secondary diagnostic only (the pilot's CTRL verdict on the same evaluations). **User agreement:** brief §1 ("Risk policy `re-40-25-25@1.0.0` … $35,000 marked DD secondary diagnostic"). |
| AD1 | §0.3, §1.3 | adaptation | Validation end 2026-10-23 (earlier than R1's 2026-10-30, as §0.3 permits; A01 AD7; brief §1). Not opened. |
| AD2 | §4.1 | adaptation | **No search.** A fixed-phenotype screen: every configuration is a frozen A01 candidate per member (genuinely small space, enumerated: §4.1's "small spaces are enumerated"). Distinct candidate proposals = the 9,072 configurations (§3). No phenotype, cell or control changes. Brief §0, §2. |
| AD3 | §5.3 | adaptation | The instrument is A01's (§8 of A01) applied **jointly** to the pool's books with one joint Latin hypercube per family and per-symbol column blocks (§6). Brief §3. |
| AD4 | §1.8 | adaptation | **Chronology is the topology-level fold-primary chain** of every pool (§9), the governance label of the brief §4. The per-subset selection among 3^k frozen configurations is not repeated at C19/C21/C23 (≈ 17.5 M evaluations at the training doors; not requested by the brief, which fixes the chronology and forbids changing it now); every alternate combination is labelled "no candidate-specific chronological test", and the topology-level chain is never presented as validation of an alternate combination or of the alternate-selection procedure. A predeclared, report-only role-matched chain (§9.3) is added for shortlisted selections that hold an alternate. |
| AD5 | §1.8 [S] consequence | adaptation | Default consequence: an unsupported or incomplete chain → "no chronological support: not deployment-qualified without an explicit user decision". In A03 **no configuration is authorized for deployment regardless of the label** (brief §4). Governance only: never fitness, rank, qualification or advancement input. |
| AD6 | §2.3, §2.5 | adaptation | Roles: the per-subset selection (robust-profit by selection robust net among the qualified) and the separately kept best primary-only configuration; category advancement ≤ 3 per category (§7). Brief §5. |
| AD7 | §5.1 [M] gates | adaptation | The engineering gates are the accepted Phase 12 campaign (bit-identical CPU/GPU parity of D1-only pools of 1–5 books on every MSD1 symbol's D19–D24 doors, 0 mismatches; causal access; accounting; single-family identity), the per-job official gate (parity subjects on the job's own door), and A03's pilot (§8.1): the one-book equivalence with A01's sealed evidence, cross-job determinism and interruption/resume identity. No evaluation code changes in A03. |
| AD8 | §6.3 [M] pilot benchmark | adaptation | No worker/cache tuning benchmark: A03 uses the accepted host path (8 host workers, batch 8,192, linger 30 ms; Phase 12's measurements). The pilot and every job record throughput, VRAM, wall time and archive bytes per book count. |
| AD9 | §6.2 | adaptation | One official job at a time (the GPU is one device; Phase 4: two processes give no combined gain on pools). Each chain runs as a transient unit in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0). |

**DP1 is the only departure.** No activity, trade-count, annual-return, concentration or evidence-sufficiency veto acts
anywhere (§2.6). Emergency protection is **OFF** on every book (brief §1): no emergency policy, domain or mask is reachable.

## 1. Question, objective and outcomes

- **Question.** Under one fixed, non-compounding $100,000 slot with one funded position at a time, how do the frozen A01
  candidates of the seven symbols perform when pooled — every supported subset of 2–5 symbols and every combination of each
  member's primary and two alternates — measured on the **actual pooled replay** (refusals, displaced decisions, interest
  and costs included; standalone sums never used) over the development window 2016-01-04 → 2024-12-31; and which pools
  are research candidates for the later holding-limit (A04) and joint-optimization (A05) experiments?
- **Objective / ranking statistic.** Pooled robust net = ½ median + ½ p10 of the pooled selection neighbourhood's net
  (Priority 3's `nbStats`, linear quantiles, cents), under the three caps, with Q1–Q6 qualification (§6.3).
- **Valid outcomes:** per pool a selected qualified configuration, or none; per category up to 3 advanced pools, or a
  reported shortfall. A null or negative result is a result. Nothing is adopted or deployed; the shortlist is
  **provisional** (A04 covers all 112 pools).

## 2. Prior knowledge and provenance

- The candidates are A01's sealed C24 frozen candidates (selected on 2016–2024 by A01's frozen rules; 7 symbols × P, A1,
  A2). A02 measured co-timing, coverage and complementarity from the standalone traces (descriptive; **no pooled P&L was
  ever computed** before this protocol's freeze) and verified the Phase 12 mapping 21/21.
- Real-data exposure before this freeze: A01's and A02's records (standalone figures), and A03's pre-freeze CPU reference
  check that one-book pools under A01's own rows reproduce A01's **sealed** C24 evidence (no new information). Every
  pre-freeze pool dry run used a synthetic door (`src/gpu-phase12/fixtures.ts`). No pooled outcome of real data exists
  before the freeze; no rule, threshold, budget or seed here was derived from one.
- 2020, 2022 and 2025–2026 were examined by many studies; the validation window is not a pristine holdout (A01 §2).

## 3. Universe, pools, configurations and identities (frozen before any outcome)

- **Universe:** COPX, DE, DIS, GDX, ITB, IYT, VGT — equal methodological consideration; no preferential funding, required
  inclusion or concentration cap.
- **Hard cap: 1–5 distinct books per actual pool.** Screened pools have 2–5 books; one-book pools are the standalone
  references only. Enforced before any door, dataset or session (`src/multi-security-d1-pool-a02/pools.ts`
  `admitPool` / `assertWithinCap`, called at enumeration, door opening and job dispatch); 0, 6, 7 books, duplicates,
  unknown tickers and non-permutation tie orders are refused. The seven-symbol universe is never a pool; no six- or
  seven-book configuration is simulated, even diagnostically.
- **Pools:** 112 = 21 pairs + 35 triples + 35 quadruples + 21 quintuples; categories (disjoint) neither VGT nor GDX 26,
  VGT only 30, GDX only 30, both 26. The 8 unsupported subsets (7 six-book, 1 seven-book) are excluded.
- **Configurations:** each member's role ∈ {P, A1, A2} → 21·9 + 35·27 + 35·81 + 21·243 = **9,072 configurations including
  the 112 primary-only ones** (8,960 with at least one alternate); all 9,072 canonical identities (`dp1-…`) are distinct.
  Different role combinations of one subset are never treated as distinct pools for advancement.
- **Book order and baseline tie order:** canonical lexical; the tie order is part of the topology identity.
- **Mapping (A02, verified 21/21):** `cfg.d1.VGT` → `d1['D1:<SYM>']`, `cfg.controls.books['D1:VGT']` → `controls['D1:<SYM>']`,
  emergency `null`; values from the sealed `frozen_candidates.json` (sha256 checked at load).
- **References (context, never pools):** the 21 one-book configurations (7 symbols × P, A1, A2) under the A03 instrument.

## 4. Economics, risk and options (unchanged)

Fixed $100,000 per funded position, non-compounding, one funded position at a time, fractional shares, 11 % simple annual
interest on the outstanding principal by calendar day, 5 bps per executed side inside the fill prices, harmonized D1 arming
from 2016-01-04, options `{}` (no funding start, blackouts or whole shares), the accepted pool allocator (a decision is
funded at its own instant when the slot is free; decisions before same-instant exits; ties by the tie order; a refused book
stays virtual; no delayed or shadow funding), the existing D1 conditional hold and RC 2 controls of each frozen phenotype.
Risk metrics (A01 §5): marked DD (strict tracker, every regular-session minute close while held and every session close),
trade principal loss (liquidation basis), banked-capital DD (liquidation basis); marked twins and the realized-equity DD
are report-only.

## 5. Doors and data access

- **Pool doors** of 1–5 symbols built from A01's verified byte-prefix door files (`src/multi-security-d1-pool-a03/doors.ts`):
  size, sha256 and last row checked before parsing; the canonical session grouping and the pinned split adjustment (IYT
  4-for-1 on 2024-03-07 only); one common calendar (refused otherwise); door name `MSD1-<door>-<symbols>`.
- **Only D21 (through 2021-12-31), D23 (through 2023-12-29) and D24 (through 2024-12-31).** No FULL door, no validation
  door, no warm-up beyond the training end. Every opening is logged in `results/doors.jsonl`.
- No validation-window price is parsed, exported, plotted or tested. Tests that would read it (the repository's full
  `npm test`, `src/data-partition/tests/datasets.test.ts`) are not run in A03 (disclosed).

## 6. The instrument and the evidence of one configuration

### 6.1 Neighbourhood (A01 §8, joint)

- **Families:** selection `('select', 1)`, `('select', 2)` (ranking only) and confirmation `('confirm', 1…3)` (qualification
  only), each n = 128 rows; seeds `deriveSeed('multi-security-d1-pool', 'a03', 'nbhd', role, rep)` (independent labels).
- **One joint Latin hypercube per family** over 98 columns: a fixed block of 14 per symbol (COPX, DE, DIS, GDX, ITB, IYT,
  VGT; inside a block A01's layout: 8 D1 genes, 6 control genes). A pool's draw uses its members' blocks. **Common random
  numbers** across every configuration, pool and reference; a symbol's perturbation in a row is identical in every pool.
- **Per book, A01's arm-D move exactly** (`instrument.ts perturbBook`; verified identical to A01's `neighbourhood` for all
  21 candidates × 5 families when fed A01's rows): every active D1 gene by round(u × Study 8's N1 radius) grid units (X ±10,
  Y ±2, stop ±10, hold ±2, L ±10, buffer ±10, P ±10, W ±20), every active control gene with a radius by round(u × radius)
  grid steps (d ±10, hx ±2, g ±10, r ±5, c ±10; K fixed), clipped to the box widened to include the centre (counted);
  categorical inputs (family, decline gate, activation) fixed; inactive inputs untouched; canonical rebuild (adaptive bound
  repaired); an invalid book makes the draw invalid (dropped, counted).
- **Normalization:** a pool draw equal to the centre or to an earlier row of its family (canonical `dp1-…` identity) is
  dropped (counted); families are pooled with unique identities (`pooledStats`).

### 6.2 Items per configuration (≤ 642 requested)

Centre (options `{}`, risk envelope), the 10 bps per side stress (Q5), and every remaining draw of the 5 families (options
`{}`, risk envelope). Statistics: Priority 3's `nbStats` (median, p10, p90 net; robust = ½ median + ½ p10; p90 / median /
worst DD; cents) on the pooled selection and confirmation draws; the unrounded confirmation p10; the envelope
neighbourhood statistics (`envNbStats`: median, p90, p95, worst, worst-10 % mean of each metric); A01's policy tails
(breaches at $40,000 / $25,000 / $25,000 with Wilson 95 %, mean excess, worst; a failed draw counts as a breach); the
centre's compact pooled record (net, realized, unrealized, DD and its instants, daily DD, lots, wins, losses, interest,
costs, sessions held and time in market, peak principal, annual marked net changes, top-episode share, the funded-lot
signature) and per book: funded lots, booked P&L, principal-days and their share, decisions, granted, refused, wins,
losses, open lots and the book's standalone (virtual) trades/net/DD.

### 6.3 Qualification (all must hold; frozen)

The pilot EXP arm's Q1–Q5 exactly as A01 (`src/vg-l0-risk-envelope-pilot/qualify.ts verdictOf` with policy
`re-40-25-25@1.0.0`) and the pool Q6:

- **Q1** centre net > 0;
- **Q2** the centre's marked DD ≤ $40,000, principal loss (liquidation) ≤ $25,000, banked-capital DD (liquidation) ≤ $25,000;
- **Q3** the unrounded confirmation p90 of each gated metric ≤ its limit;
- **Q4** confirmation p10 net (unrounded) > 0;
- **Q5** at 10 bps per side: net > 0 and the three caps hold;
- **Q6** every member book funded at least once at the centre. Token participation (a book's share of the pool's funded
  principal-days < 5 %, standard §0.3 default) is **labelled, never a veto**.

Every failed gate and its reason are kept for every configuration. The $35,000 secondary verdict (the pilot CTRL arm with
the same Q6) is report-only.

## 7. Selection, roles and advancement (frozen; development only)

- **Per unique subset:** the selected configuration is the **qualified** configuration with the highest **selection**
  robust net; ties: lower selection p90 marked DD, then the canonical identity (`dp1-…`, lexical). No qualified
  configuration → no selection (never backfilled). The best primary-only configuration is kept separately (qualified or
  not), with its rank among the subset's qualified configurations.
- **Per category:** pools with a selection ranked by the same rule applied to their selected configuration; the first
  **≤ 3 advance** (up to 12) to provisional joint-optimization consideration. A shortfall is reported; unqualified pools may
  be listed as **research-only references** (fewest failed gates, then the same rule), never advanced. No size quota.
- **Roles (standard §2.3; report-only, selection families, qualified members of the subset):** robust-profit (= the
  selection), actual-profit (highest centre net; ties by the selection rule), balanced (highest selection robust net ÷
  selection p90 DD), lower-drawdown (lowest selection p90 DD among those with robust net ≥ 50 % of the robust-profit
  holder's). They never change the selection or the advancement.
- Confirmation draws decide qualification only and never rank. **Multiplicity:** the selected configuration is the maximum
  of up to 243 selection estimates; its independent confirmation robust net is reported beside its selection robust net.
- Report-only: the primary-only leaderboard (112), the combined leaderboard (9,072), best by size, VGT+GDX, the 21 one-book
  references, the 14 pools the A01 brief hypothesized (their ranks; never auto-advanced).

## 8. Stages, jobs and budget (predeclared; `results/job-map.json`, sealed in the freeze)

| Stage | Jobs | Content | Requested (upper bound) |
|---|---:|---|---:|
| P0-EQ | 7 | one-book pools of the 21 frozen candidates with **A01's own** neighbourhood rows (A01 seed labels, C24): centre, 10 bps, 2 × 128 + 3 × 128 — must equal A01's sealed C24 evidence (centre net/DD/lots exactly; envelope within relative 1e-9; selection and confirmation robust/median/p10/p90 DD exactly; unrounded confirmation p10 and confirmation envelope p90s within 1e-9; Q1–Q6 and qualification equal) | 13,482 |
| P0-PL | 4 | the primary-only configuration of COPX+DE, COPX+DE+DIS, COPX+DE+DIS+GDX, COPX+DE+DIS+GDX+ITB (the first pool of each size in canonical order), full A03 instrument | 2,568 |
| P0-DET | 4 | each P0-PL configuration again in a NEW job: `stop` (5 books, batch 128, graceful EvalLab stop after 256 fresh, resume), `unitkill` (2 books, batch 128, SIGKILL of the job unit after ≥ 2 batch receipts, resume), `serverkill` (3 books, batch 128, SIGKILL of the job's gb12 server after ≥ 2 receipts — must fail closed — resume), `plain` (4 books, batch 8,192) — every record must equal P0-PL's evidence exactly | 2,568 |
| S3 | 112 | the 112 primary-only configurations, full instrument (the separate primary leaderboard) | 71,904 |
| S3-REF | 7 | the 21 one-book references under the A03 instrument | 13,482 |
| S4 | 112 | the remaining 8,960 configurations, identical methodology | 5,752,320 |
| S5-CH | 336 | every pool × C19/C21/C23 (§9) | 95,648 |
| S5-RM | ≤ 36 | role-matched fold chains of shortlisted selections holding an alternate (§9.3) | ≤ 10,248 |
| S5-TIE | ≤ 24 | tie-order sensitivity of the shortlist (§10.1) | ≤ 30,816 |
| S5-SENS | ≤ 16 | sensitivity of the shortlist and the COPX references (§10.2–§10.4) | ≤ 336 |

- **Budget (standard §4.2):** **18,000,000 official backend evaluations** ceiling (brief §2), inclusive of every requested
  official evaluation of every stage, the gates' precommitted parity subjects (28 per job) and smoke kernels (1 per job).
  Planned upper bound ≈ 6.0 M (computed in the freeze), headroom ≈ 12 M. Distinct proposals: the 9,072 configurations
  (+ 21 references, 336 fold configurations, ≤ 36 role-matched, ≤ 48 tie configurations; reported apart). Reports separate
  requested, fresh, archive hits, parity subjects and CPU reference replays (non-official, not counted against the ceiling,
  labelled). A job refuses to start when the ledger plus its requested evaluations plus its gate subjects would exceed the
  ceiling. If the full plan cannot fit, the campaign stops before running (no silent reduction or increase).
- **Order and dependencies:** P0-EQ, P0-PL → P0-DET → sealed and committed **pilot check** (every P0-EQ configuration
  equivalent and every P0-DET record identical; otherwise STOP) → S3 (all 112) and S3-REF → S4 → **select** (sealed,
  committed) → S5-CH (does not depend on the selection), S5-RM, S5-TIE, S5-SENS → **chain** (sealed). The pilot never
  informs a selection rule or a seed. Re-planning of storage (§11) uses the pilot's measured sizes.
- **Recoverability:** results persist per job (archive bound to study, job, door, door pin, code digest, backend); a job
  whose record is sealed never reruns; an interrupted job resumes by name (`--resume`, identical definition) and reads its
  archive back; a resumed run passes the whole gate again and writes a new attestation.

## 9. Chronology (governance; brief §4)

1. **Topology-level fold-primary chain, all 112 pools:** at C19, C21 and C23 the pool of its members' **then-selected fold
   primaries** (A01's sealed selection/slice records, role `primary D`), evaluated in one continuous run from 2016-01-04 on
   the next door with the cutoff close as the period boundary: C19 on D21 → slice 2020-01-02 … 2021-12-31; C21 on D23 →
   2022-01-03 … 2023-12-29; C23 on D24 → 2024-01-02 … 2024-12-31. Items per fold: the detailed centre (lot rows with MAE),
   the centre, the A03 selection draws (2 × 128) with the boundary (standard §5.9, report-only), and the session-close
   series in chunks of 16 boundaries.
2. **Chain (A01 §11; `src/vg-l0-n-successor/sequential.ts chain`):** 5 bps of $100,000 per open lot closed or adopted at a
   switch; the strict drawdown over every exactly observed GPU mark. **Supported iff the chained net > 0 and the chained
   marked DD ≤ $40,000.** Reported beside it: each fold's slice net and reset DD, the fold run's whole-run envelope
   (liquidation PL and BD, 2016 → slice end), the worst marked principal loss of the lots living in each slice, the
   $35,000 status, open lots carried over each boundary and the next-slice neighbourhood (breach share at $40,000 with
   Wilson 95 %, median and worst slice DD). Resets are not used (continuous state).
3. **Role-matched fold chain (report-only, shortlisted selections holding an alternate):** each member's role mapped by
   label to the then-selected holder of the same role at each cutoff (P → robust-profit = the fold primary, A1 →
   actual-profit, A2 → balanced; A01's C24 alternates are exactly these roles), with its sealed provenance; a role without a
   holder at a cutoff → that fold is **unavailable** and the chain **not supported**. It is never independent validation of
   the frozen alternate combination or of the alternate-selection procedure.
4. Labels: "chronologically supported" / "unsupported" / "incomplete"; every configuration: **not deployment-qualified**
   (brief §4). The 2024-selected phenotypes never claim earlier out-of-sample results.

## 10. Sensitivity, attribution and execution (shortlist; report-only)

1. **Tie order (S5-TIE):** each shortlisted pool under the reversed lexical order and the left rotation by one
   (deduplicated: a pair has one alternative order); the selected configuration and the primary-only configuration (if
   different) through the full instrument. Reported: net/risk/robust/gate changes, allocation changes (funded-lot signature,
   per-book lots and refusals) and same-instant collisions (CPU detail export). No priority optimization.
2. **Removal attribution (S5-SENS):** each constituent removed in turn (the pool's `enabled` option: the remaining books
   unchanged, the tie order restricted to them; one book allowed), centre and 10 bps; the actual difference in pooled
   net, risk and occupancy — a causal **conditional** removal, never "fully re-optimized incremental value", reported
   apart from the allocated (booked) P&L share.
3. **Stresses (S5-SENS):** A01's eight report-only stresses (cost 0/2/10/20 bps, interest 14 %, stop slippage +10/+25 bps,
   next-open stops) and the detailed centre.
4. **COPX execution:** Q5 (10 bps) for every configuration; for every shortlisted COPX-containing selection and the strongest
   COPX-containing configuration of each size 2–5 (the frozen rule over qualified configurations; the research ordering
   when a size has none, labelled), **whole-pool uniform** 20 and 50 bps per side (a per-symbol cost arm is not supported
   by the accepted engine: every book shares the run's friction). Liquidity diagnostics of funded COPX entries (order vs
   the fill minute's dollar volume, daily dollar volume, the share exceeding the recorded minute volume, no-trade/stale
   minutes) from pinned training rows (CPU export). Fixed bps stress cannot establish executable capacity; no fill,
   delay or participation model is introduced. COPX stays eligible; its results are conditional on modeled execution.

## 11. Resources, storage and recoverability

- Transient units in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0), one job at a time; GPU batch 8,192
  (P0-DET's interruption jobs 128), linger 30 ms, 8 host workers; the gate's memory check (free VRAM ≥ planned + 1 GiB).
- **Storage (docs/research/STORAGE_POLICY.md):** 100 GiB hard reserve, 120 GiB warning on `/`. Before the pilot:
  `storage/estimate-pilot.json` → `tools/storage/storage_preflight.py plan` (PASS; peak 2.1 GiB). After the pilot: a
  re-plan with measured archive bytes per evaluation and dataset sizes before S3/S4, then `monitor` between batches.
  Each job refuses to start when its conservative peak would cross the reserve (exit 5) or the warning (exit 4: checkpoint
  and compress first). **Compress at close** after each batch (`tools/multi-security-d1-pool/a03/jobzstd_a03.py`: sealed
  record and `complete.json` first, no handle, empty sidecars, quick_check, the project Store reader's digest, streaming
  sha256, `zstd -t`, streamed-decompression equality, atomic no-overwrite publication, one full restore test per batch with
  integrity_check and the consumer digest; ledger `storage/JOB_ACTIONS.jsonl`). One shared write-once pool-dataset cache
  (`cache/datasets`, unique door names); datasets are deterministic exports of pinned training doors (no FULL or
  validation export exists in A03) and may be removed after the stage that uses them is sealed. Mandatory evidence is
  never reduced.

## 12. Outputs and reporting

Sealed records: `results/protocol-freeze.json`, every job record `results/<stage>/<job>.json`, `results/P0/pilot-check.json`,
`results/selection/selection.json`, `results/chronology/chronology.json` (`results/seals.jsonl`); the ledger
`results/ledger.jsonl`; the door log; attestations (`research/multi-security-d1-pool/results/gpu-attestations/a03-*`).
Report-only, non-official exports (CPU canonical replays reconciled exactly with the GPU centre, purpose diagnostic): per-
trade and annual tables, MAE, hold durations (> 30/60/90 days, max), occupancy, refusals by occupant, collisions,
concentration, per-symbol P&L/occupancy/trades/losses, realized-equity DD, COPX liquidity — for the shortlist, the
category/size references and the standalone references. Leaderboards (primary-only and combined), Q1–Q6 flags and
failure reasons for all 9,072 configurations as CSV/JSON; `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `RUN_COMMANDS.md`,
`NEXT.md`. Every result is **formal historical research on development data** (standard §1.16); development in-sample,
chronological governance and the unopened retrospective validation are kept apart.

## 13. Stop conditions (fail closed; preserve evidence; report)

Unexpected data-door access; a seal or parity mismatch; an invalid or stale acceptance; any pool > 5 books; unmeasured or
unsafe storage; a budget breach; a failed pilot check or required gate; an unresolved methodology conflict. No validation,
new optimization, emergency ablation, unconditional maximum-hold implementation, extra cleanup, production change or A04
work. The roadmap after A03 (A04–A10) is recorded in `NEXT.md` only.

## 14. No-go rules and amendments

No selection, threshold, budget, seed or rule changes after a result exists except by an `AMENDMENTS.md` entry stating the
results in existence; criteria are never loosened. A code change to the closure after the freeze needs a sealed code
amendment (`results/amendments/`) before any official stage continues; a parity failure stops every dependent stage.
