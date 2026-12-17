#!/usr/bin/env python3
"""Run the small end-to-end example campaign (examples/example-campaign.template.json) on this host.

It renders the template into a temporary work directory, starts a TRANSIENT watchdog timer on a temporary campaign
root (never the production watchdog), initializes and starts the campaign, waits for its terminal state, prints the
status (including the storage-maintenance record, policy 2.2.0), stops its own units and removes its own temporary
files (--keep keeps them). Synthetic data only.

  python3 tools/campaign/examples/run_example.py [--keep] [--timeout 600]
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL_DIR = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(TOOL_DIR))
CAMPAIGN = os.path.join(TOOL_DIR, 'campaign.py')


def node_path():
    p = shutil.which('node')
    if not p:
        sys.exit('node is not on PATH (the example runs the Node fixture)')
    return os.path.realpath(p)


def run(*args, check=True):
    cp = subprocess.run([sys.executable, '-I', '-B', CAMPAIGN] + list(args), capture_output=True, text=True)
    if check and cp.returncode != 0:
        sys.exit(f'campaign.py {" ".join(args)} failed ({cp.returncode}):\n{cp.stdout}{cp.stderr}')
    return cp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--keep', action='store_true')
    ap.add_argument('--timeout', type=int, default=600)
    a = ap.parse_args()
    base = os.path.join(os.path.expanduser('~/.cache/mt-campaign-example'), time.strftime('%Y%m%dT%H%M%SZ', time.gmtime()))
    work, root = os.path.join(base, 'work'), os.path.join(base, 'root')
    os.makedirs(work)
    with open(os.path.join(HERE, 'example-campaign.template.json')) as f:
        text = f.read()
    est = os.path.join(work, 'storage-estimate.json')  # the pinned storage estimate (policy 2.2.0)
    shutil.copyfile(os.path.join(HERE, 'example-storage-estimate.json'), est)
    with open(est, 'rb') as f:
        est_sha = hashlib.sha256(f.read()).hexdigest()
    text = text.replace('@REPO@', REPO).replace('@WORK@', work).replace('@NODE@', node_path()) \
        .replace('@PYTHON@', os.path.realpath(sys.executable)).replace('@ESTIMATE_SHA@', est_sha)
    mpath = os.path.join(base, 'manifest.json')
    with open(mpath, 'w') as f:
        f.write(text)
    unit = 'mtcex-watchdog'
    print(f'example under {base}')
    try:
        print(run('--root', root, 'init', mpath).stdout)
        print(run('--root', root, 'watchdog-transient', '--unit', unit, '--interval', '10', '--slice',
                  'mtcexctl.slice').stdout)
        time.sleep(3)
        print(run('--root', root, 'start', 'example-downstream').stdout)
        t0 = time.time()
        while time.time() - t0 < a.timeout:
            s = json.loads(run('--root', root, 'status', 'example-downstream', '--json').stdout)
            if s['state'] in ('complete', 'failed', 'blocked', 'stopped'):
                break
            time.sleep(5)
        print(run('--root', root, 'status', 'example-downstream').stdout)
        print(run('--root', root, 'events', 'example-downstream', '-n', '60').stdout)
        return 0 if s['state'] == 'complete' else 1
    finally:
        run('--root', root, 'stop', 'example-downstream', check=False)
        run('--root', root, 'watchdog-transient', '--unit', unit, '--stop', check=False)
        for sl in ('mtcexwork.slice', 'mtcexctl.slice'):
            subprocess.run(['/usr/bin/systemctl', '--user', 'stop', sl], capture_output=True)
        if not a.keep:
            shutil.rmtree(base, ignore_errors=True)
            print(f'removed {base}')


if __name__ == '__main__':
    sys.exit(main())
