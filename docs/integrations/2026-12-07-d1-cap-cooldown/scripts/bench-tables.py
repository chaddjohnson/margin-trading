#!/usr/bin/env python3
# GPU Phase 14 integration (report-only): prints the REPORT's benchmark tables as Markdown from the raw JSON records of the
# campaign (P2 on gb14) beside the before-change baseline on gb13 (Phase 13's tools and host path at the base commit
# 808c4690, the same COPX-free symbols GDX, VGT, DE, ITB, IYT on D24, measured 2026-12-07 before the freeze;
# research/gpu-phase14/results/baseline/bench-gb13-*.json). Reads only; evaluates nothing. From the repository root:
#   python3 -I docs/integrations/2026-12-07-d1-cap-cooldown/scripts/bench-tables.py
import json

R = 'research/gpu-phase14/results/throughput'
B = 'research/gpu-phase14/results/baseline'
rd = lambda f: json.load(open(f, encoding='utf-8'))
n0 = lambda x: f'{round(x):,}'
pct = lambda x: f"{'+' if x >= 0 else '−'}{abs(x * 100):.1f} %"
sha = lambda d: d['binary']['sha256'][:12]
eps = lambda s: s['medianEvaluationsPerSecond']
out = []
p = out.append


def retries(doc):
    r = {}
    for x in doc['rows']:
        k = f"{x['size']}/{x['mode']}"
        r[k] = r.get(k, 0) + x.get('capacityRetries', 0)
    return r


l13, l14 = rd(f'{B}/bench-gb13-legacy.json'), rd(f'{R}/legacy.json')
p("### Legacy path: gb13 (before the change) vs gb14 (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)\n")
p(f"gb13 `{sha(l13)}…` (the baseline) vs gb14 `{sha(l14)}…` (this campaign's P2); the same tool and generator, but each study's own seed namespace (`seedOf` derives from 'gpu-phase13' / 'gpu-phase14'): different draws of the same subject distributions.\n")
p('| Topology / emergency | Eval/s gb13 | Eval/s gb14 | Change | Kernel ms gb13 | gb14 | Change |')
p('|---|---|---|---|---|---|---|')
for k, a in l14['summary'].items():
    b = l13['summary'].get(k)
    if not b:
        continue
    p(f"| {k} | {n0(eps(b))} | {n0(eps(a))} | {pct(eps(a) / eps(b) - 1)} | {n0(b['medianTotalKernelMs'])} | {n0(a['medianTotalKernelMs'])} | {pct(a['medianTotalKernelMs'] / b['medianTotalKernelMs'] - 1)} |")

p13, p14 = rd(f'{B}/bench-gb13-pool.json'), rd(f'{R}/pool.json')
c13, c14, cd = rd(f'{B}/bench-gb13-pool-cap.json'), rd(f'{R}/pool-cap.json'), rd(f'{R}/pool-cooldown.json')
r13, r14, rcd = retries(c13), retries(c14), retries(cd)
p('\n### D1-only pool by size: caps OFF, a cap on every book, a cap and a cooldown on every book (D24: the first N of GDX, VGT, DE, ITB, IYT; 8,192 candidates × 3; 8 host workers; medians)\n')
p("gb13 vs gb14: the same generator and modes, different seed namespaces (different draws of the same distributions), so a row's capacity retries can differ between the two binaries; compare capped rows only where the retry counts are equal. Capped: the same phenotypes and policies with a cap per book (half from the A04 grid, half 1–400 days). Cooled: the capped subjects with a cooldown per book as well (gb14 only). Retries = GPU re-evaluations at the next capacity over the 3 repetitions (as `GpuPool` does), inside the timed window; gb13 capped / gb14 capped / gb14 cooled.\n")
p('| Size / emergency | OFF gb13 | OFF gb14 | Change | Capped gb13 | Capped gb14 | Change | Cooled gb14 | Cooled vs capped | Kernel ms capped / cooled | Peak VRAM MiB OFF / cooled | Retries gb13 / gb14 / cooled |')
p('|---|---|---|---|---|---|---|---|---|---|---|---|')
for k, a in p14['summary'].items():
    b, x13, x14, y = p13['summary'][k], c13['summary'][k], c14['summary'][k], cd['summary'][k]
    p(f"| {k} | {n0(eps(b))} | {n0(eps(a))} | {pct(eps(a) / eps(b) - 1)} | {n0(eps(x13))} | {n0(eps(x14))} | {pct(eps(x14) / eps(x13) - 1)} | {n0(eps(y))} | {pct(eps(y) / eps(x14) - 1)} | {n0(x14['medianTotalKernelMs'])} / {n0(y['medianTotalKernelMs'])} | {n0(a['peakVramMiB'])} / {n0(y['peakVramMiB'])} | {r13.get(k, 0)} / {r14.get(k, 0)} / {rcd.get(k, 0)} |")

p('\n### CPU reference beside the GPU (caps OFF, mode mixed; 12 child processes; gb14 run)\n')
p('| Size | CPU eval/s, one process | CPU eval/s, 12 processes | GPU eval/s (mixed) | GPU / CPU 12 |')
p('|---|---|---|---|---|')
for c in p14['cpu']:
    g = eps(p14['summary'][f"{c['size']}/mixed"])
    p(f"| {c['size']} | {c['oneProcess']['evaluationsPerSecond']} | {c['pool']['evaluationsPerSecond']} | {n0(g)} | {g / c['pool']['evaluationsPerSecond']:.0f}× |")

p('\n### Sensitivity (five books, D24, mode mixed, caps OFF; gb14; medians of 3)\n')
p('| Run | Eval/s gb14 | Peak VRAM MiB |')
p('|---|---|---|')
for x in ['pool-batch-2048', 'pool-batch-32768', 'pool-hw-1', 'pool-hw-4', 'pool-hw-12', 'pool-conc-a', 'pool-conc-b']:
    a = rd(f'{R}/{x}.json')['summary']['5/mixed']
    p(f"| {x} | {n0(eps(a))} | {n0(a['peakVramMiB'])} |")
print('\n'.join(out))
