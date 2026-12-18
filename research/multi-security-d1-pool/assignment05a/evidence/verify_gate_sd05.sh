#!/usr/bin/env bash
# MSD1 A05A stage 0 (Gate SD05 check): read-only verification of the SD05 evidence and the current pins.
# Usage: bash research/multi-security-d1-pool/assignment05a/evidence/verify_gate_sd05.sh <repo-root> <empty-scratch-dir>
# Reads Git objects, tracked files and the campaign state only. Writes only inside <empty-scratch-dir>.
# No market data, no evaluation, no GPU, no unit started, nothing in the repository modified.
set -u
REPO=${1:?repo root}; SCR=${2:?empty scratch dir}
cd "$REPO" || exit 2
S=research/multi-security-d1-pool
fail=0
check() { if [ "$2" = "$3" ]; then echo "PASS  $1"; else echo "FAIL  $1: expected $2, got $3"; fail=1; fi; }

echo "# run $(date -u +%Y-%m-%dT%H:%M:%SZ) HEAD $(git rev-parse HEAD) branch $(git branch --show-current)"

echo "## commits (verified against history, nothing reset)"
for c in abe4c5e04ba1bd50ba5220eb8fd35e59fb972257 be7aa9ecbb495a1e4a74833139ebbc3c0d11cf4b 9dd7b4736cedfca015e22d6c413a61f1a6b1a06f aad747083; do
  git merge-base --is-ancestor "$c" HEAD && r=yes || r=no; check "ancestor of HEAD: $c" yes "$r"; done
git merge-base --is-ancestor 11bfd5f39 HEAD && r=yes || r=no
echo "INFO  11bfd5f3 ancestor of HEAD: $r (expected no: integrated into main as single-parent aad74708)"
check "tree(11bfd5f3) = tree(aad74708)" "$(git rev-parse 11bfd5f39^{tree})" "$(git rev-parse aad747083^{tree})"
check "aad74708 on main" yes "$(git merge-base --is-ancestor aad747083 main && echo yes || echo no)"
check "tools/campaign on HEAD = 11bfd5f3" "" "$(git diff --stat 11bfd5f39 HEAD -- tools/campaign)"
check "F1-F3/R1-R7 patch = main integration diff" "$(git diff b0129ece 11bfd5f39 | sha256sum | cut -c1-64)" "$(git diff b0129ece aad747083 | sha256sum | cut -c1-64)"

echo "## standards and policy"
check "branch standard sha256 (5.0.0 pin)" 68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf "$(sha256sum docs/research/OPTIMIZATION_STANDARD.md | cut -c1-64)"
check "branch registry current" 5.0.0 "$(python3 -I -c 'import json;print(json.load(open("docs/research/optimization-standard.versions.json"))["current"])')"
check "branch campaign policy version line" "**Version 2.1.1, effective 2026-12-17**" "$(grep -o '^\*\*Version [0-9.]*, effective [0-9-]*\*\*' docs/research/CAMPAIGN_OPERATIONS.md)"
echo "INFO  main $(git rev-parse main): registry current $(git show main:docs/research/optimization-standard.versions.json | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["current"])'), standard sha256 $(git show main:docs/research/OPTIMIZATION_STANDARD.md | sha256sum | cut -c1-64), policy $(git show main:docs/research/CAMPAIGN_OPERATIONS.md | grep -o '^\*\*Version [0-9.]*' )"

