"""Policy 2.2.0 (Storage Maintenance 02, 2026-12-17): the mandatory storage lifecycle of every campaign.

A manifest initialized under 2.2.0 declares `storage` (docs/research/CAMPAIGN_OPERATIONS.md §18,
docs/research/STORAGE_POLICY.md §10):

  "storage": {"estimate": "<estimate.json>", "estimateSha256": "<64 hex>",          before launch: validated estimate
              "roots": ["research/<study>/cache", ...],                            the campaign's output directories
              "rules": [{"glob", "class": "compress"|"duplicate"|"keep", "why", ...}],  explicit classification
              "owner": "<branch / study>"}
  or        {"optOut": {"kind": "non-research"|"test-fixture"|"no-outputs", "reason": "<why, ≥ 20 characters>"},
             "estimate": …, "estimateSha256": …}       (the estimate is still required unless kind is test-fixture or
                                                        no-outputs)

and, unless opted out, exactly one stage {"id": …, "kind": "storage-maintenance", "resources": {"diskPeakGiB": N}}
immediately before the gate. The tool expands it into a command stage that runs this snapshot's own engine
(`campaign.py storage-maintain`), so it can be neither replaced nor silently omitted: `init` refuses a manifest without
`storage`, the gate refuses COMPLETE without a clean maintenance record bound to the campaign and its manifest, and
status, terminal.json and the handoff show the outcome. Manifests initialized before 2.2.0 (no identity
`storagePolicy`) stay valid and run unchanged; their gate records `storage: legacy`.
"""
import datetime
import fcntl
import importlib.util
import json
import os
import re
import sys

from .util import atomic_write_json, sha256_file, utcnow

POLICY = '2.2.0'
OPT_OUT_KINDS = ('non-research', 'test-fixture', 'no-outputs')
NO_ESTIMATE_KINDS = ('test-fixture', 'no-outputs')
MAINT_ARGV = ['/usr/bin/python3', '-I', '-B', '${MT_TOOL}', 'storage-maintain', '--campaign-dir', '${MT_CAMPAIGN_DIR}']
MAINT_EXIT = {'2': 'protocol-stop', '3': 'integrity', '4': 'resource', '5': 'transient'}
HEX64 = re.compile(r'^[0-9a-f]{64}$')
LOCK_NAME = 'storage-maintenance.lock'


def _load(name):
    """The engine / preflight helper beside campaign.py (snapshot) or in tools/storage (repository)."""
    if name in sys.modules:
        return sys.modules[name]
    tool = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for cand in (os.path.join(tool, f'{name}.py'), os.path.join(os.path.dirname(tool), 'storage', f'{name}.py')):
        if os.path.exists(cand):
            spec = importlib.util.spec_from_file_location(name, cand)
            mod = importlib.util.module_from_spec(spec)
            sys.modules[name] = mod
            spec.loader.exec_module(mod)
            return mod
    raise ImportError(f'{name}.py is missing beside the tool (snapshot incomplete)')


def engine():
    return _load('storage_maintenance')


def preflight_helper():
    return _load('storage_preflight')


# ------------------------------------------------------------------------------------------ manifest validation --
def normalize_block(st, p):
    """Validate the `storage` block (None = a manifest before 2.2.0). Returns it (copied) or None."""
    if st is None:
        return None
    if not isinstance(st, dict):
        p.append('storage: an object is required (policy 2.2.0)')
        return None
    out = dict(st)
    oo = st.get('optOut')
    if oo is not None:
        if not isinstance(oo, dict) or oo.get('kind') not in OPT_OUT_KINDS or not isinstance(oo.get('reason'), str) \
                or len(oo['reason'].strip()) < 20:
            p.append(f'storage.optOut: {{"kind": {" | ".join(OPT_OUT_KINDS)}, "reason": <the reason, ≥ 20 characters>}}')
        if any(k in st for k in ('roots', 'rules')):
            p.append('storage: an opt-out declares no roots or rules')
    else:
        bad = engine().validate_rules(st, None)
        p.extend(bad)
    need_est = oo is None or (isinstance(oo, dict) and oo.get('kind') not in NO_ESTIMATE_KINDS)
    if need_est or 'estimate' in st:
        if not isinstance(st.get('estimate'), str) or not st['estimate']:
            p.append('storage.estimate: the storage estimate file (tools/storage/storage_preflight.py format) is '
                     'required before launch')
        if not HEX64.match(str(st.get('estimateSha256', ''))):
            p.append('storage.estimateSha256: the estimate file\'s SHA-256 (64 hex) pins it')
    return out


