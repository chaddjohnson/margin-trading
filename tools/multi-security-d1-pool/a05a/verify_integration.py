#!/usr/bin/env python3
"""MSD1 A05A preparation: the post-integration verifier (C1), separate from the historical Gate SD05 verifier.

The historical verifier (research/multi-security-d1-pool/assignment05a/evidence/verify_gate_sd05.sh) checks the SD05
evidence on the tree it was written for; it hard-codes the 5.0.0 standard and the 2.1.1 tool digest, so its unmodified
exit status on the integrated tree is never the integration gate, and its expectations are never edited. This verifier
checks the integrated tree itself:

  C01 lineage            the tree contains the reviewed main tip and the pre-integration study head
  C02 approved diff      every path changed since the pre-integration head is an incoming main path (identical to
                         main unless explicitly approved as a scoped fix) or an approved A05A-preparation path
  C03 registry           standard 6.0.0 current with its registered sha256; every earlier entry byte-identical (prior
                         pins preserved)
  C04 policies           campaign operations 2.2.0 and storage policy §10 present
  C05 tool identity      tools/campaign release digest equals the expected digest; the snapshot carries the storage
                         engine
  C06 watchdog           exactly one active production watchdog timer; its service runs the expected snapshot, whose
                         digest is the expected one
  C07 science immutable  no research path outside the A05A preparation changed; every STANDARD_ADOPTION.json unchanged
  C08 seals              the sealed-file check against the pre-integration baseline: no content difference, no newly
                         absent file, no new untracked/modified sealed path
  C09 GPU compatibility  src/ and config/ unchanged; the acceptance record re-verified by hashing (no rebuild)
  C10 storage lifecycle  init refuses a manifest without `storage`, accepts a reasoned opt-out (temporary root, no unit)
  C11 campaigns          no campaign active or unresolved; SD05 and SM02 complete; SD05 ledger closed (nothing
                         reserved, check ok) and its handoff delivered
  C12 units              no D1 campaign unit active other than the watchdog timer

Every command failure, missing evidence file or unparsable output is a FAIL with its detail, never a PASS.
`--self-test` runs the negative fixtures: each check must FAIL on deliberately drifted facts.

  python3 -I -B tools/multi-security-d1-pool/a05a/verify_integration.py --repo . --phase post-integration \
      --expect-tool-digest <hex> --expect-watchdog-digest <hex> --approved <approved.json> \
      --seal-baseline <pre-integration seal json> --out <result.json>
  python3 -I -B tools/multi-security-d1-pool/a05a/verify_integration.py --self-test --out <selftest.json>
"""
import argparse
import copy
import fnmatch
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time

MAIN_TIP = '5e13b61009f627b3417628791ed0ffca544b490e'
PRE_HEAD = 'bdd1b6f8ca3238bd02959fd14e40b7ae167f5fb3'
STD_6 = ('6.0.0', 'ff6b90227e1b4d9e386344d19b928c9b510e22f70b09762228a5ed6f98d68e55')
GPU_RECORD_SHA = '76ff80fddfc83c39'  # prefix of the ACCEPTED Phase 14 record (config/gpu-backend/acceptance.json)
import shutil  # noqa: E402
NODE = os.path.realpath(shutil.which('node') or '/usr/bin/node')  # the stable installation, not a per-shell link
REVIEWED_MERGE_TREE = '88f48b1abc41d0b72a78b4c0dab26de83b5d43db'  # the reviewed trial merge (git merge-tree)
ACTIVE = ('running', 'waiting', 'retry-wait', 'paused', 'blocked', 'failed', 'stopped', 'starting')


def now():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def run(argv, cwd=None, timeout=600, env=None):
    """(exit, stdout, stderr); a launch failure is exit -1 with the error, never an exception."""
    try:
        cp = subprocess.run(argv, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=env)
        return cp.returncode, cp.stdout, cp.stderr
    except (OSError, subprocess.TimeoutExpired) as e:
        return -1, '', f'{type(e).__name__}: {e}'


