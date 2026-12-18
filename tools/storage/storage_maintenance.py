#!/usr/bin/env python3
"""Storage maintenance engine (Storage Maintenance 02, 2026-12-17; docs/research/STORAGE_POLICY.md §10).

One engine for every storage-reducing action on Apollo: the one-time cleanups (a plan written by the cleanup's own
planner) and the mandatory post-campaign maintenance (a plan derived from the campaign manifest's explicit
classification rules, tools/campaign `storage-maintain`). Python standard library + zstd + lsof + git; run as
`python3 -I`. It never deletes a file that is not an action of a validated plan, never follows a manifest outside its
declared roots, and never infers disposability from a directory name, age or ignore status.

Commands (exit 0 ok, 2 refused/usage, 3 integrity failure (fail closed), 4 resource (reserve), 5 busy):

  check   <plan> [--log L]            static validation + per-action live revalidation (dry run; reads no file content
                                      unless --hash). Prints the state of every action: pending | done | skip(<why>).
  apply   <plan> --log L [--only P] [--limit N] [--reserve-gib 100] [--admission-lock F] [--require-quiet-root R]
          [--self-campaign ID] [--scratch D]
                                      executes the pending actions in plan order, each one as a transaction:
                                      intent → checks → change → done, every record fsync'd. Resumable: an action whose
                                      intent has no outcome is recovered from the files' state, never redone blindly.
  verify  <plan> --log L [--deep] [--out J]
                                      the files' state against the log: every done action's postcondition (compress:
                                      source gone, .zst present, zstd -t; --deep: full decompression sha256 = source;
                                      duplicate: candidate gone, retained copy's sha256 = planned). Writes --out.
  restore <plan> --log L --action ID [--to PATH]
                                      write-once restore of one action's original bytes (to its own path by default).
  report  <plan> --log L [--out J]    realized savings by group (only completed actions count).
  inventory --root R --rules J [--out J]
                                      read-only classification of the files under declared roots (campaign workflow).
  campaign-plan --root R --rules J --out PLAN [--id ID]
                                      a plan from explicit classification rules (campaign workflow; hashes every file).

Plan (JSON, schema mt-storage-plan/1): {"schema", "id", "root" (absolute), "git": true, "actions": [...],
"excluded": [{"path", "reason"}]}. Each action: {"id", "op", "path" (relative to root), "bytes", "allocBytes",
"sha256", "dev", "ino", "mtimeNs", "group", "class", "owner", "retention", "deps", "expectedSavingBytes", "restore",
"lock" (job directory whose job.lock must be taken, or null), "sidecars" ([relative paths that must exist and are kept]),
op-specific fields}. ops:
  compress           lossless `zstd -3` to `<path>.zst` (the established format), source retired after verification;
                     "reader": "sqlite" | "jsonl" | "json" | null, "readerCheck": bool (restore + reader on this one),
                     "consumer": {"argv": [... "{file}" ...], "matchTables": {"rows": "points"}} (optional: the project's reader
                     on the restored copy; it must succeed and the counts it prints (last line, JSON) must equal
                     SQLite's row counts).
  remove-duplicate   remove a verified byte-identical copy; "retained": {"path", "sha256"} must verify at use, is never
                     an action path, and survives every action of the plan.
  remove-verified    permanent removal of a file whose identity is re-verified (sha256, bytes, zstd -t and, for a tar
                     bundle, "members": relative path of the bundle's member list that must equal the tar listing).
"""
import argparse
import datetime
import fcntl
import fnmatch
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
import time

SCHEMA_PLAN = 'mt-storage-plan/1'
SCHEMA_LOG = 'mt-storage-txlog/1'
SCHEMA_RULES = 'mt-storage-rules/1'
SCHEMA_RECORD = 'mt-storage-maintenance/1'
OPS = ('compress', 'remove-duplicate', 'remove-verified')
GiB = 2 ** 30
CHUNK = 8 << 20
EXIT_OK, EXIT_REFUSED, EXIT_INTEGRITY, EXIT_RESOURCE, EXIT_BUSY = 0, 2, 3, 4, 5
HEX64 = re.compile(r'^[0-9a-f]{64}$')
ZSTD = shutil.which('zstd') or '/usr/bin/zstd'
LSOF = shutil.which('lsof') or '/usr/bin/lsof'
GIT = shutil.which('git') or '/usr/bin/git'
LOW = (['ionice', '-c', '3'] if shutil.which('ionice') else []) + ['nice', '-n', '10']
ACTIVE_CAMPAIGN = ('running', 'waiting', 'retry-wait', 'starting', 'stopping', 'paused')


class Refused(Exception):
    code = EXIT_REFUSED


class Integrity(Exception):
    code = EXIT_INTEGRITY


class Resource(Exception):
    code = EXIT_RESOURCE


class Busy(Exception):
    code = EXIT_BUSY


class Skip(Exception):
    """The action cannot be taken now and is left untouched (recorded; not a failure)."""


def utcnow():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def sha256_file(p):
    h = hashlib.sha256()
    n = 0
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(CHUNK), b''):
            h.update(b)
            n += len(b)
    return h.hexdigest(), n


