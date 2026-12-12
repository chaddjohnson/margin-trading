# MSD1-SD04 — Run commands

Working directory: the repository root. Every command that evaluates runs as `node --no-maglev`. Official commands start
through the official wrapper:

```bash
GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts research/multi-security-d1-pool/security-discovery04 src/multi-security-d1-pool-sd04/main.ts <command>
```

(below: `SD4 <command>` abbreviates that line). Long stages run inside `msd1.slice` as `systemd-run --user` units
(absolute node path; see the chain script under `tools/multi-security-d1-pool/sd04/`).

## Preparation (no official evaluation)

```bash
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/sd04/errata_audit.ts
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-sd04/tests/*.test.ts
python3 -I tools/multi-security-d1-pool/sd04/write_adoption.py "$PWD" <readAt UTC> <adoptedAt UTC>
npm run research-preflight -- --study research/multi-security-d1-pool/security-discovery04
SD4 plan
SD4 freeze
```

## Pilot and sizing

```bash
SD4 pilot negative
SD4 pilot pilot-D19
SD4 pilot pilot-D24
SD4 pilot pilot-D19-rerun
SD4 pilot pilot-D24-rerun
SD4 pilot pilot-D19-stop
SD4 size
```

## Campaign (per cutoff C19, C21, C23, C24 in this order; each output committed before the next step)

```bash
SD4 round --cutoff C --round A
SD4 plan-b --cutoff C
SD4 round --cutoff C --round B
SD4 plan-c --cutoff C
SD4 round --cutoff C --round C
SD4 select --cutoff C
SD4 reproject --cutoff C
```

As run (with times, units and job counts): appended below as the stages complete.