# ============================================================================================== fact gathering ==
def gather(a):
    repo = os.path.abspath(a.repo)
    f = {'repo': repo, 'phase': a.phase, 'errors': []}
    git = lambda *x: run(['/usr/bin/git', '-C', repo] + list(x))  # noqa: E731
    rc, out, err = git('rev-parse', 'HEAD')
    f['head'] = out.strip() if rc == 0 else None
    f['ancestry'] = {}
    for name, c in (('mainTip', MAIN_TIP), ('preHead', PRE_HEAD)):
        rc, _o, err = git('merge-base', '--is-ancestor', c, 'HEAD')
        f['ancestry'][name] = {'exit': rc, 'stderr': err[-300:]}
    rc, out, err = git('diff', '--name-only', PRE_HEAD, 'HEAD')
    f['changed'] = out.split() if rc == 0 else None
    f['changedCmd'] = {'exit': rc, 'stderr': err[-300:]}
    rc, out, err = git('diff', '--name-only', PRE_HEAD + '...' + MAIN_TIP)
    f['incoming'] = out.split() if rc == 0 else None
    rc, out, err = git('diff', '--name-only', MAIN_TIP, 'HEAD')
    f['differsFromMain'] = out.split() if rc == 0 else None
    # an incoming file changed on both sides merges to the reviewed trial-merge blob, not to main's
    f['mergedBlob'] = {}
    for p in (f['differsFromMain'] or []):
        if p in (f.get('incoming') or []):
            r1, o1, _ = git('rev-parse', f'HEAD:{p}')
            r2, o2, _ = git('rev-parse', f'{REVIEWED_MERGE_TREE}:{p}')
            f['mergedBlob'][p] = {'head': o1.strip() if r1 == 0 else None, 'reviewedMerge': o2.strip() if r2 == 0 else None}
    # untracked files count as changes for the immutable-science check (working tree, not only HEAD)
    rc, out, err = git('status', '--porcelain', '--untracked-files=all', '--', 'research', 'src', 'config')
    f['worktreeStatus'] = out.splitlines() if rc == 0 else None
    rc, out, err = git('ls-files', 'research')
    f['adoptions'] = {}
    if rc == 0:
        for p in out.split():
            if p.endswith('STANDARD_ADOPTION.json'):
                r1, o1, _ = git('rev-parse', f'{PRE_HEAD}:{p}')
                r2, o2, _ = git('rev-parse', f'HEAD:{p}')
                f['adoptions'][p] = [o1.strip() if r1 == 0 else None, o2.strip() if r2 == 0 else None]
    # registry and policies
    reg = os.path.join(repo, 'docs/research/optimization-standard.versions.json')
    try:
        f['registry'] = json.load(open(reg))
    except (OSError, ValueError) as e:
        f['registry'] = None
        f['errors'].append(f'registry: {e}')
    rc, out, err = git('show', f'{PRE_HEAD}:docs/research/optimization-standard.versions.json')
    f['registryPre'] = json.loads(out) if rc == 0 else None
    for k, p in (('standardSha', 'docs/research/OPTIMIZATION_STANDARD.md'),
                 ('storageEngineSha', 'tools/storage/storage_maintenance.py')):
        try:
            f[k] = sha256(os.path.join(repo, p))
        except OSError as e:
            f[k] = None
            f['errors'].append(f'{p}: {e}')
    rc, out, err = git('show', f'{MAIN_TIP}:tools/storage/storage_maintenance.py')
    f['storageEngineMainSha'] = hashlib.sha256(out.encode()).hexdigest() if rc == 0 else None
    for k, p, needle in (('campaignPolicy', 'docs/research/CAMPAIGN_OPERATIONS.md', '**Version 2.2.0'),
                         ('storagePolicy', 'docs/research/STORAGE_POLICY.md', '## 10. Post-campaign storage maintenance')):
        try:
            f[k] = needle in open(os.path.join(repo, p)).read()
        except OSError as e:
            f[k] = None
            f['errors'].append(f'{p}: {e}')
    # tool identity
    td = os.path.join(repo, 'tools/campaign')
    rc, out, err = run([sys.executable, '-I', '-B', '-c',
                        'import sys,json; sys.path.insert(0, sys.argv[1]); from campaignops import release as r; '
                        'print(json.dumps({"digest": r.digest(sys.argv[1]), "files": sorted(r.files(sys.argv[1])) '
                        'if hasattr(r, "files") else None}))', td])
    try:
        f['tool'] = json.loads(out) if rc == 0 else {'error': err[-400:]}
    except ValueError:
        f['tool'] = {'error': 'unparsable: ' + out[-200:]}
    # watchdog
    rc, out, err = run(['/usr/bin/systemctl', '--user', 'list-units', '--all', '--no-legend', '--plain',
                        'mt-campaign-watchdog*'])
    f['watchdogUnits'] = out.splitlines() if rc == 0 else None
    rc, out, err = run(['/usr/bin/systemctl', '--user', 'show', 'mt-campaign-watchdog.service', '-p', 'ExecStart'])
    f['watchdogExec'] = out.strip() if rc == 0 else None
    snap = None
    if f['watchdogExec']:
        for tok in f['watchdogExec'].replace(';', ' ').split():
            if tok.endswith('/campaign.py') and '/.tools/' in tok:
                snap = os.path.dirname(tok)
    f['watchdogSnapshot'] = snap
    if snap:
        rc, out, err = run([sys.executable, '-I', '-B', '-c',
                            'import sys; sys.path.insert(0, sys.argv[1]); from campaignops import release as r; '
                            'print(r.digest(sys.argv[1]))', snap])
        f['watchdogDigest'] = out.strip() if rc == 0 else None
    else:
        f['watchdogDigest'] = None
    rc, out, err = run(['/usr/bin/systemctl', '--user', 'list-units', '--no-legend', '--plain', '--state=active',
                        'mtc*'])
    # slices are containers and stay loaded while empty; a campaign unit is a service, scope or timer
    f['activeCampaignUnits'] = [u for u in out.splitlines() if u.split() and
                                u.split()[0].endswith(('.service', '.scope', '.timer'))] if rc == 0 else None
    f['activeCampaignSlices'] = [u.split()[0] for u in out.splitlines() if u.split() and
                                 u.split()[0].endswith('.slice')] if rc == 0 else None
    # seals
    if a.skip_seals:
        f['seals'] = {'skipped': True}
    else:
        with tempfile.TemporaryDirectory(prefix='msd1-a05a-seal-', dir=os.path.expanduser('~/.cache')) as tmp:
            rec = os.path.join(tmp, 'seal-check.json')
            rc, out, err = run([NODE, '--no-maglev', '--experimental-transform-types',
                                '--disable-warning=ExperimentalWarning', 'tools/gpu-phase5/seal-protect.ts', '--check',
                                '--out', rec], cwd=repo, timeout=900)
            f['seals'] = {'exit': rc, 'stderr': err[-400:], 'node': NODE}
            try:
                f['seals']['report'] = json.load(open(rec)) if rc == 0 else None  # the full record (rows, byStudy)
            except (OSError, ValueError):
                f['seals']['report'] = None
    try:
        f['sealBaseline'] = json.load(open(a.seal_baseline)) if a.seal_baseline else None
    except (OSError, ValueError) as e:
        f['sealBaseline'] = None
        f['errors'].append(f'seal baseline: {e}')
    # GPU acceptance (hashing only; never --rebuild)
    rc, out, err = run(['/usr/bin/bash', 'tools/gpu-backend/verify-acceptance.sh'], cwd=repo, timeout=900)
    f['gpuAcceptance'] = {'exit': rc, 'tail': (out + err)[-1200:]}
    try:
        f['gpuRecord'] = json.load(open(os.path.join(repo, 'config/gpu-backend/acceptance.json')))
        f['gpuRecordSha'] = sha256(os.path.join(repo, 'config/gpu-backend/acceptance.json'))
    except (OSError, ValueError) as e:
        f['gpuRecord'], f['gpuRecordSha'] = None, None
        f['errors'].append(f'acceptance record: {e}')
    # storage lifecycle (temporary root; init only, no unit is ever started)
    f['storageInit'] = storage_probe(td)
    # campaigns
    rc, out, err = run([sys.executable, '-I', '-B', os.path.join(td, 'campaign.py'), 'status', '--json'])
    try:
        f['campaigns'] = json.loads(out) if rc == 0 else {'error': (out + err)[-400:]}
    except ValueError:
        f['campaigns'] = {'error': 'unparsable: ' + out[-200:]}
    sd = os.path.expanduser('~/.local/state/margin-trading/campaigns/msd1-sd05')
    rc, out, err = run([sys.executable, '-I', '-B', '-c',
                        'import sys,json; sys.path.insert(0, sys.argv[1]); from campaignops import budget as B; '
                        'b = B.Budget.for_campaign(sys.argv[2]); t = b.totals(); '
                        'print(json.dumps({"check": list(b.check()), "reserved": t["reserved"], "spent": t["spent"]}))',
                        td, sd])
    try:
        f['sd05Ledger'] = json.loads(out) if rc == 0 else {'error': (out + err)[-400:]}
    except ValueError:
        f['sd05Ledger'] = {'error': 'unparsable'}
    f['sd05Delivered'] = os.path.exists(os.path.join(sd, 'handoff-deliveries.jsonl'))
    return f


