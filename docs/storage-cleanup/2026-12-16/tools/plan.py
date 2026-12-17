#!/usr/bin/env python3
"""Storage Maintenance 02 (2026-12-17): the one-time cleanup PLANNER. Read-only on the artifact tree: it lists, stats
and hashes (full SHA-256 of every candidate and every retained copy) and writes one machine-readable plan in the
engine's format (tools/storage/storage_maintenance.py, schema mt-storage-plan/1). Scope and reasons: DECISIONS.md.

  python3 -I plan.py --root /home/chad/projects/margin-trading --evidence <task>/evidence --out <PLAN.json>
         [--engine <dir holding storage_maintenance.py>] [--reader <dir holding consumer-digest.ts>] [--node <abs>]

Groups (plan order = execution order): D (11-21 bundles), A:<study> (per-job datasets), B1 (staged-stop archives),
C:<phase> (GPU raw-large dumps), B:<group> (other completed archives).
"""
import argparse
import datetime
import glob
import hashlib
import json
import os
import re
import sys

ap = argparse.ArgumentParser()
ap.add_argument('--root', required=True)
ap.add_argument('--evidence', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--engine', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..',
                                                 'tools', 'storage'))
ap.add_argument('--reader')
ap.add_argument('--only', help='comma-separated group letters (D,A,B1,C,B) — partial plans for testing only')
ap.add_argument('--node', default='/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node')
args = ap.parse_args()
sys.path.insert(0, os.path.abspath(args.engine))
import storage_maintenance as SM  # noqa: E402

ROOT = os.path.realpath(args.root)
MiB = 2 ** 20
MIN_COMPRESS = 64 * MiB
DEV_END = '2024-12-31'
EXCLUDE_JOB = re.compile(r'validation|holdout|prospective|manual-eval', re.I)
OWNER = {
    'd1-downside-protection-campaign': 'origin/research/d1-downside-protection',
    'gpu-phase10': 'origin/research/d1-downside-protection',
    'msft-d1-growth': 'origin/research/msft-d1-growth',
    'vg-l0-staged-stop': 'origin/research/vg-l0-staged-trailing-stop',
    'gpu-phase8': 'origin/research/vg-l0-staged-trailing-stop',
}
plan_actions, excluded = [], []
WANT = set(args.only.split(',')) if args.only else {'D', 'A', 'B1', 'C', 'B'}
n = {'x': 0}


def rel(p):
    return os.path.relpath(p, ROOT)


def owner(study):
    return OWNER.get(study, 'main (origin/main)')


def add(rp, op, group, **kw):
    n['x'] += 1
    a = SM.make_action(ROOT, rp, op, f'{group.split(":")[0]}-{n["x"]:04d}', group=group, **kw)
    plan_actions.append(a)
    print(f'{a["id"]:10} {op:16} {a["bytes"]:>14,} {rp}', flush=True)
    return a


def excl(p, why):
    excluded.append({'path': p if not os.path.isabs(p) else rel(p), 'reason': why})


def job_of(rp):
    parts = rp.split('/jobs/', 1)
    return parts[0] + '/jobs/' + parts[1].split('/', 1)[0] if len(parts) == 2 else None


# ------------------------------------------------------------------------------------------------- D -----
bv = {}
with open(os.path.join(args.evidence, '2026-11-21-bundle-verified.jsonl')) as f:
    for ln in f:
        r = json.loads(ln)
        bv[r['group']] = r
Q = '.cache/storage-cleanup-2026-11-21/quarantine'
for g in ('H1', 'H2', 'H3', 'H4', 'H5', 'H6') if 'D' in WANT else ():
    rp = f'{Q}/{g}.tar.zst'
    r = bv[g]
    sha, nb = SM.sha256_file(os.path.join(ROOT, rp))
    if sha != r['bundleSha256'] or nb != r['bundleBytes']:
        excl(rp, f'sha256/bytes differ from the 11-21 bundle-verified record: kept for review')
        continue
    msha = SM.sha256_file(os.path.join(ROOT, f'{Q}/{g}.members.json'))[0]
    if msha != r['membersSha256']:
        excl(rp, 'its member list differs from the 11-21 record: kept for review')
        continue
    add(rp, 'remove-verified', f'D:{g}', sha=sha, members=f'{Q}/{g}.members.json', sidecars=[f'{Q}/{g}.members.json',
        f'{Q}/{g}.list'], **{'class': 'quarantine bundle (rollback copy of the 2026-11-21 cleanup)'},
        owner='cleanup/storage-2026-11-21 (docs/storage-cleanup/2026-11-21)',
        retention='quarantine until 2026-12-21; the owner waived it for H1–H6 (brief §3D, 2026-12-16): permanent '
                  'deletion now, no replacement quarantine, no later purge',
        deps='none live: only descriptive references (research/gpu-phase7/RESTORATION_REPORT.md §7; 11-30/12-05 '
             'audit inventories); members listed in the kept .members.json/.list',
        restore='none (permanent deletion authorized); the member inventory is kept beside it',
        expectedSavingBytes=r['bundleAllocated'])

