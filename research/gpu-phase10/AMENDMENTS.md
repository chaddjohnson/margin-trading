# AMENDMENTS — GPU Phase 10 (acceptance for the D1 downside-protection campaign evaluator)

The protocol (`PROTOCOL.md`, sha256 `2d96b9d8…`) and its freeze (`results/protocol-freeze.json`, sealed at `a099659e`)
are unchanged. Each entry corrects a defect found while running the frozen campaign. It says what changed, why, and
what evidence the change touches. PROTOCOL.md §6: "a failed gate keeps the record in force; the failure is diagnosed
within scope and the applicable procedure rerun."

## AM1 — the parity summary's door list (2026-12-01T08:53:47Z)

- **Found:** `chains/final.sh` step 3 (`tools/gpu-phase10/parity-summary.ts`) failed at 2026-12-01T08:51:48Z with
  `everyDoorAndWindow: false`. Every other check passed: 57 runs, 217,021 subjects, 0 mismatches, 148,600 random genomes,
  one binary (gb10 `95dc8c7c…`), every determinism run at 0.
- **Cause:** the tool is a copy of Phase 5's summary. Its required-door list still contained `FULL` and `E-2025`.
  PROTOCOL.md §4 makes this study read development doors only: D19, D21, D23, D24, W-QUIET, W-CRASH, W-BEAR, W-TREND,
  E-2020, E-2022, and the fixtures S0–S7. `chains/parity.sh` (frozen) correctly runs exactly those doors. The tool's own
  comment says it checks "every door/window of §4". The list was wrong; the campaign was not.
- **Change:** the required list is now the §4 list, and a new check `noDoorAfter2024` fails if FULL or E-2025 appears.
  This makes the gate stricter than before on the data door. `tools/gpu-phase10/parity-summary.ts` sha256 changes from
  `046614506f6a195131125f1c51f49831aa9c5fcc84c405c19aaaf122ece7806b` (the freeze) to
  `564e9240ccd55416d153a957c43de3994e0a195d12634ce8c4c39326f8106d03`.
- **Not changed:** no parity run, subject, seed, binary, threshold, door or other tool. The parity records in
  `results/parity/final/*.json` are the ones written by the frozen chain. Only `SUMMARY.json` is recomputed from them.
  `accept.ts` (the generator, frozen) is unchanged; its A1 gate reads `SUMMARY.json` `pass` and its own totals.
- **Procedure:** commit the tool and this entry, then resume the frozen chain at the failed step:
  `tools/gpu-phase10/launch-slice.sh p10chain-final2 <abs log> -- /usr/bin/env START=3 /bin/bash research/gpu-phase10/chains/final.sh`.
  Steps 1 (build) and 2 (parity campaign) are complete and are not rerun.

## AM2 — the GPU client's EPIPE race and the negative suite's stale wording (2026-12-01T10:19:57Z)

- **Found:** the resumed chain passed steps 3–34. That covers parity summary and dataset identity, the finalists, risk
  parity, the sealed replays, every mini-optimization and campaign-mini comparison (GPU = CPU, worker counts, stopped,
  killed, server-killed and worker-killed resumes: all identical), Q1/Q2 qualification parity and the sanitizer. Step 35,
  the negative suite, failed at 2026-12-01T10:13:31Z:
  1. Two risk-delivery cases recorded FAIL. The pool refused correctly (`risk-envelope-mismatch`, results withheld,
     nothing returned), but the expected text was the pre-Phase-10 message. Commit `594fdb77` reworded it to cover d1Risk
     ("the returned risk outputs (envelope …, d1Risk …) differ from the request").
  2. The process then **crashed with an unhandled `EPIPE`**, in the Lab case "a liquidation banked DD below the marked
     one" (its pool ledger shows the batch returned and the refusal recorded, then `close`).
