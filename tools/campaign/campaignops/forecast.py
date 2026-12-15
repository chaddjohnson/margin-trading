"""The reusable runtime estimator (OPS01): planning forecasts from a sealed sizing model and observed job timings.

The SD04 defect it corrects (research/multi-security-d1-pool/security-discovery04/AMENDMENTS.md "AM4 as-run"): the
drift of the recurring per-job overhead was computed as (job wall − evaluation calls) / modelled per-job overhead, but
the wall of the FIRST job in a process includes the one-time load (the cold door parse, 4.955 s) that the model already
charges once per process. One cold job therefore set the overhead multiplier to 1.753 for all 19.06 h of remaining
overhead (60.17 h against a 53.0 h bound) when the like-for-like value was ≈ 1 (50.49 h at the 1.25 floor).

Rules implemented here:
  * like-for-like evaluation drift: actual evaluation-call seconds / (units × modelled seconds per unit), per part key;
  * recurring overhead = wall − evaluation calls − the job's one-time load − (the modelled first-job surplus, for the
    first job of a process); its drift is measured on WARM jobs only (not first in their process) and only once at least
    `minSamples.overhead` warm jobs exist (a single cold job never sets recurring drift);
  * one-time load and first-job surplus are charged exactly once per remaining process;
  * multipliers = max(floor, measured drift) per part (the SD04 policy), allowance on the forecast only;
  * zero remaining work forecasts exactly the spend (no division by zero anywhere);
  * a genuinely slow campaign (representative drift > floor) is forecast slow — nothing is hidden;
  * the result is ADVICE: a hard cap is enforced only by budget.py admission. `binding` is set only when the
    manifest declares a binding planning rule; `impossible` means the best estimate already exceeds a hard cap.

Model (sealed sizing model; seconds):
  {"secondsPerUnit": {"<part>": s, ...},           # e.g. "nominal D19": 0.0009945, "slice-detail D21": 2.029 (per call)
   "jobOverheadSeconds": {"<key>": s, ...},         # recurring per-job overhead (load excluded), e.g. "D19": 6.89
   "processLoadSeconds": {"<key>": s, ...},         # one-time load per process, e.g. the 11-symbol parse "D19": 10.19
   "firstJobSurplusSeconds": {"<key>": s, ...}}     # first job's extra beyond the per-job overhead, e.g. "D19": 0.303
Sample (one completed job):
  {"job": id, "overheadKey": "D19", "parts": {"<part>": {"units": n, "seconds": s}}, "wallSeconds": s,
   "loadSeconds": s, "firstInProcess": bool}
Remaining:
  {"parts": {"<part>": units}, "jobs": {"<key>": n}, "processes": {"<key>": n}}
"""
import math

DEFAULT_POLICY = {'floor': {'evaluation': 1.25, 'overhead': 1.25}, 'allowance': 0.01,
                  'minSamples': {'evaluation': 3, 'overhead': 3}, 'warnFraction': 0.9}


class ForecastError(ValueError):
    pass


def _num(x, what):
    if not isinstance(x, (int, float)) or isinstance(x, bool) or not math.isfinite(x) or x < 0:
        raise ForecastError(f'forecast: invalid {what}: {x!r}')
    return float(x)


def _rate(model, part):
    r = model.get('secondsPerUnit', {}).get(part)
    if r is None:
        raise ForecastError(f'forecast: the model has no rate for part {part!r} (unknown work is never counted as 0)')
    return _num(r, f'rate {part}')


def _key(model, table, key):
    v = model.get(table, {}).get(key)
    if v is None:
        raise ForecastError(f'forecast: the model has no {table}[{key!r}]')
    return _num(v, f'{table}[{key}]')


def drift(model, samples, policy=None):
    """Observed drift against the sealed model. Returns evaluation/overhead drifts (None = not representative yet) and
    the naive SD04-style overhead drift for comparison."""
    pol = _policy(policy)
    exp_e = act_e = 0.0
    n_e = 0
    exp_o = act_o = 0.0
    n_warm = 0
    naive_exp = naive_act = 0.0
    for s in samples:
        key = s.get('overheadKey')
        e_exp = e_act = 0.0
        for part, x in (s.get('parts') or {}).items():
            e_exp += _num(x.get('units', 0), 'units') * _rate(model, part)
            e_act += _num(x.get('seconds', 0), 'seconds')
        wall = _num(s.get('wallSeconds', 0), 'wallSeconds')
        load = _num(s.get('loadSeconds', 0), 'loadSeconds')
        per_job = _key(model, 'jobOverheadSeconds', key)
        n_e += 1
        exp_e += e_exp
        act_e += e_act
        naive_exp += per_job
        naive_act += max(0.0, wall - e_act)
        if not s.get('firstInProcess'):
            n_warm += 1
            exp_o += per_job
            act_o += max(0.0, wall - e_act - load)
    min_e, min_o = pol['minSamples']['evaluation'], pol['minSamples']['overhead']
    ev = act_e / exp_e if (n_e >= min_e and exp_e > 0) else None
    ov = act_o / exp_o if (n_warm >= min_o and exp_o > 0) else None
    return {'evaluation': ev, 'overhead': ov, 'samples': n_e, 'warmSamples': n_warm,
            'naiveOverhead': (naive_act / naive_exp) if naive_exp > 0 else None,
            'expectedSeconds': {'evaluation': exp_e, 'overhead': exp_o},
            'actualSeconds': {'evaluation': act_e, 'overhead': act_o},
            'representative': {'evaluation': ev is not None, 'overhead': ov is not None}}


