# SD04 O1 continuation (AM3) — REPORT

MSD1-SD04, protocol 1.1.0 (amendment AM3 over the frozen 1.0.0), branch `research/multi-security-d1-pool`. Development
data only (every door ends on or before 2024-12-31). Official evaluation ran only on the attested GPU (record
`76ff80fd…`, binary `3bdfc8bd…`, RTX 5090 `GPU-ae5f222c…`) through `officialRunner` → `openOfficialGpuSession`, with
`node --no-maglev`. CPU work ran only under `GPU_POLICY_PURPOSE=diagnostic`. Text and tables only.

## 1. Authorization and scope

The owner approved the SD04 handoff review's recommendations ("I agree with your recommendations. Please create a
downloadable prompt for Claude."): **O1** (the full frozen design, Plan A), a corrected batched sizing model with ×1.25 on
evaluation **and** overhead elapsed time, hard limits of 55 GPU-job h / 40,000,000 requested and planning bounds of
49.5 h / 36,000,000.

The brief (`brief/CONTINUATION_O1_AM3.md`) makes GO conditional: the binding forecast must fit **both** planning bounds;
otherwise SD04 stops with quantified alternatives. No silent Plan B/C, no raised limits, no tuning of the model to fit
(§5, §7).

## 2. Amendment, code and freeze

- **AM3** (`AMENDMENTS.md`) and **PROTOCOL-1.1.0.md**: a delta document. PROTOCOL.md 1.0.0 (`69983a64…`), the original
  freeze (`c9430f05…`), the original sizing STOP (`425f0a18…`), the pilot records and the original handoff ZIP
  (`118d7e13…`) are unchanged.
- **Code amendment A2** (`results/amendments/A2.json`, code digest `c75e7e0d…` → `600c3579…`):
  - the amendment-chain guard (`verifyAm3` inside every official guard; the original and the AM3 identities are both
    verified);
  - the AM3 ceilings and planning bounds;
  - the corrected sizing (slice modes charged per call; per-job overhead and per-round-process parse/first-job surplus
    measured, not assumed);
  - the supplemental timing pilot;
  - reprojection every 25 jobs, after every round and at every cutoff, at max(1.25, observed drift);
  - a NaN-refusing launch guard and ledger pairing of resumed jobs;
  - the per-job superset dataset removal rule.

  SD04 tests 57/57; typecheck and lint clean.
- **Independent review** of A2 before any campaign job (`evidence/am3/REVIEW_A2_PRE_CAMPAIGN.md`). Every finding is
  dispositioned. Finding 5 (a slice-row failure aborts that round-A job) is kept **fail-closed** and disclosed.
- **AM3 freeze** `results/protocol-freeze-AM3.json` (`72b10227…`) links to the original freeze.

## 3. Timing confirmation (PROTOCOL-1.1.0.md §3)

- **Shape.** Four door groups (D19, D21, D23, D24), four jobs each:
  - J1: cold, first in the process;
  - J2: cold, with ten distinct symbols parsed between J1 and J2;
  - J3: cold with memoized symbols;
  - J4: cached (round-B shape plus a single-centre runner-up P2 call).
- **Subjects.** Frozen before the run; timing only. No profit, risk or rank was read.
- **Process.** One official process per group in `msd1.slice`, unit `sd04-am3-timing`, 19:40:27Z → 19:48:20Z UTC, every
  step exit 0. The chain log ends `AM3-TIMING COMPLETE` (copy: `evidence/am3/am3-timing-chain.log.txt`).
- **Spend.** 16 sessions, **131,532 requested** (sublimit 250,000) and **0.1258 GPU-job h** (sublimit 0.5 h), both
  inside the campaign budgets.
- **Superset identity.** The timing pilot removed any pre-existing dataset before its cold jobs (logged in
  `storage/DATASET_ACTIONS.jsonl`, action `remove-before-timing-pilot`). Only one cold build had a predecessor to
  compare: D19 DE+GDX+IBB+XME+XLB, from the original pilot. It was rebuilt byte-identical (`rebuildIdentical: true`); the
  other 11 cold builds had none (`null`). Each record stores the built dataset's sha256.

Every call (items, fresh evaluations, milliseconds, seconds per evaluation) and every job phase is in
[TABLES.md](TABLES.md) §1–§2.

## 4. The amended sizing (frozen rule, PROTOCOL-1.1.0.md §4) and the decision

The rule, frozen before the timing ran:

- **Evaluation rates.** Per door, the maximum observed seconds per fresh evaluation of the nominal (census), P1 and P2
  call shapes: the original pilot's batched calls plus the AM3 timing calls, never a proxy across modes.
