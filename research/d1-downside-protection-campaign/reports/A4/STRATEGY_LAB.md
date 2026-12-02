# Assignment 4 — Strategy Lab research-only inspection (brief §7): feasibility, exports and limitations

**Verdict: the frozen RC 3 candidates are NOT inspectable in Strategy Lab, and the application was not changed.**

## What the application supports (identical on this branch and on `main`: `git diff main...HEAD -- apps/strategy-lab` is empty)

- **Portfolios tab** (`apps/strategy-lab/server/portfolios.ts`, `runner/portfolio-run.ts`, `runner/portfolio-bridge.ts`,
  `runner/portfolio-catalog*.ts`; `docs/strategy-lab/POOLED_CANDIDATES.md`): a fixed catalog
  (`catalog/pooled-candidates.json`, six entries rebuilt from research records; a test requires it byte for byte) that is
  re-executed on open. Engine kinds: the default L0 replay and `rc2-replay` (`src/vg-l0-risk-metrics/engine.ts`
  `runWithControls2`) for sealed vg-l0 subjects only (N/original is the one RC 2 entry). **No RC 3 engine kind**: nothing
  under `apps/strategy-lab` imports `src/d1-risk-controls-rc3`.
- **Imports**: `npm run import:phenotypes` (Growth / signal phenotypes and Study 8 pools only) and `npm run import:study8`
  (Study 8 runner output). **No read-only import of externally computed trade ledgers.**
- Supporting the frozen candidates would need a new `rc3-replay` engine kind, catalog entries and changes to the app's
  word-guard tests — an engineering expansion the brief excludes ("supply a verified read-only import/export or exact safe
  commands and document limitations rather than broadening the engineering scope"). The live service (release
  `~/.local/share/strategy-lab/releases/15a7b64638df`), its state, authentication, phenotypes and N/original defaults were
  not touched; no service was installed or exposed.

## The research-only inspection set (usable without Strategy Lab)

All in `research/d1-downside-protection-campaign/results/final/` (and in the final handoff ZIP), on the pinned vintage
2016-01-04 → 2026-12-01 (`vintage.json` `9ff74a2a…`), labelled report-only manual post-validation evaluation:

| File | Content |
|---|---|
| `subjects.csv` / `.json` | every declared member and ablation row: identity, execution, roles, track, mechanisms, development robust metrics, V1–V3, sequential verdict label, four-window figures, D1 risk, retention |
| `ledgers.csv.gz` | every funded position of every execution (48,699 lots): identities, book, setup kind, virtual trade, decision / entry / exit instants (UTC and ET), raw and costed prices, shares, principal, costs, interest, net, exit reason, canonical MAE ($ / % / instant), marked and liquidation principal loss, realized loss, peak profit, give-back, open status and marks at 2024-12-31, 2026-10-30, 2026-11-11, 2026-11-20 |
| `windows.csv` | per execution × window: equities, change, realized / unrealized, open lots at the edges, the DD family (minute reset / continuous, daily, path marked / liquidation, banked marked / liquidation, realized), lot counts, win rate, profit factor, gross, interest, costs, hold, exposure, per-book contributions, D1 and overall worst losses, funding / refusal counts |
| `per-year.csv` | marked P&L per calendar year |
| `episode-lot45.csv` / `.json` | the lot-45 diagnostic, every row and its decision trace |
| `runs-vintage-2026-12-01.jsonl.gz` | the complete record per execution (everything above plus virtual D1 decisions, setups, funding outcomes and RC 1–3 events) |

## Exact safe commands for an isolated scratch instance (NOT run; documented only)

They show only what the application already supports (N/original as RC 2, the default L0 candidates), from this checkout,
with an EMPTY scratch state directory (never the live `state/strategy-lab`), loopback only, a port other than the
service's 4317, and a scratch UI build:

```bash
SCRATCH=$(mktemp -d)
(cd apps/strategy-lab && npx vite build --outDir "$SCRATCH/dist" --emptyOutDir)
(cd apps/strategy-lab && STRATEGY_LAB_STATE_DIR="$SCRATCH/state" STRATEGY_LAB_STATIC_DIR="$SCRATCH/dist" \
  STRATEGY_LAB_PORT=4392 STRATEGY_LAB_HOSTS=127.0.0.1 \
  node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=4096 server/main.ts)
# stop with Ctrl-C; remove "$SCRATCH" afterwards
```

(Form taken from `docs/data-updates/2026-11-27-assignment-2/RUN_COMMANDS.md`. The application's own data window
("All"/"Custom") reads the canonical files as they are; it is not pinned to this assignment's vintage, so its N/original
figures are comparable with the ledger only through 2026-12-01 and only if no later append has happened. Not verified
here.)
