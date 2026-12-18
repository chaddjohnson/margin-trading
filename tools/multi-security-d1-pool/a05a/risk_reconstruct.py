#!/usr/bin/env python3
"""MSD1 A05A preparation: independent reconstruction of SD04's continuous liquidation-basis banked drawdown from the
sealed SD04 replay records (no replay, no market data, no strategy code; arithmetic over sealed arrays only).

Inputs (sealed, read-only; sha256 checked against SD04's CHECKSUMS.sha256 before use):
  security-discovery04/results/chronology/chains.json.gz      1,023 fixed-subset chains (C19 -> C21 -> C23)
  security-discovery04/results/replay/C19|C21|C23/*.json.gz   per-door replay records; legacy subjects keep `path`
                                                               ({liq, r} relative to the boundary point) and `end`
  security-discovery05/results/continuous-risk-exposure.json  SD05's sealed continuous classification (comparison)

Method (memory-bounded: one record file in memory at a time, folds processed in chain order, only per-chain state kept):
  A04D  the sealed rule (SD04 tools/multi-security-d1-pool/sd04/replay_core.ts continuousBankedDd, copied from A04D):
        per slice k: off -= charge_k; for each point: h = max(h, off + r); dd = max(dd, h - (off + liq));
        then off += end.liq; h = max(h, off). Rounded once at the end (r2 = Math.round(x*100)/100).
        Reported through C19, through C21 and for the full chain; compared with the sealed value on every complete chain.
  GAP   an illustrative gap-aware variant (report-only, never a sealed figure): the realized level at a slice's
        boundary point is off + g_k (g = realized - liquidation of the adopted configuration at the boundary), so
        h = max(h, off + g_k + r) and the boundary point itself counts (dd >= g_k). g_k is recovered from the sealed
        reset value when that value is positive (g = reset - max(0, M), M = max_k(H_k - liq_k)); otherwise only a bound.
  RESET the per-slice reset banked DD recomputed from the path with the recovered gap (bankedDdResetOf) must equal the
        sealed figures.bankedDdLiq (a consistency check of the gap recovery).

  python3 -I -B risk_reconstruct.py --repo . --out <dir>       # the reconstruction (writes JSON + CSV)
  python3 -I -B risk_reconstruct.py --self-test --out <dir>    # synthetic fixtures with known answers
"""
import argparse
import csv
import gc
import gzip
import hashlib
import json
import math
import os
import sys
import time

FOLDS = ('C19', 'C21', 'C23')
CAP_MARKED, CAP_PL, CAP_BANKED, FLAG35 = 40000.0, 25000.0, 25000.0, 35000.0


def r2(x):
    """JavaScript Math.round(x * 100) / 100 (halves toward +infinity)."""
    return math.floor(x * 100 + 0.5) / 100


def now():
    return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


# ==================================================================================================== the rules ==
class A04D:
    """The sealed continuous rule, step by step, exactly in the TypeScript order of operations."""

    def __init__(self):
        self.off, self.h, self.dd = 0.0, 0.0, 0.0

    def slice(self, path, end_liq, charge):
        self.off -= charge
        off, h, dd = self.off, self.h, self.dd
        for p in path:
            v = off + p['r']
            if v > h:
                h = v
            d = h - (off + p['liq'])
            if d > dd:
                dd = d
        self.h, self.dd = h, dd
        self.off += end_liq
        if self.off > self.h:
            self.h = self.off

    def value(self):
        return r2(self.dd)


class GapAware:
    """Illustrative variant: the boundary point's realized level is off + g (report-only)."""

    def __init__(self):
        self.off, self.h, self.dd = 0.0, 0.0, 0.0

    def slice(self, path, end_liq, end_r, charge, g):
        self.off -= charge
        off = self.off
        base = off + g  # realized level at the boundary point
        h = max(self.h, base)
        dd = max(self.dd, h - off)
        for p in path:
            v = base + p['r']
            if v > h:
                h = v
            d = h - (off + p['liq'])
            if d > dd:
                dd = d
        self.dd = dd
        self.off += end_liq
        # the next boundary's realized level is re-based by the next slice's own gap; carry the peak
        self.h = max(h, self.off)

    def value(self):
        return r2(self.dd)