def expand_stage(s, where, p):
    """A `storage-maintenance` stage (or its stored expansion) → the command stage the tool runs."""
    if s.get('kind') == 'storage-maintenance':
        for k in ('command', 'resumeCommand', 'exitCodes', 'resume', 'checkpoint', 'budget'):
            if k in s:
                p.append(f'{where}.{k}: not allowed in a storage-maintenance stage (the tool defines it)')
        if not isinstance(s.get('resources'), dict) or 'diskPeakGiB' not in s['resources']:
            p.append(f'{where}.resources.diskPeakGiB: required (temporary .zst and restore-check space)')
        x = {k: v for k, v in s.items() if k not in ('kind',)}
        x.update({'kind': 'command', 'storageMaintenance': True, 'command': list(MAINT_ARGV), 'resume': 'restart',
                  'exitCodes': dict(MAINT_EXIT)})
        x.setdefault('description', 'post-campaign storage maintenance (policy 2.2.0): inventory, classification, '
                                    'verified lossless compression / duplicate removal, verification, record')
        return x
    if s.get('storageMaintenance'):
        if s.get('command') != MAINT_ARGV:
            p.append(f'{where}: a storage-maintenance stage runs the tool\'s own command only')
    return s


def placement_problems(m, stages):
    p = []
    sm = [i for i, s in enumerate(stages) if s.get('storageMaintenance')]
    st = m.get('storage')
    if st is None or st.get('optOut') is not None:
        if sm:
            p.append('stages: a storage-maintenance stage needs a `storage` block with roots and rules')
        return p
    if len(sm) != 1:
        p.append('stages: exactly one stage {"kind": "storage-maintenance"} is required (policy 2.2.0), immediately '
                 'before the gate')
    elif sm[0] != len(stages) - 2:
        p.append('stages: the storage-maintenance stage must come immediately before the gate (after every output)')
    return p


# ------------------------------------------------------------------------------------------ estimate ------------
ESTIMATE_CATEGORIES = ('outputs', 'temporary', 'verification', 'archive-restore', 'evidence', 'handoff')


def other_reservations(root, cid):
    """Disk already promised to other ACTIVE campaigns under the root: each one's largest declared stage peak."""
    out = []
    if not root or not os.path.isdir(root):
        return out
    for name in sorted(os.listdir(root)):
        d = os.path.join(root, name)
        if name == cid or not os.path.isfile(os.path.join(d, 'status.json')):
            continue
        try:
            s, mm = _json(os.path.join(d, 'status.json')), _json(os.path.join(d, 'manifest.json'))
        except (OSError, ValueError):
            continue
        if s.get('state') in ('running', 'waiting', 'retry-wait', 'paused'):
            peak = max([x.get('resources', {}).get('diskPeakGiB') or 0 for x in mm.get('stages', [])
                        if x.get('kind') == 'command'] or [0])
            if peak:
                out.append({'campaign': name, 'state': s['state'], 'peakGiB': peak})
    return out


