# ENGINEERING_VERIFICATION — RC 3 implementation, regression, parity and GPU acceptance status

Engineering facts only; no research result is reported here (those are in SCREENING_RESULTS.md).

## 1. What changed

| Path | Kind | In the GPU evaluation manifest? |
|---|---|---|
| `src/d1-risk-controls-rc3/config.ts`, `book.ts`, `run.ts` | **new** files: RC 3 configuration (validation, canonical form, identity, key), the RC 3 book and runner | no (not imported by the canonical evaluation path) |
| `src/d1-risk-controls-rc3/tests/*.test.ts` | new tests (35) | no |
| `src/d1-downside-protection/*.ts` | the study's code (subjects, baseline, provenance, paths, analysis, grid, screening runner and worker, freeze library) | no |
| `tools/d1-downside-protection/*` | report, freeze, finalize, inventory, launch and benchmark tools | no |
| `research/d1-downside-protection/**` | records and reports | — |
| `.gitignore` | the study's cache and build directories | — |

**No existing file was edited** (RC 1, RC 2, the frozen D1 engine, Priority 3's books/pool/record, the GPU backend, Strategy
Lab, every study). The compatibility manifest is therefore unchanged and the Phase 9 acceptance record re-verifies on this
branch: `tools/gpu-backend/verify-acceptance.sh` → "PASS source revision a63baf40268e is an ancestor of HEAD … PASS
binary research/gpu-phase9/build/gb9 sha256 … VERIFIED" (2026-11-30, before and after the RC 3 work).

## 2. Disabled-feature and incumbent parity (the brief's first acceptance requirement)

| Check | Scope | Result |
|---|---|---|
| RC 3 book with no RC 3 control = RC 2's book (trades, standalone figures, keys, logs, summaries) | 3 scenarios × 4 control sets; 200 random synthetic paths × grids × random RC 1/RC 2 controls, both stop fills, slippage stress | identical (`book.test.ts` E1) |
| RC 3 runner = RC 2 runner (books with logs, funding, lots, marks, drawdowns, record, identity, key) | synthetic two-symbol door, legacy / RC 1 / RC 2 configurations | identical (`pool.test.ts`) |
| N/original and New L0 through the RC 3 runner on D24 | sealed D24 targets; RC 2's complete pooled result | equal to the cent; byte-identical (`real.test.ts`) |
| 24 random existing-space configurations on D24 (Study 8 box, families A–D, gate, activation) | pooled result; forced RC 3 book vs RC 2 book on the real D1 books | identical |
| Registered identities | `riskId3` = `riskId2` for every RC 2-expressible configuration (incl. explicit OFF RC 3 controls); N/original `rc1-f1a8b57cb02455c3`, New L0 `a2e385640ca61012` | identical (`config.test.ts`, `real.test.ts`) |
| Screening: every run's identity recomputed (`riskId3`) and asserted equal to the frozen design's canonical id; every run's ledger rebuilt from raw bars and reconciled to the engine's minute marks (risk-metrics `reconcile`) | 7,125 configurations | see §4 |

## 3. Behavioural tests of the new mechanisms (synthetic, no market data)

`src/d1-risk-controls-rc3/tests/` — 35 tests, all pass (`node --no-maglev --experimental-transform-types --test
src/d1-risk-controls-rc3/tests/*.test.ts`): rapid vs slow loss of equal magnitude; pre-entry vs post-entry references
(market / clamp / full); entry-day vs next-session activation, never a same-minute buy and sell; gap-downs (A1 fills at the
next trade, A3 at the opening print — not a loss cap); missing minutes; a last-minute signal carried to the next opening
trade (also the early-close case: no eligible closing print after the decision); coincident triggers (stop in the signal
minute, through the next opening print, by a later low; maximum-hold and buffered-loss ties); a position above its entry
never triggers; A3 window boundaries, tighter-than-protective precedence and entry-day activation; the restriction's
severity threshold, financing-only losses, each release method (cooldown expiry exactly, rebound, deeper, upCloses, SMA,
expiry), repeat losses, "release is not a buy signal"; an unfunded virtual loss arming a security-specific restriction
while the other D1 book and Growth stay unchanged; RC 3 exits through the unchanged pool (funded fills = virtual fills, one
slot, Σ lots = net, an entry-session exit in a later minute); causality (80 random paths × random RC 3 controls: a
truncated history reproduces the full run's decisions, fills and restriction events); determinism; configuration
validation, canonicalization and identities. Corporate actions: no split occurs in the development door; every RC 3 rule
is a price ratio on the engine's adjusted series (scale-invariant).

## 4. Full test suite and screening integrity

- **`npm test` before the GPU port** (branch at `07a12f60` + the RC 3 evaluate module; unit `d1dp-npm-test` in the study
  slice, 2026-11-30T22:26Z): **1,970 tests, 1,966 pass, 0 fail, 4 skipped** = main's baseline (`ef0014bc`: 1,934 tests,
  1,930 pass, 0 fail, 4 skipped) + the 36 RC 3 tests; the 4 skips are main's data-pinned legacy suites. The suite's inherited
  regression tests reproduce other studies' sealed results on their own doors (including sealed validation windows); only
  pass/fail counts were read, and nothing from them enters any choice of this study.
- **S6 integrity:** 7,125 of 7,125 configurations ran, 0 failures; each one's identity recomputed and equal to the frozen
  design's canonical id; each ledger rebuilt from raw bars and reconciled to the engine's minute marks; the outputs' hashes
  match the completion record and the frozen design/code digests (`tools/d1-downside-protection/s6_finalize.ts`).
- **Acceptance record on this branch before the port:** `tools/gpu-backend/verify-acceptance.sh` VERIFIED (no file of the
  evaluation manifest or the enforcement group changed).

## 5. CPU/GPU parity and acceptance status for RC 3

(filled at the end of the assignment)

## 6. Strategy Lab, production and incumbents

Strategy Lab's code, catalog, service (release checkout `~/.local/share/strategy-lab/releases/15a7b64638df`) and state are
untouched; no production configuration, registered phenotype or sealed artifact of another study changed; nothing is
merged into `main`. Note for any future application integration: Strategy Lab's tests deliberately guard against D1
post-loss restriction controls (`apps/strategy-lab/tests/trading.test.ts`, `e2e/trading.spec.ts` word guards); exposing
RC 3 there would need a scoped, reviewed change and the user's decision.