def reset_of(path, gap):
    """bankedDdResetOf (SD04 replay_core.ts): the slice's banked DD with the peak reset at the boundary point."""
    h, dd = 0.0, max(0.0, gap)
    for p in path:
        h = max(h, p['r'])
        dd = max(dd, gap + h - p['liq'])
    return r2(dd)


def path_m(path):
    """M = max_k (H_k - liq_k) with H the running max of r from 0 (the reset rule without its gap)."""
    h, m = 0.0, -math.inf
    for p in path:
        h = max(h, p['r'])
        m = max(m, h - p['liq'])
    return m if path else 0.0


def gap_of(reset_sealed, m):
    """(g, exact?) from the sealed reset value: reset = max(0, g + max(0, M)) -> g = reset - max(0, M) when reset > 0."""
    if reset_sealed > 0:
        return reset_sealed - max(0.0, m), True
    return min(0.0, -max(0.0, m)), False  # an upper bound only (g + max(0, M) <= 0)


# ================================================================================================= the inputs ==
def verify_inputs(repo):
    sd4 = os.path.join(repo, 'research/multi-security-d1-pool/security-discovery04')
    sums = {}
    for line in open(os.path.join(sd4, 'CHECKSUMS.sha256')):
        parts = line.strip().split(None, 1)
        if len(parts) == 2:
            sums[parts[1].lstrip('*').lstrip('./')] = parts[0]
    files = ['results/chronology/chains.json.gz'] + [f'results/replay/{f}.json' for f in FOLDS]
    for f in FOLDS:
        files += sorted(f'results/replay/{f}/{n}' for n in os.listdir(os.path.join(sd4, 'results/replay', f))
                        if n.endswith('.json.gz'))
    bad, checked = [], 0
    for rel in files:
        exp = sums.get(rel)
        if exp is None:
            bad.append({'file': rel, 'why': 'not listed in SD04 CHECKSUMS.sha256'})
            continue
        got = sha256(os.path.join(sd4, rel))
        checked += 1
        if got != exp:
            bad.append({'file': rel, 'why': f'sha256 {got} != {exp}'})
    return sd4, files, checked, bad


def complete_chains(chains):
    out = []
    for i, c in enumerate(chains):
        lg = c.get('legacy') or {}
        parts = lg.get('parts') or []
        if lg.get('status') in ('strict', 'legacy', 'unsupported') and len(parts) == 3 and not lg.get('abstained') \
                and not lg.get('blocked'):
            out.append(i)
    return out


