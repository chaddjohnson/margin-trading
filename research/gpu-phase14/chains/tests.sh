#!/bin/bash
# gpu-phase14: research/gpu-phase13/chains/tests.sh with the ESLint step adding src/d1-cap-cooldown (MSD1 A04D: the same data
# rule, COPX excluded from the sandbox). gpu-phase13: research/gpu-phase12/chains/tests.sh adapted to MSD1 A04's data rule (2025-01-01 → 2026-10-23 sealed; every
# step runs inside the TRAINING-ONLY sandbox): npm test runs and its failures are classified (tools/gpu-phase14/
# tests-record.ts: only the record-in-force tests before the record and the predeclared data-bounded test files may fail;
# every test file of the changed code must pass); Strategy Lab's portfolio parity (catalog replays through 2026) and its e2e
# suite (the live data range) are NOT run — E7 is the closure check tools/gpu-phase14/strategy-lab-closure.ts; the ESLint
# step adds src/d1-hold-cap. Phase 12's header follows.
# gpu-phase12: research/gpu-phase11/chains/tests.sh with this study's paths and the D1-pool directories in the ESLint step.
# gpu-phase11: research/gpu-phase9/chains/tests.sh in this study's worktree (every step inside the read-only data sandbox of
# tools/gpu-phase14/launch-slice.sh; the live Strategy Lab runs from its release checkout, fingerprinted before and after).
# gpu-phase9 gates E7 (Strategy Lab part), E8, E9, E10 on the final committed tree (a copy of research/gpu-phase7/chains/tests.sh with
# this study's paths). The campaign checkout is the Assignment 2 integration worktree: the UI is built into a scratch
# directory; the e2e server uses its own temporary state. Amendment A2: the worktree's state/strategy-lab/ holds only a
# read-only copy of the live state's imports/study8 (the e2e server imports it into its temporary state, as in the main
# checkout), byte-identical before and after;
# the user's live server runs from the main checkout ($MAIN), whose apps/strategy-lab/dist is fingerprinted before and
# after (never written). The GPU must be free (Phase 1's live GPU test).
#   tools/gpu-phase14/launch-slice.sh p14chain-tests <abs log> -- /bin/bash research/gpu-phase14/chains/tests.sh
ROOT=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$ROOT" || exit 1
NODE=/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node
OUT=research/gpu-phase14/results/tests
SCRATCH=$ROOT/research/gpu-phase14/cache/strategy-lab-scratch
mkdir -p "$OUT" "$SCRATCH"
MAIN=${MAIN_CHECKOUT:-/home/chad/.local/share/strategy-lab/releases/08b86ccac4d0}
fp() {
  if [ ! -e state/strategy-lab ]; then echo absent; return; fi
  local other h
  other=$(cd state/strategy-lab && find . -type f -not -path './imports/study8/*' | wc -l)
  h=$(cd state/strategy-lab && find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1)
  if [ "$other" = 0 ]; then echo "imports-only:$h"; else echo "other:$h"; fi
}
dist() { (cd "$MAIN/apps/strategy-lab/dist" && find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1); }
fp > "$OUT/strategy-lab-state-before.txt"
dist > "$OUT/strategy-lab-live-dist-before.txt"
r() { local name=$1; shift; echo "$(date -u +%FT%TZ) start [$name]"; "$@" > "$OUT/$name.txt" 2>&1; local rc=$?; echo "exit=$rc" >> "$OUT/$name.txt"; echo "$(date -u +%FT%TZ) end [$name] rc=$rc"; return 0; }
# the repository suite = `npm test`'s exact command plus a per-test timeout: inside the training-only sandbox a suite that
# waits for market data absent there never finishes otherwise (it then fails by timeout and is classified as data-bounded)
r npm-test "$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning --test --test-concurrency=4 --test-timeout=180000 'src/**/*.test.ts'
r root-tsc npx tsc --noEmit -p tsconfig.json
r eslint-gpu npx eslint src/gpu-backend src/gpu-jobs src/gpu-phase14 src/d1-emergency src/d1-pools src/d1-hold-cap src/d1-cap-cooldown src/risk-envelope tools/gpu-phase14 tools/gpu-backend/official-preflight.ts
r strategy-lab-closure "$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase14/strategy-lab-closure.ts --out research/gpu-phase14/results/tests/strategy-lab-closure.json
cd apps/strategy-lab
r() { local name=$1; shift; echo "$(date -u +%FT%TZ) start [$name]"; "$@" > "../../$OUT/strategy-lab-$name.txt" 2>&1; local rc=$?; echo "exit=$rc" >> "../../$OUT/strategy-lab-$name.txt"; echo "$(date -u +%FT%TZ) end [$name] rc=$rc"; return $rc; }
r typecheck npm run typecheck
r lint npm run lint
r vitest npm run test
r build npx vite build --outDir "$SCRATCH/dist" --emptyOutDir
# the e2e suite is NOT run (it reads the live data range, 2025-2026 included: MSD1 A04's sealed window)
cd ../..
fp > "$OUT/strategy-lab-state-after.txt"
dist > "$OUT/strategy-lab-live-dist-after.txt"
"$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase14/tests-record.ts
"$NODE" --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/gpu-phase14/integrity.ts --out research/gpu-phase14/results/integrity/integrity.json
echo "$(date -u +%FT%TZ) tests complete"
