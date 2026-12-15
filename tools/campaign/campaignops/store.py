"""The durable campaign directory: <root>/<campaign>/ (outside Git; never sealed scientific results).

  manifest.json      the normalized manifest (immutable, 0444); identity.json its sha256, tool digest, Git, host, boot
  status.json        the atomic status snapshot (every read-modify-write under state.lock)
  heartbeat.json     the supervisor's heartbeat (atomic; at most every monitor.heartbeatSeconds)
  events.jsonl       the append-only event log (UTC, stable kinds)
  budget.jsonl       the hard-cap ledger (budget.py)      forecast.jsonl  advisory forecasts (forecast.py)
  notifications.jsonl, outbox/                            notification log and queue (notify.py)
  stages/<stage>/complete.json                            the stage completion marker (output hashes; 0444)
  stages/<stage>/checkpoint/                              the stage's own checkpoint directory (kept across attempts)
  stages/<stage>/a<n>/{output.txt,progress.jsonl,started.json,exit.json,attempt.json,diagnostics.txt}
  quarantine/        unsealed partial outputs moved aside before a restart (never deleted)
  supervisor.lock    flock: the one supervisor that owns the campaign;  state.lock / budget.lock: writer locks
The root defaults to ~/.local/state/margin-trading/campaigns (MT_CAMPAIGN_ROOT overrides; tests use a temporary root).
"""
import os

from . import STATUS_SCHEMA
from .util import FileLock, append_jsonl, atomic_write_json, read_json, utcnow

DEFAULT_ROOT = os.path.expanduser('~/.local/state/margin-trading/campaigns')
ACTIVE = ('running', 'retry-wait', 'waiting')
IDLE = ('created', 'paused', 'stopped', 'blocked', 'failed', 'complete')
TERMINAL = ('blocked', 'failed', 'complete', 'stopped')


def default_root():
    return os.environ.get('MT_CAMPAIGN_ROOT') or DEFAULT_ROOT


def campaigns(root):
    try:
        names = sorted(os.listdir(root))
    except FileNotFoundError:
        return []
    return [n for n in names if not n.startswith('.') and os.path.exists(os.path.join(root, n, 'identity.json'))]


class Store:
    def __init__(self, root, cid):
        self.root = os.path.abspath(root)
        self.cid = cid
        self.dir = os.path.join(self.root, cid)

    # ----- paths -----
    def p(self, *parts):
        return os.path.join(self.dir, *parts)

    def stage_dir(self, sid):
        return self.p('stages', sid)

    def attempt_dir(self, sid, n):
        return self.p('stages', sid, f'a{n}')

    def checkpoint_dir(self, sid):
        return self.p('stages', sid, 'checkpoint')

    def exists(self):
        return os.path.exists(self.p('identity.json'))

    # ----- immutable parts -----
    def manifest(self):
        m = read_json(self.p('manifest.json'))
        if m is None:
            raise FileNotFoundError(f'no campaign {self.cid!r} under {self.root}')
        return m

    def identity(self):
        return read_json(self.p('identity.json'))

    # ----- status -----
    def status(self):
        return read_json(self.p('status.json'))

    def update(self, fn, lock_timeout=60):
        """Read-modify-write of status.json under state.lock; `fn(status)` mutates it in place."""
        with FileLock(self.p('state.lock'), timeout=lock_timeout):
            s = read_json(self.p('status.json')) or {}
            fn(s)  # mutates in place; a return value is ignored
            s['updatedAt'] = utcnow()
            s['schema'] = STATUS_SCHEMA
            atomic_write_json(self.p('status.json'), s)
            return s

    def event(self, kind, **fields):
        e = {'t': utcnow(), 'campaign': self.cid, 'kind': kind}
        e.update(fields)
        append_jsonl(self.p('events.jsonl'), e)
        return e

    def heartbeat(self, info):
        atomic_write_json(self.p('heartbeat.json'), {'t': utcnow(), **info})

    def read_heartbeat(self):
        return read_json(self.p('heartbeat.json'))

    def supervisor_unit(self):
        m = self.manifest()
        return f'{m["units"]["prefix"]}-{self.cid}-supervisor'

    def attempt_unit(self, sid, n):
        m = self.manifest()
        return f'{m["units"]["prefix"]}-{self.cid}-{sid}-a{n}'

    def unit_prefix(self):
        m = self.manifest()
        return f'{m["units"]["prefix"]}-{self.cid}-'
