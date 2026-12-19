# MSD1-A05A engineering resolutions (ER-1 … ER-17) — version 1

Authority: `../brief/CONTINUATION_2026-12-19_ENGINEERING_COMPLETION.md` §4: "Resolve any underspecified choices
prospectively with versioned records. Escalate material scientific changes before adopting them." Frozen protocol:
`../PROTOCOL.md` 1.0.0 (sha256 `28fbf047…`) with `../AMENDMENTS.md` (`aa55b547…`). Code: `src/multi-security-d1-pool-a05a/`.

**Timing disclosure.** These resolutions were fixed in code during engineering (commits `dc8c6b686` to `aa128d4c5` on
`work/msd1-a05a-eng`). This document was written at close-out. No real strategy evaluation, GPU job or market-data read
has happened in A05A, so no outcome could inform them. They are prospective with respect to all evidence. The code
comments cite them as `ER-n`.

**Materiality.** None changes an arm, a budget line, an objective, the instrument, Q1–Q6, A1, the robust order, the data
doors or the risk envelope. Each one settles a detail that the protocol leaves open, and SD03, A03 or SD04 practice is
used wherever it exists. None is adopted as a scientific change. The owner may overrule any of them before the
engineering acceptance or the pilot. Five could be read as scientific choices and are flagged **(confirm)**: ER-4,
ER-5, ER-6, ER-9 and ER-16.