def storage_probe(td):
    """init must refuse a 2.2.0 manifest without `storage` and accept a reasoned test-fixture opt-out."""
    out = {}
    with tempfile.TemporaryDirectory(prefix='msd1-a05a-vi-', dir=os.path.expanduser('~/.cache')) as tmp:
        root, work = os.path.join(tmp, 'root'), os.path.join(tmp, 'work')
        os.makedirs(work)
        base = {'schema': 'mt-campaign/1', 'workdir': work,
                'units': {'prefix': 'mtcvi', 'workSlice': 'mtcviwork.slice', 'controlSlice': 'mtcvictl.slice'},
                'stages': [{'id': 'x', 'command': ['/usr/bin/true']}, {'id': 'gate', 'kind': 'gate', 'gate': 'G'}]}
        try:
            sys.path.insert(0, td)
            from campaignops import SCHEMA  # noqa: E402
            base['schema'] = SCHEMA
        except Exception as e:  # noqa: BLE001
            out['error'] = f'schema: {e}'
        finally:
            if td in sys.path:
                sys.path.remove(td)
        for name, m in (('without', dict(base, campaign='vi-without')),
                        ('optout', dict(base, campaign='vi-optout', storage={'optOut': {
                            'kind': 'test-fixture', 'reason': 'post-integration verifier probe in a temporary root'}}))):
            p = os.path.join(tmp, name + '.json')
            json.dump(m, open(p, 'w'))
            rc, o, e = run([sys.executable, '-I', '-B', os.path.join(td, 'campaign.py'), '--root', root, 'init', p])
            out[name] = {'exit': rc, 'tail': (o + e)[-300:]}
    return out


