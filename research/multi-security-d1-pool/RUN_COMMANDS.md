# Run commands — MSD1-A01 (from the repository root `/home/chad/projects/margin-trading`)

All Node processes start as `node --no-maglev …` (the npm scripts do). Official stages run only through
`npm run msd1 -- <command>` (`src/gpu-backend/officialRunner.ts`: purpose official-optimization, the study preflight, the
official GPU gate in every evaluating stage). Non-official tools declare `GPU_POLICY_PURPOSE`. Long steps run in transient
systemd units inside `msd1.slice` (`tools/multi-security-d1-pool/launch.sh <unit> <absolute log> [--wait] -- <cmd>`).

## Phase 0 — branch and evaluator (executed 2026-12-02)

```bash
git switch -c research/multi-security-d1-pool main                 # main = ef0014bc (standard 5.0.0, GPU Phase 9)
tools/gpu-backend/verify-acceptance.sh --device --expect-record-sha256 9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/derive.ts   # src/…/search.ts
```

## Phase 1 — data (executed 2026-12-02; the existing Alpaca SIP entitlement, nothing bought)

```bash
research/multi-security-d1-pool/cache/download.sh                  # COPX ITB DE DIS: OUTPUT_DIR=data scripts/download.sh <SYM> 2016-01-04 2026-10-30
for s in COPX ITB DE DIS; do npm run datasets -- import $s --dry-run; done
for s in COPX ITB DE DIS; do npm run datasets -- import $s --keep-source; done
npm run datasets -- verify COPX ITB DE DIS
rm data/COPX.csv data/ITB.csv data/DE.csv data/DIS.csv             # after sha256(data/<S>.csv) = sha256(data/<S>/data.csv)
for s in COPX ITB DE DIS IYT VGT GDX; do npm run datasets -- prefix $s --through 2026-10-23; done   # STANDARD_ADOPTION dataPins
P1=$(date -u -d 2015-12-01 +%s); P2=$(date -u -d 2025-01-01 +%s)   # independent development daily data (no 2025+ price)
for s in COPX ITB DE DIS IYT VGT GDX; do curl -sS -m 60 -A "Mozilla/5.0" -o research/multi-security-d1-pool/cache/independent/yahoo-$s-daily-2015-12-2024.json \
  "https://query1.finance.yahoo.com/v8/finance/chart/$s?period1=$P1&period2=$P2&interval=1d&events=div%7Csplit&includeAdjustedClose=true"; done
GPU_POLICY_PURPOSE=diagnostic npm run msd1-data -- pins            # data/DOOR_PINS.json (byte-prefix doors D19–D24)
GPU_POLICY_PURPOSE=diagnostic npm run msd1-data -- audit           # DATA_AUDIT.json / .csv
```

## Phase 2 — engineering gates and the pilot (non-official)

```bash
L=$PWD/research/multi-security-d1-pool/cache/logs
tools/multi-security-d1-pool/launch.sh msd1-e1 $L/e1.log -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msd1-eng -- e1
tools/multi-security-d1-pool/launch.sh msd1-e2b $L/e2b.log -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msd1-eng -- e2
tools/multi-security-d1-pool/launch.sh msd1-pilot-single $L/pilot-single.log --wait -- /usr/bin/env GPU_POLICY_PURPOSE=benchmark $(command -v npm) run msd1-eng -- pilot --step lanes --symbols DIS
tools/multi-security-d1-pool/launch.sh msd1-pilot-conc $L/pilot-conc.log --wait -- /usr/bin/env GPU_POLICY_PURPOSE=benchmark $(command -v npm) run msd1-eng -- pilot --step lanes --symbols DIS,DE
GPU_POLICY_PURPOSE=benchmark npm run msd1-eng -- pilot --step summary
tools/multi-security-d1-pool/launch.sh msd1-e4 $L/e4.log --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msd1-eng -- e4
tools/multi-security-d1-pool/launch.sh msd1-e5 $L/e5.log --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msd1-eng -- e5
tools/multi-security-d1-pool/launch.sh msd1-e6 $L/e6.log --wait -- /usr/bin/env GPU_POLICY_PURPOSE=parity-test $(command -v npm) run msd1-eng -- e6
tools/multi-security-d1-pool/launch.sh msd1-tests $L/tests.log --wait -- /bin/bash $PWD/research/multi-security-d1-pool/chains/tests.sh   # suites, npm test, tsc, eslint, preflight --all
GPU_POLICY_PURPOSE=parity-test npm run msd1-eng -- record --gate E7 --log research/multi-security-d1-pool/results/engineering/tests/npm-test.txt --known 0
npm run research-preflight -- --study research/multi-security-d1-pool
```

