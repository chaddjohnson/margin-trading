# MSD1-A05A engineering completion — work plan (living document; status lives in RESEARCH_RECOVERY.md)

Authority: `../brief/CONTINUATION_2026-12-19_ENGINEERING_COMPLETION.md` (sha256 `8918f8fd…`). Evidence only:
`review/A05A_PREP_independent_review.zip` (`3a284170…`). Real acceptance allowance **0 / 0 / no market data** until the
owner approves itemized limits in this D1 session. Gate: **A05A-ENG-READY** (partial, with exact proposed limits) unless an
explicit approval arrives; then the bounded acceptance and **A05A-ENG**.

Every package below runs offline: synthetic fixtures, mocked ledgers/telemetry, sealed development research outputs (read
only), code and policy checks. No market data, no GPU computation, no real CPU strategy evaluation of market data.

| WP | Brief | Content | Output |
|---|---|---|---|
| R | §2 | Recover and verify: commits, prior ZIP, ledger closure, watchdog; reproduce the review probes unchanged on the pinned 9e098b6e snapshot (extracted prep ZIP, SD05 ZIP `c0f25469…`); preserve outputs; component (mocked) vs integrated distinction | `review/repro/` |
| F | §2, §3 | Freeze assertion-based regressions of every review finding BEFORE repairs; run on old (pinned snapshot) and new (worktree) | `tools/multi-security-d1-pool/a05a/regressions/`, `evidence/regressions/` |
| A | §3.1 | runner.py accounting/recovery: complete schemas; bijection job ↔ attempt ↔ reservation ↔ usage ↔ successful settlement ↔ result ↔ sealed inputs (both directions); both units reserved per job; failed/abandoned attempts charged separately; checks before resume, next cutoff, analysis, final; prior seals verified at use; matrix validation | runner.py v2 |
| C | §3.2 | Crash safety: interruption at reservation / result / completion / settlement / checkpoint / seal boundaries; exactly-once recovery or block; E2E groups on the real campaign tool (disposable roots); holds survive restart; no gate crossing | e2e_runner.py v2, evidence/runner/e2e-v2 |
| H | §3.3 | Host guard: required cgroup files (memory.current, memory.peak, memory.events) for the live slice and attempt, freshness, validity, lifecycle evidence, fail closed (critical, durable cause, no dispatch, local alert, no retry); tested on disposable roots; NOT installed (new snapshot documented for approval) | tools/campaign (new digest), acceptance re-run |
| E3 | §3.3, §4 | Worker-side safeguards in the official backend at job and batch boundaries (dispatch stop, projected memory, slow checkpoints, paging + throughput degradation, storage and VRAM reserves, interference holds), mocks only | src/multi-security-d1-pool-a05a/safeguards.ts |
| I | §3.4 | Integrity: versioned successor of the pilot spec with regenerated nested pins; recursive pin checker with negative tests; attribution successor (39/0, 34/5 reconciled); offline dependencies (both storage helpers) in the handoff | pins tool, successor records |
| E1 | §4 | Official TypeScript core: search (Sobol screen, rung 1, NSGA-II islands, rungs 2–3, refinement), selection families, confirmation, causal replay, diagnosis, reporting, storage, sealed analysis; fixture evaluator behind the same control flow; official dispatch disabled by default; checkpointed search state; isolated new directory (no change to pinned enforcement files) | src/multi-security-d1-pool-a05a/ |
| E2 | §4 | Seed importer: SD03 banks + SD04 selections, cutoff-eligible only; per (composition, cutoff) manifests with sources and hashes; later-cutoff rejection tests | seed manifests (from sealed records) |
| M | §5 | Methodology: supplementary within-arm leader confirmation (segregated, report-only, pooled result invariant); priced; risk measure B (economic, banked vs liquidation, carry/adoption, switch cost once, no artificial high-water mark) verified against an independent single-pass event ledger; ALT6 reconciliation (context only) | selection.py v2, risk tools, ALT6 record |
| P | §7 | Real acceptance package: parity-checklist branch from the actual diff; line items with exact subjects, data scope, CPU-reference mini-optimization, gates/reruns, integer maxima, CPU/wall/storage, retries, stops; P-E1 vs P4/G7 dependency | ACCEPTANCE_REQUEST.md/.json |
| G | §8 | Pilot v2 (inert, versioned, regenerating code): P0–P7 + PA with exact mapping; PA matched sequence ≥ 300 s overlap; forecast rebuild from job boundaries; §7.3 sizing with 1.10 and exact margins | pilot v2, forecast v2 |
| D | §9 | Records, matrices (instruction + review), storage lifecycle, zero-budget handoff campaign, ZIP §16, push | handoff |
