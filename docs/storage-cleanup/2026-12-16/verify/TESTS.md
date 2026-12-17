# Tests and verification (Storage Maintenance 02), final tree of `engineering/storage-maintenance-02`

| Suite | Command (repository root unless noted) | Result |
|---|---|---|
| Campaign unit tests incl. 21 new (policy 2.2.0) and the 2 real supervised end-to-end runs | `cd tools/campaign/tests && MT_CAMPAIGN_E2E=1 python3 -I -B -m unittest discover -s .` | 136 tests OK (2026-12-17T00:2xZ) |
| Maintenance engine fixtures | `python3 -I -W ignore::ResourceWarning tools/storage/test_storage_maintenance.py` | 29 OK |
| Storage preflight helper | `python3 -I -B -m unittest discover -s tools/storage -p 'test_storage_preflight.py'` | 11 OK |
| Example campaign (real units, transient watchdog) | `python3 -I -B tools/campaign/examples/run_example.py` | COMPLETE; storage stage clean (zero eligible) |
| Campaign acceptance matrix on real units | `python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence verify/acceptance-2.2.0 --parallel 6` | 28/29 scenarios, 180 checks, 1 failed (s10): see `S10_INVESTIGATION.md` |
| Optimization-standard preflight tests (6.0.0 registered) | `node --no-maglev --experimental-transform-types --test src/research-standard/tests/preflight.test.ts` | 35 OK |
| Standard hash | `npm run research-preflight -- --hash` (direct node invocation) | 6.0.0 `ff6b90227e1b4d9e…` = registry |
| GPU merge gate / entrypoint audit | `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` | 11 OK (with the git-ignored `src/four-family/generated` copied in, as every worktree needs) |
| GPU acceptance record | `bash tools/gpu-backend/verify-acceptance.sh` | VERIFIED (pinned files committed, unmodified, unchanged since the source revision; binary not built in a worktree: SKIP) |
| Sealed files of the artifact tree (read-only) | `node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check` in the original checkout | 1,727 sealed files: 1,673 protected, 0 content differs, 0 writable; 11 absent and 43 untracked/modified — the same counts as the Phase 12 baseline on main (`research/gpu-phase12/results/baseline/seals-check.json`); none is a path of the plan |

Not run: the full `npm test` (2,000+ tests). No file under `src/` changed; the suites that read the changed files (the
standard registry and `CLAUDE.md`) are the two node suites above. Adapted existing tests (no assertion weakened):
`test_ops01a.py` and `test_ops01b.py` give three CLI fixture manifests a `test-fixture` storage opt-out (the block is
now required by `init`); `test_campaignops.py` fills the template's new `@ESTIMATE_SHA@` placeholder and asserts the
storage stage; the acceptance runner's manifest helper adds the same opt-out (its scenarios test supervision).
