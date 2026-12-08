#!/usr/bin/env python3
# GPU Phase 14 post-record (a copy of Phase 13's script): classify a sandboxed run of the repository suite as gate E8 does (tools/gpu-phase14/tests-record.ts):
# after the record NO failure may remain except the predeclared data-bounded test files (DATA_BOUNDED, read from the TS file)
# and the pre-existing environment failure (ENV_PREEXISTING); the record-in-force tests must pass now. Not a full-suite pass.
#   python3 -I classify-tests.py tools/gpu-phase14/tests-record.ts <tap output>
import json, re, sys

src = open(sys.argv[1], encoding='utf-8').read()
tap = open(sys.argv[2], encoding='utf-8').read()

def block(name):
    m = re.search(r'const ' + name + r': Record<string, string> = \{(.*?)\n\};', src, re.S)
    return re.findall(r"^\s*'([^']+)':", m.group(1), re.M) if m else None

bounded = block('DATA_BOUNDED')
envpre = block('ENV_PREEXISTING')
if not bounded or envpre is None:
    sys.exit('classify-tests: DATA_BOUNDED / ENV_PREEXISTING not found')
fails = [{'file': f, 'test': t} for f, t in re.findall(r'test at (\S+?):\d+:\d+\n✖ (.+?) \(\d', tap)]
num = lambda k: int(m.group(1)) if (m := re.search(r'ℹ ' + k + r' (\d+)', tap)) else None
# the every-study preflight test (src/research-standard/tests/preflight.test.ts) inside the sandbox: a study's data pins
# reach past the 2024-12-31 cut files ("fewer than the pinned prefix"); data-bounded ONLY if every reported problem is such
# a pin (any other problem, e.g. a stale record, stays unexpected). The test stops at the first failing study, so it is no
# check of the later studies (E10's per-study preflights are).
PRE = ('src/research-standard/tests/preflight.test.ts', 'every study that declares an adoption passes the preflight')
def pins_only():
    i = tap.rfind('✖ ' + PRE[1])
    if i < 0:
        return False
    j = tap.find('\ntest at ', i)
    blk = tap[i:j if j > 0 else len(tap)]
    items = re.findall(r"^\s*\+\s+'(.*)',?$", blk, re.M)
    return bool(items) and all(re.match(r'dataPins\.\w+ \(data/\w+/data\.csv\): \d+ bytes, fewer than the pinned prefix of \d+$', x) for x in items)
pinsOnly = pins_only()
isPre = lambda f: (f['file'], f['test']) == PRE
unexpected = [f for f in fails if f['file'] not in bounded and f"{f['file']} :: {f['test']}" not in envpre and not (isPre(f) and pinsOnly)]
changed = [f for f in fails if not (isPre(f) and pinsOnly) and re.match(r'^src/(d1-hold-cap|d1-pools|d1-emergency|d1-risk-controls|d1-risk-controls-rc2|gpu-backend|gpu-jobs|risk-envelope|research-standard)/tests/', f['file'])]
out = {
    'totals': {k: num(k) for k in ('tests', 'pass', 'fail', 'cancelled', 'skipped')},
    'failingFiles': sorted({f['file'] for f in fails}),
    'dataBoundedFilesFailing': sorted({f['file'] for f in fails if f['file'] in bounded}),
    'environmentPreexisting': [f for f in fails if f"{f['file']} :: {f['test']}" in envpre],
    'preflightTestDataPinsOnly': [f for f in fails if isPre(f) and pinsOnly],
    'changedCodeFailures': changed,
    'unexpected': unexpected,
    'pass': not unexpected and not changed,
}
print(json.dumps(out, indent=1, ensure_ascii=False))
sys.exit(0 if out['pass'] else 1)
