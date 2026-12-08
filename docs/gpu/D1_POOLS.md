# D1-only shared-capital pools of up to five books on the official GPU path

Since GPU Phase 12 (`research/gpu-phase12/`, integration report `docs/integrations/2026-12-04-gpu-d1-pools/REPORT.md`) the
official GPU evaluator executes a **D1-only pool of one to five distinct securities sharing one funded $100,000 slot**,
every book with its own D1 phenotype, RC 2 controls and per-book emergency policy (OFF, fixed or searchable). The
acceptance record carries this as an **explicit capability** (`poolCapability`); a record without it accepts no pool. The
legacy topology (D1·GDX + D1·VGT + Growth·GDX + Growth·VGT, Priority 3's pool) is unchanged and stays accepted. Nothing is
enabled by default: no existing study, phenotype, genome or protocol changes by merging `main`.

Since GPU Phase 13 (`research/gpu-phase13/`, integration report `docs/integrations/2026-12-06-d1-hold-cap/REPORT.md`)
every book of such a pool can also carry an optional **unconditional maximum hold** (OFF, a fixed cap or a searchable
grid of calendar days), accepted as the explicit capability `poolCapability.holdCap` (§8). OFF is the default and is
byte-identical to the Phase 12 behaviour: identities, keys, records and evaluations of every OFF book and candidate are
unchanged.

Since GPU Phase 14 (`research/gpu-phase14/`, integration report `docs/integrations/2026-12-07-d1-cap-cooldown/REPORT.md`)
every capped book can also carry an optional **post-cap reentry cooldown** (OFF, a fixed number or a searchable grid of
exchange sessions, 1…252): an allocator rule that refuses the book's funding for N sessions after a FUNDED
unconditional-maximum-hold exit, accepted as the explicit capability `poolCapability.capCooldown` (§9). OFF is the default,
never serialized and byte-identical to the Phase 13 behaviour.

## 1. Execution model (semantics are the CPU reference's)

- **A book** is one D1 virtual book run standalone on its own symbol (`runD1BookRc2`, or the sealed
  `runD1BookEmergency` when the book carries an emergency policy): its own signals, fills, stops, holds, restrictions.
  The symbol is the book's data; the rules are the accepted D1 rules, unchanged.
- **The pool** replays the books' virtual trades on one chronological minute timeline with ONE funded slot: the
  generalization `runPoolN` of Priority 3's `runPool` (`src/d1-pools/pool.ts`). On the legacy topology it is `runPool` bit
  for bit (a test); the legacy file `src/vg-d1-growth-joint/pool.ts` is untouched. Same-instant decisions follow the
  topology's **tie order**; a book refused for capital stays virtual ("slot occupied"); funding start, blackouts, whole
  shares, periods, detail and the risk envelope are the existing pool options.
- **Emergency policies** are per book and never cross books: a book's restriction blocks only that book; every executed
  emergency exit, virtual or funded, may arm its own restriction; no funding feedback (GPU Phase 11's semantics,
  [D1_EMERGENCY.md](D1_EMERGENCY.md)).
- **Record identity:** a pool record's `id` is the candidate identity `dp1-…` (topology, every book's phenotype,
  controls and policy, canonicalized); its archive key `D1POOL|<door>|tp1-…|<options>|dp1-…` adds the door and options.
  Pool and legacy identities never alias. `heldAtClose` (the book held at each close) is an index in the TOPOLOGY's book
  order (on the legacy path it is Priority 3's four-book order).

## 2. Code map (shared versus topology-specific)

| Piece | Where | Shared? |
|---|---|---|
| Every D1 rule (entries, exits, RC 2 controls, emergency stop and restriction) | CUDA `d1Book` (`src/gpu-backend/cuda/gb_d1.cuh`), CPU the sealed books | ONE implementation; `d1Kernel` (legacy) and `d1PoolKernel` (pool) are thin wrappers |
| The allocator (one slot, ties, refusals, marks, drawdowns, risk inputs) | CUDA `poolCore<NB,NS,…>` (`gb_pool.cuh`), CPU `runPoolN` | ONE template; legacy `poolKernel` = `poolCore<4,2>`, pool `poolKernelD1N` = `poolCore<5,5>` (bounded: N ≤ 5 books at run time) |
| Topology, candidate, options, identities, keys, support checks | `src/d1-pools/{topology,config}.ts` | pool-specific |
| Doors (N symbols on one calendar; pinned byte-prefix doors) | `src/d1-pools/door.ts` (`poolDoorOf`, `openPinnedPoolDoor`) | pool-specific |
| CPU reference (records, detail, envelope) | `src/d1-pools/evaluate.ts` (`evaluatePool`, `evaluatePoolDetail`, `envelopeOfPool`) | reuses the legacy record functions |
| Genome (conditional genes, canonicalization, sampling, mutation, crossover by book, neighbours, counts, hashes) | `src/d1-pools/genome.ts` (+ `src/d1-emergency/domain.ts` with the topology's book list) | pool-specific front end over Assignment 3's boxes |
| Wire format | protocol v6: batch kind 1, `GbPoolIn`/`GbPoolOut` (896 B), dataset v3 (`GB3DSET1`), `F_D1_POOL` (bit 41) | legacy kind 0 and its layouts unchanged |
| Host path, official gate, Lab, capability derivation | `encode.ts` `encodePoolTask`, `batch.ts`, `client.ts`, `hostPipeline.ts`, `pool.ts`, `official.ts` (topology checks), `lab.ts` (pool items), `domain.ts` `d1PoolDomain`, `acceptance.ts` `poolCapability` | one path for both kinds |

Maintenance rule: a change to a D1 rule is made once (`d1Book` and the CPU book) and covers both topologies; a change
to the allocator is made once (`poolCore` and `runPoolN`; `runPool` stays the frozen legacy reference). Either change is an
evaluation-dependency change: CUDA counterpart + parity evidence + a new acceptance record ([PARITY_CHECKLIST.md](PARITY_CHECKLIST.md)).

## 3. Supported and unsupported

| Item | Status |
|---|---|
| 1, 2, 3, 4 or 5 books; any distinct symbols matching `^[A-Z][A-Z0-9.]{0,9}$` that the door holds; explicit book order (slot j = the door's j-th symbol) and explicit tie order | **supported** (accepted sizes 1–5) |
| Per book: a fixed phenotype or Assignment 3's searchable structures (families A–D, decline gate, activation) on their boxes; RC 2 controls | **supported** |
| Per book: emergency OFF / fixed policy / searchable (T 700…1000 bps step 25; NONE, STAB, REC, AND, OR; n 1…10; r 100…800 bps step 50), heterogeneous across books | **supported** |
| Options: costs, interest, next-open stops, stop slippage, native arming, funding start, blackouts, period boundaries, disabled books, detail records, the risk envelope | **supported** |
| Per book: the unconditional maximum hold OFF / fixed N / searchable over a listed grid of calendar days (1…3,650), heterogeneous across books, with or without an emergency policy (§8) | **supported** (GPU Phase 13) |
| Per capped book: the post-cap reentry cooldown OFF / fixed N / searchable over a listed grid of exchange sessions (1…252), heterogeneous across books, conditional on the book's cap (§9) | **supported** (GPU Phase 14) |
| A cooldown on a book whose cap is OFF (candidate) or whose cap domain is OFF (domain); a non-integer, zero, negative or out-of-domain number of sessions; a cooldown on the legacy topology or in a legacy batch | **refused** before evaluation (CPU validators, encoder, server admission, official gate) |
| Whole shares | supported without policies; **refused** with any emergency policy (as Phase 11) |
| Six or more books; a duplicated or malformed symbol; a book not on the door; a tie order that is not a permutation; a policy or a cap on a disabled book; a non-integer, zero, negative or out-of-domain cap; unknown keys or versions | **refused** before evaluation (CPU validators, encoder, server admission, official gate) |
| A cap on the legacy topology (D1 + Growth) or in a legacy batch | **refused** (the server refuses a legacy batch carrying a cap; the cap is a D1-pool capability only) |
| Growth books inside a D1-only pool; mixing the legacy topology and a pool in one batch | not available (use the legacy topology for D1 + Growth) |

## 4. Adopting it in a study (verified example)

1. **Merge `main`** into the research branch (`git merge --no-ff main`); verify the record
   (`tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87 --binary research/gpu-phase14/build/gb14 --rebuild --device`, the record in force since GPU Phase 14)
   and run `npm run research-preflight -- --study research/<study>`. Merging changes nothing in a frozen study.
2. **Protocol:** fix the topology (symbols, book order, tie order), each book's mode (fixed phenotype or searchable
   structures), each book's emergency choice, the options, the door pins and the budget; record `poolDomainHash(domain)`
   and `topologyId(topology)`. A new study or an amendment adopts it; nothing is inherited implicitly.
3. **Door:** `openPinnedPoolDoor(spec, repoRoot)` (`src/d1-pools/door.ts`) on verified byte prefixes of the canonical
   files, the split ledger filtered to the window; every symbol must have the identical session calendar, session
   times and close times (`poolDoorOf` refuses a door whose calendars differ; 1–5 distinct, well-formed symbols).
4. **Genome and evaluation:** `samplePoolGenes` / `mutatePoolGenes` / `crossoverPoolGenes` / `poolNeighbours` on the
   domain, `decodePoolGenes` → a canonical `PoolCandidate`; evaluate through the Lab with pool items
   `{ pool: candidate, options, risk?: true, detail?: true }`; rank by the record `id`.
5. **Official gate:** `openOfficialGpuSession({ study, job, purpose: 'official-optimization', door, domain: d1PoolDomain(pd, { risk: true }), poolDomain: pd, plannedBatch })`.
   The gate refuses a pool size the record does not accept, a topology the server cannot hold, features outside the
   capability, and runs the precommitted pool parity subjects drawn from `pd`.

The example below is `docs/gpu/examples/d1-pool-adoption.example.ts` (run:
`GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types docs/gpu/examples/d1-pool-adoption.example.ts`;
its output is in `docs/integrations/2026-12-04-gpu-d1-pools/evidence/docs-example/`), and domains of the same kinds (five
books searchable, five books with N/emergency's policy fixed on one book, four books searchable, three books OFF) opened
the official gate on pinned D24 doors after the record (`tools/gpu-phase12/live-gate-pool.ts`, `research/gpu-phase12/results/post-record/`;
again after GPU Phase 13's record, with cap domains too: `tools/gpu-phase13/live-gate-pool.ts --caps search|fixed|single`,
`research/gpu-phase13/results/post-record/`; and after GPU Phase 14's record, with cooldown domains on COPX-free symbols:
`tools/gpu-phase14/live-gate-pool.ts --caps … --cooldown search|fixed|single`, `research/gpu-phase14/results/post-record/`).

```ts
import { fullSearchDomain } from '../d1-emergency/domain.ts';
import { topologyOf, bookIdsOf } from '../d1-pools/topology.ts';
import { canonicalPoolDomain, poolDomainHash, samplePoolGenes, decodePoolGenes } from '../d1-pools/genome.ts';
import { d1PoolDomain } from '../gpu-backend/domain.ts';

const ADOPTED = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const; // N/emergency's approved policy

// FIVE books: fixed and searchable phenotypes; a FIXED N/emergency-style policy, searchable policies, OFF books
const five = topologyOf(['GDX', 'VGT', 'COPX', 'ITB', 'IYT'], ['VGT', 'GDX', 'IYT', 'ITB', 'COPX']); // book order, tie order
const A = canonicalPoolDomain({
  version: 1,
  topology: five,
  books: {
    'D1:GDX': { mode: 'fixed', d1: gdxGrid, controls: null },   // frozen phenotypes: no genes, never mutated
    'D1:VGT': { mode: 'fixed', d1: vgtGrid, controls: null },
    'D1:COPX': { mode: 'search', families: ['A', 'B'] },        // Assignment 3's structures, narrowed
    'D1:ITB': { mode: 'search' },
    'D1:IYT': { mode: 'search', families: ['D'], gates: [true] }
  },
  emergency: {
    version: 1,
    books: {
      'D1:GDX': { mode: 'fixed', policy: ADOPTED },                                   // fixed
      'D1:COPX': fullSearchDomain(['D1:COPX'], true).books['D1:COPX'],                // searchable, OFF allowed
      'D1:ITB': { mode: 'search', allowOff: false, families: ['AND', 'OR'], tBps: { min: 850, max: 1000, step: 25 },
                  n: { min: 1, max: 3, step: 1 }, rBps: { min: 100, max: 300, step: 50 } } // searchable, narrowed
      // D1:VGT and D1:IYT have no entry: OFF
    }
  }
});

// FOUR books, every book and every policy searchable over the whole supported domain
const four = topologyOf(['DE', 'DIS', 'GDX', 'VGT']);
const B = canonicalPoolDomain({
  version: 1, topology: four,
  books: Object.fromEntries(bookIdsOf(four).map((b) => [b, { mode: 'search' }])),
  emergency: fullSearchDomain(bookIdsOf(four), true)
});

const candidate = decodePoolGenes(A, samplePoolGenes(A, rng));            // canonical PoolCandidate, id dp1-…
const records = await lab.evalMany([{ pool: candidate, options: {}, risk: true }]);
const features = d1PoolDomain(A, { risk: true });                          // → openOfficialGpuSession({ …, domain: features, poolDomain: A })
// protocol / manifest: poolDomainHash(A), topologyId(five)
```

Verified output (abridged): domain A has 58 genes (only the searchable books' active genes and two books' emergency
genes; the fixed books and OFF policies add none), domain B 88; both reach `D1_POOL` and `D1_EMERGENCY` (A also
`POOL_TIE_ORDER`); decode → encode is the identity on sampled genomes; the CPU record's `id` is the candidate identity.

## 5. Records and diagnostics

A pool record has the legacy record's fields (net, realized, unrealized, the minute drawdown with its instants, daily
DD, lots, wins/losses, interest, costs, peaks, periods, episodes, signature, virtual) plus per-book `books` (compact
stats), `rc` (per-book RC 2 counters) and `em` (per-book emergency counters for books with a policy). A candidate with a cap
adds `cap` (per capped book: its `days` and the pool's `funded` lots closed by the cap; absent for an OFF candidate). The detailed record
adds the pooled replay's funding log and series; the risk envelope (`risk: true`) carries the D1 principal-loss and
banked-capital metrics. Event-level emergency logs come from the CPU reference's diagnostic replay.

## 6. The multi-security study (illustrative adapter; nothing changes there)

`research/multi-security-d1-pool` (MSD1) searched each symbol standalone in the two-slot engine's VGT-named slot. A
later, separately authorized assignment could pool up to five of its frozen primaries as FIXED books.
`docs/gpu/examples/msd1-pool-adapter.example.ts` shows the mapping against the actual API: it reads MSD1's sealed
`frozen_candidates.json` read-only through `git show`, moves each primary's `cfg.d1.VGT` and `cfg.controls.books['D1:VGT']`
to `D1:<SYM>`, adds per-book emergency choices and checks canonicalization, genes (fixed books carry none), identities
and the gate features; it evaluates only on a synthetic door. Remaining study-specific work for such an assignment: its
brief and protocol (topology, tie order, options, which books are fixed or searchable, the budget), pinned pool doors
of its own (as `openPinnedPoolDoor`), its own selection and qualification rules, the standard's adoption and preflight,
and the user's authorization. Merging `main` into MSD1's branch would not alter its frozen protocol or results.

## 7. Commands

```bash
# engineering parity (non-official) of seeded pool subjects on a pinned development door or a synthetic one
GPU_POLICY_PURPOSE=parity-test node --no-maglev --expose-gc --experimental-transform-types tools/gpu-phase12/pool-parity.ts \
  --door D24 --symbols GDX,VGT,COPX,ITB,IYT --mode mixed --subjects 200 --options base,nextopen --label X --detail --risk --out <json>
# the live official gate for a pool domain (after the record; a preflight job, evaluates no search candidate)
GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types tools/gpu-phase12/live-gate-pool.ts \
  --study research/<study> --door D24 --symbols GDX,VGT,COPX,ITB,IYT --policies search
# throughput by size (report-only)
GPU_POLICY_PURPOSE=benchmark node --no-maglev --experimental-transform-types tools/gpu-phase12/bench-pool.ts \
  --door D24 --sizes 1,2,3,4,5 --modes off,all,mixed --n 8192 --reps 3 --out <json>
```

An official optimization with this capability still needs the user's authorization of the study, its own protocol and
the preflight; nothing here starts one.

## 8. The optional unconditional maximum hold per book (GPU Phase 13)

**Rule** (CPU reference `src/d1-hold-cap/book.ts`, CUDA `d1Book` in `gb_d1.cuh`; contract frozen in
`research/multi-security-d1-pool/assignment04/PROTOCOL.md` §2):

- **Age** = calendar days from the VIRTUAL lot's entry-fill session (the existing maximum hold's own calculation; weekends
  and holidays count; the entry session has age 0).
- **When:** only at a regular session's open. At the first session whose age is ≥ N the lot exits at that session's
  OPENING TRADE (bar 0), regardless of P&L, with the per-side cost and no stop slippage. Reason `'unconditional maximum
  hold'` (GPU reason code `RS_CAP` 14). No intraday cap exit; an early close is an ordinary session.
- **Precedence at that open:** the existing rules decide first and keep their label and fill when they act AT the open —
  a resting stop gapped through (`trailing stop gap`, `protective stop gap`, `emergency stop gap`), a sale carried from
  an earlier session (`buffered intraday loss`), a due conditional maximum hold below break-even (`maximum hold`). Every
  other decision of the existing rules acts later in the session and is pre-empted by the cap.
- **After the exit:** the ordinary close path (continuation window after a profitable exit, decline gate after a losing
  one); no cooldown, no re-entry suppression. A cap exit is not an emergency exit: it never arms or clears a restriction,
  and the emergency stop's active window is unchanged.
- **Pool:** a book rule — a funded lot exits exactly when its virtual trade does; the allocator is unchanged. As for
  every exit, a decision taken by another book at the instant a FUNDED lot leaves the slot still sees the slot occupied
  (decisions precede same-instant exits); at a VIRTUAL cap exit the capped book holds no slot.

**Configuration** (`src/d1-hold-cap/config.ts`): `cap: { version: 1, books: { 'D1:<SYM>': { mode: 'on', days: N } |
{ mode: 'off' } } }` on the `PoolCandidate`. Canonical form keeps only ON books; a candidate without an ON book has no
`cap` key, so OFF never changes an identity (`dp1-…`), an archive key or a record.

**Search domain** (`src/d1-hold-cap/domain.ts`): the pool domain's optional `cap: { version: 1, books: { 'D1:<SYM>':
{ mode: 'off' } | { mode: 'fixed', days } | { mode: 'search', allowOff, days: [N1 < … < Nk] } } }`. Fixed and OFF books carry
no gene; a searchable book carries an `on` gene (only with `allowOff`) and an ordinal `days` gene over its grid (only with
more than one value), appended after the emergency genes. `A04_CAP_GRID` = 5, 10, 15, 20, 30, 45, 60, 90, 120, 180 is the
grid MSD1 A04 is authorized to use; a different grid is a study's own protocol decision.

**Wire and capability:** protocol v7 (`GB_PROTOCOL_VERSION`), `GbD1In.capDays` (in the former padding: every struct size is
unchanged), feature bit `D1_HOLD_CAP` (42). `d1PoolDomain` derives the bit by encoding OFF, the fixed cap and the grid's
extremes for every capped book. The official gate (`official.ts`) refuses a pool domain that reaches the bit unless the
record in force carries `poolCapability.holdCap = { kind: 'unconditional maximum hold', version: 1, minDays: 1, maxDays:
3650, modes: ['off', 'fixed', 'search'], topologies: 'd1-only pools' }`; every earlier record lacks it.

**Capacity:** a short cap re-enters often, so a capped book can exceed the first device capacity (512 virtual trades per
book over 2016–2024: 10 of 122,880 seeded benchmark candidates with a cap on every book, half from the A04 grid and half
1–400 days, sizes 1–5). The official path
re-evaluates such a candidate ON THE GPU at the next capacity (`GpuPool`: 512 · 2^level, at most four escalations; never on
the CPU); the records after the retry equal the CPU reference (GPU Phase 13 amendment A3: 10 of 10 overflowing capped
candidates, 280 of 280 records and envelopes). Each escalation costs an extra device dispatch, which `GpuPool` batches.

**Adopting it:** as §4, with the cap in the candidate or domain and the Phase 13 record verified after merging `main`.
A cap is a strategy change: a study adopts it only through its own protocol (which books, which days, OFF as the matched
baseline) and the user's authorization; nothing in an existing study changes by merging `main`.

## 9. The optional post-cap reentry cooldown per book (GPU Phase 14)

**Rule** (CPU reference: the allocator `runPoolN`'s `cooldown` option, `src/d1-pools/pool.ts`, configured by
`src/d1-cap-cooldown/`; CUDA: the one `poolCore` in `gb_pool.cuh`; contract frozen in
`research/multi-security-d1-pool/assignment04d/FEATURE_CONTRACT.md` and copied to `research/gpu-phase14/FEATURE_CONTRACT.md`):

- **An allocator rule, not a book rule.** The virtual books, their cache keys and every exit are unchanged; only funding
  eligibility changes.
- **Trigger:** a FUNDED exit fill of book b whose canonical reason is `'unconditional maximum hold'` (the §8 cap exit; GPU
  reason `RS_CAP`), profitable or losing. A virtual-only cap exit and every other reason (trailing, protective, emergency,
  gap variants, buffered loss, the conditional `maximum hold`) never arm it; an at-open decision that takes precedence over
  a due cap keeps its reason and arms nothing.
- **Window:** a cap exit on session index S with N sessions refuses every later decision of b with decision session < S + N
  (S counts as session 1; eligibility resumes at the open of S + N). Sessions are the pool door's common calendar: weekends
  and holidays are not sessions; an early close is one.
- **Refusal:** reason `'post-cap cooldown'` (GPU funding refusal code `R_COOLDOWN` 5), tested after the blackout and before
  the occupied slot; never queued or resurrected; the slot is free for other books at once; decisions precede same-instant
  exits (unchanged). The emergency restriction (a book rule) and the cooldown (an allocator rule) are independent.
- **Requires the cap:** a cooldown on a book whose cap is OFF is refused (configuration, domain, encoder, server).

**Configuration:** `cooldown: { version: 1, books: { 'D1:<SYM>': { mode: 'on', sessions: N } | { mode: 'off' } } }` on the
`PoolCandidate`, N an integer in 1 … 252. OFF is never serialized: a candidate without an ON book has no `cooldown` key, and a
book's identity entry gains `cooldown: N` (after `cap`) only when ON, so OFF never changes an identity, key or record.

**Record:** a cooled candidate's compact record adds `cooldown: { 'D1:<SYM>': { sessions, refused } }` (the book's decisions
refused by the cooldown; the arming count equals `cap[book].funded`); the pooled result's per-reason `refusals` gains
`'post-cap cooldown'`; the detail funding log carries the reason with its occupant (so binding and non-binding refusals are
distinguishable).

**Search domain** (`src/d1-cap-cooldown/domain.ts`): the pool domain's optional `cooldown: { version: 1, books: { 'D1:<SYM>':
{ mode: 'off' } | { mode: 'fixed', sessions } | { mode: 'search', allowOff, sessions: [N1 < … < Nk] } } }`, appended after the
cap genes; a non-OFF cooldown mode needs the book's cap domain non-OFF. The genes are CONDITIONAL on the book's decoded cap
(inactive, level 0, while it is OFF; the `sessions` gene inactive while the cooldown's own `on` gene is 0); a fixed cooldown
applies whenever the cap is ON. `A04D_COOLDOWN_GRID` = 1, 2, 3, 5, 10 is MSD1 A04D's research domain.

**Wire and capability:** protocol v8; `GbPoolIn` and `GbPoolOut` grow from 896 to 928 bytes (`cooldown[5]` and
`cdRefused[5]` with padding appended; every legacy struct unchanged); feature bit `D1_CAP_COOLDOWN` (43). `d1PoolDomain`
derives the bit with the encoder's `poolCooldownFeature`. The official gate refuses a pool domain that reaches the bit unless
the record in force carries `poolCapability.capCooldown = { kind: 'post-cap reentry cooldown', version: 1, minSessions: 1,
maxSessions: 252, unit: 'exchange trading sessions', trigger: 'funded unconditional maximum hold exit', modes: ['off',
'fixed', 'search'], requires: 'holdCap', topologies: 'd1-only pools' }` together with `holdCap`; every earlier record lacks it.

**Accepted:** GPU Phase 14, record `76ff80fd…` (92 gates; CDA cooled pool parity, CDB planted classes and the CPU census,
CDM the cooled mini-optimizations, Q5, MO the multi-security study's COPX-free configurations and every A04 arm exactly;
`docs/integrations/2026-12-07-d1-cap-cooldown/REPORT.md`).

**Adopting it:** as §4 and §8, with the cooldown in the candidate or domain and the Phase 14 record verified after merging
`main`. A cooldown is a strategy change: a study adopts it only through its own protocol (which books, which sessions, the
cap-only arm as the matched baseline) and the user's authorization; nothing in an existing study changes by merging `main`.
