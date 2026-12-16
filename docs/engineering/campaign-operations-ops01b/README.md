# OPS01B — campaign reliability closure (provenance)

**Assignment:** OPS01B, the owner's brief of 2026-12-16 (`brief/OPS01B_BRIEF.md`, sha256
`bed1761a9cafbb31156c1f195e8d8b68cb7a8591e9b7d2454256bcf895b181ed`, 309 lines). The owner accepted OPS01A
conditionally; OPS01B closes items B1–B8 of the independent OPS01A review. It stops at **Gate OPS01B** (owner review).
SD05 and A05A are not started.

**What `main` received:** the reusable result only:
- the campaign tool `tools/campaign/` (tool digest `e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b`),
  its tests (`tests/test_ops01b.py`, frozen before the fix), fixtures (`fixtures/make_handoff.py`, the extended
  `worker.py`), the test-only fault points (`campaignops/faults.py`) and the acceptance scenarios s25–s28;
- the policy [`docs/research/CAMPAIGN_OPERATIONS.md`](../../research/CAMPAIGN_OPERATIONS.md) **2.1.0** (§15.7, §16,
  §17 change log and migration) and the tool reference [`tools/campaign/README.md`](../../../tools/campaign/README.md);
- the roadmap entry and the policy version in `CLAUDE.md`;
- this note, the brief, [`PLAN.md`](PLAN.md) (gap analysis, invariants), [`ACCEPTANCE_MATRIX.md`](ACCEPTANCE_MATRIX.md)
  (both frozen, hashes in the task branch's `evidence/frozen/FROZEN.sha256`), [`AMENDMENTS.md`](AMENDMENTS.md) and
  [`ROLLBACK.md`](ROLLBACK.md).

**What stays on the task branch** `engineering/campaign-operations-ops01b` (policy §16): `VERIFY.md`, `REPORT.md`,
`DELIVERY.md`, `WORK_RECOVERY.md`, the raw evidence (`evidence/`, labels in `evidence/README.md`) and the handoff ZIP
(`bundle/campaign-operations-ops01b-handoff.zip`). Read them without switching a checkout:

```bash
git fetch origin engineering/campaign-operations-ops01b
```

```bash
git show origin/engineering/campaign-operations-ops01b:docs/engineering/campaign-operations-ops01b/REPORT.md
```

## Acceptance (immutable pointers)

The accepted evidence is commit `2cd251dfc8785efb0a2e1edc5a45ff39bcf4f639` on the task branch.

| Item | Result | Where (task branch) |
|---|---|---|
| Real-unit matrix: run `20261216T181234Z` on Apollo, repo HEAD `9d856cb0`, tool digest `e566dae3…` | **29/29 PASS**, 183 checks, 0 failed, no unit left: OPS01A's 25 scenarios (158 assertions + 1 from amendment A2) and s25–s28 (B1, B2, B4, B5–B7; injected faults labelled) | `evidence/acceptance/acceptance-matrix.json`, sha256 `24d8e2994d735560c765fd8a7df6c0ddf93cc2af7921c30dcb5f7a7171e45096` |
| Baseline reproduction on the unchanged OPS01A tool (`efc24c83…`) | the review probes' output byte-identical to the brief's Appendix B; the frozen tests: 41 failures + 3 errors, 10 regression guards pass | `evidence/repro/`, `evidence/baseline-failures/` |
| Python unit tests | 115/115 OK (26 OPS01 + 35 OPS01A + 54 OPS01B) | `evidence/checks/unit-tests.output.txt` |
| End-to-end example campaign | COMPLETE at `Gate EXAMPLE` | `evidence/checks/example-campaign.output.txt` |
| GPU policy and pins | compat digest `21bd4272…` unchanged; pinned files OK; policy test 11/11; no change under `src/`, `config/`, `package*.json`, `research/` | `evidence/checks/` |
