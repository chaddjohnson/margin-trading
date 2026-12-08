# MSD1-SD01 — run commands (working directory: the repository root `/home/chad/projects/margin-trading`)

Every command is deterministic and non-official. Node runs with `--no-maglev` and `GPU_POLICY_PURPOSE=diagnostic`; Python
with `-I -B` (isolated, no bytecode). No command reads a row after 2024-12-31 (doors only). Never run the repository-wide
`npm test` or the all-studies preflight for SD01 (they read data past the boundary).

## 1. Before the freeze (done once; the freeze refuses a second run)

```bash
# metadata-only inventory and the door manifest
python3 -I -B tools/multi-security-d1-pool/sd01/build_inputs.py $PWD
# tests (synthetic only)
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test tools/multi-security-d1-pool/sd01/tests/doors.test.ts
python3 -I -B -m unittest discover -s tools/multi-security-d1-pool/sd01 -p 'test_*.py'
# adoption (readAt = first clock reading after the full read of the standard) and the study preflight
python3 -I -B tools/multi-security-d1-pool/sd01/write_adoption.py $PWD 2026-12-08T21:20:52Z <adoptedAt>
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types src/research-standard/main.ts --study research/multi-security-d1-pool/security-discovery01
# storage plan
python3 -I -B tools/storage/storage_preflight.py plan research/multi-security-d1-pool/security-discovery01/storage/estimate.json --out research/multi-security-d1-pool/security-discovery01/storage/plan.json
# the sealed freeze (then commit)
python3 -I -B tools/multi-security-d1-pool/sd01/freeze.py $PWD "<tests note>"
```

## 2. Extraction and analysis (deterministic, idempotent)

```bash
# pilot, then all 67 doors (writes cache/daily/<SYM>.csv [git-ignored], results/data/extract/, appends results/data/doors.jsonl)
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd01/extract.ts $PWD AGG,DBC,DE
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/sd01/extract.ts $PWD
# the five frozen configurations, quality, liquidity, complementarity, scores (results/)
python3 -I -B tools/multi-security-d1-pool/sd01/run.py analyze $PWD
# checks
python3 -I -B tools/multi-security-d1-pool/sd01/run.py causality $PWD
python3 -I -B tools/multi-security-d1-pool/sd01/run.py determinism $PWD research/multi-security-d1-pool/security-discovery01/cache/determinism
```

## 3. Presentation (post-freeze tools; never change a metric)

```bash
python3 -I -B tools/multi-security-d1-pool/sd01/report.py $PWD    # RANKINGS.md, results/analysis/, results/pools/
python3 -I -B tools/multi-security-d1-pool/sd01/charts.py $PWD    # charts/*.svg, charts/INDEX.md
python3 -I -B tools/multi-security-d1-pool/sd01/manifest.py $PWD  # MANIFEST.json, CHECKSUMS.sha256
python3 -I -B tools/multi-security-d1-pool/sd01/final_checks.py $PWD   # evidence/final/final-checks.json
```

## 4. Handoff

```bash
git push origin research/multi-security-d1-pool        # outside the sandbox (no DNS inside it)
tools/multi-security-d1-pool/sd01/bundle.sh <empty scratch dir> <commit>
```

## 5. Reproducing from a fresh checkout

Check out the study commit; the door files must exist (61 Study 9 projections under `data/vintages/study9-train-2024/`,
A01's `research/multi-security-d1-pool/cache/doors/{DE,DIS,ITB}-D24.csv`, and the MSFT/QQQ/TSLA studies' `cache/doors/*-D24.csv`)
or be rebuilt as the first `bytes` bytes of `data/<SYM>/data.csv` (`inputs/DOORS.json`; e.g. `head -c <bytes> data/<SYM>/data.csv`
then `sha256sum` = the pin); then run §2 and §3. Outputs are byte-identical (`results/checks/determinism.json`).
