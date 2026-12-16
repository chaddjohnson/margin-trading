# OPS01A — campaign reliability hardening and the handoff delivery policy (provenance)

**Assignment:** OPS01A, the owner's brief of 2026-12-16 (`brief/OPS01A_BRIEF.md`, sha256
`6c657dc5a9330896f1a883c01c82cc2772fd8f0028b6217bc843d7d98a0f48cb`). It stops at **Gate OPS01A** (owner review).

**What `main` received:** the reusable result only:
- the campaign tool `tools/campaign/` (tool digest `efc24c8304ad1f1dcd4baa84ac18b68438c6427b19ccf9fbf04da1d914ea1a78`);
- its tests and fixtures;
- the policy [`docs/research/CAMPAIGN_OPERATIONS.md`](../../research/CAMPAIGN_OPERATIONS.md) **2.0.0**, with §15
  reliability guarantees, §16 handoff delivery and §17 migration;
- the pointers to §16 in `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, the recovery guide and the study template;
- the roadmap entry;
- this provenance note, the brief, [`PLAN.md`](PLAN.md), [`TRACEABILITY.md`](TRACEABILITY.md) and
  [`ROLLBACK.md`](ROLLBACK.md).

**What stays on the task branch:** `engineering/campaign-operations-hardening` (policy 2.0.0 §16.5) holds the reports
(`SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `NEXT.md`), the raw evidence (`evidence/`) and the handoff ZIP
(`bundle/campaign-operations-ops01a-handoff.zip`, with its size and sha256 in `bundle/DELIVERY.md`). Read them
without switching a checkout:

```bash
git fetch origin engineering/campaign-operations-hardening
```

```bash
git show origin/engineering/campaign-operations-hardening:docs/engineering/campaign-operations-ops01a/SUMMARY.md
```

The relative `evidence/…` links in `TRACEABILITY.md` resolve on that branch.

## Acceptance (immutable pointers)

The accepted evidence is commit `22dd70d93d76a12d9456bc8da836d107bf8e34d0` on the task branch.

| Item | Result | Where (task branch) |
|---|---|---|
| Official real-unit matrix: run `20261216T093848Z` on Apollo, repo HEAD `9fb6513c`, tool digest `efc24c83…` | **25/25 PASS**, 158 checks, 0 failed, no unit left. 17 OPS01 scenarios + `p1` (production intervals: heartbeat 15 s, watchdog 60 s) + s17–s24 (F1–F6, handoff) | `docs/engineering/campaign-operations-ops01a/evidence/acceptance/run-20261216T093845Z/acceptance-matrix.json`, sha256 `ce1f0ef945dac338b3bc76c95066795d528a8a47981160bfcbde18136ef78118` |
| Baseline reproduction on the unchanged OPS01 tool (`2ea226df…`) | F1–F6 reproduced: new expectations 0/9 scenarios, 42/57 checks failed; F1 probe 15/16 defective | `…/evidence/repro/` |
| Python unit tests | 61/61 OK (26 OPS01 + 35 OPS01A), no ResourceWarning | `…/evidence/checks/unit-tests.log.txt` |
| End-to-end example campaign | COMPLETE at `Gate EXAMPLE` | `…/evidence/checks/example-campaign.log.txt` |
| GPU policy test (merge gate) | 11/11 | `…/evidence/checks/policy-test.log.txt` |
| GPU compat digest | `21bd42724585f39b0f251f2029b5d8e503df350fa3b37347b443072cd2faab86`, unchanged | `…/evidence/checks/compat-digest-after.txt` |
| Changes under `src/`, `config/`, `package*.json`, `tsconfig.json`, `research/` | none | — |

**Scope statements** (evidence in `VERIFY.md` on the task branch):
- No market data was read.
- Zero GPU evaluations of any kind.
- No external notification sink was configured; only loopback test endpoints were used.
- No reboot, no logout and no user-manager restart.
- Simulated in the tests: host restarts (a changed boot id), free disk space (an injected metric) and notification
  endpoints (loopback).
- Not verified: real reboot recovery and phone delivery.