# ------------------------------------------------------------------------------------------------- A -----
A_STUDIES = ['d1-downside-protection-campaign', 'tsla-d1-growth', 'gdx-d1-growth', 'msft-d1-growth',
             'vg-l0-n-successor']
FORCE_KEEP = {'research/d1-downside-protection-campaign/cache/jobs/C21-slice/dataset/D23.gb2ds'}
PAT = re.compile(r'^research/[^/]+/cache/jobs/([^/]+)/dataset/(D19|D21|D23|D24)\.gb2ds$')
for study in A_STUDIES if 'A' in WANT else []:
    base = os.path.join(ROOT, 'research', study, 'cache')
    allf = sorted(rel(p) for p in glob.glob(os.path.join(base, '**', '*.gb2ds'), recursive=True)
                  if os.path.isfile(p) and not os.path.islink(p))
    cands, others = [], []
    for rp in allf:
        m = PAT.match(rp)
        if not m:
            others.append(rp)
            continue
        if rp in FORCE_KEEP:
            others.append(rp)
            excl(rp, 'excluded by the brief (C21-slice D23); may serve as a retained copy')
            continue
        if EXCLUDE_JOB.search(m.group(1)):
            others.append(rp)
            excl(rp, 'a validation/holdout job directory: excluded')
            continue
        cands.append(rp)
    sizes = {os.path.getsize(os.path.join(ROOT, rp)) for rp in cands}
    sha = {}
    for rp in cands + [o for o in others if os.path.getsize(os.path.join(ROOT, o)) in sizes]:
        sha[rp] = SM.sha256_file(os.path.join(ROOT, rp))[0]
    groups = {}
    for rp in cands:
        sc = os.path.join(ROOT, rp + '.json')
        why = None
        try:
            s = SM.load_json(sc)
            if s.get('fileSha256') != sha[rp] or s.get('bytes') != os.path.getsize(os.path.join(ROOT, rp)):
                why = 'sidecar fileSha256/bytes differ from the file'
            elif s.get('door') != os.path.basename(rp)[:-6]:
                why = f'sidecar door {s.get("door")} ≠ file name'
            elif not isinstance(s.get('last'), str) or s['last'] > DEV_END:
                why = f'sidecar last {s.get("last")} is after the development window'
        except (OSError, ValueError) as e:
            why = f'sidecar unreadable: {e}'
        if why:
            excl(rp, why + ': kept')
            continue
        groups.setdefault(sha[rp], []).append(rp)
    for h, members in sorted(groups.items()):
        outside = sorted(o for o in others if sha.get(o) == h)
        pref = [o for o in outside if '/jobs/' not in o] + [o for o in outside if '/jobs/' in o]
        keep = pref[0] if pref else members[0]
        try:
            st = os.lstat(os.path.join(ROOT, keep))
            if st.st_nlink != 1 or os.path.islink(os.path.join(ROOT, keep)):
                raise ValueError('not a single-link regular file')
        except (OSError, ValueError) as e:
            for rp in members:
                excl(rp, f'retained copy {keep} unusable ({e}): kept')
            continue
        if keep in members:
            members = [m for m in members if m != keep]
            excl(keep, f'retained copy for its content (sha256 {h[:16]}…): kept')
        for rp in members:
            add(rp, 'remove-duplicate', f'A:{study}', sha=h, retained={'path': keep, 'sha256': h}, lock=job_of(rp),
                sidecars=[rp + '.json'], **{'class': 'verified duplicate (deterministic per-job dataset copy)'},
                owner=owner(study),
                retention='development-window dataset (sidecar last ≤ 2024-12-31); exportDataset is deterministic and '
                          'write-once; the sidecar is kept',
                deps='no tracked reference to per-job dataset paths on the owner branch (git grep); the job is '
                     'complete and its lock is taken at removal',
                restore=f'cp {keep} {rp}.tmp && sha256sum {rp}.tmp (= {h}) && mv -n {rp}.tmp {rp}; or re-export '
                        'with exportDataset (src/gpu-backend/dataset.ts, deterministic)')

