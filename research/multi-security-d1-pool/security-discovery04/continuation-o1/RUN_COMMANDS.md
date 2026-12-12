# SD04 O1 continuation (AM3) — RUN COMMANDS

Working directory: the repository root (`margin-trading`), branch `research/multi-security-d1-pool`. Node 24.21.0
(`.node-version`), always `node --no-maglev`. Official commands start through `src/gpu-backend/officialRunner.ts`
(`openOfficialGpuSession`; attested GPU; no CPU fallback). CPU work runs only under `GPU_POLICY_PURPOSE=diagnostic`. Times
are UTC. The original SD04 commands are in `../RUN_COMMANDS.md`.

The official entry point used below:

```bash
SD4() { GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/security-discovery04 src/multi-security-d1-pool-sd04/main.ts "$@"; }
```

| step | command | where / when | result |
|---|---|---|---|
| Code amendment A2 | `SD4 code-amendment --id A2 --why "<the text recorded in results/amendments/A2.json>"` | interactive, after commit `24b7de00` | `results/amendments/A2.json` sealed; code `c75e7e0d…` → `600c3579…`; commit `5527e874` |
| AM3 freeze | `SD4 freeze-am3` | interactive | `results/protocol-freeze-AM3.json` `72b10227…`; commit `e5261c6a` |
| Timing pilot + sizing | `tools/multi-security-d1-pool/launch.sh sd04-am3-timing <abs repo>/research/multi-security-d1-pool/security-discovery04/logs/am3-timing-chain.log -- /bin/bash tools/multi-security-d1-pool/sd04/timing_chain.sh` (runs `SD4 pilot-am3 timing --door D19/D21/D23/D24`, then `SD4 size-am3`; fail-fast; sealed steps skipped) | unit `sd04-am3-timing.service` in `msd1.slice` (MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0), 19:40:27Z → 19:48:20Z | 4 timing records + `results/plan/sizing-AM3.json` (**STOP**) sealed; status `logs/am3-timing-status.jsonl` (copy in `evidence/am3/`) |
| Independent recomputation | `python3 -I tools/multi-security-d1-pool/sd04/sizing_check.py research/multi-security-d1-pool/security-discovery04 --out research/multi-security-d1-pool/security-discovery04/evidence/am3/sizing-independent.json` | interactive, no evaluation | 69/69 equal; alternatives A1–A6 |
| §4.1 fixture tests | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test tools/multi-security-d1-pool/sd04/tests/replay_core.test.ts` | interactive, synthetic | 32/32 |
| §4.1 real-data fixture | `GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/replay.ts fixture` | interactive, CPU, D24 (≤ 2024-12-31) | `evidence/am3/replay-fixture.json` OK (6 engine runs) |
| Archive compression | `PATH=<node 24 bin>:$PATH python3 -I tools/multi-security-d1-pool/sd04/jobzstd_sd04.py compress --repo $PWD --prefix sd04-am3t --actions research/multi-security-d1-pool/security-discovery04/storage/JOB_ACTIONS.jsonl --scratch $PWD/.cache/msd1-sd04-restore` | interactive | 16 archives zstd, verified, restore-tested |
| Tables | `python3 -I tools/multi-security-d1-pool/sd04/am3_tables.py research/multi-security-d1-pool/security-discovery04 > research/multi-security-d1-pool/security-discovery04/continuation-o1/TABLES.md` | interactive | TABLES.md |
| Handoff ZIP | `tools/multi-security-d1-pool/sd04/bundle_sd04_o1.sh <empty scratch dir> <commit>`, then copy the ZIP into `bundle/` | interactive | see VERIFY.md |

## Commands a continuation would use (NOT run: blocked by the STOP)

```bash
SD4 reproject --cutoff C19
```

```bash
SD4 round --cutoff C19 --round A --resume --drop-datasets
```

`round` refuses to start without a committed GO sizing record (`readSizing`: `sizing-AM3.json` is STOP), so these commands
fail closed today. The replay commands (`replay.ts replay --fold F`, `replay-all --fold F --workers n`, `chains`) need sealed
round-A records of the next cutoff, which do not exist.
