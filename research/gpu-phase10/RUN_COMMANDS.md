# RUN_COMMANDS — GPU Phase 10 (from the repository root, main checkout, branch research/d1-downside-protection)

Every Node process: `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev …`.

```bash
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
TS="--no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"

# the integrity baseline (from Git objects of main ef0014bc; once)
$NODE $TS tools/gpu-phase10/baseline.ts

# archives (read-only scratch restores, verified against docs/storage-cleanup/2026-11-21/ARCHIVE_MANIFEST.json)
python3 -I tools/gpu-phase10/restore-archives.py search-C21-broad1 search-C24-broad1
python3 -I tools/gpu-phase10/edge-subjects.py research/gpu-phase10/cache/restore/search-C21-broad1.sqlite D21
python3 -I tools/gpu-phase10/edge-subjects.py research/gpu-phase10/cache/restore/search-C24-broad1.sqlite D24

# the preflight of this study and the protocol freeze (once, on the committed tree)
GPU_POLICY_PURPOSE=diagnostic npm run research-preflight -- --study research/gpu-phase10
python3 -I tools/gpu-phase10/protocol-freeze.py

# the campaign (one chain, contained; resume with START=<step>)
tools/gpu-phase10/launch-slice.sh p10chain-final "$PWD/research/gpu-phase10/results/logs/final-chain.txt" -- /usr/bin/env START=1 /bin/bash research/gpu-phase10/chains/final.sh

# the acceptance record (only after the chain completed; ACCEPTED only if every gate passes)
$NODE $TS tools/gpu-phase10/accept.ts

# after the record (committed): the independent verifier, the record-in-force tests, the live official gate
tools/gpu-backend/verify-acceptance.sh --rebuild --device --expect-record-sha256 <new record sha256>
$NODE $TS --test src/gpu-backend/tests/policy.test.ts src/gpu-backend/tests/enforcement.test.ts src/research-standard/tests/preflight.test.ts
GPU_POLICY_PURPOSE=official-optimization $NODE $TS tools/gpu-backend/official-preflight.ts --study research/gpu-phase10 --door D24
```
