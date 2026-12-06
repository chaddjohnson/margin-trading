# VERIFICATION — brief requirements (MSD1-A04 §2, §3, §3.1) and how each was verified

Brief: `BRIEF.md` (the owner's "Claude assignment MSD1-A04", sha256 `880864827ef2b0eb7866e1b0adef83669b5b83e176d07c191d6d7e3991cdfac7`,
124 lines + a final line without newline, read in full including "Stop conditions"). This directory covers the
engineering part (§2, §3, §3.1); the A04 pilot (§4–§7) is reported on the study branch
(`research/multi-security-d1-pool/assignment04/`). Acceptance: `config/gpu-backend/acceptance.json` sha256
`50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361` (GPU Phase 13, 80 gates PASS, 75 evidence files), binary
gb13 `376a4dc559b86f922d11bff3fe26d83a554eba2cd6ad019c3c4dbaf48dcca7ce`.

## 1. Requirements

| Brief requirement | Verified by | Result |
|---|---|---|
| §1 Validation 2025-01-01 → 2026-10-23 sealed: no FULL door, no validation-price access, bounded readers and training-only fixtures even for acceptance, rebuilds, tests | every data-reading step in `tools/d1-hold-cap/sandbox.sh` (only the verified D24 byte-prefix cut files through 2024-12-31 are visible); FULL, E-2025 and the anchors' VAL / FINAL / 2026-11-20 not run (PROTOCOL.md §4, AD3); the suite classified inside the sandbox, never claimed as a full-suite pass (E8) | pass; no held-out access in this campaign |
| §2 Per-book unconditional maximum hold, OFF or N calendar days; exit at the opening trade of the first session with age ≥ N; the at-open classes keep their label; OFF byte-identical | the frozen contract (PROTOCOL.md §3, REPORT §2.1); CA (105,612 capped evaluations, 0 mismatches, 0 cap invariant violations); CB (27/27 planted scenarios, 8,830-exit CPU census, 0 violations); MO and P5 (OFF identity) | pass |
| §2.1 Contract frozen before real-data results | `research/gpu-phase13/results/protocol-freeze.json` `34428b15…` (commit `baa1a56d`) before the campaign | pass |
| §2.2 Domains (OFF / fixed / search per book; the A04 grid), config, observability | `src/d1-hold-cap/{config,domain}.ts`; the record's `cap` counters; CM (cap genes searchable with and without OFF, fixed, OFF) | pass |
| §3 Shared canonical CPU logic and the shared CUDA `d1Book` / allocator topology; 1–5 books retained | the cap layer over the existing books (CPU) and one cap step in `d1Book` (CUDA); the allocator unchanged; S1 (the declared change exactly) | pass |
| §3 Capability bit / schema / protocol only as compatibility requires; old records fail closed | protocol v7, bit 42, `poolCapability.holdCap`; every struct size unchanged, dataset v3 unchanged; E3 (records without or with a malformed `holdCap` refused; the v6 server refuses v7); E4 T32 | pass |
| §3 No unofficial results promoted, no CPU fallback, no gate bypassed; owner-approval gates not self-waived | no official optimization ran in this campaign; every gate of the generator passed (none waived); three tool amendments recorded (AMENDMENTS.md A1–A3), no criterion relaxed | pass |
| §3 OFF identity: the 21 frozen A01 candidates; A03's 2/3/4/5-book OFF configurations incl. the 12 shortlisted centres and COPX-free references; omitted vs explicit OFF | MO: 21 A01 candidates + 62 A03 configurations (34 pools) on gb13 AND the CPU, sealed figures reproduced; omitted = explicit OFF | pass |
| §3 Synthetic fixtures: cap-only profit / loss / zero; day N and N − 1; entry day; holiday / weekend, early close, missing opening trades; cap vs conditional exit; vs each gapped trailing, protective, emergency stop (E4, slippage); conditional / adaptive / disabled holds; continuation and decline gate; rapid re-entry; emergency ON with hold disabled; mixed policies; refused virtual cap exits; same-instant decision vs exit; tie order | CB's 27 planted scenarios (each CPU = GPU with its expected exit, date, price and reason) and CA's coverage checks (`results/parity/final/CAP-SUMMARY.json`) | pass |
| §3 CPU/CUDA outcome identity across 1–5 books, mixed OFF/ON, mixed emergency, every RC control and risk output, boundary census at day N, realistic training doors, serialization, capability refusal; canonical serialized record level | CA (canonical record, books, pooled replay, envelope hashes; synthetic, sparse, boundary and real D19–D24 doors; every pool option set; book and tie orders); CB census; E3 | pass |
| §3 5-book cap and invalid-domain rejection before data access | E3 cap group (invalid days refused before evaluation; caps on the legacy topology and raw batches refused by the server) | pass |
| §3 Prior Phase 12 emergency, legacy and topology coverage preserved | A1 (100 legacy runs, 180,401 subjects), PA (308 pool runs), PB, PD, PO, A2, A3, R1–R4, A4, A4-EM, PM, Q1–Q3, EM1, EM2 | pass |
| §3 Determinism; cap genes in a mini-optimization (engineering fixture only); stop / kill / resume; server failure fail-closed; CUDA memory / race / sync checks; reproducible build | CA determinism 12,704/12,704; CM (GPU = CPU, w0 = w8, stopped and killed + resumed = reference; fixed-cap arm); E3 runtime group; A5 (memcheck with leak check, racecheck, initcheck, synccheck: 0 errors, capped subjects included); B1 | pass |
| §3 Measured performance and memory for 1–5 books, cap OFF / ON / mixed, vs Phase 12; regressions investigated | P2 (REPORT §3): caps OFF within −1.5 % … +2.5 % of gb12; a cap on every book −7 … −12 % without capacity retries; VRAM + 18–54 MiB; the retry cost investigated (amendment A3) | pass (no regression of the existing paths) |
| §3 CPU diagnostics labelled and reconciled | `tools/gpu-phase13/cap-same-instant.ts` (A1) and `cap-bench-status.ts` (A3), purpose parity-test, outputs under `results/superseded/` | done |
| §3 Acceptance record with pin, binary / device / code-closure digest, capability, verification commands; prior records, binaries and pins retained | the record; the out-of-band pin; `verify-acceptance.sh --rebuild --device` VERIFIED (§2); Phase 12's record copied to `results/superseded/acceptance-gpu-phase12.json` and its pin and binary kept | pass |
| §3 No retroactive change to A03's Phase 12 record or adoption | nothing under `research/multi-security-d1-pool/` changed by this branch (E10; the branch touches no file of that study) | pass |
| §3.1 Generic infrastructure isolated on a branch from `main`; no study outcomes in `main` | `feature/d1-unconditional-max-hold` from `09629c17`: the engine, CUDA, host path, enforcement, the acceptance study and docs; no MSD1 file | pass |
| §3.1 Verify acceptance and tests there; merge / push by normal policy; no force push | §2 (post-record) and §3 (final `main`) | merged `293be719` (`--no-ff`), fast-forward push, VERIFIED on the merged commit |

