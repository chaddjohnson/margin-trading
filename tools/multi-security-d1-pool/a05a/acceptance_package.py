#!/usr/bin/env python3
"""MSD1 A05A — the minimum compliant REAL engineering-acceptance package (brief 2026-12-19 §1, §7): a line-item request,
generated deterministically from the frozen job matrix, the MINI schedule (src/multi-security-d1-pool-a05a/context.ts
`msd1-a05a-mini/1`), SD04's sealed C19 selections and the GPU acceptance record. It authorizes NOTHING: it is the
request the owner may approve, item by item. Reads no market data (sealed research records and configuration only).

  acceptance_package.py --root <checkout> --base <commit> --out-dir <dir>

Writes ACCEPTANCE_REQUEST.json (machine-readable, every number) and ACCEPTANCE_REQUEST.md (the request text).
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

STUDY = 'research/multi-security-d1-pool'
A05A = f'{STUDY}/assignment05a'
MATRIX = f'{A05A}/preparation/plan/job-matrix.json'
SD04 = f'{STUDY}/security-discovery04/results'
SCHEMA = 'msd1-a05a-acceptance-request/1'

# MINI (context.ts MINI, msd1-a05a-mini/1): core 352 + selection 64; gate 28 parity subjects + 1 smoke
MINI = {'version': 'msd1-a05a-mini/1', 'core': 352, 'selection': 64, 'gate': 29, 'perConfirmed': 34, 'k': 4,
        'nbhd': 16}
SEARCH_JOB = MINI['core'] + MINI['selection']            # 416 requested
GPU_SEARCH_JOB = SEARCH_JOB + MINI['gate']               # 445 charged per official MINI search attempt
PER_JOB_GPU_S = 60                                       # planned worst per MINI job (P0 worst 38 s per gate-only job)
JOB_HARD_STOP_S = 120                                    # any job reaching this stops the acceptance
CEILINGS = {'requestedEvaluations': 50_000_000, 'gpuJobSeconds': 144_000}


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def sealed_sd04(root, rel):
    want = None
    for line in open(os.path.join(root, SD04, 'seals.jsonl'), encoding='utf-8'):
        if line.strip():
            e = json.loads(line)
            if e['file'] == rel:
                want = e['sha256']
    p = os.path.join(root, rel)
    if not want or sha(p) != want:
        raise SystemExit(f'{rel}: not equal to its SD04 seal')
    return json.load(open(p)), want


def parity_branch(root, base):
    r = json.load(open(os.path.join(root, 'config/gpu-backend/acceptance.json')))
    pinned = {f['path'] for g in ('cpu', 'cuda', 'host') for f in r['compat'][g]['files']}
    policy = {f['path'] for f in r['policy']['files']}
    extras = {'src/gpu-jobs/jobs.ts', 'src/gpu-jobs/lock.ts', 'src/gpu-jobs/cli.ts', 'src/gpu-jobs/tests/jobs.test.ts',
              'src/gpu-jobs/tests/jobChild.ts'}
    out = subprocess.run(['git', '-C', root, 'diff', '--name-only', f'{base}', '--'], capture_output=True, text=True,
                         check=True).stdout.split()
    out += subprocess.run(['git', '-C', root, 'ls-files', '--others', '--exclude-standard'], capture_output=True,
                          text=True, check=True).stdout.split()
    changed = sorted(set(out))
    hit_eval = sorted(set(changed) & pinned)
    hit_enf = sorted(set(changed) & (policy | extras))
    branch = '§2 (full cycle)' if hit_eval else ('§2a (enforcement only)' if hit_enf else 'neither §2 nor §2a')
    return {'base': base, 'changedFiles': len(changed), 'evaluationManifestHits': hit_eval,
            'enforcementHits': hit_enf, 'branch': branch, 'recordSha256': sha(os.path.join(
                root, 'config/gpu-backend/acceptance.json')), 'compatDigest': r['compat']['digest'],
            'changedSrcDirs': sorted({'/'.join(p.split('/')[:2]) for p in changed if p.startswith(('src/', 'tools/'))})}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--root', required=True)
    ap.add_argument('--base', required=True)
    ap.add_argument('--out-dir', required=True)
    a = ap.parse_args()
    root = os.path.abspath(a.root)
    m = json.load(open(os.path.join(root, MATRIX)))
    books = {j['composition']: j['books'] for j in m['search']}
    sel, sel_sha = sealed_sd04(root, f'{SD04}/C19/selection.json')
    sd04 = {x['subset']: x['selected'] for x in sel['subsets']}
    G45 = ['SD05-01', 'SD05-12', 'SD05-24', 'SD05-32', 'SD05-38']  # one composition per size (registry order)
    for c in G45:
        if not sd04.get('+'.join(books[c])):
            raise SystemExit(f'{c}: no SD04 C19 selection (G5 subject)')
    d19 = sorted({b for c in G45 for b in books[c]}, key=lambda s: ['DE', 'GDX', 'IBB', 'XME', 'XLB', 'EWA', 'SLV',
                                                                       'XLV', 'KBE', 'XBI', 'ITB'].index(s))
    door_files = [{'symbol': s, 'door': 'D19'} for s in d19] + [{'symbol': 'DE', 'door': 'D21'}]

    ea1 = [f'a05a-ea-C19-SD05-38-{arm}' for arm in ('seeded', 'unseeded', 'plain')] + ['a05a-ea-C19-SD05-01-unseeded']
    items = [
        {'id': 'EA-0', 'title': 'preflight (no evaluation)', 'gates': ['G1 (pins)'],
         'what': ['research-preflight for the study; repository acceptance record in force',
                  'tools/gpu-backend/verify-acceptance.sh --rebuild --expect-record-sha256 76ff80fd… (reproducible gb14 '
                  'build, CPU compile only; binary sha256 3bdfc8bd… required)',
                  f'door pins: read and verify {len(door_files)} SD03 verified prefix files (size, sha256, last row, '
                  'splits, sessions) — the ONLY market-data reads of the package',
                  'host admission (MemAvailable ≥ stage MemoryHigh + 8 GiB; disk ≥ 120 GiB; VRAM headroom ≥ 3,072 MiB); '
                  'HG-2 tool snapshot verified'],
         'gpuRequested': 0, 'cpuRequested': 0, 'gpuJobs': 0},
        {'id': 'EA-1', 'title': 'official MINI searches on D19 (GPU)', 'gates': ['G1', 'G3', 'G6'],
         'jobs': ea1, 'perJob': {'requested': SEARCH_JOB, 'gate': MINI['gate'], 'charged': GPU_SEARCH_JOB},
         'what': ['openOfficialGpuSession → GpuPool → EvalLab via openJob; seeded arm imports its real C19 seed '
                  'manifest; plain arm without emergency/cap; 5-book and 1-book domains; MINI schedule'],
         'gpuRequested': len(ea1) * GPU_SEARCH_JOB, 'cpuRequested': 0, 'gpuJobs': len(ea1)},
        {'id': 'EA-2', 'title': 'CPU-reference mini-optimization (parity-test)', 'gates': ['parity'],
         'jobs': [j + '-cpuref' for j in ea1],
         'what': ['the same four job definitions on the CPU reference evaluator; every requested record, the optimizer '
                  'state and the shortlist/selection must equal the GPU run bit for bit'],
         'gpuRequested': 0, 'cpuRequested': len(ea1) * SEARCH_JOB, 'gpuJobs': 0},
        {'id': 'EA-3', 'title': 'G8 determinism repeat + G7 official-backend faults', 'gates': ['G7', 'G8'],
         'control': 'a05a-ea-C19-SD05-38-unseeded (EA-1)',
         'runs': [{'run': 'repeat', 'attempts': 1},
                  {'run': 'graceful stop at 150 fresh, resume', 'attempts': 2},
                  {'run': 'SIGKILL of the D1 job unit at 250 fresh, resume', 'attempts': 2},
                  {'run': 'SIGKILL of the job\'s own GPU server child at 100 fresh (lost server), resume', 'attempts': 2}],
         'what': ['each attempt charged its planned bound + gate (conservative); resumed results, records and '
                  'optimizer state must equal the control; no double charge of one attempt, no free retry'],
         'gpuRequested': 7 * GPU_SEARCH_JOB, 'cpuRequested': 0, 'gpuJobs': 7},
        {'id': 'EA-4', 'title': 'MINI confirmation SD05-38 C19 (GPU) + CPU reference', 'gates': ['G1', 'G3', 'G6'],
         'jobs': ['a05a-ea-C19-SD05-38-confirm'],
         'what': [f'pooled k = {MINI["k"]} × {MINI["perConfirmed"]} = {MINI["k"] * MINI["perConfirmed"]}; arm-leader '
                  f'supplement ≤ 3 × {MINI["perConfirmed"]} = {3 * MINI["perConfirmed"]}; causal reruns ≤ 5 + 1; gate 29; '
                  'the same non-gate items on the CPU reference, bit for bit'],
         'gpuRequested': MINI['k'] * MINI['perConfirmed'] + 3 * MINI['perConfirmed'] + 6 + MINI['gate'],
         'cpuRequested': MINI['k'] * MINI['perConfirmed'] + 3 * MINI['perConfirmed'] + 6, 'gpuJobs': 1},
        {'id': 'EA-5', 'title': 'identities and causal access (CPU reference)', 'gates': ['G2', 'G4', 'G5'],
         'what': ['G4: SD05-38\'s SD04 C19 selection with all but one book disabled (5) = each member\'s standalone '
                  '1-book run on its own door (5)',
                  'G5: SD04\'s sealed C19 selection of SD05-01/-12/-24/-32/-38 evaluated on the A05A own door (5) = '
                  'SD04\'s sealed superset-door row',
                  'G2: 8 SD05-01 candidates (EA-1 shortlist + seeds) on D19 and on D21: every decision on or before '
                  '2019-12-31 identical (16)'],
         'gpuRequested': 0, 'cpuRequested': 10 + 5 + 16, 'gpuJobs': 0},
    ]
    gpu = sum(i['gpuRequested'] for i in items)
    cpu = sum(i['cpuRequested'] for i in items)
    jobs = sum(i['gpuJobs'] for i in items)
    retry = {'gpuRequested': GPU_SEARCH_JOB, 'cpuRequested': SEARCH_JOB, 'gpuJobs': 1,
             'rule': 'at most ONE automatic retry in the whole package, of a scientifically neutral, classified '
                     'failure (e.g. a transient unit start failure before any evaluation); never of a safety, integrity, '
                     'authorization, parity or budget failure'}
    maxima = {'gpuRequestedEvaluations': gpu + retry['gpuRequested'],
              'cpuReferenceEvaluations': cpu + retry['cpuRequested'],
              'requestedEvaluations': gpu + cpu + retry['gpuRequested'] + retry['cpuRequested'],
              'gpuJobs': jobs + retry['gpuJobs'],
              'gpuJobSeconds': (jobs + retry['gpuJobs']) * PER_JOB_GPU_S * 3 // 2,
              'perJobHardStopSeconds': JOB_HARD_STOP_S,
              'cpuWallMinutes': 90, 'totalWallHours': 4, 'storageGiB': 3,
              'marketDataFiles': len(door_files)}
    out = {
        'schema': SCHEMA, 'status': 'REQUEST — nothing is authorized until the owner approves these itemized limits',
        'parity': parity_branch(root, a.base),
        'sd04SelectionC19': {'file': f'{SD04}/C19/selection.json', 'sha256': sel_sha},
        'mini': MINI, 'dataScope': {'doors': ['D19', 'D21'], 'files': door_files,
                                    'refused': 'D23, D24, FULL, any 2025+ data, validation inputs, refreshed data'},
        'subjects': {'search': ea1, 'confirmation': ['SD05-38 C19'], 'G4': ['SD05-38'], 'G5': G45, 'G2': ['SD05-01'],
                     'books': {c: books[c] for c in G45}},
        'items': items, 'totals': {'gpuRequested': gpu, 'cpuRequested': cpu, 'gpuJobs': jobs}, 'retry': retry,
        'maxima': maxima,
        'shareOfCeilings': {'requested': maxima['requestedEvaluations'] / CEILINGS['requestedEvaluations'],
                            'gpuJobSeconds': maxima['gpuJobSeconds'] / CEILINGS['gpuJobSeconds']},
        'stopConditions': [
            'any GPU ≠ CPU difference in a compared record, state or selection (parity)',
            'an official gate, attestation or acceptance-record failure (STALE), or a door pin mismatch',
            'any G2/G4/G5/G7/G8 mismatch',
            'actuals + open reservations + the next item\'s worst charge above an item maximum or a package maximum '
            '(checked before every job; never spend past a limit)',
            f'a GPU job reaching {JOB_HARD_STOP_S} s; CPU wall above 90 min; total wall above 4 h',
            'a host-guard hold or critical verdict (HG-2), MemAvailable < stage MemoryHigh + 8 GiB at admission, disk '
            '< 100 GiB (warn 120), VRAM headroom < 3,072 MiB, any D1 swap',
            'any attempt to open a door or file outside the data scope'],
        'execution': {
            'manifest': 'a separate supervised ACCEPTANCE-ONLY campaign manifest (policy 2.2.0), written only after '
                        'approval; terminal owner gate A05A-ENG; nothing later queued',
            'resources': 'one GPU job at a time; ≤ 8 host workers; slice MemoryHigh 44 GiB / MemoryMax 48 GiB, swap 0; '
                         'nice 10, idle I/O class',
            'tooling': 'the campaign tool snapshot of the approved commit (HG-2 host guard); the installed watchdog '
                       '(6726b14b…) is unchanged — it does not import the host guard',
            'cumulative': 'every charge counts toward 50,000,000 requested evaluations and 144,000 GPU-job seconds'},
        'pilotOnly': ['G1 on D23 and D24 (each official job runs its gate; first pilot job per door)',
                      'per-call rates by size × door (P1), worker/batch sweep (P2), confirmation-job sizing (P5), the '
                      'paired shared-host comparison (PA): timing only'],
        'resolution': 'P-E1 vs P4/G7: G7 (official-backend faults) and G8 (resume/rerun equivalence) are ENGINEERING '
                      'acceptance and run here in miniature (EA-3), with G2, G4 and G5 (EA-5); the pilot v2 drops '
                      'P3, P4, P6 and P7 and keeps only timing components. P-E1 is complete only after this package '
                      'passes; the pilot remains deferred (G3b).',
    }
    os.makedirs(a.out_dir, exist_ok=True)
    jp = os.path.join(a.out_dir, 'ACCEPTANCE_REQUEST.json')
    with open(jp, 'w') as f:
        f.write(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
    print(json.dumps({'maxima': maxima, 'totals': out['totals'], 'parity': out['parity']['branch'],
                      'sha256': sha(jp)}, ensure_ascii=False))


if __name__ == '__main__':
    sys.exit(main())
