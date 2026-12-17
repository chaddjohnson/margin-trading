# MSD1-SD05 — verification

What was checked, how, and with which result. The campaign `msd1-sd05` writes the records named here; the
post-gate delivery record is `bundle/DELIVERY.md`. "Verified" means checked by code against sealed inputs, not
copied from prose.

## 1. Inputs and protocol

- `PROTOCOL.md` 1.0.0 `da42126fb1f53591…` and `RULES.json` 1.0.0 `c7c1163054f87450…` equal their freeze record
  (`freeze/protocol-freeze.json`, committed in `e9d82184` before any addition was computed).
- The nine pinned SD04 inputs each match their pin and SD04's sealed `CHECKSUMS.sha256`. The preflight stage checks
  this (`results/preflight.json`), and so does every program at load.
- The campaign manifest pins every input that defines the work on every stage: the protocol, rules, freeze record,
  the SD05 code and the four pre-written reports. A change between stages fails closed as integrity.

## 2. Independent verifier (`tools/multi-security-d1-pool/sd05/verify_independent.py`)

The verifier is separate code with no import of the selector's modules. It reads 988 raw SD04 files, each verified
against SD04's `CHECKSUMS.sha256` before it is read, rather than the selector's outputs. **59 of 59 checks pass**
(`results/verification.json`):

- **Frozen rules and constants (16):** protocol and rules hashes; universe, sizes, 1,023 subsets, B count and sizes,
  quotas 5/5/3/4/3, G4 split 2 + 2, 8 strict, 606 C24 selections, forbidden COPX, the risk caps, the top-20 bound,
  the DE+XBI diagnostic.
- **Raw records (13):**
  - the 1,023 subsets enumerated; every selection file (C19, C21, C23, C24) lists them;
  - 606 C24 selections, each in the C24 robust order;
  - round-A census ownership (462 records);
  - P2 qualification = ranking (2,446 tested, 895 ranked);
  - 1,023 chains;
  - raw files = sealed checksums;
  - SD04's overall rank and the robust/nominal positions recomputed from the raw census and P2 records.
- **Shortlist B (6):** parsed by the verifier's own parser from SD04 `NEXT.md`: 40 distinct canonical names, size
  labels, sizes, the 8 strict chains, chain completeness.
- **The freeze (16):**
  - no shortfall; reconstruction by its own rule engine and feasibility guard;
  - freeze content hash; reconstruction = freeze (ids, sets, slots, order);
  - 40 + 20 = 60, all distinct; B exact (membership and order);
  - quotas and G4 split; additions outside B; all 11 singles; all 8 strict chains;
  - sizes 1–5; canonical names; zero forbidden tickers; every addition eligible for its group;
  - source links and critical metrics checked against the raw records.
- **Registry and audit (4):** registry content hash; 1,023 rows with ranks and dispositions; an exclusion reason for
  every excluded subset; the 8 audit examples.
- **Continuous risk (4):**
  - risk content hash and freeze link;
  - recomputation over 204 chains: pass marked 22, principal 184, banked 2, all three 2; banked above $35,000: 184;
  - DE+XBI 54,510.86 vs 54,511 ± 1;
  - flat-start banked DD marked unavailable, never inferred.

| Record | Hash |
|---|---|
| Reconstruction (verifier) = freeze | `eb3a25c63012f2cc01ebfeec1c6f8987ec2547fd66098aeae7c67874cfd7b917` |
| Freeze content | `ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7` |
| Registry content | `384dacf238279f5d7233f4ab9f311eabe6761e072688806991e8e71da04f41f0` |
| Continuous risk content | `0fdc23ccfb32e39fb33960344062019e4526ff3a1ac87ee45478171b5eb3fcbd` |
| Raw files used by the verifier (988) | `822bdf1eb618c736e741c009f3d7feb483047bf8bf50c38fad65f49fa2395988` (hash of the path → sha256 map) |

The verifier refuses the synthetic fixture in production mode (`--expect production`). The rehearsal runs it with
`--expect rules`.

## 3. Determinism and tests

- **Determinism (`results/determinism.json`):** five permuted input orders (seeds 11, 23, 37, 41, 53) of the
  rankings, selections, chains and tested records give identical freeze, registry and risk hashes. Tie fixtures are in
  the unit tests.
- **Unit tests (`results/unit-tests.output.txt`):** 39 tests on synthetic fixtures (no market data):
  - selection order and ties; the feasibility guard (deferral and a demonstrated shortfall, exit 5); the G5 nearest
    median; Shortlist B parsing errors; reconciliation errors;
  - pins (changed rules or input → exit 4); disk refusal (77); continuous-risk derivations (tampered net → 4); the
    diagnostic;
  - the verifier (pass, production refusal, substituted set, hash tamper, raw checksum, independence);
  - the stage driver: ZIP verification rejects unlisted or altered members; rehearsal holds are refused in
    production; foreign staged changes are refused; the seal set; the data boundary.

