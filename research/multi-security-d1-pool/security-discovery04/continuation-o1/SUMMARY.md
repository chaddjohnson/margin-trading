# SD04 O1 continuation (AM3) — SUMMARY: STOPPED at the amended sizing gate

**Status: INCOMPLETE — early stop under the brief's §5/§7 rule.** The owner-authorized O1 continuation was implemented,
frozen and timed. Its frozen, conservative sizing rule says **STOP**:

- The **binding** forecast is **50.508 GPU-job hours**, above the **49.5 h planning bound** by 1.008 h (2.0 %). It
  multiplies evaluation and overhead elapsed time by 1.25, adds the 1 % allowance and the actual spend.
- Requested evaluations are **32,945,057**, within the 36,000,000 planning bound.
- Both figures are inside the hard ceilings of 55 h and 40,000,000.

No scored campaign job was launched, no selection exists, and nothing beyond SD04 was touched. Coverage was not
reduced, the bound was not raised and no rule was changed to make the plan fit. The owner's decision is in
[NEXT.md](NEXT.md).

## What was done (in order)

| step | result | record |
|---|---|---|
| Brief read in full through §7 | 29,717 bytes, sha256 `b6f7ab01…4736c` | `brief/CONTINUATION_O1_AM3.md` |
| Amendment AM3 (owner quote recorded), PROTOCOL 1.1.0 (delta over 1.0.0; 1.0.0 untouched) | committed `24b7de00` | `AMENDMENTS.md`, `PROTOCOL-1.1.0.md` |
| Code amendment A2 (amendment-chain guard, 55 h / 40 M ceilings, 49.5 h / 36 M plan, corrected per-call slice sizing, reprojection + drift, NaN-safe launch guard, per-job dataset removal) | sealed `5527e874`, code digest `c75e7e0d…` → `600c3579…` | `results/amendments/A2.json` |
| Independent pre-campaign review of A2 + dispositions | 1 finding kept fail-closed and disclosed | `evidence/am3/REVIEW_A2_PRE_CAMPAIGN.md` |
| AM3 freeze (amendment-chain link over the original freeze `c9430f05…`) | sealed `e5261c6a`, `72b10227…` | `results/protocol-freeze-AM3.json` |
| Supplemental timing pilot: 4 door groups × 4 jobs on the official GPU | 16 jobs, 131,532 requested (sublimit 250,000), 0.1258 GPU-job h (sublimit 0.5 h); all exits 0 | `results/pilot-am3/timing-D19/D21/D23/D24.json` |
| Amended sizing `size-am3` | **STOP** (binding 50.508 h) | `results/plan/sizing-AM3.json` (`a44d74f4…`) |
| Independent recomputation (Python, raw timing tables) | 69/69 figures equal the sealed record | `evidence/am3/sizing-independent.json` |
| §4.1 risk-semantics verification | 32/32 synthetic fixture tests; real-data fixture on the 4 sealed pilot-D24 slice items: hash identity 4/4, semantics OK | `tools/.../sd04/tests/replay_core.test.ts`, `evidence/am3/replay-fixture.json` |
| Storage | 16 timing archives zstd-compressed, verified, restore-tested; free disk 234 GiB (reserve 100, warning 120) | `storage/JOB_ACTIONS.jsonl` |

## The decision in numbers (all from `results/plan/sizing-AM3.json`, recomputed independently)

| scenario | evaluation h | overhead h | cumulative total h | vs 49.5 h |
|---|---:|---:|---:|---|
| expected | 20.817 | 19.059 | 40.439 | within |
| evaluation × 1.25 | 26.021 | 19.059 | 45.695 | within |
| **binding: evaluation and overhead × 1.25** | 26.021 | 23.824 | **50.508** | **exceeds by 1.008 h** |

What drives it:

- **Per-job overhead** is 19.06 h of the 40.44 h expected. It comes from 5,544 jobs at 6.9 s (D19) to 16.8 s (D24)
  each: the 29-evaluation smoke and parity gate plus the superset dataset build.
- **The P2 rate.** For every door, the frozen "maximum of the observations" rule picks the single-centre runner-up P2
  call (394 items): 0.0041–0.0074 s/eval, against 0.0024–0.0040 s/eval for the batched P2 calls. That rate is charged to
  all 1,180,424 P2 evaluations per cutoff.

The owner's review references were 37.72 / 42.96 / 47.14 h. The measured values are 40.44 / 45.70 / 50.51 h: about
+2.7 h in the expected model and +3.4 h under the binding stress.

## Alternatives (computed, none applied; each needs the owner's explicit approval)

| id | change | binding h | fits? |
|---|---|---:|---|
| A1 | raise the planning bound to ≥ 50.51 h (e.g. 51.0 h); hard 55 h / 40 M, scope and model unchanged | 50.508 | yes (reserve to 55 h: 4.49 h = 8.2 %) |
| A2 | sizing rule: the single-centre P2 rate only on round-C runner-up P2 (post-hoc rule change) | 47.085 | yes |
| A3 | Plan B (K = 0; no round C) — a scope reduction | 39.096 | yes |
| A4 | binding stress on evaluation only (weaker than approved; not recommended) | 45.695 | yes |
| A5 | reduce per-job overhead by ≥ 4.2 % (GPU enforcement engineering, acceptance STALE) | — | out of SD04 scope |
| A6 | sensitivity: the campaign fits if ≤ 91.2 % of the worst-case round-C load materializes | 49.500 at f = 0.912 | data-dependent |

**Recommendation: A1** (planning bound 51.0 h). It keeps the full O1 / Plan A design, the frozen conservative model and
the ×1.25 binding stress. Per-round reprojection with drift (already implemented and tested) would still stop the
campaign safely if reality is slower. Details and the resume procedure are in [NEXT.md](NEXT.md).

## Not produced (because of the stop)

- **Screening results.** No census, P1/P2 screening, selections, chains, RANKINGS or POOL_BANKS results exist; the
  original `POOL_BANKS.md` still describes the frozen banks.
- **Campaign tooling.** The durable campaign controller and the analysis/export/ranking tools were not built.
- **Replay/chains tool.** It is built (`tools/multi-security-d1-pool/sd04/replay.ts`, `replay_core.ts`), but only its
  pure core and its pilot fixture are tested. Its `replay`, `replay-all` and `chains` commands need round-A records that
  do not exist yet.

Start here: this file → [NEXT.md](NEXT.md) → [REPORT.md](REPORT.md) → [TABLES.md](TABLES.md) →
[VERIFY.md](VERIFY.md) → [DATA_BOUNDARY_AUDIT.md](DATA_BOUNDARY_AUDIT.md) → [RUN_COMMANDS.md](RUN_COMMANDS.md).