def row_drift(r, b):
    """Per-file status changes against the baseline record: a baseline file whose status changed, or a new file that
    is not simply protected. Missing rows on either side are drift."""
    if not isinstance(r.get('rows'), list) or not isinstance(b.get('rows'), list):
        return ['rows missing']
    new = {x['file']: x['status'] for x in r['rows']}
    old = {x['file']: x['status'] for x in b['rows']}
    out = [f'{f}: {s} -> {new.get(f)}' for f, s in old.items() if new.get(f) != s]
    out += [f'{f}: new {s}' for f, s in new.items() if f not in old and s != 'protected']
    return out


# ===================================================================================================== checks ==
def _cmd_ok(x):
    return isinstance(x, dict) and x.get('exit') == 0


def checks(f, approved, expect_tool, expect_wd):
    R = []

    def add(cid, name, ok, detail):
        R.append({'id': cid, 'check': name, 'result': 'PASS' if ok else 'FAIL', 'detail': str(detail)[:900]})

    anc = f.get('ancestry') or {}
    add('C01', 'lineage: HEAD contains the reviewed main tip and the pre-integration study head',
        all((anc.get(k) or {}).get('exit') == 0 for k in ('mainTip', 'preHead')), anc)

    ch, inc, dm = f.get('changed'), f.get('incoming'), f.get('differsFromMain')
    if ch is None or inc is None or dm is None:
        add('C02', 'approved differences', False, f'git diff failed: {f.get("changedCmd")}')
    else:
        pats = approved.get('paths', [])
        fixed = set(approved.get('scopedFixes', []))
        bad = [p for p in ch if p not in inc and not any(fnmatch.fnmatch(p, q) for q in pats)]
        mb = f.get('mergedBlob') or {}
        merged = [p for p in inc if p in dm and (mb.get(p) or {}).get('head') and
                  mb[p]['head'] == mb[p].get('reviewedMerge')]
        drift = [p for p in inc if p in dm and p not in fixed and p not in merged]  # neither main's nor the reviewed merge
        add('C02', 'approved differences: every changed path is incoming (identical to main unless a scoped fix) or an '
                   'approved preparation path', not bad and not drift,
            {'unapproved': bad[:20], 'incomingDrifted': drift[:20], 'mergedBothSides': merged,
             'changed': len(ch), 'incoming': len(inc)})

    reg, pre = f.get('registry'), f.get('registryPre')
    ok = False
    det = 'registry unreadable'
    if isinstance(reg, dict) and isinstance(pre, dict):
        vers = {v.get('version'): v for v in reg.get('versions', [])}
        prev = {v.get('version'): v for v in pre.get('versions', [])}
        lost = [k for k, v in prev.items() if vers.get(k) != v]
        cur = vers.get(STD_6[0]) or {}
        ok = reg.get('current') == STD_6[0] and cur.get('sha256') == STD_6[1] and f.get('standardSha') == STD_6[1] \
            and not lost
        det = {'current': reg.get('current'), 'registered': cur.get('sha256'), 'file': f.get('standardSha'),
               'earlierEntriesChanged': lost}
    add('C03', 'registry: 6.0.0 current with its sha256; earlier entries byte-identical', ok, det)

    add('C04', 'policies: campaign operations 2.2.0 and storage policy §10 present',
        f.get('campaignPolicy') is True and f.get('storagePolicy') is True,
        {'campaign': f.get('campaignPolicy'), 'storage': f.get('storagePolicy')})

    tool = f.get('tool') or {}
    files = tool.get('files')
    add('C05', 'tool identity: release digest as expected; the storage engine is part of the snapshot',
        tool.get('digest') == expect_tool and (files is None or any('storage_maintenance' in x for x in files))
        and f.get('storageEngineSha') is not None and f.get('storageEngineSha') == f.get('storageEngineMainSha'),
        {'digest': tool.get('digest'), 'expected': expect_tool, 'error': tool.get('error'),
         'storageEngine': f.get('storageEngineSha'), 'storageEngineMain': f.get('storageEngineMainSha')})

    wu = f.get('watchdogUnits')
    timers = [u for u in (wu or []) if u.split()[0].endswith('.timer') and ' active ' in f' {u} ']
    add('C06', 'watchdog: exactly one active production timer running the expected snapshot',
        wu is not None and len(timers) == 1 and f.get('watchdogDigest') == expect_wd and
        expect_wd and (f.get('watchdogSnapshot') or '').endswith(expect_wd[:16]),
        {'timers': timers, 'snapshot': f.get('watchdogSnapshot'), 'digest': f.get('watchdogDigest'),
         'expected': expect_wd})

    ws = f.get('worktreeStatus')
    allowed_r = approved.get('researchPaths', [])
    sci = [p for p in (ch or []) if p.startswith('research/') and not any(fnmatch.fnmatch(p, q) for q in allowed_r)]
    adop = {k: v for k, v in (f.get('adoptions') or {}).items() if v[0] != v[1] and v[0] is not None}
    wst = [x for x in (ws or []) if x[3:].startswith(('src/', 'config/'))]
    add('C07', 'science immutable: no research path outside the preparation changed; adoption records unchanged; '
               'src/ and config/ clean in the working tree',
        ch is not None and ws is not None and not sci and not adop and not wst and bool(f.get('adoptions')),
        {'researchChanged': sci[:20], 'adoptionsChanged': list(adop)[:10], 'srcConfigWorktree': wst[:10],
         'adoptionRecords': len(f.get('adoptions') or {})})

    s, b = f.get('seals') or {}, f.get('sealBaseline')
    if s.get('skipped'):
        add('C08', 'seals against the pre-integration baseline', False, 'skipped (not allowed for a gate run)')
    elif not _cmd_ok(s) or not isinstance(s.get('report'), dict) or not isinstance(b, dict):
        add('C08', 'seals against the pre-integration baseline', False,
            {'exit': s.get('exit'), 'stderr': s.get('stderr'), 'baseline': isinstance(b, dict)})
    else:
        r = s['report']
        ok = r.get('contentDiffers') == 0 and r.get('matchesAnEarlierSealOnly', 0) == 0 and \
            r.get('absent') == b.get('absent') and r.get('untrackedOrModified') == b.get('untrackedOrModified') and \
            r.get('protected', 0) >= b.get('protected', 0) and r.get('sealedFiles', 0) >= b.get('sealedFiles', 0) and \
            r.get('byStudy') == b.get('byStudy') and row_drift(r, b) == []
        add('C08', 'seals against the pre-integration baseline: no content difference, no newly absent or '
                   'untracked sealed path; every per-file status unchanged', ok,
            {**{k: (r.get(k), b.get(k)) for k in ('protected', 'sealedFiles', 'contentDiffers', 'absent',
                                                  'untrackedOrModified', 'matchesAnEarlierSealOnly')},
             'byStudyEqual': r.get('byStudy') == b.get('byStudy'), 'rowDrift': row_drift(r, b)[:10]})

    g = f.get('gpuAcceptance') or {}
    rec = f.get('gpuRecord') or {}
    add('C09', 'GPU compatibility: src/ and config/ unchanged since the pre-integration head; the acceptance record '
               're-verified by hashing',
        ch is not None and not [p for p in ch if p.startswith(('src/', 'config/'))] and g.get('exit') == 0 and
        str(f.get('gpuRecordSha') or '').startswith(GPU_RECORD_SHA) and rec.get('status') == 'ACCEPTED',
        {'srcConfigChanged': [p for p in (ch or []) if p.startswith(('src/', 'config/'))][:10],
         'verifyExit': g.get('exit'), 'recordSha': f.get('gpuRecordSha'), 'status': rec.get('status'),
         'tail': g.get('tail', '')[-300:]})

    si = f.get('storageInit') or {}
    add('C10', 'storage lifecycle: init refuses a manifest without storage and accepts a reasoned opt-out',
        (si.get('without') or {}).get('exit') not in (0, None) and 'storage' in (si.get('without') or {}).get('tail', '')
        and (si.get('optout') or {}).get('exit') == 0, si)

    cs = f.get('campaigns')
    rows = cs.get('campaigns') if isinstance(cs, dict) else cs
    if not isinstance(rows, list):
        add('C11', 'campaigns: none active or unresolved; SD05 ledger closed and delivered', False, cs)
    else:
        st = {r.get('id') or r.get('campaign'): r.get('state') for r in rows}
        act = {k: v for k, v in st.items() if v in ACTIVE or v not in ('complete',)}
        led = f.get('sd05Ledger') or {}
        ok = not act and st.get('msd1-sd05') == 'complete' and st.get('sm02-cleanup') == 'complete' and \
            (led.get('check') or [None])[0] == 'ok' and not any((led.get('reserved') or {}).values()) and \
            f.get('sd05Delivered') is True
        add('C11', 'campaigns: none active or unresolved; SD05 and SM02 complete; SD05 ledger closed and its handoff '
                   'delivered', ok, {'states': st, 'sd05Ledger': led, 'sd05Delivered': f.get('sd05Delivered')})

    au = f.get('activeCampaignUnits')
    add('C12', 'units: no D1 campaign unit active', au is not None and not [u for u in au if u.strip()], au)
    if f.get('errors'):
        add('C00', 'evidence complete: every input file read', False, f['errors'])
    else:
        add('C00', 'evidence complete: every input file read', True, 'no read error')
    return R


