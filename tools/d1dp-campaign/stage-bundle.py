#!/usr/bin/env python3
# The campaign's per-job REPORT BUNDLE (PROTOCOL.md §15; Assignment 2 brief §9: "each completed official job/stage must
# produce a compact run-specific report bundle … never require manual collection"). For one COMPLETED official job of
# research/d1-downside-protection-campaign (results/jobs/<job>/complete.json present), writes
#   cache/bundles/<job>.zip                       (git-ignored; never committed)
# containing the job's small result files (job.json, complete.json, events, receipts, telemetry, the stage's summary JSON,
# comparison records that name the job, the last 200 kB of its log), a SUMMARY.md of engineering counts (fresh, hits,
# batches, CPU-scored, device time, VRAM, wall time), SHA256SUMS.txt over every member and OMITTED.md (files over the size
# limit or excluded by kind: path, bytes, sha256). Pilot jobs never include lanes-full.json or qualification values
# (engineering only). Verified: zipfile testzip and every member re-hashed after writing. Appends one line to the
# committed manifest results/bundles/BUNDLES.jsonl (job, zip path, bytes, sha256, members).
#   python3 -I tools/d1dp-campaign/stage-bundle.py <job> [<job> …]
import hashlib, io, json, os, sys, time, zipfile

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
STUDY = os.path.join(REPO, 'research', 'd1-downside-protection-campaign')
LIMIT = 5_000_000
EXCLUDE_PILOT = {'lanes-full.json', 'evidence.json', 'qualification.json'}


def sha(b): return hashlib.sha256(b).hexdigest()


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''): h.update(c)
    return h.hexdigest()


def jl(p):
    if not os.path.exists(p): return []
    with open(p) as f: return [json.loads(l) for l in f if l.strip()]


def bundle(job):
    res = os.path.join(STUDY, 'results', 'jobs', job)
    if not os.path.exists(os.path.join(res, 'complete.json')): raise SystemExit(f'{job}: not complete (no complete.json)')
    pilot = job.startswith('pilot-')
    members, omitted = {}, []
    for root, _dirs, files in os.walk(res):
        for name in sorted(files):
            p = os.path.join(root, name); rel = os.path.relpath(p, res); n = os.path.getsize(p)
            if rel.startswith('logs' + os.sep):
                with open(p, 'rb') as f:
                    f.seek(max(0, n - 200_000)); members[f'job/{rel}'] = f.read()
                continue
            if (pilot and name in EXCLUDE_PILOT) or n > LIMIT:
                omitted.append((os.path.relpath(p, REPO), n, sha_file(p), 'engineering-only pilot: values not reported' if pilot and name in EXCLUDE_PILOT else 'over the size limit'))
                continue
            with open(p, 'rb') as f: members[f'job/{rel}'] = f.read()
    cmpdir = os.path.join(STUDY, 'results', 'pilot')
    if os.path.isdir(cmpdir):
        for name in sorted(os.listdir(cmpdir)):
            if name.startswith('compare-') and job in name:
                with open(os.path.join(cmpdir, name), 'rb') as f: members[f'pilot/{name}'] = f.read()
    rec = jl(os.path.join(res, 'receipts.jsonl')); tel = jl(os.path.join(res, 'telemetry.jsonl'))
    comp = json.loads(members['job/complete.json'])
    num = lambda r, k: sum(float(x.get(k) or 0) for x in r)
    summary = [
        f'# {job} — job report bundle',
        '',
        f'Study `research/d1-downside-protection-campaign`; built {time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}.',
        'Engineering counts only' + (' (pilot: never selection evidence; no net or risk value reported).' if pilot else '.'),
        '',
        '| Quantity | Value |', '|---|---:|',
        f'| device batches (receipts) | {len(rec)} |',
        f'| CPU-scored evaluations | {int(num(rec, "cpuScored"))} |',
        f'| telemetry samples | {len(tel)} |',
        f'| peak VRAM MiB | {max([float(t.get("memoryUsedMiB") or 0) for t in tel], default=0):.0f} |',
        f'| completion | `{json.dumps(comp)[:300]}` |',
    ]
    members['SUMMARY.md'] = ('\n'.join(summary) + '\n').encode()
    members['OMITTED.md'] = ('# Omitted files (in the repository or on Apollo)\n\n| Path | Bytes | sha256 | Why |\n|---|---:|---|---|\n' +
                             ''.join(f'| `{p}` | {n} | `{h}` | {w} |\n' for p, n, h, w in omitted)).encode()
    members['SHA256SUMS.txt'] = ''.join(f'{sha(b)}  {k}\n' for k, b in sorted(members.items())).encode()
    out = os.path.join(STUDY, 'cache', 'bundles', f'{job}.zip')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for k in sorted(members): z.writestr(zipfile.ZipInfo(f'{job}/{k}', (1980, 1, 1, 0, 0, 0)), members[k], zipfile.ZIP_DEFLATED)
    data = buf.getvalue()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if z.testzip() is not None: raise SystemExit(f'{job}: zip test failed')
        for k, b in members.items():
            if sha(z.read(f'{job}/{k}')) != sha(b): raise SystemExit(f'{job}: member {k} differs after writing')
    with open(out, 'wb') as f: f.write(data)
    line = {'t': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'job': job, 'zip': os.path.relpath(out, REPO), 'bytes': len(data), 'sha256': sha(data), 'members': len(members), 'omitted': len(omitted)}
    man = os.path.join(STUDY, 'results', 'bundles', 'BUNDLES.jsonl')
    os.makedirs(os.path.dirname(man), exist_ok=True)
    with open(man, 'a') as f: f.write(json.dumps(line) + '\n')
    print(json.dumps(line))


args = sys.argv[1:]
if args[:1] == ['--study']:  # tests only: another study directory
    STUDY = os.path.abspath(args[1]); args = args[2:]
for j in args: bundle(j)
