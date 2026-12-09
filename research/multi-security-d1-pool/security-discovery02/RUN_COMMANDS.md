# MSD1-SD02 — run commands (exact; from the repository root; Python stdlib only, `python3 -I -B`)

Every Node process runs with `--no-maglev` and `GPU_POLICY_PURPOSE=diagnostic`. Alpaca credentials come from the
git-ignored `.env` and are sourced only inside acquisition commands (`set -a; . ./.env; set +a`); they are never
printed, logged or committed. No command writes to `data/<SYM>/data.csv` or any canonical file.

## 0. Start checks

```bash
sha256sum research/multi-security-d1-pool/security-discovery01/bundle/multi-security-d1-pool-sd01-handoff.zip
sha256sum -c --quiet research/multi-security-d1-pool/security-discovery01/CHECKSUMS.sha256
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase5/seal-protect.ts --check
# (AM1: SD01's final_checks.py rewrites an SD01 evidence file; use sha256sum -c instead)
```

## 1. Freeze 1 (protocol, code, universe, rules)

```bash
python3 -I -B tools/multi-security-d1-pool/sd02/universe.py $PWD
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
  tools/multi-security-d1-pool/sd02/extract.ts calendar $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/test_sd02.py -v                       # 31 tests
python3 -I -B tools/multi-security-d1-pool/sd02/bridge.py gate $PWD research/multi-security-d1-pool/security-discovery02/cache/scratch/bridge-sd01-rerun
python3 -I -B tools/storage/storage_preflight.py plan research/multi-security-d1-pool/security-discovery02/storage/estimate.json \
  --out research/multi-security-d1-pool/security-discovery02/storage/plan.json
python3 -I -B tools/multi-security-d1-pool/sd02/write_adoption.py $PWD 2026-12-09T12:02:06Z <adoptedAt>
npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery02
python3 -I -B tools/multi-security-d1-pool/sd02/freeze.py protocol $PWD "<tests note>"      # refuses to overwrite
```

## 2. Acquisition and freeze 2 (data manifest)

```bash
python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py session $PWD                        # snapshot session
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
  tools/multi-security-d1-pool/sd02/extract.ts pin $PWD <70 minute-local symbols, comma-separated>   # read-only snapshot pins
set -a; . ./.env; set +a; python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py tails $PWD    # scripts/download.sh per symbol
set -a; . ./.env; set +a; python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py daily $PWD    # 1Day raw + split
python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py manifest $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/freeze.py data $PWD "<note>"
```

## 3. Extraction, comparability, analysis

```bash
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
  --max-old-space-size=12288 tools/multi-security-d1-pool/sd02/extract.ts extract $PWD          # 70 daily tables (209 s)
python3 -I -B tools/multi-security-d1-pool/sd02/daily.py build $PWD                             # 38 daily tables
python3 -I -B tools/multi-security-d1-pool/sd02/daily.py overlap $PWD                           # comparability rule
python3 -I -B tools/multi-security-d1-pool/sd02/run.py analyze $PWD --symbols AGG,DE,AAPL \
  --out research/multi-security-d1-pool/security-discovery02/cache/scratch/pilot                 # pilot
python3 -I -B tools/multi-security-d1-pool/sd02/run.py analyze $PWD                             # full (124 s)
python3 -I -B tools/multi-security-d1-pool/sd02/run.py bridge $PWD                              # B0–B4 decomposition
python3 -I -B tools/multi-security-d1-pool/sd02/run.py causality $PWD                           # prefixes + mutation
python3 -I -B tools/multi-security-d1-pool/sd02/run.py minuteplan $PWD
set -a; . ./.env; set +a; python3 -I -B tools/multi-security-d1-pool/sd02/acquire.py minute $PWD   # 1,580 first-hour windows
python3 -I -B tools/multi-security-d1-pool/sd02/run.py minutecheck $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/run.py candidates $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/run.py determinism $PWD research/multi-security-d1-pool/security-discovery02/cache/scratch/determinism
python3 -I -B tools/multi-security-d1-pool/sd02/planning.py $PWD
# AM3 (exploratory; vendor split evidence for QUAL/MTUM, 4 daily requests, then the re-analysis)
for s in QUAL MTUM; do for a in raw split; do python3 -I -B tools/multi-security-d1-pool/sd02/alpaca.py daily $s 2016-01-01 2026-12-08 $a \
  research/multi-security-d1-pool/security-discovery02/cache/data/v20261209/exploratory/$s-$a.json \
  research/multi-security-d1-pool/security-discovery02/results/data/requests.jsonl; done; done
python3 -I -B tools/multi-security-d1-pool/sd02/exploratory.py $PWD
```

## 4. Presentation, verification, delivery

```bash
python3 -I -B tools/multi-security-d1-pool/sd02/report.py tables $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/report.py assemble $PWD                         # REPORT/RANKINGS/CANDIDATES from report-src
python3 -I -B tools/multi-security-d1-pool/sd02/charts.py $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/final_checks.py $PWD
python3 -I -B tools/multi-security-d1-pool/sd02/manifest.py $PWD                               # MANIFEST.json + CHECKSUMS.sha256
sha256sum -c research/multi-security-d1-pool/security-discovery02/CHECKSUMS.sha256
tools/multi-security-d1-pool/sd02/bundle.sh                                                      # handoff ZIP + fresh-extraction checks
```

Re-verify at any time: `sha256sum -c research/multi-security-d1-pool/security-discovery02/CHECKSUMS.sha256`;
`python3 -I -B tools/multi-security-d1-pool/sd02/final_checks.py $PWD` (writes only into security-discovery02).
Reproduce the analysis byte for byte: rebuild `cache/daily` from the frozen manifest (section 3, first three commands;
the discovery vintage files are listed with sha256 in `inputs/DATA_MANIFEST.json`), then `run.py determinism`.
