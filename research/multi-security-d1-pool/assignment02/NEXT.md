# MSD1-A02 — next steps, revised roadmap and decisions needed

Assignment 02 stops here. **Nothing below is authorized or started.** Each assignment needs the user's separate brief.
No candidate is deployment-qualified, because every A01 procedure failed its chronological check (REPORT §8). Chronology
is carried as governance in every later stage.

## 1. Revised roadmap

| # | Assignment | Content | Depends on |
|---|---|---|---|
| — | GPU Phase 12 (infrastructure) | **Complete and accepted** (record `16ca0f29…`). It must not be repeated. | — |
| A03 | Official frozen-phenotype screen of the 112 supported pools | The draft `amendment/AMENDMENT_A03_DRAFT.md` completed into `assignment03/PROTOCOL.md` and adopted (continuation; preflight). 112 primary-only pools (2–5 books; 26/30/30/26), emergency OFF, lexical tie order, the A01 risk caps. Pooled metrics, qualification analogues, the leave-one-out contributions, each pool's own fold chain (governance), category-fair advancement. Optional 9,072 alternates screen only if decided beforehand. | authorization; amendment adoption |
| A04 | Unconditional maximum hold: implementation and fresh acceptance | `unconditionalMaxHold` per `HOLD_AND_EMERGENCY_DESIGN.md` §3 (OFF byte-identical); CUDA counterpart; parity checklist §2 cycle; **new acceptance record**. A matched fixed-phenotype pilot (OFF, common caps 5–180 d, per-book caps). | A03 shortlist (or all 112, decided before A03's outcomes) |
| A05 | Matched joint optimization with hold and emergency arms | Per pool, all members' D1 parameters searched jointly against the whole-pool objective (COPX included; no locked standalone values). The cap is searchable per security {OFF, 5 … 180 d}. Four arms: baseline / hold-only / emergency-only (fixed policy, 2^k activation masks) / combined, with the same data, caps, seeds and budgets. Numerical emergency search is kept separate and later. | A03, A04 |
| A06 | Extensive optimization of finalists | Larger budgets on A05's finalists under the standard's extension rules. | A05 |
| A07 | Allocation and shadow-entry experiments | Neutral first-eligible baseline; tie-order sensitivity (17 of 189 phenotype pairs collide; 9 change outcomes); late-funded (shadow) entries, which need an engine change with fresh parity (A02 measured 133 of 484 blocked pair-opportunities still alive after their blocker's exit); priority alternatives with no VGT/GDX preference. The observe-only arming / would-arm diagnostics belong here. | A05 or A06 |
| A08 | Chronological robustness and selection improvements | Address A02's root causes (regime concentration, cell instability across cutoffs, sparse slices, non-transferring neighbourhoods): for example simpler families (DE's D-A was the only supported procedure), structure-stable selection, pooled fold chains. | A03–A07 |
| A09 | Execution sensitivity and historical stress | Per-symbol cost 5/10/20/50 bps, 1/5/15-minute delays, 10 %/20 % participation caps with partial fills (COPX: $100k is a median 5.6× its fill minute's dollar volume); pre-2016 tail stresses. | finalists |
| A10 | Frozen retrospective validation and final selection | Freeze finalists, rules and the validation plan, then open 2025-01-01 → **2026-10-23** once (retrospective; previously examined history). | A08, A09 |

## 2. Decisions needed from the user

1. **Authorize A03** and the Phase 12 adoption amendment (or a newer accepted record at that time).
2. **A03 scope:** primary-only (112, mandatory) or also the 9,072-configuration alternates screen (budget and selection
   rule fixed before A03).
3. **A03 instrument and advancement:** a joint Latin-hypercube pool neighbourhood (recommended) or per-book families; m
   per category (proposed 3).
4. **Emergency ablation timing:** an A03 sub-arm (all 1,596 fixed masks) or A05 on the shortlist (recommended: A05).
5. **Hold design choices:** post-cap continuation (default: same as any exit), independent per-book cap genes
   (recommended), and the refinement rule (`HOLD_AND_EMERGENCY_DESIGN.md` §6).
6. **Tie-order sensitivity permutations** (A03 §3 / A07).
7. **Optional repository follow-up on `main`:** register vintages for COPX, ITB, DE, DIS and IYT in
   `config/market-data/vintages.json`. Today only VGT and GDX are registered; the study's own pins cover the others.
   This needs the user's approval and belongs on `main`, not on this branch.

## 3. Inputs ready for A03

| Input | Where |
|---|---|
| Draft amendment and draft adoption (preflight PASS when instantiated) | `amendment/AMENDMENT_A03_DRAFT.md`, `amendment/STANDARD_ADOPTION.A03.draft.json` |
| Candidate manifest: 112 pools, identities, door pins, domain hashes, gate features, role counts | `amendment/A03-candidate-manifest.json`, `amendment/A03-pools.csv` |
| Emergency activation masks (1,596 fixed domains) | `amendment/A03-emergency-masks.csv` |
| Admission and guardrails (≤ 5 books; refusals before evaluation) | `src/multi-security-d1-pool-a02/pools.ts` (+ tests) |
| Exact mapping VGT-slot → `D1:<SYM>`, verified 21/21 | `tools/multi-security-d1-pool/a02/common.ts` `poolCandidateOf`; `results/baseline/baseline.json` |
| Throughput planning and limitations | `GPU_READINESS.md` §4–§5 |
| Contention, coverage and fold hypotheses | `REPORT.md` §3–§6; `results/complementarity/` |

## 4. Status

Assignment 02 is **complete**. It does not start A03, opens no official session, implements no strategy logic and touches
no production. The checkpoint is `../RESEARCH_RECOVERY.md`, and the commands are in `RUN_COMMANDS.md`.
