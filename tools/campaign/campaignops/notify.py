"""Notifications: a durable outbox, stable event ids, deduplication, rate limits and bounded delivery attempts.

Sinks
  local   always on: every notification is appended to <campaign>/notifications.jsonl and to the root's
          notifications.jsonl (read with `campaign.py status` / `events`). Detection and recovery never depend on any
          other sink.
  ntfy    optional, owner-configured only: an ntfy-compatible HTTP POST (ntfy.sh, a self-hosted ntfy, or any endpoint
          that accepts a text body with Title/Priority/Tags headers). Configuration lives OUTSIDE Git in
          ~/.config/margin-trading/campaign-notify.json (mode 0600; a token in a separate file); see
          docs/research/CAMPAIGN_OPERATIONS.md §8. Messages carry the campaign id, stage, state and a short reason —
          never secrets, paths to credentials, or market data.
A failed delivery is logged (event `notification-failed`) and retried at most `attempts` times with backoff; it never
raises into the supervisor or the watchdog and never changes the campaign's state.
"""
import json
import os
import socket
import time
import urllib.error
import urllib.request

from .util import append_jsonl, atomic_write_json, read_json, read_jsonl, stable_id, ts_of, utcnow

CONFIG = os.path.expanduser('~/.config/margin-trading/campaign-notify.json')
KINDS = {  # kind → (priority 1-5, tags, rate-limited?)
    'campaign-start': (3, 'arrow_forward', False),
    'failure': (4, 'warning', True),
    'recovery-initiated': (3, 'arrows_counterclockwise', True),
    'recovery-completed': (3, 'white_check_mark', True),
    'blocker': (5, 'rotating_light', False),
    'resource-warning': (4, 'warning', True),
    'delivery-complete': (3, 'checkered_flag', False),
    'supervisor-restarted': (4, 'arrows_counterclockwise', True),
    'heartbeat-stale': (4, 'hourglass', True),
    'watchdog-missing': (4, 'warning', True),
    'test': (2, 'test_tube', False),
}
ATTEMPTS = 3
BACKOFF = (30, 120, 600)


def load_config(path=None):
    """The owner's sink configuration, or {'sinks': []} (local only). A world-readable config is refused."""
    p = path or os.environ.get('MT_CAMPAIGN_NOTIFY_CONFIG') or CONFIG
    if not os.path.exists(p):
        return {'sinks': [], 'path': p, 'configured': False}
    st = os.stat(p)
    if st.st_mode & 0o077:
        return {'sinks': [], 'path': p, 'configured': False,
                'error': f'{p} is readable by others (mode {oct(st.st_mode & 0o777)}): chmod 600 it; ignored'}
    with open(p) as f:
        cfg = json.load(f)
    cfg['path'], cfg['configured'] = p, True
    return cfg


def enqueue(cdir, root, campaign, kind, title, message, key=None, rate_limit_s=600, now=None, rate_key=''):
    """Queue one notification. The id is stable for (campaign, kind, key): the same event is never queued twice;
    rate-limited kinds are queued at most once per `rate_limit_s` per (campaign, kind, rate_key). Returns the id or None
    (suppressed)."""
    now = now or time.time()
    nid = stable_id(campaign, kind, key if key is not None else title)
    outbox = os.path.join(cdir, 'outbox')
    log = os.path.join(cdir, 'notifications.jsonl')
    recs = read_jsonl(log)[0]
    if any(r.get('id') == nid for r in recs) or os.path.exists(os.path.join(outbox, nid + '.json')):
        return None
    pri, tags, limited = KINDS.get(kind, (3, '', True))
    if limited:
        last = max((ts_of(r['t']) for r in recs if r.get('kind') == kind and r.get('state') == 'queued'
                    and r.get('rateKey', '') == rate_key), default=None)
        if last is not None and now - last < rate_limit_s:
            append_jsonl(log, {'t': utcnow(), 'id': nid, 'kind': kind, 'state': 'rate-limited', 'title': title,
                               'rateKey': rate_key})
            return None
    n = {'id': nid, 'campaign': campaign, 'kind': kind, 'title': title, 'message': message, 'priority': pri,
         'tags': tags, 'queuedAt': utcnow(), 'host': socket.gethostname(), 'attempts': {}, 'nextAt': {}}
    atomic_write_json(os.path.join(outbox, nid + '.json'), n)
    entry = {'t': n['queuedAt'], 'id': nid, 'kind': kind, 'state': 'queued', 'title': title, 'rateKey': rate_key}
    append_jsonl(log, entry)
    if root:
        append_jsonl(os.path.join(root, 'notifications.jsonl'), {**entry, 'campaign': campaign})
    return nid


