# MSD1-A04B — verification evidence

Everything below ran on Apollo on 2026-12-06 (UTC) in the main checkout `/home/chad/projects/margin-trading` (branch
`research/multi-security-d1-pool`), CPU only, purpose `diagnostic`, every long command in a transient systemd user unit of
`msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0). Exact commands: `RUN_COMMANDS.md`. Raw outputs:
`evidence/` (start, prefreeze, tests, final, reproducibility, runlogs), `results/`, `storage/`.

## 1. Start state and preflight (S0; `evidence/start/`)

| Check | Result |
|---|---|
| Brief | `brief/BRIEF.md`, 156 lines, 36,219 bytes, sha256 `d5df24b7…`; read in full including §9.2 and the final "Stop after the A04B handoff" line |
| Branch and remotes | `research/multi-security-d1-pool` = origin = `2e9e2b46` (the A04 handoff commit); `main` = origin/main = `808c4690`, an ancestor of HEAD: no merge needed; worktrees: the main checkout + two locked Strategy Lab release worktrees (untouched) |
| Working tree at start | only five pre-existing untracked directories of other studies (`research/d1-downside-protection*`, `research/gpu-phase10`, `research/msft-d1-growth`, `research/qqq-multi-hour-feasibility`): left untouched |
| Parallel jobs | no research unit or GPU job running (only the Strategy Lab service; not touched) |
| Phase 13 record | `config/gpu-backend/acceptance.json` sha256 `50f66897c7be1b88…` = out-of-band pin; `tools/gpu-backend/verify-acceptance.sh --binary research/gpu-phase13/build/gb13 --device --expect-record-sha256 …` **VERIFIED** (112 CPU, 7 CUDA, 12 host, 29 policy files; 75 evidence files; binary; device `GPU-ae5f222c…`); the "80 gates" figure is the generator's (`docs/integrations/2026-12-06-d1-hold-cap/REPORT.md`) |
| A04 handoff | ZIP sha256 `e081fb2a9cd222ccd82d82f529e91b91993ccdebdce7d6a3811b098c8f9b349a` (recomputed) |
| A04 sealed evidence | `final_checks.py`: 617/617 seals OK and read-only (A04 122, S1 112, S2-CH 336, P0-DET 3, S1-REF 7, amendment 1, S2-RM 36); ledger 3,268,515 counted + 3,219 of the failed S2-RM attempt = **3,271,734**; `analysis/arms.csv` 9,709 arms = 208 starting rows (9,478 pooled arms) + 231 one-book reference arms; 9,709 reconciled; 119 diagnostic records, 0 mismatches |
| seal-protect | `--check` exit 0: 1,724 sealed files, 1,670 protected, 0 content differences, 0 restored (the 43 "untracked or modified" are git-ignored `.cache` seals of an older study, unchanged since A04) |
| Storage | 279.9 GB (260.65 GiB) available; preflight plan PASS (peak ≤ 4.7 GiB) |
| Standard | 5.0.0 (`68487de7…`) read in full; scope `diagnostic`; adoption `STANDARD_ADOPTION.json` |

## 2. Implementation and tests (before the freeze; again at the end)

| Suite | Before the freeze | At the end (`evidence/final/tests/`) |
|---|---|---|
| `src/multi-security-d1-pool-a04b/tests/a04b.test.ts` (synthetic doors only) | 15/15 | **15/15** |
| `src/gpu-backend/tests/policy.test.ts` (merge gate: purposes, legacy-runner gate, entrypoint audit, acceptance) | 11/11 | **11/11** |
| `src/gpu-backend/tests/enforcement.test.ts` | 5/5 | **5/5** |
| `src/d1-pools/tests/pool.test.ts` (runPoolN equivalence, N-book invariants) | 6/6 | **6/6** |
| `src/multi-security-d1-pool-a04/tests/a04.test.ts` | 8/8 | **8/8** |
| `tsc --noEmit` (whole repository) | exit 0 | **exit 0** |

The A04B tests cover every case of brief §3.2: clock (scheduled minutes, early closes, the close instant, holidays);
topology refusals (0, 6, 7, duplicate and unknown books; the adapter refuses more than five books); **legacy = canonical**
on random 1–5-book pools with emergency and cap modes and sparse doors (exact); zero volume; partial entry with fills only at
bars after the decision, accounted at bar ends; partial exits; gap/holiday; an order spanning sessions with interest by
session dates; a stop while the entry is pending (the trigger bar still fills, liquidation after it); adverse liquidation;
no fill and expiry; a blocked competing decision and a decision at the deadline instant; the book's own liquidation refusing
its next decision; latency and window boundaries; the unbounded comparator; minimum fill; **deterministic replay**;
principal/interest/fee conservation and one slot on random pools (coverage: every order end state, 961 multi-tranche lots,
931 partial exits, 229 self-refusals); a **future-data mutation test** (every bar after an instant ×1.3 in price and ÷7 in
volume changes no decision, fill, mark or close value before it); the liquidity diagnostics (coverage, zero-volume minutes,
minutes to fill, censoring, infinite ratios). The full `npm test` was **not** run: it reads held-out rows (the vintage
test; memory note and A03 disclosure); only these targeted suites were.

## 3. Baseline identity (B0; `results/baseline/reference.json`, sealed before the freeze)

| Check | Result |
|---|---|
| canonical CPU replay (`evaluatePoolDetail`) = A04's sealed official detail hash | **100/100** reference subjects, bit-exact |
| adapter legacy fill model = runPoolN + canonical ledger (`identity.ts`: lots, fills, funding, decision counters, refusals, every session close, every ledger mark, minute DD with instants, banked DD and principal loss on both bases) | **100/100**, 0 differences |
| fold chains: adapter legacy slice net, slice DD, boundary equity, whole-run net/DD/lots = A03's sealed S5-CH; legacy identity on D21/D23/D24 | **72/72** |
| per scored subject: CANON = A04 sealed centre net (runner stop rule); per fold: CANON = A03 slice | 100 + 9 stress + 72: all equal (no stop) |
| reproducibility on the committed code (B0 ran on the working tree before the first A04B commit, D1) | `main.ts baseline --only` re-run for `COPX+DE+GDX+ITB|selected@OFF` and `COPX+DE+ITB@C19` at `652ad6a4`: identical (`evidence/reproducibility/`) |

## 4. Protocol, adoption and freeze

| Check | Result |
|---|---|
| Adoption | `STANDARD_ADOPTION.json` (5.0.0, scope diagnostic, non-official CPU backend; DP1 risk caps, DP2 door-file data pins, AD1–AD3); readAt = the first clock reading after the full read of the standard |
| Preflight | A04B study only: **PASS** (`evidence/prefreeze/preflight.txt`; the all-studies preflight was not run, DP2) |
| Freeze | `results/protocol-freeze.json` sha256 `2c3d9c4afda705d314f0e3ab21bddc5166337342ea2938e7ef8bae02a04eb46f`, sealed 2026-12-06T23:10:27Z at HEAD `7a63d0e6`, committed `00d4d324`; protocol `69da67e2…`, manifest `2ef4ce46…`, code digest `19e93d03…`; scored scenarios before it: 0 |
| At the end | protocol, manifest, adoption, brief and B0 unchanged since the freeze (`evidence/final/final-checks.json`) |
| Amendment | **AM1** (sealed code amendment `results/amendments/AM1.json`, amended digest `43d8f9ab…`): the audit's uncapped comparator; the first audit attempt failed and sealed nothing (`evidence/runlogs/chain-attempt1.log.txt`); no scenario, subject, metric or criterion changed |

## 5. The scored stages

| Stage | Records | Result |
|---|---|---|
| pilot (main) | 3 subjects, 75 replays, 8.3 s | PASS; projection 0.11 s per replay ≪ bounds (`evidence/pilot-projection.json`) |
| main | 100 subjects, 1,908 replays | sealed; 0 stops |
| stress | 9 subjects, 273 replays | sealed |
| fold | 72 chains, 252 replays | sealed; every CANON = A03 |
| liquidity | 7 symbols (+ decision CSVs) | sealed |
| audit | 4,887 funded lots | sealed after AM1 |
| deterministic replay | `tools/multi-security-d1-pool/a04b/reproduce.ts`: `COPX+DE+GDX+ITB|selected@OFF` main 33/33 and `COPX|reference:P@OFF` stress 41/41 scenario summaries recomputed on the committed code = the sealed records field by field | **74/74** (`evidence/reproducibility/scenario-replay-check.txt`) |
| legacy figures | A03 `copx-liquidity.csv` 469/469 and A04 `entries-reference-rows.csv` 237/237 funded COPX entries identical in A04B's audit; shortlist ratios 3.34–11.15× (A03: 3.3–11.2×) | reproduced |

## 6. Budget, data door, topology, storage and seals (`evidence/final/final-checks.json`)

| Check | Result |
|---|---|
| Replays | 2,509 (2,433 as frozen + 2 explanatory + 74 reproduction) ≤ 5,000; replay compute 364.3 s ≤ 8 h; **0 official evaluations**, no GPU process |
| Data door | 344 openings, all `D21` (49) / `D23` (48) / `D24` (247), all purpose `diagnostic`; latest door end 2024-12-31; latest row read `2025-01-01T00:56:00Z` = **2024-12-31 19:56 New York** (the D24 door holds every row before the New York midnight after its last session, as in A01–A04); **0 FULL or validation doors**; no `data/<SYM>/data.csv` row and no `dataset-report.json` read; unit tests synthetic only |
| Topology | every opening 1–5 symbols (max 5); 100 subjects and 72 fold subjects admitted by `admitSymbols` before any read; no 6- or 7-book replay anywhere |
| Storage | free 260.6 GiB at the end (start 260.65 GiB); preflight PASS (`storage/plan-full.json`); monitor between stages OK; outputs ≈ 54 MB; no archive created or deleted; A03's 35.1 GB datasets untouched |
| A04B seals | 251/251 OK and read-only (`results/seals.jsonl`) |
| Prior seals | A01 242/242, A03 659/659, A04 617/617 OK and read-only |
| Prior checksums | `CHECKSUMS.sha256` (A01) 1,253, assignment02 120, assignment03 4,196, assignment04 3,327 entries: **0 failures** (`evidence/final/prior-checksums.txt`) |
| seal-protect | `--check` exit 0: 1,670 protected, 0 content differences, 0 restored |
| Phase 13 record | `verify-acceptance.sh --binary … --device --expect-record-sha256 50f66897…`: **VERIFIED** at the end (no accepted file changed) |
| `main` | untouched (`808c4690`); nothing merged |

## 7. Discrepancies and disclosures

- **D1** B0 ran on the working-tree code before the first A04B commit (HEAD `2e9e2b46`); the code it used was committed
  unchanged except additive `summarize` fields (not used by the identity checks) and the liquidity module; the two
  re-runs on the committed code are identical (§3).
- **D2** The repository's `quantile` gives NaN when interpolating towards +Infinity; the liquidity code uses an
  infinity-safe copy (identical on finite samples).
- **D3** `logs/` directories are git-ignored in this study; run logs are copied to `evidence/runlogs/` (chain attempt 1,
  pilot, B0, audit).
- **D4** The first audit attempt failed (code defect; AM1); preserved.
- **D5** The brief's "plots where useful" was not treated as an explicit request for visuals (standing preference); no
  visual artifact was made.
- **Not run:** the full `npm test` (held-out rows), the all-studies preflight (DP2), any official GPU evaluation.