echo "## campaign tool digests"
br=$(cd tools/campaign && python3 -I -B -c 'import sys;sys.path.insert(0,".");from campaignops import release;print(release.digest())')
check "branch tools/campaign digest (SD05 pin)" ad6d5ffc513907ab2e117a35d4d05f7538c9bbd0d46e3932ce2b326724daf4aa "$br"
ROOT=$HOME/.local/state/margin-trading/campaigns
dep=$(grep -o '\.tools/[0-9a-f]*/campaign.py watchdog' "$HOME/.config/systemd/user/mt-campaign-watchdog.service" 2>/dev/null | cut -d/ -f2)
check "deployed watchdog snapshot" ad6d5ffc513907ab "$dep"
dd=$(cd "$ROOT/.tools/ad6d5ffc513907ab" && python3 -I -B -c 'import sys;sys.path.insert(0,".");from campaignops import release;print(release.digest())')
check "deployed snapshot content digest" ad6d5ffc513907ab2e117a35d4d05f7538c9bbd0d46e3932ce2b326724daf4aa "$dd"
mkdir -p "$SCR/main-tools" && git archive main tools/campaign tools/storage | tar -x -C "$SCR/main-tools"
echo "INFO  main tools/campaign digest $(cd "$SCR/main-tools/tools/campaign" && python3 -I -B -c 'import sys;sys.path.insert(0,".");from campaignops import release;print(release.digest())') (campaign policy 2.2.0; not deployed)"
echo "INFO  RF1 guard line on HEAD: $(grep -n "RuntimeMaxSec'\] = str(max(1" tools/campaign/campaignops/supervisor.py)"
echo "INFO  RF1 guard line on main: $(git show main:tools/campaign/campaignops/supervisor.py | grep -n "RuntimeMaxSec'\] = str(max(1")"

echo "## SD05 records"
D=$S/security-discovery05
check "SD05 ZIP sha256" c0f25469f3bf3d50788097c6fa91b4120875becb497595a90d31c12b45c4b80d "$(sha256sum $D/bundle/multi-security-d1-pool-sd05-handoff.zip | cut -c1-64)"
check "SD05 ZIP size" 8639644 "$(stat -c %s $D/bundle/multi-security-d1-pool-sd05-handoff.zip)"
check "SD05_FREEZE.json file sha256" cba0f002f7ce70143bcd30e0d49737eeaea750c73de72eed90cc60992ab3806b "$(sha256sum $D/results/SD05_FREEZE.json | cut -c1-64)"
check "PROTOCOL.md 1.0.0" da42126fb1f53591bf6a5a85797c169a6417327d93314df1dbe8a064d73c0a3c "$(sha256sum $D/PROTOCOL.md | cut -c1-64)"
check "RULES.json 1.0.0" c7c1163054f8745048156c99efb241678df8d658990730f8ea5e0fe060f63270 "$(sha256sum $D/RULES.json | cut -c1-64)"
python3 -I -B - "$REPO" <<'EOF'
import json, sys, hashlib, collections, os
repo = sys.argv[1]
sys.path.insert(0, os.path.join(repo, 'tools/multi-security-d1-pool/sd05'))
import sd05common as c
S = os.path.join(repo, 'research/multi-security-d1-pool')
d = json.load(open(os.path.join(S, 'security-discovery05/results/SD05_FREEZE.json')))
bad = 0
def chk(name, exp, got):
    global bad
    ok = exp == got
    bad += not ok
    print(('PASS  ' if ok else 'FAIL  ') + name + ('' if ok else f': expected {exp}, got {got}'))
chk('freeze content hash (canonical JSON without contentSha256)', 'ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7',
    c.content_hash({k: v for k, v in d.items() if k != 'contentSha256'}))
chk('freeze stored contentSha256', 'ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7', d['contentSha256'])
chk('registry content hash recorded', '384dacf238279f5d7233f4ab9f311eabe6761e072688806991e8e71da04f41f0', d['registryContentSha256'])
f = d['freeze']
chk('compositions', 60, len(f))
chk('distinct ids', 60, len({x['id'] for x in f}))
chk('distinct sets', 60, len({tuple(sorted(x['bookOrder'])) for x in f}))
chk('sizes 1..5', {1: 11, 2: 12, 3: 11, 4: 9, 5: 17}, dict(sorted(collections.Counter(len(x['bookOrder']) for x in f).items())))
chk('slots B/G1..G5', {'B': 40, 'G1': 5, 'G2': 5, 'G3': 3, 'G4': 4, 'G5': 3},
    dict(sorted(collections.Counter(x['slot'] for x in f).items())))
U = ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV', 'XLV', 'KBE', 'XBI', 'ITB']
chk('symbols within the 11 eligible names', True, all(s in U for x in f for s in x['bookOrder']))
chk('book order canonical', True, all(x['bookOrder'] == sorted(x['bookOrder'], key=U.index) for x in f))
chk('no COPX', True, all('COPX' not in x['bookOrder'] for x in f))
chk('rules pin', 'c7c1163054f8745048156c99efb241678df8d658990730f8ea5e0fe060f63270', d['rules']['sha256'])
ck = {}
for line in open(os.path.join(S, 'security-discovery04/CHECKSUMS.sha256')):
    h, p = line.rstrip('\n').split('  ', 1); ck[p] = h
n = 0
for i in d['inputs']:
    r = i['file'].split('security-discovery04/')[-1]
    h = hashlib.sha256(open(os.path.join(S, 'security-discovery04', r), 'rb').read()).hexdigest()
    n += (h == i['sha256'] == ck.get(r))
chk('nine pinned SD04 inputs = file = SD04 CHECKSUMS', 9, n)
chk('C24 round records A/B/C pinned in SD04 CHECKSUMS', 988, sum(1 for p in ck if p.startswith('results/C24/') and p.split('/')[2] in 'ABC' and len(p.split('/')) > 3))
sys.exit(1 if bad else 0)
EOF
[ $? -eq 0 ] || fail=1
check "C24 round record files present" 988 "$(find $S/security-discovery04/results/C24/A $S/security-discovery04/results/C24/B $S/security-discovery04/results/C24/C -type f | wc -l)"
(cd $D && sha256sum -c --quiet CHECKSUMS.sha256 >/dev/null 2>&1) && r=ok || r=bad; check "SD05 CHECKSUMS.sha256 ($(wc -l < $D/CHECKSUMS.sha256) rows)" ok "$r"
(cd $S/security-discovery04 && sha256sum -c --quiet CHECKSUMS.sha256 >/dev/null 2>&1) && r=ok || r=bad; check "SD04 CHECKSUMS.sha256 ($(wc -l < $S/security-discovery04/CHECKSUMS.sha256) rows)" ok "$r"
sha256sum -c --quiet $S/CHECKSUMS.sha256 >/dev/null 2>&1 && r=ok || r=bad; check "study CHECKSUMS.sha256 ($(wc -l < $S/CHECKSUMS.sha256) rows)" ok "$r"

echo "## SD05 ZIP fresh extraction"
mkdir -p "$SCR/sd05zip" && (cd "$SCR/sd05zip" && unzip -q "$REPO/$D/bundle/multi-security-d1-pool-sd05-handoff.zip")
Z="$SCR/sd05zip/multi-security-d1-pool-sd05-handoff"
(cd "$Z" && sha256sum -c --quiet SHA256SUMS >/dev/null 2>&1) && r=ok || r=bad; check "SD05 ZIP SHA256SUMS ($(wc -l < "$Z/SHA256SUMS") rows)" ok "$r"
check "SD05 ZIP source commit" "source commit: abe4c5e04ba1bd50ba5220eb8fd35e59fb972257" "$(grep '^source commit' "$Z/IDENTITY.txt")"
echo "INFO  packaged RESEARCH_RECOVERY top line: $(head -c 160 "$Z/$S/RESEARCH_RECOVERY.md")"
echo "INFO  current RESEARCH_RECOVERY (SD05 top screen) updated: $(grep -m1 -o 'Updated:\*\* [0-9TZ:-]*' $S/RESEARCH_RECOVERY.md)"

echo "## campaign state"
python3 -I -B tools/campaign/campaign.py status msd1-sd05 --json | python3 -I -c '
import json,sys; d=json.load(sys.stdin); b=d["budget"]; h=d["handoff"]
print("INFO  msd1-sd05 state", d["state"], "| caps", b["caps"], "| spent", b["spent"] or "{}", "| open", b["open"], "| incidents", b["incidents"])
print("INFO  handoff", h.get("state"), h.get("sha256"), h.get("bytes"))'
echo "INFO  all campaigns:"; python3 -I -B tools/campaign/campaign.py status | sed 's/^/      /'
echo "INFO  active mtc units (services): $(systemctl --user list-units 'mtc*' --type=service --state=active --no-legend | wc -l)"

echo "## result: $([ $fail -eq 0 ] && echo ALL PASS || echo FAILURES)"
exit $fail
