#!/usr/bin/env python3
"""Storage Maintenance 02 — the report's tables and compact manifests from the sealed plan, the transaction log and
the before/after measurements (read-only on the artifact tree).

  python3 -I report.py --task docs/storage-cleanup/2026-12-16

Writes into <task>/report/: SUMMARY.json (machine-readable), TABLES.md (the Markdown tables REPORT.md quotes),
ACTIONS.tsv (one row per planned action: outcome, hashes, bytes), RESTORE_MAP.tsv (every compressed file: its .zst, the
original sha256 and the restore command; every removed duplicate: its retained copy), EXCLUSIONS.tsv (every excluded
path with its reason). Bytes are exact integers; GiB = 2^30.
"""
import argparse
import collections
import hashlib
import json
import os

GiB = 2 ** 30


def gib(b):
    return f'{b / GiB:,.2f}'


def load_jsonl(p):
    with open(p) as f:
        return [json.loads(x) for x in f if x.strip()]


def read_du(p):
    out = {}
    with open(p) as f:
        for ln in f:
            if ln.strip():
                b, path = ln.rstrip('\n').split('\t', 1)
                out[path] = int(b)
    return out


def study_of(path):
    parts = path.split('/')
    if parts[0] == 'research':
        return parts[1]
    if parts[0] == '.cache':
        return '.cache/' + parts[1]
    return parts[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--task', required=True)
    a = ap.parse_args()
    T = a.task
    plan_p = os.path.join(T, 'plan', 'PLAN.json')
    with open(plan_p) as f:
        plan = json.load(f)
    plan_sha = hashlib.sha256(open(plan_p, 'rb').read()).hexdigest()
    log = load_jsonl(os.path.join(T, 'ledger', 'txlog.jsonl'))
    done = {}
    skips, fails = {}, []
    for r in log:
        if r.get('event') == 'done':
            done[r['action']] = r
        elif r.get('event') == 'skip':
            skips[r['action']] = r
        elif r.get('event') == 'failed':
            fails.append(r)
    out = os.path.join(T, 'report')
    os.makedirs(out, exist_ok=True)

    groups = collections.OrderedDict()
    studies = collections.OrderedDict()
    ops = collections.OrderedDict()
    rows, restore = [], []
    for act in plan['actions']:
        r = done.get(act['id'])
        state = 'done' if r else ('skip' if act['id'] in skips else 'pending')
        zst = (r or {}).get('zst') or {}
        freed = (r or {}).get('freedAllocBytes') or 0
        gain = (r or {}).get('statvfsGainBytes') or 0
        for key, agg in ((act['group'], groups), (study_of(act['path']), studies), (act['op'], ops)):
            g = agg.setdefault(key, collections.Counter())
            g['actions'] += 1
            g[state] += 1
            g['sourceBytes'] += act['bytes'] if r else 0
            g['zstBytes'] += zst.get('bytes') or 0
            g['freedAllocBytes'] += freed
            g['statvfsGainBytes'] += gain
        ret = act.get('retained') or {}
        rows.append([act['id'], act['group'], act['op'], act['path'], str(act['bytes']), act.get('sha256') or '',
                     state, str(zst.get('bytes') or ''), zst.get('sha256') or '', str(freed),
                     ret.get('path') or '', (skips.get(act['id']) or {}).get('why', '')])
        if r and act['op'] == 'compress':
            restore.append([act['path'], zst['path'], act['sha256'], str(act['bytes']),
                            f'test ! -e {act["path"]} && zstd -d {zst["path"]} -o {act["path"]} && '
                            f'sha256sum {act["path"]}'])
        elif r and act['op'] == 'remove-duplicate':
            restore.append([act['path'], '(removed duplicate)', act['sha256'], str(act['bytes']),
                            f'test ! -e {act["path"]} && cp --reflink=never {ret["path"]} {act["path"]} && '
                            f'sha256sum {act["path"]}'])
        elif r and act['op'] == 'remove-verified':
            restore.append([act['path'], '(permanently deleted; owner waiver, brief §3D)', act['sha256'],
                            str(act['bytes']), 'none: its member inventory is kept beside it'])

    def tsv(name, head, body):
        with open(os.path.join(out, name), 'w') as f:
            f.write('\t'.join(head) + '\n')
            for b in body:
                f.write('\t'.join(x.replace('\t', ' ') for x in b) + '\n')

    tsv('ACTIONS.tsv', ['action', 'group', 'op', 'path', 'bytes', 'sha256', 'state', 'zstBytes', 'zstSha256',
                        'freedAllocBytes', 'retainedPath', 'skipReason'], rows)
    tsv('RESTORE_MAP.tsv', ['path', 'archive', 'sha256', 'bytes', 'restore'], restore)
    tsv('EXCLUSIONS.tsv', ['path', 'reason'], [[x['path'], x['reason']] for x in plan['excluded']])

    def measure(which):
        d = os.path.join(T, 'measure', which)
        if not os.path.isdir(d):
            return None
        with open(os.path.join(d, 'statvfs.json')) as f:
            sv = json.load(f)
        return {'statvfs': sv, 'du': read_du(os.path.join(d, 'du-scopes.txt')),
                'time': open(os.path.join(d, 'time.txt')).read().strip()}

    before, after = measure('before'), measure('after')
    tot = collections.Counter()
    for g in groups.values():
        tot.update(g)
    summary = {'schema': 'sm02-report/1', 'plan': {'path': 'plan/PLAN.json', 'sha256': plan_sha,
                                                   'actions': len(plan['actions']), 'excluded': len(plan['excluded'])},
               'total': dict(tot), 'byGroup': {k: dict(v) for k, v in groups.items()},
               'byStudy': {k: dict(v) for k, v in studies.items()}, 'byOp': {k: dict(v) for k, v in ops.items()},
               'skips': [{'action': k, 'why': v.get('why')} for k, v in skips.items()], 'failures': fails,
               'before': before, 'after': after}
    if before and after:
        avail_delta = after['statvfs']['availBytes'] - before['statvfs']['availBytes']
        du_delta = {k: before['du'][k] - after['du'].get(k, 0) for k in before['du']}
        summary['observed'] = {'availDeltaBytes': avail_delta, 'duDeltaBytes': du_delta,
                               'freedAllocBytesLedger': tot['freedAllocBytes'],
                               'statvfsGainBytesLedger': tot['statvfsGainBytes'],
                               'discrepancyBytes': avail_delta - tot['freedAllocBytes']}
    with open(os.path.join(out, 'SUMMARY.json'), 'w') as f:
        json.dump(summary, f, indent=1)
        f.write('\n')

    md = ['## Savings by action group', '',
          '| Group | Actions | Done | Skipped | Source bytes (GiB) | .zst created (GiB) | Freed, allocated (GiB) |',
          '|---|---:|---:|---:|---:|---:|---:|']
    for k, g in list(groups.items()) + [('**Total**', tot)]:
        md.append(f'| {k} | {g["actions"]} | {g["done"]} | {g["skip"]} | {gib(g["sourceBytes"])} | '
                  f'{gib(g["zstBytes"])} | {gib(g["freedAllocBytes"])} |')
    md += ['', '## Savings by study (all groups)', '',
           '| Study / area | Actions | Done | Freed, allocated (GiB) | Freed (bytes) |', '|---|---:|---:|---:|---:|']
    for k, g in sorted(studies.items(), key=lambda kv: -kv[1]['freedAllocBytes']):
        md.append(f'| {k} | {g["actions"]} | {g["done"]} | {gib(g["freedAllocBytes"])} | {g["freedAllocBytes"]:,} |')
    md += ['', '## By operation', '', '| Operation | Actions | Done | Source (GiB) | .zst (GiB) | Freed (GiB) |',
           '|---|---:|---:|---:|---:|---:|']
    for k, g in ops.items():
        md.append(f'| {k} | {g["actions"]} | {g["done"]} | {gib(g["sourceBytes"])} | {gib(g["zstBytes"])} | '
                  f'{gib(g["freedAllocBytes"])} |')
    if before and after:
        o = summary['observed']
        md += ['', '## Before and after (identical scopes)', '',
               '| Measure | Before | After | Change |', '|---|---:|---:|---:|',
               f'| `/` available to the user (statvfs f_bavail × f_frsize), bytes | '
               f'{before["statvfs"]["availBytes"]:,} | {after["statvfs"]["availBytes"]:,} | {o["availDeltaBytes"]:+,} |',
               f'| `/` available, GiB | {gib(before["statvfs"]["availBytes"])} | '
               f'{gib(after["statvfs"]["availBytes"])} | {o["availDeltaBytes"] / GiB:+,.2f} |']
        for k in before['du']:
            md.append(f'| du -sB1 `{k}` | {before["du"][k]:,} | {after["du"].get(k, 0):,} | '
                      f'{-o["duDeltaBytes"][k]:+,} |')
        md += ['', f'Measured at {before["time"]} (before) and {after["time"]} (after). Ledger: freed allocated '
                   f'{o["freedAllocBytesLedger"]:,} B; per-action statvfs gains {o["statvfsGainBytesLedger"]:,} B; '
                   f'observed change in available bytes minus ledger = {o["discrepancyBytes"]:+,} B.']
    with open(os.path.join(out, 'TABLES.md'), 'w') as f:
        f.write('\n'.join(md) + '\n')
    print(json.dumps({'total': dict(tot), 'observed': summary.get('observed')}))


if __name__ == '__main__':
    main()
