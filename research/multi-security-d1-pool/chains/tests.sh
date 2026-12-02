#!/bin/bash
# MSD1-A01 gate E7: the study's and the reused modules' suites, the full npm test (incl. the GPU merge gate and policy
# tests), root tsc, eslint of the study's code and the preflight of every study. No file of apps/ changes in this study, so
# Strategy Lab's own suites are not part of the gate (git diff main -- apps/ must be empty; checked here). The GPU must be
# free (npm test's live GPU tests). The full npm test reads whole data files of OTHER studies' regression checks (as in every
# earlier study): only pass/fail counts are recorded; it feeds no decision of this study.
#   tools/multi-security-d1-pool/launch.sh msd1-tests <abs log> --wait -- /bin/bash research/multi-security-d1-pool/chains/tests.sh
cd /home/chad/projects/margin-trading
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OUT=research/multi-security-d1-pool/results/engineering/tests
mkdir -p "$OUT"
r() { local name=$1; shift; echo "$(date -u +%FT%TZ) start [$name]"; "$@" > "$OUT/$name.txt" 2>&1; local rc=$?; echo "exit=$rc" >> "$OUT/$name.txt"; echo "$(date -u +%FT%TZ) end [$name] rc=$rc"; return 0; }
T="$NODE --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test --test-reporter=tap"
r e7-suites $T src/multi-security-d1-pool/tests/*.test.ts src/vg-l0-full-joint/tests/*.test.ts src/vg-l0-risk-envelope-pilot/tests/*.test.ts src/risk-envelope/tests/*.test.ts src/gpu-backend/tests/policy.test.ts src/research-outcome/tests/*.test.ts
r npm-test npm test
r root-tsc npx tsc --noEmit -p tsconfig.json
r eslint npx eslint src/multi-security-d1-pool tools/multi-security-d1-pool
r preflight-all npm run research-preflight -- --all
r apps-diff git diff --stat main HEAD -- apps/
echo "$(date -u +%FT%TZ) TESTS DONE"
