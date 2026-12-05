#!/usr/bin/env python3
"""MSD1-A02: the DRAFT A03 adoption's own preflight status (not an adoption). Instantiates
amendment/STANDARD_ADOPTION.A03.draft.json at a git-ignored scratch study path with the draft amendment as its protocol,
so that `npm run research-preflight -- --study <path>` can check the declaration; remove the scratch path afterwards.
  python3 -I tools/multi-security-d1-pool/a02/draft_preflight.py create|remove
"""
import datetime, hashlib, json, os, shutil, sys

A02 = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'research', 'multi-security-d1-pool', 'assignment02')
REL = 'research/multi-security-d1-pool/assignment02/cache/a03-draft-preflight'
D = os.path.join(A02, 'cache', 'a03-draft-preflight')
if sys.argv[1] == 'remove':
    shutil.rmtree(D, ignore_errors=True)
    sys.exit(0)
os.makedirs(D, exist_ok=True)
m = json.load(open(os.path.join(A02, 'amendment', 'STANDARD_ADOPTION.A03.draft.json')))
proto = open(os.path.join(A02, 'amendment', 'AMENDMENT_A03_DRAFT.md')).read()
proto += f"\n\n<!-- preflight instantiation copy; standard {m['standard']['version']} sha256 {m['standard']['sha256']} -->\n"
open(os.path.join(D, 'PROTOCOL.md'), 'w').write(proto)
m['study'] = REL
m['protocol'] = {'path': f'{REL}/PROTOCOL.md', 'sha256': hashlib.sha256(proto.encode()).hexdigest()}
m['readAt'] = json.load(open(os.path.join(A02, 'STANDARD_ADOPTION.json')))['readAt']
m['adoptedAt'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
json.dump(m, open(os.path.join(D, 'STANDARD_ADOPTION.json'), 'w'), indent=1)
print(REL)