# ------------------------------------------------------------------------------------------------- B1 / C / B ---
stage_rec = {}
with open(os.path.join(args.evidence, 'staged-stop-job-archives.sha256')) as f:
    for ln in f:
        if ln.strip():
            h, p = ln.split()
            stage_rec['research/vg-l0-staged-stop/' + p] = h
consumer = None
if args.reader:
    consumer = {'argv': [args.node, '--no-maglev', '--experimental-transform-types',
                         '--disable-warning=ExperimentalWarning', os.path.join(args.reader, 'consumer-digest.ts'),
                         '{file}'], 'cwd': args.reader, 'matchTables': {'rows': 'points', 'configs': 'configs'}}


def archives(pattern):
    return sorted(rel(p) for p in glob.glob(os.path.join(ROOT, pattern), recursive=True))


def b_group(group, study, patterns, retention, deps, readers=1, use_consumer=False, recorded=None):
    files = []
    for pat in patterns:
        for rp in archives(pat):
            full = os.path.join(ROOT, rp)
            if not os.path.isfile(full) or os.path.islink(full):
                continue
            if rp.startswith('research/multi-security-d1-pool/'):
                continue
            j = job_of(rp) or ''
            if EXCLUDE_JOB.search(j.rsplit('/', 1)[-1] if j else rp):
                excl(rp, 'validation/holdout material: excluded')
                continue
            if '/attempt-1/' in rp:
                excl(rp, 'Phase 10 attempt-1 preserved failure evidence (MANIFEST pins every path): excluded')
                continue
            sz = os.path.getsize(full)
            if sz < MIN_COMPRESS:
                continue
            if rp.endswith('.sqlite'):
                bad = [s for s in ('-wal', '-journal') if os.path.exists(full + s) and
                       (s == '-journal' or os.path.getsize(full + s) > 0)]
                if bad:
                    excl(rp, f'{bad} present (non-empty): live/unclean database, not touched')
                    continue
            files.append((sz, rp))
    rep = {rp for _, rp in sorted(files)[:readers]}
    for sz, rp in files:
        h = SM.sha256_file(os.path.join(ROOT, rp))[0]
        if recorded is not None:
            if rp in recorded and recorded[rp] != h:
                excl(rp, f'sha256 {h[:16]}… differs from the study record ({recorded[rp][:16]}…): kept for review')
                continue
        reader = 'sqlite' if rp.endswith('.sqlite') else ('jsonl' if rp.endswith('.jsonl') else
                                                         ('json' if rp.endswith('.json') else None))
        kw = {}
        if rp in rep and use_consumer and consumer and reader == 'sqlite':
            kw['consumer'] = consumer
        add(rp, 'compress', group, sha=h, lock=job_of(rp) if os.path.exists(os.path.join(ROOT, (job_of(rp) or '_'),
                                                                                        'job.lock')) else None,
            reader=reader, readerCheck=rp in rep, **{'class': 'unique completed evidence (lossless zstd in place)'},
            owner=owner(study), retention=retention, deps=deps,
            restore=f'test ! -e {rp} && zstd -d {rp}.zst -o {rp} && sha256sum {rp}  # must be {h}', **kw)


if 'B1' in WANT:
  b_group('B1:vg-l0-staged-stop', 'vg-l0-staged-stop',
        ['research/vg-l0-staged-stop/cache/jobs/*/archive.sqlite', 'research/vg-l0-staged-stop/cache/bench/jobs/*/archive.sqlite',
         'research/vg-l0-staged-stop/cache/dryrun/jobs/*/archive.sqlite'],
        'COMPLETE, awaiting review (READ_FIRST.md on research/vg-l0-staged-trailing-stop); archives are git-ignored '
        'cache, hashes recorded in reports/diagnostics/job-archives.sha256 (verified before compression; a restore '
        'reproduces them)',
        'resumable only through RESUME=1 of a completed job (reports/REPRODUCIBILITY.md §5): restore first; reader '
        'src/growth140-vgt-s8m/store.ts (blob 91857390 on the branch = main) checked on restored copies',
        readers=2, use_consumer=True, recorded=stage_rec)
