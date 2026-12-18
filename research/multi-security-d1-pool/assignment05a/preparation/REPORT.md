# MSD1-A05A preparation — report (Gate A05A-PREP)

Authority: owner authorization of 2026-12-18 (`../brief/CONTINUATION_2026-12-18_PREPARATION_AUTHORIZATION.md`,
sha256 `36816b0f…`); decisions in `DECISIONS.json`. Scope: preparation only. **Spend: 0 requested evaluations, 0
GPU-job seconds. No market data was read, no strategy was evaluated, no GPU computation ran.** Evidence categories:
formal historical research records (sealed SD03–SD05 files, read only), synthetic tests on disposable roots, offline
code tests, passive host telemetry, and MODEL estimates (labelled). Nothing here is a measurement of A05A.

## 1. Integration (C1) and the historical verification

- **Historical verification first, on the pre-integration tree** (`bdd1b6f8`, unchanged `evidence/verify_gate_sd05.sh`):
  39 PASS. Seal baseline: 1,673 protected files, 0 differ, 11 absent, 43 untracked.
- **Merge of `main` `5e13b610` into the study branch** in an isolated sparse worktree (since removed): merge commit
  `1f068036`, tree `88f48b1a` equal to the reviewed trial merge, no conflict; no file under `src/` or `config/` changed;
  `package.json` changed on both sides and equals the reviewed merge. Standard **6.0.0** and campaign policy **2.2.0**
  adopted for A05A only; every earlier MSD1 study keeps its pins (12 preflights PASS on 5.0.0, data-less).
- **Integration verifier** (`tools/multi-security-d1-pool/a05a/verify_integration.py`, 13 checks, negative fixtures
  for every check): PASS 13/13 after the merge (`1f068036`) and after the RF1 fix (`8c86fdfc`). Two verifier
  development defects were found and fixed before the first PASS (run 1: node path, both-sides files, slices counted
  as units; run 2: seal record compared from stdout instead of the full record); both failed outputs are kept.
- **The historical SD05 verifier on the new tree** is informational only (brief §2.3): 34 PASS / 5 FAIL, every
  difference attributed to C1 or the RF1 fix (`evidence/historical/verify_gate_sd05.post-integration.attribution.json`).
  Its expectations were not edited.
- GPU acceptance on the integrated tree: `verify-acceptance.sh` VERIFIED, record `76ff80fd…` (Phase 14) ACCEPTED;
  GPU policy test 11/11.

## 2. Campaign tool: RF1 and the D1 resource holds

- **RF1** (SD05-G2): frozen reproducer `tools/campaign/acceptance/rf1_regression.py` (`dae714e5…`): the affected tool
  `73927f42…` FAILS 6/15 checks, the fixed tool `057762ca…` PASSES 15/15. A CPU-only stage reserving 0 GPU seconds now
  runs under its own wall timeout; a positive GPU-time reservation without `resources.gpu` is refused at validation;
  GPU stages keep their hard time cap. Full acceptance matrix on the fixed tool: 32/32 scenarios, 215 checks.
- **D1 host guard** (owner authorization §4/§5; commit `1924a0e9`): an opt-in `resources.hostGuard` block pins the frozen
  THRESHOLDS-v2 file (`host/THRESHOLDS-v2.json`, sha256 `bd04a374…`). The campaign's own supervisor samples /proc and its
  cgroups every 5 s. It stops dispatch at a first dip below the memory floor. It latches a persisted hold, which stops
  the attempt at its safe point and blocks the campaign (`resource-hold`), on: memory below the floor for 15 s; paging
  with degradation for 30 s; the work slice at 0.85 × its MemoryHigh; or an interference the owner declares with the
  new `campaign.py hold`. Lost telemetry or an OOM fails closed (`resource-critical`, never retried). Only
  `resume --note` clears a hold, after 120 s of stable recovery with ≥ 12 GiB + the next stage's MemoryHigh. Campaigns
  without the block are unchanged (unit-tested). Mocked telemetry only: no real pressure was induced.
- **Final tool** `6726b14b0120aa4c…`: 240 unit tests OK (2 skipped), storage 40 OK; **full acceptance matrix 33/33
  PASS (231 checks)** including s31 (RF1) and s32 (host guard, 16 checks), no unit left; RF1 regression 15/15 on the
  final tool (`evidence/tool/`). The s32 development runs of the agent that built the guard: run 1 15/16 (its own
  final unit check raced a supervisor's exit), run 2 16/16 (`evidence/tool/s32-agent/`).
- Limits (disclosed, `NEXT.md` §5): the slice-near-limit rule counts page cache (false holds possible); an OOM is
  never retried in a guarded campaign; interference is declared, not detected; the thresholds' throughput-degradation
  and imminent-OOM rules are left to the runner/pilot; real reboot recovery is still simulated only.

## 3. Continuous-risk reconstruction (G4: supplementary, never a gate)

Details: `risk/RISK_RECONSTRUCTION.md`. From SD04's sealed replay records only (1,390 files verified against SD04
`CHECKSUMS.sha256` before parsing):