- **Cause of 2 (a real defect in the host path; it predates this branch):** when a batch fails, `GpuPool` SIGKILLs its
  server (`src/gpu-backend/pool.ts`, unchanged since `ef0014bc`). If `close()` follows before Node has delivered the
  child's `exit` event, `GpuServer.close()` (`src/gpu-backend/client.ts`, unchanged since `ef0014bc`, identical in the
  accepted Phase 9 record) writes QUIT to the dead child's stdin. That stdin had no `error` listener, so the asynchronous
  EPIPE ended the process. The outcome was fail-closed (nothing archived, the batch withheld) but not a clean, recorded
  failure. Phase 9's negative run passed the same case by timing.
- **Change:**
  - `src/gpu-backend/client.ts`: `close()` sends no QUIT to a server that is dead, killed or exited. An input-pipe
    error marks the server dead with its stderr, failing any pending request, instead of an unhandled error. sha256
    `d2acb772…` (base) → `f3159f3f4f3993f560453f4ed7b44bd3766fd35b94bb9c414291ab4d63618aef`.
  - `tools/gpu-phase10/negative.ts`: the two expected messages are now the exact new wording, including the
    envelope/d1Risk flags. sha256 `8f9e59aa…` (freeze) → `8e51ff2d72fb648232247d52ad4bfedee08b8f4eaf2c819ded78723a66b76ebc`.
  - No other test, gate, threshold, subject, seed, door or protocol text changed.
- **Classification:** `client.ts` belongs to the host path (`hostFiles`), whose digest is built into the binary.
  `docs/gpu/PARITY_CHECKLIST.md` §2a(4): a host-path change is never enforcement-only and follows §2. So attempt 1's
  evidence (binary gb10 `95dc8c7c…`) cannot support a record for the new tree. **The frozen chain reruns in full from
  step 1** on a new final binary built from the AM2 tree.
- **Attempt 1 preserved, nothing deleted:** 752 files (26.8 GB) were moved to `results/attempt-1/` (committed: parity
  SUMMARY, compare, qualify, dataset identity, final binary record, sanitizer, chain log, negative log) and to the
  git-ignored `results/raw-large/attempt-1/` (per-run parity and risk-parity records, job records, attestations, logs)
  and `cache/attempt-1/` (job archives, the negative suite's scratch). `results/attempt-1/MANIFEST.json` (sha256
  `363d1f2769c9e21caffeecb19487c6cf5e21601a3286d2da02a1d9cb81453b34`) lists every moved file with its old path, new
  path, bytes and sha256. The attempt-1 binary is kept as `build/attempt-1/gb10` (`95dc8c7c…`). The chain log is
  `results/logs/final-chain-attempt-1.txt` (a copy is in `results/attempt-1/`). `results/seals.jsonl` keeps its
  attempt-1 lines (final-binary `5c39635b…`, dataset identity `28c4853a…`); those files now live in
  `results/attempt-1/` with the same bytes.
- **Attempt 1's results (superseded, informative):** parity 57 runs, 217,021 subjects, 0 mismatches. Dataset identity
  41/41. Every comparison identical. Q1/Q2 pass. Sanitizer clean.
- **Procedure:** commit; pre-check the negative suite on a scratch build of the committed tree (`GPU_PHASE9_BUILD`,
  `GPU_BACKEND_BINARY`; output under the scratch directory, never `results/`); then
  `tools/gpu-phase10/launch-slice.sh p10chain-final <abs log> -- /usr/bin/env START=1 /bin/bash research/gpu-phase10/chains/final.sh`.

## AM3 — pre-check of the gates attempt 1 never reached: two more copied assumptions (2026-12-01T10:24:47Z)