## Phase 3 — the freeze (official runner; no evaluation)

```bash
git add <study code, tools, docs>; git commit …                    # the freeze refuses uncommitted code or protocol
GPU_POLICY_PURPOSE=official-optimization npm run msd1 -- gates      # seals results/engineering/gates.json
git commit …
GPU_POLICY_PURPOSE=official-optimization npm run msd1 -- freeze     # seals results/protocol-freeze.json
git commit …
```

## Phase 4 — the official chain (fail-fast, idempotent, resumable)

```bash
tools/multi-security-d1-pool/launch.sh msd1-chain $PWD/research/multi-security-d1-pool/cache/logs/chain.log -- \
  /usr/bin/env MSD1_PARALLEL=<the pilot's decision> /bin/bash $PWD/research/multi-security-d1-pool/chains/chain.sh C19 C21 C23 C24
# a single stage (as the chain runs it), e.g.:
npm run msd1 -- search --cutoff C19 --symbol COPX --part broad [--resume]
npm run msd1 -- round --cutoff C19 --symbol COPX --k 1
npm run msd1 -- qualify --cutoff C19 --symbol COPX --stage broad
GPU_POLICY_PURPOSE=official-optimization npm run msd1 -- verify     # every seal re-hashed (no evaluation)
GPU_POLICY_PURPOSE=official-optimization npm run msd1 -- ledger
```

## Phase 5 — report-only exports and diagnostics (after the frozen candidates)

```bash
MSD1_DIAG_TEST=C19 GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports     # tool test on C19/D19 (cache/diag-test)
GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- exports         # trades/, annual/, signals/, results/diagnostics/exports.json
GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- references      # N/original D1 books standalone (report-only)
P1=$(date -u -d 2006-01-01 +%s); P2=$(date -u -d 2016-01-01 +%s)   # AD9 reference history (pre-2016, disjoint from every door)
for s in COPX ITB DE DIS IYT VGT GDX; do curl -sS -m 60 -A "Mozilla/5.0" -o research/multi-security-d1-pool/cache/independent/yahoo-$s-daily-pre2016.json \
  "https://query1.finance.yahoo.com/v8/finance/chart/$s?period1=$P1&period2=$P2&interval=1d&events=div%7Csplit&includeAdjustedClose=true"; done
GPU_POLICY_PURPOSE=diagnostic npm run msd1-diag -- tail            # pre-2016 daily tail stress
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/analyze.ts   # robustness/, standalone_summary.csv (reads sealed records only)
python3 -I tools/multi-security-d1-pool/manifest.py                # manifest.json
python3 -I tools/multi-security-d1-pool/reproduce.py               # frozen_candidates_reproduce.json
python3 -I tools/multi-security-d1-pool/report_tables.py tools/multi-security-d1-pool/REPORT.template.md research/multi-security-d1-pool/REPORT.md
GPU_POLICY_PURPOSE=official-optimization npm run msd1 -- verify     # every seal re-hashed (242 ok)
# checksum manifests (from the repository root; CHECKSUMS.sha256 omits the living checkpoint RESEARCH_RECOVERY.md and bundle/)
S=research/multi-security-d1-pool; git ls-files --cached --others --exclude-standard -z $S | tr '\0' '\n' | grep -v -e "^$S/CHECKSUMS" -e "^$S/RESEARCH_RECOVERY.md$" -e "^$S/bundle/" | sort | tr '\n' '\0' | xargs -0 sha256sum > $S/CHECKSUMS.sha256
sha256sum -c --quiet $S/CHECKSUMS.sha256; grep -v '^#' $S/CHECKSUMS.external.sha256 | sha256sum -c --quiet
```

## Phase 6 — delivery

```bash
git push origin research/multi-security-d1-pool                     # unsandboxed (the sandbox has no DNS for github.com)
git ls-remote origin research/multi-security-d1-pool               # must equal HEAD
tools/multi-security-d1-pool/bundle.sh <empty scratch dir> $(git rev-parse HEAD)   # verified ZIP; then copy to research/multi-security-d1-pool/bundle/
```
