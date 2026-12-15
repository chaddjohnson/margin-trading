"""Hard expenditure ceilings: an append-only reservation ledger with atomic admission.

Every unit of capped work (an official GPU job, a stage) reserves its maximum before it starts; admission is refused if
any cap would be exceeded (fail closed). A reservation is settled with the actual amounts when the work ends; one that
is never settled (crash, kill, reboot) is charged IN FULL at reconciliation. A request that omits a capped counter, or
a settlement whose counters are unknown, fails closed. Forecasts (forecast.py) never change a cap.

Ledger lines (budget.jsonl): reserve | settle | charge | reconcile. Totals are recomputed from the whole ledger under
the lock, so two processes can never both take the last headroom.
"""
import os

from .util import FileLock, append_jsonl, read_jsonl, stable_id, utcnow


class BudgetRefused(Exception):
    def __init__(self, reason, totals):
        super().__init__(reason)
        self.reason, self.totals = reason, totals


def _add(acc, amounts, sign=1):
    for k, v in (amounts or {}).items():
        acc[k] = acc.get(k, 0) + sign * v


class Budget:
    def __init__(self, cdir, caps, warn_fraction=0.9):
        self.path = os.path.join(cdir, 'budget.jsonl')
        self.lockfile = os.path.join(cdir, 'budget.lock')
        self.caps = dict(caps or {})
        self.warn_fraction = warn_fraction

    # ----- reading -----
    def entries(self):
        return read_jsonl(self.path)[0]

    def totals(self, entries=None):
        entries = self.entries() if entries is None else entries
        open_, settled, charges = {}, {}, {}
        spent, reserved = {}, {}
        for e in entries:
            k = e.get('kind')
            if k == 'reserve':
                open_[e['id']] = e
            elif k in ('settle', 'reconcile'):
                r = open_.pop(e['id'], None)
                if r is not None:
                    settled[e['id']] = e
                    _add(spent, e.get('charged'))
            elif k == 'charge':
                charges[e['id']] = e
                _add(spent, e.get('amounts'))
        for r in open_.values():
            _add(reserved, r.get('amounts'))
        committed = dict(spent)
        _add(committed, reserved)
        out = {'caps': self.caps, 'spent': spent, 'reserved': reserved, 'committed': committed,
               'open': sorted(open_), 'openOwners': {rid: r.get('owner') for rid, r in open_.items()},
               'warnings': [], 'remaining': {}}
        for key, cap in self.caps.items():
            c = committed.get(key, 0)
            out['remaining'][key] = cap - c
            if cap > 0 and c >= self.warn_fraction * cap:
                out['warnings'].append(f'{key}: {c:g} of {cap:g} committed ({100 * c / cap:.1f} %)')
        return out

    # ----- writing (each under the ledger lock) -----
    def reserve(self, job, amounts, owner=None):
        """Reserve `amounts` for `job`; returns (reservation id, totals). Raises BudgetRefused (fail closed)."""
        with FileLock(self.lockfile, timeout=60):
            entries = self.entries()
            t = self.totals(entries)
            for key in self.caps:
                if key not in amounts:
                    raise BudgetRefused(f'unknown counter: the request for {job!r} does not state {key!r}, which is '
                                        'capped (unknown counters fail closed)', t)
            for key, v in amounts.items():
                if not isinstance(v, (int, float)) or v < 0:
                    raise BudgetRefused(f'invalid amount {key}={v!r}', t)
                if key in self.caps and t['committed'].get(key, 0) + v > self.caps[key]:
                    raise BudgetRefused(f'hard cap {key}: committed {t["committed"].get(key, 0):g} + {v:g} > cap '
                                        f'{self.caps[key]:g}', t)
            rid = stable_id('reserve', job, utcnow(), os.getpid(), os.urandom(4).hex())
            append_jsonl(self.path, {'t': utcnow(), 'kind': 'reserve', 'id': rid, 'job': job, 'amounts': amounts,
                                     'owner': owner or {}})
            return rid, self.totals()

    def settle(self, rid, actual, outcome):
        """Close a reservation with the actual amounts. A capped counter missing from `actual` is charged at the
        reserved amount (unknown → conservative)."""
        with FileLock(self.lockfile, timeout=60):
            entries = self.entries()
            res = next((e for e in entries if e.get('kind') == 'reserve' and e['id'] == rid), None)
            if res is None:
                raise KeyError(f'no reservation {rid}')
            if rid not in self.totals(entries)['open']:
                return {'already': True}
            charged = dict(actual or {})
            unknown = []
            for key, v in res['amounts'].items():
                if key not in charged or not isinstance(charged[key], (int, float)) or charged[key] < 0:
                    unknown.append(key)
                    charged[key] = v
            e = {'t': utcnow(), 'kind': 'settle', 'id': rid, 'job': res['job'], 'outcome': outcome,
                 'actual': actual, 'charged': charged, 'chargedReservedFor': unknown}
            append_jsonl(self.path, e)
            return e

    def charge(self, reason, amounts, owner=None):
        """An unconditional charge (gate charges, failed or retried work measured outside a reservation)."""
        with FileLock(self.lockfile, timeout=60):
            cid = stable_id('charge', reason, utcnow(), os.urandom(4).hex())
            append_jsonl(self.path, {'t': utcnow(), 'kind': 'charge', 'id': cid, 'reason': reason, 'amounts': amounts,
                                     'owner': owner or {}})
            return cid

    def reconcile(self, is_live):
        """Charge every open reservation whose owner is no longer live, in full (interrupted work). Returns the ids."""
        done = []
        with FileLock(self.lockfile, timeout=60):
            entries = self.entries()
            t = self.totals(entries)
            byid = {e['id']: e for e in entries if e.get('kind') == 'reserve'}
            for rid in t['open']:
                r = byid[rid]
                if is_live(r.get('owner') or {}):
                    continue
                append_jsonl(self.path, {'t': utcnow(), 'kind': 'reconcile', 'id': rid, 'job': r['job'],
                                         'outcome': 'interrupted', 'charged': r['amounts'],
                                         'reason': 'unsettled after its owner ended: charged in full'})
                done.append(rid)
        return done
