"""MSD1-SD05 shared helpers (standard library only; no evaluation, no market data).

Canonical JSON, hashing, pinned inputs, canonical set names and the progress/disk helpers of the campaign stages.
The independent verifier (verify_independent.py) deliberately does NOT import this module.
"""
import gzip
import hashlib
import json
import math
import os
import subprocess

STUDY = 'research/multi-security-d1-pool/security-discovery05'
SD04 = 'research/multi-security-d1-pool/security-discovery04'
RULES_PATH = f'{STUDY}/RULES.json'
PROTOCOL_PATH = f'{STUDY}/PROTOCOL.md'
FREEZE_RECORD = f'{STUDY}/freeze/protocol-freeze.json'


class Sd05Error(Exception):
    """A reconciliation, pin or rule failure: the freeze stops (exit 4 in the stage wrappers)."""


def canonical(obj):
    """Canonical JSON bytes: sorted keys, compact separators, ASCII; non-finite numbers refused."""
    return json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=True, allow_nan=False).encode()


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def content_hash(obj):
    return sha256_bytes(canonical(obj))


def write_json(path, obj, pretty=True):
    """Write deterministic JSON (sorted keys); returns the file's sha256."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = (json.dumps(obj, sort_keys=True, indent=1, ensure_ascii=True, allow_nan=False) + '\n').encode() if pretty \
        else canonical(obj) + b'\n'
    tmp = path + '.tmp'
    with open(tmp, 'wb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)
    return sha256_bytes(data)


def read_json(path):
    if path.endswith('.gz'):
        with gzip.open(path, 'rt') as f:
            return json.load(f)
    with open(path) as f:
        return json.load(f)


def load_rules(repo, verify_freeze=True):
    """RULES.json, refusing any protocol or rules file that differs from the frozen record."""
    rules_file = os.path.join(repo, RULES_PATH)
    rules = read_json(rules_file)
    if verify_freeze:
        rec = read_json(os.path.join(repo, FREEZE_RECORD))
        for key, rel in (('protocol', PROTOCOL_PATH), ('rules', RULES_PATH)):
            got = sha256_file(os.path.join(repo, rel))
            if got != rec[key]['sha256']:
                raise Sd05Error(f'{rel} is {got[:12]}…, the freeze record pins {rec[key]["sha256"][:12]}…')
    return rules


def sealed_sums(repo, rules):
    """SD04's sealed CHECKSUMS.sha256 as {relative path: sha256}."""
    path = os.path.join(repo, rules['sealedChecksums'])
    base = os.path.dirname(rules['sealedChecksums'])
    out = {}
    with open(path) as f:
        for line in f:
            line = line.rstrip('\n')
            if not line:
                continue
            h, rel = line.split('  ', 1)
            out[f'{base}/{rel}'] = h
    return out


def verify_inputs(repo, rules):
    """Every pinned input exists, matches its pin and SD04's sealed checksum. Returns the pin list."""
    sums = sealed_sums(repo, rules)
    pins = []
    for inp in rules['inputs']:
        got = sha256_file(os.path.join(repo, inp['file']))
        if got != inp['sha256']:
            raise Sd05Error(f'input {inp["file"]} is {got[:12]}…, pinned {inp["sha256"][:12]}…')
        if sums.get(inp['file']) != got:
            raise Sd05Error(f'input {inp["file"]} does not match SD04 CHECKSUMS.sha256')
        pins.append({'file': inp['file'], 'sha256': got})
    return pins


def canonical_name(symbols, universe):
    """Canonical name of a set of tickers (universe order, '+'); refuses unknown tickers and repeats."""
    syms = list(symbols)
    if len(set(syms)) != len(syms):
        raise Sd05Error(f'repeated ticker in {syms}')
    unknown = [s for s in syms if s not in universe]
    if unknown:
        raise Sd05Error(f'unknown ticker(s) {unknown}')
    return '+'.join(sorted(syms, key=universe.index))


def parse_name(name, universe):
    """Canonical name of a textual set name ('GDX+DE' → 'DE+GDX')."""
    parts = [p.strip() for p in name.split('+')]
    if not parts or any(not p for p in parts):
        raise Sd05Error(f'malformed set name {name!r}')
    return canonical_name(parts, universe)


def usd(x, dp=2):
    """Dollar text with a true minus sign ('−$8,107'); None → 'unavailable'."""
    if x is None:
        return 'unavailable'
    v = f'{abs(x):,.{dp}f}'
    return ('−$' if x < 0 and float(v.replace(',', '')) != 0 else '$') + v


def wilson(k, n, z=1.959963984540054):
    """Wilson 95 % interval of k successes in n (None when n = 0)."""
    if n == 0:
        return None
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(max(0.0, c - h), 6), round(min(1.0, c + h), 6)]


# ----- campaign stage helpers (progress lines and disk admission; no-ops outside a campaign) -----

def progress(done, total, unit, ident=None):
    pf = os.environ.get('MT_PROGRESS_FILE')
    if not pf:
        return
    rec = {'kind': 'progress', 'done': done, 'total': total, 'unit': unit}
    if ident:
        rec['id'] = ident
    with open(pf, 'a') as f:
        f.write(json.dumps(rec) + '\n')


def disk_peak_gib():
    """The batch peak for disk admission: $SD05_DISK_PEAK_GIB (a finite number ≥ 0; the rehearsal sets a huge value to
    exercise a refusal), default 1 GiB (SD05 writes a few MiB)."""
    v = os.environ.get('SD05_DISK_PEAK_GIB', '1')
    try:
        x = float(v)
    except ValueError:
        raise Sd05Error(f'SD05_DISK_PEAK_GIB={v!r} is not a number')
    if not math.isfinite(x) or x < 0:
        raise Sd05Error(f'SD05_DISK_PEAK_GIB={v!r} is not a finite non-negative number')
    return v


def disk_admit(peak_gib):
    """`helper disk-admit` before a batch inside a campaign: only exit 0 permits the work. Outside a campaign: True."""
    tool, py = os.environ.get('MT_TOOL'), os.environ.get('MT_PYTHON')
    if not tool or not py:
        return True, 'not in a campaign (no admission helper)'
    r = subprocess.run([py, '-I', '-B', tool, 'helper', 'disk-admit', '--peak-gib', str(peak_gib)],
                       capture_output=True, text=True, timeout=120)
    return r.returncode == 0, f'exit {r.returncode}: {(r.stdout + r.stderr).strip()[:300]}'


def stop_requested():
    sf = os.environ.get('MT_STOP_FILE')
    return bool(sf and os.path.exists(sf))
