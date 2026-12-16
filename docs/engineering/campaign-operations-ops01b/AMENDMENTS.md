# OPS01B — amendments to frozen tests and the acceptance harness

The regression tests (`tools/campaign/tests/test_ops01b.py`, sha256 `be5d27f2…`) and the acceptance matrix
(`ACCEPTANCE_MATRIX.md`, `1ad69cd3…`) were frozen before the first production edit (`evidence/frozen/FROZEN.sha256`,
2026-12-16T17:40:14Z). **Neither frozen file was changed afterwards.** This log records every change to an *earlier*
assignment's test or scenario, and every correction of the new scenarios' harness code made during development, with
its effect on assertions. No assertion was weakened.

## A1 — test_ops01a: the policy version assertion (amends an OPS01A test)

- **Where:** `tools/campaign/tests/test_ops01a.py`, `HandoffPolicyTests.test_policy_section_is_authoritative_and_complete`.
- **Change:** `assertIn('Version 2.0.0', t)` → `assertIn('Version 2.1.0', t)`.
- **Why:** B8 requires the authoritative policy to move to 2.1.0 (§17 change log); the frozen OPS01B test
  `B8HandoffTests.test_policy_section` asserts `Version 2.1.0`. The OPS01A assertion checked the *current* version
  string; keeping it would force a stale version or a contrived phrase.
- **Effect on assertions:** equally strict (one exact version string). Every other OPS01A §16 phrase assertion is
  unchanged and still passes; the OPS01B test adds 13 more phrases.

## A2 — acceptance s24: a handoff with a manifest, and a negative control (amends an OPS01A scenario)

- **Where:** `tools/campaign/acceptance/run_acceptance.py`, `s24_handoff`.
- **Change:** the ZIP stage builds its archive with `fixtures/make_handoff.py` (files under `bundle/` with `SHA256SUMS`
  and `MANIFEST.tsv`) instead of `python3 -m zipfile -c`. A second campaign `s24-bad-manifest` builds a CRC-valid ZIP
  whose `SHA256SUMS` does not match its file (`--corrupt`) and must fail the gate (integrity) with no terminal record
  and no handoff state.
- **Why:** policy 2.1.0 §16 (B8): CRC alone does not establish integrity; the gate verifies the archive against its
  own manifest on fresh extraction. The 2.0.0 fixture ZIP had no manifest and is (correctly) refused by 2.1.0.
- **Effect on assertions:** the original four s24 checks are unchanged; one check is added (5 checks).

## Harness corrections during development (new scenarios only; before the recorded full run)

Three development runs of the new scenarios are preserved unedited in `evidence/acceptance-dev/` (failed trials
included). They ran on the uncommitted candidate (tool digest `a7c890a6…`; one later product change — reconcile treats a
failed property read as a bounded query failure — makes the committed digest differ).

| Run | Result | Cause | Correction | Effect on assertions |
|---|---|---|---|---|
| `acc-dev1` (18:04Z) | s26, s28 FAIL at `init` | budgeted stages lacked the 2.0.0 contract (`progress.milestoneSeconds`, `timeouts.maxSeconds`) that `init` requires | added the contract to those stages | none (setup) |
| `acc-dev1` | s25b/c/d FAIL | `campaign.py start` waits for the first heartbeat, so the stalled s25d supervisor delayed fault arming by 20 s; by then s25b/c (15 s workers) had finished and s25d's first relaunch had succeeded unfaulted | s25d is started in the background and its fault armed after the start's own launch; s25b/c workers lengthened to 45 s | none (timing); the product behaved correctly in all three (no restart was needed, or it was not faulted) |
| `acc-dev2` (18:09Z) | s26a FAIL (+ an IndexError in a check) | the 2 s worker ended inside the 6 s read-failure window, so the attempt was (correctly) finalized from exit evidence instead of adopted while running | s26a/c/d use a 15 s worker (s26f keeps the short one: it tests the ended path); the s26a check guards its index | none: the same checks, now exercising the intended path |
| `acc-dev3` (18:10Z) | s26 PASS (8/8) | — | — | — |

## Errata in frozen files (recorded, not edited)

- `PLAN.md` line 13 says the matrix holds "s25–s29"; the frozen `ACCEPTANCE_MATRIX.md` defines s25–s28 (and the amended
  s24) and nothing else. No s29 was ever defined or dropped.
- `ACCEPTANCE_MATRIX.md` heads its column "Assertions (each one check)". The harness records some rows as more than one
  check (s25a: 3; s26a, s26e, s28e, s28f: 2 each), so s25–s28 have 24 checks for 18 rows. Every assertion of every row
  is covered; none is merged away (`VERIFY.md` §1).
