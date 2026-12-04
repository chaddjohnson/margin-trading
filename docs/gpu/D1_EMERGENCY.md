# The per-D1-book emergency principal-loss protection on the official GPU path

Since GPU Phase 11 (accepted 2026-12-04, record `475b224d…`, binary gb11 `2607f2bf…`; `research/gpu-phase11/`, integration report
`docs/integrations/2026-12-03-d1-emergency-gpu/REPORT.md`) the emergency protection that N/emergency adopted on D1·GDX is a
**first-class, opt-in capability of the official GPU evaluator for every D1 book** of the accepted topology. Nothing is
enabled by default: every existing study, phenotype, genome and protocol runs exactly as before.

## 1. What the policy is (semantics: the sealed study, never redefined)

The definition is the sealed study `research/d1-gdx-emergency-protection/` (PROTOCOL.md §2,
`BASELINE_AND_MECHANISM_SPEC.md`; engine `src/d1-gdx-emergency-protection/book.ts`, `level.ts`, `policy.ts`, commit
`d6d4a7cc`, unchanged). In short, for a D1 virtual position:

- **Stop:** the liquidation-equivalent loss `liq(P) = q × (P × (1 − c/10,000)) − C − I(s)` triggers at
  `−liq × 10,000 ≥ T_bps × C` (inclusive). The resting level is the largest IEEE-754 double that triggers (exact
  bit-pattern bisection). Active from the fill through every session with calendar age ≤ the incumbent's effective maximum
  hold H(s) (13 d, or the latched adaptive extension); combined with an incumbent protective stop as `max(L_p, L_e)` inside
  RC 1's unchanged precedence; on the entry session after the fill. Gaps and next-open fills can exceed T (no loss cap);
  the stop-slippage stress applies to emergency fills as RC 1 applies it to protective fills.
- **Tie label:** a protective-type exit is an emergency exit only if the incumbent stop alone would not give the identical
  fill; otherwise the incumbent label stays and nothing is armed.
- **Restriction** (families STAB, REC, AND, OR; NONE = exit only): armed by every executed emergency exit, virtual or
  funded; while active the book's own arming is refused (the frozen machine is not called); the episode low (strictly
  lower lows), stability S (completed closes after the exit session; a new low resets) and recovery
  (`close × 10,000 ≥ low × (10,000 + r_bps)`) release it at a close, eligible from the next session. It never blocks
  another D1 book or Growth, and the allocator never feeds back into a book.

## 2. What is shared infrastructure (inherited automatically by merging `main`)

| Piece | Where |
|---|---|
| Versioned per-book configuration, fail-closed validation, canonical form, `em1-` identity, archive-key suffix | `src/d1-emergency/config.ts` (`EmergencyConfig`, `canonicalEmergency`, `emergencyId`, `emergencyKeySuffix`) |
| Lossless mapping of the N/emergency overlay | `src/d1-emergency/overlay.ts` (`emergencyOfOverlay`, `overlayOfEmergency`) |
| Optimizer interface: per-book off / fixed / search, conditional genes, canonicalization, sampling, mutation, crossover, neighbours, enumeration, domain hash | `src/d1-emergency/domain.ts` |
| CPU reference (authoritative): RC 2's pooled runner with the sealed `runD1BookEmergency` per ON book; records with `em` | `src/d1-emergency/evaluate.ts` (`runWithEmergency`, `evaluateEm`, `evaluateDetailEm`, `emergencySupportErrors`) |
| GPU task field, encoder, CUDA port, decoder, pool and Lab checks, official-gate parity subjects, reachable-domain derivation | `Task.emergency` (`src/gpu-backend/encode.ts`), capability `F_D1_EMERGENCY` (bit 40, protocol v5), `EvalLab.evalMany` items `emergency`, `withEmergencyDomain` (`src/gpu-backend/domain.ts`) |
| Acceptance | `config/gpu-backend/acceptance.json` written by GPU Phase 11 (binary `research/gpu-phase11/build/gb11`) |

## 3. What a study must integrate explicitly (per-study adapters)

1. **Protocol:** declare the emergency domain per D1 book (off / fixed policy / searchable ranges inside the supported
   domain — T 700…1000 bps step 25, families NONE/STAB/REC/AND/OR, n 1…10, r 100…800 bps step 50 — narrowed if wanted,
   never widened), and record `emergencyDomainHash(domain)` in the protocol and manifest. A study that does not opt in
   changes nothing.
2. **Genome:** append `emergencyGenes(domain)` to the study's own genome; decode with `decodeEmergencyGenes`; keep genomes
   canonical with `canonicalEmergencyGenes` (inactive genes at level 0); mutate/cross with the provided functions or the
   study's own operators followed by canonicalization.
