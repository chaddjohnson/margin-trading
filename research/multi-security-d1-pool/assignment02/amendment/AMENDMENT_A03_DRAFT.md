# MSD1 study amendment A03-P12 — DRAFT 0.1 (2026-12-05): Phase 12 adoption and the frozen-phenotype screen of 112 pools

**Status: DRAFT, prepared in assignment 02. NOT adopted, NOT authorized, NOT frozen.** Nothing in it may run before the user
authorizes assignment 03, and before this draft is completed into `research/multi-security-d1-pool/assignment03/PROTOCOL.md`,
frozen and passes its own preflight. It amends nothing of assignment 01:

- A01's `PROTOCOL.md` (sha256 `a2554e6d…`), freeze `57e134d6…`, `frozen_candidates.json` `1ada4ff8…`, qualification records
  and evidence stay sealed and authoritative.
- A01's adoption manifest keeps naming the Phase 9 backend of its own completed official runs.
- Adopting Phase 12 is this new, separate continuation.

Draft preflight status: `amendment/STANDARD_ADOPTION.A03.draft.json` instantiated at a scratch study path passes
`npm run research-preflight` (see `../VERIFY.md` §6). That is a check of the declaration only, not an adoption.

## 1. Scope

- **Study / sub-study:** `research/multi-security-d1-pool/assignment03/` (scope `continuation`; standard 5.0.0, or the
  current version when adopted, by explicit migration).
- **Question:** under one fixed, non-compounding $100,000 pool with **one funded position at a time**, how do the 112
  pools of 2–5 frozen standalone primaries behave in development (2016-01-04 → 2024-12-31)? The answer covers net, risk,
  occupancy, refusals and the members' contributions, and decides which pools go forward to joint optimization (A05).
- **Not in scope:** validation (2025-01-01 → 2026-10-23 stays closed); new searches; changes to phenotypes; emergency
  policies (OFF); unconditional hold (does not exist until A04); any pool of 6 or 7 books.

## 2. Backend (standard §9)