- **Found:** attempt 1 never reached the tamper suite, the reliability run, the repository and Strategy Lab suites or the
  integrity check. Before the rerun they were pre-checked on the AM2 tree, outside the chain (output in the session
  scratch directory, never `results/`). Pre-checks: negative suite 82/82 (`results/am2-precheck/`); root tsc 0
  errors; ESLint (GPU set) 0 errors; integrity. The integrity pre-check found two copied Phase 9 assumptions, and reading
  `tests-record.ts` found a third:
  1. `tools/gpu-phase10/integrity.ts` required exactly **31** base-commit studies (Phase 9's base). Phase 10's frozen
     baseline (`results/baseline/preflights.txt`, main `ef0014bc`) lists **32**. Its 27 PASS + 5 stale-blocked rows
     already met the rule; only the count failed.
  2. The same tool's declared host change list did not include `client.ts`, which AM2 changed.
  3. `tools/gpu-phase10/tests-record.ts` (gate E9) required the checkout's `state/strategy-lab/` to hold only an
     imports copy, true of Phase 9's integration worktree. This campaign runs in the main checkout (PROTOCOL.md AD10),
     whose `state/strategy-lab/` is the live service's state (`STRATEGY_LAB_STATE_DIR`). E9 would have failed whatever
     the suites did.
- **Change:** (1) count 32, with its source named; (2) `client.ts` added to the declared host list and to the check's
  name; (3) any state content, which must still be **byte-identical before and after** the suites, and the method text
  says so. `integrity.ts` sha256 `25813a5b7e3c2f5a…` (freeze) → `09bccd96b552b0a2283b1159f28c68df6045b5608d639b214f7324eef855b3aa`. `tests-record.ts` sha256 `6a9893da0c9957a0…`
  (freeze) → `8672a96ed1dfefec62b005592f55fc437c7bd2a2c9573d83962bc53c13049ebf`.
- **Not changed:** every other condition. The integrity pre-check after the change passes 4/5. The remaining failure
  is this study's own seals `final-binary.json` and `dataset-identity.json`, absent because AM2 moved them to
  `results/attempt-1/`; the rerun's steps 1 and 4 recreate and re-seal them. Seal checks take a file's latest seal
  line, so attempt 1's lines remain as earlier seals.
- **Caveat recorded in advance:** the live Strategy Lab service shares that state directory. If the user works in
  Strategy Lab while the suites run, E9's before/after fingerprint can differ for a reason other than the suites. That
  would be reported, and the tests step (`chains/tests.sh`) rerun, never waved through.

## AM4 — tamper case T22 aimed at a line protocol v4 rewrote (2026-12-01T10:31:59Z)

- **Found:** the tamper suite's pre-check (a sandbox clone of `2b02d89e`, the AM2 scratch binary, output in the session
  scratch directory) passed 22/23 with the baseline OK. T22, "the Lab's envelope validation removed", failed because its
  patch never applied. Its `find` text was Phase 9's one-line risk branch of `EvalLab.checkDelivered`
  (`src/gpu-backend/lab.ts`), which commit `594fdb77` rewrote for d1Risk. The unpatched sandbox therefore behaved
  correctly, and the case recorded that no tamper took place.
- **Change:** T22 now removes the same validation in its protocol v4 form. The risk-only branch's
  `checkEnvelope(env, …);` becomes `void env;`, and this text occurs exactly once in `lab.ts`. Every other case
  already applied (22 PASS). `tools/gpu-phase10/tamper-sandbox.ts` sha256 `e1a5d7830253f17c…` (freeze) → `618058c94376573c9dd221d8c69f1053d0001c2b3d89b647c70f4024c64a9b55`.
- **Other pre-checks of steps attempt 1 never reached:** the reliability tool's 2-minute `--smoke` mode (scratch only,
  never A6 evidence) passed: 7 rounds, 229,376 evaluations, 336 CPU parity samples, 0 mismatches, 0 failures. Its
  repeatability check needs a door's second visit, which a 32-minute run provides.

## AM5 — the Lab's plain-record refusal keeps Phase 7's wording (2026-12-01T10:42:39Z)

