# MSD1-SD04 — Amended protocol 1.2.0 (amendment AM4: the GPU-job planning bound)

**What this file is.** PROTOCOL 1.2.0 is PROTOCOL 1.1.0 (`PROTOCOL-1.1.0.md`, sha256
`ba078f75595fd2848ae2db250eb93f7432e61846974f71501bf6d06856835a4d`, frozen by `results/protocol-freeze-AM3.json` sha256
`72b10227b259116d9dbd5fddb34c0143942aa527b81055a706c6457c6f206758`) **plus the changes below, and nothing else**. 1.1.0 is
itself PROTOCOL.md 1.0.0 (sha256 `69983a643924d72f2fecc3d1dbf55a7f5b64a3f9cfe602704f15d989634d4ce5`, frozen by
`results/protocol-freeze.json`) plus its delta. Neither 1.0.0 nor 1.1.0 is edited. Every section of 1.0.0 and 1.1.0 that this
file does not replace governs unchanged. This file is frozen by `results/protocol-freeze-AM4.json`, the AM4 link of the
amendment chain (§5), which pins the AM3 freeze's sha256, PROTOCOL-1.1.0.md, this file, the AM4 brief, the code digest and
the code amendments.

**Owner authorization.** The owner reviewed the AM3 STOP handoff and the recommendation to keep O1, raise the GPU-job
planning threshold to 53 hours, keep the 55-hour hard ceiling and proceed without further timing pilots. The owner's
response: **“I’m not concerned about the time. Please proceed with creating and providing a downloadable prompt for
Claude.”** The resulting brief `brief/CONTINUATION_AM4.md` (50 lines, 13,799 bytes, sha256
`c531d6a8923f5dcf1901a7afcafeb14928151c1c381a98f2aed71738ca23969b`, read in full to §5 "Stop at Gate D3") authorizes
alternative A1 of `continuation-o1/NEXT.md`, **modified to 53.0 h instead of 51.0 h**. Its interpretation (AMENDMENTS.md AM4):
an administrative resource amendment, not a scientific change; time minimization is not an objective; full coverage is.

## 1. Unchanged

Everything scientific and operational of 1.0.0 and 1.1.0: the universe (DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI,
ITB), the banks (every distinct qualified SD03 bank member per cutoff; their emergency and hold-cap settings as frozen),
the 1,023 subsets, the four cutoffs, the economics and risk policy, the census (4,621,056), strata and quotas, the
instruments, Q1–Q6, the band and runner-up rules (K = 1), promotion, selection, slices, chains, the 256-draw diagnostics,
the CPU identity and its 5,000-subject cap, causality, the 462 superset doors, three rounds per cutoff, the hard ceilings
(55 GPU-job hours AND 40,000,000 requested), the 36,000,000 planning bound, the ledger and its pairing, the launch guard,
the in-job timer, the storage rules (100 GiB reserve, 120 GiB warning, per-job dataset removal, zstd at round close), the
sizing model of 1.1.0 §4 (rates, per-call slice seconds, overheads, worst-case counts, the binding ×1.25 on evaluation AND
overhead, + 1 %), the reprojection and drift mechanism of 1.1.0 §5, Plan A only. No new engineering of the evaluation,
no new GPU capability, no COPX, no technology or Growth candidates, no cooldown, no mandatory constituents or cardinality.

## 2. The GPU-job planning bound (replaces the planning bullet of 1.1.0 §2)

| Resource control | 1.0.0 | AM3 (1.1.0) | **AM4 (1.2.0)** |
|---|---:|---:|---:|
| GPU-job planning bound | 21.6 h | 49.5 h | **53.0 h** |
| GPU-job hard ceiling | 24 h | 55 h | **55 h** (unchanged) |
| Requested-evaluation planning bound | 36,000,000 | 36,000,000 | **36,000,000** (unchanged) |
| Requested-evaluation hard ceiling | 40,000,000 | 40,000,000 | **40,000,000** (unchanged) |