def deliver(cdir, config=None, now=None, event=None, timeout=10):
    """Try every queued notification on every configured sink whose next attempt is due. Never raises.
    `event(kind, **fields)` records failures in the campaign's event log."""
    try:
        cfg = config if config is not None else load_config()
    except Exception as e:  # a broken config must not stop a campaign
        cfg = {'sinks': [], 'error': f'config unreadable: {e}'}
    now = now or time.time()
    outbox = os.path.join(cdir, 'outbox')
    log = os.path.join(cdir, 'notifications.jsonl')
    results = []
    try:
        names = sorted(os.listdir(outbox))
    except FileNotFoundError:
        return results
    sinks = [s for s in cfg.get('sinks', []) if s.get('enabled', True)]
    for name in names:
        if not name.endswith('.json'):
            continue
        path = os.path.join(outbox, name)
        n = read_json(path)
        if not n:
            continue
        pending = False
        for s in sinks:
            sname = s.get('name') or s.get('type')
            st = n['attempts'].get(sname, {'tries': 0, 'state': 'pending'})
            if st['state'] in ('sent', 'failed'):
                continue
            if now < n['nextAt'].get(sname, 0):
                pending = True
                continue
            ok, detail = _send(s, n, timeout)
            st['tries'] += 1
            if ok:
                st['state'] = 'sent'
                append_jsonl(log, {'t': utcnow(), 'id': n['id'], 'kind': n['kind'], 'state': 'sent', 'sink': sname})
            else:
                if st['tries'] >= int(s.get('attempts', ATTEMPTS)):
                    st['state'] = 'failed'
                else:
                    n['nextAt'][sname] = now + BACKOFF[min(st['tries'] - 1, len(BACKOFF) - 1)] * float(
                        s.get('backoffScale', 1))
                    pending = True
                append_jsonl(log, {'t': utcnow(), 'id': n['id'], 'kind': n['kind'], 'state': 'delivery-error',
                                   'sink': sname, 'try': st['tries'], 'final': st['state'] == 'failed',
                                   'detail': detail[:300]})
                if event:
                    try:
                        event('notification-failed', notification=n['id'], sink=sname, attempt=st['tries'],
                              final=st['state'] == 'failed', detail=detail[:300])
                    except Exception:
                        pass
            n['attempts'][sname] = st
            results.append({'id': n['id'], 'sink': sname, 'ok': ok, 'detail': detail})
        if pending:
            atomic_write_json(path, n)
        else:
            append_jsonl(log, {'t': utcnow(), 'id': n['id'], 'kind': n['kind'], 'state': 'closed',
                               'sinks': {k: v['state'] for k, v in n['attempts'].items()}})
            try:
                os.unlink(path)
            except FileNotFoundError:
                pass
    return results


def _send(sink, n, timeout):
    try:
        if sink.get('type') == 'ntfy':
            url = sink['url']
            headers = {'Title': n['title'][:200].encode('ascii', 'replace').decode('ascii'),
                       'Priority': str(n['priority']), 'Tags': n['tags'], 'X-Event-Id': n['id']}
            tok = sink.get('tokenFile')
            if tok:
                with open(os.path.expanduser(tok)) as f:
                    headers['Authorization'] = 'Bearer ' + f.read().strip()
            body = f'{n["message"]}\n(host {n["host"]}, campaign {n["campaign"]}, event {n["id"]})'.encode('utf-8')
            req = urllib.request.Request(url, data=body, headers=headers, method='POST')
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return 200 <= r.status < 300, f'HTTP {r.status}'
        return False, f'unknown sink type {sink.get("type")!r}'
    except urllib.error.HTTPError as e:  # it holds the error response: close it
        e.close()
        return False, f'HTTPError: HTTP {e.code} {e.reason}'
    except (urllib.error.URLError, OSError, ValueError, KeyError) as e:
        return False, f'{type(e).__name__}: {e}'


def summary(cdir):
    recs = read_jsonl(os.path.join(cdir, 'notifications.jsonl'))[0]
    out = {'queued': 0, 'sent': 0, 'deliveryErrors': 0, 'failedFinal': 0, 'rateLimited': 0, 'pending': 0}
    for r in recs:
        s = r.get('state')
        if s == 'queued':
            out['queued'] += 1
        elif s == 'sent':
            out['sent'] += 1
        elif s == 'delivery-error':
            out['deliveryErrors'] += 1
            out['failedFinal'] += 1 if r.get('final') else 0
        elif s == 'rate-limited':
            out['rateLimited'] += 1
    try:
        out['pending'] = len([x for x in os.listdir(os.path.join(cdir, 'outbox')) if x.endswith('.json')])
    except FileNotFoundError:
        pass
    out['last'] = recs[-5:]
    return out
