#!/usr/bin/env python3
"""Maintenance 01 (2026-12-05): the action ledger — every candidate group with its measurements, classification,
action, rationale, recovery and forecast; written BEFORE any action (plan) and completed after (result).

  python3 -I ledger.py <repo> <files-<phase>.tsv> <DRY_RUN_MANIFEST.json> <out LEDGER.csv> [<ACTIONS.jsonl>]

Measurements come from the inventory listing (allocated bytes, files, Git classes, newest mtime); the active-use check
is one system-wide `lsof` snapshot (any open file under the group's prefixes). With ACTIONS.jsonl, the result columns
(actual reclaimed bytes from statvfs, verification) are filled from the logged events.
"""
import csv, fnmatch, json, os, subprocess, sys, time

REPO, LIST, MAN, OUT = sys.argv[1:5]
ACT = sys.argv[5] if len(sys.argv) > 5 else None
os.chdir(REPO)
G = 2 ** 30
rows = []
for i, l in enumerate(open(LIST)):
    if i:
        p, c, b, a, m, *_ = l.rstrip('\n').split('\t')
        rows.append((p, c, int(b), int(a), m))
opened = subprocess.run(['lsof', '-n', '-w', '-F', 'n'], capture_output=True, text=True).stdout.splitlines()
opened = [l[1:] for l in opened if l.startswith('n/')]
man = json.load(open(MAN))
gsum = {g['id']: g for g in man['groups']}