def estimate_check(m, root=None):
    """[(level, detail)] for the storage estimate (OK | WARN | ERROR): the pinned file, the storage policy's capacity
    check (reserve and warning thresholds unchanged), every category of the peak named, every stage's declared peak
    covered, and the peaks already reserved by other active campaigns under the same root."""
    st = m.get('storage')
    if st is None:
        return []
    if 'estimate' not in st:
        return [('OK', f'no estimate: opted out ({st["optOut"]["kind"]})')]
    path = st['estimate'] if os.path.isabs(st['estimate']) else os.path.join(m['workdir'], st['estimate'])
    if not os.path.isfile(path):
        return [('ERROR', f'{path} is missing')]
    if sha256_file(path) != st.get('estimateSha256'):
        return [('ERROR', f'{path}: sha256 differs from storage.estimateSha256 (the pinned estimate)')]
    sp = preflight_helper()
    try:
        with open(path) as f:
            est = json.load(f)
        rep = sp.plan(est, base=m['workdir'])
    except (ValueError, OSError, sp.EstimateError) as e:
        return [('ERROR', f'{path}: invalid estimate: {e}')]
    out = []
    cats = {it.get('category') for it in est.get('items') or [] if isinstance(it, dict)}
    missing = [c for c in ESTIMATE_CATEGORIES if c not in cats]
    if missing:
        out.append(('ERROR', f'{path}: the estimate names no item for {missing} (policy 2.2.0: every component of '
                             f'the peak — {", ".join(ESTIMATE_CATEGORIES)} — with bytes and a basis; 0 is a valid '
                             'measured amount, a missing item is not)'))
    lvl = {'PASS': 'OK', 'WARN': 'WARN', 'REFUSE': 'ERROR'}[rep['verdict']]
    peak = sum(f['peakBytes'] if 'peakBytes' in f else f['peakGiB'] * 2 ** 30 for f in rep['filesystems'])
    res = other_reservations(root, m.get('campaign'))
    if res and rep['verdict'] != 'REFUSE':
        extra = sum(x['peakGiB'] for x in res) * 2 ** 30
        for f in rep['filesystems']:
            left = f['availableBytes'] - f['peakGiB'] * 2 ** 30 - extra
            if left < f['reserveGiB'] * 2 ** 30:
                lvl = 'ERROR'
                rep['reasons'].append(f'{f["mount"]}: with the peaks reserved by active campaigns '
                                      f'{[x["campaign"] for x in res]} ({extra / 2 ** 30:.1f} GiB) only '
                                      f'{left / 2 ** 30:.1f} GiB would remain (reserve {f["reserveGiB"]} GiB)')
    out.append((lvl, f'{rep["verdict"]}: peak {peak / 2 ** 30:.2f} GiB; ' +
                ('; '.join(rep['reasons'] + rep['warnings']) or 'reserve kept on every filesystem')))
    stage_peak = max([s['resources'].get('diskPeakGiB') or 0 for s in m['stages'] if s['kind'] == 'command'] or [0])
    if stage_peak * 2 ** 30 > peak + 1:
        out.append(('ERROR', f'a stage declares diskPeakGiB {stage_peak} above the estimate\'s peak '
                             f'{peak / 2 ** 30:.2f} GiB: the estimate must cover every stage'))
    return out


# ------------------------------------------------------------------------------------------ admission lock -------
def admission_busy(root):
    """True while a storage maintenance holds <root>/storage-maintenance.lock (campaign start/resume refuse)."""
    path = os.path.join(root, LOCK_NAME)
    if not os.path.exists(path):
        return False
    fd = os.open(path, os.O_RDONLY)
    try:
        fcntl.flock(fd, fcntl.LOCK_SH | fcntl.LOCK_NB)
        fcntl.flock(fd, fcntl.LOCK_UN)
        return False
    except BlockingIOError:
        return True
    finally:
        os.close(fd)


# ------------------------------------------------------------------------------------------ the stage -----------
def sdir(cdir):
    return os.path.join(cdir, 'storage')


def record_path(cdir):
    return os.path.join(sdir(cdir), 'record.json')


