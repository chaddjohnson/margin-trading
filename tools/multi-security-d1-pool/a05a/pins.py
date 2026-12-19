#!/usr/bin/env python3
"""Recursive pin checker (brief 2026-12-19 §3.4): every pin of a record, and of every JSON record it pins, must equal
the current bytes of its target. A pin is an object {"path", "sha256": <64 hex>} anywhere in a JSON document, or an
entry of a top-level {"files": {path: sha256}} map. Targets that are JSON documents are checked recursively (cycle-
safe). A pin whose role starts with "superseded" or that says "recurse": false is checked at its own level only (a
preserved historical snapshot is not re-validated through its own, possibly stale, nested pins). Placeholders such as
"<sha256>" are templates, not pins. A path outside the repository is refused. A changed target is diagnosed as a
PREFIX pin when the pinned hash equals the hash of a leading part of the current file (the v1 amendments defect).

  python3 -I -B pins.py check --root . FILE     (exit 0 clean, 1 stale)
"""
import argparse
import hashlib
import json
import os
import re
import sys

HEX = re.compile(r'^[0-9a-f]{64}$')


def _sha(b):
    return hashlib.sha256(b).hexdigest()


def iter_pins(doc, where=''):
    if isinstance(doc, dict):
        if isinstance(doc.get('path'), str) and isinstance(doc.get('sha256'), str) and HEX.match(doc['sha256']):
            yield where, doc['path'], doc['sha256'], doc
        files = doc.get('files') if where == '' else None
        if isinstance(files, dict):
            for p, h in files.items():
                if isinstance(h, str) and HEX.match(h):
                    yield f'/files[{p}]', p, h, {}
        for k, v in doc.items():
            if k == 'files' and where == '' and isinstance(v, dict):
                continue
            yield from iter_pins(v, f'{where}/{k}')
    elif isinstance(doc, list):
        for i, v in enumerate(doc):
            yield from iter_pins(v, f'{where}[{i}]')


def prefix_len(data, want, limit=1 << 20):
    """The length of the leading part of data whose sha256 is `want` (line boundaries and the full length checked)."""
    if len(data) > limit:
        return None
    cuts = [m.end() for m in re.finditer(rb'\n', data)]
    for n in cuts:
        if _sha(data[:n]) == want:
            return n
    for n in range(1, len(data)):  # small files: any byte boundary
        if len(data) <= 65536 and _sha(data[:n]) == want:
            return n
    return None


def stale_recursive(root, path, _seen=None, _chain=None):
    """Problems (empty = every pin current, recursively). `path` is repository-relative or absolute inside root."""
    root = os.path.realpath(root)
    _seen = set() if _seen is None else _seen
    _chain = [] if _chain is None else _chain
    full = os.path.realpath(path if os.path.isabs(path) else os.path.join(root, path))
    rel = os.path.relpath(full, root)
    out = []
    try:
        with open(full, 'rb') as f:
            raw = f.read()
        doc = json.loads(raw)
    except (OSError, ValueError):
        return out
    key = (rel, _sha(raw))
    if key in _seen:
        return out
    _seen.add(key)
    for where, p, want, meta in iter_pins(doc):
        chain = _chain + [rel]
        tgt = os.path.realpath(os.path.join(root, p))
        if os.path.isabs(p) or not (tgt == root or tgt.startswith(root + os.sep)):
            out.append({'chain': chain, 'pin': where, 'path': p, 'want': want, 'got': None,
                        'diagnosis': 'outside the repository (refused)'})
            continue
        if not os.path.exists(tgt):
            out.append({'chain': chain, 'pin': where, 'path': p, 'want': want, 'got': None, 'diagnosis': 'missing'})
            continue
        with open(tgt, 'rb') as f:
            data = f.read()
        got = _sha(data)
        if got != want:
            n = prefix_len(data, want)
            out.append({'chain': chain, 'pin': where, 'path': p, 'want': want, 'got': got,
                        'diagnosis': f'prefix pin: matches only the first {n:,} of {len(data):,} bytes' if n
                        else 'changed'})
            continue
        if str(meta.get('role', '')).startswith('superseded') or meta.get('recurse') is False:
            continue
        if p.endswith('.json'):
            out += stale_recursive(root, p, _seen, chain)
    return out


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    x = sp.add_parser('check')
    x.add_argument('--root', default='.')
    x.add_argument('file')
    a = ap.parse_args()
    P = stale_recursive(a.root, a.file)
    print(json.dumps({'file': a.file, 'stale': P}, indent=1, ensure_ascii=False))
    return 0 if not P else 1


if __name__ == '__main__':
    sys.exit(main())
