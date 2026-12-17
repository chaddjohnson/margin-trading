"""Observe successive production watchdog passes (read-only): each new pass record in <root>/watchdog.json must come
from the expected snapshot's unit, at the normal interval, with no campaign-level error. Exits 0 after N successive
successful passes, 1 on the first bad pass, 2 on timeout.

usage: watch_passes.py <root> <expected-snapshot-dir> <N> <timeout-seconds>
"""
import json
import os
import subprocess
import sys
import time

root, snap, n, timeout = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4])
wj = os.path.join(root, 'watchdog.json')


def read():
    try:
        with open(wj) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def unit_exec():
    cp = subprocess.run(['systemctl', '--user', 'show', 'mt-campaign-watchdog.service', '-p', 'ExecStart', '--value'],
                        capture_output=True, text=True, timeout=30)
    return cp.stdout.strip()


t0 = time.time()
first = read() or {}
seen, last_pass, last_t = 0, first.get('passes'), None
print(f'start {time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())} passes={last_pass} t={first.get("t")}', flush=True)
while time.time() - t0 < timeout:
    time.sleep(2)
    w = read()
    if not w or w.get('passes') == last_pass:
        continue
    ex = unit_exec()
    errors = {c: a for c, a in (w.get('actions') or {}).items() if str(a).startswith('error')}
    checks = w.get('campaigns') or {}
    failing = {c: v for c, v in checks.items() if (v or {}).get('failures')}
    gap = None
    if last_t:
        from datetime import datetime
        f = lambda s: datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()  # noqa: E731
        gap = round(f(w['t']) - f(last_t), 1)
    ok = snap in ex and not errors and not failing and 'campaigns' in w and (gap is None or 50 <= gap <= 75)
    print(json.dumps({'pass': w.get('passes'), 't': w.get('t'), 'unit': w.get('unit'), 'gapSeconds': gap,
                      'snapshotInExecStart': snap in ex, 'actions': w.get('actions'), 'campaignErrors': errors,
                      'failingChecks': failing, 'ok': ok}, sort_keys=True), flush=True)
    if not ok:
        sys.exit(1)
    seen += 1
    last_pass, last_t = w.get('passes'), w.get('t')
    if seen >= n:
        print(f'{n} successive successful passes', flush=True)
        sys.exit(0)
print('timeout', flush=True)
sys.exit(2)