| Finding | Result |
|---|---|
| "SD04 paths unavailable" (SD05) | resolved: legacy slice paths retained for 1,709 / 1,709 subjects; flat-start paths never retained |
| Sealed continuous banked DD recomputed (A04D rule) | 204 / 204 complete chains equal to the cent |
| Per-slice reset banked DD recomputed | 575 / 575 equal (37 bound-only) |
| Strict three-cap chains | 8: DE, DE+SLV, DE+XBI, DE+XLB, DE+XLB+SLV, EWA, EWA+SLV, IBB+KBE |
| All three caps continuously (A04D rule) | 2: EWA ($19,647.11), IBB+KBE ($22,559.31) |
| **D-R1 (escalated)** | the A04D rule ignores the boundary gap; a gap-aware rule changes 116 of 204 chains (DE+XBI $54,510.86 → $32,124.03; DE+SLV would pass continuously) |
| 22 C24 centres with nominal net above N | listed with slot, size and chain status (`evidence/risk/c24-nominal-exceedances.json`); none has strict support; context only |
| The six "alternatives" | not identifiable from repository records; owner list needed |

## 4. Protocol and adoption

`../PROTOCOL.md` 1.0.0 (frozen for preparation; nothing authorized to run) with `../AMENDMENTS.md` (A1: the primary is
the robust order recomputed over the qualified confirmed centres, as SD04; O1: worker loss; O2: pilot P6/P7 priced).
`../STANDARD_ADOPTION.json`: 6.0.0, scope continuation, SD03 D24 door pins copied from SD04's verified adoption (not
re-hashed: no market data read; the pilot's P0 verifies them). Preflight PASS in a data-less sparse worktree.

Resolved design points: own-symbol doors from SD03 pins with a superset-identity gate; seed namespace `msd1-a05a`;
the seeded arm uses cutoff-eligible SD03 banks and SD04 selections as initial points only; selection families are a
separate priced line; confirmation per (composition, cutoff) across arms with the plain arm protected; the SD03/SD04
confirmation rule (qualifies, never ranks); runner exit codes 0/2/3/4/5; strict chronology primary, continuous risk
supplementary on both bases pending D-R1; concentration diagnostics with §2.6 causal reruns.

## 5. Plan, budget and reconciliation (MODEL)

`plan/plan.json` (deterministic; regenerated byte for byte by the preparation campaign). 720 search jobs
(60 compositions × 4 cutoffs × 3 arms) + 240 confirmation jobs.

| Line | Requested |
|---|---:|
| core search 720 × 50,000 | 36,000,000 |
| selection families 720 × 2,560 | 1,843,200 |
| confirmation 240 × 3,940 | 945,600 |
| gates (search 20,880 + confirmation 6,960) | 27,840 |
| forward-slice rows 180 × 8 | 1,440 |
| §5.9 next-slice neighbourhoods 180 × 256 | 46,080 |
| §2.6 causal removal reruns | 996 |
| **subtotal** | **38,865,156** |
| + 1 % contingency | 388,652 |
| **planned total** (margin to 50 M: 10,746,192) | **39,253,808** |

- **The 50,000 per job does not include the selection neighbourhoods** (`plan.json` `selectionProof`): the basis
  priced E + 394 per confirmed centre, and 394 holds no selection family; SD04 paid its selection draws in P1, which
  A05A does not have. Work the basis did not price: 1,898,676 requested (selection 1,843,200; confirmation gates
  6,960; slice rows 1,440; §5.9 46,080; §2.6 996). The core search is not reduced.
- **Independent search coverage:** E = 50,000 per (composition, cutoff, arm) ≈ 2.5 % of one SD03 symbol-cutoff job
  and ≈ 2.8 SD03 broad lanes, for a genome of up to five books.
- **GPU-job time (MODEL):** central 15.35 h, conservative **39.0 h** (margin 3,596 s to 144,000 s). By cutoff
  (conservative): C19 27,451 s, C21 33,075 s, C23 38,544 s, C24 41,334 s. The model applies the five-book small-call
  rate to every size, so projections are size-independent by construction until measured. The NSGA-II layout
  (8 islands × 128 × 30 generations) was fixed for call efficiency at design time, before any timing; with the first
  layout the conservative model was 45.3 h.