def fsync_dir(d):
    fd = os.open(d, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def avail(path):
    s = os.statvfs(path)
    return s.f_bavail * s.f_frsize


def alloc(st):
    return st.st_blocks * 512


def load_json(p):
    with open(p, 'rb') as f:
        return json.loads(f.read(), object_pairs_hook=_no_dupes)


def _no_dupes(pairs):
    d = {}
    for k, v in pairs:
        if k in d:
            raise ValueError(f'duplicate key {k!r}')
        d[k] = v
    return d


def write_json(p, obj, mode=0o644):
    tmp = f'{p}.tmp-{os.getpid()}'
    with open(tmp, 'w') as f:
        json.dump(obj, f, indent=1, sort_keys=False)
        f.write('\n')
        f.flush()
        os.fsync(f.fileno())
    os.chmod(tmp, mode)
    os.replace(tmp, p)
    fsync_dir(os.path.dirname(os.path.abspath(p)))


# =========================================================================================== plan validation ======
def clean_rel(rel):
    """A normalized relative path inside the root, or None."""
    if not isinstance(rel, str) or not rel or rel.startswith('/') or '\0' in rel:
        return None
    n = os.path.normpath(rel)
    if n != rel or n == '.' or n.startswith('..') or '/../' in f'/{n}/':
        return None
    return n


def validate_plan(plan):
    """Static validation (no file access). Returns the list of problems."""
    p = []
    if not isinstance(plan, dict) or plan.get('schema') != SCHEMA_PLAN:
        return [f'schema must be {SCHEMA_PLAN!r}']
    root = plan.get('root')
    if not isinstance(root, str) or not os.path.isabs(root) or os.path.normpath(root) != root:
        p.append('root: an absolute normalized path is required')
    acts = plan.get('actions')
    if not isinstance(acts, list):
        return p + ['actions: a list is required']
    ids, paths, retained = set(), {}, {}
    for i, a in enumerate(acts):
        w = f'actions[{i}]'
        if not isinstance(a, dict):
            p.append(f'{w}: an object is required')
            continue
        aid = a.get('id')
        if not isinstance(aid, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._:-]{0,80}', aid) or aid in ids:
            p.append(f'{w}.id: a unique id is required ({aid!r})')
        ids.add(aid)
        if a.get('op') not in OPS:
            p.append(f'{w}.op: one of {", ".join(OPS)}')
        rel = clean_rel(a.get('path'))
        if rel is None:
            p.append(f'{w}.path: a normalized relative path inside the root is required ({a.get("path")!r})')
            continue
        if rel in paths:
            p.append(f'{w}.path: {rel} is also action {paths[rel]} (plans never overlap)')
        paths[rel] = aid
        if not HEX64.match(str(a.get('sha256', ''))):
            p.append(f'{w}.sha256: the full SHA-256 of the file (computed by the planner) is required')
        for k in ('bytes', 'allocBytes', 'dev', 'ino', 'mtimeNs', 'expectedSavingBytes'):
            if not isinstance(a.get(k), int) or isinstance(a.get(k), bool) or a[k] < 0:
                p.append(f'{w}.{k}: a non-negative integer is required')
        for k in ('group', 'class', 'owner', 'retention', 'deps', 'restore'):
            if not isinstance(a.get(k), str) or not a[k]:
                p.append(f'{w}.{k}: a non-empty description is required')
        if a.get('lock') is not None and clean_rel(a['lock']) is None:
            p.append(f'{w}.lock: a relative job directory or null')
        for s in a.get('sidecars') or []:
            if clean_rel(s) is None:
                p.append(f'{w}.sidecars: {s!r} is not a relative path')
        if a.get('op') == 'compress':
            if rel.endswith('.zst'):
                p.append(f'{w}: an existing .zst is never recompressed')
            if a.get('reader') not in (None, 'sqlite', 'jsonl', 'json'):
                p.append(f'{w}.reader: sqlite | jsonl | json | null')
            c = a.get('consumer')
            if c is not None and not (isinstance(c, dict) and isinstance(c.get('argv'), list) and c['argv'] and
                                      all(isinstance(x, str) for x in c['argv']) and '{file}' in c['argv'] and
                                      os.path.isabs(c['argv'][0])):
                p.append(f'{w}.consumer: {{"argv": [<absolute executable>, ..., "{{file}}", ...]}}')
        if a.get('op') == 'remove-duplicate':
            r = a.get('retained') or {}
            rr = clean_rel(r.get('path'))
            if rr is None or not HEX64.match(str(r.get('sha256', ''))):
                p.append(f'{w}.retained: {{"path" (relative), "sha256"}} is required')
            elif r['sha256'] != a.get('sha256'):
                p.append(f'{w}.retained.sha256 differs from the candidate: not a duplicate')
            else:
                retained.setdefault(rr, []).append(aid)
        if a.get('op') == 'remove-verified' and a.get('members') is not None and clean_rel(a['members']) is None:
            p.append(f'{w}.members: a relative path or null')
    for rr, who in retained.items():
        if rr in paths:
            p.append(f'retained copy {rr} (kept for {who}) is itself action {paths[rr]}: it would not survive')
    for a in acts:
        if isinstance(a, dict) and a.get('op') == 'compress' and clean_rel(a.get('path')):
            if f'{a["path"]}.zst' in paths:
                p.append(f'{a["path"]}.zst is an action path')
        for s in (a.get('sidecars') or []) if isinstance(a, dict) else []:
            if s in paths:
                p.append(f'sidecar {s} of {a.get("id")} is itself action {paths[s]}')
        if isinstance(a, dict) and a.get('members') in paths:
            p.append(f'member list {a["members"]} is itself an action')
    for i, x in enumerate(plan.get('excluded') or []):
        if not isinstance(x, dict) or not isinstance(x.get('path'), str) or not isinstance(x.get('reason'), str):
            p.append(f'excluded[{i}]: {{"path", "reason"}}')
    return p


def make_action(root, rel, op, aid, sha=None, **fields):
    """A plan action for `root/rel` with its identity (lstat) and full SHA-256 (computed unless given)."""
    full = os.path.join(root, rel)
    st = os.lstat(full)
    if sha is None:
        sha, n = sha256_file(full)
        if n != st.st_size:
            raise Integrity(f'{rel} changed while it was hashed')
    a = {'id': aid, 'op': op, 'path': rel, 'bytes': st.st_size, 'allocBytes': alloc(st), 'sha256': sha,
         'dev': st.st_dev, 'ino': st.st_ino, 'mtimeNs': st.st_mtime_ns, 'lock': None, 'sidecars': []}
    a.update(fields)
    a.setdefault('expectedSavingBytes', alloc(st) if op != 'compress' else alloc(st) // 2)
    return a


def load_plan(path):
    try:
        plan = load_json(path)
    except (OSError, ValueError) as e:
        raise Refused(f'{path}: {e}')
    bad = validate_plan(plan)
    if bad:
        raise Refused(f'{path}: invalid plan:\n  - ' + '\n  - '.join(bad[:40]))
    return plan


def plan_sha(path):
    return sha256_file(path)[0]


# =========================================================================================== live checks ======
class Ctx:
    def __init__(self, plan, log_path=None, scratch=None, reserve_gib=100.0):
        self.plan = plan
        self.root = plan['root']
        if os.path.realpath(self.root) != self.root:
            raise Refused(f'root {self.root} is not its own real path (symlink in it)')
        self.dev = os.stat(self.root).st_dev
        self.git = plan.get('git', True)
        self.log_path = log_path
        self.scratch = scratch
        self.reserve = reserve_gib * GiB
        self._tracked = None

    def abs(self, rel):
        return os.path.join(self.root, rel)

    def tracked(self, rel):
        if not self.git:
            return False
        if self._tracked is None:
            r = subprocess.run([GIT, '-C', self.root, 'rev-parse', '--is-inside-work-tree'], capture_output=True,
                               text=True)
            if r.returncode != 0 or r.stdout.strip() != 'true':
                raise Refused(f'{self.root} is not a git work tree (plan "git": true)')
            self._tracked = {}
        if rel not in self._tracked:
            r = subprocess.run([GIT, '-C', self.root, 'ls-files', '--error-unmatch', '--', rel], capture_output=True)
            self._tracked[rel] = r.returncode == 0
        return self._tracked[rel]

    def path_ok(self, rel, what='file'):
        """lstat of a regular single-link file inside the root, no symlink or mount point on its way; raises Skip."""
        full = self.abs(rel)
        try:
            st = os.lstat(full)
        except FileNotFoundError:
            raise Skip(f'{what} {rel} does not exist')
        if not os.path.isfile(full) or os.path.islink(full):
            raise Skip(f'{what} {rel} is not a regular file (or is a symlink)')
        if os.path.realpath(full) != full:
            raise Skip(f'{what} {rel}: a symlink on its path')
        if st.st_dev != self.dev:
            raise Skip(f'{what} {rel}: on another filesystem (mount crossing)')
        d = os.path.dirname(full)
        while len(d) > len(self.root):
            if os.path.ismount(d):
                raise Skip(f'{what} {rel}: {d} is a mount point')
            d = os.path.dirname(d)
        if st.st_nlink != 1:
            raise Skip(f'{what} {rel}: {st.st_nlink} hard links')
        if self.tracked(rel):
            raise Skip(f'{what} {rel} is tracked by git')
        return st


def openers(paths):
    paths = [p for p in paths if os.path.exists(p)]
    if not paths:
        return []
    r = subprocess.run([LSOF, '-n', '-w', '-F', 'pn', '--'] + paths, capture_output=True, text=True)
    if r.returncode not in (0, 1):
        raise Busy(f'lsof failed ({r.returncode}): {r.stderr.strip()[:200]}')
    pids = [ln[1:] for ln in r.stdout.splitlines() if ln.startswith('p')]
    return sorted(set(pids) - {str(os.getpid())})


def sqlite_companions(full):
    """Refuse a live database: a non-empty -wal or any -journal."""
    for suf in ('-wal', '-journal'):
        p = full + suf
        if os.path.exists(p) and (suf == '-journal' or os.path.getsize(p) > 0):
            raise Skip(f'{os.path.basename(full)}{suf} exists (non-empty): a live or unclean database is never '
                       'compressed, checkpointed or vacuumed')


class JobLock:
    """The job ownership lock of src/gpu-jobs/lock.ts (an exclusive SQLite transaction on <job>/job.lock), taken only
    when the lock file exists (never created). Excludes openJob while the action runs."""

    def __init__(self, ctx, rel):
        self.path = ctx.abs(os.path.join(rel, 'job.lock')) if rel else None
        self.db = None

    def __enter__(self):
        if self.path and os.path.isfile(self.path) and not os.path.islink(self.path):
            db = sqlite3.connect(self.path, timeout=1.5, isolation_level=None)
            try:
                db.execute('PRAGMA journal_mode=DELETE')
                db.execute('BEGIN EXCLUSIVE')
            except sqlite3.OperationalError as e:
                db.close()
                raise Skip(f'job lock {self.path} is held: {e}')
            self.db = db
        return self

    def __exit__(self, *exc):
        if self.db is not None:
            try:
                self.db.execute('ROLLBACK')
            finally:
                self.db.close()
        return False


class AdmissionLock:
    """Excludes campaign admission (tools/campaign start/resume take this lock shared) while a one-time cleanup
    applies changes, and a second applier."""

    def __init__(self, path):
        self.path = path
        self.fd = None

    def __enter__(self):
        if self.path:
            os.makedirs(os.path.dirname(self.path), exist_ok=True)
            self.fd = os.open(self.path, os.O_RDWR | os.O_CREAT, 0o644)
            try:
                fcntl.flock(self.fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                os.close(self.fd)
                raise Busy(f'{self.path} is held (another storage maintenance, or a campaign admission in progress)')
            os.ftruncate(self.fd, 0)
            os.write(self.fd, f'{os.getpid()} {utcnow()}\n'.encode())
        return self

    def __exit__(self, *exc):
        if self.fd is not None:
            fcntl.flock(self.fd, fcntl.LOCK_UN)
            os.close(self.fd)
        return False


def quiet_root(root, self_id):
    """Campaigns under `root` other than `self_id` that are in an active state (the one-time cleanup refuses them)."""
    out = []
    if not root or not os.path.isdir(root):
        return out
    for name in sorted(os.listdir(root)):
        p = os.path.join(root, name, 'status.json')
        if name == self_id or not os.path.isfile(p):
            continue
        try:
            s = load_json(p)
        except (OSError, ValueError):
            out.append(f'{name}: unreadable status')
            continue
        if s.get('state') in ACTIVE_CAMPAIGN:
            out.append(f'{name}: {s.get("state")}')
    return out


# =========================================================================================== the log ======
class TxLog:
    def __init__(self, path, plan, plan_path):
        self.path = path
        self.recs = []
        if os.path.exists(path):
            with open(path) as f:
                for i, ln in enumerate(f):
                    if not ln.strip():
                        continue
                    try:
                        self.recs.append(json.loads(ln))
                    except ValueError:
                        raise Integrity(f'{path}: line {i + 1} is not JSON (a torn write is never ignored silently)')
            head = self.recs[0] if self.recs else {}
            if head.get('schema') != SCHEMA_LOG or head.get('plan') != plan['id']:
                raise Integrity(f'{path}: not the transaction log of plan {plan["id"]}')
            if head.get('planSha256') != plan_sha(plan_path):
                raise Integrity(f'{path}: the plan changed after its log started (plans are immutable)')
        else:
            os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
            self.append({'schema': SCHEMA_LOG, 'plan': plan['id'], 'planSha256': plan_sha(plan_path),
                         'root': plan['root'], 'event': 'log-open'})

    def append(self, rec):
        rec = {'t': utcnow(), **rec}
        with open(self.path, 'a') as f:
            f.write(json.dumps(rec, sort_keys=False) + '\n')
            f.flush()
            os.fsync(f.fileno())
        self.recs.append(rec)
        return rec

    def state(self, aid):
        """None | 'intent' | 'done' | 'skip' | 'failed' — the last outcome of an action."""
        st = None
        for r in self.recs:
            if r.get('action') == aid and r.get('event') in ('intent', 'done', 'skip', 'failed'):
                st = r['event']
        return st

    def last(self, aid, event):
        for r in reversed(self.recs):
            if r.get('action') == aid and r.get('event') == event:
                return r
        return None


# =========================================================================================== streaming ======
def stream_sha(argv):
    p = subprocess.Popen(argv, stdout=subprocess.PIPE)
    h = hashlib.sha256()
    n = 0
    for b in iter(lambda: p.stdout.read(CHUNK), b''):
        h.update(b)
        n += len(b)
    p.stdout.close()
    return h.hexdigest(), n, p.wait()


def compress_to(src, part):
    """ONE read of the source: its sha256 and byte count while feeding zstd -3 into `part`. Returns (sha, n)."""
    z = subprocess.Popen(LOW + [ZSTD, '-3', '-T8', '-q', '-o', part], stdin=subprocess.PIPE)
    h = hashlib.sha256()
    n = 0
    try:
        with open(src, 'rb') as f:
            for b in iter(lambda: f.read(CHUNK), b''):
                h.update(b)
                n += len(b)
                z.stdin.write(b)
        z.stdin.close()
    except BaseException:
        z.kill()
        z.wait()
        raise
    if z.wait() != 0:
        raise Integrity(f'zstd exit {z.returncode} compressing {src}')
    with open(part, 'rb') as f:
        os.fsync(f.fileno())
    return h.hexdigest(), n


def verify_zst(zst, sha, n):
    if subprocess.run([ZSTD, '-t', '-q', zst]).returncode != 0:
        raise Integrity(f'zstd -t failed on {zst}')
    dsha, dn, rc = stream_sha([ZSTD, '-dc', '-q', zst])
    if rc != 0 or dsha != sha or dn != n:
        raise Integrity(f'{zst}: decompression gives sha256 {dsha[:16]}… / {dn} B (rc {rc}), expected {sha[:16]}… / {n} B')
    return True


def reader_check(ctx, a, src_full, zst):
    """Restore to scratch, then the reader on the restored copy (sqlite: integrity_check through a read-only
    immutable URI + row counts; jsonl/json: every line parses); optional consumer command on source and restored copy
    must print the same output. The scratch copy is removed afterwards."""
    if not ctx.scratch:
        raise Refused('a reader check needs --scratch (a directory on the same filesystem)')
    os.makedirs(ctx.scratch, exist_ok=True)
    need = a['bytes'] + 4 * GiB
    if avail(ctx.scratch) - need < ctx.reserve:
        raise Resource(f'reader check of {a["path"]} would cross the {ctx.reserve / GiB:.0f} GiB reserve')
    ext = {'sqlite': '.sqlite', 'jsonl': '.jsonl', 'json': '.json'}.get(a.get('reader'), '')
    tmp = os.path.join(ctx.scratch, f'restore-check-{a["id"]}-{os.getpid()}{ext}')
    out = {}
    try:
        if subprocess.run([ZSTD, '-d', '-q', zst, '-o', tmp]).returncode != 0:
            raise Integrity(f'restore of {zst} failed')
        sha, n = sha256_file(tmp)
        if sha != a['sha256'] or n != a['bytes']:
            raise Integrity(f'restored copy of {a["path"]} differs')
        out['restoredSha256'] = sha
        if a.get('reader') == 'sqlite':
            c = sqlite3.connect(f'file:{tmp}?mode=ro&immutable=1', uri=True)
            try:
                ic = [r[0] for r in c.execute('PRAGMA integrity_check')]
                tabs = [r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
                out['tables'] = {t: c.execute(f'SELECT count(*) FROM "{t}"').fetchone()[0] for t in tabs}
            except sqlite3.DatabaseError as e:
                raise Integrity(f'the restored {a["path"]} is not a readable SQLite database: {e} (a corrupted '
                                'archive is never compressed; the original is kept)')
            finally:
                c.close()
            if ic != ['ok']:
                raise Integrity(f'integrity_check of the restored {a["path"]}: {ic[:3]}')
            out['integrityCheck'] = 'ok'
        elif a.get('reader') in ('jsonl', 'json'):
            lines = 0
            with open(tmp, 'rb') as f:
                try:
                    if a['reader'] == 'json':
                        json.loads(f.read())
                        lines = 1
                    else:
                        for ln in f:
                            if ln.strip():
                                json.loads(ln)
                                lines += 1
                except ValueError as e:
                    raise Integrity(f'the restored {a["path"]} does not parse as {a["reader"]}: {e}')
            out['parsedRecords'] = lines
        c = a.get('consumer')
        if c:
            # the project's own reader on the RESTORED copy (never on the original: a reader may create companion
            # files beside what it opens); it must succeed, and the counts it prints must equal SQLite's
            argv = [x.replace('{file}', tmp) for x in c['argv']]
            r = subprocess.run(argv, capture_output=True, text=True, cwd=c.get('cwd') or ctx.root, timeout=7200)
            if r.returncode != 0:
                raise Integrity(f'consumer on the restored {a["path"]}: exit {r.returncode}: {r.stderr.strip()[-300:]}')
            res = {'argv': c['argv'], 'output': r.stdout.strip()[-2000:]}
            want = c.get('matchTables') or {}
            if want:
                try:
                    got = json.loads(r.stdout.strip().splitlines()[-1])
                except (ValueError, IndexError):
                    raise Integrity(f'consumer output on the restored {a["path"]} is not JSON')
                for k, t in want.items():
                    if got.get(k) != (out.get('tables') or {}).get(t):
                        raise Integrity(f'consumer {k}={got.get(k)} ≠ SQLite {t} rows {(out.get("tables") or {}).get(t)}')
                res['matched'] = want
            out['consumer'] = res
    finally:
        for f_ in (tmp, tmp + '-wal', tmp + '-shm', tmp + '-journal'):
            if os.path.exists(f_):
                os.unlink(f_)
    return out


# =========================================================================================== actions ======
def identity_matches(a, st):
    return st.st_size == a['bytes'] and st.st_ino == a['ino'] and st.st_mtime_ns == a['mtimeNs'] and \
        st.st_dev == a['dev']


def done_state(ctx, a):
    """Whether the files already show this action's postcondition (cheap, no hashing)."""
    full = ctx.abs(a['path'])
    if a['op'] == 'compress':
        return not os.path.lexists(full) and os.path.isfile(full + '.zst')
    if a['op'] == 'remove-duplicate':
        return not os.path.lexists(full) and os.path.isfile(ctx.abs(a['retained']['path']))
    return not os.path.lexists(full)


def live_check(ctx, a):
    """Revalidation at use; raises Skip (stale plan, symlink, hard link, mount crossing, tracked, open, live db)."""
    full = ctx.abs(a['path'])
    st = ctx.path_ok(a['path'])
    if not identity_matches(a, st):
        raise Skip(f'{a["path"]}: size/inode/mtime differ from the plan (stale plan: replan)')
    for s in a.get('sidecars') or []:
        if not os.path.isfile(ctx.abs(s)):
            raise Skip(f'sidecar {s} is missing (it must be kept beside the action)')
    if a['op'] == 'compress':
        if os.path.lexists(full + '.zst'):
            raise Skip(f'{a["path"]}.zst already exists (never overwritten)')
        if a.get('reader') == 'sqlite':
            sqlite_companions(full)
    if a['op'] == 'remove-duplicate':
        ctx.path_ok(a['retained']['path'], 'retained copy')
    extra = [full + s for s in ('-wal', '-shm', '-journal')] if a.get('reader') == 'sqlite' else []
    who = openers([full] + extra)
    if who:
        raise Skip(f'{a["path"]} is open (pids {", ".join(who)})')
    return st


def do_compress(ctx, log, a):
    full = ctx.abs(a['path'])
    zst = full + '.zst'
    if avail(os.path.dirname(full)) - a['bytes'] < ctx.reserve:
        raise Resource(f'compressing {a["path"]} ({a["bytes"]} B) could cross the {ctx.reserve / GiB:.0f} GiB reserve')
    st0 = live_check(ctx, a)
    part = f'{zst}.partial-{os.getpid()}'
    log.append({'action': a['id'], 'event': 'intent', 'op': a['op'], 'path': a['path'], 'part': part})
    free0 = avail(os.path.dirname(full))
    try:
        sha, n = compress_to(full, part)
        if sha != a['sha256'] or n != a['bytes']:
            raise Integrity(f'{a["path"]}: sha256 {sha[:16]}… / {n} B at use ≠ plan {a["sha256"][:16]}… / {a["bytes"]} B')
        verify_zst(part, sha, n)
        zsha, zn = sha256_file(part)
        rc = reader_check(ctx, a, full, part) if a.get('readerCheck') else None
        os.link(part, zst)  # publication without overwrite (fails if it exists)
    except BaseException:
        if os.path.exists(part):
            os.unlink(part)
        raise
    os.unlink(part)
    fsync_dir(os.path.dirname(full))
    retire(ctx, log, a, st0, zst, zsha, zn, rc, free0)


def retire(ctx, log, a, st0, zst, zsha, zn, rc, free0):
    full = ctx.abs(a['path'])
    st1 = os.lstat(full)
    if not identity_matches(a, st1) or st1.st_ctime_ns != st0.st_ctime_ns:
        raise Integrity(f'{a["path"]} changed while it was compressed; the .zst is kept, the source is kept')
    who = openers([full])
    if who:
        raise Skip(f'{a["path"]} was opened during compression (pids {", ".join(who)}); source and .zst both kept')
    zst_st = os.stat(zst)
    os.unlink(full)
    fsync_dir(os.path.dirname(full))
    log.append({'action': a['id'], 'event': 'done', 'op': a['op'], 'path': a['path'], 'sha256': a['sha256'],
                'bytes': a['bytes'], 'zst': {'path': a['path'] + '.zst', 'sha256': zsha, 'bytes': zn},
                'freedAllocBytes': alloc(st0) - alloc(zst_st), 'statvfsGainBytes': avail(os.path.dirname(full)) - free0,
                'readerCheck': rc,
                'checks': 'revalidated identity/links/mount/git/lsof/sqlite companions; single-read sha256 = plan; '
                          'zstd -t; full decompression sha256+bytes = source; link(2) no-overwrite publication; '
                          'source unchanged and closed before removal; fsync'})


def do_remove_duplicate(ctx, log, a):
    full = ctx.abs(a['path'])
    st0 = live_check(ctx, a)
    keep = ctx.abs(a['retained']['path'])
    log.append({'action': a['id'], 'event': 'intent', 'op': a['op'], 'path': a['path'],
                'retained': a['retained']['path']})
    sha, n = sha256_file(full)
    if sha != a['sha256'] or n != a['bytes']:
        raise Integrity(f'{a["path"]}: sha256 at use {sha[:16]}… ≠ plan')
    ksha, kn = sha256_file(keep)
    if ksha != a['retained']['sha256'] or kn != n:
        raise Integrity(f'retained copy {a["retained"]["path"]}: sha256 {ksha[:16]}… ≠ planned {a["retained"]["sha256"][:16]}…'
                        ' — the candidate is kept')
    st1 = os.lstat(full)
    if not identity_matches(a, st1) or st1.st_ctime_ns != st0.st_ctime_ns or not os.path.isfile(keep):
        raise Integrity(f'{a["path"]} or its retained copy changed during verification')
    if openers([full]):
        raise Skip(f'{a["path"]} was opened during verification')
    free0 = avail(os.path.dirname(full))
    os.unlink(full)
    fsync_dir(os.path.dirname(full))
    log.append({'action': a['id'], 'event': 'done', 'op': a['op'], 'path': a['path'], 'sha256': sha, 'bytes': n,
                'retained': {'path': a['retained']['path'], 'sha256': ksha, 'bytes': kn},
                'freedAllocBytes': alloc(st0), 'statvfsGainBytes': avail(os.path.dirname(full)) - free0,
                'checks': 'revalidated identity/links/mount/git/lsof (candidate and retained); full sha256 of the '
                          'candidate AND the retained copy equal to the plan immediately before removal; fsync'})


def tar_members(full):
    p1 = subprocess.Popen([ZSTD, '-dc', '-q', full], stdout=subprocess.PIPE)
    r = subprocess.run(['tar', '-tf', '-'], stdin=p1.stdout, capture_output=True, text=True)
    p1.stdout.close()
    if p1.wait() != 0 or r.returncode != 0:
        raise Integrity(f'tar listing of {full} failed')
    return sorted({ln.rstrip('/').removeprefix('./') for ln in r.stdout.splitlines() if ln.strip()})


def do_remove_verified(ctx, log, a):
    full = ctx.abs(a['path'])
    st0 = live_check(ctx, a)
    log.append({'action': a['id'], 'event': 'intent', 'op': a['op'], 'path': a['path']})
    sha, n = sha256_file(full)
    if sha != a['sha256'] or n != a['bytes']:
        raise Integrity(f'{a["path"]}: sha256 {sha[:16]}… / {n} B ≠ plan')
    info = {}
    if full.endswith('.zst'):
        if subprocess.run([ZSTD, '-t', '-q', full]).returncode != 0:
            raise Integrity(f'zstd -t failed on {a["path"]}')
        info['zstdTest'] = 'ok'
    if a.get('members'):
        m = load_json(ctx.abs(a['members']))
        want = sorted({e['path'].rstrip('/') for e in m.get('entries', [])})
        got = tar_members(full)
        if want != got:
            raise Integrity(f'{a["path"]}: tar listing ({len(got)}) ≠ {a["members"]} ({len(want)})')
        info['members'] = len(got)
    st1 = os.lstat(full)
    if not identity_matches(a, st1) or st1.st_ctime_ns != st0.st_ctime_ns or openers([full]):
        raise Integrity(f'{a["path"]} changed or was opened during verification')
    free0 = avail(os.path.dirname(full))
    os.unlink(full)
    fsync_dir(os.path.dirname(full))
    log.append({'action': a['id'], 'event': 'done', 'op': a['op'], 'path': a['path'], 'sha256': sha, 'bytes': n,
                'freedAllocBytes': alloc(st0), 'statvfsGainBytes': avail(os.path.dirname(full)) - free0, **info})


DO = {'compress': do_compress, 'remove-duplicate': do_remove_duplicate, 'remove-verified': do_remove_verified}


def recover(ctx, log, a):
    """An action whose intent has no outcome (interrupted): decide from the files. Returns True if it is now done."""
    full = ctx.abs(a['path'])
    rec = log.last(a['id'], 'intent') or {}
    part = rec.get('part')
    if part and os.path.exists(part):
        pid = part.rsplit('-', 1)[-1]
        if pid.isdigit() and os.path.exists(f'/proc/{pid}') and int(pid) != os.getpid():
            raise Busy(f'{part}: its writer (pid {pid}) is still alive')
        os.unlink(part)  # this tool's own unpublished temporary file
        fsync_dir(os.path.dirname(full))
        log.append({'action': a['id'], 'event': 'recover', 'detail': f'removed the unpublished {os.path.basename(part)}'})
    if a['op'] == 'compress':
        zst = full + '.zst'
        if os.path.isfile(zst):
            verify_zst(zst, a['sha256'], a['bytes'])
            zsha, zn = sha256_file(zst)
            if os.path.lexists(full):
                st0 = live_check_recovery(ctx, a)
                log.append({'action': a['id'], 'event': 'recover', 'detail': 'published .zst verified; retiring the '
                            'source'})
                retire(ctx, log, a, st0, zst, zsha, zn, None, avail(os.path.dirname(full)))
            else:
                log.append({'action': a['id'], 'event': 'done', 'op': a['op'], 'path': a['path'], 'recovered': True,
                            'sha256': a['sha256'], 'bytes': a['bytes'],
                            'zst': {'path': a['path'] + '.zst', 'sha256': zsha, 'bytes': zn},
                            'freedAllocBytes': a['allocBytes'] - alloc(os.stat(zst)), 'statvfsGainBytes': None})
            return True
        if not os.path.lexists(full):
            raise Integrity(f'{a["path"]}: neither the source nor its .zst exists after an interruption')
        return False
    if not os.path.lexists(full):
        if a['op'] == 'remove-duplicate':
            ksha, _ = sha256_file(ctx.abs(a['retained']['path']))
            if ksha != a['retained']['sha256']:
                raise Integrity(f'{a["path"]} is gone and its retained copy does not verify')
        log.append({'action': a['id'], 'event': 'done', 'op': a['op'], 'path': a['path'], 'recovered': True,
                    'sha256': a['sha256'], 'bytes': a['bytes'], 'freedAllocBytes': a['allocBytes'],
                    'statvfsGainBytes': None})
        return True
    return False


def live_check_recovery(ctx, a):
    full = ctx.abs(a['path'])
    st = ctx.path_ok(a['path'])
    if not identity_matches(a, st):
        raise Integrity(f'{a["path"]} changed after an interrupted compression')
    if openers([full]):
        raise Skip(f'{a["path"]} is open')
    return st


def select(plan, only=None, ids=None):
    acts = plan['actions']
    if only:
        acts = [a for a in acts if any(fnmatch.fnmatchcase(a['group'], o) or a['id'].startswith(o) for o in only)]
    if ids:
        acts = [a for a in acts if a['id'] in ids]
    return acts


def cmd_apply(args):
    plan = load_plan(args.plan)
    ctx = Ctx(plan, args.log, args.scratch, args.reserve_gib)
    if args.require_quiet_root:
        busy = quiet_root(args.require_quiet_root, args.self_campaign)
        if busy:
            raise Busy('active campaigns: ' + '; '.join(busy))
    acts = select(plan, args.only, args.ids)
    stats = {'done': 0, 'skipped': 0, 'already': 0, 'freedAllocBytes': 0}
    with AdmissionLock(args.admission_lock):
        log = TxLog(args.log, plan, args.plan)
        log.append({'event': 'apply-start', 'pid': os.getpid(), 'only': args.only, 'limit': args.limit,
                    'availBytes': avail(ctx.root)})
        n = 0
        for a in acts:
            stt = log.state(a['id'])
            if stt == 'done':
                stats['already'] += 1
                continue
            if args.limit is not None and n >= args.limit:
                break
            if args.require_quiet_root and n % 10 == 0:
                busy = quiet_root(args.require_quiet_root, args.self_campaign)
                if busy:
                    log.append({'event': 'apply-stop', 'why': 'active campaigns: ' + '; '.join(busy)})
                    raise Busy('active campaigns: ' + '; '.join(busy))
            n += 1
            try:
                with JobLock(ctx, a.get('lock')):
                    if stt == 'intent' and recover(ctx, log, a):
                        pass
                    else:
                        DO[a['op']](ctx, log, a)
                stats['done'] += 1
                r = log.last(a['id'], 'done')
                stats['freedAllocBytes'] += (r or {}).get('freedAllocBytes') or 0
                print(f'done  {a["id"]}  {a["path"]}', flush=True)
            except Skip as e:
                log.append({'action': a['id'], 'event': 'skip', 'why': str(e)})
                stats['skipped'] += 1
                print(f'skip  {a["id"]}  {e}', flush=True)
            except (Integrity, Resource, Busy) as e:
                log.append({'action': a['id'], 'event': 'failed', 'class': type(e).__name__.lower(), 'why': str(e)})
                log.append({'event': 'apply-stop', 'why': str(e)})
                raise
        log.append({'event': 'apply-end', **stats, 'availBytes': avail(ctx.root)})
    print(json.dumps(stats))
    return EXIT_OK


def cmd_check(args):
    plan = load_plan(args.plan)
    ctx = Ctx(plan)
    log = TxLog(args.log, plan, args.plan) if args.log and os.path.exists(args.log) else None
    rows = {'pending': 0, 'done': 0, 'skip': 0}
    out = []
    for a in select(plan, args.only):
        ls = log.state(a['id']) if log else None
        if ls == 'done' or (ls is None and done_state(ctx, a) and args.log):
            st, why = 'done', ''
        else:
            try:
                live_check(ctx, a)
                if args.hash:
                    sha, n = sha256_file(ctx.abs(a['path']))
                    if sha != a['sha256']:
                        raise Skip('sha256 differs from the plan')
                st, why = 'pending', ''
            except Skip as e:
                st, why = 'skip', str(e)
        rows[st] += 1
        out.append({'id': a['id'], 'group': a['group'], 'path': a['path'], 'state': st, 'why': why,
                    'bytes': a['bytes'], 'expectedSavingBytes': a['expectedSavingBytes']})
        if args.verbose or st == 'skip':
            print(f'{st:8} {a["id"]:14} {a["path"]}' + (f'  — {why}' if why else ''))
    res = {'plan': plan['id'], 'planSha256': plan_sha(args.plan), 't': utcnow(), 'counts': rows,
           'pendingExpectedSavingBytes': sum(x['expectedSavingBytes'] for x in out if x['state'] == 'pending'),
           'actions': out}
    if args.out:
        write_json(args.out, res)
    print(json.dumps(rows))
    return EXIT_OK


def cmd_verify(args):
    plan = load_plan(args.plan)
    ctx = Ctx(plan)
    log = TxLog(args.log, plan, args.plan)
    res, bad = [], []
    for a in plan['actions']:
        if log.state(a['id']) != 'done':
            continue
        full = ctx.abs(a['path'])
        r = {'id': a['id'], 'path': a['path'], 'op': a['op']}
        try:
            if os.path.lexists(full):
                raise Integrity('the original path still exists')
            if a['op'] == 'compress':
                zst = full + '.zst'
                done = log.last(a['id'], 'done')
                zsha, zn = sha256_file(zst)
                if (done.get('zst') or {}).get('sha256') not in (None, zsha):
                    raise Integrity('the .zst differs from the one published')
                if subprocess.run([ZSTD, '-t', '-q', zst]).returncode != 0:
                    raise Integrity('zstd -t failed')
                r['zst'] = {'sha256': zsha, 'bytes': zn}
                if args.deep:
                    verify_zst(zst, a['sha256'], a['bytes'])
                    r['deep'] = 'decompressed sha256 and bytes = original'
            elif a['op'] == 'remove-duplicate':
                ksha, kn = sha256_file(ctx.abs(a['retained']['path']))
                if ksha != a['retained']['sha256']:
                    raise Integrity('the retained copy does not verify')
                r['retained'] = {'path': a['retained']['path'], 'sha256': ksha}
            r['ok'] = True
        except (Integrity, OSError) as e:
            r['ok'] = False
            r['why'] = str(e)
            bad.append(a['id'])
        res.append(r)
    out = {'plan': plan['id'], 'planSha256': plan_sha(args.plan), 't': utcnow(), 'deep': bool(args.deep),
           'verified': len(res) - len(bad), 'failed': bad, 'actions': res}
    if args.out:
        write_json(args.out, out)
    print(json.dumps({'verified': out['verified'], 'failed': len(bad)}))
    return EXIT_OK if not bad else EXIT_INTEGRITY


def cmd_restore(args):
    plan = load_plan(args.plan)
    ctx = Ctx(plan)
    a = next((x for x in plan['actions'] if x['id'] == args.action), None)
    if a is None:
        raise Refused(f'no action {args.action}')
    dst = os.path.abspath(args.to) if args.to else ctx.abs(a['path'])
    if os.path.lexists(dst):
        raise Refused(f'{dst} exists: a restore never overwrites')
    tmp = f'{dst}.restore-partial-{os.getpid()}'
    try:
        if a['op'] == 'compress':
            if subprocess.run([ZSTD, '-d', '-q', ctx.abs(a['path']) + '.zst', '-o', tmp]).returncode != 0:
                raise Integrity('zstd -d failed')
        elif a['op'] == 'remove-duplicate':
            shutil.copyfile(ctx.abs(a['retained']['path']), tmp)
        else:
            raise Refused(f'{a["op"]}: permanently removed; nothing to restore ({a["restore"]})')
        sha, n = sha256_file(tmp)
        if sha != a['sha256'] or n != a['bytes']:
            raise Integrity(f'restored bytes differ (sha256 {sha[:16]}…)')
        with open(tmp, 'rb') as f:
            os.fsync(f.fileno())
        os.link(tmp, dst)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    fsync_dir(os.path.dirname(dst))
    print(json.dumps({'restored': dst, 'sha256': a['sha256'], 'bytes': a['bytes']}))
    return EXIT_OK


def summarize(plan, log):
    groups = {}
    for a in plan['actions']:
        g = groups.setdefault(a['group'], {'actions': 0, 'done': 0, 'skipped': 0, 'pending': 0, 'bytes': 0,
                                           'expectedSavingBytes': 0, 'freedAllocBytes': 0})
        g['actions'] += 1
        g['bytes'] += a['bytes']
        g['expectedSavingBytes'] += a['expectedSavingBytes']
        s = log.state(a['id']) if log else None
        if s == 'done':
            g['done'] += 1
            g['freedAllocBytes'] += (log.last(a['id'], 'done') or {}).get('freedAllocBytes') or 0
        elif s == 'skip':
            g['skipped'] += 1
        else:
            g['pending'] += 1
    tot = {k: sum(g[k] for g in groups.values()) for k in ('actions', 'done', 'skipped', 'pending', 'bytes',
                                                           'expectedSavingBytes', 'freedAllocBytes')}
    return groups, tot


def cmd_report(args):
    plan = load_plan(args.plan)
    log = TxLog(args.log, plan, args.plan) if os.path.exists(args.log) else None
    groups, tot = summarize(plan, log)
    out = {'plan': plan['id'], 'planSha256': plan_sha(args.plan), 't': utcnow(), 'groups': groups, 'total': tot,
           'note': 'freedAllocBytes counts completed actions only (allocated blocks of the removed file minus those of '
                   'its replacement); statvfs gains per action are in the log'}
    if args.out:
        write_json(args.out, out)
    print(json.dumps(tot))
    return EXIT_OK


# =========================================================================================== campaign rules ======
PROTECTED_PARTS = ('.git', 'node_modules', 'data', 'state', 'config', 'src', 'tools', 'docs', 'apps')
CLASSES = ('compress', 'duplicate', 'keep')


def validate_rules(rules, root):
    """Explicit classification of a campaign's outputs (manifest `storage`). Returns problems."""
    p = []
    if not isinstance(rules, dict):
        return ['storage rules: an object is required']
    roots = rules.get('roots')
    if not isinstance(roots, list) or not roots:
        p.append('storage.roots: a non-empty list of output directories (relative to the workdir) is required')
        roots = []
    for r in roots:
        c = clean_rel(r)
        if c is None:
            p.append(f'storage.roots: {r!r} is not a normalized relative path inside the workdir')
        elif c.split('/')[0] in PROTECTED_PARTS or c.split('/')[0] not in ('research', '.cache', 'evaluations'):
            p.append(f'storage.roots: {r!r} must lie under research/, .cache/ or evaluations/ (never source, data, '
                     'config, state or tools)')
        elif len(c.split('/')) < 2:
            p.append(f'storage.roots: {r!r} is too broad (a study or cache directory, not a whole top-level tree)')
    rl = rules.get('rules')
    if not isinstance(rl, list):
        p.append('storage.rules: a list of {"glob", "class": compress | duplicate | keep, ...} is required')
        rl = []
    for i, r in enumerate(rl):
        w = f'storage.rules[{i}]'
        if not isinstance(r, dict) or not isinstance(r.get('glob'), str) or r.get('class') not in CLASSES:
            p.append(f'{w}: {{"glob", "class": {" | ".join(CLASSES)}}}')
            continue
        g = r['glob']
        if clean_rel(g.replace('*', 'x').replace('?', 'x')) is None or '**' in g or '[' in g:
            p.append(f'{w}.glob: a relative path pattern with * and ? only ({g!r})')
        elif not any(g == x or g.startswith(x.rstrip('/') + '/') for x in roots):
            p.append(f'{w}.glob: {g!r} is outside every declared root (no path permission beyond the roots)')
        if not isinstance(r.get('why'), str) or not r['why']:
            p.append(f'{w}.why: the retention basis (why this class is policy-eligible) is required')
        if r['class'] == 'compress':
            if r.get('reader') not in (None, 'sqlite', 'jsonl', 'json'):
                p.append(f'{w}.reader: sqlite | jsonl | json | null')
            mb = r.get('minBytes', 64 << 20)
            if not isinstance(mb, int) or mb < 1 << 20:
                p.append(f'{w}.minBytes: an integer ≥ 1 MiB')
            if r.get('readerCheck', 'first') not in (True, False, 'first'):
                p.append(f'{w}.readerCheck: "first" (default: restore + reader on the first file of the rule), true '
                         '(every file) or false')
        if r['class'] == 'duplicate':
            t = r.get('retain')
            if not isinstance(t, str) or '{name}' not in t and '{dir}' not in t:
                p.append(f'{w}.retain: the retained counterpart template, e.g. "research/x/cache/datasets/{{name}}"')
            elif clean_rel(t.replace('{name}', 'n').replace('{dir}', 'd')) is None:
                p.append(f'{w}.retain: a relative path template inside the workdir')
            elif not t.startswith('{dir}') and not any(t.startswith(x.rstrip('/') + '/') for x in roots):
                p.append(f'{w}.retain: {t!r} lies outside the declared roots (no cross-study or external retained '
                         'copy: the counterpart must belong to this campaign)')
        if 'deferred' in r and not isinstance(r['deferred'], bool):
            p.append(f'{w}.deferred: true (keep through handoff and review; acted on only by the explicit deferred '
                     'pass) or false')
        if 'notBefore' in r and (not isinstance(r['notBefore'], str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',
                                                                                         r['notBefore'])):
            p.append(f'{w}.notBefore: a retention date YYYY-MM-DD (UTC) before which the rule only defers')
        if r['class'] == 'keep' and (r.get('deferred') or r.get('notBefore')):
            p.append(f'{w}: a keep rule takes no deferral')
    return p


def classify(rel, rules):
    for r in rules.get('rules') or []:
        if fnmatch.fnmatchcase(rel, r['glob']):
            return r
    return None


def walk_roots(root, rules):
    dev = os.stat(root).st_dev
    for r in rules['roots']:
        top = os.path.join(root, r)
        if not os.path.isdir(top) or os.path.islink(top):
            continue
        for d, dirs, files in os.walk(top):
            dirs[:] = sorted(x for x in dirs if not os.path.islink(os.path.join(d, x)) and
                             os.lstat(os.path.join(d, x)).st_dev == dev)
            for f in sorted(files):
                full = os.path.join(d, f)
                yield os.path.relpath(full, root), os.lstat(full)


def inventory(root, rules):
    rows = {'compress': [0, 0], 'duplicate': [0, 0], 'keep': [0, 0], 'unclassified': [0, 0], 'compressed': [0, 0]}
    uncl = []
    for rel, st in walk_roots(root, rules):
        if not os.path.isfile(os.path.join(root, rel)) or os.path.islink(os.path.join(root, rel)):
            continue
        r = classify(rel, rules)
        k = 'compressed' if rel.endswith('.zst') else (r['class'] if r else 'unclassified')
        rows[k][0] += 1
        rows[k][1] += alloc(st)
        if k == 'unclassified' and len(uncl) < 50:
            uncl.append({'path': rel, 'allocBytes': alloc(st)})
    return {'byClass': {k: {'files': v[0], 'allocBytes': v[1]} for k, v in rows.items()}, 'unclassifiedSample': uncl}


def today():
    return datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')


def campaign_plan(root, rules, pid, git=True, now=None, deferred_pass=False):
    """A plan from explicit rules: compress-class files ≥ minBytes (not .zst, no live companions), duplicate-class
    files whose retained counterpart exists and is byte-identical. Everything is hashed in full. A rule marked
    `deferred` is acted on only by the explicit deferred pass (deferred_pass=True, which takes ONLY those rules);
    a rule with `notBefore` defers until that UTC date (`now`, YYYY-MM-DD, is the clock; tests simulate it)."""
    now = now or today()
    ctx_like = Ctx({'root': root, 'git': git})
    acts, excl, deferred = [], [], []
    taken = set()
    for rel, st in walk_roots(root, rules):
        r = classify(rel, rules)
        if not r or r['class'] == 'keep' or rel.endswith('.zst') or rel in taken:
            continue
        if bool(r.get('deferred')) != bool(deferred_pass):
            if r.get('deferred'):
                deferred.append({'path': rel, 'rule': r['glob'], 'reason': 'deferred to the explicit pass (kept '
                                 'through handoff and review)'})
            continue
        if r.get('notBefore') and now < r['notBefore']:
            deferred.append({'path': rel, 'rule': r['glob'], 'reason': f'retention: not before {r["notBefore"]} '
                                                                        f'(clock {now})'})
            continue
        full = os.path.join(root, rel)
        try:
            ctx_like.path_ok(rel)
        except Skip as e:
            excl.append({'path': rel, 'reason': str(e)})
            continue
        job = rel.split('/jobs/', 1)
        lock = None
        if len(job) == 2:
            lock = job[0] + '/jobs/' + job[1].split('/', 1)[0]
        base = {'path': rel, 'bytes': st.st_size, 'allocBytes': alloc(st), 'dev': st.st_dev, 'ino': st.st_ino,
                'mtimeNs': st.st_mtime_ns, 'class': r['class'], 'owner': rules.get('owner', 'campaign'),
                'retention': r['why'], 'deps': 'declared by the campaign manifest storage rules', 'lock': lock,
                'sidecars': []}
        if r['class'] == 'compress':
            if st.st_size < r.get('minBytes', 64 << 20):
                continue
            if r.get('reader') == 'sqlite':
                try:
                    sqlite_companions(full)
                except Skip as e:
                    excl.append({'path': rel, 'reason': str(e)})
                    continue
            sha, _ = sha256_file(full)
            rc_ = r.get('readerCheck', 'first')
            first = not any(a['group'] == f'compress:{r["glob"]}' for a in acts)
            acts.append({**base, 'op': 'compress', 'sha256': sha, 'group': f'compress:{r["glob"]}',
                         'reader': r.get('reader'), 'readerCheck': rc_ is True or (rc_ == 'first' and first),
                         'expectedSavingBytes': int(alloc(st) * 0.5),
                         'restore': f'test ! -e {rel} && zstd -d {rel}.zst -o {rel} && sha256sum {rel}  # {sha}'})
        else:
            t = r['retain'].replace('{name}', os.path.basename(rel)).replace('{dir}', os.path.dirname(rel))
            keep = clean_rel(t)
            if keep is None or keep == rel or not os.path.isfile(os.path.join(root, keep)):
                excl.append({'path': rel, 'reason': f'no retained counterpart {t}: kept'})
                continue
            try:
                ctx_like.path_ok(keep, 'retained copy')
            except Skip as e:
                excl.append({'path': rel, 'reason': f'retained counterpart unusable: {e}'})
                continue
            sha, _ = sha256_file(full)
            ksha, _ = sha256_file(os.path.join(root, keep))
            if sha != ksha:
                excl.append({'path': rel, 'reason': f'differs from {keep}: kept'})
                continue
            taken.add(keep)
            acts.append({**base, 'op': 'remove-duplicate', 'sha256': sha, 'group': f'duplicate:{r["glob"]}',
                         'retained': {'path': keep, 'sha256': ksha}, 'expectedSavingBytes': alloc(st),
                         'restore': f'cp {keep} {rel}.tmp && sha256sum {rel}.tmp (must be {sha}) && mv -n {rel}.tmp '
                                    f'{rel}'})
    # a retained counterpart is never also a removal candidate
    keeps = {a['retained']['path'] for a in acts if a['op'] == 'remove-duplicate'}
    acts = [a for a in acts if a['path'] not in keeps]
    for i, a in enumerate(acts):
        a['id'] = f'M{i + 1:05d}'
    return {'schema': SCHEMA_PLAN, 'id': pid, 'created': utcnow(), 'root': root, 'git': git, 'actions': acts,
            'excluded': excl, 'deferred': deferred, 'clock': now, 'deferredPass': bool(deferred_pass),
            'rulesSha256': hashlib.sha256(json.dumps(rules, sort_keys=True).encode()).hexdigest()}


def ledger_summary(plan, log):
    """What the completed actions created, removed and kept (from the transaction log only)."""
    out = {'compressedSourceBytes': 0, 'zstBytesCreated': 0, 'removedDuplicateBytes': 0, 'removedVerifiedBytes': 0,
           'freedAllocBytes': 0, 'statvfsGainBytes': 0, 'peakTemporaryBytesUpperBound': 0, 'retainedLocations': [],
           'errors': [], 'skips': [], 'done': 0}
    by = {a['id']: a for a in plan['actions']}
    keep = set()
    for r in log.recs:
        a = by.get(r.get('action'))
        if r.get('event') == 'failed':
            out['errors'].append({'action': r['action'], 'class': r.get('class'), 'why': r.get('why')})
        if not a or r.get('event') != 'done':
            continue
        out['done'] += 1
        out['freedAllocBytes'] += r.get('freedAllocBytes') or 0
        out['statvfsGainBytes'] += r.get('statvfsGainBytes') or 0
        if a['op'] == 'compress':
            zb = (r.get('zst') or {}).get('bytes') or 0
            out['compressedSourceBytes'] += a['bytes']
            out['zstBytesCreated'] += zb
            out['peakTemporaryBytesUpperBound'] = max(out['peakTemporaryBytesUpperBound'],
                                                      zb + (a['bytes'] if a.get('readerCheck') else 0))
        elif a['op'] == 'remove-duplicate':
            out['removedDuplicateBytes'] += a['bytes']
            keep.add(a['retained']['path'])
        else:
            out['removedVerifiedBytes'] += a['bytes']
    for aid in by:
        st = log.state(aid)
        if st == 'skip':
            out['skips'].append({'action': aid, 'path': by[aid]['path'], 'why': log.last(aid, 'skip').get('why')})
    out['retainedLocations'] = sorted(keep)
    return out


def cmd_inventory(args):
    rules = load_json(args.rules)
    rules = rules.get('storage', rules)
    bad = validate_rules(rules, args.root)
    if bad:
        raise Refused('invalid storage rules:\n  - ' + '\n  - '.join(bad))
    out = {'schema': 'mt-storage-inventory/1', 't': utcnow(), 'root': args.root, **inventory(args.root, rules)}
    if args.out:
        write_json(args.out, out)
    print(json.dumps(out['byClass']))
    return EXIT_OK


def cmd_campaign_plan(args):
    rules = load_json(args.rules)
    rules = rules.get('storage', rules)
    bad = validate_rules(rules, args.root)
    if bad:
        raise Refused('invalid storage rules:\n  - ' + '\n  - '.join(bad))
    plan = campaign_plan(os.path.realpath(args.root), rules, args.id or f'campaign-{utcnow()}', not args.no_git,
                         now=args.now, deferred_pass=args.deferred_pass)
    bad = validate_plan(plan)
    if bad:
        raise Integrity('generated plan invalid: ' + '; '.join(bad[:5]))
    write_json(args.out, plan, mode=0o444)
    print(json.dumps({'actions': len(plan['actions']), 'excluded': len(plan['excluded'])}))
    return EXIT_OK


# =========================================================================================== CLI ======
def main(argv=None):
    ap = argparse.ArgumentParser(prog='storage_maintenance.py', description=__doc__.split('\n\n')[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('check')
    c.add_argument('plan')
    c.add_argument('--log')
    c.add_argument('--only', nargs='*')
    c.add_argument('--hash', action='store_true')
    c.add_argument('--out')
    c.add_argument('--verbose', action='store_true')
    c = sub.add_parser('apply')
    c.add_argument('plan')
    c.add_argument('--log', required=True)
    c.add_argument('--only', nargs='*')
    c.add_argument('--ids', nargs='*')
    c.add_argument('--limit', type=int)
    c.add_argument('--reserve-gib', type=float, default=100.0)
    c.add_argument('--scratch')
    c.add_argument('--admission-lock')
    c.add_argument('--require-quiet-root')
    c.add_argument('--self-campaign')
    c = sub.add_parser('verify')
    c.add_argument('plan')
    c.add_argument('--log', required=True)
    c.add_argument('--deep', action='store_true')
    c.add_argument('--out')
    c = sub.add_parser('restore')
    c.add_argument('plan')
    c.add_argument('--log')
    c.add_argument('--action', required=True)
    c.add_argument('--to')
    c = sub.add_parser('report')
    c.add_argument('plan')
    c.add_argument('--log', required=True)
    c.add_argument('--out')
    c = sub.add_parser('inventory')
    c.add_argument('--root', required=True)
    c.add_argument('--rules', required=True)
    c.add_argument('--out')
    c = sub.add_parser('campaign-plan')
    c.add_argument('--root', required=True)
    c.add_argument('--rules', required=True)
    c.add_argument('--out', required=True)
    c.add_argument('--id')
    c.add_argument('--no-git', action='store_true')
    c.add_argument('--now', help='the clock for notBefore rules, YYYY-MM-DD (default: today, UTC)')
    c.add_argument('--deferred-pass', action='store_true', help='plan only the rules marked deferred')
    args = ap.parse_args(argv)
    if getattr(args, 'reserve_gib', 100.0) < 100:
        print('storage_maintenance: the reserve is never below 100 GiB', file=sys.stderr)
        return EXIT_REFUSED
    fn = {'check': cmd_check, 'apply': cmd_apply, 'verify': cmd_verify, 'restore': cmd_restore, 'report': cmd_report,
          'inventory': cmd_inventory, 'campaign-plan': cmd_campaign_plan}[args.cmd]
    try:
        return fn(args)
    except (Refused, Integrity, Resource, Busy) as e:
        print(f'storage_maintenance: {type(e).__name__.upper()}: {e}', file=sys.stderr)
        return e.code


if __name__ == '__main__':
    sys.exit(main())
