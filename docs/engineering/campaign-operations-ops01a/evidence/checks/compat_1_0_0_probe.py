"""Do 2.0.0 manifests (from the OPS01A acceptance run) normalize under a given snapshot's manifest.py?"""
import glob, importlib, json, os, sys
snap, d = sys.argv[1], sys.argv[2]
sys.path.insert(0, snap)
M = importlib.import_module('campaignops.manifest')
ok = bad = 0
for p in sorted(glob.glob(os.path.join(d, '*.manifest.json'))):
    raw = json.load(open(p))
    try:
        r = M.normalize(raw)
        probs = r[1] if isinstance(r, tuple) else []
    except Exception as e:  # noqa: BLE001
        probs = [f'{type(e).__name__}: {e}']
    new = sorted({k for s in raw.get('stages', []) for k in ('checkpoint', 'progress', 'budget', 'handoff') if k in s})
    if probs:
        bad += 1
        print('REFUSED', os.path.basename(p), new, probs[:2])
    else:
        ok += 1
print(f'{snap}: {ok} accepted, {bad} refused')
