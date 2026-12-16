#!/usr/bin/env python3
"""Build and verify the OPS01A handoff ZIP from a COMMITTED tree (git archive), never from the working tree.
Derived from OPS01's builder (docs/engineering/campaign-operations-ops01/bundle/build_handoff_zip.py, unchanged).

  python3 -I -B docs/engineering/campaign-operations-ops01a/bundle/build_handoff_zip.py --repo . --commit <sha> \
      --base f6500133c --out docs/engineering/campaign-operations-ops01a/bundle/campaign-operations-ops01a-handoff.zip

Contents: the handoff directory (reports, brief, plan, checkpoint, evidence incl. the archived non-official runs), the
policy, the tool source, the documentation diff against the base, IDENTITY.json, EXCLUSIONS.md, MANIFEST.tsv (every
member's path, size and sha256; policy 2.0.0 §16) and SHA256SUMS. The archive is written deterministically (sorted
names, fixed timestamps) and then verified by a fresh extraction into a new temporary directory: every file's sha256
against SHA256SUMS, its size and sha256 against MANIFEST.tsv, and every repository file against the committed blob.
Standard library only.
"""
import argparse
import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile

HANDOFF = 'docs/engineering/campaign-operations-ops01a'
PATHS = [HANDOFF, 'docs/research/CAMPAIGN_OPERATIONS.md', 'tools/campaign', 'tools/storage/storage_preflight.py']
EDITED_DOCS = ['CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'docs/claude/context-recovery.md',
               'docs/research/CAMPAIGN_OPERATIONS.md', 'docs/research/STUDY_PROTOCOL_TEMPLATE.md',
               'docs/research/ROADMAP.md', 'tools/campaign']
BUNDLE = f'{HANDOFF}/bundle/'  # the ZIP never contains itself or the delivery record written after it


def excluded(name):
    return name.startswith(BUNDLE) and (name.endswith('.zip') or name.endswith('DELIVERY.md'))
FIXED = (2026, 12, 16, 0, 0, 0)


def git(repo, *a, binary=False):
    cp = subprocess.run(['/usr/bin/git', '-C', repo, *a], capture_output=True, check=True)
    return cp.stdout if binary else cp.stdout.decode()


