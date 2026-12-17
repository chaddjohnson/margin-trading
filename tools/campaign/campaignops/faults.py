"""Test-only fault injection for the OPS01B acceptance scenarios: inert unless MT_CAMPAIGN_TEST_FAULTS names a file.

The file is JSON: {"faults": [{"point": P, "action": A, "campaign": C?, "stage": S?, "attempt": N?, "count": K?,
"seconds": T?}, ...]}. A fault fires at its point when every given selector matches; `count` bounds how many times it
fires (default 1, or unlimited while `seconds` runs), `seconds` limits firing to that many seconds after its first hit.
Every firing is counted in <file>.state.json (under a lock, so separate processes share the counts) and recorded as a
`test-fault-injected` event in the campaign. Selectors: campaign, stage, attempt, unit, where. Points (each documented
where it is checked):

  supervisor-launch      launch_supervisor, before systemd-run        fail
  watchdog-after-record  the watchdog, after persisting a restart     exit (the pass process dies)
  attempt-start          launch_attempt, before systemd-run           bad-property (systemd refuses the unit)
  attempt-after-start    launch_attempt, after systemd-run returned   timeout | exit (the supervisor dies)
  attempt-show           the supervisor's property reads of attempts  fail
  watchdog-check         the watchdog's check of one campaign, first  fail (the user manager does not answer; SD05 F1)
  list-units             a unit enumeration (where: reconcile | gate  fail (a failed listing; SD05 F2)
                         in the supervisor; critical in the
                         watchdog's check of an unknown-visibility
                         critical state, SD05 review R5)

Production never sets the variable; the acceptance harness sets it only for its own temporary roots.
"""
import json
import os
import time

from .util import FileLock, atomic_write_json, utcnow

ENV = 'MT_CAMPAIGN_TEST_FAULTS'


def hit(point, store=None, **ctx):
    """The action of the first matching fault that fires now, else None (always None without the variable)."""
    path = os.environ.get(ENV)
    if not path or not os.path.exists(path):
        return None
    with open(path) as f:
        spec = json.load(f)
    cid = store.cid if store is not None else None
    sel = {'campaign': cid, **ctx}
    with FileLock(path + '.lock', timeout=30):
        sp = path + '.state.json'
        try:
            with open(sp) as f:
                state = json.load(f)
        except FileNotFoundError:
            state = {}
        for i, fl in enumerate(spec.get('faults') or []):
            if fl.get('point') != point:
                continue
            if any(k in fl and fl[k] != sel.get(k) for k in ('campaign', 'stage', 'attempt', 'unit', 'where')):
                continue
            key = str(i)
            rec = state.get(key) or {'hits': 0, 'first': None}
            now = time.time()
            if fl.get('seconds') is not None:
                if rec['first'] is not None and now - rec['first'] > fl['seconds']:
                    continue
                if fl.get('count') is not None and rec['hits'] >= fl['count']:
                    continue
            elif rec['hits'] >= fl.get('count', 1):
                continue
            rec = {'hits': rec['hits'] + 1, 'first': rec['first'] if rec['first'] is not None else now,
                   'last': utcnow()}
            state[key] = rec
            atomic_write_json(sp, state)
            if store is not None:
                try:
                    store.event('test-fault-injected', point=point, action=fl.get('action'), hit=rec['hits'],
                                fault=i, label='injected (test-only)', **{k: v for k, v in ctx.items()})
                except Exception:
                    pass
            return fl.get('action')
    return None
