# D1-only shared-capital pools of up to five books on the official GPU path

Since GPU Phase 12 (`research/gpu-phase12/`, integration report `docs/integrations/2026-12-04-gpu-d1-pools/REPORT.md`) the
official GPU evaluator executes a **D1-only pool of one to five distinct securities sharing one funded $100,000 slot**,
every book with its own D1 phenotype, RC 2 controls and per-book emergency policy (OFF, fixed or searchable). The
acceptance record carries this as an **explicit capability** (`poolCapability`); a record without it accepts no pool. The
legacy topology (D1·GDX + D1·VGT + Growth·GDX + Growth·VGT, Priority 3's pool) is unchanged and stays accepted. Nothing is
enabled by default: no existing study, phenotype, genome or protocol changes by merging `main`.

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
| Whole shares | supported without policies; **refused** with any emergency policy (as Phase 11) |
| Six or more books; a duplicated or malformed symbol; a book not on the door; a tie order that is not a permutation; a policy on a disabled book; unknown keys or versions | **refused** before evaluation (CPU validators, encoder, server admission, official gate) |
| Growth books inside a D1-only pool; mixing the legacy topology and a pool in one batch | not available (use the legacy topology for D1 + Growth) |

## 4. Adopting it in a study (verified example)

1. **Merge `main`** into the research branch (`git merge --no-ff main`); verify the record
   (`tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d --binary research/gpu-phase12/build/gb12 --rebuild --device`)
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
the official gate on pinned D24 doors after the record (`tools/gpu-phase12/live-gate-pool.ts`, `research/gpu-phase12/results/post-record/`).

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
stats), `rc` (per-book RC 2 counters) and `em` (per-book emergency counters for books with a policy). The detailed record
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