for ph in range(2, 11) if 'C' in WANT else []:
    b_group(f'C:gpu-phase{ph}', f'gpu-phase{ph}', [f'research/gpu-phase{ph}/results/raw-large/**/*'],
            'git-ignored raw dumps of a completed, superseded GPU acceptance phase; no record allows a cross-phase '
            'copy to stand in, so each file is compressed losslessly in place (identical groups are reported)',
            'committed records cite these paths/hashes as provenance; no acceptance verifier reads them '
            '(verify-acceptance.sh checks tracked evidence only); restore reproduces the exact bytes', readers=1)
B = [
    ('B:gpu-phase8', 'gpu-phase8', ['research/gpu-phase8/cache/**/archive.sqlite']),
    ('B:gpu-phase9', 'gpu-phase9', ['research/gpu-phase9/cache/**/archive.sqlite']),
    ('B:gpu-phase10', 'gpu-phase10', ['research/gpu-phase10/cache/jobs/**/archive.sqlite']),
    ('B:vg-l0-risk-envelope-stage-b', 'vg-l0-risk-envelope-stage-b',
     ['research/vg-l0-risk-envelope-stage-b/cache/**/archive.sqlite']),
    ('B:vg-l0-risk-envelope-pilot', 'vg-l0-risk-envelope-pilot',
     ['research/vg-l0-risk-envelope-pilot/cache/**/archive.sqlite']),
    ('B:vg-l0-n-successor', 'vg-l0-n-successor', ['research/vg-l0-n-successor/cache/**/archive.sqlite']),
    ('B:msft-d1-growth', 'msft-d1-growth', ['research/msft-d1-growth/cache/**/archive.sqlite']),
    ('B:gdx-d1-growth', 'gdx-d1-growth', ['research/gdx-d1-growth/cache/**/archive.sqlite']),
    ('B:tsla-d1-growth', 'tsla-d1-growth', ['research/tsla-d1-growth/cache/**/archive.sqlite']),
    ('B:d1-downside-protection-campaign', 'd1-downside-protection-campaign',
     ['research/d1-downside-protection-campaign/cache/**/archive.sqlite']),
    ('B:.cache/c4-gdx-growth-partner', 'c4-gdx-growth-partner', ['.cache/c4-gdx-growth-partner/**/archive.sqlite']),
    ('B:.cache/growth140-vgt-stable', 'growth140-vgt-stable', ['.cache/growth140-vgt-stable/**/archive.sqlite']),
    ('B:.cache/vg-l0-session-hold', 'vg-l0-session-hold', ['.cache/vg-l0-session-hold/**/archive.sqlite']),
    ('B:.cache/vgt-d1-growth-joint', 'vgt-d1-growth-joint', ['.cache/vgt-d1-growth-joint/**/archive.sqlite']),
]
for g, study, pats in B if 'B' in WANT else []:
    b_group(g, study, pats,
            'completed study (or superseded acceptance phase); job archives are git-ignored cache kept as evidence: '
            'lossless zstd in place (STORAGE_POLICY.md class "unique completed evidence")',
            'no tracked reader opens this path in place on any branch (git grep of every origin branch, '
            'evidence/candidate-path-references.txt: provenance hashes only); job lock taken where present',
            readers=1)

plan = {'schema': SM.SCHEMA_PLAN, 'id': 'storage-maint-02-2026-12-17', 'created':
        datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'root': ROOT, 'git': True,
        'brief': 'docs/storage-cleanup/2026-12-16/brief/BRIEF.md', 'decisions': 'docs/storage-cleanup/2026-12-16/DECISIONS.md',
        'actions': plan_actions, 'excluded': excluded}
bad = SM.validate_plan(plan)
if bad:
    print('INVALID PLAN:\n  ' + '\n  '.join(bad), file=sys.stderr)
    sys.exit(3)
SM.write_json(args.out, plan, mode=0o444)
tot = {}
for a in plan_actions:
    g = tot.setdefault(a['group'], [0, 0])
    g[0] += 1
    g[1] += a['allocBytes']
print(json.dumps({'actions': len(plan_actions), 'excluded': len(excluded),
                  'groups': {k: {'actions': v[0], 'allocGiB': round(v[1] / 2 ** 30, 3)} for k, v in tot.items()}},
                 indent=1))
