#!/usr/bin/env bash
# SD05 research-branch integration checks (read-only), run from the repository root before and after merging main.
# usage: run_checks.sh <label>   → writes <label>-*.output.txt next to this script
set -u
L=${1:?label}
D=$(cd "$(dirname "$0")" && pwd)
R=$(git rev-parse --show-toplevel)
cd "$R" || exit 9
{ echo "head $(git rev-parse HEAD) branch $(git rev-parse --abbrev-ref HEAD) at $(date -u +%FT%TZ)"; } > "$D/$L-identity.txt"
(node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check > "$D/$L-seal-protect.output.txt" 2>&1; echo "exit $?" >> "$D/$L-seal-protect.output.txt")
(cd research/multi-security-d1-pool/security-discovery04 && sha256sum -c CHECKSUMS.sha256 > "$D/$L-sd04-checksums.output.txt" 2>&1; echo "exit $?" >> "$D/$L-sd04-checksums.output.txt")
(sha256sum -c research/multi-security-d1-pool/CHECKSUMS.sha256 > "$D/$L-study-checksums.output.txt" 2>&1; echo "exit $?" >> "$D/$L-study-checksums.output.txt")
(sha256sum -c research/multi-security-d1-pool/security-discovery04/continuation-am4/CHECKSUMS.sha256 > "$D/$L-am4-point-in-time.output.txt" 2>&1; echo "exit $?" >> "$D/$L-am4-point-in-time.output.txt")
(GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning tools/multi-security-d1-pool/sd04/digest_check.ts > "$D/$L-sd04-code-digest.output.txt" 2>&1; echo "exit $?" >> "$D/$L-sd04-code-digest.output.txt")
(timeout 300 node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/gpu-backend/compat.ts --digest > "$D/$L-compat-digest.txt" 2>&1; echo "exit $?" >> "$D/$L-compat-digest.txt")
(python3 -I -B -c "import sys; sys.path.insert(0,'tools/campaign'); from campaignops import release; print(release.digest())" > "$D/$L-tool-digest.txt" 2>&1; echo "exit $?" >> "$D/$L-tool-digest.txt")
echo "seal: $(grep -o '"restored":[0-9]*\|"contentDiffers":[0-9]*\|"protected":[0-9]*' "$D/$L-seal-protect.output.txt" | tr '\n' ' ') $(tail -1 "$D/$L-seal-protect.output.txt")"
echo "sd04: $(grep -c ': OK$' "$D/$L-sd04-checksums.output.txt") OK, $(grep -c ': FAILED' "$D/$L-sd04-checksums.output.txt") FAILED, $(tail -1 "$D/$L-sd04-checksums.output.txt")"
echo "study: $(grep -c ': OK$' "$D/$L-study-checksums.output.txt") OK, $(grep -c ': FAILED' "$D/$L-study-checksums.output.txt") FAILED, $(tail -1 "$D/$L-study-checksums.output.txt")"
echo "am4: $(grep -c ': OK$' "$D/$L-am4-point-in-time.output.txt") OK, $(grep -c 'FAILED' "$D/$L-am4-point-in-time.output.txt") FAILED-lines"; grep ': FAILED' "$D/$L-am4-point-in-time.output.txt" | sed 's/^/   /'
echo "code digest: $(tr -d '\n ' < "$D/$L-sd04-code-digest.output.txt" | cut -c1-200)"
echo "compat: $(grep -v Warning "$D/$L-compat-digest.txt" | tr '\n' ' ')"
echo "tool: $(tr '\n' ' ' < "$D/$L-tool-digest.txt")"
