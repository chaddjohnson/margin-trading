#!/usr/bin/env python3
"""MSD1 sealed-record mode restorer (worktree hygiene; CLAUDE.md §4 / STORAGE_POLICY §7 practice).

Git does not keep the read-only bit. A fresh checkout or worktree leaves sealed records writable, and the sealed readers
(src/multi-security-d1-pool-sd04/banks.ts readSd03Sealed) then refuse them. tools/gpu-phase5/seal-protect.ts restores
the files of its own manifests; the MSD1 studies' own seal logs (security-discovery03/04/05 results/seals.jsonl) are not
among them. This tool restores mode 0444 ONLY for a file whose bytes equal the LAST sealed sha256 of its path in the
named seal log(s); a differing file is reported and never touched (never reseal changed content).

  restore_seal_modes.py --root <checkout> --seals <seals.jsonl> [...] [--apply] [--out report.json]
"""
import argparse
import hashlib
import json
import os
import stat
import sys


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True)
    ap.add_argument('--seals', nargs='+', required=True)
    ap.add_argument('--apply', action='store_true')
    ap.add_argument('--out')
    a = ap.parse_args()
    last = {}
    for s in a.seals:
        for line in open(os.path.join(a.root, s), encoding='utf-8'):
            if line.strip():
                e = json.loads(line)
                last[e['file']] = e['sha256']
    rep = {'kind': 'msd1 sealed-record mode restore', 'apply': a.apply, 'seals': a.seals, 'entries': len(last),
           'readOnly': 0, 'restored': 0, 'wouldRestore': 0, 'absent': [], 'differs': []}
    for f, want in sorted(last.items()):
        p = os.path.join(a.root, f)
        if not os.path.isfile(p):
            rep['absent'].append(f)
            continue
        if sha(p) != want:
            rep['differs'].append(f)
            continue
        mode = os.stat(p).st_mode
        if mode & 0o222 == 0:
            rep['readOnly'] += 1
        elif a.apply:
            os.chmod(p, stat.S_IMODE(mode) & ~0o222)
            rep['restored'] += 1
        else:
            rep['wouldRestore'] += 1
    out = json.dumps(rep, indent=1)
    if a.out:
        with open(a.out, 'w') as fh:
            fh.write(out + '\n')
    print(out)
    sys.exit(1 if rep['differs'] else 0)


if __name__ == '__main__':
    main()