# ================================================================================================== self-test ==
def good_facts():
    """A synthetic fact set on which every check passes (the self-test baseline)."""
    inc = ['tools/campaign/campaign.py', 'docs/research/OPTIMIZATION_STANDARD.md']
    reg_pre = {'current': '5.0.0', 'versions': [{'version': '5.0.0', 'sha256': '68' * 32}]}
    reg = {'current': '6.0.0', 'versions': copy.deepcopy(reg_pre['versions']) + [{'version': '6.0.0', 'sha256': STD_6[1]}]}
    seal = {'protected': 10, 'sealedFiles': 12, 'contentDiffers': 0, 'absent': 1, 'untrackedOrModified': 1,
            'matchesAnEarlierSealOnly': 0, 'byStudy': {'folds/C19': {'absent': 1}},
            'rows': [{'file': 'a', 'status': 'protected'}, {'file': 'folds/C19/x', 'status': 'absent'}]}
    return {'repo': '/x', 'phase': 'self-test', 'errors': [], 'head': 'h',
            'ancestry': {'mainTip': {'exit': 0}, 'preHead': {'exit': 0}},
            'changed': inc + ['research/multi-security-d1-pool/assignment05a/preparation/x.md'], 'incoming': inc,
            'differsFromMain': ['research/multi-security-d1-pool/assignment05a/preparation/x.md'],
            'worktreeStatus': [], 'adoptions': {'research/a/STANDARD_ADOPTION.json': ['1', '1']},
            'registry': reg, 'registryPre': reg_pre, 'standardSha': STD_6[1], 'storageEngineSha': 'e',
            'storageEngineMainSha': 'e', 'campaignPolicy': True, 'storagePolicy': True,
            'tool': {'digest': 'T' * 64, 'files': ['campaign.py', 'storage_maintenance.py']},
            'watchdogUnits': ['mt-campaign-watchdog.service loaded inactive dead x',
                              'mt-campaign-watchdog.timer loaded active waiting x'],
            'watchdogSnapshot': '/s/.tools/' + 'W' * 16, 'watchdogDigest': 'W' * 64, 'activeCampaignUnits': [],
            'seals': {'exit': 0, 'report': copy.deepcopy(seal)}, 'sealBaseline': copy.deepcopy(seal),
            'gpuAcceptance': {'exit': 0, 'tail': 'ok'}, 'gpuRecord': {'status': 'ACCEPTED'},
            'gpuRecordSha': GPU_RECORD_SHA + '0' * 48,
            'storageInit': {'without': {'exit': 2, 'tail': 'storage: required'}, 'optout': {'exit': 0, 'tail': ''}},
            'campaigns': {'campaigns': [{'id': 'msd1-sd05', 'state': 'complete'},
                                        {'id': 'sm02-cleanup', 'state': 'complete'}]},
            'sd05Ledger': {'check': ['ok', ''], 'reserved': {'gpuJobSeconds': 0}, 'spent': {}}, 'sd05Delivered': True}


