# Run commands — P9-MSFT (from the repository root `/home/chad/projects/margin-trading`)

All Node processes start as `node --no-maglev …` (the npm scripts do). Official stages run only through
`npm run msft9 -- <command>` (`src/gpu-backend/officialRunner.ts`: purpose official-optimization, the study preflight, the
official GPU gate in every evaluating stage). Non-official tools declare `GPU_POLICY_PURPOSE`.

## Phase 0 — lineage and the evaluator (complete)

```bash
git switch -c research/msft-d1-growth main                         # main = ef0014bc (standard 5.0.0, GPU Phase 9, TSLA/GDX code)
tools/gpu-backend/verify-acceptance.sh --rebuild --device --expect-record-sha256 9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/msft-d1-growth/derive.ts   # search.ts
```

## Phase 1 — data (complete; existing Alpaca SIP entitlement, nothing bought)

```bash
( set -a; . ./.env; set +a; OUTPUT_DIR=data scripts/download.sh MSFT 2016-01-04 2026-10-30 ) > research/msft-d1-growth/cache/logs/download.log 2>&1
npm run datasets -- import MSFT --dry-run
npm run datasets -- import MSFT --keep-source
npm run datasets -- verify MSFT
rm data/MSFT.csv                                                   # after sha256(data/MSFT.csv) = sha256(data/MSFT/data.csv)
npm run datasets -- prefix MSFT --through 2026-10-30               # the standard 4.0.0 data pin (= the whole file)
P1=$(date -u -d 1986-03-13 +%s); P2=$(date -u -d 2025-01-01 +%s)
curl -sS -m 60 -A "Mozilla/5.0" -o research/msft-d1-growth/cache/independent/yahoo-MSFT-daily-1986-2024.json \
  "https://query1.finance.yahoo.com/v8/finance/chart/MSFT?period1=$P1&period2=$P2&interval=1d&events=div%7Csplit&includeAdjustedClose=true"
for c in pins audit suitability; do GPU_POLICY_PURPOSE=diagnostic node --no-maglev --max-old-space-size=12288 --experimental-transform-types \
  --disable-warning=ExperimentalWarning src/gpu-backend/legacyRunner.ts msft9-data tools/msft-d1-growth/data.ts $c; done
```

## Phase 2–4 — engineering gates, the pilot, the freeze (non-official)

```bash
GPU_POLICY_PURPOSE=parity-test npm run msft9-eng -- e1
GPU_POLICY_PURPOSE=parity-test npm run msft9-eng -- e2
tools/msft-d1-growth/launch.sh msft9-e3 $PWD/research/msft-d1-growth/cache/logs/e3.log --wait -- \
  /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msft9-eng -- e3
/bin/bash research/msft-d1-growth/chains/gates.sh                  # E4, E5, E6 and the pilot (lanes + summary), fail-fast
python3 -I tools/msft-d1-growth/adoption.py --repo . --adopted <UTC>
npm run research-preflight -- --study research/msft-d1-growth
tools/msft-d1-growth/launch.sh msft9-tests $PWD/research/msft-d1-growth/cache/logs/tests.log --wait -- /bin/bash $PWD/research/msft-d1-growth/chains/tests.sh
npm run msft9 -- gates
npm run msft9 -- freeze
```

## Phase 5 — the official chain (fail-fast, idempotent, resumable; one cutoff per launch)

```bash
tools/msft-d1-growth/launch.sh msft9-chain-C19 $PWD/research/msft-d1-growth/cache/logs/chain-C19.log --wait -- /bin/bash $PWD/research/msft-d1-growth/chains/chain.sh C19
# … then C21, C23, C24 the same way (the chain refuses a cutoff whose predecessor is not sealed and committed)
# a single stage (as the chain runs it), e.g.:
npm run msft9 -- search --cutoff C19 --arm D --part broad [--resume]
npm run msft9 -- round --cutoff C19 --arm D --k 1
npm run msft9 -- qualify --cutoff C19 --arm D --stage broad
npm run msft9 -- ledger
GPU_POLICY_PURPOSE=official-optimization npm run msft9 -- verify      # every seal re-hashed (no evaluation)
```

## Phase 6–8 — report-only diagnostics, reports and the handoff (after the outcome)

Recorded when executed (this file is extended, never rewritten for the earlier phases).

Executed 2026-11-30 (UTC), from the repository root unless stated.

```bash
# C24 after the A1 stop (PROTOCOL.md §18 code amendment; AMENDMENTS.md A1)
GPU_POLICY_PURPOSE=official-optimization npm run msft9 -- code-amendment --id A1 --why "<the defect and the fix>"   # seals results/amendments/A1.json
tools/msft-d1-growth/launch.sh msft9-chain-C24b $PWD/research/msft-d1-growth/cache/logs/chain-C24b.log --wait -- \
  /bin/bash $PWD/research/msft-d1-growth/chains/chain.sh C24          # skips sealed stages; freeze-selection → authorize-full → validate (FULL once) → outcome → zstd
GPU_POLICY_PURPOSE=official-optimization npm run msft9 -- verify    # every seal re-hashed

# report-only: dividends (after the sealed validation; generic client, no personal data)
P1=$(date -u -d 2016-01-01 +%s); P2=$(date -u -d 2026-11-01 +%s)
curl -sS -m 60 -A "Mozilla/5.0" -o research/msft-d1-growth/cache/independent/yahoo-MSFT-dividends-2016-2026.json \
  "https://query1.finance.yahoo.com/v8/finance/chart/MSFT?period1=$P1&period2=$P2&interval=1mo&events=div%7Csplit"

# report-only diagnostics (bh, tail, lots: CPU, purpose diagnostic; nbhd: non-official GPU), contained
tools/msft-d1-growth/launch.sh msft9-diag $PWD/research/msft-d1-growth/cache/logs/diag.log --wait -- /bin/bash $PWD/tools/msft-d1-growth/diag.sh

# independent reconciliation and its mutation tests
python3 -I tools/msft-d1-growth/reconcile.py
python3 -I tools/msft-d1-growth/reconcile-mutations.py <scratch dir>/recon-mut

# tables and reports (no evaluation): each narrative is reports/narrative/<name>.md
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/msft-d1-growth/analyze.ts
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/msft-d1-growth/tables-md.ts
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/msft-d1-growth/arm-reports.ts
python3 -I tools/msft-d1-growth/gpu-jobs.py
python3 -I tools/msft-d1-growth/search-report.py
python3 -I tools/msft-d1-growth/final-md.py
python3 -I tools/msft-d1-growth/storage-report.py

# Strategy Lab nonregression re-check, commit, push (unsandboxed, with retries), remote verification
git diff main HEAD -- apps/            # must be empty
git push origin research/msft-d1-growth && git ls-remote origin research/msft-d1-growth   # must equal git rev-parse HEAD

# the portable handoff (after the remote-verified commit; then commit bundle/ and push again)
tools/msft-d1-growth/bundle.sh <scratch dir>/bundle $(git rev-parse HEAD)
```