- GPU Phase 12 record `config/gpu-backend/acceptance.json` sha256
  `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (or a newer, properly accepted record on `main`,
  documented by ancestry and re-verified, never silently substituted).
- Binary gb12 `0b5828e7…` (rebuilt by `verify-acceptance.sh --rebuild`), device `GPU-ae5f222c…`.
- Every official evaluation goes through `openOfficialGpuSession` → `GpuPool` → `EvalLab` with pool items, inside an
  isolated job (`openJob`), started as `node --no-maglev`, with attestations. There is no CPU fallback.
- The gate domain is `d1PoolDomain(pd, { risk: true })` with `poolDomain: pd`.

## 3. Universe, cap and topology (frozen before any outcome)

- **Universe:** COPX, DE, DIS, GDX, ITB, IYT, VGT. All are eligible; none is mandatory or preferred.
- **Hard cap:** at most **5** distinct books per pool. Every pool, job, domain and test is admitted in code before any door
  opens (`src/multi-security-d1-pool-a02/pools.ts` `admitPool`/`assertWithinCap`; tests in
  `src/multi-security-d1-pool-a02/tests/a02.test.ts`). 0, 6 or 7 books, duplicates, unknown tickers and non-permutation
  tie orders are refused.
- **Pools:** exactly **112**: 21 pairs, 35 triples, 35 quadruples, 21 quintuples. The seven 6-symbol subsets and the one
  7-symbol subset are excluded. The seven one-book standalone references are kept apart (not counted in the 112).
- **Categories** (disjoint): neither VGT nor GDX 26, VGT only 30, GDX only 30, both 26. Each has the same route to
  advancement (§8). The winner's pool size is not restricted.
- **Book order:** canonical lexical. **Baseline tie order:** lexical (neutral; no VGT/GDX treatment). The tie order is part
  of the topology's identity, never an unordered combination.
- **Tie-order sensitivity** is a separate, later, predeclared arm: the reversed lexical order and one rotation for every
  shortlisted pool. A02 found no exact decision collision between any two primaries, so the baseline primary screen is
  tie-order invariant. Among alternates, 17 of 189 phenotype pairs collide and 9 change outcomes, so the arm matters for
  an alternates screen.
- **Identities** are precomputed: `amendment/A03-pools.csv` (topology ids, door pins, fixed-domain hashes, candidate ids)
  and `A03-candidate-manifest.json`.

## 4. Books, options and risk (unchanged economics)

- **Each book:** the symbol's frozen A01 primary as a FIXED phenotype, mapped exactly: `cfg.d1.VGT` → `d1['D1:<SYM>']`,
  `cfg.controls.books['D1:VGT']` → `controls['D1:<SYM>']`. A02 verified this 21/21 (`GPU_READINESS.md` §2).
- **Emergency:** OFF.
- **Options `{}`:** 5 bps per side inside fills, 11 % simple interest, fractional shares, harmonized arming from
  2016-01-04, no blackouts or funding start.
- **Risk:** A01's caps unchanged (`re-40-25-25@1.0.0`, liquidation basis): marked DD ≤ $40,000, trade principal loss
  ≤ $25,000, banked-capital DD ≤ $25,000. The $35,000 marked DD is a secondary diagnostic. Denominator: the fixed $100,000.

## 5. Doors

- **D24 pool doors** named `MSD1-D24`, built by `openPinnedPoolDoor` from A01's verified byte prefixes
  (`data/DOOR_PINS.json`; per-symbol bytes, sha256 and last row in the manifest). A02 proved the identity equal to the
  manifest's construction.
- **Fold doors** D21 and D23 (and D24) for the chronological check (§7).
- No door beyond 2024-12-31. Every opening is logged in A03's own `results/doors.jsonl`.

## 6. Candidates and budget (two units, standard §4.2)

- **Mandatory first screen:** the **112 primary-only** pools.
- **Optional alternates screen:** decided **before** A03 starts, with its own budget and selection rule. Primary + two
  alternates per member gives 21·3² + 35·3³ + 35·3⁴ + 21·3⁵ = **9,072** configurations, all distinct identities (no
  de-duplication removed one). Configurations are not optimizer evaluations and not parity subjects.
- **Budget proposal (to fix when adopting):**
  - distinct proposals 112, or 9,184 with the alternates;
  - backend evaluations ceiling 2,000,000 for primary-only (expected about 160k: about 650 per pool for the instrument
    plus fold slices), or 12,000,000 with the alternates (expected about 13 M including folds — **raise or drop the
    alternate folds when adopting**).
- **Device time** at Phase 12's measured rates is under 2 minutes for primary-only and about 2.5 hours with alternates
  and their folds (`GPU_READINESS.md` §4), plus gate and archive overhead.

## 7. Instrument, metrics and chronology

- **Pooled replay (standard §5.2).** Every figure comes from the actual pooled replay, including refusals. Sums of
  standalone profits are never used.
- **Neighbourhood:** A01's instrument applied jointly to the pool's books, with common random numbers. Selection 2 × 128
  draws, confirmation 3 × 128 (independent seeds), robust net = ½ median + ½ p10, and A01's radii per book.
  **Decision:** a Latin hypercube over all books' D1 inputs jointly (recommended), or per-book one-at-a-time families.
- **Metrics:**
  - net after interest and costs;
  - marked DD; trade principal loss (liq.); banked-capital DD (liq.); realized-equity DD; MAE distribution;
  - annual and fold performance;
  - funded and virtual occupancy;
  - capital refusals and collisions (by occupant);
  - delayed funding (none in the accepted engine; the availability of refused trades is reported as in A02);
  - symbol-level P&L, trades, occupancy and losses;
  - incremental contribution: each member disabled in turn, the leave-one-out causal removal inside the same ≤ 5-book pool.
- **Coverage:** category coverage is reported. There is no hard concentration ceiling.
- **Qualification (pool analogues of A01's Q1–Q6, frozen before outcomes):**
  - Q1 centre net > 0;
  - Q2 centre envelope within 40/25/25;
  - Q3 confirmation P90 of each gated metric within its cap;
  - Q4 confirmation P10 net > 0;
  - Q5 at 10 bps per side, net > 0 and envelope within the caps;
  - Q6 every member funded at least once (participation verified, standard §2.7; token participation labelled, not a veto).
- **Chronology (governance, standard §1.8):** each pool's own fold path. The then-selected fold primaries of its members
  are pooled: C19 on D21 sliced 2020–21, C21 on D23 sliced 2022–23, C23 on D24 sliced 2024, chained sequentially.
  Verdict: supported iff net > 0 and DD ≤ $40,000. Consequence: "no chronological support: not deployment-qualified
  without an explicit user decision". It is never a fitness term or a gate.

## 8. Advancement to joint optimization (development only; frozen before A03's outcomes)

- **Per category**, the m highest qualified pools by pooled robust net (§7), with the same m in each category (proposed
  m = 3). Ties are broken by lower P90 marked DD, then canonical key.
- No size restriction. Historical prioritized pools (A01 brief) are reported as hypotheses with their positions; they are
  never auto-advanced.
- A category with fewer than m qualified pools advances what it has, and the shortfall is reported.
- The chronological label is carried forward.

## 9. Emergency and hold in later assignments

- **A04** implements and accepts the unconditional maximum hold. It runs a matched fixed-phenotype pilot.
- **A05** runs the matched joint searches with four arms: baseline, hold-only, emergency-only, combined.
- **The emergency ablation** uses the 1,596 fixed activation-mask domains (`A03-emergency-masks.csv`; policy
  {AND, 975, 1, 100} on masked books only). It runs in A05 on the shortlist, or as an A03 sub-arm only if the user
  authorizes it.
- Design: `../HOLD_AND_EMERGENCY_DESIGN.md`.

## 10. Decisions required before adoption

1. Authorize A03 and this adoption (and the backend record in force at that time).
2. Primary-only screen only, or also the 9,072 alternates screen (budget and selection rule).
3. The neighbourhood form (§7) and the advancement count m (§8).
4. Whether the emergency ablation is an A03 sub-arm or waits for A05.
5. The tie-order sensitivity arm's permutations (§3).
