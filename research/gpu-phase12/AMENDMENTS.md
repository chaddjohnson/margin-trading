# GPU Phase 12 — amendments

Every change to DESIGN.md (before the freeze) or PROTOCOL.md (after it) is recorded here with its reason; a failed
attempt's outputs are preserved under results/superseded/.

## Pre-freeze engineering notes (before `results/protocol-freeze.json`; no acceptance evidence existed)

- **N1 (capacity, 2026-12-04, `CAPACITY_DECISION.md`, commit 00656f6d).** DESIGN.md's predeclared rule chose between
  the bounded pool kernel and a compile-time-specialized variant (`GB_POOL_SPECIALIZED`): specialization is kept only if
  it gains ≥ 10 % end to end at some size. Measured maximum gain 8.3 % (N = 1) → the bounded kernel; the specialized
  variant was removed from the source; the bounded binary is byte-identical to the gated engineering build.
- **N2 (the `heldAtClose` index convention; found by the PO overlap pre-check).** A pooled replay names the book held
  at each close by its INDEX: on the legacy path in Priority 3's four-book order (D1:GDX 0, D1:VGT 1, G:GDX 2, G:VGT 3),
  on the pool path in the topology's book order. Both are correct for their own record layout; the overlap gate (PO)
  maps the legacy index through the book ids before comparing. Not a defect; documented in `docs/gpu/D1_POOLS.md`.
- **N3 (the official gate's pool parity replay; found by the negative-suite pre-check, fixed in aaefe19c).** The gate
  replayed a detailed pool parity subject on the CPU without its detail flag, so the GPU detail result was compared
  with a non-detail CPU record. `runPoolCandidate` now takes the task's `detail`. An enforcement-code fix before the
  freeze; every gate of the campaign runs on the fixed code.
- **N4 (a Phase 11 test, found by the generator's dry run).** `src/d1-emergency/tests/gpu-interface.test.ts` asserted
  protocol v5; protocol v6 is this study's declared change (§2), so the assertion is now v6 (the legacy layout sizes it
  also checks are unchanged). A test file only; no evaluation or enforcement file.
- **N5 (tamper pre-check, a load-induced flake).** In the tamper pre-check (run while the PM pre-check used every CPU
  core) T14's merge-gate probe failed one pre-existing Phase 6 control test ("the probe detects Maglev"), which passed
  3/3 on the idle machine. No change; the campaign runs E4 with nothing else on the machine.
- **N6 (environment, found by the npm test pre-check).** Three `src/trailing-buy/tests/goldenMaster.test.ts` tests
  write into `data/trailing-buy-entry/` (read-only inside the sandbox: EROFS). As in Phase 11, the worktree holds a real,
  writable 4.9 MB copy of that entry with the marker `.nem-local-copy` (the sandbox then does not bind it); the tests
  pass 5/5. The canonical directory is never written. The pre-check otherwise failed only the three record-in-force
  tests (2,018 tests, by design before the record).
