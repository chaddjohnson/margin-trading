# MSD1-A03 — exact commands (repository root `/home/chad/projects/margin-trading`)

Every official step starts through `src/gpu-backend/officialRunner.ts` (`npm run msd1-a03 -- …`, which carries
`node --no-maglev`), requires `GPU_POLICY_PURPOSE=official-optimization`, passes A03's preflight and opens the official gate
per job. Non-official tools declare `GPU_POLICY_PURPOSE=diagnostic` or `cpu-reference`. Times are UTC.

## 0. Repository and storage prerequisites (S0)

```bash
bash tools/multi-security-d1-pool/a03/snapshot.sh research/multi-security-d1-pool/assignment03/evidence/state/<label>
git push origin cleanup/storage-2026-12-05:refs/heads/cleanup/storage-2026-12-05          # unsandboxed; no force
# main integration: temporary index + git commit-tree (no checkout); branches maintenance/storage-policy-2026-12-05,
# data/msd1-vintages-2026-12-05 merged --no-ff into main (09629c17); then
python3 -I -m unittest discover -s tools/storage -p 'test_*.py' -v
python3 -I tools/multi-security-d1-pool/a03/vintages.py $PWD <registry in> <registry out> <evidence json>
node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check --out <json>
node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --apply --out <json>
git merge --no-ff main                                                                       # study merge 1779cb6c
git push origin main:main                                                                    # fast-forward b047017c..09629c17
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d \
  --binary research/gpu-phase12/build/gb12 --rebuild --device
```

## 1. Protocol, adoption, freeze (S1)

```bash
npm run research-preflight -- --study research/multi-security-d1-pool/assignment03
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test src/multi-security-d1-pool-a03/tests/*.test.ts
python3 -I tools/storage/storage_preflight.py plan research/multi-security-d1-pool/assignment03/storage/estimate-pilot.json \
  --out research/multi-security-d1-pool/assignment03/storage/plan-pilot.json
GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/dryrun.ts \
  --scratch <scratch dir> --eq COPX:P,…                                           # pre-freeze CPU reference (non-official)
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- freeze               # sealed; then committed (241c1524)
```

## 2. Official stages (each chain step is fail-fast and idempotent; run as transient units in msd1.slice)

```bash
tools/multi-security-d1-pool/launch.sh msd1a03-chain-p0 $PWD/research/multi-security-d1-pool/assignment03/cache/logs/chain-p0.log -- \
  /bin/bash research/multi-security-d1-pool/chains/a03.sh p0          # P0-EQ, P0-PL, P0-DET (stop / unit kill / server kill), pilot-check
python3 -I tools/storage/storage_preflight.py plan research/multi-security-d1-pool/assignment03/storage/estimate-full.json \
  --out research/multi-security-d1-pool/assignment03/storage/plan-full.json
tools/multi-security-d1-pool/launch.sh msd1a03-chain-main $PWD/research/multi-security-d1-pool/assignment03/cache/logs/chain-main.log -- \
  /bin/bash -c 'set -e; C=research/multi-security-d1-pool/chains/a03.sh; /bin/bash $C s3; /bin/bash $C s4; /bin/bash $C select; /bin/bash $C s5; /bin/bash $C chain'
```

Inside the chain (each line one unit; `--size k`/`--only <pool>` restrict a stage; an interrupted job resumes from its archive):

```bash
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- run P0-EQ | P0-PL | P0-DET [--only <pool>] [--resume]
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- pilot-check
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- run S3 ; … run S3-REF ; … run S4 --size 2|3|4|5
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- select
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- run S5-CH --size k ; … run S5-RM ; … run S5-TIE ; … run S5-SENS
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- chain
GPU_POLICY_PURPOSE=official-optimization npm run msd1-a03 -- status | verify
python3 -I tools/storage/storage_preflight.py monitor research/multi-security-d1-pool/assignment03/cache
python3 -I tools/multi-security-d1-pool/a03/jobzstd_a03.py compress --repo $PWD --prefix <job prefix> \
  --actions research/multi-security-d1-pool/assignment03/storage/JOB_ACTIONS.jsonl --scratch $PWD/.cache/msd1-a03-restore
```

## 3. Report-only analysis and exports (non-official; deterministic; read sealed records)

```bash
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/analyze.ts
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --max-old-space-size=8192 --experimental-transform-types tools/multi-security-d1-pool/a03/exports.ts
```

## 4. Restore an archive (before any replay of a compressed job)

```bash
a=research/multi-security-d1-pool/assignment03/cache/jobs/<job>/archive.sqlite
test ! -e $a && zstd -d -o $a $a.zst && sha256sum $a    # must equal the "sha256" of the job's line in storage/JOB_ACTIONS.jsonl
```

## 5. Handoff

```bash
tools/multi-security-d1-pool/a03/bundle.sh <empty scratch dir> <commit>
```