- **Throughput-loss scenarios (illustrative, conservative):** a uniform 10 % / 20 % / 30 % loss would give
  43.33 / 48.75 / 55.72 h — above the 40 h ceiling. A pre-registered sizing stop applies (protocol §7.3).

All-60 projections by size (`plan/projections-60.csv`, per-composition rows):

| Size | Compositions | Requested | GPU h central (A) | GPU h conservative (A) | conservative at 20 % loss | at 30 % loss |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 11 | 7,125,184 | 2.81 | 7.15 | 8.94 | 10.21 |
| 2 | 12 | 7,772,976 | 3.07 | 7.80 | 9.75 | 11.14 |
| 3 | 11 | 7,125,272 | 2.81 | 7.15 | 8.94 | 10.21 |
| 4 | 9 | 5,829,804 | 2.30 | 5.85 | 7.31 | 8.36 |
| 5 | 17 | 11,011,920 | 4.35 | 11.05 | 13.81 | 15.79 |
| **all** | **60** | **38,865,156** | **15.35** | **39.00** | **48.75** | **55.72** |

SD04's historical 12.0–25.9 GPU-job h estimate is context only.

## 6. Pilot (proposed; inert)

`pilot/PILOT_SPEC.json`, `pilot/PAIRED_RESULT_TABLES.md` (templates without numbers), `pilot/FUTURE_ACCEPTANCE.md`.

| Component | Requested normal / worst | GPU-job s normal / worst |
|---|---:|---:|
| P0 smoke and attestation (G1) | 116 / 232 | 47 / 152 |
| P1 sizing by size × door | 164,130 / 196,956 | 260 / 732 |
| P2 worker/batch sweep | 65,652 / 82,065 | 135 / 377 |
| P3 determinism repeat (G8) | 16,413 / 32,826 | 34 / 151 |
| P4 recovery: graceful, unit kill, worker kill (G7) | 49,239 / 98,478 | 102 / 452 |
| P5 confirmation-job sizing | 4,239 / 8,478 | 30 / 95 |
| P6 causal prefix invariance (G2) | 16,413 / 32,826 | 26 / 117 |
| P7 identity checks (G4, G5) | 67 / 134 | 17 / 53 |
| **ordinary pilot** | **316,269 / 451,995** | **651 / 2,129** |
| PA paired A/B (two pairs, incremental) | 210,356 / 315,534 | 325 / 1,281 |
| optional retest (not proposed) | 105,178 | 427 |
| **proposed allowance** (ordinary worst + paired worst) | **767,529** | **3,410** |

The allowance is 1.54 % of the requested ceiling and 2.37 % of the GPU-time ceiling. The A/B design (A naturally
quiet, B confirmed concurrent platform activity; classification by passive guest-CPU counters against the frozen
baseline; two pairs A→B, B→A; loss % = 100 × (1 − B/A); bands ≤ 10 / 10–20 / 20–30 / > 30 %) is preserved for a
later, separately approved pilot. **No measured A/B claim and no concurrent clearance exist at this gate.**

## 7. Runner and fault acceptance

`tools/multi-security-d1-pool/a05a/runner.py`: causal per-cutoff order, approval and backend refusals, per-job
reserve/settle through the campaign budget, atomic self-hashed checkpoint, resume without duplicates, sealed
selections, exit codes 0/2/3/4/5. The official backend is **not implemented** (pending: the TypeScript search core
on `openOfficialGpuSession` → `GpuPool` → `EvalLab`); it refuses. Synthetic backend only, on disposable roots.

**E2E fault matrix PASS: 4 groups, 26 checks** (`evidence/runner/e2e/`; real campaign tool `6726b14b`, disposable
roots and ledgers, repo head `b11e3870`, runner `206afc8c…`), fixture plan cut from the real job matrix (2
compositions × C19/C21 × 3 arms + confirmations, bounds scaled):

| Group | Scenarios | Result |
|---|---|---|
| r1 | happy path → analysis → report → handoff ZIP → storage maintenance → gate (handoff ready); causal seals (C19 then C21), read-only; spend = Σ usage = planned; one completion per job; refusal past the gate; the runner refuses outside a supervised campaign | PASS 9/9 |
| r2 | owner stop + resume; stage unit SIGKILL; backend worker loss (settled charged); SIGKILL between result and settlement (reconciled, byte-identical rerun); supervisor SIGKILL (watchdog restart) — all reach seals identical to r1 | PASS 5/5 |
| r3 | corrupt checkpoint (never resumed); overrun (ledger budget incident → blocked); malformed and missing usage (exit 4 → integrity); nondeterministic rerun (exit 5); identical worker loss → early escalation; progressing worker loss → 1 + 3 retries exhausted | PASS 7/7 |
| r4 | budget cap (the crossing reservation is refused → exit 3 → blocked; spent ≤ cap); no approval, official backend, campaign phase without pilot review (exit 5 → integrity, zero spend, nothing written); disk peak refused by the start preflight | PASS 5/5 |

