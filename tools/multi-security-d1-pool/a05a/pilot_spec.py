#!/usr/bin/env python3
"""MSD1-A05A: the INERT pilot specification, the paired A/B result-table templates (no numbers) and the future acceptance
checklist (PROTOCOL.md §§11-12; owner authorization §6). Generated from the deterministic plan
(preparation/plan/plan.json) and the frozen host thresholds; it authorizes nothing: the allowance stays 0 / 0 until the
owner approves BOTH limits of a pilot, and the runner refuses without that approval.

  python3 -I -B tools/multi-security-d1-pool/a05a/pilot_spec.py --repo . --out research/…/preparation/pilot
"""
import argparse
import hashlib
import json
import os
import sys

sys.dont_write_bytecode = True
P = 'research/multi-security-d1-pool/assignment05a'


def sha(p):
    with open(p, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    R = os.path.abspath(a.repo)
    plan_p = os.path.join(R, P, 'preparation/plan/plan.json')
    with open(plan_p) as f:
        plan = json.load(f)
    thr_p = os.path.join(R, P, 'preparation/host/THRESHOLDS-v2.json')
    base2 = os.path.join(R, P, 'preparation/evidence/host/baseline-2.summary.json')
    with open(base2) as f:
        guest = json.load(f)['derivedTriggers']['guestCpuDemandCores']
    pil = plan['pilot']
    alw = pil['allowance']
    spec = {
        'schema': 'msd1-a05a-pilot-spec/1',
        'status': 'INERT: not authorized. Owner decision SD05-G3b deferred the pilot; the allowance is 0 requested '
                  'evaluations / 0 GPU-job seconds. A pilot needs the owner\'s explicit approval of BOTH limits; the full '
                  'A05A campaign needs another separate explicit approval after pilot review.',
        'pins': {'plan': {'path': f'{P}/preparation/plan/plan.json', 'sha256': sha(plan_p)},
                 'protocol': {'path': f'{P}/PROTOCOL.md', 'sha256': sha(os.path.join(R, P, 'PROTOCOL.md'))},
                 'amendments': {'path': f'{P}/AMENDMENTS.md', 'sha256': sha(os.path.join(R, P, 'AMENDMENTS.md'))},
                 'hostThresholds': {'path': f'{P}/preparation/host/THRESHOLDS-v2.json', 'sha256': sha(thr_p)}},
        'allowance': {'authorized': {'requestedEvaluations': 0, 'gpuJobSeconds': 0},
                      'proposed': alw['proposed'], 'itemized': {k: v for k, v in alw.items() if k != 'proposed'},
                      'rule': 'Both limits bind, cumulatively with every later charge (pilot + campaign <= 50,000,000 '
                              'requested and <= 144,000 GPU-job seconds). Before each attempt: actuals + open '
                              'reservations + the next worst-case charge + the remaining mandatory pilot work must fit '
                              'both pilot limits; otherwise stop at a safe point and request a decision (never spend '
                              'past a limit; cost the smallest informative alternative first).'},
        'representative': {'composition': pil['representative'], 'cutoff': 'C24', 'arm': 'unseeded',
                           'rule': 'the first size-5 composition in registry order; fixed before any outcome; no '
                                   'selection by profit'},
        'sizing': pil['sizing'],
        'truncatedJobRequested': pil['truncatedJobRequested'],
        'components': pil['components'],
        'stableThroughputRule': 'Among the safe settings (GpuPool workers {4, 8} x batch {4096, 8192}; host workers '
                                '<= 8; slice 44G/48G/0 swap; one GPU job): the fastest setting whose three consecutive '
                                'steady batch rates lie within +-5 % of their median and whose memory and pressure stay '
                                'inside THRESHOLDS-v2 for the whole run; ties -> fewer workers, then the smaller batch. '
                                'Chosen before the paired comparison; changed only by an O* amendment.',
        'sizingStop': 'Pre-registered: the measured per-call rates by size and door project the 960 jobs; if the '
                      'projection x 1.10 plus all spend to date exceeds 144,000 GPU-job seconds, or requested exceeds '
                      '50,000,000, the study stops at the sizing gate for an owner decision (no silent reduction).',
        'pairedComparison': {
            'purpose': 'measure the D1 throughput loss when the independent platform workload (the running QEMU/KVM '
                       'VM) is actively evaluating, for a shared-host recommendation; never a control of the VM',
            'workload': 'the same full search job of the representative component in every run (identical commit, '
                        'binary, attestation, data hashes, IDs, cutoff, arm, genes, seeds, evaluation sequence, '
                        'workers, batch, priorities, memory limits); isolated writable caches, outputs, checkpoints '
                        'and namespaces per run; no reuse of completed results; host caches never dropped; cold-start '
                        'and warmed timing reported separately; break/recovery tests kept apart from steady timing',
            'conditions': {
                'A': 'naturally quiet: the same running VM, unchanged, in a naturally occurring period of low '
                     'evaluation activity; classification: guest CPU demand (QEMU process CPU, passive /proc '
                     f'counters) below max(0.5 core, 1.5 x baseline p99 {guest["baselineP99"]:.3f}) for >= 90 % of '
                     '30-s samples in the 10 min before and during the measured window',
                'B': 'concurrent: confirmed representative platform evaluation activity overlapping measured D1 work: '
                     f'guest CPU demand >= {guest["value"]:.1f} cores (max(2 cores, 3 x baseline p99)) in >= 80 % of '
                     '30-s samples covering >= 80 % of the measured window and >= 5 min of overlap; a burst = >= 4 '
                     'cores for >= 60 s (recorded, desirable, not required); load average alone never classifies',
                'never': 'never start, pause, drive, load or wait indefinitely for the VM; never label an absent VM '
                         'as the quiet half; never enter or inspect the guest'},
            'windows': 'pre (10 min) / during / post (10 min) recorded with UTC and monotonic clocks and the runner\'s '
                       'timestamped milestones; a window that changes class mid-run is "mixed" and kept, never '
                       'replaced; cooldown 10 min between runs; bounded waiting: at most 2 h per condition and 2 '
                       'attempts per pair position, then the condition is "not observable" -> inconclusive',
            'order': 'two matched pairs, A->B then B->A when safely observable within the allowance; actual order and '
                     'deviations recorded; a single pair is provisional, two are descriptive',
            'metrics': ['completed comparable evaluations / elapsed wall seconds over the matched work',
                        'end-to-end rate including overhead', 'charged GPU-job seconds', 'cache hits and repetitions',
                        'minimum MemAvailable, peak slice memory, pressure', 'guest overlap fraction',
                        'checkpoints, restore cost, interruptions'],
            'lossFormula': 'loss % = 100 x (1 - B throughput / A throughput) per valid pair; individual rates and '
                           'losses, the median of paired losses, range, n and uncertainty; negative losses kept; no '
                           'pooled averages',
            'correctness': 'canonical scientific records, hashes, deterministic search state and parity identical '
                           'across conditions and resumes (volatile timestamps and telemetry separated); any '
                           'unexplained difference blocks a favourable recommendation',
            'reverseDirection': 'platform-side impact: compare available like-for-like platform evaluation '
                                'observations during B with permitted independent observations of similar tasks '
                                'without heavy D1; if unknown, withhold concurrent clearance and list possibly '
                                'contaminated timing-sensitive platform results for a separate quiet-window retest by '
                                'the platform session (never run here, no messages to that session)',
            'bands': [{'medianLoss': '<= 10 %', 'recommendation': 'concurrency under the tested settings and '
                                                                   'monitored conditions'},
                      {'medianLoss': '> 10 % through 20 %', 'recommendation': 'only if the added time fits all limits '
                                                                             'and platform impact is acceptable'},
                      {'medianLoss': '> 20 % through 30 %', 'recommendation': 'tune only permitted D1 workers, batch or '
                                                                             'priority; recheck parity; repeat both '
                                                                             'conditions inside approved scope, else '
                                                                             'propose a bounded retest'},
                      {'medianLoss': '> 30 %', 'recommendation': 'schedule heavy D1 and intensive platform tests '
                                                                 'separately; leave the VM running'}],
            'override': 'any failed safeguard overrides speed; with uncertainty or unknown impact, withhold '
                        'concurrent clearance and recommend separation pending evidence'},
        'approvalTemplate': {'schema': 'msd1-a05a-approval/1', 'phase': 'pilot',
                             'requestedEvaluations': '<integer, owner>', 'gpuJobSeconds': '<integer, owner>',
                             'decisionText': '<the owner\'s words, verbatim>', 'decidedAt': '<UTC>',
                             'authorizationPath': '<brief path>', 'authorizationSha256': '<sha256>',
                             'fixture': False,
                             'campaignPhaseAlsoNeeds': {'pilotReview': {'path': '<sealed pilot review>',
                                                                        'sha256': '<sha256>'}}},
        'refusals': 'runner.py refuses (exit 5) without an approval file, with a fixture approval on a real backend, '
                    'with a missing limit, with a phase mismatch, a campaign approval without a sealed pilot review, '
                    'a planned total above the approval, and always with the official backend until it is '
                    'implemented and accepted (preparation)',
    }
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'PILOT_SPEC.json'), 'w') as f:
        json.dump(spec, f, indent=1)
        f.write('\n')
    comp = '\n'.join(f'| {c["component"]} | {c["jobs"]} | {c["normalRequested"]:,} / {c["worstRequested"]:,} | '
                     f'{c["normalGpuS"]:,} / {c["worstGpuS"]:,} | — | — |' for c in pil['components'])
    md = f"""# MSD1-A05A pilot — paired result tables (TEMPLATES; nothing measured)

Generated from `PILOT_SPEC.json` (inert; allowance 0 / 0). Every "—" is a measurement a separately approved pilot
would fill. **No measured A/B claim and no concurrent clearance exist at Gate A05A-PREP.**

## 1. Pilot components (planned MODEL vs measured)

| Component | Jobs | Requested normal / worst (MODEL) | GPU-job s normal / worst (MODEL) | Requested (measured) | GPU-job s (measured) |
|---|---:|---:|---:|---:|---:|
{comp}

## 2. Paired runs (representative component {pil['representative']}, C24, unseeded; one full job per run)

| Pair | Order | Condition | Class (A quiet / B active / mixed / not observable) | Guest overlap % | Completed comparable evals | Wall s (matched) | Rate evals/s | End-to-end rate | GPU-job s charged | Min MemAvailable GiB | Records identical |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | first | A | — | — | — | — | — | — | — | — | — |
| 1 | second | B | — | — | — | — | — | — | — | — | — |
| 2 | first | B | — | — | — | — | — | — | — | — | — |
| 2 | second | A | — | — | — | — | — | — | — | — | — |

## 3. Paired losses

| Pair | Loss % = 100 × (1 − B/A) | Valid (both classes confirmed) | Notes |
|---|---:|---|---|
| 1 | — | — | — |
| 2 | — | — | — |
| **Median / range / n** | — | — | uncertainty: — |

## 4. Platform-side impact (reverse direction)

| Observation | During B | Similar tasks without heavy D1 | Attributable? |
|---|---|---|---|
| platform evaluation timings | — | — | — |
| timeouts / failures / retries | — | — | — |

## 5. All-60 projections under A and B (measured rates by size × cutoff × job kind)

| Scenario | GPU-job h | CPU/downstream h | Setup + checkpoint/recovery h | Elapsed wall h | Margin to 144,000 s | Requested | Margin to 50 M |
|---|---:|---:|---:|---:|---:|---:|---:|
| A central | — | — | — | — | — | — | — |
| A conservative | — | — | — | — | — | — | — |
| B central | — | — | — | — | — | — | — |
| B conservative | — | — | — | — | — | — | — |

Planning context (MODEL, not measured): central {plan['gpuModel']['totalH']['central']} h, conservative
{plan['gpuModel']['totalH']['conservative']} h; SD04's historical 12.0–25.9 GPU-job h estimate is context only.
"""
    with open(os.path.join(a.out, 'PAIRED_RESULT_TABLES.md'), 'w') as f:
        f.write(md)
    print(json.dumps({'spec': sha(os.path.join(a.out, 'PILOT_SPEC.json')),
                      'tables': sha(os.path.join(a.out, 'PAIRED_RESULT_TABLES.md'))}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