- **Slice calls.** The maximum elapsed seconds of one slice-detail call, charged to each of the 462 round-A doors of
  C21/C23/C24, and of one 256-draw slice-diagnostic call, charged 50 times per fold.
- **Overheads.** The per-job overhead (the maximum over the non-first jobs, the job's own parse excluded) for every job
  of every round. Per round process, the 11-symbol parse plus the first-job surplus.
- **Counts.** The exact worst case: Plan A, K = 1, 256 draws, 462 jobs per round, 29 gate charges per job.
- **Scenarios.** Expected; evaluation × 1.25; and evaluation **and** overhead × 1.25 (binding). "25 % longer elapsed
  time" means throughput × 0.8.
- **Totals.** +1 % on the forecast, plus the actual spend, which is never multiplied.

**Result:**

| scenario | evaluation h | overhead h | cumulative total h |
|---|---:|---:|---:|
| expected | 20.817 | 19.059 | 40.439 |
| evaluation × 1.25 | 26.021 | 19.059 | 45.695 |
| **binding** | 26.021 | 23.824 | **50.508** |

Binding arithmetic:

- 20.8166 × 1.25 = 26.0207 h (evaluation);
- 19.0595 × 1.25 = 23.8243 h (overhead);
- 26.0207 + 23.8243 = 49.8451 h; × 1.01 = 50.3435 h;
- \+ actual spend 0.1645 h = **50.5080 h**: over 49.5 h, under 55 h.

Requested: 144,491 + ⌈32,475,807 × 1.01⌉ = 32,945,057, within 36,000,000. **Decision: STOP.**

**Independent recomputation** (`tools/multi-security-d1-pool/sd04/sizing_check.py`, standard-library Python reading the
raw call tables, the job phases, the ledger and the sealed counts): **69/69** figures equal the sealed record. That
covers every rate maximum and its observation count, every slice-call maximum, overhead, parse and surplus, the four
figures of every scenario, the requested totals, the spend, the decision and the frozen count identities:

- P2 = (1,023 × 2 + 950) × 394;
- jobs = 3 × 462, gates = 29 per job;
- the C24 census of 1,148,099 = 51 + 1,181 + 16,391 + 151,491 + 978,985.

### Was the model accurate, and what drives it

The owner's review references (37.72 / 42.96 / 47.14 h) understated the measured model (40.44 / 45.70 / 50.51 h) by
2.7–3.4 h. Two inputs dominate:

1. **Per-job overhead: 19.06 h of the 40.44 h expected.** The `session` phase is 5.7–6.9 s at D19 and 13.9–16.5 s at
   D24 per job; it contains the 29-evaluation gate (smoke + 28 parity) and the superset dataset build. With 5,544
   worst-case jobs the overhead alone is 2.65 h (C19), 4.13 h (C21), 5.77 h (C23) and 6.45 h (C24).
2. **The P2 rate.** In every door the maximum is the J4 single-centre runner-up call (394 items): 0.00406 / 0.00594 /
   0.00658 / 0.00741 s/eval at D19/D21/D23/D24. The batched P2 maxima are 0.00242 / 0.00238 / 0.00266 / 0.00397. A
   small call is latency-bound, and the max rule charges its rate to all 1,180,424 P2 evaluations of each cutoff.

**Dispersion.** Every rate group has max/min > 1.25 ([TABLES.md](TABLES.md) §3); small calls are latency-bound. The rule
already uses maxima. No evidence suggests uncertainty beyond the binding stress, so no more conservative forecast was
substituted. The flag is reported, not acted on.

## 5. Quantified alternatives (none applied)

See [NEXT.md](NEXT.md); every figure comes from `evidence/am3/sizing-independent.json`.

| option | binding h |
|---|---:|
| A1: planning bound ≥ 50.51 h | 50.508 |
| A2: shape-specific P2 rate | 47.085 |
| A3: Plan B | 39.096 (requested 31,262,558) |
| A4: evaluation-only stress | 45.695 |
| A5: overhead reduction | needs −4.2 % of the binding overhead |
| A6: round-C share f | fits at f ≤ 0.912 |

Recommendation: **A1 at 51.0 h**.

## 6. §4.1 risk-semantics verification (brief §4.1)

**Sources and fields:**

- *GPU envelope.* `checkEnvelope` (src/gpu-backend/lab.ts) carries bankedDdMarked, bankedDdLiquidation,
  principalLossMarked and principalLossLiquidation, finite and ≥ 0, liquidation ≥ marked. These are **whole-run**
  values; SD04 stores them under `envelope` in each slice run and keeps them out of the detail hash (`detailHashOf`
  deletes `envelope`).
- *Strict support* (PROTOCOL.md §9.2; A04C `chainOfRows`) reads `slice.principalLossLiq` and `slice.bankedDdLiq` from
  the CPU `outer` replay (src/multi-security-d1-pool-a04c/replay.ts):
  - principal loss: the maximum over the lots alive in the slice of the canonical `tradeRisk(…).principalLossLiq`;
  - banked DD: `bankedDrawdown(pts, 'liquidation', boundary close)`, reset at the boundary.

  The SD04 chain core (`tools/multi-security-d1-pool/sd04/replay_core.ts`) passes only these slice figures to
  `chainOfRows`. The GPU envelope never reaches a support verdict.
- *Liquidation basis* includes the liquidated value of open lots (the `liq` path) and is not limited to realized
  losses.

**Synthetic fixtures** (`tools/multi-security-d1-pool/sd04/tests/replay_core.test.ts`, **32/32 pass**):

- the independent reset recomputation equals canonical `bankedDrawdown` on a path where:
  - the pre-boundary loss is distinct from (larger than) the within-slice loss;
  - a lot is open and under water across the boundary (gap 4,000; the canonical value is 8,000, while the whole-run
    value is 38,000);
  - a profitable lot sets a new banked high;
- a reset that ignored the boundary gap would understate the value (regression guard);
- hash equality with a 0.02 envelope difference fails, and swapped marked/liquidation fields fail;
- the envelope is reconciled against the CPU **whole run**, never against the slice;
- sign and alias guards;
- strict vs legacy at the exact $25,000 / $40,000 edges ($25,000 inside, $25,000.01 outside);
- an abstained fold → incomplete; an identity failure → blocked;
- the cross-boundary chained drawdown term;
- the canonical 5 bps × $100,000 switch charge per closed or adopted open lot (2 × $50), with no charge when the same
  configuration continues;
- the continuous banked DD across boundaries (no reset) is reported, but is never a gate;
- occupancy with funded book index 0 counted held and flat −1 not held;
- exact cap-exit reasons (`unconditional maximum hold`, not D1's own `maximum hold`) and carried-in lots.

**Real-data fixture** (`evidence/am3/replay-fixture.json`): the 4 sealed pilot-D24 slice items (EWA+SLV#0.0 and
EWA+SLV+XLV+KBE+ITB#0.0.0.0.0, legacy and flat, C23 boundary 2023-12-29) were replayed on the TypeScript engine (6 engine
runs, purpose diagnostic).

- Configuration id, canonical detail hash and slice net are **equal to the GPU's in 4/4**.
- The independent reset banked DD equals the canonical one (3,803.74).
- Slice principal loss and banked DD (3,803.74) are distinct from the whole-run envelope: 11,171.31 / 12,327.16
  (2-book) and 8,762.21 / 21,498.26 (5-book).

**Limit.** The pilot's slice rows store no GPU envelope, so envelope reconciliation on real data was not executed. It
runs on the first campaign slice rows (C21 round A), where every slice run carries its envelope. Real-data verification
now covers identity and slice semantics; envelope reconciliation is covered on fixtures.

**Conclusion.** No disagreement with the canonical definitions was found. No correction was needed and no verdict was
blocked.

## 7. Resources, storage, incidents

| item | value |
|---|---|
| SD04 cumulative spend | 23 job sessions (7 before AM3 + 16 timing), 144,491 requested, 0.1645 GPU-job h; all starts paired |
| AM3 timing wall time | 19:40:22Z → 19:48:20Z (7 min 58 s for the chain, 452.7 s of job wall time) |
| CPU diagnostic | 6 engine runs (real-data fixture); separate from the official ledger |
| Archives | 16 timing archives: 29–46 MB each → 1.7–4.1 MB zstd, each verified, the first restored in full; job caches 539 MB → 42 MB |
| Datasets | 2.0 GB of rebuildable superset datasets in `cache/datasets/` (git-ignored; kept, eligible for removal) |
| Free disk | 234 GiB (reserve 100 GiB, warning 120 GiB) |
| Incidents | none in this continuation; every job ended `complete` |

## 8. Disclosures

- D1. The STOP comes from the frozen rule, applied as written. Its two most conservative inputs (the single-centre P2 rate
  on all P2 work; the worst-case round-C load) are kept, not tuned.
- D2. The campaign controller and the analysis/export/ranking tools were not built: the stop precedes them. The
  replay/chains tool exists; only its core and its pilot fixture are tested.
- D3. Envelope reconciliation on real GPU rows is pending (see §6).
- D4. Review finding 5 (fail-closed slice rows in round A) is unchanged.
- D5. The unrestricted `npm test` was not run: it reads held-out data (after 2024-12-31). Targeted suites ran instead
  ([VERIFY.md](VERIFY.md)).
- D6. The timing pilot opened all four training doors D19–D24 for timing only (no causal selection), logged in
  `results/doors.jsonl` with purpose `pilot-am3 job …`.
