"""Meaningful progress (policy 2.0.0 §4.5, OPS01A F5): monotonic milestones with deadlines.

A stage that declares `progress.milestoneSeconds` must report a strictly increasing numeric `done` (in a progress-file
record of kind `progress`, `checkpoint` or `milestone`) at least every `milestoneSeconds`; the first one is due within
`startupSeconds` of the attempt's start (default: milestoneSeconds). A repeated or decreasing value is recorded as
non-monotonic and never counts. CPU time, log output and heartbeat records are not progress.

A worker that enters a legitimately quiet phase declares it beforehand with a record
`{"kind": "phase", "name": …, "expectSeconds": S}`: the deadline then becomes now + min(S, maxPhaseSeconds) (default
maxPhaseSeconds: milestoneSeconds), at most once per milestone. Past the deadline the supervisor stops the attempt at a
safe point (stop reason `no-progress`, class `stall`); `timeouts.maxSeconds` bounds the attempt as a whole.

The tracker is pure (times are passed in) so that its state survives a supervisor restart (`state()`).
"""
import math

MILESTONE_KINDS = ('progress', 'checkpoint', 'milestone')


def _num(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    if isinstance(v, float) and not math.isfinite(v):
        return None
    return v


class Milestones:
    def __init__(self, contract, start, state=None):
        c = contract or {}
        self.every = c.get('milestoneSeconds')
        self.startup = c.get('startupSeconds') or self.every
        self.max_phase = c.get('maxPhaseSeconds') or self.every
        s = state or {}
        self.start = s.get('start', start)
        self.last_done = s.get('lastDone')
        self.last_at = s.get('lastAt')
        self.phase_used = s.get('phaseUsed', False)
        self.phase_until = s.get('phaseUntil')
        self.count = s.get('count', 0)

    def enabled(self):
        return self.every is not None

    def state(self):
        return {'start': self.start, 'lastDone': self.last_done, 'lastAt': self.last_at, 'phaseUsed': self.phase_used,
                'phaseUntil': self.phase_until, 'count': self.count}

    def deadline(self):
        if not self.enabled():
            return None
        base = self.start + self.startup if self.last_at is None else self.last_at + self.every
        return max(base, self.phase_until) if self.phase_until is not None else base

    def overdue(self, now):
        d = self.deadline()
        return d is not None and now > d

    def observe(self, rec, now):
        """Feed one progress record; returns [(event, details)] with event in milestone | nonmonotonic | phase |
        phase-refused."""
        if not self.enabled() or not isinstance(rec, dict):
            return []
        kind = rec.get('kind')
        if kind in MILESTONE_KINDS and 'done' in rec:
            v = _num(rec.get('done'))
            if v is None:
                return [('nonmonotonic', {'done': repr(rec.get('done'))[:60], 'why': 'not a finite number'})]
            if self.last_done is not None and v <= self.last_done:
                return [('nonmonotonic', {'done': v, 'previous': self.last_done,
                                          'why': 'repeated' if v == self.last_done else 'decreased'})]
            self.last_done, self.last_at = v, now
            self.phase_used, self.phase_until = False, None
            self.count += 1
            return [('milestone', {'done': v, 'deadline': self.deadline()})]
        if kind == 'phase':
            if self.phase_used:
                return [('phase-refused', {'name': rec.get('name'), 'why': 'one bounded phase per milestone'})]
            want = _num(rec.get('expectSeconds'))
            span = min(want, self.max_phase) if want is not None and want > 0 else self.max_phase
            self.phase_used = True
            self.phase_until = max(self.deadline(), now + span)
            return [('phase', {'name': rec.get('name'), 'expectSeconds': want, 'grantedSeconds': span,
                               'deadline': self.deadline()})]
        return []