def run(repo, out_dir):
    t0 = now()
    sd4, files, checked, bad = verify_inputs(repo)
    if bad:
        raise SystemExit(f'input verification failed: {bad[:5]}')
    chains_doc = json.load(gzip.open(os.path.join(sd4, 'results/chronology/chains.json.gz')))
    chains = chains_doc['chains']
    comp = complete_chains(chains)
    need = {f: {} for f in FOLDS}  # fold -> (subset, id) -> [chain index]
    for i in comp:
        for k, p in enumerate(chains[i]['legacy']['parts']):
            need[FOLDS[k]].setdefault((chains[i]['subset'], p['id']), []).append(i)
    st_a = {i: A04D() for i in comp}
    st_g = {i: GapAware() for i in comp}
    through = {i: {} for i in comp}
    gaps = {i: [] for i in comp}
    resets = {i: [] for i in comp}
    seen = {f: {} for f in FOLDS}  # (subset, id) -> path digest (double counting check)
    stats = {f: {'files': 0, 'legacySubjects': 0, 'legacyWithPath': 0, 'flatSubjects': 0, 'flatWithPath': 0,
                 'duplicates': 0, 'duplicateMismatch': 0} for f in FOLDS}
    for k, f in enumerate(FOLDS):
        fdir = os.path.join(sd4, 'results/replay', f)
        for n in sorted(os.listdir(fdir)):
            if not n.endswith('.json.gz'):
                continue
            stats[f]['files'] += 1
            doc = json.load(gzip.open(os.path.join(fdir, n)))
            for s in doc.get('subjects') or []:
                lg, fl = s.get('legacy') or {}, s.get('flat') or {}
                if lg:
                    stats[f]['legacySubjects'] += 1
                    stats[f]['legacyWithPath'] += int('path' in lg and 'end' in lg)
                if fl:
                    stats[f]['flatSubjects'] += 1
                    stats[f]['flatWithPath'] += int('path' in fl)
                key = (s.get('subset'), s.get('id'))
                if key not in need[f] or 'path' not in lg:
                    continue
                dig = hashlib.sha256(json.dumps(lg['path'], separators=(',', ':')).encode()).hexdigest()
                if key in seen[f]:
                    stats[f]['duplicates'] += 1
                    stats[f]['duplicateMismatch'] += int(seen[f][key] != dig)
                    continue  # counted once
                seen[f][key] = dig
                path, end = lg['path'], lg['end']
                m = path_m(path)
                rs = (lg.get('figures') or {}).get('bankedDdLiq')
                g, exact = gap_of(rs, m) if rs is not None else (0.0, False)
                for i in need[f][key]:
                    charge = chains[i]['legacy']['parts'][k]['charge']
                    st_a[i].slice(path, end['liq'], charge)
                    st_g[i].slice(path, end['liq'], end['r'], charge, g)
                    through[i][f] = {'a04d': st_a[i].value(), 'gapAware': st_g[i].value()}
                    gaps[i].append({'fold': f, 'gap': round(g, 2), 'exact': exact, 'pathPoints': len(path)})
                    resets[i].append({'fold': f, 'sealed': rs, 'recomputed': reset_of(path, g) if exact else None,
                                      'sliceBankedDdLiq': chains[i]['legacy']['parts'][k]['sliceBankedDdLiq']})
            del doc
            gc.collect()
    rows, mism = [], []
    for i in comp:
        c = chains[i]
        lg = c['legacy']
        parts = lg['parts']
        missing = [f for f in FOLDS if f not in through[i]]
        a_full = through[i].get('C23', {}).get('a04d') if not missing else None
        sealed = lg.get('continuousBankedDdLiq')
        pl = max(p['slicePrincipalLossLiq'] for p in parts)
        row = {'subset': c['subset'], 'size': c['size'], 'status': lg['status'], 'net': lg['net'],
               'markedDd': lg['markedDd'], 'principalLossLiqMax': pl, 'charges': lg['charges'],
               'sealedContinuousBankedDdLiq': sealed, 'a04dFull': a_full,
               'a04dThroughC19': through[i].get('C19', {}).get('a04d'),
               'a04dThroughC21': through[i].get('C21', {}).get('a04d'),
               'gapAwareFull': through[i].get('C23', {}).get('gapAware') if not missing else None,
               'gapsExact': all(g['exact'] for g in gaps[i]) if gaps[i] else False,
               'gaps': gaps[i], 'resetChecks': resets[i], 'missingFolds': missing,
               'matchesSealed': a_full is not None and sealed is not None and abs(a_full - sealed) < 0.005}
        row['continuousAllThree'] = (a_full is not None and lg['markedDd'] <= CAP_MARKED and pl <= CAP_PL and
                                     a_full <= CAP_BANKED)
        row['gapAwareAllThree'] = (row['gapAwareFull'] is not None and lg['markedDd'] <= CAP_MARKED and pl <= CAP_PL
                                   and row['gapAwareFull'] <= CAP_BANKED)
        rows.append(row)
        if not row['matchesSealed']:
            mism.append({'subset': c['subset'], 'sealed': sealed, 'recomputed': a_full, 'missing': missing})
    reset_bad = [(r['subset'], x) for r in rows for x in r['resetChecks']
                 if x['recomputed'] is not None and x['sealed'] is not None and abs(x['recomputed'] - x['sealed']) >= 0.005]
    strict = [r['subset'] for r in rows if r['status'] == 'strict']
    allthree = sorted(r['subset'] for r in rows if r['continuousAllThree'])
    gap_allthree = sorted(r['subset'] for r in rows if r['gapAwareAllThree'])
    de_xbi = next((r for r in rows if r['subset'] in ('DE+XBI', 'DE_XBI')), None)
    sd5 = os.path.join(repo, 'research/multi-security-d1-pool/security-discovery05/results/continuous-risk-exposure.json')
    sd5_sha = sha256(sd5) if os.path.exists(sd5) else None
    summary = {
        'schema': 'msd1-a05a-sd04-continuous-risk-reconstruction/1', 'startedAt': t0, 'endedAt': now(),
        'scriptSha256': sha256(os.path.abspath(__file__)),
        'inputs': {'verifiedAgainstSd04Checksums': checked, 'chainsSha256': sha256(os.path.join(sd4, 'results/chronology/chains.json.gz')),
                   'sd05ContinuousRiskExposureSha256': sd5_sha},
        'chains': len(chains), 'completeChains': len(comp),
        'retention': stats,
        'a04dReproduction': {'compared': len(rows), 'matchToTheCent': len(rows) - len(mism), 'mismatches': mism},
        'resetConsistency': {'checked': sum(1 for r in rows for x in r['resetChecks'] if x['recomputed'] is not None),
                             'mismatches': reset_bad[:20],
                             'gapsExact': sum(1 for r in rows for g in r['gaps'] if g['exact']),
                             'gapsBoundOnly': sum(1 for r in rows for g in r['gaps'] if not g['exact'])},
        'counts': {'strict': len(strict), 'strictSubsets': sorted(strict),
                   'strictFailingContinuousBanked': sorted(r['subset'] for r in rows if r['status'] == 'strict'
                                                           and r['a04dFull'] is not None and r['a04dFull'] > CAP_BANKED),
                   'continuousAllThreeA04D': allthree, 'continuousAllThreeGapAwareIllustrative': gap_allthree,
                   'a04dAtMost25kThroughC19': sum(1 for r in rows if (r['a04dThroughC19'] or 1e18) <= CAP_BANKED),
                   'a04dAtMost25kThroughC21': sum(1 for r in rows if (r['a04dThroughC21'] or 1e18) <= CAP_BANKED),
                   'gapAwareChangesValue': sum(1 for r in rows if r['gapAwareFull'] is not None and r['a04dFull'] is not None
                                               and abs(r['gapAwareFull'] - r['a04dFull']) >= 0.005)},
        'deXbi': {k: de_xbi[k] for k in ('a04dThroughC19', 'a04dThroughC21', 'a04dFull', 'gapAwareFull',
                                         'sealedContinuousBankedDdLiq', 'gaps')} if de_xbi else None,
        'missing': ['slice path timestamps (the continuous peak and trough cannot be dated)',
                    'marked-basis values in the path', 'lot-level boundary state (entry price, shares, principal, accrued interest)',
                    'the boundary gap g is not stored; it is recovered exactly only when the sealed reset value is positive',
                    'flat-start paths (never retained: replay.ts passes no path for flat); flat continuous DD is exact '
                    'only through C19 (zero gap, zero offset: equal to the C19 reset value), bounds only afterwards']}
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'continuous-risk-reconstruction.json'), 'w') as f:
        json.dump({'summary': summary, 'chains': rows}, f, indent=1)
        f.write('\n')
    with open(os.path.join(out_dir, 'continuous-risk-reconstruction.csv'), 'w', newline='') as f:
        w = csv.writer(f)
        cols = ['subset', 'size', 'status', 'net', 'markedDd', 'principalLossLiqMax', 'charges',
                'sealedContinuousBankedDdLiq', 'a04dThroughC19', 'a04dThroughC21', 'a04dFull', 'matchesSealed',
                'continuousAllThree', 'gapAwareFull', 'gapAwareAllThree', 'gapsExact']
        w.writerow(cols)
        for r in sorted(rows, key=lambda x: (x['size'], x['subset'])):
            w.writerow([r[c] for c in cols])
    return summary