# (id, patterns (fnmatch on repo-relative paths), owner, classification, action, rationale, references, recovery)
C = [
    ('D1', ['research/gpu-phase10/cache/restore/*'], 'gpu-phase10 (branch research/d1-downside-protection; COMPLETE)',
     'verified duplicate', 'remove (after sha256 = manifest original and retained .zst decompresses to the same bytes)',
     'read-only scratch restores of two A3 archives; the retained copy is .cache/vg-l0-full-joint/jobs/<job>/archive.sqlite.zst (2026-11-21 ARCHIVE_MANIFEST)',
     'tools/gpu-phase10/restore-archives.py (branch) wrote them; edge-subjects.py read them once; results tracked on the branch',
     'zstd -d <retained .zst> -o <path>; chmod 0444; or restore-archives.py on its branch'),
    ('Z1', ['research/gpu-phase3/cache/replay/*/archive.sqlite', 'research/gpu-phase3/cache/a3-qualify/*/archive.sqlite'],
     'gpu-phase3 (main; COMPLETE; acceptance superseded 6x)', 'unique completed evidence', 'lossless zstd in place (archive.sqlite -> .zst)',
     'inactive job archives; no reader in src/config/tests; digests committed (results/optimizer/*/archive-digest.json)',
     'tools/gpu-phase3/archive-digest.ts (completed recovery tool) only', 'zstd -d <a>.zst -o <a>; sha256 = ARCHIVE_INDEX'),
    ('Z2', ['research/gpu-phase4/cache/replay/*/archive.sqlite', 'research/gpu-phase4/cache/a3-qualify/*/archive.sqlite'],
     'gpu-phase4 (main; COMPLETE; gb4 never accepted)', 'unique completed evidence', 'lossless zstd in place',
     'inactive job archives; no live reader; digests committed', 'tools/gpu-phase4/archive-digest.ts only', 'zstd -d <a>.zst -o <a>'),
    ('Z3', ['research/gpu-phase2/cache/mini-opt/*/archive.sqlite', 'research/gpu-phase2/cache/a3-qualify/*/archive.sqlite'],
     'gpu-phase2 (main; COMPLETE; superseded)', 'unique completed evidence', 'lossless zstd in place',
     'inactive mini-optimization archives; results committed', 'none live', 'zstd -d <a>.zst -o <a>'),
    ('Z4', ['research/gpu-phase5/cache/replay/*/archive.sqlite'], 'gpu-phase5 (main; COMPLETE; superseded)',
     'unique completed evidence', 'lossless zstd in place', 'inactive final replays; evidence tracked; no live reader',
     'tools/gpu-phase5/archive-digest.ts only', 'zstd -d <a>.zst -o <a>'),
    ('Z5', ['research/gpu-phase6/cache/jobs/*/archive.sqlite'], 'gpu-phase6 (main; COMPLETE; superseded)',
     'unique completed evidence', 'lossless zstd in place (datasets, locks, owner/complete files kept)',
     'inactive campaign jobs; digests in results/jobs/*/archive-digest.json; Phase 12 record cites only results/campaign/summary.json',
     'campaign-verify.ts reads dataset/ and owner/complete files, not archives', 'zstd -d <a>.zst -o <a>'),
    ('Z6', ['research/gpu-phase7/cache/jobs/*/archive.sqlite'], 'gpu-phase7 (main; COMPLETE; record bb0e3fcf superseded)',
     'unique completed evidence', 'lossless zstd in place (FULL.gb2ds*, fixtures, datasets kept)',
     'inactive acceptance-campaign jobs; evidence tracked', 'tools/gpu-phase7/qualify-archives.ts (report tool; restore first)',
     'zstd -d <a>.zst -o <a>'),
    ('Z7', ['research/gpu-phase9/cache/jobs/*/archive.sqlite'], 'gpu-phase9 (main; COMPLETE; record 9ebb33ce superseded by P11, P12)',
     'unique completed evidence', 'RESERVE: lossless zstd only if free space after Z1-Z6 < 300 GiB',
     'inactive acceptance-campaign jobs', 'tools/gpu-phase9/qualify-archives.ts (report tool)', 'zstd -d <a>.zst -o <a>'),
    ('C01', ['research/gpu-phase8/cache/*'], 'gpu-phase8 (branch research/vg-l0-staged-trailing-stop record c02a8a92)',
     'unique completed evidence', 'defer (eligible for lossless zstd; target met without it)', 'branch record raw state; review pending', '-', '-'),
    ('C02', ['research/gpu-phase10/cache/jobs/*', 'research/gpu-phase10/cache/attempt-1/*'], 'gpu-phase10 (branch record 9dbf0962)',
     'unique completed evidence', 'defer (eligible for lossless zstd)', 'branch record raw state incl. failed attempt 1 (preserved evidence)', '-', '-'),
    ('R01', ['research/gpu-phase5/cache/a3-qualify/*'], 'gpu-phase5', 'protected or uncertain', 'retain',
     'input of compare tools behind carried evidence (2026-11-30 Category D); 1 GiB; conservative', '-', '-'),
    ('R02', ['research/gpu-phase[2-9]/cache/*', 'research/gpu-phase10/cache/*'], 'GPU phases', 'protected or uncertain',
     'retain (everything in these caches that is not in D1/Z1-Z7)',
     'datasets (.gb2ds*), FULL.gb2ds.json (npm test), captures (offline-check), fixtures, sustained, locks, owner/progress files',
     'src/manual-eval/tests/manualEval.test.ts; tools/data-boundaries/gpu-check.ts; tools/gpu-phase{4,5}/offline-check.ts, dataset-identity.ts', '-'),
    ('R03', ['research/gpu-phase*/build/*'], 'GPU phases', 'protected or uncertain', 'retain',
     'binaries: the only exact replays of each phase; gb12 is the accepted binary', 'verify-acceptance.sh', '-'),
    ('C03', ['research/vg-l0-staged-stop/cache/*'], 'vg-l0-staged-stop (branch; COMPLETE, awaiting review)',
     'unique completed evidence', 'defer (eligible for lossless zstd; hashes in the branch job-archives.sha256 stay valid after restore)',
     'official job archives, uncompressed', '-', '-'),
    ('C04', ['research/vg-l0-risk-envelope-stage-b/cache/*', 'research/vg-l0-risk-envelope-pilot/cache/*'], 'risk-envelope Stage B / pilot (COMPLETE)',
     'unique completed evidence', 'defer (eligible for lossless zstd)', 'uncompressed archives', '-', '-'),
    ('C05', ['research/vg-l0-n-successor/cache/*'], 'vg-l0-n-successor (COMPLETE)', 'unique completed evidence',
     'defer (pilot/engineering archives eligible for zstd)', 'official jobs already .zst; pilots 16.2 GiB uncompressed', '-', '-'),
    ('C06', ['research/msft-d1-growth/cache/*', 'research/gdx-d1-growth/cache/*', 'research/tsla-d1-growth/cache/*',
             'research/d1-downside-protection-campaign/cache/*', 'research/d1-downside-protection/cache/*', 'research/qqq-multi-hour-feasibility/cache/*'],
     'completed single-security studies / closed D1 downside-protection', 'unique completed evidence',
     'defer (jobs already .zst; pilots and per-job datasets are candidates for owner review)', 'MSFT U6: keep while under review', '-', '-'),
    ('C07', ['.cache/vg-d1-growth-expanded/*', '.cache/vg-d1-growth-joint/jobs/*', '.cache/vg-lifecycle-matched-optimization/jobs/*',
             '.cache/vg-l0-session-hold/jobs/*', '.cache/c4-gdx-growth-partner/jobs/*', '.cache/growth140-vgt-*/*', '.cache/vgt-d1-growth-joint/jobs/*',
             '.cache/growth-etf-screening/*', '.cache/gdx-growth-standalone/*', '.cache/vg-l0-risk-envelope-sensitivity/*'],
     'older studies in .cache', 'unique completed evidence', 'defer / retain (some archives are byte-pinned or read in place)',
     '3B pinned by the optimization-process audit; 5B read by shadow-eligibility parity; P3 C24 read by the diagnostic', '-', '-'),
    ('C08', ['research/gpu-phase*/results/raw-large/*'], 'GPU phases', 'unique completed evidence',
     'defer (JSONL dumps; P3 holds map references of committed bench verifications)', 'compare-tool inputs', '-', '-'),
    ('C09', ['research/study7-stability-first-d1/results/cache/*'], 'study7', 'reproducible disposable artifact (≈16 CPU-h)', 'defer', '-', '-', '-'),
    ('P01', ['research/multi-security-d1-pool/*'], 'MSD1 (ACTIVE: A03 pending)', 'protected or uncertain', 'retain unchanged',
     'active study: sealed A01/A02 records, doors, compressed job archives, pilots; brief §2', '-', '-'),
    ('P02', ['research/study9-phase-b/results/cache/*'], 'study9-phase-b', 'protected or uncertain', 'retain',
     'in-code retention statement (src/study9-phase-b/context.ts "retained, never deleted as cleanup")', '-', '-'),
    ('P03', ['.cache/storage-cleanup-2026-11-21/*'], '2026-11-21 cleanup', 'protected or uncertain',
     'retain (rollback bundles; purge needs authorization, not before 2026-12-21)', '-', '-', '-'),
    ('P04', ['data/*'], 'canonical market data', 'protected or uncertain', 'retain unchanged', 'licensed canonical data, vintages, BTCUSDT (unknown origin)', '-', '-'),
    ('P05', ['state/*'], 'Strategy Lab live state', 'protected or uncertain', 'retain unchanged', 'live service state', '-', '-'),
    ('P06', ['.git/*'], 'Git', 'protected or uncertain', 'retain unchanged (no gc/prune/repack)', '-', '-', '-'),
    ('P07', ['.cache/gpu-backend/*', '.cache/phenotype/*', '.cache/frozen-sources/*'], 'official preflight caches', 'protected or uncertain', 'retain', 'used by code and tests', '-', '-'),
]
assigned = {}
for p, c, b, a, m in rows:
    for cid, pats, *_ in C:
        if any(fnmatch.fnmatch(p, pat) for pat in pats):
            assigned.setdefault(cid, []).append((p, c, b, a, m))
            break
