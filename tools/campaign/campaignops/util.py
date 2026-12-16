"""Small durable-I/O helpers: UTC times, atomic JSON, append-only JSONL, flock locks, hashes, sizes."""
import datetime as _dt
import errno
import fcntl
import hashlib
import json
import os
import re
import time

GiB = 2 ** 30
MiB = 2 ** 20


def utcnow():
    """UTC time as ISO-8601 with milliseconds and a Z suffix (from the clock, never estimated)."""
    return _dt.datetime.now(_dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3] + 'Z'


def iso_of(ts):
    return _dt.datetime.fromtimestamp(ts, _dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3] + 'Z'


def ts_of(iso):
    """Seconds since the epoch of an ISO time written by utcnow()/iso_of(); None for None."""
    if not iso:
        return None
    s = iso[:-1] if iso.endswith('Z') else iso
    fmt = '%Y-%m-%dT%H:%M:%S.%f' if '.' in s else '%Y-%m-%dT%H:%M:%S'
    return _dt.datetime.strptime(s, fmt).replace(tzinfo=_dt.timezone.utc).timestamp()


def fsync_dir(path):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def atomic_write_bytes(path, data, mode=0o644):
    """Write a whole file atomically: a unique temporary file in the same directory, fsync, rename, fsync the directory.
    A reader sees the old or the new content, never a partial file."""
    d = os.path.dirname(os.path.abspath(path))
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(d, f'.{os.path.basename(path)}.tmp-{os.getpid()}-{os.urandom(4).hex()}')
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise
    fsync_dir(d)


def dumps(obj):
    return json.dumps(obj, indent=1, sort_keys=True, ensure_ascii=False) + '\n'


def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def atomic_write_json(path, obj, mode=0o644):
    atomic_write_bytes(path, dumps(obj).encode('utf-8'), mode)


def read_json(path, default=None):
    try:
        with open(path, 'rb') as f:
            return json.loads(f.read().decode('utf-8'))
    except FileNotFoundError:
        return default


class DuplicateKey(ValueError):
    """A JSON object names the same key twice (policy 2.1.0, OPS01B B5): never resolved by "last value wins"."""


def _no_duplicates(pairs):
    out = {}
    for k, v in pairs:
        if k in out:
            raise DuplicateKey(f'duplicate key {k!r} in a JSON object')
        out[k] = v
    return out


def _no_constant(c):
    raise ValueError(f'non-finite constant {c} is not JSON')


def loads_strict(text, finite=True):
    """json.loads that refuses duplicate object keys (DuplicateKey) and, with `finite`, NaN/Infinity (ValueError)."""
    if isinstance(text, (bytes, bytearray)):
        text = text.decode('utf-8')
    if finite:
        return json.loads(text, object_pairs_hook=_no_duplicates, parse_constant=_no_constant)
    return json.loads(text, object_pairs_hook=_no_duplicates)


def read_json_strict(path, default=None, finite=True):
    """read_json with loads_strict (duplicate keys and non-finite constants refused)."""
    try:
        with open(path, 'rb') as f:
            return loads_strict(f.read(), finite=finite)
    except FileNotFoundError:
        return default


def append_jsonl(path, obj):
    """Append one JSON line with a single write(2) on an O_APPEND descriptor, then fsync (append-only logs)."""
    line = (json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    fd = os.open(path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
    try:
        n = os.write(fd, line)
        if n != len(line):
            raise OSError(errno.EIO, f'short append to {path}')
        os.fsync(fd)
    finally:
        os.close(fd)


def read_jsonl(path, start=0):
    """Read the complete JSON lines of a file from byte offset `start`. A trailing partial line (a writer mid-append) is
    not returned. Returns (records, next_offset); unparseable complete lines are returned as {'_unparseable': text}."""
    try:
        with open(path, 'rb') as f:
            f.seek(start)
            data = f.read()
    except FileNotFoundError:
        return [], start
    end = data.rfind(b'\n')
    if end < 0:
        return [], start
    out = []
    for raw in data[:end].split(b'\n'):
        if not raw.strip():
            continue
        try:
            out.append(json.loads(raw.decode('utf-8')))
        except (ValueError, UnicodeDecodeError):
            out.append({'_unparseable': raw[:200].decode('utf-8', 'replace')})
    return out, start + end + 1


def sha256_file(path, bufsize=4 * MiB):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        while True:
            b = f.read(bufsize)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def stable_id(*parts):
    return hashlib.sha256('\x1f'.join(str(p) for p in parts).encode('utf-8')).hexdigest()[:16]


class LockBusy(Exception):
    pass


class FileLock:
    """An exclusive flock(2) on a lock file: released by the kernel on any exit (SIGKILL included), so it can never be
    stale and needs no PID check. `timeout=0` fails at once (LockBusy); None waits forever."""

    def __init__(self, path, timeout=30.0):
        self.path, self.timeout, self.fd = path, timeout, None

    def acquire(self):
        os.makedirs(os.path.dirname(os.path.abspath(self.path)), exist_ok=True)
        fd = os.open(self.path, os.O_RDWR | os.O_CREAT, 0o644)
        deadline = None if self.timeout is None else time.monotonic() + self.timeout
        while True:
            try:
                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                self.fd = fd
                return self
            except BlockingIOError:
                if deadline is not None and time.monotonic() >= deadline:
                    os.close(fd)
                    raise LockBusy(self.path)
                time.sleep(0.05)

    def release(self):
        if self.fd is not None:
            try:
                fcntl.flock(self.fd, fcntl.LOCK_UN)
            finally:
                os.close(self.fd)
                self.fd = None

    def __enter__(self):
        return self.acquire()

    def __exit__(self, *exc):
        self.release()
        return False


def boot_id():
    override = os.environ.get('MT_CAMPAIGN_TEST_BOOT_ID')  # acceptance tests only: simulates a host restart
    if override:
        return override
    try:
        with open('/proc/sys/kernel/random/boot_id') as f:
            return f.read().strip()
    except OSError:
        return 'unknown'


_SIZE = re.compile(r'^\s*(\d+(?:\.\d+)?)\s*([KMGT]?)(i?B?)?\s*$', re.I)


def parse_size(v):
    """'44G' / '512M' / '1.5G' / an integer → bytes (powers of 1024, as systemd reads them). None → None."""
    if v is None:
        return None
    if isinstance(v, bool):
        raise ValueError(f'not a size: {v!r}')
    if isinstance(v, (int, float)):
        return int(v)
    m = _SIZE.match(str(v))
    if not m:
        raise ValueError(f'not a size: {v!r}')
    n = float(m.group(1))
    mult = {'': 1, 'K': 2 ** 10, 'M': 2 ** 20, 'G': 2 ** 30, 'T': 2 ** 40}[m.group(2).upper()]
    return int(n * mult)


def fmt_bytes(n):
    if n is None:
        return '—'
    for unit, size in (('TiB', 2 ** 40), ('GiB', GiB), ('MiB', MiB), ('KiB', 1024)):
        if abs(n) >= size:
            return f'{n / size:.2f} {unit}'
    return f'{n} B'


def age(iso, now=None):
    t = ts_of(iso)
    return None if t is None else (now if now is not None else time.time()) - t


def human_age(seconds):
    if seconds is None:
        return '—'
    s = int(seconds)
    if s < 120:
        return f'{s} s'
    if s < 7200:
        return f'{s // 60} min {s % 60} s'
    return f'{s // 3600} h {(s % 3600) // 60} min'
