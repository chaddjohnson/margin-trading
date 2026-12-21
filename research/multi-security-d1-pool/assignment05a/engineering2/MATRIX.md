# MSD1-A05A offline engineering continuation — evidence matrix

This matrix covers three sources:
- the brief `../brief/CONTINUATION_2026-12-20_OFFLINE_ENGINEERING_CONTINUATION.md` (sha256 `c38245b8…`);
- the items the prior brief left open (`../brief/CONTINUATION_2026-12-19_ENGINEERING_COMPLETION.md`, `8918f8fd…`; prior matrix `../engineering/MATRIX.md`);
- each finding of the independent review (`review/A05A_ENG_independent_review.zip`, `7a943784…`).

Machine-readable twin: `MATRIX.json`, written from this file by `tools/multi-security-d1-pool/a05a/eng2/matrix_json_v2.py`. The Markdown is authoritative.

**Status words**
- **completed**: done and verified offline.
- **partial**: done offline; a real-data, device or owner step remains.
- **blocked**: needs something outside this assignment's authority.
- **pending**: waits for an owner decision.

**Evidence kinds**
- **R**: independently reproduced here.
- **A**: Apollo evidence on real systemd user units and cgroups, disposable roots only.
- **M**: mock or fixture test.
- **D**: model or document.

**Real spend in this assignment: 0 requested evaluations, 0 GPU jobs, 0 GPU-job seconds, 0 market-data reads.** Every count produced by a fixture run is simulated and labelled as such.

## The brief

| § | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | D1: allowance 0 / 0 / 0 / no market data; simulated counters separate from actual spend; never a real dispatch credential or usable approval | completed | `DECISIONS.v3.json` D1. Every fixture record says `simulated: true` and `actualSpend` 0. Approval templates use schema `msd1-a05a-approval-template/2`, which the runner refuses on official, cpu-reference and ts-fixture (`tests/test_ea_proposal.py`) (M) |
| 1 | D2: ER-4/5/6/9/16 confirmed as matched ceilings | completed | `DECISIONS.v3.json` D2; `ENGINEERING_RESOLUTIONS.md` |
| 1 | D3: option (b), a supplementary report-only CPU diagnostic after seals, priced separately | completed offline | `diag_b.py` (segregated interface, written once, never read by selection; `tests/test_report.py` 32/32). Priced in `pilot/FORECAST.v3.json` (1,440 slice-detail CPU rows) (M, D) |
| 1 | D4: PA retired; no Multica burst awaited, provoked or measured | completed | `pilot/PILOT_SPEC.v3.json` `paRetired`. No PA in active components, defaults, charges or templates (`tests/test_pilot_v3.py`). Frozen v2 generators kept as history (D) |
| 1 | D5: watchdog onset fix offline only; nothing installed or deployed | completed | F1 `failingSinceEpoch` repair in the worktree tool only. Production watchdog `6726b14b0120aa4c` unchanged; HG-2 not installed (verify stage checks both) (A) |
| 1 | Hard stop at Gate A05A-ENG-READY-2; nothing queued, reserved, scheduled or reachable by automatic recovery | completed | Campaign `msd1-a05a-eng-ready2-h1` (zero budget) ends at the gate, with no EA, pilot or A05B stage in its manifest |
| 2 | Isolated worktree from the verified remote lineage; refs, ancestry, units, locks, storage, ledgers checked; user checkout untouched | completed | `RESEARCH_RECOVERY.md` top screen. Worktree from `a6ec9dd6c` = origin at start; the user's checkout stays at `b05367f0` (R) |
| 2 | Reconcile pre-package snapshots with terminal records; earlier campaigns preserved; zero real spend; no dangling reservation; pins; installed snapshot | completed | `campaign.py status`: eng-ready / -2 failed (preserved), -3 complete. Ledgers 0/0. Prior ZIP `d3d915e7…` recovered byte-exact. Snapshot `6726b14b` (R) |
| 2 | Review ZIP SHA256SUMS; probes.py, resume.mjs, boundaries.mjs unchanged against an isolated copy; outputs kept; differences recorded | completed | SHA256SUMS 11/11. `review/repro/*`: all three outputs byte-identical to the review's (Node 24.21.0 / Python 3.14.4 vs 24.24.0 / 3.12) (R) |
| 2 | Freeze failing assertions and positive controls before repair; old and new outcomes kept; amendments recorded; no relaxed checks | completed | `regressions/FREEZE.json` `e999e953…` (43 scenarios: 11 controls PASS, 32 defects FAIL on old and pre-repair). Amendments T1–T4 in `regressions/AMENDMENTS.md` (T3: host-harness read race; T4: selection self-test fixture and a main.ts type narrowing, found by the verify dry run). Final: 43/43 (R, M) |
| 3A | EA-0…EA-5 end to end through the real planner, CLI, runner, control flow, authority checks and reports; fixtures at the data and device boundaries | completed offline / partial (device) | `eng2/ea_mini.py`: 48/48 at `427c6f61f` (`ea-mini/ea-mini-final-427c6f61f.json`). Real data and device remain pending (M) |
| 3A | Refusal of unapproved official dispatch before side effects; synthetic authority isolated from production | completed | S38/S39 (exit 6, no file written); G1 refusals in ea_mini; approval templates refused (M) |
| 3A | Job labels and scope; MINI vs full scheduling; cpu-reference entry; matched subjects; no expansion to eight full jobs or a ten-centre confirmation; 340 vs 244 explained | completed | S20–S23. MINI reservation 445 per search and 273 per confirmation. The 340 vs 244 split is explained in `accounting/ACCOUNTING.md` §4 (M) |
| 3A | EA-3: independent control; declared fresh-work points; distinct stop, unit loss and server-child loss; exact resume; 150/250/100 reachability | completed offline (correction priced) | Points 150/250/**200**: at 100 the server-child loss fired at the stop's own checkpoint (160), so the faults were not distinct. At 200 they fire at 160/256/224 (`ea-mini/ea-mini-corrected-points.json`). EA proposal v2 prices the correction (M) |
| 3A | EA-4 exact MINI pooled four, arm leaders, causal and detail; EA-5 membership 1–5, own door, single-book equivalence, prefix | completed offline | ea_mini G4 (3/3, including a non-vacuity control), G5 1/1, G2 2/2 (M) |
| 3A | G1–G8 item by item; real claims pending | completed offline / partial (device) | `ea-mini-final` byGate: G1 5, G2 2, G3 2, G4 3, G5 1, G6 3, G7 8, G8 1, ledger 16, parity 7 (M) |
| 3A | Parity branch recomputed from the complete cumulative diff and actual pins | completed | `parity/PARITY_BRANCH.v3.*.json`: **neither §2 nor §2a** against main's merge-base `5e13b610` and against `b05367f0`. verify-acceptance VERIFIED against the out-of-band pin `76ff80fd…` (R) |
| 3B | Bind job, subject, composition, cutoff, arm, schedule, seeds, inputs, code, seals, attempt, reservation, usage, result, checkpoint and settlement; validate before publication and on every recovery step | completed | runner_v2 semantic validation (S02, S03, S08). `test_runner_v2.py`, `test_eng2_repairs.py` (20/20) (M) |
| 3B | Independent item, phase, job-count, elapsed and cumulative caps across fresh starts, retries, reinvocation and crashes; room for mandatory work | completed | S05; `cap_refusal` with plannedTries and package-wide `caps.retries` (ER-19). The 214,327 vs 162,920 case is regressed (S05) (M) |
| 3B | Live child deadline; 121 s against 120 charged as 121 with an incident and a stop; ambiguous usage charged conservatively and visibly | completed | S04, S06, S07: `results/incidents.jsonl`, exit 3, `usage-missing;uncertain` (M) |
| 3B | 29 gate checks traced; 27,840 over 960 jobs without double counting; CPU tracked separately; requested, distinct, executed, hit, reserved, settled and outstanding shown separately; independent reconstruction | completed | `accounting/ACCOUNTING.json` PASS. The reconstruction imports nothing from the runner (M) |
| 3C | Exact substeps and pending calls for causal detail, variants and previousFold; each boundary interrupted, including the second causal call; canonical outputs, counters and seals equal the control | completed | S24, S25, S41, S42 (amended T1), S43. ER-18 removes the causal-detail call (M) |
| 3C | openJob contract; attempt label outside the scientific identity; repeated crashes and competing restarts | completed | S26; runner exactly-once recovery (11 crash boundaries × 2 jobs) (M) |
| 3C | Frozen mapping and line items against independent pins; duplicates, door hashes, omitted forward/causal work, cross-cutoff inputs rejected | completed | S10–S15 (M) |
| 3C | Nonempty books, funding, full detail identity in TS and Python; missing identity blocks; funding failure is Q6 attrition; cross-arm duplicates | completed | S16–S19 (M) |
| 3C | Cutoff seed manifests regenerated; 10,696 seeds over 240 jobs explained | completed | `seeds/seed-manifests-C19…C24.json`, `SEED_SUMMARY.json`: 10,696 = reported, 0 rejected, 208 start with their SD04 selection (S40) (R) |
| 3D | Cgroup identity, effective limits and fresh telemetry checked before data or evaluator, after admission and at batch boundaries; inheritance vs missing telemetry; the 29 GiB case | completed | S27–S30; `guard.ts` effective MemoryHigh/Max over the cgroup chain (M) |
| 3D | Onset rounding reproduced; no premature or late escalation, including submillisecond boundaries, persistence and recovery | completed offline | S36, S37; campaign suite 264 OK (2 opt-in skips) with the worktree F1 fix and the ER-26 repairs (M) |
| 3D | Campaign acceptance harness, supervised RF1, prior fault tests and HG-2 integration on disposable D1 units against the final candidate snapshot | completed (A) | `hostguard/HOST_TESTS.md`. Pass 1 (unrepaired `902fdb8d…`): s08 (W1) and s32 (HG-2 teardown) FAIL. Both frozen and repaired (ER-26). Pass 2 (`9dce154c…`): 32/33, RF1 PASS, HG-2 s32 PASS; s08 failed only on a test read race (T3). s08 after T3: PASS. No unit left |
| 3D | Compatibility and rollback in isolation; what needs production approval recorded; production watchdog left in place | completed / pending (install) | `hostguard/HOST_TESTS.md` (Release state); `NEXT.md` R1 (A, D) |
| 4 | Preserve the frozen 60, the 11 names, 720/240 jobs, cutoffs, arms, domains, costs, one $100,000 slot and the exclusions; no validation or later data | completed | Matrix validation S15. No market-data path in any A05A tool (verify stage) (M) |
| 4 | Integrated analysis and report generator on compact sealed fixtures: all cutoffs, sizes and arms; forward slices; blocked row; abstention; incomplete and unsupported chains; positive controls; no C24 forward slice | completed offline | `report.py`; `report/fixture-campaign` + `report/example` (REPORT.md, ARMS.md); `tests/test_report.py` 32/32 (M) |
| 4 | Unresolved integrity failure prevents publication; regeneration from seals alone; forged or incomplete evidence rejected | completed | test_report forgeries (selection byte, consistent reseal caught by Q1–Q6 recomputation, primary, supplement, missing result, causal order, journal, incident, detail, C24 slice, chain reference, diagnostic) (M) |
| 4 | Protocol §§9, 12, 13; concentration and causal removals; §5.9; robustness; occupancy; net per held session; benchmark comparability; distinct pooled and arm reports; ALT6 context only | completed offline | REPORT.md sections; ALT6 shown as context (M) |
| 4 | Option (b) diagnostic: timing, signed gaps, boundary lots, carry vs switch, one-time costs, decimal half-up including 1.005, out-of-order and missing liquidation rejected, independent event ledger, +80/+60/+100 | completed | `diag_b.py`; test_report diagnostic cases (400 random chains equal `MB.EventLedger`) (M) |
| 4 | Strict re-40-25-25@1.0.0 unchanged; $35,000 flags supplementary; strict, legacy, flat and continuous distinct; no feedback to selection | completed | Segregation grep test; selection bytes unchanged with and without the diagnostic (M) |
| 5.1 | EA proposal: line items, doors, subjects, bounds, stop rules, retry, storage, CPU and total wall; old figures reconciled; one neutral retry; every allowed sequence fits or a precise refusal point and the smallest compliant revision; aggregate binding | completed (inert) | `acceptance/EA_PROPOSAL.v2.{json,md}` and `EA_RESULT_TEMPLATE.v2.json`. 19 allowed sequences all fit (worst 7,562 requested and 1,170 s); 171 second-retry placements refused. The v1 120 s shape is refused at reservation 1 (package room), or at reservation 15 on the ledger alone. Smallest compliant revision: **90 s per try**, which keeps 1,170 binding; at 91 s exactly the 12 GPU-retry sequences are refused (M, D) |
| 5.2 | Standalone pilot without PA: P0–P7 to exact jobs and gates; EA credit only at matching fidelity; uncovered controls priced; prior sealed fold for P5; five-book memory; repeated and interrupted attempts; stability rule; full-length calibration; truncated vs full timing; inconclusive outcome | completed (inert) | `pilot/PILOT_SPEC.v3.json`, `PILOT_V3.md`, `P5_PRIOR_FOLD.v3.json` (SD04 C23 selection `fce95869…`), `PILOT_RESULT_TEMPLATE.v3.json`. Normal 419,279 requested and 850 GPU s; worst 608,776 and 2,905 GPU s; with the P0 D19 credit 419,250 (D) |
| 5.3 | All 60: per-centre calls, detail reuse, 720 supplement centres, causal variants, CPU, gates, retries, storage, checkpoints, wall; reconciled; §7.3 margins at 1.10×; modeled infeasibility and the sizing stop flagged | completed (inert) | `pilot/FORECAST.v3.json`: GPU s central 57,157.8, conservative 151,039.0. Cumulative requested 40,460,502 (margin 9,539,498 to 50 M). §7.3 at prior 0: central **+81,126.5 s**, conservative **−22,142.9 s → MODELED INFEASIBILITY**, flagged; the measured sizing stop applies (D) |
| 6 | D1 paths only; low priority; ≤ 8 workers; 44/48 GiB; zero swap; ≥ 8 GiB available; disk reserves; no guest inspection or artificial load | completed | Helpers ran under `nice`/`ionice`; harness units in disposable 6–8 GiB slices; passive `/proc/meminfo` and `df` only (A) |
| 6 | Existing OPS supervision: unique zero-real-budget campaign, independent 60 s watchdog, 15 s heartbeats, terminal state verified | completed | `campaign/msd1-a05a-eng-ready2-h1.manifest.json` under the installed tool `6726b14b` |
| 6 | Roadmap and evidence matrix; reproducers; old/new assertions and raw outcomes; gaps; decisions; manifests; spend; projections; verification commands | completed | This file, `SUMMARY.md`, `NEXT.md`, `VERIFY.md`, `regressions/`; the study `ROADMAP.md`; `docs/research/ROADMAP.md` |
| 6 | Sufficient source, policy documents and storage helpers for independent offline checks; fresh-extraction test; external dependencies pinned | completed | The package stage runs the offline reproduction on a fresh extraction (`bundle/eng2-package.json`). `docs/research/ROADMAP.md` and the policy documents are enclosed: the review found the roadmap missing from the prior package |
| 6 | One uniquely named, verified ZIP attached; safe paths, membership, sizes, nested hashes, regeneration, delivery | completed at delivery | `multi-security-d1-pool-a05a-engineering-partial-handoff-2.zip`; see the final report and `RESEARCH_RECOVERY.md` |

## The prior brief (items it left open)

| § | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Real acceptance: 0 / 0 / no data until an itemized approval | pending | D1 keeps 0/0. EA proposal v2 is the inert successor of `ACCEPTANCE_REQUEST.json` |
| 1 | D-R1 path retention (measure B) | completed | D3 option (b): `diag_b.py` |
| 2 / 3.3 | HG-2 install; new snapshot | pending (install) | D5: not installed. Retested on disposable units (`hostguard/HOST_TESTS.md`) |
| 4 | TS core on the device | partial (device) | Unchanged: real device evidence needs an approved EA |
| 4 | Study report generator | completed offline | `report.py` (above) |
| 4 | Underspecified choices escalated | completed | ER-4/5/6/9/16 confirmed (D2); ER-19 to ER-22 recorded |
| 5 | Retain boundary state, paths and prefix results in future runs | completed offline | The confirmation writes the slice-detail rows that `diag_b.py` consumes (`report/fixture-campaign/details`) |
| 7 | Acceptance only after express approval, as a separate acceptance-only manifest | pending | `NEXT.md` A1 |

## The independent review

| Review finding | Reproduced | Status | Where |
|---|---|---|---|
| 1 EA program vs the entry point: EA-1 names fail LABEL_RE; MINI expands to full; 340 vs 244 | yes (probes.py; S20–S23) | repaired | runner_v2 labels and namespaces, schedule bound by the approval; `accounting/ACCOUNTING.md` |
| 2 Accounting: 29 gate checks not debited (27,840 over 960 jobs); 121 s vs 120; free retry 214,327 vs 162,920 | yes (S04, S05, S23) | repaired | main.ts usage = submitted + gate; overrun incident; cumulative caps; ACCOUNTING PASS |
| 3 Wrong-job result and 0/0 usage pass verification; missing detailIdentity and 0 funded qualify | yes (S02, S03, S08, S16–S19) | repaired | runner_v2 semantic validation; selection.py/select.ts EvidenceError |
| 4 Restart identity: causal-detail overwrite (detail count 1 → 2); previousFold second call | yes (resume.mjs; S24, S25, S42) | repaired | confirm.ts durable substeps; ER-18 |
| 5 Host admission after door and evaluator; missing high → 44 GiB | yes (boundaries.mjs; S28–S30) | repaired | main.ts admission before door/evaluator; guard.ts effective limits |
| 6 Reporting unfinished; C19-only cannot prove a forward slice; measure-B tie rounding | yes (S31–S35) | repaired offline | `report.py`, `diag_b.py`, measure B exact decimal (`measure-b/VECTOR_AMENDMENT.json`) |
| Planning: the broad retry reserve vs one neutral retry | n/a (model) | resolved | Package-wide `caps.retries = 1` (ER-19); EA proposal v2 |
| Planning: causal-detail request missing from the size + 1 bound | yes (code reading) | resolved by ER-18 | No causal-detail call: the episode comes from the pooled detail rows |
| Planning: the GPU model's 3 + 1 calls vs per-centre calls, primary detail and variants | n/a (model) | repriced | FORECAST.v3 per-centre calls |
| Planning: pilot_spec_v2 6 × max(5 × conservative, 8 × central) vs 8 jobs per window (10,245 / 11,642 s) | n/a (model) | superseded | PA retired (D4); pilot v3 prices each component's own jobs |
| Verification note: `docs/research/ROADMAP.md` listed as changed but absent from the ZIP | yes | repaired | Enclosed in the new package (PACKAGE_PATHS) |
| Verification note: suites could not start (missing source and policy documents; 100 GiB reserve on a small volume) | yes (environmental) | mitigated | The package encloses the policy documents and the campaign/storage tools. Reserves are never relaxed; the fresh-extraction reproduction lists the suites it can run |

## Frozen regressions (brief §2)

| Set | Scenarios | Old (`a6ec9dd6`) | Pre-repair | Final |
|---|---|---|---|---|
| Review 2 (`regressions/FREEZE.json`) | 43 (11 controls, 32 defects) | 11 PASS / 32 FAIL | 11 PASS / 32 FAIL | **43 / 43 PASS** (S42 amended T1) |
| Review 1 (frozen `review_regressions.py`) | 39 | — | — | adapter_v2 38/39 (Q02: superseded PILOT_SPEC.v2 pins the old AMENDMENTS prefix); **adapter_v3 39/39** (T2) |

## Disclosures

- The prior summary said "ea8 48/48". The EA-mini record committed with `b4e0c5d84` holds 43 checks. The rerun on `427c6f61f` holds 48 (it adds G3 and ledger checks); both records are kept.
- The §3D rerun found two real races in the candidate tool (W1 start, HG-2 teardown; ER-26), both frozen before repair. The verify dry run found the `selection.py` self-test fixture out of date with the review-2 repair and 3 `tsc` errors in `main.ts` (T4). The unit suites had passed in both cases.
- The candidate snapshot (HG-2, F1, the ER-26 repairs) is tested only on disposable units. Installing either needs the owner's approval (D5).
- The conservative all-60 projection fails §7.3 at prior spend 0. This is a modeled infeasibility, not a measured stop. Nothing was shrunk or relaxed.
