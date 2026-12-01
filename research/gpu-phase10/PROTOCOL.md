# GPU Phase 10 — acceptance for the D1 downside-protection campaign's evaluator (acceptance protocol)

- **Brief:** `brief/BRIEF.md` — the user's "Assignment 2 — D1 downside protection: RC 3 GPU acceptance, campaign
  protocol, and engineering pilot", verbatim, sha256 `96b84de075cabff4bfd6a156c4ac3c737fb522f535df218b8f77b1226cf1668b`.
  Its decision D2 authorizes the complete official acceptance, **including the fixed-seed mini-optimization and the
  interrupted/resumed comparison**; §7 lists the checklist items; the acceptance stays on the long-lived research branch
  `research/d1-downside-protection` (no merge into `main`).
- **Standard:** 5.0.0 (`docs/research/OPTIMIZATION_STANDARD.md`, sha256
  `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf`), scope **diagnostic** (engineering acceptance;
  `STANDARD_ADOPTION.json`), research date range R1 (`config/research/date-ranges.json`, sha256 `818be325…`).
- **Checklist:** `docs/gpu/PARITY_CHECKLIST.md` **§2**, a full cycle (CUDA sources, the CPU closure, the host path and the
  enforcement group changed).
- **Namespace.** `gpu-phase10` (`gpu-phase8` is the unmerged staged-stop branch's study; `gpu-phase9` is the record in force).
- **What this is not.** Not an optimization study: nothing is searched for selection, ranked, qualified or selected; the
  mini-optimizations are parity devices on the development door D19; no trading rule, threshold, domain or candidate is
  chosen from anything here; **no data after 2024-12-31 is read** (no FULL door, no 2025 window — brief §3, §7); nothing of
  the risk-envelope pilot runs.

## 1. Baseline (verified 2026-12-01)

| Item | Value |
|---|---|
| Branch | `research/d1-downside-protection` (main checkout; the Strategy Lab service runs from its release checkout and is not touched) |
| Base for integrity | `main` `ef0014bc` — the last commit before any D1 downside-protection change |
| Record in force | `config/gpu-backend/acceptance.json` (study gpu-phase9), sha256 `9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4`, out-of-band pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json`; STALE on this branch since Assignment 1's RC 3 port |
| Binary in force | `research/gpu-phase9/build/gb9` `36dcc25109a9ffada8951ba02d7745fe242e8bf781d268b68f4b57ddf7ab36aa` (protocol v2) |
| Device / runtime | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2 user-space toolkit, Node v24.21.0, `--no-maglev` |
| Development evidence before this campaign | non-official development binary `gb-a2dev` (`1dbbce28…`): 21,225 parity tasks, 0 mismatches; the campaign mini GPU = CPU, worker-exit / server-kill resume identical (`research/d1-downside-protection/RESEARCH_RECOVERY.md` A2-S8) |

## 2. The change and its classification

Against the record in force (Phase 9), the generator's gate S1 requires exactly:

1. **CUDA** (`src/gpu-backend/cuda/`): `gb.h`, `gb_d1.cuh`, `gb_pool.cuh` — protocol **v4**: Assignment 1's RC 3 port (A1
   decline exit, A3 early stop, the re-entry restriction) plus Assignment 2's **T1V** threshold (`declVolMethod`, `declVolN`,
   `declVolZ`; capability bit `F_D1_DECLINE_VOL` = 39; status 48) and the **per-book principal loss and funded-lot outputs**
   of risk mode (`GbCandOut` 768 B: `plBookMarked[4]`, `plBookLiq[4]`, `lotsBook[4]`).
2. **CPU closure:** RC 3's reference joins the closure (`compat.ts` cpuEntries): `src/d1-risk-controls-rc3/{book,config,
   evaluate,risk,run}.ts` added; no other closure file changed.
3. **Host group:** `batch.ts` (TaskResult.d1Risk), `encode.ts` (T1V fields, the d1Risk request), `layout.ts`, `pool.ts`
   (d1Risk delivery and its mismatch check), `compat.ts`, `toolchain.ts` (default binary `research/gpu-phase10/build/gb10`).
4. **Enforcement group:** `lab.ts` (RC 3 archive keys `labKeyOf` — RC 2 keys unchanged byte for byte —, the `d1Risk` item
   option, key `…|risk|d1risk`, `checkD1Risk`), `official.ts` (precommitted RC 3 parity subjects), `domain.ts`
   (`d1dpCampaignDomain`), `entrypoints.ts` + `config/gpu-backend/entrypoints.json` (this study's non-official declaration),
   the generator `tools/gpu-phase10/accept.ts`.
5. **Classification: full cycle (§2).** Every kernel, parity, optimizer, sanitizer and reliability item is fresh on gb10.
   **Carried** (unchanged-file conditions checked by the generator): the atomic dataset export (A10, 4 entries) and Phase
   6's job isolation (E2). **Lapsed:** Phase 5's V8 root-cause entries R1–R3 and the offline codec equivalence A2 (the codec
   changed); their role is taken by this campaign's serial-path, host-path and worker-count parity.

## 3. Resource contract

- Slice `gpup10.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0; `tools/gpu-phase10/launch-slice.sh`); every heavy
  step is its own transient unit; `node --no-maglev`; batch 8,192, 8 host workers; at most two GPU jobs at once.