APPROVED_T = {'paths': ['research/multi-security-d1-pool/assignment05a/preparation/*'], 'scopedFixes': [],
              'researchPaths': ['research/multi-security-d1-pool/assignment05a/preparation/*']}


def self_test():
    res = []

    def outcome(f, approved=APPROVED_T, et='T' * 64, ew='W' * 64):
        return {r['id']: r['result'] for r in checks(f, approved, et, ew)}

    base = outcome(good_facts())
    res.append({'fixture': 'baseline (all good)', 'expect': 'all PASS', 'got': base,
                'ok': all(v == 'PASS' for v in base.values())})
    f = good_facts()
    f['differsFromMain'].append('tools/campaign/campaign.py')
    f['mergedBlob'] = {'tools/campaign/campaign.py': {'head': 'x', 'reviewedMerge': 'x'}}
    got = outcome(f).get('C02')
    res.append({'fixture': 'a file changed on both sides equal to the reviewed merge', 'expect': 'C02 PASS', 'got': got,
                'ok': got == 'PASS'})

    def neg(name, cid, mut, **kw):
        f = good_facts()
        mut(f)
        got = outcome(f, **kw)
        res.append({'fixture': name, 'expect': f'{cid} FAIL', 'got': got.get(cid), 'ok': got.get(cid) == 'FAIL'})

    neg('lineage: main tip not an ancestor', 'C01', lambda f: f['ancestry']['mainTip'].update({'exit': 1}))
    neg('unexpected drift: a src file changed', 'C02', lambda f: f['changed'].append('src/engine/x.ts'))
    neg('incoming file no longer equal to main', 'C02', lambda f: f['differsFromMain'].append('tools/campaign/campaign.py'))
    neg('git diff failed', 'C02', lambda f: f.update({'changed': None}))
    neg('registry: 6.0.0 sha mismatch', 'C03', lambda f: f.update({'standardSha': '0' * 64}))
    neg('registry: an earlier entry rewritten', 'C03',
        lambda f: f['registry']['versions'][0].update({'sha256': '11' * 32}))
    neg('registry unreadable', 'C03', lambda f: f.update({'registry': None}))
    neg('policy 2.2.0 missing', 'C04', lambda f: f.update({'campaignPolicy': False}))
    neg('tool digest mismatch', 'C05', lambda f: f['tool'].update({'digest': 'X' * 64}))
    neg('tool digest command failed', 'C05', lambda f: f.update({'tool': {'error': 'Traceback'}}))
    neg('storage engine differs from main', 'C05', lambda f: f.update({'storageEngineSha': 'z'}))
    neg('two active watchdog timers', 'C06', lambda f: f['watchdogUnits'].append('mt-campaign-watchdog-2.timer loaded active waiting x'))
    neg('watchdog snapshot digest mismatch', 'C06', lambda f: f.update({'watchdogDigest': 'V' * 64}))
    neg('systemctl listing failed', 'C06', lambda f: f.update({'watchdogUnits': None}))
    neg('sealed science changed', 'C07', lambda f: f['changed'].append('research/multi-security-d1-pool/security-discovery05/REPORT.md'))
    neg('adoption record changed', 'C07', lambda f: f['adoptions'].update({'research/b/STANDARD_ADOPTION.json': ['1', '2']}))
    neg('src modified in the working tree', 'C07', lambda f: f['worktreeStatus'].append(' M src/engine/x.ts'))
    neg('seal content differs', 'C08', lambda f: f['seals']['report'].update({'contentDiffers': 1}))
    neg('a sealed file newly absent', 'C08', lambda f: f['seals']['report'].update({'absent': 2}))
    neg('a new untracked sealed path', 'C08', lambda f: f['seals']['report'].update({'untrackedOrModified': 2}))
    neg('a sealed file changed status (protected -> untracked)', 'C08',
        lambda f: f['seals']['report']['rows'].__setitem__(0, {'file': 'a', 'status': 'untracked or modified in Git'}))
    neg('a new sealed file that is not protected', 'C08',
        lambda f: f['seals']['report']['rows'].append({'file': 'n', 'status': 'content differs'}))
    neg('seal record without rows', 'C08', lambda f: f['seals']['report'].pop('rows'))
    neg('seal check command failed', 'C08', lambda f: f['seals'].update({'exit': 1}))
    neg('seal baseline missing', 'C08', lambda f: f.update({'sealBaseline': None}))
    neg('seal check skipped', 'C08', lambda f: f.update({'seals': {'skipped': True}}))
    neg('GPU acceptance verify failed', 'C09', lambda f: f['gpuAcceptance'].update({'exit': 1}))
    neg('config changed', 'C09', lambda f: f['changed'].append('config/gpu-backend/acceptance.json'))
    neg('acceptance record not ACCEPTED', 'C09', lambda f: f['gpuRecord'].update({'status': 'STALE'}))
    neg('init accepts a manifest without storage', 'C10', lambda f: f['storageInit']['without'].update({'exit': 0}))
    neg('a campaign still running', 'C11', lambda f: f['campaigns']['campaigns'].append({'id': 'x', 'state': 'running'}))
    neg('SD05 ledger holds a reservation', 'C11', lambda f: f['sd05Ledger']['reserved'].update({'gpuJobSeconds': 5}))
    neg('SD05 ledger check not ok', 'C11', lambda f: f['sd05Ledger'].update({'check': ['incident', 'x']}))
    neg('SD05 handoff not delivered', 'C11', lambda f: f.update({'sd05Delivered': False}))
    neg('campaign status unparsable', 'C11', lambda f: f.update({'campaigns': {'error': 'unparsable'}}))
    neg('incoming file differs from both main and the reviewed merge', 'C02',
        lambda f: (f['differsFromMain'].append('tools/campaign/campaign.py'),
                   f.update({'mergedBlob': {'tools/campaign/campaign.py': {'head': 'a', 'reviewedMerge': 'b'}}})))
    neg('a campaign unit active', 'C12', lambda f: f['activeCampaignUnits'].append('mtc-x-work.service loaded active running'))
    neg('unit listing failed', 'C12', lambda f: f.update({'activeCampaignUnits': None}))
    neg('missing evidence file', 'C00', lambda f: f['errors'].append('registry: No such file'))
    return res


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--phase')
    ap.add_argument('--expect-tool-digest')
    ap.add_argument('--expect-watchdog-digest')
    ap.add_argument('--approved')
    ap.add_argument('--seal-baseline')
    ap.add_argument('--skip-seals', action='store_true')
    ap.add_argument('--self-test', action='store_true')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    t0 = now()
    if a.self_test:
        res = self_test()
        ok = all(r['ok'] for r in res)
        out = {'schema': 'msd1-a05a-verify-integration-selftest/1', 'startedAt': t0, 'endedAt': now(),
               'scriptSha256': sha256(os.path.abspath(__file__)), 'fixtures': len(res),
               'failedFixtures': [r for r in res if not r['ok']], 'results': res, 'verdict': 'PASS' if ok else 'FAIL'}
    else:
        approved = json.load(open(a.approved))
        f = gather(a)
        res = checks(f, approved, a.expect_tool_digest, a.expect_watchdog_digest)
        ok = all(r['result'] == 'PASS' for r in res)
        out = {'schema': 'msd1-a05a-verify-integration/1', 'phase': a.phase, 'startedAt': t0, 'endedAt': now(),
               'head': f.get('head'), 'scriptSha256': sha256(os.path.abspath(__file__)),
               'approvedSha256': sha256(a.approved), 'expectToolDigest': a.expect_tool_digest,
               'expectWatchdogDigest': a.expect_watchdog_digest, 'checks': res,
               'verdict': 'PASS' if ok else 'FAIL', 'facts': f}
    with open(a.out, 'w') as fh:
        json.dump(out, fh, indent=1, default=str)
        fh.write('\n')
    for r in (out.get('checks') or []):
        print(f'{r["result"]}  {r["id"]}  {r["check"]}')
    if a.self_test:
        for r in res:
            print(f'{"ok " if r["ok"] else "BAD"}  {r["fixture"]}: expect {r["expect"]}, got {r["got"]}')
    print(f'verdict {out["verdict"]}')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