## 4. Campaign stages (records written by `msd1-sd05`)

| Stage | Check | Record |
|---|---|---|
| preflight (+ boundary precondition) | branch, empty index, frozen protocol and rules, 9 pins, standard preflight PASS, reports present; inputs only under SD04 and no market-data reference in the code | `results/preflight.json`, `results/preflight.output.txt` |
| report | `TABLES.md` and CSVs regenerated; `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `NEXT.md` must quote this run's hashes and key figures | `results/report-check.json` |
| seal | sha256 sidecars of the four canonical files; `CHECKSUMS.sha256` over the study (bundle excluded); sealed records read-only; `results/seals.jsonl` | `CHECKSUMS.sha256` |
| storage | study size by directory, no file over 50 MiB, no forbidden type; disk admission at 100 GiB reserve / 120 GiB warning | `results/storage.json` (+ sidecar) |
| commit / push | only task paths staged; a plain push verified by `ls-remote` | `bundle/source-commit.json`, `bundle/push-evidence.json` |
| package | the ZIP built from the pushed commit; `SHA256SUMS` and `MANIFEST.tsv`; verified on a fresh extraction; the selection and risk analysis rerun from a second fresh extraction must give identical hashes (offline reproduction) | `bundle/package.json` |
| gate | every completed stage's outputs re-verified against its completion marker; deliverables present; ZIP verified; budget ledger closed at 0 / 0 | campaign `terminal.json`, summarized in `bundle/DELIVERY.md` |

## 5. Rehearsal (pre-launch integration checks; `rehearsal/`)

The rehearsal runs the same stage code and manifest builder on synthetic fixture repositories. It uses real systemd
user units, a local bare remote, a temporary campaign root, the unit prefix `mtcsdr` and a transient watchdog.

| Scenario | Demonstrates |
|---|---|
| R1 | ordinary completion at Gate SD05; one commit, pushed, remote = source commit; ZIP verified by the gate and on a fresh extraction, enclosing the checkpoint, both roadmaps, the reports and the code; `handoff mark-delivered` with the registered hash, refusal of a different hash |
| R2 | a worker SIGKILLed after its commit and after its ZIP: each retried once and recovered; no duplicate commit; the ZIP verified and reused, not rebuilt; earlier stages not rerun |
| R3 | a truncated trailing record read by the next stage: failed closed as integrity, not retried; nothing committed or published |
| R4 | a completed stage's output altered before the gate: the gate fails closed and names the file |
| R5 | storage refusal: disk admission exit 77, blocked as `resource`, never retried, nothing written |
| all | budget caps 0 / 0, nothing charged, no open reservation or incident; every usage report {0, 0}; strictly increasing milestones; no unit left |

The final run's matrix and per-campaign evidence (status, events, attempt outputs) are in `rehearsal/`. Earlier
runs and their findings RF1 and RF2 are kept there and described in `rehearsal/HISTORY.md`.

## 6. Data boundary

- **Inputs.** Only sealed SD04 research records are read: the 9 pinned inputs and, for the verifier, the C24 round
  records. Nothing under `data/`, no market-data or manual-evaluation tool, no network.
- **Enforcement.** The `boundary` precondition fails the campaign as `data-boundary` otherwise.
- **Scope of the work.** No strategy evaluation, CPU replay, GPU job, pilot, backtest or optimization. The ledger caps
  both evaluations and GPU-job seconds at 0, and nothing reserves.

## 7. Not verified or not available

- Host-restart recovery is simulated only (no reboot authorized). Off-host notification is not configured (not
  authorized).
- Flat-start continuous banked DD and banked DD through C19 and C21 are unavailable in SD04's records.
- The independent verifier's raw cross-check needs SD04's 988 C24 round records, which are at the source commit but
  not in the ZIP. The ZIP alone reproduces the freeze and the risk analysis.

## 8. Rerun

```bash
python3 -I -B tools/multi-security-d1-pool/sd05/tests/test_sd05.py -v
```

```bash
python3 -I -B tools/multi-security-d1-pool/sd05/sd05_select.py --repo . --out /tmp/sd05-check
```

```bash
python3 -I -B tools/multi-security-d1-pool/sd05/risk.py --repo . --freeze /tmp/sd05-check --out /tmp/sd05-check
```

```bash
python3 -I -B tools/multi-security-d1-pool/sd05/verify_independent.py --repo . --freeze /tmp/sd05-check --risk /tmp/sd05-check --out /tmp/sd05-check/verification.json --expect production
```
