# margin-replay — full-history replay of N/emergency and N/original

`margin-replay` replays one of the two sealed pooled VGT/GDX strategies on the local minute data. Each run starts at the
first common session (2016-01-04) and runs continuously to an inclusive end date. It prints every closed trade, the open
positions at the end of the data, the D1·GDX emergency and shadow diagnostics and a reconciled summary, and writes them as
CSV/JSON. It never optimizes, changes a parameter, downloads during a replay, writes a data file or places an order.

It runs the established manual-evaluation path unchanged: `src/manual-eval/execute.ts`, the same module as
`npm run manual-eval` and Strategy Lab's Portfolios tab.

- **N/original** (`rc1-f1a8b57cb02455c3`, "C24/informed/GD.VB/R2#1 profit") runs through `src/vg-l0-risk-metrics/engine.ts`
  `replay`.
- **N/emergency** (`gep1-8776bac1b9faf51a`) is N/original plus the sealed D1·GDX emergency overlay
  `E-T0975-AND-n01-r0100`, run through `src/gdx-emergency-overlay/engine.ts` `overlayReplay`.

Before running, both identities are checked against their sealed records (exit 5 if one differs). Every run is also
proven equal, decision for decision, to the research-window run over their common span (2016-01-04 → 2026-10-30), and
that run equal to the sealed figures (exit 6 otherwise). Sessions after 2026-10-30 are a **manual post-validation
evaluation**: informational only, never optimization, selection, qualification or validation evidence, and not a
forecast.

## Commands

```bash
margin-replay N/emergency                      # full history → the latest complete session both local files hold
margin-replay N/original --to 2026-12-16       # full history → 2026-12-16 inclusive
margin-replay N/emergency --to 2026-12-16 --out ~/replays/n-emergency-2026-12-16
margin-replay N/original --no-out              # print only
margin-replay update-data                      # append the newest final sessions (the ONLY command that downloads)
margin-replay update-data --through 2026-12-16 --dry-run
margin-replay datasets                         # the published datasets, CURRENT marked
margin-replay check                            # every file of the CURRENT dataset against its manifest
margin-replay help
```

From a checkout, without the wrapper, a replay reads the checkout's own `data/VGT` and `data/GDX`:

```bash
GPU_POLICY_PURPOSE=cpu-reference npm run margin-replay -- N/emergency --to 2026-12-16
```

- Only `N/emergency` and `N/original` are accepted; any other name is refused (exit 2).
- `--to` is an inclusive US market date (America/New_York). A date without a session, such as a weekend or holiday,
  means the last session before it.
- Without `--to`, the run ends at the latest session that **both** files hold completely, so a session appended only in
  part never counts. A later `--to` is refused (exit 4), because a replay never downloads.
- `--dataset ID` replays an older published dataset.

## Data

The wrapper reads `MARGIN_REPLAY_DATA_HOME` (on Apollo, `~/.local/share/margin-replay`) from the environment or from
`~/.config/margin-replay/config.env`. This is the only machine-specific setting, and it stays out of Git.

- **Published datasets.** `datasets/<id>/` are immutable published datasets, and `CURRENT` links the newest one.
- **Each dataset holds:**
  - complete copies of `data/VGT/data.csv` and `data/GDX/data.csv` in the repository's canonical conventions (Alpaca
    SIP one-minute bars, raw prices, every bar the feed returns including extended and overnight hours, UTC
    timestamps);
  - the vintage lineage;
  - the downloads it was built from;
  - `MANIFEST.json` (sizes, row counts, sha256) and `VALIDATION.json`.
- **How a replay uses one.** It mounts one dataset read-only over the checkout's `data/VGT` and `data/GDX` (bubblewrap,
  for that process only). It then checks every byte it read against the manifest, before and after the run.
- **Without `MARGIN_REPLAY_DATA_HOME`.** The replay reads the checkout's own `data/` unchanged.
- **Which sessions are used.** The engine uses only regular-session bars (09:30–16:00 ET, or 13:00 on early closes) and
  the closing print. Extended and overnight bars are stored but never read.

**`update-data`** works in a staging directory:

1. **Copy.** It copies CURRENT (or, the first time, `--seed-from <data dir>`, which must be a recorded canonical
   vintage).
2. **Download.** It downloads both symbols from the last complete session through `--through` with
   `scripts/download.sh`. The default `--through` is the latest session whose data are final (20:20 ET).
   - Credentials come from `MARGIN_REPLAY_ENV_FILE` (default `<repo>/.env`) and are never printed.
3. **Append.** It appends with the repository's own tool (`npm run datasets -- append`). Every downloaded row in the
   overlap must equal the existing row byte for byte, so a revised bar fails the update and the sealed history is never
   rewritten.
4. **Validate.** It checks:
   - schema, OHLC and volume;
   - order;
   - overlap in both directions;
   - every NYSE session present, with no regular bars on non-session days;
   - the last session complete;
   - no split-sized gap without a recorded split.

   Overnight bars and unusual coverage are reported as anomalies.
5. **Publish.** It writes the manifest, publishes the dataset with one rename and switches `CURRENT` atomically.

A failed update publishes nothing and keeps its staging directory for diagnosis. It needs 2 GiB free.

## Output

Each run writes one directory, replaced atomically. The default is `<data home>/runs/<variant>_<start>_<end>_<dataset>`.