def _json(p):
    with open(p) as f:
        return json.load(f)


def run_maintenance(cdir, out=print):
    """The storage-maintenance stage. Exit 0 = clean record written; 2 refused; 3 integrity; 4 resource; 5 busy."""
    E = engine()
    m, ident, s = _json(os.path.join(cdir, 'manifest.json')), _json(os.path.join(cdir, 'identity.json')), \
        _json(os.path.join(cdir, 'status.json'))
    st = m.get('storage')
    if st is None or st.get('optOut') is not None:
        out('storage-maintain: this campaign declares no storage maintenance')
        return 2
    mine = [x['id'] for x in m['stages'] if x.get('storageMaintenance')]
    before = [x['id'] for x in m['stages'] if x['kind'] == 'command' and not x.get('storageMaintenance')]
    open_ = [sid for sid in before if s['stages'][sid]['state'] != 'complete']
    if len(mine) != 1 or open_:
        out(f'storage-maintain: refused — stages not complete: {open_} (maintenance of a failed or resumable campaign '
            'is inventory only: `campaign.py storage inventory`)')
        return 2
    root = os.path.realpath(m['workdir'])
    d = sdir(cdir)
    os.makedirs(d, exist_ok=True)
    plan, log, scratch = os.path.join(d, 'plan.json'), os.path.join(d, 'txlog.jsonl'), os.path.join(d, 'scratch')
    git = os.path.isdir(os.path.join(root, '.git')) or os.path.isfile(os.path.join(root, '.git'))
    t0 = utcnow()
    avail0 = E.avail(root)
    rules = {k: st[k] for k in ('roots', 'rules', 'owner') if k in st}
    inv0 = os.path.join(d, 'inventory-before.json')
    if not os.path.exists(inv0):
        atomic_write_json(inv0, {'schema': 'mt-storage-inventory/1', 't': t0, 'root': root, **E.inventory(root, rules)})
    if not os.path.exists(plan):
        p = E.campaign_plan(root, rules, f'{m["campaign"]}-storage', git)
        bad = E.validate_plan(p)
        if bad:
            out('storage-maintain: generated plan invalid: ' + '; '.join(bad[:5]))
            return 3
        E.write_json(plan, p, mode=0o444)
    reserve = str(max(100.0, float(m['resources'].get('diskReserveGiB', 100))))
    lock = os.path.join(os.path.dirname(os.path.realpath(cdir)), LOCK_NAME)  # admission: no new campaign meanwhile
    for step, args in (('apply', ['apply', plan, '--log', log, '--scratch', scratch, '--reserve-gib', reserve,
                                  '--admission-lock', lock]),
                       ('verify', ['verify', plan, '--log', log, '--deep', '--out', os.path.join(d, 'verify.json')])):
        rc = E.main(args)
        if rc != 0:
            pl = _json(plan)
            led = E.ledger_summary(pl, E.TxLog(log, pl, plan)) if os.path.exists(log) else None
            atomic_write_json(record_path(cdir), {
                'schema': E.SCHEMA_RECORD, 'policy': POLICY, 'campaign': m['campaign'],
                'manifestSha256': ident['manifestSha256'], 'mode': 'apply', 'verdict': 'failed',
                'failedStep': step, 'exitCode': rc, 'startedAt': t0, 'endedAt': utcnow(), 'ledger': led,
                'next': [f'diagnose ({os.path.join(d, "txlog.jsonl")}, the attempt output); the science stages are '
                         'complete and untouched. A transient cause retries automatically; otherwise fix it and '
                         f'`campaign.py resume {m["campaign"]} --note …` reruns only this stage, or deliver a partial '
                         'handoff (its storage inventory is recorded)']}, mode=0o444)
            return rc
    E.main(['check', plan, '--log', log, '--out', os.path.join(d, 'dry-run-2.json')])
    E.main(['report', plan, '--log', log, '--out', os.path.join(d, 'report.json')])
    d2 = _json(os.path.join(d, 'dry-run-2.json'))
    pending = [a['id'] for a in d2['actions'] if a['state'] == 'pending']
    inv1 = {'schema': 'mt-storage-inventory/1', 't': utcnow(), 'root': root, **E.inventory(root, rules)}
    atomic_write_json(os.path.join(d, 'inventory-after.json'), inv1)
    rep = _json(os.path.join(d, 'report.json'))
    ver = _json(os.path.join(d, 'verify.json'))
    pl = _json(plan)
    led = E.ledger_summary(pl, E.TxLog(log, pl, plan))
    skipped = [{'id': a['id'], 'path': a['path'], 'why': a['why']} for a in d2['actions'] if a['state'] == 'skip']
    rec = {'schema': E.SCHEMA_RECORD, 'policy': POLICY, 'campaign': m['campaign'],
           'manifestSha256': ident['manifestSha256'], 'mode': 'apply',
           'verdict': 'clean' if not pending and not ver['failed'] else 'failed',
           'startedAt': t0, 'endedAt': utcnow(), 'root': root,
           'plan': {'path': plan, 'sha256': sha256_file(plan), 'actions': len(pl['actions']),
                    'excluded': len(pl['excluded'])},
           'log': {'path': log, 'sha256': sha256_file(log)},
           'verify': {'path': os.path.join(d, 'verify.json'), 'verified': ver['verified'], 'failed': ver['failed'],
                      'deep': ver['deep']},
           'dryRun2': d2['counts'], 'pending': pending, 'skipped': skipped, 'total': rep['total'],
           'zeroEligible': not pl['actions'], 'deferred': pl.get('deferred') or [], 'clock': pl.get('clock'),
           'exclusions': pl['excluded'], 'ledger': led,
           'availability': {'beforeBytes': avail0, 'afterBytes': E.avail(root)},
           'next': (['none: every eligible output was maintained and verified'] if not pl.get('deferred') and
                    not skipped else []) +
                   ([f'{len(pl["deferred"])} deferred item(s): after handoff and review, `campaign.py storage '
                     f'deferred-pass {m["campaign"]} --note <reason>` (notBefore rules wait for their date)']
                    if pl.get('deferred') else []) +
                   ([f'{len(skipped)} skipped item(s) were left untouched: fix the cause, then `campaign.py resume '
                     f'{m["campaign"]} --note …` reruns only this stage'] if skipped else []),
           'inventoryBefore': _json(inv0)['byClass'], 'inventoryAfter': inv1['byClass'],
           'unclassifiedSample': inv1['unclassifiedSample'],
           'restore': f'python3 -I {os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "storage_maintenance.py")} '
                      f'restore {plan} --log {log} --action <ID> [--to <path>]',
           'note': 'only explicitly classified files under the declared roots were considered; unclassified files are '
                   'kept and listed; skipped actions are left untouched'}
    atomic_write_json(record_path(cdir), rec, mode=0o444)
    out(f'storage maintenance {rec["verdict"]}: {rep["total"]["done"]} done, {len(skipped)} skipped, '
        f'{rep["total"]["freedAllocBytes"]} B freed; record {record_path(cdir)}')
    return 0 if rec['verdict'] == 'clean' else 3