# ================================================================================================== self-test ==
def self_test():
    res = []

    def chk(name, got, exp):
        ok = (abs(got - exp) < 1e-9) if isinstance(exp, float) else got == exp
        res.append({'fixture': name, 'expected': exp, 'got': got, 'ok': ok})

    P = lambda *xs: [{'liq': a, 'r': b} for a, b in xs]  # noqa: E731
    # 1 peak carry. Slice 1: realized peak 100, liquidation ends at 60 (in-slice DD 40); off = 60, carried h = 100.
    #   Slice 2 (reset value alone 20): liq -20 -> cumulative liquidation 40; DD = 100 - 40 = 60 > max(40, 20).
    a = A04D(); a.slice(P((100, 100), (60, 100)), 60, 0); a.slice(P((-20, 0)), -20, 0)
    chk('peak carried across the boundary (60 > both slice values 40 and 20)', a.value(), 60.0)
    # 2 switch charge lowers the offset (the charge is a realized loss at the boundary)
    a = A04D(); a.slice(P((100, 100)), 100, 0); a.slice(P((0, 0)), 0, 50)
    chk('switch charge counted once at the boundary', a.value(), 50.0)
    # 3 a carried profitable lot: at the boundary its unrealized gain 80 is in liq, not in r (g = -80); it closes in the
    #   next slice at +80 realized relative to the boundary? No: r jumps by the lot's whole net (80 + 20 = 100), liq +20
    a = A04D(); a.slice(P((80, 0)), 80, 0); a.slice(P((20, 100)), 20, 0)
    chk('A04D rule: phantom drawdown equal to -g when a carried profitable lot closes', a.value(), 80.0)
    g = GapAware(); g.slice(P((80, 0)), 80, 0, 0, 0.0); g.slice(P((20, 100)), 20, 100, 0, -80.0)
    chk('gap-aware variant: no phantom drawdown', g.value(), 0.0)
    # 4 an open losing lot at the boundary (g > 0): the boundary point itself counts
    chk('reset rule counts a positive gap at the boundary', reset_of(P((-10, 0)), 25.0), 35.0)
    chk('reset rule with a negative gap', reset_of(P((-10, 0), (30, 0)), -5.0), 5.0)
    # 5 gap recovery from the sealed reset value
    path = P((-10, 0), (5, 20), (-15, 20))
    m = path_m(path)
    for gtrue in (3.0, -4.0, 0.0):
        rs = reset_of(path, gtrue)
        gg, exact = gap_of(rs, m)
        chk(f'gap recovered from the reset value (g = {gtrue})', (round(gg, 2), exact), (gtrue, rs > 0))
    # 6 rounding: JavaScript Math.round halves toward +infinity
    chk('r2(0.125) = 0.13 (half up)', r2(0.125), 0.13)
    chk('r2(-0.125) = -0.12 (toward +infinity)', r2(-0.125), -0.12)
    chk('r2(1.005) as JavaScript (binary 1.00499...)', r2(1.005), 1.0)
    # 7 no inference from slice maxima. Slice 1: h 40, liq -20 -> DD 60; off = -20, h = 40.
    #   Slice 2: point (liq -60, r 20): cumulative realized 0 (h stays 40), cumulative liquidation -80 -> DD 120.
    #   The slice reset values are 60 and 80 (slice 2: h 20, liq -60 -> 80), so max(slices) = 80 != 120.
    a = A04D(); a.slice(P((40, 40), (-20, 40)), -20, 0); a.slice(P((-60, 20), (40, 40)), 40, 0)
    chk('continuous DD (120) is not the maximum of slice values (80)', a.value(), 120.0)
    chk('the slice-2 reset value used in that comparison', reset_of(P((-60, 20), (40, 40)), 0.0), 80.0)
    ok = all(r['ok'] for r in res)
    return {'schema': 'msd1-a05a-risk-reconstruct-selftest/1', 'at': now(), 'fixtures': len(res),
            'failed': [r for r in res if not r['ok']], 'results': res, 'verdict': 'PASS' if ok else 'FAIL'}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo', default='.')
    ap.add_argument('--out', required=True)
    ap.add_argument('--self-test', action='store_true')
    a = ap.parse_args()
    if a.self_test:
        r = self_test()
        os.makedirs(a.out, exist_ok=True)
        json.dump(r, open(os.path.join(a.out, 'risk-reconstruct.selftest.json'), 'w'), indent=1, default=str)
        for x in r['results']:
            print(('ok  ' if x['ok'] else 'BAD ') + x['fixture'], x['got'], 'expected', x['expected'])
        print('verdict', r['verdict'])
        return 0 if r['verdict'] == 'PASS' else 1
    s = run(os.path.abspath(a.repo), a.out)
    print(json.dumps({k: s[k] for k in ('completeChains', 'a04dReproduction', 'resetConsistency', 'counts', 'deXbi')},
                     indent=1, default=str)[:4000])
    return 0 if not s['a04dReproduction']['mismatches'] else 1


if __name__ == '__main__':
    sys.exit(main())