Development trials (scratch, not evidence) found **three runner defects, fixed before the recorded run** (commit
`b11e3870`): the cutoff seal read a confirmation list the plan job does not carry; the final verifier read the ledger
without its caps; no file in the campaign's checkpoint directory, so every continuation failed closed (a one-time
pointer record now names the results root and plan). Five expectations of the E2E script were corrected to the
tool's documented, stricter behaviour (fixture storage opt-out, disk peaks within the estimate, a terminal
supervisor's exit, a budget incident for an overrun, early escalation of identical failures).

## 8. Host and other workloads

Passive observation only. Thresholds v1 frozen before any measurement; baseline-1 contaminated by this session's own
survey agents (two MemAvailable dips with swap-out; disclosed, not used); clean baseline-2 (67 samples); THRESHOLDS-v2
frozen (tightening only). GPU ownership verified separate from the VM. The QEMU/KVM workload was never touched,
entered, inspected, paused or reprioritized.

## 9. Watchdog upgrade (C2)

The D1 production watchdog now runs the final tested release `6726b14b0120aa4c…`, installed with the supported
mechanism (`campaign.py install-watchdog`) at an idle boundary. Evidence: `evidence/c2/`
(`tools/multi-security-d1-pool/a05a/c2_watchdog.py`).

| Step | Time (UTC) | Result |
|---|---|---|
| precheck | 19:02 | ok: msd1-sd05 and sm02-cleanup complete, no open attempt; prior snapshot `ad6d5ffc` verifies; the installed units equal the units regenerated from it byte for byte (rollback reproduces them exactly) |
| compat | 19:02 | ok: on copies of the production root, old and new tools give identical dry-run watchdog actions (idle) and read every campaign's status and events |
| rehearse | 19:02–19:04 | ok: transient timers on an isolated copy, new → rollback to old → new again, 2 natural passes each, no unit left |
| precheck (again) | 19:04 | ok |
| install | 19:04:10 | ok: only ExecStart's snapshot path changed (`ad6d5ffc513907ab` → `6726b14b0120aa4c`); the timer unit is unchanged; the installed unit's own PATH was used; prior snapshots kept (`2ea226df`, `ad6d5ffc`, `e566dae3`, `efc24c83`) |
| verify | 19:04:12 | ok: snapshot digest `6726b14b…` re-verified; exactly one production watchdog timer, active and enabled |
| observe | 19:04:53, 19:05:54, 19:06:55 | ok: three natural passes after the install, 61 s apart, every action idle |

Rollback (not needed): `c2_watchdog.py rollback --old ad6d5ffc513907ab` reinstalls the prior snapshot. No other
unit or service was changed; no production campaign was running or unresolved.

## 10. Disclosures

1. Baseline-1 contaminated by this session's own agents (memory dips, swap-out); replaced by baseline-2.
2. THRESHOLDS-v1 `frozenAt` was corrected after an initial typed timestamp (recorded in the file's history).
3. Verifier development defects (integration verifier runs 1–2; risk self-test fixture expectations) were fixed
   before the first PASS; the failed outputs are kept.
4. D-R1: the sealed A04D continuous-risk rule ignores the boundary gap (escalated, not changed).
5. The NSGA-II island layout was chosen for call efficiency at design time (no timing seen).
6. Preflight data pins are not re-hashed here (no market data reads); P0 verifies them.
7. The six "alternatives" are not identifiable from the repository.
8. The official A05A backend is not implemented; every real-data gate is pending a funded pilot.
9. Three runner defects were found by the E2E development trials and fixed before the recorded run (§7); five E2E
   expectations were corrected to the tool's documented stricter behaviour. The scratch trials are not evidence.
10. The first final run of the integration verifier failed C12 only because it counted its own transient scope
    (`mtca05aprep-vi-*` matches the `mtc*` unit pattern); it was rerun outside a scope and passed 13/13. Both outputs
    are kept (`evidence/integration/verify-integration.final*.json.gz`).
11. The host guard and the E2E faults use mocked telemetry and synthetic jobs only; no real memory pressure, reboot or
    GPU fault was induced (the brief forbids provoking activity).
12. The storage estimate's temporary paths were moved from /tmp (a 27 GiB tmpfs below the 100 GiB reserve, refused by
    the storage preflight) to `~/.cache/a05a-prep-tmp` on the root filesystem; stage disk peaks are fractional so the
    estimate covers every stage.
13. Typed timestamps were avoided after the earlier incident; checkpoint times come from `date -u`.
