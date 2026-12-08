#!/usr/bin/env python3
# MSD1-A04D throughput and storage ledger (brief §7). Reads ONLY A04D's own ledger, job receipts, storage actions, chain
# logs and the final-checks output; evaluates nothing, reads no market data.
#   python3 -I tools/multi-security-d1-pool/a04d/ledger_summary.py <repo> <final-checks.json>
# Output: research/multi-security-d1-pool/assignment04d/analysis/{throughput-storage.json, throughput-storage.md}
import collections
import json
import os
import re
import sys

repo, fc_path = sys.argv[1], sys.argv[2]
A = os.path.join(repo, 'research/multi-security-d1-pool/assignment04d')
fc = json.load(open(fc_path))
L = [json.loads(x) for x in open(os.path.join(A, 'results/ledger.jsonl'))]
order = ['S1', 'P0-DET', 'F19', 'F21', 'F23', 'F24', 'S1-SEL']
st = collections.OrderedDict((s, collections.Counter()) for s in order)
rss = collections.defaultdict(int)
for x in L:
    c = st[x['stage']]
    c['jobs'] += 1
    for k in ('planned', 'requested', 'fresh', 'archiveHits', 'paritySubjects', 'smoke'):
        c[k] += x[k]
    c['wallSeconds'] += x.get('wallSeconds') or 0
    rss[x['stage']] = max(rss[x['stage']], x.get('rssPeakMiB') or 0)
stages = []
for s, c in st.items():
    w = c['wallSeconds']
    stages.append({'stage': s, 'jobs': c['jobs'], 'planned': c['planned'], 'requested': c['requested'], 'fresh': c['fresh'],
                   'archiveHits': c['archiveHits'], 'gateItems': c['paritySubjects'] + c['smoke'], 'jobWallSeconds': round(w, 1),
                   'requestedPerSecond': round(c['requested'] / w, 1) if w else None, 'meanJobSeconds': round(w / c['jobs'], 1) if c['jobs'] else None,
                   'rssPeakMiB': rss[s]})

# chain step times from the chain logs (begin/end lines, clock UTC)
steps = []
for name in ('chain-p0.log', 'chain-main.log'):
    p = os.path.join(A, 'cache/logs', name)
    if not os.path.exists(p):
        continue
    begin = {}
    for line in open(p, errors='replace'):
        m = re.match(r'=== (\S+Z) begin (\S+):', line)
        if m:
            begin[m.group(2)] = m.group(1)
        m = re.match(r'=== (\S+Z) end \[(\d+)\] (\S+)', line)
        if m and m.group(3) in begin:
            steps.append({'log': name, 'step': m.group(3), 'begin': begin[m.group(3)], 'end': m.group(1), 'status': int(m.group(2))})

acts = [json.loads(x) for x in open(os.path.join(A, 'storage/JOB_ACTIONS.jsonl'))]
z = [a for a in acts if a['action'] == 'zstd']


def du(p):
    t = 0
    for r, _, fs in os.walk(p):
        for f in fs:
            try:
                t += os.lstat(os.path.join(r, f)).st_size
            except OSError:
                pass
    return t


