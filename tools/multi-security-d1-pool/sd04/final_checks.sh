#!/bin/bash
# MSD1-SD04 AM4 final verification (data-safe; read-only apart from its logs): every check writes <out>/<name>.log.txt
# ending with "exit <code>"; one summary line per check on stdout. Never runs the unrestricted `npm test` (it reads data
# after 2024-12-31). Run from anywhere:
#   bash tools/multi-security-d1-pool/sd04/final_checks.sh <absolute output dir>
OUT=${1:?usage: final_checks.sh <absolute output dir>}
cd "$(dirname "$(readlink -f "$0")")/../../.." || exit 2
export PATH=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin:$PATH
S=research/multi-security-d1-pool/security-discovery04
T=tools/multi-security-d1-pool/sd04
mkdir -p "$OUT" || exit 2
NODE="node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning"
date -u +%Y-%m-%dT%H:%M:%SZ > "$OUT/started.txt"
g() { local name=$1; shift; "$@" > "$OUT/$name.log.txt" 2>&1; local rc=$?; echo "exit $rc" >> "$OUT/$name.log.txt"; echo "$name $rc"; }
g seals-amendments python3 -I -B $T/stop_check.py "$PWD"
g restore python3 -I -B $T/restore_check.py "$PWD"
g boundary python3 -I -B $T/boundary_check.py "$PWD"
g tests env GPU_POLICY_PURPOSE=diagnostic $NODE --test src/multi-security-d1-pool-sd04/tests/*.test.ts
g policy $NODE --test src/gpu-backend/tests/policy.test.ts
g tools-tests env GPU_POLICY_PURPOSE=diagnostic $NODE --test $T/tests/replay_core.test.ts $T/tests/recon_core.test.ts \
  $T/tests/campaign.test.ts $T/tests/analysis_core.test.ts $T/tests/analysis_build.test.ts $T/tests/tables_build.test.ts
g slice-report-parse python3 -I -B -c "import ast, sys; ast.parse(open(sys.argv[1]).read())" $T/slice_report.py
g tsc npx tsc --noEmit -p .
printf '{ "extends": "./tsconfig.json", "include": ["tools/multi-security-d1-pool/sd04/*.ts", "tools/multi-security-d1-pool/sd04/tests/*.ts"] }\n' > tsconfig.sd04-tools-check.json
g tsc-tools npx tsc --noEmit -p tsconfig.sd04-tools-check.json
rm -f tsconfig.sd04-tools-check.json
g eslint npx eslint src/multi-security-d1-pool-sd04 $T
g preflight npm run research-preflight -- --study $S
g entrypoints $NODE src/gpu-backend/entrypoints.ts
g verify-acceptance bash tools/gpu-backend/verify-acceptance.sh
g seal-protect $NODE tools/gpu-phase5/seal-protect.ts --check
g sd04-status env GPU_POLICY_PURPOSE=diagnostic $NODE src/multi-security-d1-pool-sd04/main.ts status
g code-digest env GPU_POLICY_PURPOSE=diagnostic $NODE $T/digest_check.ts
g bash-syntax bash -n $T/campaign.sh
g units bash -c 'systemctl --user list-units --all --no-legend "sd04*" "msd1*"; ps -eo pid=,comm=,args= | awk '"'"'($3 ~ /\/node$/ && $0 ~ /officialRunner\.ts/) || ($3 ~ /bash$/ && $0 ~ /sd04\/campaign\.sh/) {print; n++} END {if (!n) print "no official runner or controller process"}'"'"''
g main-unchanged bash -c 'git rev-parse main origin/main; git fetch -q origin main 2>/dev/null; git rev-parse origin/main'
g df df -h /home
date -u +%Y-%m-%dT%H:%M:%SZ > "$OUT/finished.txt"