def sha(b):
    return hashlib.sha256(b).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', required=True)
    ap.add_argument('--commit', required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    commit = git(a.repo, 'rev-parse', a.commit).strip()
    base = git(a.repo, 'rev-parse', a.base).strip()
    tar = git(a.repo, 'archive', '--format=tar', commit, '--', *PATHS, binary=True)
    files = {}
    with tarfile.open(fileobj=io.BytesIO(tar)) as t:
        for m in t.getmembers():
            if m.isfile() and not excluded(m.name):
                files['repo/' + m.name] = t.extractfile(m).read()
    diff = git(a.repo, 'diff', f'{base}..{commit}', '--', *EDITED_DOCS, binary=True)
    stat = git(a.repo, 'diff', '--stat', f'{base}..{commit}', binary=True)
    files['diffs/edited-docs.diff'] = diff
    files['diffs/branch-diffstat.txt'] = stat
    ident = {'schema': 'ops01a-handoff/1', 'assignment': 'OPS01A', 'gate': 'Gate OPS01A',
             'repository': 'margin-trading', 'commit': commit, 'base': base,
             'branch': 'engineering/campaign-operations-hardening', 'builtAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
             'paths': PATHS, 'files': len(files) + 3}
    files['IDENTITY.json'] = (json.dumps(ident, indent=1, sort_keys=True) + '\n').encode()
    files['EXCLUSIONS.md'] = (
        '# Excluded from this archive\n\n'
        '- Market data of any kind: none was read or produced by OPS01A (synthetic fixtures only); zero GPU\n'
        '  evaluations; no external notification sink; no reboot or logout.\n'
        '- Owner configuration outside the repository: `~/.config/margin-trading/` (notification sinks, tokens) and the\n'
        '  installed user units in `~/.config/systemd/user/` (their text is in `tools/campaign/campaignops/watchdog.py`).\n'
        '- Live campaign state (`~/.local/state/margin-trading/campaigns/`) and temporary fixture data (removed).\n'
        '- Secrets: none exist in the repository paths included here.\n'
        f'- `{BUNDLE}*.zip` and `{BUNDLE}DELIVERY.md`: the ZIP itself and its delivery record (written after it).\n'
        '- Nothing large: the acceptance evidence is the harness JSON matrices, attempt logs and event extracts\n'
        '  (text); the disposable campaign roots were removed after each run.\n'
        '\nVerify: `sha256sum -c SHA256SUMS` in the extracted directory (`MANIFEST.tsv` adds each size).\n').encode()
    files['MANIFEST.tsv'] = ('path\tbytes\tsha256\n' + ''.join(
        f'{n}\t{len(files[n])}\t{sha(files[n])}\n' for n in sorted(files))).encode()
    sums = ''.join(f'{sha(files[n])}  {n}\n' for n in sorted(files))
    files['SHA256SUMS'] = sums.encode()
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    tmp = a.out + '.tmp'
    with zipfile.ZipFile(tmp, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for n in sorted(files):
            zi = zipfile.ZipInfo('campaign-operations-ops01a-handoff/' + n, FIXED)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            z.writestr(zi, files[n])
    os.replace(tmp, a.out)
    # verify on a fresh extraction
    with tempfile.TemporaryDirectory(prefix='ops01a-zip-verify-') as d:
        with zipfile.ZipFile(a.out) as z:
            bad = z.testzip()
            if bad:
                sys.exit(f'CRC failure: {bad}')
            z.extractall(d)
        root = os.path.join(d, 'campaign-operations-ops01a-handoff')
        listed = {}
        for line in open(os.path.join(root, 'SHA256SUMS')):
            h, n = line.rstrip('\n').split('  ', 1)
            listed[n] = h
        on_disk = set()
        for dp, _dn, fn in os.walk(root):
            for f in fn:
                on_disk.add(os.path.relpath(os.path.join(dp, f), root))
        if on_disk - {'SHA256SUMS'} != set(listed):
            sys.exit(f'file set mismatch: {sorted(on_disk ^ (set(listed) | {"SHA256SUMS"}))[:10]}')
        for n, h in listed.items():
            with open(os.path.join(root, n), 'rb') as f:
                if sha(f.read()) != h:
                    sys.exit(f'sha256 mismatch after extraction: {n}')
        man = {}
        with open(os.path.join(root, 'MANIFEST.tsv')) as f:
            next(f)
            for line in f:
                n, size, h = line.rstrip('\n').split('\t')
                man[n] = (int(size), h)
        if set(man) != set(listed) - {'MANIFEST.tsv'}:
            sys.exit('MANIFEST.tsv does not list exactly the members of SHA256SUMS (besides itself)')
        for n, (size, h) in man.items():
            if os.path.getsize(os.path.join(root, n)) != size or listed[n] != h:
                sys.exit(f'MANIFEST.tsv mismatch after extraction: {n}')
        for n in listed:
            if n.startswith('repo/'):
                blob = git(a.repo, 'show', f'{commit}:{n[5:]}', binary=True)
                with open(os.path.join(root, n), 'rb') as f:
                    if f.read() != blob:
                        sys.exit(f'differs from the committed blob: {n}')
    with open(a.out, 'rb') as f:
        data = f.read()
    print(json.dumps({'zip': os.path.abspath(a.out), 'bytes': len(data), 'sha256': sha(data), 'files': len(listed) + 1,
                      'commit': commit,
                      'verified': 'fresh extraction: CRC, SHA256SUMS, MANIFEST.tsv sizes, committed blobs'}, indent=1))


if __name__ == '__main__':
    main()
