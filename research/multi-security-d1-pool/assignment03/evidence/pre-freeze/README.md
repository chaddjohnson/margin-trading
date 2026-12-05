# MSD1-A03 pre-freeze evidence (NON-OFFICIAL; never research evidence of a pool)

- `cpu-reference-equivalence-COPX-P.json`, `cpu-reference-equivalence-20.log.txt`: `tools/multi-security-d1-pool/a03/dryrun.ts`
  (purpose `cpu-reference`, the canonical CPU reference, scratch cache). Every one of the 21 frozen A01 candidates, as a
  one-book Phase 12 pool with A01's OWN neighbourhood rows, reproduces A01's sealed C24 evidence through the A03 pipeline:
  centre net/DD/lots, envelope, selection and confirmation statistics, confirmation envelope p90s, Q1–Q6 and
  qualification (21/21 EQUIVALENT). No new information: these values are A01's sealed values.
- `synthetic-door-pool-dryrun.json`: the 5-book pipeline (plans, joint instrument, Lab archive, evidence, verdict) on a
  SYNTHETIC door (`src/gpu-phase12/fixtures.ts`, no market data), families truncated to 6 draws. No pooled outcome of real
  data was computed before the freeze.
- `jobzstd-a03-test-actions.jsonl`: the compress-at-close tool on the CPU dry-run archive in a scratch layout (sha256,
  streamed equality, restore test with integrity_check and the Store consumer digest).
- Commands: `GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/dryrun.ts --scratch <dir> --eq <SYM:ROLE,…>`;
  `… dryrun.ts --scratch <dir> --pool COPX+DE+DIS+GDX+ITB --n 6`.
