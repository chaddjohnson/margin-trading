# RESEARCH_RECOVERY — MSD1 (multi-security D1 pool): assignment 04 INCOMPLETE (in progress); A03, A02 and A01 records below

## Top screen (assignment 04)

- **Updated:** 2026-12-06T19:21:16Z (clock, UTC). **Status: INCOMPLETE** — assignment 04 (optional unconditional maximum hold per book:
  implementation, fresh GPU acceptance, `main` integration, matched fixed-phenotype pilot over all 112 pools). Brief
  `assignment04/brief/BRIEF.md` (sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`, 124 lines + final
  line without newline, 31,456 bytes, read in full including "Stop conditions"). RUNNING since 2026-12-06T19:20:58Z: systemd user unit `msd1a04-chain-main2.service` (slice msd1.slice) = `a04.sh s2` (sealed S2-CH skipped; S2-RM) → `chain` → `diag`; log `assignment04/cache/logs/chain-main-2.log` (steps: `cache/logs/<step>.log`, appended); session watcher task `b7atz59k5`. The first chain `msd1a04-chain-main` (15:12:33Z → 19:16:15Z) completed S1, S1-REF and S2-CH, then FAILED at the first S2-RM job (OFF-identity gate: the row label only) → amendment AM3 (sealed code amendment `results/amendments/AM3.json` sha256 `5fe7dd170964ada6ce31c8e4c3199fa4c23af779b3e68f99a2a38edc4a0f2adc`, code digest `acc8bd6b…`, commit `26587375`). If the session is lost: `systemctl --user is-active msd1a04-chain-main2.service` and the log; never start a second chain while it is active; after a failure inspect the step log, then rerun the same command (idempotent).
- **Current stage:** R3 S1 COMPLETE (112 pools, commits `abcc72da` `287b4ca6` `cd805b17` `ede9096e`), S1-REF COMPLETE (21 references, `6d877393`), S2-CH COMPLETE (336 fold jobs, `86919e5b` `13a27dab` `c751f98d` `71c1c641`); ledger 3,154,743; S2-RM RUNNING after AM3, then the chronology and the diagnostic. R2 COMPLETE: pilot check PASS (`assignment04/results/P0/pilot-check.json` sha256 `0b99af260d5585b9761e91b203fe9aac36efeca0679de264162df20a98be64ff`, commit `71d32e0f`; 10 gates true, 278 capped arms with cap exits, ledger 131,576 of 4,000,000); pilot jobs `708f7e3f`, P0-DET `b51c73ea`; amendments AM1 (the chain's commit pathspec) and AM2 (storage re-plan PASS: peak 16.15 GiB; ledger evalSeconds disclosure). R3–R5 next. R1 COMPLETE (FROZEN 2026-12-06T14:55:34Z: `assignment04/results/protocol-freeze.json` sha256 `ecce1ed01f275cf48c1d7eb7dd10343a63f813371ed8c79fc7b7a7cce66361cf`, head `2dfad6c6`, code digest `c9c062dfc0e2af22…` (191 files), adoption `a303aa49…`, inputs.acceptance `50f66897…`, arm manifest `21605d69…` (9,709 unique arms), job map `6700e918…` (494 jobs), upper bound 3,318,790 ≤ 4,000,000). R2 (the pilot) next. Engineering COMPLETE: GPU Phase 13 record `config/gpu-backend/acceptance.json`
  sha256 `50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` ACCEPTED 2026-12-06T14:28:19Z (80 gates; amendments
  A1–A3, tools only), pin `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase13-50f66897.json`, gb13
  `376a4dc5…` (copied to `research/gpu-phase13/build/gb13` here, ignored; preserved in `~/.local/share/margin-trading-gpu/evidence/gpu-phase13/`);
  `main` = `808c4690` (merge `293be719`, fast-forward from `09629c17`); feature branch `5ff3358f` pushed; engineering checkpoint
  `docs/integrations/2026-12-06-d1-hold-cap/WORK_RECOVERY.md` (COMPLETE). R0 COMPLETE: this branch merged `main` (`fb6ec410`,
  `ddb1261a`; no study file changed); seal-protect: 3 merged Phase 13 seals restored to 0444, 1,670 protected, 0 content
  differences; VERIFIED with `--rebuild --device` here; policy + enforcement tests 16/16 (`assignment04/evidence/integration/`);
  OFF reproducibility: GPU Phase 13 gate MO on the identical pinned closure (21 A01 + 62 A03 configurations) and, officially,
  the pilot check's "OFF = A03" (§8). The temporary worktree was removed 2026-12-06T14:50:19Z (free 281,271,881,728 B = 261.95 GiB).
- **Authority:** the brief; standard 5.0.0 (`68487de7…`); the Phase 13 record above (holdCap). A04 protocol
  `assignment04/PROTOCOL.md` sha256 `e490e8cd3471dbacc9982f9a724c2317b417f8f70bb174787d047eb34b78c6fe` (final; frozen by the
  freeze record), adoption `STANDARD_ADOPTION.json` (adoptedAt 2026-12-06T14:54:02Z; preflight PASS, `evidence/freeze/preflight-a04.txt`);
  storage plans PASS (`storage/plan-full.json`: peak 29.6 GiB, 232 GiB projected remaining; `plan-pilot.json`). A04 tests
  8/8 (`src/multi-security-d1-pool-a04/tests/a04.test.ts`); root tsc 0 errors; ESLint clean.
- **Next command (only if `msd1a04-chain-main2` is inactive and not COMPLETE):** `tools/multi-security-d1-pool/launch.sh msd1a04-chain-main2
  /home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment04/cache/logs/chain-main-2.log --wait -- /bin/bash -c 'cd /home/chad/projects/margin-trading &&
  bash research/multi-security-d1-pool/chains/a04.sh s2 && bash research/multi-security-d1-pool/chains/a04.sh chain && bash
  research/multi-security-d1-pool/chains/a04.sh diag'` (idempotent: sealed jobs skipped; an interrupted job resumes). After "A04 CHAIN STEP COMPLETE: diag": `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04/analyze.ts`, status/verify, then SUMMARY/REPORT/VERIFY/NEXT, CHECKSUMS, commit, push, handoff ZIP (`tools/multi-security-d1-pool/a04/bundle.sh`).

### A04 staged plan (each stage updates this checkpoint)

| Stage | Content | Status |
|---|---|---|
| S0 | recovery, preflight, start snapshot (Git, disk, GPU, record/pin, data pins hash-only, A01 seals 242/242, A03 seals 659/659, checksums, A03 counts = brief) | complete (2026-12-06T00:22:10Z) |
| E1 | branch `feature/d1-unconditional-max-hold` from `main` `09629c17` in a TEMPORARY worktree `~/.local/share/margin-trading-worktrees/d1-hold-cap` (the Phase 11/12 precedent; removed at the end); training-only data sandbox `tools/d1-hold-cap/sandbox.sh` | complete |
| E2 | CPU reference (cap config, cap book layer over RC 2 / sealed emergency books, pool candidate field, records), synthetic fixtures (36 tests) | complete (`41e43192`) |
| E3 | CUDA port (`gb_d1.cuh` `d1Book`), protocol v7, capability bit, reason code, encoder/decoder/layout/domain/gate/acceptance/compat | complete (`1018c7bf`) |
| E4 | GPU Phase 13 acceptance `research/gpu-phase13/` (full checklist §2 cycle on development doors only; generator; record) | complete: record `50f66897…` ACCEPTED 2026-12-06T14:28:19Z (80 gates; attempts 1–3 under amendments A1 CA census, A2 D1 count, A3 P2 capacity statuses; post-record checks VERIFIED) |
| E5 | merge into `main`, push; post-record verification | complete: `293be719` (`--no-ff`) fast-forward `09629c17..293be719`, then `385caca9`, `808c4690` (evidence, docs); final-main checks VERIFIED |
| R0 | merge `main` into the study branch; seal-protect; record/pin; OFF reproducibility (A01 21 candidates, A03 centres) | complete: `fb6ec410`, `ddb1261a`; seals 1,670 protected (3 restored); VERIFIED; tests 16/16; OFF = MO + the pilot check |
| R1 | A04 protocol, adoption, manifest (208 rows), budget (≤ 4,000,000), storage plan, freeze | complete: FROZEN `ecce1ed0…` (2026-12-06T14:55:34Z, head `2dfad6c6`); protocol `e490e8cd…`; 494 jobs; upper bound 3,318,790; 9,709 unique arms |
| R2 | pilot + pilot-check | complete: PASS `0b99af26…` (commit `71d32e0f`); 7 pilot jobs + 3 P0-DET; AM1, AM2 |
| R3–R5 | centres (all arms), robustness instrument (OFF + common; two-stage single-book), chronology (centre chains) | running: S1, S1-REF, S2-CH complete and committed; S2-RM failed at its OFF-identity gate (label only) → AM3 sealed code amendment (`26587375`), attempt 1 preserved in `results/superseded/S2RM-attempt-1/`; relaunched 19:20:58Z (`msd1a04-chain-main2`) |
| R6 | analysis, reports, exports, VERIFY, NEXT, checksums, commit/push, handoff ZIP | not started |

### Guards (assignment 04)

- Validation 2025-01-01 → 2026-10-23 stays sealed: no FULL door, no validation-price parsing, no date-tail parsing, training-only
  fixtures even for acceptance/tests/vintage checks (A03's disclosed vintage-check access must not recur). At most five books in
  everything. Never rerun sealed A01–A03 jobs; never delete their `.zst` archives or the 35 GB A03 datasets. No official
  evaluation of a cap before the new acceptance record is ACCEPTED and merged. Never force-push; never merge the study branch
  into `main`. Do not start A04B, A04C or A05.


## Assignment 03 record (COMPLETE)

### Top screen (assignment 03)

- **Updated:** 2026-12-05T20:16:11Z (clock, UTC). **Status: COMPLETE** — assignment 03 (official frozen-phenotype shared-capital screen of the
  112 supported pools). Brief `assignment03/brief/BRIEF.md` (sha256 `827f9c41…`). Nothing is running.
- **Authority:** `assignment03/PROTOCOL.md` (MSD1-A03 1.0.0, `c7212ad6…`), FROZEN 2026-12-05T16:04:26Z
  (`assignment03/results/protocol-freeze.json` `e46c06f9192f07c3c85cdd0643b91e210a119b38a09cdbe5cfc82ec673e8e712`, commit
  `241c1524`); adoption `assignment03/STANDARD_ADOPTION.json` (standard 5.0.0, scope continuation, GPU Phase 12 `16ca0f29…`;
  preflight PASS). Amendments: none. Code digest at the end = frozen `4ddef046fda31ad0…`.
- **Outcome:** 735/9,072 configurations qualified (primary-only 9/112); 96/112 pools with a qualified configuration (all
  96 selections hold an alternate); provisional shortlist of 12 (3 per category; COPX in all 12): see
  `assignment03/SUMMARY.md`. Chronology 0/112 supported. Every configuration is not deployment-qualified.
- **Sealed records:** `assignment03/results/` (659 A03 seals, `results/seals.jsonl`); selection `results/selection/selection.json`
  (commit `d408ad72`); chronology `results/chronology/chronology.json` (commit `71857c75`); ledger `results/ledger.jsonl`
  (6,012,270 of 18,000,000).
- **Deliverables:** `assignment03/{SUMMARY,REPORT,VERIFY,RUN_COMMANDS,NEXT}.md`, `results/analysis/`, `results/exports/`,
  `storage/` (plans, `JOB_ACTIONS.jsonl`), `evidence/`, `CHECKSUMS.sha256`; code `src/multi-security-d1-pool-a03/` (16 tests),
  tools `tools/multi-security-d1-pool/a03/`, chain `chains/a03.sh`; on `main`: `tools/storage/`, `docs/research/STORAGE_POLICY.md`,
  vintages (`09629c17`, pushed). Commit/push/ZIP: see "A03 delivery" below.
- **Next authorised step:** none. A04 needs the owner's brief; decisions in `assignment03/NEXT.md` §2. Do NOT start A04.

### A03 delivery

- **Deliverables commit:** `3e6e49f6a94972bf4a528869983145f019fa6c9b`, pushed fast-forward `552e4460..3e6e49f6`; bundle-script
  commits `daea8646`, `3a8f15e2` (pushed; `git ls-remote` = `3a8f15e2` at the time); bundle commit `23d91f9a` (the ZIP)
  and this checkpoint's commit follow (see `git log`; push verified below).
- **main:** `09629c17` (storage policy/helper + vintages), pushed fast-forward `b047017c..09629c17`; maintenance records
  branch `cleanup/storage-2026-12-05` pushed (`0a495763`).
- **Handoff ZIP** (built from `3a8f15e2` by `tools/multi-security-d1-pool/a03/bundle.sh`; `unzip -t` clean; a fresh
  extraction passes the ZIP's `CHECKSUMS.sha256` (298 files) and `assignment03/CHECKSUMS.sha256` for every included file, the
  missing ones being exactly the 3,930 raw sealed per-job records kept in Git and listed with sha256 in `EXCLUSIONS.txt`):
  - path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment03/bundle/multi-security-d1-pool-assignment03-handoff.zip`
  - 2,766,518 bytes; sha256 `8778b12a7f8492bbb603fdc269db29c5d0800ac4a887077acd4aa53d79bdc1f6`
  - excluded (with sizes, hashes, recovery): licensed canonical data, A01 door files, A03 job archives (655 `.zst`,
    2,479,913,684 bytes; restore manifest `storage/JOB_ACTIONS.jsonl`), 343 pool datasets (35,147,271,328 bytes), gb12, run logs.

### Guards (assignment 03)

- Never open a door after 2024-12-31; validation 2025-01-01 → 2026-10-23 stays sealed. At most five books per pool in
  everything (CPU included). Never rerun a sealed A03 job (the runner refuses); never delete the `.zst` archives (restore:
  `assignment03/RUN_COMMANDS.md` §4). Do not rerun A01/A02 stages. Never force-push or rewrite history. Do not merge the
  study branch into `main`.

### Disclosures (assignment 03)

- S0.4: `verifyVintages` read the timestamp of the row after each of 8 earlier VGT/GDX vintages (2 rows dated 2026-10-14
  in the sealed window); nothing printed or used (`assignment03/results/data-access-disclosures.jsonl`). The full `npm test`
  and `datasets.test.ts` were therefore not run.
- Drafting corrections of REPORT ranges (VERIFY §8 D3); the intended interruption logs (D4); the duplicate COPX 20 bps arm (D5).

### Stage table (assignment 03)

| Stage | Status | Output |
|---|---|---|
| S0.1 state snapshot | complete | `assignment03/evidence/state/start/` |
| S0.2 push maintenance records branch | complete | origin `cleanup/storage-2026-12-05` = `0a495763` |
| S0.3 storage helper/policy onto `main` | complete | `236e918f` → main `acfe49aa` → `09629c17` pushed |
| S0.4 vintages for COPX/DE/DIS/ITB/IYT on `main` | complete | `a0954345` → main `09629c17`; `assignment03/evidence/main-integration/` |
| S0.5 permission repair of 12 sealed files | complete | `assignment03/evidence/seal-repair/` |
| S0.6 merge `main` into the study branch | complete | `1779cb6c`; `assignment03/evidence/state/after-merge/`, `evidence/phase12/` |
| S1 protocol, adoption, preflight, freeze | complete | freeze `e46c06f9…` (commit `241c1524`) |
| S2 pilot (P0-EQ, P0-PL, P0-DET, pilot-check) | complete (PASS) | `assignment03/results/{P0-EQ,P0-PL,P0-DET,P0}/`; commits `99f83389`…`db4e87d4` |
| S3 primary-only screen (112) + S3-REF | complete | `assignment03/results/{S3,S3-REF}/` (commits `c6f500aa`, `cf0daac7`; 9/112 primary-only qualified) |
| S4 full screen (8,960 more) | complete (commits `138d4d17`, `7f3ff21c`, `eaabf8df`, `be2218c9`) | `assignment03/results/S4/` |
| Selection (sealed) | complete: `results/selection/selection.json` (commit `d408ad72`): 735/9,072 qualified; 96/112 pools; shortlist of 12 (3 per category; COPX in all 12) | — |
| S5 chronology, tie-order, removal, COPX cost | complete (S5-CH 336, S5-RM 36, S5-TIE 24, S5-SENS 13; chronology commit `71857c75`) | `assignment03/results/S5-*/`, `results/chronology/` |
| Report-only exports (CPU, non-official) | complete: 37/37 reconciled with the sealed GPU centres | `assignment03/results/exports/` |
| S6 analysis, reports, tests, commit/push, ZIP | complete (see A03 delivery) | `assignment03/results/analysis/`, reports, `assignment03/bundle/` |

---

## Assignment 02 record (COMPLETE; unchanged below)

## Top screen (assignment 02)

- **Updated:** 2026-12-05T11:41:53Z (clock, UTC). **Status: COMPLETE** (assignment 02 only; brief `assignment02/brief/BRIEF.md`,
  sha256 `770cd43f…`, revision 2026-12-05). Nothing is running.
- **Authority:** `assignment02/PROTOCOL.md` + `assignment02/STANDARD_ADOPTION.json` (scope diagnostic, standard 5.0.0
  `68487de7…`; preflight PASS); amendments: none. A01's protocol, freeze and sealed records are unchanged (seals 242/242,
  `CHECKSUMS.sha256` 1,253/1,253 after the merge).
- **Git:** merge of `main` `b047017c` = `79c8b170`; deliverables `e490059a` (pushed; `git ls-remote` = local); bundle
  commit follows (see Delivery).
- **Deliverables:** `assignment02/` (SUMMARY, REPORT, VERIFY, NEXT, GPU_READINESS, HOLD_AND_EMERGENCY_DESIGN, RUN_COMMANDS,
  SCHEMA, amendment/, results/, evidence/, CHECKSUMS.sha256 120 files), code `src/multi-security-d1-pool-a02/` (+ 24 tests),
  tools `tools/multi-security-d1-pool/a02/`.
- **Outcome:** baseline 21/21 identical (no migration needed); Phase 12 verified and applicable but NOT adopted (draft
  amendment ready; the official gate was never opened); trace sweeps, holds, chronology, execution and the 112-pool
  manifest are in REPORT.md.
- **Next authorised step:** none. A03 (the 112-pool official screen) needs the user's authorization and the adoption of
  `assignment02/amendment/AMENDMENT_A03_DRAFT.md` (decisions listed in `assignment02/NEXT.md` §2). Do NOT start A03.

### A02 delivery

- **Deliverables commit:** `e490059a4499dd609661841251e2d9e2a39a0c94`, pushed fast-forward `e96ec5ca..e490059a`;
  `git ls-remote origin research/multi-security-d1-pool` = `e490059a…` = local HEAD (verified 2026-12-05).
- **Handoff ZIP** (built from `e490059a` by `tools/multi-security-d1-pool/a02/bundle.sh`; `unzip -t` clean; a fresh
  extraction passes the ZIP's `CHECKSUMS.sha256` (125 files) and `assignment02/CHECKSUMS.sha256` (120 files)):
  - path `/home/chad/projects/margin-trading/research/multi-security-d1-pool/assignment02/bundle/multi-security-d1-pool-assignment02-handoff.zip`
  - 679,020 bytes; sha256 `3f023711699577929202d2ccee49db8fadeaf5eb14d903ebd5f9b13c45d31bdb`
  - contents: assignment02/ (minus bundle/), the A02 code and tools, this checkpoint (as of `e490059a`), A01's
    `frozen_candidates.json` and `data/DOOR_PINS.json`, `IDENTITY.txt`, `EXCLUSIONS.txt` (canonical data, doors, A01
    evidence and ZIP, job archives, gb12, run logs — with sha256 and recovery instructions).
- **Bundle commit:** the ZIP plus this checkpoint, committed and pushed after the deliverables commit (see `git log`).

### Guards (assignment 02)

- Do not rerun A01 stages; do not open any door beyond 2024-12-31; never open the validation window (2025-01-01 →
  2026-10-23) without a separately authorized assignment.
- At most five books per pool in everything (no 6/7-book configuration even on CPU).
- Do not open an official gate for MSD1 pools before the A03 amendment is authorized and adopted.
- The A02 tools are deterministic and rerunnable (`assignment02/RUN_COMMANDS.md` §4); their outputs are not sealed.

### Disclosures (assignment 02)

- The first `verify-acceptance.sh` run SKIPPED the binary (gb12 not built in this checkout). It was built with the
  verifier's own command and the second run VERIFIED 19/19.
- The first adoption manifest had a typed `readAt` after `adoptedAt` (preflight FAIL). It was corrected to the mtime of the
  first evidence file written after the standard was read (`11:03:51Z`), and the preflight then passed.
- The first root `tsc` run found 2 type errors in an A02 test. They were fixed by widening a parameter type (no behaviour
  change; all outputs rerun identical). One unused import (eslint) was removed.
- Narrative claims in the report were checked against the outputs before publication. Three were corrected in drafting
  (category statements, an execution range, a breach-share range).
- The full `npm test` reads other studies' whole data files (as in A01 E7). Only pass/fail counts are used.

## Stage table (assignment 02)

| Stage | Status | Output |
|---|---|---|
| S0 recovery + A01 identity | complete | this checkpoint |
| S1 merge main | complete | merge `79c8b170` |
| S2 Phase 12 verification (record, pin, gb12 rebuild, device, preflight) | complete | `assignment02/evidence/phase12/` |
| S3 data vintages / datasets.test.ts:501 | complete (resolved) | `assignment02/evidence/data/` |
| S4 disabled-mode baseline replay vs A01 | complete (21/21 identical) | `assignment02/results/baseline/` |
| S5 complementarity analysis | complete | `assignment02/results/complementarity/`, `folds/` |
| S6 hold diagnostics | complete | `assignment02/results/hold/` |
| S7 chronology / execution | complete | `assignment02/results/{chronology,execution}/` |
| S8 candidate manifest + amendment draft + guardrail tests | complete | `assignment02/amendment/` |
| S9 reports, tests, checksums, commit/push, ZIP | complete | `e490059a`; `assignment02/bundle/` |

---

## Assignment 01 record (COMPLETE; unchanged below) — MSD1-A01: multi-security D1 comparable standalone baseline (assignment 01)

### A01 top screen

- **Updated:** 2026-12-03T02:28:09Z (clock, UTC). **Status: COMPLETE** (assignment 01 only). Every research stage is complete and sealed;
  deliverables are written, verified, committed and pushed, and the handoff ZIP is built and verified (Delivery).
- **Protocol FROZEN** 2026-12-02T18:11:06Z:
  - `results/protocol-freeze.json` sha256 `57e134d6a2154ea8830aa64ba0040998659924582016a2f9b4eaef9a91d3dbb4` (commit
    `068b7d10`).
  - PROTOCOL.md sha256 `a2554e6d…` (full value in the freeze); code digest `6a72f7ac9de766d7…`; acceptance `9ebb33ce…`;
    door pins `8ef0ccdb…`.
  - Gates `results/engineering/gates.json` sha256 `d28dfb1fa892d6f9…`, all pass (commit `af127b06`).
  - Amendment head: none.
- **Running:** nothing. Unit `msd1-chain` is inactive; chain log `cache/logs/chain.log` ends `CHAIN COMPLETE`.
- **Sealed chain outputs:**
  - `frozen_candidates.json` `1ada4ff84b65f359a4288cda1eaa196482d570f86014c235a6a5c27c911dee0e` (commit `7de3f899`).
  - `results/sequential.json` `f84b2651d49e0996…`.
  - Selections (commit `9e04b1af`): C19 `53be01b6…`, C21 `417f1b5d…`, C23 `aa804705…`, C24 `0807cd3c…`.
  - Slices: C19 `23a2eeda…`, C21 `46e2c6a4…`, C23 `b2445997…`.
  - `npm run msd1 -- verify`: 242/242 seals ok.
- **Outcome:** all 7 symbols are QUALIFIED_PRIMARY with P, A1 and A2. 0 of 7 are chronologically supported. See
  `REPORT.md`.
- **Next authorised step:** none. Assignment 02 needs the user's separate authorization (`NEXT.md`). Do NOT continue.

### A01 stage table

| Stage | Status | Command (repo root) | Output / record | Resume semantics |
|---|---|---|---|---|
| Data acquisition, import, pins, audit | complete | `RUN_COMMANDS.md` Phase 1 | `DATA_AUDIT.*`, `data/DOOR_PINS.json` | verified; do not redo |
| Engineering gates E1–E9 | complete (sealed 18:11:00Z) | `RUN_COMMANDS.md` Phase 2 | `results/engineering/gates.json` | sealed; never rerun |
| Protocol freeze | complete 18:11:06Z | `npm run msd1 -- freeze` | `results/protocol-freeze.json` | sealed |
| Official chain C19 → C21 → C23 → C24 | complete 2026-12-02T18:11:12Z → 2026-12-03T02:12:46Z | `MSD1_PARALLEL=2 /bin/bash research/multi-security-d1-pool/chains/chain.sh C19 C21 C23 C24` (unit `msd1-chain`) | `results/{search,rounds,qualification,refine-plan,selection,slices}/`, `results/sequential.json`, `frozen_candidates.json` | idempotent: sealed stages refuse to rerun |
| Report-only exports, references, tail stress | complete 02:14Z; exports rerun byte-identical | `GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports / references / tail` (pre-2016 Yahoo fetch first, `RUN_COMMANDS.md` Phase 5) | `trades/`, `annual/`, `signals/`, `results/diagnostics/` | deterministic; rerunnable |
| Analysis tables | complete | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/analyze.ts` | `robustness/`, `standalone_summary.csv` | rerunnable (reads sealed records) |
| Reports | complete | `python3 -I tools/multi-security-d1-pool/report_tables.py tools/multi-security-d1-pool/REPORT.template.md research/multi-security-d1-pool/REPORT.md`; `python3 -I tools/multi-security-d1-pool/reproduce.py`; `python3 -I tools/multi-security-d1-pool/manifest.py` | `REPORT.md`, `VERIFY.md`, `NEXT.md`, `SCHEMA.md`, `frozen_candidates_reproduce.json`, `manifest.json`, `CHECKSUMS.sha256` | rerunnable |
| Commit, push, ZIP | see Delivery | `git push origin research/multi-security-d1-pool` (unsandboxed); `tools/multi-security-d1-pool/bundle.sh <empty dir> <commit>` | `bundle/multi-security-d1-pool-assignment01-handoff.zip` | — |

### A01 delivery

- **Deliverables commit:** `bcea8e5a876ff522c3c4b2106f1f41d2b48435bb`, pushed to `origin research/multi-security-d1-pool` (a new
  branch). Verified: `git ls-remote origin research/multi-security-d1-pool` = `bcea8e5a…` = local HEAD.
- **Handoff ZIP:** built from `bcea8e5a` with `tools/multi-security-d1-pool/bundle.sh`. `unzip -t` is clean, and a full
  extract passes `sha256sum -c` on the ZIP's own top-level `CHECKSUMS.sha256`.
  - Path: `/home/chad/projects/margin-trading/research/multi-security-d1-pool/bundle/multi-security-d1-pool-assignment01-handoff.zip`
  - Size: 5,264,928 bytes; 1,356 files (28.6 MB unpacked).
  - sha256: `eaf8acc57fafed359be879a6411cb7eb3937a585a5adc1b8e54ece0199658e46`
  - Contents: `IDENTITY.txt` (commit, remote), `EXCLUSIONS.txt` (data files, doors and archives with sizes and sha256;
    the sealed search and qualification JSON, ~440 MB, are listed per file and stay in Git), and `CHECKSUMS.sha256`.
  - The study's inner `CHECKSUMS.sha256` also lists those excluded files: verify them in the repository, not in the ZIP.
- **Bundle commit:** the ZIP plus this checkpoint, committed and pushed after the deliverables commit (see `git log`).
  Recorded at 2026-12-03T02:28:09Z.

### A01 progress log

- 2026-12-02T18:33:04Z: C19 COPX pipeline complete: 3.73 M requested, converged by the frozen rules, 504/521 qualified,
  primary `rc1-de26ba2a2c8092f1` D.A1. Its 4 archives were preserved with zstd. Tool tests `analyze.ts --partial` and
  `MSD1_DIAG_TEST=C19 … exports` passed; outputs went to `cache/diag-test`, never to a report.
- 2026-12-02T19:50:50Z: **C19 COMPLETE** (18:11 → 19:50Z). All 7 symbols converged by the frozen rules, each with a
  qualified C19 primary. `results/selection/C19.json` `53be01b69b2b7b6e…` was committed (03f0e77a) before D21 opened.
- 2026-12-03T02:13:39Z: **CHAIN COMPLETE**: C21; C23 including sequential; C24 including freeze-candidates.
  - Recovery after a context compaction was verified: the unit is inactive, `chain.log` ends `CHAIN COMPLETE`, and the
    hashes above were recomputed.
- 2026-12-03T02:14Z–02:26Z: post-chain work.
  - Pre-2016 Yahoo daily data fetched (AD9).
  - Exports run: 21/21 reconciled; references and tail stress run.
  - `analyze.ts` (full).
  - Seals verified (242 ok); ledger used 113,447,538.
  - Final checks: study tests 20/20, preflight PASS, eslint 0 errors, tsc 0.
  - Exports rerun byte-identical.
  - Reports written.

### A01 environment

- Node via fnm (`.node-version`); every evaluating process runs `node --no-maglev`. Credentials are read from `.env`
  (git-ignored; never printed).
- Untracked directories that are NOT ours and must never be staged:
  - `research/d1-downside-protection/`, `research/d1-downside-protection-campaign/` and `research/gpu-phase10/` (ignored
    caches of the d1dp branch, whose `.gitignore` lives on that branch);
  - `research/msft-d1-growth/`;
  - `research/qqq-multi-hour-feasibility/`.

### A01 data (canonical files; git-ignored)

Per-symbol paths, sha256 and coverage for all seven are in `DATA_AUDIT.json`, and the door byte prefixes are in
`data/DOOR_PINS.json`. The four new files are listed below.

| Symbol | Rows | sha256 | First → last row (UTC) |
|---|---:|---|---|
| COPX | 572,425 | 2ed2187f3daeeaa5a04e87680ff3cfbb9aaaa29ee7f56c1fa6fe1318e75999a3 | 2016-01-04T14:30Z → 2026-10-30T20:38Z |
| ITB | 1,056,672 | 79f3d1efcdcd5b9c15f23c07bc726cc46d6a099fa1b512c713bd608854cf2354 | 2016-01-04T09:00Z → 2026-10-30T20:46Z |
| DE | 1,056,071 | 2bb5c10ee6467d07f1e9f626975392bd3b506247b55a03c4d7749ef63341afd8 | 2016-01-04T10:59Z → 2026-10-30T20:00Z |
| DIS | 1,283,882 | 26c1490790e72df6ab08738f6b40f0f5f470a65f0b607f4c2e959c8bd232b01e | 2016-01-04T09:00Z → 2026-10-30T23:53Z |

### A01 guards

- **Do not rerun:** every sealed stage (all of them); the imports; the engineering gates. The sealed records are 0444.
- **Never** open a door beyond 2024-12-31, and never compute validation-period returns. The validation window
  2025-01-01 → 2026-10-23 is reserved for a separately authorized assignment, and the user should confirm the 2026-10-23
  versus 2026-10-30 end first (AD7).
- **Do not continue into assignment 02.**

### A01 disclosures (in REPORT §9–§10 and VERIFY)

- E5 attempt 1 failed because of timing; the failed record is kept, and the gate passed as `r2`.
- E7 has 1 environmental npm-test failure: VGT/GDX vintages from branch `research/d1-downside-protection`.
- E2's closing-print disclosure.
- The 2-slot pool engine blocks assignment 03.
- The validation-end conflict (AD7).