## 2. Post-record checks (feature branch, record in force; `research/gpu-phase13/results/post-record/`)

Command: `scripts/post-record.sh 50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361 research/gpu-phase13/results/post-record`
(2026-12-06T14:29Z–14:41Z, record commit `8530a48b`, tooling commit `99aae0f6`). Every step that can read market data
ran inside the training-only sandbox; each output ends with its exit code.

| Check | Output | Result |
|---|---|---|
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools, cap; serial) | `record-in-force-tests.txt` | 96/96 pass |
| `verify-acceptance.sh --expect-record-sha256 … --binary research/gpu-phase13/build/gb13 --rebuild --device` | `verify-acceptance.txt` | VERIFIED: the out-of-band pin; pinned CPU, CUDA, host (12) and policy (29) files and group digests; 75 evidence files; the reproducible rebuild; the device |
| Live official gate, legacy topology (pilot domain), D24 | `official-gate-D24.txt` | GATE OPEN, parity 18/18 |
| Live official gate, emergency search domain, D24 | `official-gate-emergency-search-D24.txt` | GATE OPEN, parity 33/33 |
| Live gate, five books GDX, VGT, COPX, ITB, IYT, every policy searchable, caps OFF | `official-gate-pool5-search-D24.txt` | GATE OPEN, parity 28/28 (domain `1e837f46…`, the Phase 12 hash: OFF unchanged) |
| Live gate, the same five books, N/emergency's policy fixed, caps OFF | `official-gate-pool5-fixed-D24.txt` | GATE OPEN, 28/28 (`c5180221…`, = Phase 12) |
| Live gate, four books DE, DIS, GDX, VGT, searchable, caps OFF | `official-gate-pool4-search-D24.txt` | GATE OPEN, 28/28 (`d9faf382…`, = Phase 12) |
| Live gate, three books COPX, ITB, IYT, emergency OFF, caps OFF | `official-gate-pool3-off-D24.txt` | GATE OPEN, 28/28 (`4de1c403…`, = Phase 12) |
| **Live gate, five books COPX, DE, DIS, GDX, ITB, policies searchable, every cap searchable over the A04 grid with OFF** | `official-gate-pool5-cap-search-D24.txt` | GATE OPEN, 28/28 (`a0e5462d…`, 9.1e161 candidates) |
| **Live gate, five books, N/emergency's policy fixed, a fixed 30-day cap on every book** | `official-gate-pool5-cap-fixed-D24.txt` | GATE OPEN, 28/28 (`82becfbf…`) |
| **Live gate, four books COPX, DE, DIS, ITB, a fixed cap on one book** | `official-gate-pool4-cap-single-D24.txt` | GATE OPEN, 28/28 (`5b30d970…`) |
| **Live gate, one book COPX, a searchable cap** | `official-gate-pool1-cap-search-D24.txt` | GATE OPEN, 28/28 (`442d6c1f…`) |
| Refusal: purpose `diagnostic` (the capped five-book domain) | `official-gate-cap-wrong-purpose.txt` | REFUSED, exit 3 (preflight-purpose) |
| Refusal: a process without `--no-maglev` | `official-gate-cap-maglev.txt` | REFUSED, exit 3 (preflight-runtime) |
| The repository suite with the record in force, inside the training-only sandbox (E8's command), classified | `npm-test-after-record.tap.txt`, `npm-test-after-record-classified.txt` | 2,037 tests: 1,947 pass, 16 fail, 28 cancelled, 46 skipped; every failure in a predeclared data-bounded file, the pre-existing environment test, or the every-study preflight test failing only on data pins past the cut; 0 unexpected, 0 changed-code failures; NOT a full-suite pass |
| Every study's preflight | not run here (MSD1 A04 DP2); E10 ran the 35 study preflights inside the sandbox | — |

Each gate is a preflight job (`results/jobs/preflight-*`, attestation in `results/gpu-attestations/`): it evaluates only
the precommitted parity subjects, never a search candidate.

## 3. Final `main`

- `origin/main` before the merge: `09629c172b9b926c1302818b883831890d150c39` (= local `main`, checked with `git ls-remote`
  before the merge and again immediately before the push); no other worktree had `main` checked out; no unit of this task
  was running.
- Feature branch pushed first: `feature/d1-unconditional-max-hold` = `5ff3358fccea3d8dd1dce56fa3a3e0b027557471` (ls-remote equal).
- Merge: `293be719961ff30c7e4749c06f6128fa3fb71e8d`, `--no-ff` (parents `09629c17`, `5ff3358f`), tree identical to the
  verified feature tree. Pushed as a fast-forward `09629c17..293be719`; `git ls-remote origin refs/heads/main` = `293be719…`.
  No force push.
- Independent acceptance on the merged commit (`research/gpu-phase13/results/final-main/`, every step in the training-only
  sandbox): `verify-acceptance.sh --expect-record-sha256 50f66897… --binary research/gpu-phase13/build/gb13 --rebuild
  --device` **VERIFIED** (CPU 112, CUDA 7, host 12, policy 29 pinned files; 75 evidence files); record-in-force tests 96/96;
  the live official gate open for the legacy pilot domain (18/18), five books with every cap searchable over the A04 grid
  (28/28) and five books with N/emergency's policy fixed, caps OFF (28/28); `research-preflight` of `research/gpu-phase13`
  PASS.
- Trial merge into `research/multi-security-d1-pool` (`git merge-tree --write-tree`, isolated): clean, 0 conflicts, no file
  of that study changed (`trial-merge-research-branch.txt`). The merge into the research branch itself is part of the A04
  brief (§3.1) and is recorded on that branch.
- Later commits on `main` (this evidence and documentation) touch no pinned file.