def deferred_pass(cdir, note, out=print):
    """The explicit deferred pass (after the gate): only the rules marked `deferred` (and notBefore rules whose date
    has come); its own plan, log and record under storage/deferred/. Never reruns science."""
    E = engine()
    m, ident, s = _json(os.path.join(cdir, 'manifest.json')), _json(os.path.join(cdir, 'identity.json')), \
        _json(os.path.join(cdir, 'status.json'))
    st = m.get('storage')
    if st is None or st.get('optOut') is not None:
        out('no storage rules declared')
        return 2
    if s.get('state') != 'complete':
        out(f'deferred pass refused: the campaign is {s.get("state")} (only after its gate; a failed or resumable '
            'campaign is inventory only)')
        return 2
    if not note:
        out('deferred pass: --note (the review outcome that releases the deferred outputs) is required')
        return 2
    root = os.path.realpath(m['workdir'])
    d = os.path.join(sdir(cdir), 'deferred')
    os.makedirs(d, exist_ok=True)
    plan, log = os.path.join(d, 'plan.json'), os.path.join(d, 'txlog.jsonl')
    rules = {k: st[k] for k in ('roots', 'rules', 'owner') if k in st}
    git = os.path.exists(os.path.join(root, '.git'))
    avail0 = E.avail(root)
    if not os.path.exists(plan):
        E.write_json(plan, E.campaign_plan(root, rules, f'{m["campaign"]}-storage-deferred', git, deferred_pass=True),
                     mode=0o444)
    reserve = str(max(100.0, float(m['resources'].get('diskReserveGiB', 100))))
    lock = os.path.join(os.path.dirname(os.path.realpath(cdir)), LOCK_NAME)
    for args in (['apply', plan, '--log', log, '--scratch', os.path.join(d, 'scratch'), '--reserve-gib', reserve,
                  '--admission-lock', lock],
                 ['verify', plan, '--log', log, '--deep', '--out', os.path.join(d, 'verify.json')]):
        rc = E.main(args)
        if rc != 0:
            return rc
    pl = _json(plan)
    led = E.ledger_summary(pl, E.TxLog(log, pl, plan))
    rec = {'schema': E.SCHEMA_RECORD, 'policy': POLICY, 'campaign': m['campaign'], 'mode': 'deferred-pass',
           'manifestSha256': ident['manifestSha256'], 'note': note, 't': utcnow(),
           'verdict': 'clean' if not led['errors'] and not led['skips'] else 'failed',
           'plan': {'path': plan, 'sha256': sha256_file(plan), 'actions': len(pl['actions'])},
           'log': {'path': log, 'sha256': sha256_file(log)}, 'ledger': led, 'deferred': pl.get('deferred') or [],
           'availability': {'beforeBytes': avail0, 'afterBytes': E.avail(root)}}
    atomic_write_json(os.path.join(d, 'record.json'), rec, mode=0o444)
    out(f'deferred pass {rec["verdict"]}: {led["done"]} action(s) done; record {os.path.join(d, "record.json")}')
    return 0 if rec['verdict'] == 'clean' else 3