st_vfs = os.statvfs('/')
res = {
    'kind': 'MSD1-A04D throughput and storage ledger (official GPU jobs; the NON-OFFICIAL CPU diagnostic apart)',
    'stages': stages,
    'totals': {
        'jobs': len(L),
        'requested': sum(x['requested'] for x in L),
        'fresh': sum(x['fresh'] for x in L),
        'archiveHits': sum(x['archiveHits'] for x in L),
        'gateItems': sum(x['paritySubjects'] + x['smoke'] for x in L),
        'ledgerCounted': fc['ledger']['counted'],
        'gpuEvaluationsIncludingInterruptedAttempts': fc['receipts']['gpuEvaluationsIncludingInterruptedAttempts'],
        'inFlightNotCompleted': fc['receipts']['inFlightNotCompleted'],
        'ceiling': 2_000_000,
        'jobWallSeconds': round(sum(x.get('wallSeconds') or 0 for x in L), 1),
    },
    'cpuDiagnostic': fc['cpuDiagnostic'],
    'chainSteps': steps,
    'storage': {
        'archives': len(z),
        'rawBytes': sum(a['bytes'] for a in z),
        'zstBytes': sum(a['zstBytes'] for a in z),
        'archivedPoints': sum(a['rows']['points'] for a in z),
        'rawBytesPerPoint': round(sum(a['bytes'] for a in z) / max(1, sum(a['rows']['points'] for a in z)), 1),
        'zstBytesPerPoint': round(sum(a['zstBytes'] for a in z) / max(1, sum(a['rows']['points'] for a in z)), 1),
        'restoreTested': sum(1 for a in z if a.get('restoreTest')),
        'uncompressedLeft': fc['storage']['uncompressedArchivesLeft'],
        'bytesOnDisk': {
            'cache/jobs (compressed archives, job sidecars)': du(os.path.join(A, 'cache/jobs')),
            'cache/datasets (D19 exports, write-once, git-ignored)': du(os.path.join(A, 'cache/datasets')),
            'results (sealed records, job directories; committed)': du(os.path.join(A, 'results')),
            'diagnostics (non-official CPU; committed)': du(os.path.join(A, 'diagnostics')),
            'cache/logs (git-ignored)': du(os.path.join(A, 'cache/logs')),
        },
        'monitorLowestAvailableGiB': fc['storage']['lowestAvailableGiB'],
        'monitorReadings': fc['storage']['monitorReadings'],
        'availableNowGiB': round(st_vfs.f_bavail * st_vfs.f_frsize / 2**30, 2),
    },
}
json.dump(res, open(os.path.join(A, 'analysis/throughput-storage.json'), 'w'), indent=1, ensure_ascii=False)

f = lambda x: f'{x:,}' if isinstance(x, int) else (f'{x:,.1f}' if isinstance(x, float) else str(x))
md = ['# MSD1-A04D throughput and storage ledger', '',
      'Generated by `tools/multi-security-d1-pool/a04d/ledger_summary.py` from `results/ledger.jsonl`, the job receipts,',
      '`storage/JOB_ACTIONS.jsonl`, the chain logs and `final_checks.py`. Official GPU jobs (one at a time, RTX 5090, gb14).', '',
      '| stage | jobs | planned | requested | fresh | archive hits | gate items | job wall s | requested/s | mean job s | peak RSS MiB |',
      '|---|---|---|---|---|---|---|---|---|---|---|']
for s in stages:
    md.append(f"| {s['stage']} | {s['jobs']} | {f(s['planned'])} | {f(s['requested'])} | {f(s['fresh'])} | {f(s['archiveHits'])} | {f(s['gateItems'])} | "
              f"{f(s['jobWallSeconds'])} | {f(s['requestedPerSecond'])} | {f(s['meanJobSeconds'])} | {f(s['rssPeakMiB'])} |")
t = res['totals']
md += ['', f"Totals: {t['jobs']} jobs; requested {f(t['requested'])} (fresh {f(t['fresh'])}, archive hits {f(t['archiveHits'])}); gate items "
       f"{f(t['gateItems'])}; ledger {f(t['ledgerCounted'])}; GPU evaluations including the interrupted attempts "
       f"{f(t['gpuEvaluationsIncludingInterruptedAttempts'])} of {f(t['ceiling'])}; {f(t['inFlightNotCompleted'])} items in flight when the GPU server "
       f"was killed (never completed); job wall {f(t['jobWallSeconds'])} s.", '',
       '| chain step | begin (UTC) | end (UTC) | status |', '|---|---|---|---|']
for s in steps:
    md.append(f"| {s['step']} | {s['begin']} | {s['end']} | {s['status']} |")
g = res['storage']
md += ['', f"Archives: {g['archives']} compressed at close ({g['restoreTested']} restore-tested), raw {f(g['rawBytes'])} B → zstd {f(g['zstBytes'])} B "
       f"for {f(g['archivedPoints'])} archived evaluations ({g['rawBytesPerPoint']} → {g['zstBytesPerPoint']} B each); uncompressed left: "
       f"{len(g['uncompressedLeft'])}.", '', '| location | bytes |', '|---|---|']
for k, v in g['bytesOnDisk'].items():
    md.append(f'| {k} | {f(v)} |')
md += ['', f"Storage monitor: {g['monitorReadings']} readings, lowest available {g['monitorLowestAvailableGiB']} GiB (reserve 100, warning 120); "
       f"available now {g['availableNowGiB']} GiB.", '']
open(os.path.join(A, 'analysis/throughput-storage.md'), 'w').write('\n'.join(md) + '\n')
print(json.dumps(res['totals']))
