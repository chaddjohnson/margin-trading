# margin-replay handoff — 2026-12-17

Full-history replay of **N/emergency** and **N/original** on VGT/GDX minute data through **2026-12-16** (inclusive),
and the reusable CLI `margin-replay`. See `REPORT.md` for the findings and `tools-margin-replay-README.md` for the CLI
reference.

## Where things are (Apollo)

| What | Where |
|---|---|
| Wrapper on PATH | `/home/chad/.local/bin/margin-replay` (thin `exec` of the replay worktree's script; never pulls or updates) |
| Replay worktree (retained) | `/home/chad/projects/margin-trading-replay`, branch `ops/new-l0-replay` |
| CLI code | `tools/margin-replay/` (implementation commit `5e13b61009f627b3417628791ed0ffca544b490e`) |
| Data home (outside Git) | `/home/chad/.local/share/margin-replay/` — `datasets/vggdx-2026-12-16-58ef188d22/` (immutable), `CURRENT` → it, `runs/` (default outputs) |
| Configuration (outside Git) | `/home/chad/.config/margin-replay/config.env`: `MARGIN_REPLAY_DATA_HOME`, `MARGIN_REPLAY_NODE`, `MARGIN_REPLAY_ENV_FILE` (the Alpaca credentials file path; its values are never printed) |
| Protected research worktree | `/home/chad/projects/margin-trading` (`research/multi-security-d1-pool`), untouched |

## Commands (each one executed on Apollo before this handoff; outputs in `evidence/runs/console/`)

Update both symbols' minute data. This is the only command that downloads. It appends the newest final sessions (after
20:20 ET) to a new validated dataset and switches `CURRENT` atomically; when nothing is new it does nothing.

```bash
margin-replay update-data
```

To validate an update without publishing it, add `--dry-run`. `--through YYYY-MM-DD` stops at an earlier session.

Run N/emergency through 2026-12-16:

```bash
margin-replay N/emergency --to 2026-12-16
```

Run N/original through 2026-12-16:

```bash
margin-replay N/original --to 2026-12-16
```

Run either variant through the latest complete session both local files hold. Today that is 2026-12-16; after a later
`update-data` it is the new latest session:

```bash
margin-replay N/emergency
```

```bash
margin-replay N/original
```

Every run writes its ledger by default to
`/home/chad/.local/share/margin-replay/runs/<variant>_2016-01-04_<end>_<dataset>/`. The files are `trades.csv`,
`open-positions.csv`, `emergency-events.csv`, `shadow.json`, `summary.json`, `report.txt` and `run-info.json`. To
export to a chosen directory instead, use `--out` (executed exactly like this):

```bash
margin-replay N/emergency --to 2026-12-16 --out /home/chad/projects/margin-trading-replay/docs/integrations/2026-12-17-margin-replay/evidence/runs/n-emergency-through-2026-12-16
```

`--no-out` prints only. The same commands work with the full path instead of the short name, e.g.
`/home/chad/.local/bin/margin-replay N/emergency --to 2026-12-16`.

From a checkout of `main` in the future (no wrapper needed), the replay reads that checkout's own `data/VGT` and
`data/GDX`:

```bash
GPU_POLICY_PURPOSE=cpu-reference npm run margin-replay -- N/emergency --to 2026-12-16
```

That checkout's own wrapper can also replay the pinned datasets from the same data home:

```bash
tools/margin-replay/margin-replay.sh N/emergency --to 2026-12-16
```

## Capital and cost basis; combined net P&L

- **Capital and costs.**
  - One exclusive slot, each position a fixed **$100,000** notional; no compounding and no equity account.
  - 5 bps per executed side, commission $0, no other slippage.
  - **11 %** simple annual interest on the outstanding principal (calendar days ÷ 365), paid at each exit and accrued
    while open.
  - Raw SIP prices, splits forward-adjusted; dividends not modelled.
  - D1 has priority for the slot. A signal arriving while the slot is busy is a shadow trade, never P&L.
- **Combined net P&L** = **realized net** (Σ over every exit fill: proceeds − principal repaid − interest paid) +
  **net unrealized**.
  - Net unrealized is computed for each open position at its last regular-session close: shares × close − outstanding
    principal − accrued interest. The entry cost is already paid, and no hypothetical exit cost is charged.
  - It equals the engine's marked net at the last close. Open positions are never force-closed.
  - The value after a hypothetical 5 bps sale is shown separately, for information.

## Results through 2026-12-16

| | N/emergency | N/original |
|---|---:|---:|
| closed trades / open positions | 46 / 1 | 46 / 1 |
| realized net P&L | $482,155.86 | $477,002.83 |
| net unrealized P&L (trade 47, D1·GDX, 2026-12-11 @ 79.81, marked 75.82) | −$5,197.54 | −$5,197.54 |
| **combined net P&L** | **$476,958.32** | **$471,805.29** |
| max marked-to-market drawdown | $24,371.99 | $30,847.14 |
| max banked-capital drawdown (BD) / realized-equity drawdown (RDD) | $17,422.19 / $12,847.01 | $23,897.34 / $16,746.14 |

Sessions after 2026-10-30 are a manual post-validation evaluation: informational only, not a forecast.

## Contents of this ZIP

| Path | Contents |
|---|---|
| `README.md` | this file |
| `REPORT.md` | the full report (baseline, data, CLI, regression, isolation, integration, storage, disclosures) |
| `BRIEF.md`, `WORK_RECOVERY.md` | the assignment and the task checkpoint |
| `tools-margin-replay-README.md` | the CLI reference (usage, outputs, definitions, exit codes, updates) |
| `evidence/runs/` | the two full-history exports through 2026-12-16 (complete ledgers, open positions, emergency events, shadow, summaries, reports) and the console output of every handoff command |
| `evidence/data/` | the dataset's manifest, validation, base, vintage lineage, download logs, the update logs, the revalidation |
| `evidence/regression/` | verify-replay (sealed study details), prefix and overnight invariance runs and comparisons, verify-acceptance |
| `evidence/tests/`, `evidence/integration/` | the CLI test suite, and the full `npm test` at main and with this change |
| `evidence/baseline/configuration.json` | the canonical configurations as resolved |
| `evidence/before-state.txt`, `evidence/after-state.txt` | the protected worktree before and after |
| `scripts/` | the comparison, strip, revalidation and configuration-dump helpers |

No raw minute data, no credentials.