def inventory(cdir, out=print):
    """Read-only inventory for a failed, stopped or resumable campaign (no action). Returns the record path."""
    E = engine()
    m = _json(os.path.join(cdir, 'manifest.json'))
    st = m.get('storage')
    if st is None or st.get('optOut') is not None:
        out('no storage rules declared: nothing to inventory')
        return None
    root = os.path.realpath(m['workdir'])
    rules = {k: st[k] for k in ('roots', 'rules', 'owner') if k in st}
    os.makedirs(sdir(cdir), exist_ok=True)
    ts = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    path = os.path.join(sdir(cdir), f'inventory-{ts}.json')
    rec = {'schema': 'mt-storage-inventory/1', 'mode': 'inventory-only', 't': utcnow(), 'campaign': m['campaign'],
           'root': root, **E.inventory(root, rules),
           'note': 'inventory only: a failed or resumable campaign keeps every output (policy 2.2.0)'}
    atomic_write_json(path, rec)
    out(f'inventory {path}: ' + ', '.join(f'{k} {v["files"]} files / {v["allocBytes"]} B'
                                         for k, v in rec['byClass'].items()))
    return path


def gate_check(m, cdir, ident):
    """(ok, why, summary) for the terminal gate."""
    st = m.get('storage')
    if st is None:
        return True, None, {'policy': 'legacy', 'note': 'manifest initialized before policy 2.2.0: no storage '
                                                        'maintenance declared'}
    if st.get('optOut') is not None:
        return True, None, {'policy': POLICY, 'optOut': st['optOut']}
    p = record_path(cdir)
    if not os.path.exists(p):
        return False, 'storage maintenance record missing', None
    rec = _json(p)
    E = engine()
    if rec.get('schema') != E.SCHEMA_RECORD or rec.get('campaign') != m['campaign'] or \
            rec.get('manifestSha256') != ident['manifestSha256']:
        return False, 'storage maintenance record is not bound to this campaign and manifest', None
    if rec.get('verdict') != 'clean':
        return False, f'storage maintenance verdict {rec.get("verdict")} (pending {rec.get("pending")}, verify ' \
                      f'failures {rec.get("verify", {}).get("failed")})', None
    for k in ('plan', 'log'):
        f = rec[k]['path']
        if not os.path.exists(f) or sha256_file(f) != rec[k]['sha256']:
            return False, f'storage maintenance {k} {f} changed after its record', None
    return True, None, {'policy': POLICY, 'verdict': rec['verdict'], 'record': p, 'recordSha256': sha256_file(p),
                        'actions': rec['plan']['actions'], 'done': rec['total']['done'],
                        'skipped': len(rec['skipped']), 'freedAllocBytes': rec['total']['freedAllocBytes']}


