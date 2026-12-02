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


RECORD_LIMIT = 80_000_000


def record_of(job):
    # the sealed record a campaign job produced (Assignment 3, revision 2)
    import re
    if re.match(r'^(C19|C21|C23|C24)-(T\w+)-(broad|refine|informed)-(\w+)$', job): return os.path.join(STUDY, 'results', 'search', f'{job}.json')
    m = re.match(r'^qualify-(C\d\d)-(T\w+?)(-match)?$', job)
    if m: return os.path.join(STUDY, 'results', 'qualification', f'{m.group(1)}-{m.group(2)}{m.group(3) or ""}.json')
    m = re.match(r'^(C\d\d)-slice$', job)
    if m: return os.path.join(STUDY, 'results', 'slices', f'{m.group(1)}.json')
    if job == 'pilot-SL-D24': return os.path.join(STUDY, 'results', 'pilot', 'slice-engineering.json')
    if job == 'C24-validation-2': return os.path.join(STUDY, 'results', 'validation', 'validation.json')  # Assignment 4 (AM3)
    return None


def num(x):
    try:
        v = float(x)
        return v if v == v and abs(v) != float('inf') else None
    except (TypeError, ValueError):
        return None


def f0(x): return '—' if num(x) is None else f'{num(x):,.0f}'


def best(xs, key, hi=True):
    v = [num(x.get(key)) for x in xs]
    v = [y for y in v if y is not None]
    return f0((max if hi else min)(v)) if v else '—'


def results_summary(rec):
    # a compact, human-readable view of a sealed record's results (the full record is in the bundle)
    out = []
    kind = rec.get('kind', '')
    if kind == 'd1dp-campaign search job':
        out += ['', f'## Lanes ({len(rec.get("lanes", []))}; requested {rec.get("requested")}; cap {rec.get("cap")})', '',
                '| Lane | Requested | Islands | Stop | Feasible rung-3 | Best robust | Best centre net | Lowest p90 D1 (feasible) | Shortlist |',
                '|---|---:|---:|---|---:|---:|---:|---:|---:|']
        for l in rec.get('lanes', []):
            fe = [x for x in l.get('r3', []) if x.get('feasible')]
            out.append(f'| {l["key"]} | {l.get("requested")} | {len(l.get("islands", []))} | {l.get("extension", {}).get("stop", "")} | {len(fe)} | '
                       f'{best(fe, "robust")} | {best(fe, "net")} | {best(fe, "p90d1", False)} | {len(l.get("shortlist", []))} |')
    elif kind == 'd1dp-campaign qualification':
        ev = rec.get('evidence', [])
        out += ['', f'## Members ({len(ev)}; requested {rec.get("requested")})', '',
                '| Label | Id | Q1–Q6 | Centre net | Centre DD | Selection robust | Confirmation robust | Selection p90 D1 | Confirmation p90 D1 | Centre worst D1 (liq.) |',
                '|---|---|---|---:|---:|---:|---:|---:|---:|---:|']
        for e in sorted(ev, key=lambda e: -(num(e.get('selectRobust')) or -1e18)):
            d1 = e.get('d1', {})
            out.append(f'| {e.get("label")} | `{e.get("id")}` | {"pass" if e.get("qualified16") else "fail"} | {f0(e.get("centre", {}).get("net"))} | {f0(e.get("centre", {}).get("dd"))} | '
                       f'{f0(e.get("selectRobust"))} | {f0(e.get("confirmRobust"))} | {f0(d1.get("select", {}).get("p90"))} | {f0(d1.get("confirm", {}).get("p90"))} | {f0(d1.get("centre", {}).get("principalLossLiquidation"))} |')
    elif kind == 'd1dp-campaign fold slice':
        out += ['', f'## Slice {rec.get("slice")} rows ({len(rec.get("rows", []))})', '',
                '| Subject | Roles | Slice net | Slice DD | Whole net | Worst D1 loss in slice (marked) | Worst realized D1 | Nbhd breach share |',
                '|---|---|---:|---:|---:|---:|---:|---:|']
        for r in rec.get('rows', []):
            out.append(f'| {r.get("label")} | {"; ".join(r.get("roles", []))[:120]} | {f0(r.get("sliceNet"))} | {f0(r.get("sliceDd"))} | {f0(r.get("wholeNet"))} | '
                       f'{f0(r.get("d1", {}).get("worstD1PrincipalLossMarked"))} | {f0(r.get("d1", {}).get("worstD1Realized"))} | {r.get("neighbourhood", {}).get("breachShare")} |')
    return out


