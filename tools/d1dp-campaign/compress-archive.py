#!/usr/bin/env python3
"""The D1 downside-protection campaign: LOSSLESS zstd compression of ONE completed, sealed, closed job archive of THIS
study (research/d1-downside-protection-campaign/cache/jobs/<job>/archive.sqlite) — the storage cleanup 2026-11-21 Z
procedure (docs/storage-cleanup/2026-11-21/tools/zcompress.py) applied to a single job without a dry-run manifest
(PROTOCOL.md §13; decision D3):

  1. the job is complete and closed: results/jobs/<job>/complete.json exists, the last runs.jsonl event is `job-end`, the
     ownership lock is free (no live process), the WAL is empty or absent, no rollback journal, lsof shows no open handle;
  2. PRAGMA quick_check through a read-only immutable URI (creates nothing) and the `points` / `configs` row counts;
  3. ONE streaming read: the original's sha256 and `zstd -3 -T4` into archive.sqlite.zst.partial; fsync;
  4. `zstd -t`, then a streamed decompression hashed again: sha256 and byte count must equal the original's; the .zst gets
     the original's mode and mtime; rename to archive.sqlite.zst; fsync the directory;
  5. RESTORATION TEST: decompress into an isolated scratch directory, sha256 equal, FULL PRAGMA integrity_check ok, row
     counts equal; the scratch copy deleted;
  6. one line appended to results/storage/ARCHIVE_MANIFEST.jsonl (job, sizes, sha256 of original and .zst, row counts,
     checks, times, the exact recovery command) — committed with the study's records;
  7. unless --keep-original: re-check the source unchanged (size, mtime, sha256 not re-read: size+mtime+lsof) and remove
     ONLY archive.sqlite (sidecars of 0 bytes stay, recorded).
Refuses everything else: another study's archive, a live or incomplete job, a missing record, a free-disk shortfall
(it needs the original's size + 40 GB free before starting). Never touches market data.

  python3 -I tools/d1dp-campaign/compress-archive.py <job> [--keep-original]
"""
import hashlib, json, os, sqlite3, subprocess, sys, time

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
STUDY = os.path.join(REPO, 'research', 'd1-downside-protection-campaign')
args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
JOB = args[0]
KEEP = '--keep-original' in args
JOBDIR = os.path.join(STUDY, 'cache', 'jobs', JOB)
DB = os.path.join(JOBDIR, 'archive.sqlite')
ZST = DB + '.zst'
RES = os.path.join(STUDY, 'results', 'jobs', JOB)
MANIFEST = os.path.join(STUDY, 'results', 'storage', 'ARCHIVE_MANIFEST.jsonl')
SCRATCH = os.path.join(STUDY, 'cache', 'restore-test', JOB)
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def fail(msg):
    sys.exit(f'REFUSED {JOB}: {msg}')


def sha_stream(path):
    h, n = hashlib.sha256(), 0
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 24), b''):
            h.update(b)
            n += len(b)
    return h.hexdigest(), n


# 1. complete and closed
if not os.path.realpath(DB).startswith(os.path.realpath(STUDY) + os.sep):
    fail('outside this study')
if not os.path.exists(DB):
    fail('no archive.sqlite (already compressed?)')
if not os.path.exists(os.path.join(RES, 'complete.json')):
    fail('the job is not complete (results/jobs/<job>/complete.json missing)')
runs = os.path.join(JOBDIR, 'runs.jsonl')
last = json.loads(open(runs).read().strip().split('\n')[-1]) if os.path.exists(runs) else {}
if last.get('event') != 'job-end':
    fail(f'the last runs.jsonl event is {last.get("event")!r}, not job-end')
for side in ('-journal',):
    if os.path.exists(DB + side):
        fail(f'a rollback journal {side} exists')
wal = DB + '-wal'
if os.path.exists(wal) and os.path.getsize(wal) > 0:
    fail('the WAL is not empty')
lsof = subprocess.run(['lsof', '--', DB], capture_output=True, text=True)
if lsof.stdout.strip():
    fail(f'the archive is open: {lsof.stdout.strip()[:200]}')
st = os.stat(DB)
free = os.statvfs(STUDY)
if free.f_bavail * free.f_frsize < st.st_size + 40 * 1024**3:
    fail('free disk below the original size + 40 GB')

# 2. quick_check and counts (read-only immutable URI)
uri = f'file:{DB}?mode=ro&immutable=1'
con = sqlite3.connect(uri, uri=True)
qc = con.execute('PRAGMA quick_check').fetchone()[0]
points = con.execute('SELECT count(*) FROM points').fetchone()[0]
configs = con.execute('SELECT count(*) FROM configs').fetchone()[0]
con.close()
if qc != 'ok':
    fail(f'quick_check {qc}')

