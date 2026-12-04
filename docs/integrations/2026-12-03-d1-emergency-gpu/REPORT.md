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
| Final | ⟨§5⟩ |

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

## 3. Acceptance ⟨filled after the campaign⟩

## 4. Real-data anchors (brief §6) ⟨filled after the campaign⟩

## 5. Tests, gates, merge ⟨filled after the campaign⟩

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