acts = [json.loads(l) for l in open(ACT)] if ACT and os.path.exists(ACT) else []
fields = ['id', 'paths', 'owner', 'allocated_bytes', 'allocated_GiB', 'files', 'git_classes', 'newest_mtime', 'open_now',
          'references', 'classification', 'action', 'rationale', 'recovery', 'forecast_peak_bytes', 'forecast_reclaim_bytes',
          'result', 'actual_reclaimed_bytes_statvfs', 'zst_kept_allocated_bytes', 'net_reclaimed_bytes', 'verification']
with open(OUT, 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields)
    w.writeheader()
    for cid, pats, owner, cls, action, why, refs, rec in C:
        r = assigned.get(cid, [])
        alloc = sum(x[3] for x in r)
        pref = [pat.split('*')[0] for pat in pats]
        op = sorted({o for o in opened if any(o.startswith(os.path.join(REPO, q)) for q in pref)})
        gs = gsum.get(cid)
        row = {'id': cid, 'paths': ' | '.join(pats), 'owner': owner, 'allocated_bytes': alloc, 'allocated_GiB': round(alloc / G, 3),
               'files': len(r), 'git_classes': ','.join(sorted({x[1] for x in r})), 'newest_mtime': max((x[4] for x in r), default=''),
               'open_now': len(op), 'references': refs, 'classification': cls, 'action': action, 'rationale': why, 'recovery': rec,
               'forecast_peak_bytes': int(gs['forecastPeakBytes']) if gs else 0,
               'forecast_reclaim_bytes': gs['forecastReclaimBytes'] if gs else 0}
        if gs and acts:
            mine = [x for x in acts if x.get('group') == cid]
            rem = [x for x in mine if x['event'] in ('z-removed', 'd-removed')]
            ver = [x for x in mine if x['event'] in ('z-verified', 'd-verified')]
            rt = [x for x in mine if x['event'] == 'z-restore-test']
            skip = [x for x in mine if x['event'].endswith('skip') or x['event'].endswith('stop')]
            if rem or skip:
                row['result'] = f'{len(rem)}/{gs["files"]} done; {len(skip)} skipped'
                row['actual_reclaimed_bytes_statvfs'] = sum(x['statvfsGain'] for x in rem)
                zk = sum(x.get('zstAllocated', 0) for x in ver if x['event'] == 'z-verified')
                row['zst_kept_allocated_bytes'] = zk
                row['net_reclaimed_bytes'] = row['actual_reclaimed_bytes_statvfs'] - zk
                diag = [x for x in mine if x['event'] == 'z-restore-test-diagnosis']
                row['verification'] = (f'{len(ver)} verified (sha256 + streamed decompression)'
                                       + (f'; restore tests: {sum(1 for x in rt if x["ok"])} PASS, {sum(1 for x in rt if not x["ok"])} FAIL' if rt else '')
                                       + ('; the FAIL was the consumer reference encoding (diagnosis logged; bytes identical), retried PASS' if diag else ''))
            else:
                row['result'] = 'not applied'
        w.writerow(row)
    # cross-cutting (not path-assigned): byte-identical per-job GPU dataset exports (.gb2ds), from the sha256 census
    hs = '.cache/storage-cleanup-2026-12-05/listings/gb2ds-sha256.txt'
    if os.path.exists(hs):
        al = {x[0]: x[3] for x in rows}
        byh = {}
        for l in open(hs):
            h, q = l.rstrip('\n').split('  ', 1)
            byh.setdefault(h, []).append(q)
        red = [q for qs in byh.values() for q in qs[1:]]
        ra = sum(al.get(q, 0) for q in red)
        w.writerow({'id': 'X01', 'paths': '*/dataset/*.gb2ds and other .gb2ds copies (cross-cutting; already counted in the rows above)',
                    'owner': 'many studies and GPU phases', 'allocated_bytes': ra, 'allocated_GiB': round(ra / G, 3), 'files': len(red),
                    'git_classes': 'ignored,untracked', 'classification': 'verified-duplicate candidates',
                    'action': 'defer: owner decision (job namespaces; one retained copy per hash; FULL exports are not regenerable without opening the validation window)',
                    'rationale': f'{sum(len(v) for v in byh.values())} files, {len(byh)} distinct sha256', 'references': 'job sidecars <door>.gb2ds.json pin each copy',
                    'recovery': 'copy back from the retained identical copy; or a deterministic re-export (training doors only)'})
    rest = [x for x in rows if not any(x in v for v in [])]
    claimed = {x[0] for v in assigned.values() for x in v}
    rest = [x for x in rows if x[0] not in claimed]
    ra = sum(x[3] for x in rest)
    w.writerow({'id': 'REST', 'paths': 'everything else in the project (tracked files, results, src, apps, node_modules, small caches)',
                'owner': 'project', 'allocated_bytes': ra, 'allocated_GiB': round(ra / G, 3), 'files': len(rest),
                'git_classes': ','.join(sorted({x[1] for x in rest})), 'classification': 'protected or uncertain', 'action': 'retain',
                'rationale': 'not a candidate', 'references': '-', 'recovery': '-'})
print(f'wrote {OUT}: {len(C)} rows; unassigned files in listing: {len(rows) - sum(len(v) for v in assigned.values())}')