def remaining_seconds(model, remaining):
    """Modelled seconds of the remaining work (before multipliers): evaluation and overhead parts kept apart."""
    e = 0.0
    for part, units in (remaining.get('parts') or {}).items():
        u = _num(units, f'remaining units {part}')
        if u:
            e += u * _rate(model, part)
    o = 0.0
    for key, n in (remaining.get('jobs') or {}).items():
        n = _num(n, f'remaining jobs {key}')
        if n:
            o += n * _key(model, 'jobOverheadSeconds', key)
    for key, n in (remaining.get('processes') or {}).items():
        n = _num(n, f'remaining processes {key}')
        if n:
            o += n * (_key(model, 'processLoadSeconds', key) + _key(model, 'firstJobSurplusSeconds', key))
    return {'evaluation': e, 'overhead': o}


def estimate(model, samples, remaining, spent_seconds, policy=None, plan_bound_seconds=None, hard_cap_seconds=None,
             binding_rule=False):
    """The whole forecast. All times in seconds; `spent_seconds` is the actual expenditure so far (unmultiplied)."""
    pol = _policy(policy)
    spent = _num(spent_seconds, 'spent seconds')
    d = drift(model, samples, pol)
    rem = remaining_seconds(model, remaining or {})
    m_e = max(pol['floor']['evaluation'], d['evaluation'] if d['evaluation'] is not None else 1.0)
    m_o = max(pol['floor']['overhead'], d['overhead'] if d['overhead'] is not None else 1.0)
    zero = rem['evaluation'] == 0 and rem['overhead'] == 0
    binding_fc = 0.0 if zero else (rem['evaluation'] * m_e + rem['overhead'] * m_o) * (1 + pol['allowance'])
    best_fc = 0.0 if zero else (rem['evaluation'] * (d['evaluation'] or 1.0) + rem['overhead'] * (d['overhead'] or 1.0))
    out = {'policy': pol, 'drift': d, 'remainingModelled': rem, 'multipliers': {'evaluation': m_e, 'overhead': m_o},
           'spentSeconds': spent, 'forecastSeconds': binding_fc, 'bestEstimateSeconds': best_fc,
           'projectedSeconds': spent + binding_fc, 'bestProjectedSeconds': spent + best_fc, 'zeroRemaining': zero,
           'planBoundSeconds': plan_bound_seconds, 'hardCapSeconds': hard_cap_seconds}
    plan_exceeded = plan_bound_seconds is not None and out['projectedSeconds'] > plan_bound_seconds
    cap_at_risk = hard_cap_seconds is not None and out['projectedSeconds'] > hard_cap_seconds
    impossible = hard_cap_seconds is not None and out['bestProjectedSeconds'] > hard_cap_seconds
    near = hard_cap_seconds is not None and out['projectedSeconds'] >= pol['warnFraction'] * hard_cap_seconds
    if impossible:
        advice = 'impossible'
    elif plan_exceeded and binding_rule:
        advice = 'binding-stop'
    elif plan_exceeded or cap_at_risk or near:
        advice = 'warn'
    else:
        advice = 'ok'
    out.update({'planExceeded': plan_exceeded, 'capAtRisk': cap_at_risk, 'impossible': impossible,
                'bindingRule': bool(binding_rule), 'advice': advice})
    return out


def legacy_sd04_overhead_multiplier(model, samples, floor=1.25):
    """The defective SD04 rule, kept only so regression tests can show the difference: max(floor, (wall − eval) /
    per-job overhead) over every completed job, cold ones included."""
    d = drift(model, samples, {'minSamples': {'evaluation': 0, 'overhead': 0}})
    return max(floor, d['naiveOverhead'] if d['naiveOverhead'] is not None else 1.0)


def _policy(policy):
    pol = {k: (dict(v) if isinstance(v, dict) else v) for k, v in DEFAULT_POLICY.items()}
    for k, v in (policy or {}).items():
        if isinstance(v, dict) and isinstance(pol.get(k), dict):
            pol[k].update(v)
        else:
            pol[k] = v
    for part in ('evaluation', 'overhead'):
        _num(pol['floor'][part], f'floor {part}')
        if not isinstance(pol['minSamples'][part], int) or pol['minSamples'][part] < 0:
            raise ForecastError('forecast: minSamples must be non-negative integers')
    _num(pol['allowance'], 'allowance')
    return pol
