# QQQ multi-hour trading research — Priorities 1 and 2

Development-only data, infrastructure and descriptive feasibility study (optimization standard 5.0.0, scope `diagnostic`).
**Stopped at the end of Priority 2 for user review.** Nothing was searched, selected or deployed.

**Reading order:** `REPORT.md` (summary, answers, verdicts, Priority 3 proposal) → `MARKET_BEHAVIOR.md` →
`EXECUTION_FEASIBILITY.md` → `GPU_READINESS.md` → `DATA_AUDIT.md` → `PRIOR_EVIDENCE_AND_INFRA_AUDIT.md`. Governance:
`brief/BRIEF.md`, `PROTOCOL.md`, `AMENDMENTS.md`, `STANDARD_ADOPTION.json`, `STANDARD_COMPLIANCE_MAP.md`. Operations:
`RUN_COMMANDS.md`, `RESEARCH_RECOVERY.md`.

| Directory | Contents |
|---|---|
| `results/market/` | sealed Priority 2 outputs (`summary.csv`, `barriers.csv`, `censoring.csv`, `overlaps.csv`, `event-counts.csv`, `market.stage.json`); `clean/` = A1 quoted re-encodings (use these) |
| `results/execution/` | liquidity stage (sealed; `clean/`), quote/trade sample manifest and analysis, capacity check (A2), quote-access probe |
| `results/gpu/` | acceptance verification (start/end), FSW parity (fixtures, real door, run-1 record), throughput, utilization, recovery, re-verify |
| `results/data/` | data audit, distributions, ex-date check |
| `results/engineering/` | synthetic pilot, tests, E2–E4, interruption test |
| `results/report/` | generated Markdown tables |
| `results/protocol-freeze.json`, `results/seals.jsonl`, `results/doors.jsonl` | freeze, seal ledger, door-opening log |
| `data/` | door pins, corporate actions |
| `cache/`, `build/` (git-ignored) | doors, logs, quotes, event ledger, benchmark files, FSW binary |
