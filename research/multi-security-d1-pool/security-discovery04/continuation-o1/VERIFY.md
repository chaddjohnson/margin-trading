# SD04 O1 continuation (AM3) — verification record

- **Final verification:** 2026-12-12, 20:00:46Z → 20:01:22Z (`date -u`; `evidence/am3/final/started.txt`,
  `finished.txt`). HEAD `e5261c6a` (AM3 freeze) plus the uncommitted continuation work: sealed timing and sizing records,
  ledger, tools, evidence. Logs are in `evidence/am3/final/*.log.txt`.
- **Scope:** targeted and data-safe. The unrestricted `npm test` was **not run**: it reads held-out data after 2024-12-31
  (brief §1).

## 1. Final checks

| check | result | log |
|---|---|---|
| SD04 tests (`GPU_POLICY_PURPOSE=diagnostic node --no-maglev … --test src/multi-security-d1-pool-sd04/tests/{am3,reporting,sd04}.test.ts`) | **57 tests, 18 suites: 57 pass, 0 fail** | `tests.log.txt` |
| §4.1 fixture tests (`tools/multi-security-d1-pool/sd04/tests/replay_core.test.ts`) | **32 tests, 7 suites: 32 pass, 0 fail** | `tools-tests.log.txt` |
| Merge-gate policy test (`node --no-maglev … --test src/gpu-backend/tests/policy.test.ts`, as `npm test` runs it) | **11/11 pass** | `policy.log.txt` |
| TypeScript, repository config (`npx tsc --noEmit -p tsconfig.json`) | **0 errors** | `tsc.log.txt` |
| TypeScript, `tools/multi-security-d1-pool/sd04/*.ts` (a temporary config extending `tsconfig.json`) | **0 errors** | `tsc-tools.log.txt` |
| ESLint (`src/multi-security-d1-pool-sd04`, `tools/multi-security-d1-pool/sd04`) | **0 problems** | `eslint.log.txt` |
| Study preflight (`npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery04`) | **PASS** (standard 5.0.0, scope continuation; acceptance ACCEPTED `3bdfc8bd…` on `GPU-ae5f222c…`) | `preflight.log.txt` |
| GPU acceptance (`tools/gpu-backend/verify-acceptance.sh`) | **VERIFIED** (Phase 14 record, pinned groups, binary gb14 sha256) | `verify-acceptance.log.txt` |
| Entrypoint audit (`src/gpu-backend/entrypoints.ts`) | `[]` | `entrypoints.log.txt` |
| `seal-protect --check` | 1,727 sealed files, 1,673 protected, **0 content differences**, 0 restored | `seal-protect.log.txt` |
| SD04 seals (`SD4 verify`) | **16/16** (9 original + A2 + AM3 freeze + 4 timing + sizing-AM3) | `sd04-verify.log.txt` |
| Independent seal check (sha256 and mode) | SD03 **458/458**, SD04 **16/16**, every file 0444 | `seals-independent.log.txt` |
| Code digest (import closure of `main.ts`, 200 files) | `600c3579…` = code amendment A2's `to`; no closure change after A2 | `code-digest.log.txt` |
| Original handoff ZIP | `118d7e13fbbc79cf…`, 766,833 bytes: **unchanged** | `original-zip.log.txt` |
| Original `CHECKSUMS.sha256` (original delivery manifest) | 49/54 equal; 5 differ by design, each preserving its original bytes (see §2) | `original-checksums.log.txt` |
| Earlier studies (A02–A04D, SD01–SD03) | unchanged since `cde42143` (empty diff, clean working tree) | `earlier-studies.log.txt` |
| Ledger (`SD4 status`) | 23 sessions, all paired, 0 superseded; 144,491 requested; 0.1645 GPU-job h; sizing STOP | `sd04-status.log.txt` |
| Data boundary | 17 continuation openings (32 in total), 41 symbol-door prefixes, 0 after the door end (New York date) | `../DATA_BOUNDARY_AUDIT.md` |
| Running jobs | none: no `sd04*` unit, no SD04 process; `msd1.slice` idle | `running.log.txt` |
| Free disk | 234 GiB on `/` (reserve 100 GiB, warning 120 GiB) | `df.log.txt` |