- Disk: ≥ 40 GB free throughout (≈ 309 GB at the start); two Assignment 3 archives are restored read-only into
  `cache/restore/` (git-ignored) for R1–R3.

## 4. Data access

- **Development doors only:** D19, D21, D23, D24 and the regime windows W-QUIET, W-CRASH, W-BEAR, W-TREND and episodes
  E-2020, E-2022 (all slices of D24). `src/gpu-phase10/context.ts` refuses FULL; the 2025 episode is removed.
- Synthetic adversarial fixture doors S0–S7 (this study's seeds).
- No money figure of any searched or random configuration is a finding.

## 5. The campaign (`chains/final.sh`, then `tools/gpu-phase10/accept.ts`; commands in `RUN_COMMANDS.md`)

| Steps | Content | Gate |
|---|---|---|
| B1 | final binary gb10 (twice: reproducible), gb10-dev / -perturbed / -stale; kernels recorded against gb9 (they differ, as declared) | B1 |
| A1 | parity campaign `chains/parity.sh` (development doors and windows, ≈ 148,600 seeded random Assignment 3 genomes, ≈ 56,100 campaign genomes over all 45 strata, ≈ 9,400 RC 3 / T1V engineering-limit genomes, every option set, fixtures, determinism incl. host-worker counts; detail + risk runs compare the envelope and the per-book risk outputs; zero tolerance) and its summary | A1 |
| D1 | every real-data door's GPU dataset = GPU Phase 7's accepted export (matched by door) | D1 |
| A2 | Assignment 3's 48 sealed finalists on D24: CPU = GPU = sealed C24 figures | A2 |
| R1–R3 | risk-delivery parity through the EvalLab (restored C21/C24 edges, finalists, D19 random) | R1–R3 |
| A3 | sealed optimizer replays (Assignment 3 C19 broad1 plain and with the envelope; Assignment 2 C19 base) | A3 |
| A4 | Phase 9's fixed-seed mini-optimization (Assignment 3 genome): GPU 8/1/0 host workers, CPU, stopped + resumed, SIGKILLed + resumed, risk GPU/CPU, two jobs at once | A4 |
| A4c | **the campaign mini-optimization** (`job.ts --job cmini`: one stratum per track T0, T1, T1V, T3–T7 on D19; the campaign lane, P5-NS's P0 arm, the D1 objective; every item with envelope and d1Risk): GPU, CPU, serial path, graceful stop + resume, unit SIGKILL + resume, GPU-server SIGKILL + resume, host-worker exit + resume | A4c |
| Q1, Q2 | qualification/ranking parity on the risk mini archives; the campaign's decision inputs on the campaign mini archives | Q1, Q2 |
| A5 | compute-sanitizer (memcheck, racecheck, initcheck, synccheck) incl. campaign and limit subjects with d1Risk | A5 |
| E3, E4 | negative suite (new group `d1risk`: delivery mismatches, the encoder refusal, the Lab's validator, the Phase 9 binary refusing a v4 batch) and the source-tamper suite | E3, E4 |
| A6 | bounded reliability run, Mode A: two processes × 32 min, half campaign genomes, d1Risk compared | A6 |
| E7–E10 | `npm test`, root tsc, ESLint, Strategy Lab suites and portfolio parity, integrity of historical research | E7–E10 |
| then | the generator; commit; the record-in-force tests, the independent verifier (rebuild, device), the live official gate | — |

## 6. Gates

The generator's (`tools/gpu-phase10/accept.ts`): S0, S1, S2 (5 carried), A0, B1, D1, A1, A2, R1–R3 (4), A3 (3), A4 (9),
A4c (6), Q1, Q2, A5, A6 (2), E3, E4, E7, E8 (npm test: before the record only the record-in-force tests may fail; root tsc
0 errors), E9, E10, P1, P5. A failed gate keeps the record in force: the generator writes only
`results/acceptance-not-accepted.json`; the failure is diagnosed within scope and the applicable procedure rerun.

## 7. Adaptations (`STANDARD_ADOPTION.json`)

AD1 no roles or selection; AD2 the mini schedules are parity devices; AD3 development doors only (§4); AD4 the canonical
CPU engine (RC 3's, = RC 2's for every RC 2 configuration) is the unmodified reference; AD5 §5.9 not applicable; AD6 no
tuning benchmark; AD7 no money figure is a finding; AD8 bounded reliability; AD9 no risk-envelope pilot or research run;
AD10 the campaign runs in the main checkout (the Strategy Lab service runs from its release checkout since 2026-11-28).
