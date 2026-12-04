# Report — the D1 emergency principal-loss protection as an official GPU capability (GPU Phase 11)

**Status:** see `WORK_RECOVERY.md` (top screen). This is an engineering and integration assignment
(`BRIEF.md`, sha256 `0ad048a6…`), not a strategy-research campaign. No optimization was run except the authorized
fixed-seed engineering mini-optimizations; nothing was selected, promoted or deployed; no live order exists.

## 1. Starting and final state

| Item | Value |
|---|---|
| `main` at the start | `9a73a4ec75891d73dcc61b55647b76cfc1f34d5d` (= `origin/main`, the N/emergency closing checkpoint; merge `08b86cca` before it) |
| Record in force at the start | GPU Phase 9 `9ebb33ce8620dead…` (binary gb9 `36dcc251…`), VERIFIED in the worktree before any change |
| Engineering branch | `feature/d1-emergency-gpu` (temporary worktree `/home/chad/.local/share/margin-trading-worktrees/d1-emergency-gpu`; the main checkout stayed on the completed multi-security study and was never written during the work) |
| Baseline tests (the worktree, read-only data) | `npm test` 1,974 / 1,969 pass / 1 fail (the vintage registry) / 4 skipped |
| Final | GPU Phase 11 **ACCEPTED** 2026-12-04T04:18:55Z: record `475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3`, binary gb11 `2607f2bfa27d8abbf439d00c598341728a372fabc264712bec5822171c9c689c` (reproducible), out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase11-475b224d.json`; supersedes Phase 9's `9ebb33ce…`. `npm test` with the record in force: 2,003 / 1,999 pass / **0 fail** / 4 skipped. Merge into `main`: §5.3 |

## 2. What was built

### 2.1 Architecture (one definition of the policy)

- **Semantics** stay in the sealed study `src/d1-gdx-emergency-protection/` (`book.ts`, `level.ts`, `policy.ts`;
  commit `d6d4a7cc`), byte-identical. Nothing re-implements the policy in TypeScript: the generic layer only says which
  D1 book carries which policy and assembles the sealed engine with the existing books and pool.
- **Generic layer** `src/d1-emergency/`:
  - `config.ts`: the versioned per-book configuration `{version: 1, books: {'D1:GDX'?, 'D1:VGT'?}}`, fail-closed
    validation (the sealed `policyErrors` + the supported domain), canonical form (active parameters only; OFF books
    omitted; all-OFF = null = legacy), the identity `em1-` + sha256(base id + canonical JSON), the archive-key suffix
    `|em1:<canonical JSON>`.
  - `domain.ts`: the optimizer interface — per book off / fixed / search, conditional genes (`on`, `family`, `t`, `n`,
    `r`) with canonicalization (inactive genes at level 0), decode ⇄ encode, sampling, mutation, crossover by book,
    neighbours, enumeration, counts, validation (inside the supported domain only), the domain hash.
  - `evaluate.ts`: the CPU reference (RC 2's runner with `runD1BookEmergency` per ON book; OFF calls the existing
    functions), the records (`em` counters after `rc`; `em1-` id), the support refusals.
  - `overlay.ts`: the lossless mapping of N/emergency's overlay; `diagnostics.ts`: per-book exits (funded / virtual),
    episodes (refusals, release, eligibility, open at end), reconciled with the counters.
- **GPU** (protocol v5): `gb.h` (`GbD1In` 152 B with `emOn, emT, emFamily, emN, emR`; `GbBookOut` 128 B with ten
  counters; `F_D1_EMERGENCY` = bit 40; reasons 12–13; statuses 49–53; bits 36–39, reasons 9–11, statuses 46–48 and
  protocol versions 3–4 belong to unmerged branches and stay unused); `gb_d1.cuh` (the port, below); `layout.ts`,
  `encode.ts` (`Task.emergency`), `batch.ts` (the record; unknown reason codes fail closed), `pool.ts` (emergency-output
  check), `lab.ts` (items with `emergency`; key suffix; delivery check), `official.ts` (precommitted emergency parity
  subjects for a domain that reaches the bit), `domain.ts` (`withEmergencyDomain`), `compat.ts` (the CPU entry),
  `toolchain.ts` (gb11), `client.ts` (the EPIPE race fix of GPU Phase 10's AM2, ported).

### 2.2 The CUDA port (line for line with the sealed classes)

| Sealed TypeScript | CUDA (`gb_d1.cuh`) |
|---|---|
| `level.ts` `liqAt`, `triggers`, `emergencyLevel` (bit-pattern bisection over the positive doubles) | `emTriggers`, `emergencyLevel` (unsigned 64-bit bisection; same operation order; `--fmad=false`) |
| `EmergencyExitManager.evaluate` (H(s) first, active iff age ≤ H, level at the session start, `max(L_p, L_e)` inside RC 1's evaluate, the tie label) | `emergencyEvaluate` (around the unchanged `riskEvaluate`; `jsmax`) |
| `EmergencyShadowBook.open` (E3: the entry session after the fill, `entryDayTrigger` at `L_e` or `max(L_p, L_e)`) | `d1Fill` block |
| `EmergencyShadowBook.close` (ties, the slippage stress after RC 1's close, counters, arming) | `d1Close` block (the decline gate sees the pre-slippage net, as RC 1's close) |
| `processBar` (the episode low with the fill-bar rule; refusal before the decline gate) | `d1ProcessBar` (`emObserveLow`, refusal counters) |
| `afterSession` (close as a low observation, S, R, the release; next-session eligibility) | the kernel's afterSession block |
| `finish` (open at end) | `emOpenAtEnd` |

### 2.3 Differences from the GDX-only overlay

| | N/emergency overlay (unchanged) | Generic capability |
|---|---|---|
| Books | D1·GDX only | each D1 engine slot, independently |
| Policies | the study grid | the same domain; a protocol may narrow it |
| Frictions, options | refused except the adopted economics | every accepted option set except whole shares |
| Evaluator | CPU (Strategy Lab, manual-eval) | CPU reference and the official GPU evaluator |
| Identity | `gep1-…` (configuration `gep1-8776bac1b9faf51a`) | `em1-…` of the record; the overlay maps losslessly (`emergencyOfOverlay`) |
| Diagnostics | the overlay ledger (funded / virtual, episodes) | per-book `emergencyDiagnostics` (same content, any book) and the record counters |

## 3. Acceptance (GPU Phase 11, `research/gpu-phase11/`)

Protocol frozen 2026-12-03T21:48:20Z (`results/protocol-freeze.json` `b88c41f5…`, commit `4ac1c9f8`); the 43-step chain
`chains/final.sh` ran 2026-12-03T21:48:26Z → 2026-12-04T04:17:53Z on the final binary; the generator wrote the record at
04:18:55Z with **53 of 53 gates PASS** (`results/accept-generator.log.txt`).

| Gate | Evidence | Result |
|---|---|---|
| B1 | `results/final-binary.json` | gb11 `2607f2bf…` reproducible; kernels differ from gb9 by design |
| A1 | `results/parity/final/SUMMARY.json` | 112 runs, **209,773 subjects** (205,296 seeded random genomes; 64,624 with per-D1-book emergency policies over the whole supported domain), 28 doors incl. the 8 fixtures and the 8 one-ulp boundary doors, 19 option sets, 464 determinism runs, 105,761 envelopes: **0 mismatches**; every coverage check true (every family, both books, every counter observed, every door and window, every option set, exit reasons) |
| D1 | `results/dataset-identity.json` | 38/38 named real-data runs and 34/34 emergency real-data runs: GPU dataset = Phase 9's (after A1) |
| A2 | `results/parity/finalists.json` | 48 sealed C24 finalists: CPU = GPU = sealed figures |
| R1–R3 | `results/risk-parity/` | edge D21 4,000, edge D24 4,000, finalists D24 384, random D19 4,000: 0 differing records / envelopes / rankings |
| R4 | `results/risk-parity/em-*.json` | with emergency policies: random D19 4,800 (base, slip 25, next-open), finalists D24 288 (base, cost 10, rate 14): 0 differing |
| A3 | `results/compare/a3-*.json`, `a2-*.json` | Assignment 3 C19 broad1 replay (64 lanes, 1,242,714 evaluations; 10.1× faster than sealed CPU), with risk (8.7×), Assignment 2 base (128 lanes, 2,196,920; 6.5×): identical to the sealed records |
| A4 | `results/compare/mini-*.json` | 9/9 identical (16 lanes, 30,749 evaluations): CPU = GPU, w1 = w0 = w8, stop 75 + resume, SIGKILL + resume, risk, two concurrent jobs |
| A4-EM | `results/compare/emmini-*.json` | 5/5 identical: mixed domain (184 evaluations) CPU = GPU, w0 = w8, stop + resume, SIGKILL + resume; fixed N/emergency policy (its whole 7-point space) CPU = GPU |
| Q1, Q2 | `results/qualify/` | 30,749 and 184 evaluations: both risk policies' qualification and orders CPU = GPU |
| EM1 | `results/anchors/anchors.json` | §4 |
| EM2 | `results/boundary/census.json` | 1,633 planted lows (at / one ulp above / one ulp below L_e, entry session and the next): 430 triggers at the target minute, **all filled at exactly L_e**; 189 lows one ulp above held, **0 triggered**; 0 bad (after A2) |
| A5 | `results/sanitizer-final/` | memcheck, racecheck, initcheck, synccheck: 0 errors, 97 subjects (64 with policies), all = CPU |
| A6 | `results/sustained/` | two concurrent processes × 32 min: 48 rounds and 1,572,864 evaluations each, parity 2,304/0, repeat 6,144/0, 0 failures |
| E3, E4 | `results/policy/` | negative 95/95 (22 emergency cases), tamper 27/27 (T24–T27 emergency), on the final pins |
| P2 | `results/throughput/throughput.json` | §3.1 |
| E7–E10 | `results/tests/`, `results/integrity/` | npm test (only the 3 record-in-force failures before the record), root tsc 0, Strategy Lab typecheck / lint / Vitest 339 / build / Playwright 84, portfolio parity 7/7 (N/emergency included), integrity 5/5 |
| S0–S2, A0, P1, P5 | the generator | superseded record, declared change exactly, carried set (A10 ×4, E2), --no-maglev everywhere, policy text, policy tests |

**Amendments** (`research/gpu-phase11/AMENDMENTS.md`; each preserved its failed attempt in `results/superseded/`): **A1**
gate D1's adapted tool also compared the synthetic boundary doors with Phase 9 (none exist there); **A2** the census
identified a target's position without its entry bar, so a position moved by another planted low was mistaken for it
(the engine behaved correctly); **A3** three defects of the generator and record tools found by the dry run (the fixed
A4-EM arm's 40-evaluation minimum on a 7-point space; Phase 9's 6-candidate catalog count; the seal check's exit status
against a baseline with 6 writable seals of `research/d1-gdx-emergency-protection/`); **A4** E3/E4 rerun on the final
pins because the generator is pinned. None changed a criterion, tolerance, the engine, the port or any data.

### 3.1 Throughput (P2, report-only; D24, 8,192 tasks × 3, 8 host workers)

| Topology | OFF evaluations/s | ON, both books | ON, D1·GDX only | wall ON/OFF (both) | D1 kernel ON/OFF |
|---|---|---|---|---|---|
| Joint (two D1 + Growth) | 1,420 | 1,404 | 1,414 | 1.012 | 1.276 |
| Multi-security D1 (D1 books only) | 2,235 | 1,999 | 1,994 | 1.120 | 1.284 |

The emergency path costs ~28 % in the D1 kernel (the level bisection, the restriction state); end to end ~1 % on the
joint topology (Growth dominates) and ~11–12 % on the D1-only topology.

## 4. Real-data anchors (brief §6; gate EM1, `research/gpu-phase11/results/anchors/anchors.json`)

At each endpoint the production overlay replay (Strategy Lab's path), the generic CPU reference and the GPU are
identical: records, books, pool, envelopes and emergency counters. The generic run reproduces the sealed study's
details (sha256 equal to the pins), and the data prefixes equal the study's pins.

| Endpoint | N/original | N/emergency | N/emergency minute DD | Funded lots | Emergency exits (funded / virtual) | Restrictions (released / open) |
|---|---|---|---|---|---|---|
| 2024-12-31 (DEV) | 388,031.02 | 388,031.02 | 19,459.83 | 32, all unchanged | 1 (0 / 1) | 1 (1 / 0) |
| 2026-10-30 (VAL) | 482,700.73 | 481,378.60 | 21,550.66 | 44, lot 40 altered | 2 (1 / 1), 1 gap | 2 (2 / 0) |
| 2026-12-01 (FINAL) | 477,002.83 | 482,155.86 | 21,550.66 | 46: 44 unchanged, lots 40 and 45 altered | 3 (2 / 1), 1 gap | 3 (3 / 0) |
| 2026-11-20 (open-restriction check) | 475,339.99 | 480,493.03 | — | — | 3 | 3 (2 / **1 open**) |

Events: 2022-07-05 virtual-only exit (trade 27, refused by the pool: the slot was held by D1·VGT lot 20; arms the
restriction); 2026-07-17 lot 40 gap exit at the open (−10,436.07 instead of −9,113.94); 2026-11-18 lot 45 exit at
exactly 9.75 % (−9,750.00 instead of −16,225.15); at 2026-11-20 the restriction after lot 45 is open. These are the
brief's figures exactly.

## 5. Tests, gates, merge

### 5.1 Tests

| Suite | Baseline (`9a73a4ec`, the worktree) | Final (record in force) |
|---|---|---|
| `npm test` | 1,974 / 1,969 pass / 1 fail (vintage registry) / 4 skipped | **2,003 / 1,999 pass / 0 fail / 4 skipped** (29 new tests; the vintage failure repaired) |
| Record-in-force subset (merge gate, independent re-verification, every study's preflight, emergency, overlay, datasets) | — | 115 / 115 |
| Root `tsc` | 0 errors | 0 errors |
| Strategy Lab | — | typecheck, lint, Vitest 339/339, build, Playwright 84 passed / 0 failed (campaign E9) |
| Study preflights | 33 | 34/34 PASS (incl. `gpu-phase11`) |

### 5.2 Post-record checks (`research/gpu-phase11/results/post-record/`)

`verify-acceptance.sh --expect-record-sha256 475b224d… --binary research/gpu-phase11/build/gb11 --rebuild --device`:
VERIFIED (19 PASS, reproducible rebuild, device). The live official gate: pilot domain on D24 open (35 features, 18/18
parity subjects); **an emergency search domain** (both D1 books, the whole supported domain, OFF allowed) open (36
features incl. `F_D1_EMERGENCY`, 33/33 parity subjects incl. the precommitted emergency subjects); N/emergency's fixed
policy open (36, 33/33); without `--no-maglev` and with purpose `diagnostic` refused (exit 3).

### 5.3 Merge into `main`

See the closing checkpoint (`WORK_RECOVERY.md`) and `VERIFICATION.md` §3.

## 6. Supported and unsupported (see `CAPABILITY_MATRIX.md`)

- Multi-security D1 pools on the official path are the **two D1 engine slots** of the accepted topology (any symbol per
  slot through the study's door, each slot OFF / fixed / searchable). **Arbitrary N-book pools are not supported**: the
  accepted evaluator has two D1 and two Growth slots; three or more D1 books in one pool need separate GPU-topology
  engineering (N-slot `GbCandIn`, pool kernel, encoder, acceptance) — the blocker `research/multi-security-d1-pool/NEXT.md`
  §2 records for its assignment 03.
- Refused before evaluation: whole shares with a policy; a policy on a disabled or Growth book; any malformed,
  off-domain or inapplicable value.

## 7. Future research handoff

`docs/gpu/D1_EMERGENCY.md` (the durable entry): what merging `main` brings automatically, what a study must integrate
(protocol domain + hash, genome tail, items, `withEmergencyDomain`, records), code examples and commands. A read-only
dry run of `research/multi-security-d1-pool` merged with this integration had 0 conflicts and type-checks with 0 errors
(`evidence/compatibility/msd1-merge-dryrun.json`); that branch was not modified.