3. **Evaluation:** pass the decoded configuration as `emergency` on every `EvalLab.evalMany` item (keys, dedupe, archive,
   resume and the GPU task follow automatically); never with whole shares (refused) and only for enabled D1 books.
4. **Official gate:** build the run's `DomainFeatures` with `withEmergencyDomain(baseDomain, grid, emergencyDomain)` so
   the gate checks the capability and adds the emergency parity subjects.
5. **Records:** an ON record has `id = emergencyId(riskId2(...), config)` (`em1-…`) and `em` (per ON book: exits,
   gapExits, entrySession, ties, competing, activations, refusedSessions, refusedMinutes, releases, openAtEnd) after `rc`.
   Ranking, qualification and tie-breaking code should use the record `id` (distinct per effective policy).

```ts
// a study's genome tail and evaluation items (the API exercised by src/d1-emergency/tests/ and tools/gpu-phase11/emmini.ts)
import { type EmergencyDomain, decodeEmergencyGenes, emergencyGenes, emergencyDomainHash, fixedDomain, fullSearchDomain }
  from '../d1-emergency/domain.ts';
import { withEmergencyDomain, assignment3Domain } from '../gpu-backend/domain.ts';

const emDomain: EmergencyDomain = {
  version: 1,
  books: {
    'D1:GDX': { mode: 'fixed', policy: { family: 'AND', tBps: 975, n: 1, rBps: 100 } },          // N/emergency's policy
    'D1:VGT': { mode: 'search', allowOff: true, families: ['NONE', 'AND'], tBps: { min: 700, max: 1000, step: 25 },
                n: { min: 1, max: 3, step: 1 }, rBps: { min: 100, max: 300, step: 50 } }
  }
};
const genes = emergencyGenes(emDomain);                 // [{book:'D1:VGT', name:'on'|'family'|'t'|'n'|'r', levels, kind}]
const em = decodeEmergencyGenes(emDomain, genomeTail);  // canonical EmergencyConfig | null (OFF)
const records = await lab.evalMany([{ cfg, options, risk: true, emergency: em }]);
const domain = withEmergencyDomain(assignment3Domain(grid), grid, emDomain); // → openOfficialGpuSession({ …, domain })
// protocol/manifest: emergencyDomainHash(emDomain)
```

## 4. Supported and unsupported combinations

| Combination | Status |
|---|---|
| Either or both D1 engine slots (`D1:GDX`, `D1:VGT`), each OFF / fixed / searchable, heterogeneous policies; any symbol per slot through the study's door (the multi-security pattern: research/multi-security-d1-pool puts each symbol in a slot) | **supported** (GPU = CPU, parity evidence A1) |
| With RC 2 controls (protective stop next-session / entry-day, hold legacy / disabled / adaptive, decline gate), Growth books on or off, D1 first or Growth first, explicit tie order, funding start, blackouts, period boundaries, native arming, every friction stress (costs, interest, next-open stops, stop slippage), detail records, the risk envelope | **supported** |
| Whole shares | **refused** (the funded lot would differ from the virtual $100,000 position whose principal loss the policy measures) |
| A policy on a disabled D1 book; a policy on a Growth book; an unknown version, family, key, off-grid or non-integer value; a parameter the family does not use | **refused** before evaluation |
| More than two D1 books in one pool | **supported since GPU Phase 12** on the D1-only pool path: 1–5 distinct D1 books sharing one funded slot, each book with its own emergency policy (OFF / fixed / searchable), [D1_POOLS.md](D1_POOLS.md). The legacy topology itself still has two D1 slots and two Growth slots (`gb.h` `GbCandIn`); Growth books are not part of the D1-only pools |
| Swing / breakeven D1 modes, record marks, lifecycles L1/L2, shadow eligibility | refused by the evaluator as before (outside the domain) |
| Emergency counters in the GPU record | the per-book counters above; the event-level logs (each trigger, refusal, new low, release) come from the CPU reference's diagnostic replay (`runWithEmergency` → `emergencyLogsOf`), which reconciles with the counters |

## 5. Commands

```bash
# inherit: merge main into a research branch (no conflict expected unless it edits src/gpu-backend/), then verify
git merge --no-ff main
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3 --binary research/gpu-phase11/build/gb11 --rebuild --device
npm run research-preflight -- --study research/<study>
# engineering parity (non-official) of a few emergency subjects on a door
GPU_POLICY_PURPOSE=parity-test node --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase11/parity.ts \
  --door D24 --options base --emergency mixed --random 200 --label X --out <json>
# N/emergency on the generic path: CPU reference = production overlay replay = GPU, at the pinned endpoints
GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase11/anchors.ts --out <json>
```

An official optimization with the capability still needs the user's authorization of the study, its own protocol and
the preflight; nothing here starts one.
