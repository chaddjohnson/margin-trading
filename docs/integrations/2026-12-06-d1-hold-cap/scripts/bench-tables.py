#!/usr/bin/env python3
# GPU Phase 13 integration (report-only): prints the REPORT's benchmark tables as Markdown from the raw JSON records of the
# campaign (P2 on gb13) beside GPU Phase 12's P2 records (gb12, the same tools, seeds and D24 door; measured 2026-12-04).
# Reads only; evaluates nothing. From the repository root:
#   python3 -I docs/integrations/2026-12-06-d1-hold-cap/scripts/bench-tables.py
import json

R13 = 'research/gpu-phase13/results/throughput'
R12 = 'research/gpu-phase12/results/throughput'
rd = lambda f: json.load(open(f, encoding='utf-8'))
n0 = lambda x: f'{round(x):,}'
pct = lambda x: f"{'+' if x >= 0 else '−'}{abs(x * 100):.1f} %"
sha = lambda d: d['binary']['sha256'][:12]
out = []
p = out.append

l12, l13 = rd(f'{R12}/legacy.json'), rd(f'{R13}/legacy.json')
p(f"### Legacy path: Phase 12's final binary vs gb13 (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)\n")
p(f"gb12 `{sha(l12)}…` (Phase 12's P2) vs gb13 `{sha(l13)}…` (this campaign's P2); the same tool and seeds.\n")
p('| Topology / emergency | Eval/s gb12 | Eval/s gb13 | Change | Kernel ms gb12 | gb13 | Change |')
p('|---|---|---|---|---|---|---|')
for k, a in l13['summary'].items():
    b = l12['summary'].get(k)
    if not b:
        continue
    p(f"| {k} | {n0(b['medianEvaluationsPerSecond'])} | {n0(a['medianEvaluationsPerSecond'])} | {pct(a['medianEvaluationsPerSecond'] / b['medianEvaluationsPerSecond'] - 1)} | {n0(b['medianTotalKernelMs'])} | {n0(a['medianTotalKernelMs'])} | {pct(a['medianTotalKernelMs'] / b['medianTotalKernelMs'] - 1)} |")

p12, p13, pc = rd(f'{R12}/pool.json'), rd(f'{R13}/pool.json'), rd(f'{R13}/pool-cap.json')
retries = {}
for r in pc['rows']:
    retries[f"{r['size']}/{r['mode']}"] = retries.get(f"{r['size']}/{r['mode']}", 0) + r.get('capacityRetries', 0)
p('\n### D1-only pool by size, caps OFF and a cap on every book (D24: the first N of GDX, VGT, COPX, ITB, IYT; 8,192 candidates × 3; 8 host workers; medians)\n')
p('Caps OFF: gb12 (Phase 12) vs gb13, the same subjects. Cap on every book: gb13, the same phenotypes and policies with a cap per book (half from the A04 grid, half 1–400 days); capacity retries = GPU re-evaluations at the next capacity over the 3 repetitions (amendment A3), inside the timed window.\n')
p('| Size / emergency | Eval/s gb12 OFF | Eval/s gb13 OFF | Change | Eval/s gb13 capped | Capped vs OFF | Kernel ms OFF / capped | Peak VRAM MiB OFF / capped | Capacity retries |')
p('|---|---|---|---|---|---|---|---|---|')
for k, a in p13['summary'].items():
    b, c = p12['summary'][k], pc['summary'][k]
    p(f"| {k} | {n0(b['medianEvaluationsPerSecond'])} | {n0(a['medianEvaluationsPerSecond'])} | {pct(a['medianEvaluationsPerSecond'] / b['medianEvaluationsPerSecond'] - 1)} | {n0(c['medianEvaluationsPerSecond'])} | {pct(c['medianEvaluationsPerSecond'] / a['medianEvaluationsPerSecond'] - 1)} | {n0(a['medianTotalKernelMs'])} / {n0(c['medianTotalKernelMs'])} | {n0(a['peakVramMiB'])} / {n0(c['peakVramMiB'])} | {retries.get(k, 0)} |")

p('\n### CPU reference beside the GPU (caps OFF, mode mixed; 12 child processes)\n')
p('| Size | CPU eval/s, one process | CPU eval/s, 12 processes | GPU eval/s (mixed) | GPU / CPU 12 |')
p('|---|---|---|---|---|')
for c in p13['cpu']:
    g = p13['summary'][f"{c['size']}/mixed"]['medianEvaluationsPerSecond']
    p(f"| {c['size']} | {c['oneProcess']['evaluationsPerSecond']} | {c['pool']['evaluationsPerSecond']} | {n0(g)} | {g / c['pool']['evaluationsPerSecond']:.0f}× |")

p('\n### Sensitivity (five books, D24, mode mixed, caps OFF; medians of 3)\n')
p('| Run | Eval/s gb12 | Eval/s gb13 | Change | Peak VRAM MiB gb13 |')
p('|---|---|---|---|---|')
for x in ['pool-batch-2048', 'pool-batch-32768', 'pool-hw-1', 'pool-hw-4', 'pool-hw-12', 'pool-conc-a', 'pool-conc-b']:
    a = rd(f'{R13}/{x}.json')['summary']['5/mixed']
    try:
        b = rd(f'{R12}/{x}.json')['summary']['5/mixed']
        bb, ch = n0(b['medianEvaluationsPerSecond']), pct(a['medianEvaluationsPerSecond'] / b['medianEvaluationsPerSecond'] - 1)
    except (OSError, KeyError):
        bb, ch = '—', '—'
    p(f"| {x} | {bb} | {n0(a['medianEvaluationsPerSecond'])} | {ch} | {n0(a['peakVramMiB'])} |")
print('\n'.join(out))
