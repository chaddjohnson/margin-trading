# MSD1-A05A preparation — how to verify

Every command runs from the repository root on the study branch, or from the root of the extracted handoff ZIP
(`multi-security-d1-pool-a05a-preparation-handoff/`) where noted. None reads market data or evaluates a strategy.

## 1. The handoff ZIP

```bash
python3 -I -B -c "import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" multi-security-d1-pool-a05a-preparation-handoff.zip
```

Compare with the SHA-256 in the final message and in `../bundle/DELIVERY.md`. Inside the extracted tree:

```bash
sha256sum -c SHA256SUMS
```

`MANIFEST.tsv` lists path, bytes and sha256 of every file; `IDENTITY.txt` names the source commit, which equals the
remote branch at packaging (`../bundle/prep-push-evidence.json`).

## 2. Offline reproduction (from the extracted ZIP or the repository)

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/plan.py --repo . --out /tmp/a05a-plan-check
```

`plan.json`, `job-matrix.json`, `job-matrix.csv` and `projections-60.csv` must equal `preparation/plan/` byte for byte.

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/plan.py --self-test
```

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/runner.py self-test
```

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/selection.py
```

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/risk_reconstruct.py --self-test --out /tmp/a05a-risk-selftest
```

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/verify_integration.py --self-test --out /tmp/a05a-vi-selftest.json
```

The risk reconstruction itself (`risk_reconstruct.py --repo . --out DIR`) needs the SD04 replay records, which are not
in the ZIP; on the branch it reproduces `evidence/risk/continuous-risk-reconstruction.json`.

## 3. Refusals (nothing can run real work)

```bash
python3 -I -B tools/multi-security-d1-pool/a05a/runner.py run --jobs research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json --results /tmp/a05a-never --backend official --phase pilot
```

Expected: exit 5, "not implemented", nothing written. The same with `--backend synthetic` and no approval: exit 5.

## 4. Recorded evidence (repository)

| Evidence | Path (under `preparation/evidence/`) | Expected |
|---|---|---|
| Campaign tool unit tests (final tool) | `tool/unit/unittest.output.txt` | 240 tests OK (2 skipped) |
| Storage unit tests | `tool/unit/storage-unittest.output.txt` | 40 tests OK |
| Full acceptance matrix (final tool, incl. s31 RF1 and s32 host guard) | `tool/acceptance/acceptance-matrix.json` | every scenario PASS, no unit left |
| RF1 regression (final tool) | `tool/rf1/rf1-matrix.json` | PASS |
| Host guard scenario (agent runs) | `tool/s32-agent/` | run 2 16/16 (run 1 15/16: its own final unit check raced) |
| Runner E2E fault matrix (synthetic backend) | `runner/e2e/e2e-matrix.json` | PASS |
| Integration verifier (final tree) | `integration/verify-integration.final.json.gz` (uncompressed hash in `integration/uncompressed.sha256`) | 13/13 PASS |
| Watchdog upgrade C2 | `c2/c2-*.json` | every step ok |
| Preparation campaign verification | `../verify/prep-verify.json` | PASS |

## 5. Campaign record

```bash
python3 tools/campaign/campaign.py status msd1-a05a-prep
```

Expected: complete at Gate A05A-PREP, ledger 0 / 0, no unit running, handoff delivered.

```bash
python3 tools/campaign/campaign.py budget show msd1-a05a-prep
```
