#!/usr/bin/env python3
"""Build a handoff-shaped ZIP for the acceptance scenarios (synthetic; no market data).

  make_handoff.py --out PATH [--top bundle] [--corrupt] FILE...

Each FILE is stored under <top>/ by its base name, with a SHA256SUMS and a MANIFEST.tsv (path, bytes, sha256) beside
the files — the manifest the gate verifies on fresh extraction (policy 2.1.0 §16). `--corrupt` writes a SHA256SUMS
whose first hash does not match its file (the negative control: CRC-valid, manifest-invalid).
"""
import argparse
import hashlib
import os
import sys
import zipfile

sys.dont_write_bytecode = True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--top', default='bundle')
    ap.add_argument('--corrupt', action='store_true')
    ap.add_argument('files', nargs='+')
    a = ap.parse_args()
    if os.path.exists(a.out):
        raise SystemExit(f'{a.out} exists: a handoff archive is never overwritten')
    rows, sums = [], []
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    tmp = a.out + '.tmp'
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in a.files:
            with open(f, 'rb') as fh:
                data = fh.read()
            name = os.path.basename(f)
            h = hashlib.sha256(data).hexdigest()
            z.writestr(f'{a.top}/{name}', data)
            sums.append(f'{h}  {name}\n')
            rows.append(f'{name}\t{len(data)}\t{h}\n')
        if a.corrupt:
            sums[0] = '0' * 64 + sums[0][64:]
        z.writestr(f'{a.top}/SHA256SUMS', ''.join(sums))
        z.writestr(f'{a.top}/MANIFEST.tsv', 'path\tbytes\tsha256\n' + ''.join(rows))
    os.replace(tmp, a.out)
    with open(a.out, 'rb') as fh:
        print(f'{a.out} sha256 {hashlib.sha256(fh.read()).hexdigest()} ({len(a.files)} file(s), '
              f'manifest {"CORRUPT (negative control)" if a.corrupt else "ok"})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
