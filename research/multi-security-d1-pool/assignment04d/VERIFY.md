# MSD1-A04D — verification (every executed check: expected / actual)

Branch `research/multi-security-d1-pool` (start `51248a0e`; `main` `808c4690` at the start, `1081c4d4` after the
integration). Evidence: `evidence/` (start, integration, pilot-check-attempt-1, pilot-check-am1, runlogs, final) and
`docs/integrations/2026-12-07-d1-cap-cooldown/` (engineering). Times UTC. The machine-readable final checks:
`evidence/final/final-checks.json` (`python3 -I tools/multi-security-d1-pool/a04d/final_checks.py $PWD`).

## 1. Brief, standard, preflight, freeze

| Check | Expected | Actual |
|---|---|---|
| Brief read in full | whole file incl. its final section | 92 lines + a final line without newline, 26,127 bytes, sha256 `b82dc63e…`, ends "**Stop after A04D handoff.**" (`brief/BRIEF.md`) |
| Standard | current version read | 5.0.0 `68487de7…` (= registry), read 2026-12-07T16:45:25Z; adoption `STANDARD_ADOPTION.json` `03169996…` (scope continuation), adopted 2026-12-08T03:01:23Z |
| Feature contract | frozen before implementation | `FEATURE_CONTRACT.md` `b07dbc5c…`, committed and pushed in `d59c8e34` before any implementation |
| Study preflight (A04D only; never the all-studies preflight) | PASS | **PASS** before the freeze and at the end (`evidence/final/study-preflight.txt`) |
| Freeze | sealed and committed before the first official A04D evaluation | `results/protocol-freeze.json` `03fbcd51…` (commit `31b8ac59`), protocol `acbadda2…`, code digest `a6656b46…`, 283 jobs, upper bound 1,543,940 |
| Freeze inputs at the end | unchanged | protocol, adoption, contract and brief sha256 equal the freeze record at the end (recomputed); every official run passed the freeze guard (code digest = AM1's sealed `e3c9b70b…`) |

## 2. Engineering acceptance and integration

| Check | Expected | Actual |
|---|---|---|
| GPU Phase 14 record | ACCEPTED, all gates | **ACCEPTED** 2026-12-08T02:39:11Z, 92 / 92 gates, 87 evidence files, one campaign attempt (`docs/integrations/…/REPORT.md` §4) |
| Record = pin | equal | `config/gpu-backend/acceptance.json` sha256 `76ff80fd…` = `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json` |
| `verify-acceptance.sh` at the end (study branch) | VERIFIED | **VERIFIED** (`evidence/final/verify-acceptance.txt`; binary gb14 `3bdfc8bd…`, device `GPU-ae5f222c…`) |
| Merged `main` | verified, pushed fast-forward | `9b97ae1b` verified (`--rebuild --device` VERIFIED, record-in-force 122/122, live gates, preflight PASS), pushed; evidence `1081c4d4` = `origin/main` |
| Study branch merge | clean; sealed files unchanged | `d607926e` clean; seal-protect: 3 modes restored (content-verified), 0 content differences; record VERIFIED (`evidence/integration/`) |
| Repository suite | no unexpected failure | sandboxed: 2,063 tests, 1,973 pass, 16 fail (predeclared data-bounded files + one pre-existing environment test), 0 unexpected — **not a full-suite pass** (never run outside the training-only sandbox in this task) |

## 3. Pilot and identity

| Check | Expected | Actual |
|---|---|---|
| Pilot check attempt 1 | 14 gates | **FAIL 13/14** (`results/P0/pilot-check.json` `408b7a5c…`): `foldAnchorsPresent` required a wrong constant (3); preserved, committed `1324b0f7` |
| Pilot check AM1 | 14 gates, stricter fold-anchor count (F19 0; every sliced fold job 1 + 4 anchors) | **PASS 14/14** (`results/P0/pilot-check-AM1.json` `42e86524…`, commit `5957b469`) |
| A = A03, B = A04 (every row, every A and B arm) | identical | identical (each S1 job fails closed otherwise; 56 / 56 sealed) |
| Fold anchors (A03 S5-CH, A04 S2-CH) | identical, 5 per sliced fold job | identical in all 168 sliced fold jobs (fail closed); census in `evidence/pilot-check-attempt-1/fold-anchor-census.json` for the pilot pools |
| Determinism (stop / unit SIGKILL / server SIGKILL, each resumed) | rows identical to the GDX+VGT S1 record; each interruption in the event log | identical; interrupted as planned (the stop step exits 1 by design) |
| Cooldown rule on every C arm's lots | no same-book funded entry inside a window | **0 violations**; the minimum same-book gap equals N at every duration |

## 4. Official runs and budget

| Check | Expected | Actual |
|---|---|---|
| Jobs | 56 S1, 3 P0-DET, 4 × 56 folds, ≤ 8 S1-SEL | 56, 3, 224, 8 sealed (`status`); 0 failed |
| Attestations | official purpose, record `76ff80fd…`, gb14, the RTX 5090, parity identical | 294 / 294 (291 jobs + 3 resumed attempts); 0 parity not identical; 0 failed checks; every sealed record's attestation present |
| CPU-scored / capacity retries / UUID mismatches | 0 | 0 / 0 / 0 |
| Ledger | ≤ 2,000,000 | **1,543,973** (requested 1,535,534, parity 8,148, smoke 291) |
| Receipts reconciliation | every batch receipt accounted | 1,535,936 receipted items = ledger fresh 1,530,890 + 4,644 items read back as archive hits + 402 recomputed after the unit kill; + 87 gate items of resumed attempts → **1,544,462**; 256 in flight at the server kill (never completed) |
| Planned upper bound | 1,543,940 | exceeded by 33 (S1-SEL reserve formula; disclosed AM2) |
| CPU diagnostic | ≤ 5,000 replays; every replay reconciled | 1,882 (traces 400, chains 1,482); 0 mismatches |
| Seals | every line verifies; read-only | **354 / 354** (`main.ts verify`; `final_checks.py`: 354 read-only, 0 differing) |

## 5. Data boundary (sealed-data access audit)

| Check | Expected | Actual |
|---|---|---|
| Door log (`results/doors.jsonl`) | D19/D21/D23/D24 only; 2–5 eligible symbols; never COPX; last ≤ 2024-12-31 | **1,832 openings, all compliant** (D19 56, D21 550, D23 550, D24 676; 1,538 non-official diagnostic); COPX 0; FULL/validation 0; `lastAfterDevelopment` 0 |
| Latest row read | ≤ the 2024-12-31 New York session | `2025-01-01T00:56Z` = 2024-12-31 19:56 New York (the last after-hours minute of the development window, inside D24's verified prefix) |
| Canonical files, all-studies preflight | not read / not run | not read; not run |
| Unexpected access | recorded if any | none (`results/data-access-disclosures.jsonl` never created) |

## 6. Tests, types, lint, storage, seals (end of the study)

| Check | Expected | Actual |
|---|---|---|
| A04D tests + policy merge gate | pass | **22 / 22** (11 + 11; `evidence/final/tests.txt`) |
| tsc (`src/**/*.ts`, and `src` + `tools/multi-security-d1-pool/a04d/*.ts`) | 0 errors | **0 / 0** (`evidence/final/tsc.txt`) |
| eslint (A04D code and tools) | 0 errors | 0 errors, 98 Prettier warnings in frozen code (not reformatted) |
| seal-protect `--check` (top-level study manifests) | exit 0, 0 differences | exit 0; 1,673 protected, 0 content differences (absent 11, untracked 43 = the counts at the start). A04D's own seal log is checked by §4 |
| Archives | compressed at close, verified | 291 / 291 zstd (restore-tested per batch), 0 uncompressed left |
| Storage monitor | never below the 120 GiB warning | lowest 254.72 GiB in the study (191.6 GiB during the Phase 14 campaign) |

## 7. Reproduce

`RUN_COMMANDS.md` (every command with its purpose and working directory). `analyze.ts` and `trade_traces.py` were rerun
from the sealed records and reproduced `analysis/` byte-for-byte (`diff -rq`: identical); `ledger_summary.py` also records
the current free space, and `seed_list.ts` is deterministic. The official stages are sealed and must not be rerun.