| File | Contents |
|---|---|
| `report.txt` | the printed report |
| `trades.csv` | every closed trade in chronological order: trade id, book (D1/Growth), symbol, setup, entry/exit time (ET and UTC), raw and cost-inclusive prices, shares, notional, holding days and sessions, exit reason and every exit fill, gross P&L, costs, financing, net P&L, return %, MAE, cumulative realized net, emergency flag |
| `open-positions.csv` | the open real positions at the end: entry, outstanding shares and principal, mark time, price and basis, the symbol's last regular bar, stale flag, gross unrealized, entry cost, accrued financing, net unrealized, the liquidation-equivalent value (informational) |
| `emergency-events.csv` | N/emergency only: every emergency exit (FUNDED or VIRTUAL ONLY) and restriction episode |
| `shadow.json` | each book's own virtual trade stream and the pool's funding decisions (diagnostic, never P&L) |
| `summary.json` | the variant's identity, the data (files, sha256, ranges, the dataset), capital and costs, counts, totals, the per-symbol, per-book and per-book-and-symbol breakdowns, drawdowns, the engine record, the reconciliation, the sealed reference, emergency and shadow sections, every trade and open position |
| `run-info.json` | the only non-deterministic file: time, runtime, node, purpose, the tool's commit |

`summary.json`, the CSVs and `report.txt` are byte-identical for identical code, data and arguments.

## Definitions

- **Capital basis.** One exclusive slot. Each position is a fixed **$100,000** notional, bought with borrowed money:
  - no compounding, and no cash or equity account;
  - D1 has priority for the slot;
  - a book's signal that arrives while the slot is busy stays a virtual (shadow) trade and is never counted.
- **Costs and financing.**
  - **Costs:** 5 bps of each executed side, commission $0, no other slippage. Stops fill at the stop or at the open
    after a gap.
  - **Financing:** 11 % simple interest per year on the outstanding principal, by calendar day ÷ 365, paid with each
    exit and accrued while open.
  - **Prices:** raw SIP prices, with splits forward-adjusted from `config/market-events/splits.json`. Dividends are not
    modelled.
- **P&L components.**
  - **Gross P&L** = shares × (exit raw − entry raw).
  - **Net P&L** = gross − costs − financing.
  - **Realized net** = Σ net of every exit fill. Partial exits of a lot that is still open count here.
- **Open positions and combined net.**
  - **Net unrealized:** an open position is marked at its last canonical mark, which is the session's regular closing
    price. Net unrealized = shares × mark − outstanding principal − accrued interest. The entry cost is already paid;
    no hypothetical exit cost is charged (the canonical marked-net convention). The value after a 5 bps sale cost is
    reported separately, for information.
  - **Combined net** = realized net + net unrealized. It equals the engine's marked net at the last close, and is also
    the strategy's ending marked-to-market value.
  - Positions are never force-closed.
- **Drawdowns:**
  - **Max marked drawdown:** the engine's strict drawdown of the marked net, checked at every minute.
  - **Liquidation-basis drawdown:** the same, after the sale cost of open shares.
  - **RDD:** the drawdown of the realized net.
  - **BD:** max of H(t) − M(t), where H is the best realized level so far (see
    `research/vg-l0-risk-metrics/METRIC_SPECIFICATION.md` §5).

Every figure is reconciled before anything is printed, and the run fails with exit 6 otherwise:

- every fill: proceeds, principal and net;
- every lot: Σ fills = lot net; interest and costs; gross − costs − financing = net; one slot;
- every open mark against the engine's lot net;
- the totals against the engine record and the whole-run period;
- every breakdown against the totals;
- N/emergency's funded emergency exits against the trades they closed.

## Exit status

| Code | Meaning |
|---|---|
| 0 | ok |
| 2 | invalid arguments (unknown variant or option, impossible date, a date outside the NYSE calendar's coverage) |
| 3 | refused by the GPU policy gate (`GPU_POLICY_PURPOSE` missing or official) |
| 4 | data incomplete, too short for `--to`, incompatible, or not matching the dataset manifest |
| 5 | a canonical configuration missing or not the sealed one |
| 6 | inconsistent accounting or a failed verification against the sealed run |
| 1 | anything else |

## Installation and updates (Apollo)

- **Running checkout.** The wrapper runs from a dedicated persistent worktree, `~/projects/margin-trading-replay`, on
  branch `ops/new-l0-replay`.
- **Wrapper.** `~/.local/bin/margin-replay` is a thin `exec` of that worktree's `tools/margin-replay/margin-replay.sh`.
- **No automatic updates.** Nothing pulls or updates on its own.
- **To take a newer `main` into the worktree:**

  ```bash
  git -C ~/projects/margin-trading-replay fetch origin main
  git -C ~/projects/margin-trading-replay merge --no-edit origin/main   # the branch keeps its own task records
  node --no-maglev --experimental-transform-types ~/projects/margin-trading-replay/tools/gpu-phase5/seal-protect.ts --check
  ```

  After that, run the tests once with the dataset mounted (`tools/margin-replay/tests/`). The worktree's
  `node_modules` and `src/four-family/generated` are its own copies; refresh them if `package-lock.json` changes.
- **Tests.**
  - `npm test` includes `tools/margin-replay/tests/*.test.ts`.
  - The real-data cases skip themselves when the local files do not reach their dates.
