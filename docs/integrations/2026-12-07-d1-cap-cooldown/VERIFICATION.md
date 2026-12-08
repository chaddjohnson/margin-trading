# VERIFICATION — brief requirements (MSD1-A04D §2, §3) and how each was verified

Brief: `research/gpu-phase14/brief/BRIEF.md` (the owner's "Claude assignment MSD1-A04D", sha256
`b82dc63e45ac6e04dc593f01577be1954af9de16bbbb92580a3f7d53f056bb89`, 92 lines + a final line, read in full including
"Stop after A04D handoff."). This directory covers the engineering part (§3); the A04D pilot (§4–§7) is reported on the
study branch (`research/multi-security-d1-pool/assignment04d/`). Acceptance: `config/gpu-backend/acceptance.json` sha256
`76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87` (GPU Phase 14, 92 gates PASS, 87 evidence files), binary
gb14 `3bdfc8bdd709088770cf4bdac38699a1dea7a628781c1204d57da9934067cf4c`.

## 1. Requirements

| Brief requirement | Verified by | Result |
|---|---|---|
| §2 COPX excluded; acceptance fixtures synthetic or eligible real securities | the sandbox binds only DE, DIS, GDX, ITB, IYT, VGT (and Priority 3's GDX/VGT cut files); every real pool door of the copied tools made COPX-free (pre-freeze note); MO checks only COPX-free A01/A03/A04 configurations; every post-record live gate uses eligible symbols | pass; no COPX data opened |
| §2 At most five books at every layer | `poolCapability.maxBooks` 5 unchanged; E3 (six books refused) | pass |
| §2 Development only, 2025-01-01 → 2026-10-23 sealed; no parsing beyond the door, incl. acceptance, tests, preflights | every data-reading step in `tools/d1-cap-cooldown/sandbox.sh` (only verified D24 byte-prefix cut files through 2024-12-31 visible); FULL, E-2025 and the anchors' VAL / FINAL / 2026-11-20 not run (PROTOCOL.md §4, AD3); the suite classified inside the sandbox, never claimed as a full-suite pass (E8); the all-studies preflight not run (DP2), E10's 36 study preflights inside the sandbox | pass; no held-out access in this campaign |
| §2 Official evaluations only on the accepted GPU path | no official optimization ran in this campaign; the live gates are preflight jobs (precommitted parity subjects only) | pass |
| §2 Previous protocols, freezes, seals, pins, results and archives unchanged | E10 (historical research files, study preflights, sealed-file modes); Phase 13's record copied to `results/superseded/acceptance-gpu-phase13.json`, its pin and binary kept | pass |
| §2 Storage: 100 GiB reserve, 120 GiB warning, measured peak | the chain refused every step under 110 GiB free; lowest free space observed 191.6 GiB (2026-12-08T02:57Z, after the bundles were written) (REPORT §8) | pass |
| §3.1 Per-book funding-eligibility restriction, OFF by default, N exchange sessions (1, 2, 3, 5, 10 initial; 1–252 supported) on the canonical calendar; invalid numbers, schemas and cooldown-without-cap refused | the frozen contract (`FEATURE_CONTRACT.md` `b07dbc5c…`; REPORT §2.1); `src/d1-cap-cooldown/config.ts`; E3 cooldown group | pass |
| §3.1 Trigger = a FUNDED unconditional-maximum-hold exit (profitable or losing); virtual-only and non-cap exits never arm; precedence keeps the original reason | CDA (340,871 virtual cap exits of cooled books, none armed; every window from a funded cap exit; record counters = funding logs); CDB classes (profitable and losing arming; virtual-only and non-cap never arming; a cooled emergency book) | pass |
| §3.1 Window: S is session 1, eligibility at the open of S + N; holidays and weekends not counted; blocked signals refused, never queued; other books unaffected; decisions before same-instant reallocation | CDA (0 window violations on the GPU's own funding logs; 38,667 decisions at the expiry open, 32,590 granted; 30,507 windows with several refusals; 109,144 other-book grants inside windows); CDB (expiry open granted with its N + 1 twin refused; last window session; holiday, early close and one-minute session inside a window; a decision at a funded cap-exit instant) | pass (no same-session decision arose in any run; the optional class reported, REPORT §4) |
| §3.1 Distinct refusal reason without changing OFF output | `'post-cap cooldown'` (GPU `R_COOLDOWN` 5) in the detail funding log and the pooled `refusals`; MO and P5 (OFF identity) | pass |
| §3.1 Emergency and post-cap restrictions independent | CDA (59,777 refusals of books with an emergency policy); CDB cooled emergency book | pass |
| §3.2 Canonical CPU reference and shared CUDA allocator, minimal duplication | `runPoolN`'s `cooldown` option (CPU) and one test in `poolCore` (CUDA); `d1Book` and the cap modules unchanged; S1 (the declared change exactly) | pass |
| §3.2 OFF byte-identical: encodings, keys, lot outcomes, metrics, hashes, records; old protocols reproducible | MO: 18 A01 candidates, 112 A03 rows (56 pools) and 4,832 A04 S1 arms reproduce their sealed hashes and envelopes on gb14 (A04's bit-exact detail hashes), explicit OFF = omitted; P5; the caps-OFF live gate's domain hash = Phase 12/13's (`d9faf382…`) | pass |
| §3.2 Versioning: ON keys distinct, fresh acceptance | protocol v8, bit 43, `poolCapability.capCooldown` requiring `holdCap`; a cooled candidate's identity carries `cooldown: N`; E3 (records without, malformed or cap-less refused; the v7 and v6 servers refuse v8); E4 T34–T36 | pass |
| §3.2 Per-book OFF / fixed / searchable domain, conditional genes, encoding, canonicalization, perturbation, search tests | `src/d1-cap-cooldown/domain.ts`, `src/d1-pools/genome.ts`; `src/d1-cap-cooldown/tests/domain.test.ts`; CDM (cooldown genes searchable with and without OFF, fixed, OFF, conditional on the cap genes; neighbourhoods incl. the sessions steps) | pass |
| §3.2 Test list (OFF identity; 1–2 and 3–5 books; mixed cap/cooldown/emergency; virtual-only exits; funded ± cap exits; non-cap reasons; same-instant decisions; several opportunities; expiry boundary; holidays and sparse bars; door end; independent books; precedence; no queue; virtual state untouched; serialization; invalid options; unsupported topologies; resume and gates in fixed and searchable modes) | `src/d1-cap-cooldown/tests/*` (CPU), CDA's coverage checks, CDB's planted classes with the removal oracle (books unchanged), E3, CDM (fixed and searchable; stop / kill + resume) | pass |
| §3.3 CPU/GPU identity of complete canonical records; legacy regression; randomized 1–5 multi-book fixtures; mini-search identity; seeds; stop / kill / resume; no-fallback; sanitizer; tamper and negative; reproducible build; RTX 5090 device; throughput and VRAM OFF / ON / mixed | A1, PA, CA, CDA (records, books, pooled replays with funding logs, envelopes), A2, A3, R1–R4, A4, A4-EM, PM, CM, CDM, Q1–Q5, A5, E3, E4, B1, the device in the record and `verify-acceptance --device`, P2 | pass |
| §3.3 Unaffected A01–A04C COPX-free records via historical hashes | MO (A01 frozen candidates, A03 rows, every A04 S1 arm; the A04C records are replays of A03/A04 configurations and use no new engine feature) | pass |
| §3.3 Legacy speed relative to Phase 13, new overhead and capacity | REPORT §3: legacy −1.1 … −3.2 % eval/s (kernel +1.3 … +2.4 %); pool caps OFF −3.5 … +2.6 % (median +0.1 %); cooled vs capped +0.7 … +12 % (faster); VRAM + 2–28 MiB; no new capacity status | reported (no substantial regression) |
| §3.3 No widened tolerance or weakened check; failed attempts and amendments preserved | one attempt; no amendment after the freeze; two pre-freeze notes (`AMENDMENTS.md`) | pass |
| §3.3 Engineering workload separate from the research ceiling | the campaign is metered in `research/gpu-phase14/`; the A04D adoption counts only A04D's official evaluations | pass |
| §3.3 Isolated feature branch from verified `main`; integrate only generic work, tests, docs and acceptance evidence; push; verify merged `main`, record, binary and pin; merge `main` into the study branch | §2 (post-record), §3 (final `main`); the merge into the study branch is recorded there | merged `9b97ae1b` (`--no-ff`), fast-forward push, VERIFIED on the merged commit |
| §3.3 No full-suite claim | E8 and the post-record run are classified sandboxed runs, labelled as not a full-suite pass | pass |

## 2. Post-record checks (feature branch, record in force; `research/gpu-phase14/results/post-record/`)

Command: `scripts/post-record.sh 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87 research/gpu-phase14/results/post-record`
(2026-12-08T02:40Z–02:53Z, record commit `e3f2cdfc`, tooling commit `68c7c6e5`). Every step that can read market data ran
inside the training-only sandbox; each output ends with its exit code.

| Check | Output | Result |
|---|---|---|
| Record-in-force tests (policy / merge gate, enforcement, emergency, pools, cap, cooldown; serial) | `record-in-force-tests.txt` | 122/122 pass |
| `verify-acceptance.sh --expect-record-sha256 … --binary research/gpu-phase14/build/gb14 --rebuild --device` | `verify-acceptance.txt` | VERIFIED: the out-of-band pin; pinned CPU (115), CUDA (7), host (12) and policy (29) files and group digests; 87 evidence files; the source revision an ancestor; the reproducible rebuild; the device |
| Live official gate, legacy topology (pilot domain), D24 | `official-gate-D24.txt` | GATE OPEN, parity 18/18 |
| Live official gate, emergency search domain, D24 | `official-gate-emergency-search-D24.txt` | GATE OPEN, parity 33/33 |
| Live gate, five books GDX, VGT, DE, ITB, IYT, every policy searchable, caps and cooldowns OFF | `official-gate-pool5-search-D24.txt` | GATE OPEN, 28/28 (`9fcfbd74…`) |
| Live gate, the same five books, N/emergency's policy fixed | `official-gate-pool5-fixed-D24.txt` | GATE OPEN, 28/28 (`ea5fbfb3…`) |
| Live gate, four books DE, DIS, GDX, VGT, searchable | `official-gate-pool4-search-D24.txt` | GATE OPEN, 28/28 (`d9faf382…`, = Phase 12's and Phase 13's hash: OFF unchanged) |
| Live gate, three books DIS, ITB, IYT, emergency OFF | `official-gate-pool3-off-D24.txt` | GATE OPEN, 28/28 (`e3e32e6a…`) |
| Live gate, five books DE, DIS, GDX, ITB, VGT, every cap searchable over the A04 grid, cooldowns OFF | `official-gate-pool5-cap-search-D24.txt` | GATE OPEN, 28/28 (`16a9c805…`) |
| Live gate, four books DE, DIS, ITB, VGT, a fixed cap on one book | `official-gate-pool4-cap-single-D24.txt` | GATE OPEN, 28/28 (`8baec241…`) |
| **Live gate, five books DE, DIS, GDX, ITB, VGT, policies searchable, caps and cooldowns searchable (A04 and A04D grids with OFF)** | `official-gate-pool5-cd-search-D24.txt` | GATE OPEN, 28/28 (`6aa8d401…`, 4.8e165 candidates) |
| **Live gate, five books GDX, VGT, DE, ITB, IYT, N/emergency's policy fixed, a 30-day cap and a 5-session cooldown on every book** | `official-gate-pool5-cd-fixed-D24.txt` | GATE OPEN, 28/28 (`f3fa5935…`) |
| **Live gate, three books DE, DIS, ITB, a fixed cap and cooldown on one book** | `official-gate-pool3-cd-single-D24.txt` | GATE OPEN, 28/28 (`8bee0c07…`) |
| **Live gate, two books GDX, VGT, caps and cooldowns searchable** | `official-gate-pool2-cd-search-D24.txt` | GATE OPEN, 28/28 (`c20a9b14…`) |
| **Live gate, one book IYT, a fixed cap and cooldown** | `official-gate-pool1-cd-fixed-D24.txt` | GATE OPEN, 28/28 (`cdc135b5…`) |
| Refusal: purpose `diagnostic` (the cooled five-book domain) | `official-gate-cd-wrong-purpose.txt` | REFUSED, exit 3 (preflight-purpose) |
| Refusal: a process without `--no-maglev` | `official-gate-cd-maglev.txt` | REFUSED, exit 3 (preflight-runtime) |
| The repository suite with the record in force, inside the training-only sandbox (E8's command), classified | `npm-test-after-record.tap.txt`, `npm-test-after-record-classified.txt` | 2,063 tests: 1,973 pass, 16 fail, 28 cancelled, 46 skipped; every failure in a predeclared data-bounded file (16 files), the pre-existing environment test, or the every-study preflight test failing only on data pins past the cut; 0 unexpected, 0 changed-code failures; NOT a full-suite pass |
| Every study's preflight | not run here (MSD1 A04D DP2); E10 ran the 36 study preflights inside the sandbox | — |

Each gate is a preflight job (`results/jobs/preflight-*`, attestation in `results/gpu-attestations/`): it evaluates only
the precommitted parity subjects, never a search candidate.

## 3. Final `main`

- `origin/main` before the merge: `808c469099cc4207acdb242258c4b47d387ec345` (= local `main`, checked with `git ls-remote`
  before the merge and again immediately before the push); no other worktree had `main` checked out; no unit of this task
  was running.
- Feature branch pushed first: `feature/d1-post-cap-cooldown` = `5d8fd7c0e4c2a408757dc26594771144ec87fe6a` (ls-remote equal).
- Merge: `9b97ae1ba0ab4491605b6664195064521b7a0a6f`, `--no-ff` (parents `808c4690`, `5d8fd7c0`), tree identical to the
  verified feature tree. Pushed as a fast-forward `808c4690..9b97ae1b`; `git ls-remote origin refs/heads/main` = `9b97ae1b…`.
  No force push.
- Independent acceptance on the merged commit (`research/gpu-phase14/results/final-main/`, every step in the training-only
  sandbox): `verify-acceptance.sh --expect-record-sha256 76ff80fd… --binary research/gpu-phase14/build/gb14 --rebuild
  --device` **VERIFIED** (CPU 115, CUDA 7, host 12, policy 29 pinned files; 87 evidence files); record-in-force tests
  122/122; the live official gate open for the legacy pilot domain (18/18), five books with caps and cooldowns searchable over
  the A04 and A04D grids (28/28) and five books with N/emergency's policy fixed (28/28); `research-preflight` of
  `research/gpu-phase14` PASS.
- Trial merge into `research/multi-security-d1-pool` (`git merge-tree --write-tree`, isolated): clean, 0 conflicts, no file
  of that study changed (`trial-merge-research-branch.txt`). The merge into the research branch itself is part of the A04D
  brief (§3.3) and is recorded on that branch.
- Later commits on `main` (this evidence and documentation) touch no pinned file.