- **Found:** the P5 test set pre-check (accept.ts's own list, run on the AM4 tree) had 3 failures. Two are the
  record-in-force tests, failing by design before the new record. The third, `src/risk-envelope/tests/labRisk.test.ts`
  "fail closed: a risk record without (or with an invalid) envelope, a plain record with one, a tampered archive",
  expected Phase 7's message "a record without a risk request carries an envelope". Commit `594fdb77` had merged it
  into "… carries risk outputs" when d1Risk was added. The refusal itself was correct; only the wording changed. It would
  have failed gate P5 and npm test (E8).
- **Change:** `EvalLab.checkDelivered` (`src/gpu-backend/lab.ts`, enforcement group) names what the plain record
  carries: "an envelope" (Phase 7's exact text) or "d1Risk". The conditions are unchanged. sha256 `8ec09bb95253cdffc477450348b73bc34fed985aa8acccac1c663e46652dbe37` →
  `866cbce7e165b4d145eb4be62d4cbbb8121c82a695e11d7a70281ca85655f192`. `lab.ts` is not in the binary's digest (enforcement group, not CPU/CUDA/host). The scratch binary's digest
  `441fa398…` is unchanged, and attempt 2 rebuilds from the final tree anyway.
- **Pre-checks on the AM5 tree:** `npm test` (unit `p10-npmtest-precheck`, log in the session scratch directory): 2,068
  tests, 2,061 pass, 3 fail, 0 cancelled, 4 skipped. The 3 failures are exactly the three record-in-force tests. The
  repository preflight test also reported that the D1 downside-protection campaign's draft adoption recorded an outdated
  `PROTOCOL.md` hash (`530dd89e…`; the protocol is not frozen). It was re-adopted (`68ac8b33…`) in its own
  directory. Otherwise that test would fail after the new record.

## AM6 — the generator's S1 declaration names client.ts; steps 35–38 rerun (2026-12-01T15:13:17Z)

- **Found:** attempt 2 of the chain completed at 2026-12-01T15:10:06Z with every step passing (log
  `results/logs/final-chain.txt`). The generator (`tools/gpu-phase10/accept.ts`, 15:10:20Z) then reported every gate
  PASS except S1 ("the evaluation change is exactly the declared one"). Its declared host-group change list predates
  AM2: it lists batch, compat, encode, layout, pool and toolchain, but not `src/gpu-backend/client.ts`, the host-path
  fix of AM2. This is the same copied-list defect that AM3 fixed in `integrity.ts`. The measured change set equals
  the declared CUDA and CPU changes plus exactly `client.ts` in the host group, nothing else. The generator wrote the
  failed draft `results/acceptance-not-accepted.json` (the record in force was not touched).
- **Change:** `DECLARED.hostChanged` adds `src/gpu-backend/client.ts`, and the gate's name says "client (AM2)".
  `accept.ts` sha256 `0a40d4d917b19e44b6da12037cc860e6bb745bba28fd7b90ef0bdef11b16c194` →
  `493877cc2990dab904f19fdfb47274b5b382848cfac940611a8fd50bd3579d36`. A `--dry-run` on the edited tree: S1 PASS.
  The only blocker is that the generator itself is not yet committed.
- **Procedure:** the generator belongs to the record's pinned policy group, not to the binary's digest. The binary
  `1d517e6e…` and every evaluation result stay valid. This is an enforcement-only change (PARITY_CHECKLIST §2a). The
  negative and tamper suites (E3 and E4) must run on the final pinned files: their gates compare every pinned path
  between the suite's HEAD and the record's HEAD. So the chain resumes with `START=35`, which reruns the negative
  suite, the tamper suite, the reliability run and the tests step. It was not stopped by a failure, so this is a resume
  after a generator fix.
- **Preserved:** the outputs of attempt 2's steps 35–38 and the failed draft are under `results/attempt-2-pre-am6/`
  (MANIFEST.json `d9462f27bdfe297f4c65e951460d65f4adcec4a0101025940f79e55b98a7f313`: 49 files, 644,092 bytes, each with its sha256). They are superseded only because of the generator's pin. Their verdicts were:
  negative 82/82, tamper 23/23, reliability ok, tests complete.
- **Pre-check lesson:** S1 depends only on the tree, so `accept.ts --dry-run` would have shown this before the chain
  started. Future acceptances add the generator's dry-run to the pre-checks.