## 2. The five files that differ from the original delivery manifest

These logs are append-only by design. For each one, the version committed at the original handoff (`cde42143`) is an
**exact byte prefix** of the current file; the original bytes are preserved and only new rows follow.

| file | original bytes | prefix equal | now bytes | why |
|---|---:|---|---:|---|
| `results/doors.jsonl` | 4,291 | yes | 8,989 | 17 door openings (timing pilot + §4.1 fixture) |
| `results/ledger.jsonl` | 2,088 | yes | 8,486 | 16 timing jobs (start/end rows) |
| `results/seals.jsonl` | 2,182 | yes | 3,896 | 7 new seals |
| `storage/JOB_ACTIONS.jsonl` | 7,221 | yes | 26,182 | 16 timing archives compressed |
| `AMENDMENTS.md` | 5,258 | no (see note) | 10,324 | AM3 + its as-run disclosures |

**Note on AMENDMENTS.md.** Only its living `**Head:**` pointer line changed (AM2 → AM3). The AM1 and AM2 sections are
byte-identical, and AM3 is appended. The version recorded by the AM3 freeze (`sha256AtFreeze 86fe8f50…`, 8,660 bytes) is
an exact prefix of the current file, which adds only the "AM3 as-run" disclosures.

## 3. New sealed records (all 0444, in `results/seals.jsonl`)

| record | sha256 | commit |
|---|---|---|
| `results/amendments/A2.json` (code `c75e7e0d…` → `600c3579…`) | `d1e2a6179be8d5d1e561534ee04c5ea83b31bb3b20f4fdad783dd4b2d0b538a2` | `5527e874` |
| `results/protocol-freeze-AM3.json` | `72b10227b259116d9dbd5fddb34c0143942aa527b81055a706c6457c6f206758` | `e5261c6a` |
| `results/pilot-am3/timing-D19.json` | `15c3744f79e12876b1bd0c6452f6154807db4890da97738e38c8e1276cdd608a` | this delivery |
| `results/pilot-am3/timing-D21.json` | `a3351b29fee64701f13c80de459b6efe61bd44e1dac08d02e69b74a2bda35731` | this delivery |
| `results/pilot-am3/timing-D23.json` | `742334df4e416185c601b35fe5ff01d50453ef5fca767d76c02603f82ac4599e` | this delivery |
| `results/pilot-am3/timing-D24.json` | `d49c3c5fc739b5731e81e17711cbfb03e2a548cedb221d880dd15ef53ffe7119` | this delivery |
| `results/plan/sizing-AM3.json` (decision **STOP**) | `a44d74f4ec20bf05487c30ac5f5448368d4eb8e4cf5b43ef7745230eb8118c42` | this delivery |

The sizing is reproduced independently: `tools/multi-security-d1-pool/sd04/sizing_check.py` gives **69/69** figures equal
(`evidence/am3/sizing-independent.json`).

## 4. Official sessions (attestations `research/multi-security-d1-pool/results/gpu-attestations/sd04-am3t-*`)

All 16 timing sessions passed the official gate:

- purpose `official-optimization`;
- Node v24.21.0 with Maglev disabled;
- acceptance ACCEPTED (Phase 14, `76ff80fd…`);
- smoke kernel and the 28-item parity mini-set on the session's own dataset;
- binary gb14 `3bdfc8bd…`, device `GPU-ae5f222c…`, host path parallel.

The chain log reports "CPU-scored 0" for every job.

## 5. What could not be verified, and why

- **Campaign checks.** Round records, selections, reprojections at cutoff boundaries, per-fold replays and chains belong
  to stages that did not run (sizing STOP). The `round` command refuses to start on a STOP record (`readSizing`).
- **Envelope reconciliation on real GPU slice rows.** The pilot's slice rows carry no envelope; the reconciliation is
  verified on synthetic fixtures only (`replay_core.test.ts`).
- **Campaign tooling.** The durable campaign controller and the analysis/export/ranking tools were not built (stop
  before need), so their failure, resume and stop tests do not exist.
- **The unrestricted `npm test`** was not run (held-out data).