def write_zip(job, members, omitted_n):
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
    line = {'t': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'job': job, 'zip': os.path.relpath(out, REPO), 'bytes': len(data), 'sha256': sha(data), 'members': len(members), 'omitted': omitted_n}
    man = os.path.join(STUDY, 'results', 'bundles', 'BUNDLES.jsonl')
    os.makedirs(os.path.dirname(man), exist_ok=True)
    with open(man, 'a') as f: f.write(json.dumps(line) + '\n')
    print(json.dumps(line))


def bundle_record(path, name):
    # a record-only stage (round decision, refine-plan, trigger, selection, sequential, catalog): the sealed record, its
    # seals.jsonl lines and a summary
    p = path if os.path.isabs(path) else os.path.join(REPO, path)
    if not os.path.exists(p): raise SystemExit(f'{path}: no such record')
    with open(p, 'rb') as f: data = f.read()
    rel = os.path.relpath(p, REPO)
    seal_lines = [l for l in jl(os.path.join(STUDY, 'results', 'seals.jsonl')) if l.get('file') == rel]
    rec = json.loads(data)
    summary = [f'# {name} — stage record bundle', '', f'Record `{rel}` ({len(data)} bytes, sha256 `{sha(data)}`); built {time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}.',
               f'Sealed: {"yes" if seal_lines and seal_lines[-1]["sha256"] == sha(data) else "NO"} (seals.jsonl lines: {len(seal_lines)}). Kind: `{rec.get("kind", "?")}`.', '',
               '| Key | Summary |', '|---|---|']
    for k, v in rec.items():
        summary.append(f'| {k} | {json.dumps(v)[:300].replace("|", "/")} |')
    members = {f'record/{os.path.basename(p)}': data, 'seals.jsonl': ''.join(json.dumps(l) + '\n' for l in seal_lines).encode(),
               'SUMMARY.md': ('\n'.join(summary) + '\n').encode()}
    write_zip(name, members, 0)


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
        ('Engineering counts only (pilot: never selection evidence; no net or risk value reported).' if pilot else 'Job counts below; the sealed record and its results summary follow (development data only).'),
        '',
        '| Quantity | Value |', '|---|---:|',
        f'| device batches (receipts) | {len(rec)} |',
        f'| CPU-scored evaluations | {int(num(rec, "cpuScored"))} |',
        f'| telemetry samples | {len(tel)} |',
        f'| peak VRAM MiB | {max([float(t.get("memoryUsedMiB") or 0) for t in tel], default=0):.0f} |',
        f'| completion | `{json.dumps(comp)[:300]}` |',
    ]
    recp = record_of(job)
    if recp and os.path.exists(recp):
        with open(recp, 'rb') as f: rdata = f.read()
        rec = json.loads(rdata)
        summary += ['', f'Sealed record `{os.path.relpath(recp, REPO)}`: {len(rdata)} bytes, sha256 `{sha(rdata)}`.'] + results_summary(rec)
        if len(rdata) <= RECORD_LIMIT: members[f'record/{os.path.basename(recp)}'] = rdata
        else: omitted.append((os.path.relpath(recp, REPO), len(rdata), sha(rdata), 'over the record size limit'))
    members['SUMMARY.md'] = ('\n'.join(summary) + '\n').encode()
    members['OMITTED.md'] = ('# Omitted files (in the repository or on Apollo)\n\n| Path | Bytes | sha256 | Why |\n|---|---:|---|---|\n' +
                             ''.join(f'| `{p}` | {n} | `{h}` | {w} |\n' for p, n, h, w in omitted)).encode()
    write_zip(job, members, len(omitted))


args = sys.argv[1:]
if args[:1] == ['--study']:  # tests only: another study directory
    STUDY = os.path.abspath(args[1]); args = args[2:]
if args[:1] == ['--record']:  # a record-only stage: --record <path> <name>
    bundle_record(args[1], args[2])
else:
    for j in args: bundle(j)