- All figures are cumulative from the start of SD04 (both pilots, every gate charge, failed, interrupted and retried work,
  every campaign job); the ledger is never reset and no earlier work is exempted. At AM4: 23 job sessions, 144,491
  requested, 0.1645 GPU-job hours (`results/ledger.jsonl` sha256 `3135f88c…`, unchanged since `size-am3`).
- The original 10 % time reserve is **superseded**: 2 h remain between the 53.0 h planning bound and the 55 h hard ceiling.
  The evaluation reserve (4,000,000 between 36 M and 40 M) is unchanged. No further increase is authorized by AM4.

## 3. The AM4 sizing decision (amends 1.1.0 §4.6–§4.7; `size-am4`, no evaluation; `results/plan/sizing-AM4.json`)

1. **Same inputs, unchanged model.** `size-am4` recomputes the 1.1.0 §4 sizing from the **same sealed inputs** as
   `sizing-AM3.json` — the 1.0.0 pilot's `pilot-D19`/`pilot-D24` and the AM3 timing records D19/D21/D23/D24, each verified
   by its sha256 recorded in `sizing-AM3.json` — with the **identical rule and code** (`am3.ts` `loadMeasurements`,
   `sizingModelOf`, `project`). It refuses (no record) unless the recomputed measurements, model and worst-case counts are
   identical to `sizing-AM3.json`'s; with the ledger unchanged, every scenario total and the requested figure must equal
   AM3's exactly. No timing rerun, no new pilot, no post-hoc rate change.
