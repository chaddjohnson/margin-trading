"""Build the OPS01B handoff ZIP from one commit (never from the working tree). Standard library only.

    python3 -I -B build_handoff.py --repo REPO --commit COMMIT --base BASE --out ZIP

Layout: <top>/{IDENTITY.json, EXCLUSIONS.md, diffs/, repo/<paths>, SHA256SUMS, MANIFEST.tsv}. Members are stored with a
fixed timestamp in sorted order, so the same commit gives the same bytes. Refuses to overwrite ZIP.
"""
import argparse
import hashlib
import json
import os
import subprocess
import zipfile

TOP = 'campaign-operations-ops01b-handoff'
ENG = 'docs/engineering/campaign-operations-ops01b'
PATHS = [ENG, 'docs/research/CAMPAIGN_OPERATIONS.md', 'docs/research/ROADMAP.md', 'tools/campaign',
         'tools/storage/storage_preflight.py',
         # read by the offline unit suite (test_ops01a.HandoffPolicyTests.test_policy_is_discoverable)
         'CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'docs/claude/context-recovery.md',
         'docs/research/STUDY_PROTOCOL_TEMPLATE.md']
EXCLUDE = (f'{ENG}/bundle/campaign-operations-ops01b-handoff.zip', f'{ENG}/bundle/DELIVERY.md')
EXCLUSIONS = f'''# Excluded from this archive

- Market data of any kind: none was read or produced by OPS01B (synthetic fixtures only); zero GPU evaluations; no
  external notification sink; no reboot, logout or user-manager restart.
- Owner configuration outside the repository (`~/.config/margin-trading/`, absent) and the installed user units in
  `~/.config/systemd/user/` (their text before and after the deployment is in
  `repo/{ENG}/evidence/deploy/units-before/` and `units-after/`).
- Live campaign state (`~/.local/state/margin-trading/campaigns/`) and the disposable acceptance and example roots
  (removed after their evidence was collected).
- Secrets: none exist in the included paths.
- `{EXCLUDE[0]}` and `{EXCLUDE[1]}`: the ZIP itself and its delivery record (written after it).
- Nothing large: the acceptance evidence is the harness matrices, events, ledgers and attempt records (text).

Verify: `sha256sum -c SHA256SUMS` in the extracted `{TOP}/` directory (`MANIFEST.tsv` adds each size). Offline unit
tests: `cd {TOP}/repo && python3 -I -B -m unittest discover -s tools/campaign/tests` (115 tests; standard library only;
no systemd unit is started).
'''


def git(repo, *a, binary=False):
    out = subprocess.run(['git', '-C', repo, *a], check=True, capture_output=True)
    return out.stdout if binary else out.stdout.decode()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--commit', required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    if os.path.exists(a.out):
        raise SystemExit(f'{a.out} exists: never overwritten (policy §16)')
    commit = git(a.repo, 'rev-parse', a.commit).strip()
    files = {}
    for line in git(a.repo, 'ls-tree', '-r', '-z', commit, '--', *PATHS).split('\0'):
        if not line:
            continue
        meta, path = line.split('\t', 1)
        mode, kind, obj = meta.split()
        if kind != 'blob' or path in EXCLUDE or mode == '120000':
            continue
        files[f'repo/{path}'] = git(a.repo, 'cat-file', 'blob', obj, binary=True)
    files['EXCLUSIONS.md'] = EXCLUSIONS.encode()
    files['diffs/branch-diffstat.txt'] = git(a.repo, 'diff', '--stat=200', a.base, commit).encode()
    files['diffs/main-files.diff'] = git(a.repo, 'diff', a.base, commit, '--', 'CLAUDE.md', 'docs/research/ROADMAP.md',
                                         'docs/research/CAMPAIGN_OPERATIONS.md', 'tools/campaign',
                                         ':(exclude)tools/campaign/tests/test_ops01b.py').encode()
    ident = {'schema': 'ops01b-handoff/1', 'assignment': 'OPS01B', 'repository': 'margin-trading',
             'branch': 'engineering/campaign-operations-ops01b', 'commit': commit,
             'base': git(a.repo, 'rev-parse', a.base).strip(), 'gate': 'Gate OPS01B', 'paths': PATHS,
             'toolDigest': 'e566dae3817bd59cd3d20cbf87b1d1cb48ac84ed45e64518bf0cc2660808ab9b',
             'files': len(files) + 1}
    files['IDENTITY.json'] = (json.dumps(ident, indent=1, sort_keys=True) + '\n').encode()
    sums = ''.join(f'{hashlib.sha256(files[p]).hexdigest()}  {p}\n' for p in sorted(files))
    tsv = 'path\tbytes\tsha256\n' + ''.join(f'{p}\t{len(files[p])}\t{hashlib.sha256(files[p]).hexdigest()}\n'
                                            for p in sorted(files))
    files['SHA256SUMS'] = sums.encode()
    files['MANIFEST.tsv'] = tsv.encode()
    tmp = a.out + '.tmp'
    with zipfile.ZipFile(tmp, 'x', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in sorted(files):
            info = zipfile.ZipInfo(f'{TOP}/{p}', date_time=(2026, 12, 16, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, files[p])
    os.replace(tmp, a.out)
    h = hashlib.sha256(open(a.out, 'rb').read()).hexdigest()
    print(json.dumps({'zip': a.out, 'bytes': os.path.getsize(a.out), 'sha256': h, 'members': len(files),
                      'commit': commit}, indent=1))


main()
