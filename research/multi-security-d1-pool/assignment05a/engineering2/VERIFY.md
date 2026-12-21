# MSD1-A05A offline continuation — verification commands

Run every command from the repository root, or from the root of the extracted handoff, with
`TMPDIR=<a scratch directory>` and `GPU_POLICY_PURPOSE=parity-test`. Every evaluating Node process runs with `--no-maglev`. Nothing below reads market data, opens a GPU or dispatches work.

The campaign's verify stage (`tools/multi-security-d1-pool/a05a/eng2/eng2_stage.py verify`) runs all of them and records the outcome in `verify/eng2-verify.json`.

| What | Command | Expected |
|---|---|---|
| Recursive pins | `python3 -I -B tools/multi-security-d1-pool/a05a/pins.py check --root . research/multi-security-d1-pool/assignment05a/engineering2/integrity/PINS.v3.json` (also PILOT_SPEC.v3, EA_PROPOSAL.v2, DECISIONS.v3) | `"stale": []` |
| Plan | `python3 -I -B tools/multi-security-d1-pool/a05a/plan.py --repo . --out OUT` | `plan.json`, `job-matrix.json` byte-identical |
| Pilot v3 and forecast v3 | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/pilot_spec_v3.py --out OUT` | the 5 files in `pilot/` byte-identical |
| EA proposal v2 | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/ea_proposal_v2.py --out OUT` | the 3 files in `acceptance/` byte-identical |
| Matrix twin | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/matrix_json_v2.py research/…/engineering2/MATRIX.md OUT.json` | equal to `MATRIX.json` |
| Integrity successor | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/integrity_v3.py --repo .` (writes in place) | `newAllCurrent: true`; no diff |
| Parity branch | `python3 -I -B tools/multi-security-d1-pool/a05a/parity_v2.py --repo . --base 5e13b610 --out P.json` (and `--base b05367f0`) | `neither §2 nor §2a` |
| Acceptance record | `bash tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 76ff80fddfc83c39a559ac3cf1f75b415fbac48382048566c96884ede7521e87` | `VERIFIED` (binary skipped in a data-less tree) |
| A05A Python suite | `python3 -I -B -m unittest discover -s tools/multi-security-d1-pool/a05a/tests` | 112 OK |
| A05A TypeScript | `node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a05a/tests/*.test.ts` | 50 pass |
| Policy merge gate | `node --no-maglev --experimental-transform-types --test src/gpu-backend/tests/policy.test.ts` | 11 pass |
| Types | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` | 0 errors |
| Campaign tool (incl. HG-2, §3D races) | `python3 -I -B -m unittest discover -s tools/campaign/tests` | 264 OK, 2 opt-in skips |
| Storage helpers | `python3 -I -B -m unittest discover -s tools/storage -p 'test_*.py'` | 40 OK |
| Review-1 regressions | `python3 -I -B tools/multi-security-d1-pool/a05a/regressions/review_regressions.py --adapter tools/multi-security-d1-pool/a05a/regressions/adapter_v3.py --root . --out R1.json` | 39/39 |
| Review-2 regressions | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/review2_regressions.py --tree . --label final --out R2.json` | 43/43 |
| Miniature EA (fixtures) | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/ea_mini.py --work W --out EA.json --points 150,250,200` | 48/48, `simulated: true`, actual spend 0 |
| Accounting | `python3 -I -B tools/multi-security-d1-pool/a05a/eng2/accounting.py --ea EA_WORK --chain CHAIN_WORK --regressions R2.json --matrix research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json --out DIR`. EA_WORK is the `--work` of ea_mini; CHAIN_WORK is the work root of `eng2/fixture_chain.py` | PASS |
| Host tests (Apollo, disposable units only) | `python3 -I -B tools/campaign/acceptance/run_acceptance.py --evidence DIR`; `rf1_regression.py --evidence DIR`; `hostguard_scenario.py --evidence DIR` | see `hostguard/HOST_TESTS.md` |

## From a fresh extraction of the handoff ZIP

Extract with `unzip`, which restores the recorded modes. The ZIP records 0444 for sealed files, and the seed importer refuses a writable seal. Python's `zipfile.extractall` drops modes; the package stage restores them itself. Every command above runs inside the extracted tree after `npm ci`. There are three exceptions, which need the full checkout at the source commit and were verified there by the verify stage:

- the policy merge gate, which checks the GPU acceptance record against git and the whole tree;
- `tsc` over the whole `tsconfig`;
- the exit-6 assertion of `test_official_backend_refused_without_authority`. Without git, the official job is refused earlier, by the optimization-standard preflight (exit 3). It is refused either way, and the package stage accepts exactly that one failure.

## Recorded results

- `verify/eng2-verify.json`: written by the campaign's verify stage at the source commit.
- Regressions: `regressions/review1-adapter_v3-final.json` (39/39) and `regressions/review1-adapter_v2-final.json` (38/39, Q02, superseded record), plus `regressions/review2-final-62eb731aa.json`. The final review-2 rerun is in the verify record.
- EA mini: `ea-mini/ea-mini-final-427c6f61f.json` (48/48).
- Host tests: `hostguard/evidence/pass1-unrepaired/`, `pass2-repaired/` and `pass2b-s08-after-T3/`.