def view(m, cdir, ident):
    st = m.get('storage')
    if st is None:
        return {'policy': 'legacy'}
    if st.get('optOut') is not None:
        return {'policy': POLICY, 'optOut': st['optOut']}
    v = {'policy': POLICY, 'stage': next((x['id'] for x in m['stages'] if x.get('storageMaintenance')), None)}
    p = record_path(cdir)
    if os.path.exists(p):
        rec = _json(p)
        led = rec.get('ledger') or {}
        v.update({'verdict': rec.get('verdict'), 'record': p,
                  'done': rec.get('total', {}).get('done', led.get('done', 0)),
                  'skipped': len(rec.get('skipped') or led.get('skips') or []),
                  'freedAllocBytes': rec.get('total', {}).get('freedAllocBytes', led.get('freedAllocBytes', 0)),
                  'failedStep': rec.get('failedStep'), 'deferred': len(rec.get('deferred') or []),
                  'next': rec.get('next') or []})
    dp = os.path.join(sdir(cdir), 'deferred', 'record.json')
    if os.path.exists(dp):
        v['deferredPass'] = _json(dp).get('verdict')
    invs = sorted(f for f in os.listdir(sdir(cdir)) if f.startswith('inventory-2')) if os.path.isdir(sdir(cdir)) else []
    if invs:
        v['lastInventory'] = os.path.join(sdir(cdir), invs[-1])
    return v


def view_line(v):
    if not v or v.get('policy') == 'legacy':
        return 'legacy manifest (before policy 2.2.0): no storage maintenance declared'
    if v.get('optOut'):
        return f'opted out ({v["optOut"]["kind"]}): {v["optOut"]["reason"]}'
    if v.get('verdict') == 'failed':
        return (f'stage {v["stage"]}: storage maintenance FAILED at {v.get("failedStep") or "?"} — {v["done"]} '
                f'action(s) done before it (science results untouched); next: {"; ".join(v.get("next") or [])}')
    if v.get('verdict'):
        return (f'stage {v["stage"]}: {v["verdict"]} — {v["done"]} action(s) done, {v["skipped"]} skipped, '
                f'{v["freedAllocBytes"] / 2 ** 30:.2f} GiB freed' +
                (f', {v["deferred"]} deferred' if v.get('deferred') else '') +
                (f'; deferred pass {v["deferredPass"]}' if v.get('deferredPass') else ''))
    return f'stage {v["stage"]}: not run yet' + (f'; last inventory {v["lastInventory"]}' if v.get('lastInventory')
                                                 else '')