| ER | Subject | Resolution | Where |
|---|---|---|---|
| ER-1 | NSGA-II fidelity | The protocol prices 8 islands × 128 × 30 generations = 30,720 requested, which is one evaluation per child. Children are therefore scored at **centre fidelity** (net, marked DD, envelope, funded lots, violation). Neighbourhood families are used only at rungs 1–3 and in selection. | `search.ts`, `fitness.ts` |
| ER-2 | Counting | `requested` = the items this process **submitted**, including in-call duplicates and archive hits. The Lab's fresh/hits figures do not undercount an in-call duplicate. A job's planned requested is 50,000 core + 2,560 selection + 29 gate = **52,589**. The runner charges each attempt from these counters, and a failed or abandoned attempt is charged in full. | `evaluator.ts`, `runner_v2.py` |
| ER-3 | Seeded arm | For composition × cutoff C, **cutoff C sources only**. First comes SD04's selection at C for exactly this composition (rebuilt with SD04's builder and its id checked). Then come SD03's bank members at C, combined across books by bank-index sum and then lexicographically. Identities are distinct, there are at most 64, and each must encode into the seeded domain (otherwise it is rejected with a reason). Every source is verified against its study's `seals.jsonl` (sha256 and mode 0444) before use. A manifest naming another cutoff is refused. Result: 10,696 seeds over 240 jobs (3–64 each, 0 rejected), and 208 of 240 jobs start with their SD04 selection after the `+` subset-name fix. | `seeds.ts` |
| ER-4 **(confirm)** | Promotion to rungs | ⌈¼⌉ of the slots go to centre profit among plausible centres (the §2.4 guard). The rest follow the constrained Pareto order of [−net, marked DD], using NSGA-II fronts with crowding and SD03 constraint handling. Identities are distinct. Rung 1 draws from the screen, rung 2 from the whole centre archive, and rung 3 from the 16 rung-2 fits in fit order. | `search.ts` |
| ER-5 **(confirm)** | NSGA-II operators | Islands start from the rung-1 centres in fit order, then the archive in Pareto order, round robin. Selection is by binary crowded tournament. Crossover is uniform per book with p = 0.9. Mutation is per gene at rate 1/genes. Survivors are chosen (μ+λ). The best 4 migrate around the ring every 5 generations. A child whose identity is already archived is redrawn up to 16 times, then accepted as an archive hit (charged as requested). | `search.ts` |
| ER-6 **(confirm)** | Refinement | One pass around the top 4 rung-3 fits. It covers every ±1 move of an active ordinal gene and every other level of a categorical gene, canonical and distinct, at most 980 per start, in 2 calls per start. If fewer moves exist, the unspent requests are **not backfilled**: the plan's 3,920 is an upper bound, and the job reports its actual requested. | `search.ts` |
| ER-7 | Instrument | Taken unchanged from SD03, A03 and SD04 AD4: a Latin hypercube over 154 fixed columns (14 per symbol in canonical order, which gives common random numbers), A03 radii, clipping to the box, and categorical, emergency and hold-cap genes held at the centre. Duplicates are dropped and counted. | `instrument.ts` |
| ER-8 | Empty family | A family whose draws were all dropped (the centre cannot move) has **no robustness evidence**. It scores as all-failed (net −C0, risk C0), never as the centre's own value. | `fitness.ts` |
| ER-9 **(confirm)** | Shortlist and selection | The shortlist of 10 is 3 by centre profit (plausible, whole archive including refinement) plus 7 by provisional R (the highest rung fit). Distinct funded-lot ledgers are preferred. Selection families are 10 × 2 × 128, using the matrix's selection seeds. The job ranks by R in fit order. | `search.ts` |
| ER-10 | Miniature schedule | `msd1-a05a-mini/1` runs the **same control flow** with small stage sizes (core 352, selection 64, gate 29). It is used only for the fixture acceptance and, if the owner approves, the bounded real engineering acceptance (EA). It is never used by a pilot or campaign job. The fixture backend defaults to it; `MSD1_A05A_FIXTURE_SCHEDULE=full` selects the full schedule on the fixture. | `context.ts`, `main.ts` |
| ER-11 | §5.9 next-slice neighbourhood seeds | These are derived under the **confirmation job's** seed (namespace, job seed, labels). They never reuse a search job's selection seeds. | `confirm.ts` |
| ER-12 | Causal removal of a book | A disabled book's own emergency policy and hold cap are removed with it, because they cannot act on a book that does not trade. | `confirm.ts` |
| ER-13 | SD03 cache | A05A **never cuts into SD03's cache**. The verified SD03 prefix files must already exist (EA-0 preflight), and each is re-verified at use (size, sha256, last row, split ledger, session count). Every opening is logged in A05A's own door log. FULL, D25 and anything after 2024-12-31 are refused before a read. | `doors.ts` |
| ER-14 | Supplementary arm-leader confirmation (D-R1, brief §5) | For each arm, the leader of the robust order recomputed within that arm is confirmed **only if it is absent from the pooled ten**: at most 3 per confirmation job × 394 = 1,182, and 240 × 1,182 = **283,680** (= the brief's 720 × 394). It is segregated and report-only. There is no backfill. The pooled ten, plain protection and the composition primary are unchanged. The TS and Python implementations agree, and the TS primary must equal the Python primary or the runner stops with an integrity failure. | `select.ts`, `confirm.ts`, `selection.py`, `runner_v2.py` |
| ER-15 | Risk measure B | This is the second supplementary measure: banked realized versus liquidation, with explicit boundary economics. See `risk/MEASURE_B.md`. The sealed A04D measure is unchanged. | `measure_b.py`, `measureB.ts` |
| ER-16 **(confirm)** | One-book causal removal | Removing the only book of a one-book composition leaves cash only. Its outcome is **analytic** (net 0, DD 0, lots 0, marked `analytic`) and is not dispatched. The plan's (size + 1) pricing of causal reruns (996 in total) remains an upper bound; the 44 one-book confirmation jobs (11 compositions × 4 cutoffs) each spend 1 fewer (the top-episode blackout still runs), so 952 at most are dispatched. | `confirm.ts` |
| ER-17 | E3 guard defaults | Projected remaining writes before the next safe point are 256 MiB for search and 64 MiB for confirmation (conservative). The declared VRAM peak is 12,288 MiB (overridable by `MSD1_A05A_VRAM_PEAK_MIB`), **to be replaced by the EA measurement**. The thresholds are the frozen THRESHOLDS-v2 (`bd04a374…`), checked by sha256 at job start. Guard exits: 75 dispatch stop (not latched; the runner charges in full and resumes on the owner's or supervisor's resume), 76 hold and 77 critical (latched in `<job>/state/guard-latch.json`; the runner refuses the job before any reservation until `main.ts clear-guard --by --note`). None is retried automatically. | `guard.ts`, `main.ts`, `runner_v2.py` |

## Implementation conventions (not scientific)

- **One control flow.** `main.ts job --backend fixture|official` runs the same search, confirmation, checkpoints,
  guard and result writer. The fixture backend uses a calm synthetic door (`fixtures.ts`: a shared mean-reverting
  factor with 3–8 % dips, seeded by the composition's sha256 and cut by prefix), so the fixture exercises entries,
  exits, emergency and hold-cap paths. It is not a random score.
- **Official dispatch is disabled by default.** It needs `MSD1_A05A_DISPATCH=enabled` and an owner decision record
  (`authority.ts`: sha256, scope `acceptance|pilot|campaign`, door, GPU, attestation in force). The check runs
  **before any write, door or device is opened**. The only entry is `npm run msd1-a05a` (`--no-maglev`) →
  `src/gpu-backend/officialRunner.ts` (`GPU_POLICY_PURPOSE=official-optimization`) → `openOfficialGpuSession` →
  `GpuPool` → `EvalLab` inside `openJob`. Fault injection (`MSD1_A05A_TS_FAULT`) works only on the fixture backend, or
  on the official backend under an authorized `acceptance` scope (EA-3's G7 faults).
- **State.** The per-job state directory is `<job dir>/state`, shared across tries and attempts. It holds the RNG
  words, Sobol position, islands, fits and the pending call's exact items. A resumed attempt re-submits the pending call
  unchanged; the archive turns repeats into hits. The integrated tests show byte-identical results after a worker kill,
  a dispatch stop and a latched hold.
- **Results** are canonical JSON (sorted keys, no times), so a rerun compares byte for byte. Usage is exactly
  `{requestedEvaluations, gpuJobSeconds}`.
- **HG-2** (campaign host guard: required `memory.current`, `memory.peak` and `memory.events` for the live slice,
  freshness, validity, lifecycle evidence, fail closed) is implemented and tested in `tools/campaign`. It is **not
  installed**. The installed watchdog snapshot `6726b14b0120aa4c` keeps protecting existing work. Installation needs the
  owner's approval of `hostguard/HG2_UPGRADE.md`.