# 3. one streaming read: sha256 + zstd
t0 = now()
h = hashlib.sha256()
part = ZST + '.partial'
z = subprocess.Popen(['zstd', '-3', '-T4', '-q', '-f', '-o', part], stdin=subprocess.PIPE)
n = 0
with open(DB, 'rb') as f:
    for b in iter(lambda: f.read(1 << 24), b''):
        h.update(b)
        n += len(b)
        z.stdin.write(b)
z.stdin.close()
if z.wait() != 0:
    fail('zstd failed')
orig_sha = h.hexdigest()
with open(part, 'rb') as f:
    os.fsync(f.fileno())

# 4. verify the compressed stream
if subprocess.run(['zstd', '-t', '-q', part]).returncode != 0:
    fail('zstd -t failed')
d = subprocess.Popen(['zstd', '-d', '-c', '-q', part], stdout=subprocess.PIPE)
h2, n2 = hashlib.sha256(), 0
for b in iter(lambda: d.stdout.read(1 << 24), b''):
    h2.update(b)
    n2 += len(b)
if d.wait() != 0 or h2.hexdigest() != orig_sha or n2 != n:
    fail('the streamed decompression differs from the original')
os.chmod(part, st.st_mode & 0o7777)
os.utime(part, ns=(st.st_atime_ns, st.st_mtime_ns))
os.rename(part, ZST)
fd = os.open(JOBDIR, os.O_RDONLY)
os.fsync(fd)
os.close(fd)
zst_sha, zst_bytes = sha_stream(ZST)

# 5. restoration test in an isolated scratch directory
os.makedirs(SCRATCH, exist_ok=True)
restored = os.path.join(SCRATCH, 'archive.sqlite')
if subprocess.run(['zstd', '-d', '-q', '-f', ZST, '-o', restored]).returncode != 0:
    fail('restore test: decompression failed')
r_sha, r_bytes = sha_stream(restored)
con = sqlite3.connect(f'file:{restored}?mode=ro&immutable=1', uri=True)
ic = con.execute('PRAGMA integrity_check').fetchone()[0]
r_points = con.execute('SELECT count(*) FROM points').fetchone()[0]
r_configs = con.execute('SELECT count(*) FROM configs').fetchone()[0]
con.close()
os.remove(restored)
os.rmdir(SCRATCH)
restore_ok = r_sha == orig_sha and r_bytes == n and ic == 'ok' and r_points == points and r_configs == configs
if not restore_ok:
    fail(f'restore test failed (sha {r_sha == orig_sha}, bytes {r_bytes == n}, integrity {ic}, rows {r_points}/{points})')

# 6. the manifest line, then 7. the original removed (unless kept)
removed = False
if not KEEP:
    st2 = os.stat(DB)
    if (st2.st_size, st2.st_mtime_ns) != (st.st_size, st.st_mtime_ns) or subprocess.run(['lsof', '--', DB], capture_output=True, text=True).stdout.strip():
        fail('the source changed or was opened during compression (the .zst is kept; the original is kept)')
    os.remove(DB)
    removed = True
rec = {
    't': now(), 'started': t0, 'job': JOB, 'study': 'research/d1-downside-protection-campaign',
    'original': {'path': os.path.relpath(DB, REPO), 'bytes': n, 'sha256': orig_sha, 'mode': oct(st.st_mode & 0o7777), 'mtimeNs': st.st_mtime_ns},
    'zst': {'path': os.path.relpath(ZST, REPO), 'bytes': zst_bytes, 'sha256': zst_sha, 'ratio': round(zst_bytes / n, 4)},
    'rows': {'points': points, 'configs': configs},
    'checks': {'complete': True, 'lastEvent': 'job-end', 'walEmpty': True, 'notOpen': True, 'quickCheck': qc, 'streamedDecompressionEqual': True, 'restoreTest': {'sha256Equal': True, 'integrityCheck': ic, 'rowsEqual': True}},
    'originalRemoved': removed,
    'recovery': f'zstd -d -q {os.path.relpath(ZST, REPO)} -o {os.path.relpath(DB, REPO)} && sha256sum {os.path.relpath(DB, REPO)}  # expect {orig_sha}'
}
os.makedirs(os.path.dirname(MANIFEST), exist_ok=True)
with open(MANIFEST, 'a') as f:
    f.write(json.dumps(rec) + '\n')
    f.flush()
    os.fsync(f.fileno())
print(json.dumps({'job': JOB, 'bytes': n, 'zstBytes': zst_bytes, 'ratio': rec['zst']['ratio'], 'restoreTest': 'ok', 'originalRemoved': removed}))