2. **Spend.** The actual ledger. Expected at AM4 (ledger unchanged): expected 40.439 h, evaluation × 1.25 45.695 h,
   **binding 50.508 h**, requested 32,945,057 (sizing-AM3's figures, published rounding).
3. **Decision.** **GO only if the binding total ≤ 53.0 GPU-job hours AND requested ≤ 36,000,000.** Otherwise STOP (sealed as
   it is; no switch to Plan B/C, no rule change). A GO records the margins to the planning bound and to the hard ceiling.
4. **The record in force.** `sizing-AM4.json` is sealed and committed before the first campaign job. It carries the AM4
   identity (`amendment: "AM4"`, `freeze` = the AM4 freeze's sha256, `planBounds` 53 h / 36 M, `ceilings` 55 h / 40 M), the
   basis (`sizing-AM3.json`, its sha256 and STOP), the inputs, measurements, dispersion, model, spend, counts, scenarios,
   margins and the reconciliation with AM3. `sizing.json` (1.0.0 STOP) and `sizing-AM3.json` (AM3 STOP) remain sealed
   history; no campaign stage reads them.
5. **Independent reconciliation.** `tools/multi-security-d1-pool/sd04/sizing_check.py` recomputes the decision from the
   sealed inputs and the ledger with independent code (Python) and compares every figure with `sizing-AM4.json`; a
   discrepancy is investigated and reported, never resolved by manufacturing a GO.

## 4. Guards, reprojection and drift (amends 1.1.0 §5 and §7)

- Every official stage passes the original, AM3 and AM4 links of the amendment chain (`officialGuards`: `verifyAm3`, then
  `verifyAm4`); every campaign job's identity carries the AM4 freeze's sha256.
- Every **campaign** stage — `round` A/B/C (also with `--resume`), `plan-b`, `plan-c`, `select`, `reproject`, the drift
  check every 25 jobs and the reprojection after each round process — additionally requires the sealed, committed,
  validated GO record `sizing-AM4.json` bound to the AM4 freeze (`campaignGuards`). A missing, stale, mismatched or
  non-finite field refuses (fail closed): wrong amendment or freeze, bounds other than 53 h / 36 M, ceilings other than 55 h /
  40 M, a binding total that is non-finite or above 53 h, a requested figure that is non-integer or above 36 M, a STOP, a
  plan other than A, K ≠ 1, draws ≠ 256, any missing or non-finite model entry, multipliers < 1.25, allowance ≠ 0.01.
- The reprojection rule of 1.1.0 §5 is unchanged (actual spend + the remaining exact/worst-case work at max(1.25, the
  observed drift) per part + 1 % on the forecast; every 25 jobs, after every round process and at every cutoff boundary);
  its `fits` compares with **53.0 h AND 36,000,000**; a projection beyond either stops the chain at a safe point (exit 3).
  The hard 55 h / 40,000,000, the disk reserve and NaN refusal stay enforced at launch and by the in-job timer.
- A wall-clock delay, a session loss or an expected-time forecast alone is not a stop condition.

## 5. Code amendment A3 (engineering only; no scientific rule changes)

`results/amendments/A3.json`, chained from A2's `600c3579…`; the AM4 freeze pins the A3 digest and links from the AM3
freeze. Changes: `PLAN_GPU_JOB_HOURS` 49.5 → 53 (`AM3_PLAN_GPU_JOB_HOURS` 49.5 kept for the AM3 history); the version
constants (`PROTOCOL_VERSION` 1.2.0, `PROTOCOL_AM3_VERSION` 1.1.0, `AMENDMENT_ID` AM4, `AMENDMENT_AM3` AM3) so that the AM3
link and the sealed AM3 commands keep their identity; the AM4 link (`verifyAm4` with its pure check `am4Problems`,
`officialGuards`); the AM4 sizing reader and validator (`readSizing` → `sizing-AM4.json`, `validateSizingAm4`); the
campaign guard (`campaignGuards`) on every campaign stage and on `reproject`; `project` with explicit bounds (`AM3_BOUNDS`,
`AM4_BOUNDS`); `sizingModelOf`/`timingSpendOf` factored out of `size-am3` unchanged; `am4.ts` (`freeze-am4`, `size-am4`,
`reconcileWithAm3`); the commands of §7; `PROTOCOL-1.2.0.md` among the guarded study documents. Tests:
`src/multi-security-d1-pool-sd04/tests/am4.test.ts` (the sealed inputs reproduce AM3's figures exactly, STOP at 49.5 h and
GO at 53.0 h; the validator, the chain link and the reconciliation fail closed case by case; every campaign stage goes
through `campaignGuards`) and the AM3 tests updated for the history constant.

## 6. Real-data CPU/GPU risk reconciliation checkpoints (new; brief §3; non-official CPU, purpose `diagnostic`)

The AM3 verification showed detail-hash identity on four real pilot slice items, but those rows carried no GPU risk
envelope, so real-data CPU/GPU **envelope** parity is not yet shown. AM4 adds bounded checkpoints on the earliest official
scored campaign records, run by the controller between campaign steps with the authoritative TypeScript engine on the same
superset door and cutoff (SD03's pinned prefixes; no data after 2024-12-31). Tool: `tools/multi-security-d1-pool/sd04/recon.ts`
(outside the code digest; fixture-tested before C19 round A). Never a selection, qualification or ranking input.

- **R1a — whole-run census reconciliation, at the first round-A record of every cutoff.** The controller runs `round
  --round A --limit 1` (one job), then R1a on that sealed record, then the rest of round A. Subjects (deterministic from the
  record): up to **48 census rows**, evenly spaced in canonical key order over the record's rows (every subset size present
  in the record represented). Per row every column of `CENSUS_COLUMNS` is recomputed from the CPU record by the same
  `censusRow` code: the id, counts, flags and the per-book lot signature must be equal; the dollar fields (net, DD, the
  liquidated and marked envelope fields, interest, costs, principal-days) within the canonical tolerance **$0.01**
  (`replay_core.ts` `CENT`). Round-A records hold no P2 evidence and no detail hash; their detail identity is covered by R1b
  and R2.
- **R1b — whole-run detail identity and metric values, at the earliest round-B records of every cutoff.** The controller
  runs round B one job at a time (`--limit 1`) until the sealed round-B records in canonical door order hold P2 evidence,
  then R1b on up to the **first 6 P2 centres** (record and door order), then the rest of round B. Per centre: the canonical
  **detail hash** of the CPU detail record must equal the GPU's `detailHash`, AND the centre's net, DD, every envelope
  field, lots, wins, losses, interest, costs, sessions held, sessions and funded flag, and the cost-10-bps stress (net, DD,
  envelope), must match (counts and flags equal, dollars within $0.01). Hash identity alone is never accepted.
- **R2 — slice-level envelope and chain semantics, at the first C21 round-A record** (the first record holding C19
  forward-slice rows): before the rest of C21 round A, every slice row of that record (legacy and flat start) is replayed
  with `replay.ts` (A04C `outer`): detail identity, the envelope reconciliation field by field (`replay_core.ts`
  `reconcile`, $0.01) and the §4.1 semantics (`semanticsOf`: chained marked DD, the slice-level liquidated principal loss,
  the boundary-reset liquidated banked DD; the continuous banked DD report-only).
- **Fail closed.** Any mismatch, a missing field or a non-finite value stops the controller (exit 4) before further campaign
  work; the evidence is sealed as it is and reported as the blocker. A diagnostic never changes a selected phenotype.
- **Budget.** R1a ≤ 4 × 48 = 192 subjects, R1b ≤ 4 × 6 = 24 subjects, R2 ≤ 14 subjects (counted once: the fold replay
  reuses its sealed per-door file). Each subject is one to three CPU engine runs (reported separately as engine runs).
  R1a/R1b/R2 subjects count inside the **5,000-subject cap** together with the required 1.0.0 §9.4 replays (worst case
  3,269); the tools refuse a projection above the cap. Records: `results/recon/R1a-<cutoff>-<door>.json`,
  `results/recon/R1b-<cutoff>.json` (sealed); R2 is the sealed per-door replay file `results/replay/C19/<door>.json.gz`
  plus its check `results/recon/R2-C21-<door>.json` (sealed); CPU ledger `results/recon/cpu-ledger.jsonl`.

## 7. Commands and order (amends 1.1.0 §9)

New commands of `main.ts`: `freeze-am4`, `size-am4`. Order: commit → `code-amendment --id A3` → commit → `freeze-am4` →
commit → `size-am4` → commit → the independent sizing check → tooling gates (controller and analysis fixtures, R1a/R1b/R2
fixtures, targeted tests, typecheck, lint, preflight, acceptance, entrypoints, seal protection) → the controller
`tools/multi-security-d1-pool/sd04/campaign.sh` (1.1.0 §8; one official job at a time in `msd1.slice`), per cutoff C19,
C21, C23, C24:

1. `round --round A --limit 1 --drop-datasets` → commit → R1a (and at C21: R2) → commit;
2. `round --round A --drop-datasets` (the rest) → zstd → commit; at C21, C23, C24: the CPU replay of the previous fold's
   slice rows (`replay.ts replay-all`) → commit;
3. `plan-b` → commit → `round --round B --limit 1 --drop-datasets` until R1b has its subjects → R1b → commit → `round
   --round B --drop-datasets` (the rest) → zstd → commit → `plan-c` → commit → `round --round C --drop-datasets` → zstd →
   commit → `select` → commit → `reproject` (exit 3 stops at that safe point);

then `replay.ts chains` (after the C23 slices are replayed), the C24 export replays (1.0.0 §9.4), the analysis, exports
and rankings, the reports. Gate D3 ends SD04. Exact lines: `RUN_COMMANDS.md`.

## 8. Compatibility, deviations and disclosures

- The 1.0.0 and AM3 records (pilot, timing, freezes, A1, A2, both STOP sizings) stay valid, sealed history. The code digest
  moves only through sealed amendments (A1 → A2 → A3); the AM4 freeze pins the A3 digest, and a later amendment must chain
  after it.
- `STANDARD_ADOPTION.json` is not rewritten (SD03 AM1 precedent); retained pinned standard 5.0.0. Deviation **DV5**: the
  GPU-job planning bound 49.5 → 53.0 h by the owner's AM4 decision (the time reserve superseded); recorded in
  `AMENDMENTS.md` AM4 beside DV1–DV4.
