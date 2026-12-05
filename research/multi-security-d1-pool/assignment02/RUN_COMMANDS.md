# MSD1-A02 — run commands (from the repository root `/home/chad/projects/margin-trading`)

Every evaluating process runs `node --no-maglev` with `GPU_POLICY_PURPOSE=diagnostic` (non-official; the tools refuse any
other purpose). CPU replays run in transient units of `msd1.slice` (MemoryHigh 44G, MemoryMax 48G) through A01's
launcher. Each tool finishes in under a minute and reruns deterministically (CSV byte-identical; JSON identical apart from
time fields).

## 0. Recovery and integration (executed 2026-12-05)

```bash
git worktree list; git status --short; git rev-parse HEAD origin/research/multi-security-d1-pool
S=research/multi-security-d1-pool
sha256sum -c --quiet $S/CHECKSUMS.sha256 && grep -v '^#' $S/CHECKSUMS.external.sha256 | sha256sum -c --quiet   # A01 identity
git fetch origin                                                     # unsandboxed (no DNS in the sandbox)
git merge --no-edit origin/main                                       # → 79c8b170 (no rebase)
```

## 1. Phase 12 verification

```bash
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d --binary research/gpu-phase12/build/gb12 --rebuild --device
tools/gpu-backend/build.sh research/gpu-phase12/build/gb12 0c4bb8de092a63ac3f6478ec9bd6419f23e39a8d22381fcf07f07a474b805ad6   # the build the verifier prints (gb12 is git-ignored)
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d --binary research/gpu-phase12/build/gb12 --rebuild --device   # VERIFIED 19/19
cmp config/gpu-backend/acceptance.json ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json
npm run research-preflight -- --study research/multi-security-d1-pool
```

## 2. Data

```bash
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/data-partition/tests/datasets.test.ts
python3 -I tools/multi-security-d1-pool/a02/data_check.py $PWD > research/multi-security-d1-pool/assignment02/evidence/data/data-pin-check.json
```

## 3. Assignment 02 adoption (scope diagnostic)

```bash
npm run research-preflight -- --study research/multi-security-d1-pool/assignment02
```

## 4. Diagnostics (order matters: the baseline writes the calendar the others read)

```bash
L=$PWD/research/multi-security-d1-pool/assignment02/cache/logs
run() { tools/multi-security-d1-pool/launch.sh msd1a02-$1 $L/$1.log.txt --wait -- /usr/bin/env GPU_POLICY_PURPOSE=diagnostic $(command -v node) --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --max-old-space-size=16384 tools/multi-security-d1-pool/a02/$1.ts; }
run baseline          # S4: 21 candidates, legacy vs A01 exports, one-book Phase 12 pools; calendar; lots-extra; cap path marks
run folds             # S5: the 21 then-selected fold primaries on D21/D23/D24, reproduced against the sealed slices
run verify-emulator   # S5: timing-only emulator vs the CPU reference allocator's funding log (28 predeclared pools)
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/a02/complementarity.ts   # S5–S7 tables (reads files only)
run manifest          # S8: the 112-pool manifest, identities, door proof, emergency masks
GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/a02/readiness.ts        # adapter example; capability coverage
python3 -I tools/multi-security-d1-pool/a02/draft_preflight.py create && npm run research-preflight -- --study research/multi-security-d1-pool/assignment02/cache/a03-draft-preflight; python3 -I tools/multi-security-d1-pool/a02/draft_preflight.py remove
python3 -I tools/multi-security-d1-pool/a02/report_tables.py tools/multi-security-d1-pool/a02/REPORT.template.md research/multi-security-d1-pool/assignment02/REPORT.md
```

## 5. Tests and checks

```bash
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool-a02/tests/*.test.ts   # 24
node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test src/multi-security-d1-pool/tests/*.test.ts       # A01's 20
tools/multi-security-d1-pool/launch.sh msd1a02-npmtest $PWD/research/multi-security-d1-pool/assignment02/evidence/tests/npm-test.txt -- $(command -v npm) test
npx tsc --noEmit -p tsconfig.json
npx eslint src/multi-security-d1-pool-a02 tools/multi-security-d1-pool/a02
npm run research-preflight -- --all
```

## 6. Checksums, delivery and the handoff ZIP

```bash
A=research/multi-security-d1-pool/assignment02
git ls-files --cached --others --exclude-standard -z $A src/multi-security-d1-pool-a02 tools/multi-security-d1-pool/a02 | tr '\0' '\n' | grep -v -e "^$A/CHECKSUMS.sha256$" -e "^$A/bundle/" | sort | tr '\n' '\0' | xargs -0 sha256sum > $A/CHECKSUMS.sha256
sha256sum -c --quiet $A/CHECKSUMS.sha256
git push origin research/multi-security-d1-pool                       # unsandboxed; verify with git ls-remote
tools/multi-security-d1-pool/a02/bundle.sh <empty scratch dir> $(git rev-parse HEAD)   # verified ZIP → assignment02/bundle/
```
