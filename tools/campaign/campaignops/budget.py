"""Hard expenditure ceilings: an append-only, strictly validated reservation ledger with atomic admission.

Every unit of capped work (an official GPU job, a stage) reserves its maximum before it starts; admission is refused if
any cap would be exceeded (fail closed). A reservation is settled with the actual amounts when the work ends; one that
is never settled (crash, kill, reboot) is charged IN FULL at reconciliation. Forecasts (forecast.py) never change a cap.

Policy 2.0.0 (OPS01A F1) made the ledger self-validating:

- Counters have a schema. Every counter is `integer` (evaluation counts and other whole quantities) or `real` (time);
  by default a name ending in `Seconds` or `Hours` is real and every other name integer, and the manifest's
  `budget.counters` may declare a kind. The allowed counters are the capped ones and the declared ones; any other name is
  an unexpected counter. A value is valid only if it is a finite, non-negative number of its kind (never a boolean,
  never NaN or ±Infinity; an integer counter takes a whole number).
- The whole ledger is replayed and validated under the lock before any admission or mutation. A corrupt, truncated or
  malformed line, an unknown record kind, an impossible transition (a settlement of an unknown or already closed
  reservation), a duplicate id or an invalid amount raises LedgerCorrupt: nothing is admitted, nothing is appended and the
  ledger is never repaired. An absent ledger is an empty one.
- A settlement records its telemetry truthfully: `reported` (every reserved counter stated), `partial` (a reserved
  counter missing: charged at its reservation), `missing` (no usage at all: the reservation charged in full and recorded
  as such) or `malformed` (an invalid or unexpected value: charged at least the reservation, the raw values kept as text,
  an incident opened). Invalid actuals never create headroom.
- An actual above its reservation is charged in full (an overrun incident); a valid charge that takes a counter beyond
  its cap is recorded all the same (a cap-exceeded incident). Unconditional charges are always recorded; an invalid
  charge is refused and recorded as an incident.
- An identical repeated settlement is idempotent; a conflicting one raises BudgetConflict and records an incident.
- Open incidents refuse every further admission until the owner acknowledges them (`acknowledge`). An acknowledgement
  never changes a total and never creates headroom: the cap still binds.

Ledger lines (budget.jsonl): reserve | settle | reconcile | charge | incident | acknowledge. A settle or charge
record that opens incidents (overrun, malformed telemetry, cap exceeded) lists their ids in its own `incidents` field;
the replay derives them again and refuses a record whose declared list differs (LedgerCorrupt).
"""
import json
import math
import os

from .util import FileLock, stable_id, utcnow

KINDS = ('reserve', 'settle', 'reconcile', 'charge', 'incident', 'acknowledge')
COUNTER_KINDS = ('integer', 'real')
TELEMETRY = ('reported', 'partial', 'missing', 'malformed')
LOCK_TIMEOUT = 60


class BudgetError(Exception):
    """Base of every budget error; `reason` is the operator-facing text."""

    def __init__(self, reason, totals=None):
        super().__init__(reason)
        self.reason, self.totals = reason, totals


class BudgetRefused(BudgetError):
    """Admission refused: a cap, an invalid request or an open incident (exit 3 at the CLI)."""


class LedgerCorrupt(BudgetError):
    """The ledger does not replay: integrity failure (exit 4 at the CLI). Never repaired automatically."""


class BudgetConflict(BudgetError):
    """A settlement that contradicts the ledger (a different second settlement, an unknown reservation)."""


class BudgetInvalid(BudgetError):
    """An invalid charge or acknowledgement (recorded as an incident where it concerns money spent)."""


class BudgetConfigError(ValueError):
    """Invalid caps or counter declarations (a manifest error)."""


def counter_kind(name, counters=None):
    if counters and name in counters:
        return counters[name]
    return 'real' if name.endswith('Seconds') or name.endswith('Hours') else 'integer'


def check_value(name, v, counters=None):
    """The value normalized for its counter kind, or None if invalid (bool, non-number, NaN/Inf, negative, fraction
    of an integer counter)."""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    if isinstance(v, float) and not math.isfinite(v):
        return None
    if v < 0:
        return None
    if counter_kind(name, counters) == 'integer' and isinstance(v, float):
        return int(v) if v.is_integer() else None
    return v


def _fmt(v):
    return f'{v:g}' if isinstance(v, float) else str(v)


def _sum(name, values, counters):
    if counter_kind(name, counters) == 'integer':
        return sum(values)
    return math.fsum(values)


class _Ledger:
    """The replayed state of a ledger (strict)."""

    def __init__(self):
        self.reserves = {}        # id → reserve record (every reservation ever made)
        self.closed = {}          # reservation id → its settle/reconcile record
        self.charge_ids = set()
        self.spent = {}           # counter → [values]
        self.incidents = {}       # id → incident (derived or explicit)
        self.acked = {}           # incident id → acknowledge record
        self.ack_ids = set()
        self.entries = []

    def open_ids(self):
        return sorted(r for r in self.reserves if r not in self.closed)


class Budget:
    def __init__(self, cdir, caps, warn_fraction=0.9, counters=None):
        self.path = os.path.join(cdir, 'budget.jsonl')
        self.lockfile = os.path.join(cdir, 'budget.lock')
        self.counters = dict(counters or {})
        for k, kind in self.counters.items():
            if kind not in COUNTER_KINDS:
                raise BudgetConfigError(f'budget.counters.{k}: {kind!r} is not one of {COUNTER_KINDS}')
        self.caps = {}
        for k, v in (caps or {}).items():
            n = check_value(k, v, self.counters)
            if n is None:
                raise BudgetConfigError(f'budget.caps.{k}: {v!r} is not a finite non-negative '
                                        f'{counter_kind(k, self.counters)} amount')
            self.caps[k] = n
        self.warn_fraction = warn_fraction
        self.allowed = set(self.caps) | set(self.counters)

    @classmethod
    def for_campaign(cls, cdir):
        """The ledger of a campaign directory, with the caps and counter declarations of its manifest."""
        with open(os.path.join(cdir, 'manifest.json'), 'rb') as f:
            m = json.loads(f.read().decode('utf-8'))
        b = m.get('budget') or {}
        return cls(cdir, b.get('caps') or {}, b.get('warnFraction', 0.9), b.get('counters'))

    # ----- validation -----
    def _amounts(self, amounts, where):
        """(normalized, problems) for an amounts mapping."""
        if not isinstance(amounts, dict):
            return None, [f'{where}: amounts must be an object, got {type(amounts).__name__}']
        out, bad = {}, []
        for k, v in amounts.items():
            if not isinstance(k, str) or k not in self.allowed:
                bad.append(f'{where}: unexpected counter {k!r} (allowed: {", ".join(sorted(self.allowed)) or "none"})')
                continue
            n = check_value(k, v, self.counters)
            if n is None:
                bad.append(f'{where}: invalid amount {k}={v!r} (a finite non-negative {counter_kind(k, self.counters)})')
                continue
            out[k] = n
        return out, bad

    # ----- strict replay -----
    def _read(self):
        try:
            with open(self.path, 'rb') as f:
                data = f.read()
        except FileNotFoundError:
            return []
        if not data:
            return []
        if not data.endswith(b'\n'):
            raise LedgerCorrupt(f'{self.path}: the final record is truncated (no newline at the end)')

        def bad_constant(c):
            raise ValueError(f'non-finite constant {c}')
        out = []
        for i, raw in enumerate(data[:-1].split(b'\n'), 1):
            try:
                rec = json.loads(raw.decode('utf-8'), parse_constant=bad_constant)
            except (ValueError, UnicodeDecodeError) as e:
                raise LedgerCorrupt(f'{self.path} line {i}: not valid JSON ({e})') from None
            if not isinstance(rec, dict):
                raise LedgerCorrupt(f'{self.path} line {i}: not a JSON object')
            out.append(rec)
        return out

    def _replay(self, extra=None):
        """The strict replay of the ledger (plus `extra`, records not yet written: used to compute the incidents a
        new record opens before it is appended)."""
        L = _Ledger()
        for i, e in enumerate(self._read() + list(extra or []), 1):
            where = f'{self.path} line {i}'
            k, rid = e.get('kind'), e.get('id')
            opened_before = set(L.incidents)
            if k not in KINDS:
                raise LedgerCorrupt(f'{where}: unknown record kind {k!r}')
            if not isinstance(rid, str) or not rid:
                raise LedgerCorrupt(f'{where}: missing id')
            if k == 'reserve':
                if rid in L.reserves:
                    raise LedgerCorrupt(f'{where}: duplicate reservation id {rid}')
                amt, bad = self._amounts(e.get('amounts'), where)
                if bad:
                    raise LedgerCorrupt('; '.join(bad))
                L.reserves[rid] = {**e, 'amounts': amt}
            elif k in ('settle', 'reconcile'):
                if rid not in L.reserves:
                    raise LedgerCorrupt(f'{where}: {k} of an unknown reservation {rid}')
                if rid in L.closed:
                    raise LedgerCorrupt(f'{where}: {k} of reservation {rid}, already closed by its '
                                        f'{L.closed[rid]["kind"]}')
                amt, bad = self._amounts(e.get('charged'), where)
                if bad:
                    raise LedgerCorrupt('; '.join(bad))
                tel = e.get('telemetry') or ('missing' if k == 'reconcile' else
                                             'partial' if e.get('chargedReservedFor') else 'reported')
                if tel not in TELEMETRY:
                    raise LedgerCorrupt(f'{where}: unknown telemetry {tel!r}')
                before = self._committed(L)
                L.closed[rid] = {**e, 'charged': amt, 'telemetry': tel}
                for c, v in amt.items():
                    L.spent.setdefault(c, []).append(v)
                res = L.reserves[rid]['amounts']
                over = {c: (v, res[c]) for c, v in amt.items() if c in res and v > res[c]}
                excess = {c: v - res.get(c, 0) for c, v in amt.items() if v > res.get(c, 0)}
                if over:
                    L.incidents[f'overrun-{rid}'] = {
                        'id': f'overrun-{rid}', 't': e.get('t'), 'reason': 'overrun', 'reservation': rid,
                        'job': e.get('job'), 'detail': '; '.join(f'{c}: charged {_fmt(v)} > reserved {_fmt(r)}'
                                                                 for c, (v, r) in sorted(over.items()))}
                if tel == 'malformed':
                    L.incidents[f'telemetry-{rid}'] = {
                        'id': f'telemetry-{rid}', 't': e.get('t'), 'reason': 'malformed-telemetry', 'reservation': rid,
                        'job': e.get('job'), 'detail': f'invalid usage {e.get("invalid")!r}: the reservation was charged'}
                self._cap_incidents(L, e, excess, before)
            elif k == 'charge':
                if rid in L.charge_ids:
                    raise LedgerCorrupt(f'{where}: duplicate charge id {rid}')
                amt, bad = self._amounts(e.get('amounts'), where)
                if bad:
                    raise LedgerCorrupt('; '.join(bad))
                before = self._committed(L)
                L.charge_ids.add(rid)
                for c, v in amt.items():
                    L.spent.setdefault(c, []).append(v)
                self._cap_incidents(L, e, amt, before)
            elif k == 'incident':
                if rid in L.incidents:
                    raise LedgerCorrupt(f'{where}: duplicate incident id {rid}')
                if not isinstance(e.get('reason'), str):
                    raise LedgerCorrupt(f'{where}: incident without a reason')
                L.incidents[rid] = {x: e.get(x) for x in ('id', 't', 'reason', 'reservation', 'job', 'detail')}
            elif k == 'acknowledge':
                inc = e.get('incident')
                if rid in L.ack_ids:
                    raise LedgerCorrupt(f'{where}: duplicate acknowledgement id {rid}')
                if inc not in L.incidents:
                    raise LedgerCorrupt(f'{where}: acknowledgement of an unknown incident {inc!r}')
                if inc in L.acked:
                    raise LedgerCorrupt(f'{where}: incident {inc} acknowledged twice')
                L.ack_ids.add(rid)
                L.acked[inc] = e
            if 'incidents' in e:  # the incidents a settle/charge record declares it opened must be exactly the derived
                opened = sorted(set(L.incidents) - opened_before)
                if not isinstance(e['incidents'], list) or sorted(e['incidents']) != opened:
                    raise LedgerCorrupt(f'{where}: the record declares incidents {e["incidents"]!r}, the replay '
                                        f'derives {opened!r}')
            L.entries.append(e)
        return L

    def _opened_by(self, L, e):
        """The incident ids a new record would open (written into the record itself, so the ledger line says so)."""
        return sorted(set(self._replay(extra=[e]).incidents) - set(L.incidents))

    def _committed(self, L):
        open_ids = L.open_ids()
        out = {}
        for c in set(L.spent) | {c for r in open_ids for c in L.reserves[r]['amounts']}:
            vals = list(L.spent.get(c, []))
            vals += [L.reserves[r]['amounts'][c] for r in open_ids if c in L.reserves[r]['amounts']]
            out[c] = _sum(c, vals, self.counters)
        return out

    def _cap_incidents(self, L, e, added, before):
        after = self._committed(L)
        for c, v in added.items():
            cap = self.caps.get(c)
            if cap is None or v <= 0 or after.get(c, 0) <= cap:
                continue
            iid = f'cap-{c}-{e["id"]}'
            L.incidents[iid] = {'id': iid, 't': e.get('t'), 'reason': 'cap-exceeded', 'reservation': None,
                                'job': e.get('job') or e.get('reason'),
                                'detail': f'{c}: committed {_fmt(after[c])} > cap {_fmt(cap)} '
                                          f'(was {_fmt(before.get(c, 0))}; this record added {_fmt(v)})'}

    def _totals(self, L):
        open_ids = L.open_ids()
        spent = {c: _sum(c, v, self.counters) for c, v in L.spent.items()}
        reserved = {}
        for r in open_ids:
            for c, v in L.reserves[r]['amounts'].items():
                reserved.setdefault(c, []).append(v)
        reserved = {c: _sum(c, v, self.counters) for c, v in reserved.items()}
        committed = self._committed(L)
        out = {'caps': self.caps, 'spent': spent, 'reserved': reserved, 'committed': committed, 'open': open_ids,
               'openOwners': {r: L.reserves[r].get('owner') for r in open_ids}, 'warnings': [], 'remaining': {},
               'incidents': [i for iid, i in L.incidents.items() if iid not in L.acked],
               'acknowledgedIncidents': [{**L.incidents[i], 'acknowledgedAt': a.get('t'), 'by': a.get('by'),
                                          'note': a.get('note')} for i, a in L.acked.items()],
               'counters': {c: counter_kind(c, self.counters) for c in sorted(self.allowed)}}
        for key, cap in self.caps.items():
            c = committed.get(key, 0)
            out['remaining'][key] = cap - c
            if cap > 0 and c >= self.warn_fraction * cap:
                out['warnings'].append(f'{key}: {_fmt(c)} of {_fmt(cap)} committed ({100 * c / cap:.1f} %)')
        return out

    def _append(self, rec):
        line = (json.dumps(rec, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
                + '\n').encode('utf-8')
        fd = os.open(self.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
        try:
            n = os.write(fd, line)
            if n != len(line):
                raise OSError(f'short append to {self.path}')
            os.fsync(fd)
        finally:
            os.close(fd)

    def _lock(self):
        return FileLock(self.lockfile, timeout=LOCK_TIMEOUT)

    # ----- reading (strict, under the lock) -----
    def entries(self):
        with self._lock():
            return self._replay().entries

    def totals(self):
        with self._lock():
            return self._totals(self._replay())

    def check(self):
        """(state, detail): ('ok'|'incident'|'corrupt', text) — never raises for a corrupt ledger."""
        try:
            t = self.totals()
        except LedgerCorrupt as e:
            return 'corrupt', e.reason
        if t['incidents']:
            return 'incident', '; '.join(f'{i["id"]} ({i["reason"]}): {i.get("detail") or ""}' for i in t['incidents'])
        return 'ok', ''

    # ----- writing (each under the ledger lock, after a full replay) -----
    def reserve(self, job, amounts, owner=None):
        """Reserve `amounts` for `job`; returns (reservation id, totals). Raises BudgetRefused (fail closed) and
        LedgerCorrupt (integrity)."""
        with self._lock():
            L = self._replay()
            t = self._totals(L)
            amt, bad = self._amounts(amounts, f'reservation for {job!r}')
            if bad:
                raise BudgetRefused('; '.join(bad), t)
            for key in self.caps:
                if key not in amt:
                    raise BudgetRefused(f'unknown counter: the request for {job!r} does not state {key!r}, which is '
                                        'capped (unknown counters fail closed)', t)
            if t['incidents']:
                raise BudgetRefused('open budget incident(s) refuse every admission until the owner acknowledges them: '
                                    + '; '.join(f'{i["id"]} ({i["reason"]})' for i in t['incidents']), t)
            open_ids = L.open_ids()
            for key, v in amt.items():
                if key not in self.caps:
                    continue
                vals = list(L.spent.get(key, [])) + [L.reserves[r]['amounts'][key] for r in open_ids
                                                     if key in L.reserves[r]['amounts']] + [v]
                if _sum(key, vals, self.counters) > self.caps[key]:
                    raise BudgetRefused(f'hard cap {key}: committed {_fmt(t["committed"].get(key, 0))} + {_fmt(v)} > '
                                        f'cap {_fmt(self.caps[key])}', t)
            rid = stable_id('reserve', job, utcnow(), os.getpid(), os.urandom(4).hex())
            self._append({'t': utcnow(), 'kind': 'reserve', 'id': rid, 'job': job, 'amounts': amt,
                          'owner': owner or {}})
            return rid, self._totals(self._replay())

    def _settlement(self, res, actual):
        """(charged, telemetry, reported, invalid, reserved-for) for a settlement of `res` with `actual`."""
        reserved = res['amounts']
        if actual is None or actual == {}:
            return dict(reserved), 'missing', None, None, sorted(reserved)
        if not isinstance(actual, dict):
            return dict(reserved), 'malformed', None, {'_': str(actual)[:200]}, sorted(reserved)
        good, invalid = {}, {}
        for k, v in actual.items():
            n = check_value(k, v, self.counters) if isinstance(k, str) and k in self.allowed else None
            if n is None:
                invalid[str(k)] = str(v)[:200]
            else:
                good[k] = n
        if invalid:
            charged = {k: max(reserved.get(k, 0), good.get(k, 0)) for k in set(reserved) | set(good)}
            return charged, 'malformed', good, invalid, sorted(k for k in reserved if good.get(k, -1) < reserved[k])
        missing = sorted(k for k in reserved if k not in good)
        charged = dict(good)
        for k in missing:
            charged[k] = reserved[k]
        return charged, ('partial' if missing else 'reported'), good, None, missing

    def _incident(self, reason, detail, reservation=None, job=None):
        self._append({'t': utcnow(), 'kind': 'incident',
                      'id': stable_id('incident', reason, reservation, utcnow(), os.urandom(4).hex()),
                      'reason': reason, 'reservation': reservation, 'job': job, 'detail': detail})

    def settle(self, rid, actual, outcome):
        """Close a reservation with the actual amounts (None or {} = no usage reported). Idempotent for an identical
        repeat; a conflicting one raises BudgetConflict and records an incident."""
        with self._lock():
            L = self._replay()
            res = L.reserves.get(rid)
            if res is None:
                self._incident('unknown-reservation', f'settlement of an unknown reservation {rid!r} refused', rid)
                raise BudgetConflict(f'no reservation {rid!r} in the ledger')
            charged, tel, good, invalid, reserved_for = self._settlement(res, actual)
            e = {'t': utcnow(), 'kind': 'settle', 'id': rid, 'job': res['job'], 'outcome': outcome,
                 'actual': good, 'charged': charged, 'chargedReservedFor': reserved_for, 'telemetry': tel}
            if invalid:
                e['invalid'] = invalid
            prev = L.closed.get(rid)
            if prev is not None:
                if prev.get('outcome') == outcome and prev.get('charged') == charged and prev.get('telemetry') == tel:
                    return {'already': True, 'entry': prev}
                self._incident('conflicting-settlement',
                               f'already closed by its {prev["kind"]} (charged {prev.get("charged")}, '
                               f'{prev.get("telemetry")}); a different settlement (charged {charged}, {tel}, {outcome}) '
                               'was refused', rid, res['job'])
                raise BudgetConflict(f'reservation {rid} is already closed with a different settlement')
            opened = self._opened_by(L, e)
            if opened:
                e['incidents'] = opened
            self._append(e)
            return e

    def charge(self, reason, amounts, owner=None):
        """An unconditional charge (gate charges, work measured outside a reservation). Always recorded when valid,
        even beyond a cap (an incident then); an invalid one raises BudgetInvalid and is recorded as an incident."""
        with self._lock():
            L = self._replay()
            amt, bad = self._amounts(amounts, f'charge {reason!r}')
            if bad:
                self._incident('invalid-charge', '; '.join(bad) + f' (raw {str(amounts)[:200]})', job=reason)
                raise BudgetInvalid('; '.join(bad), self._totals(L))
            cid = stable_id('charge', reason, utcnow(), os.urandom(4).hex())
            e = {'t': utcnow(), 'kind': 'charge', 'id': cid, 'reason': reason, 'amounts': amt, 'owner': owner or {}}
            opened = self._opened_by(L, e)
            if opened:
                e['incidents'] = opened
            self._append(e)
            return cid

    def acknowledge(self, incident, by, note):
        """The owner's acknowledgement of an open incident: re-enables admission; never changes a total."""
        if not note:
            raise BudgetInvalid('an acknowledgement needs a note')
        with self._lock():
            L = self._replay()
            if incident not in L.incidents:
                raise BudgetInvalid(f'no incident {incident!r}')
            if incident in L.acked:
                return {'already': True}
            e = {'t': utcnow(), 'kind': 'acknowledge', 'id': stable_id('ack', incident, utcnow(), os.urandom(4).hex()),
                 'incident': incident, 'by': by, 'note': note}
            self._append(e)
            return e

    def reconcile(self, is_live):
        """Charge every open reservation whose owner is no longer live, in full (interrupted work: telemetry missing).
        A live owner's reservation is never released. Returns the ids."""
        done = []
        with self._lock():
            L = self._replay()
            for rid in L.open_ids():
                r = L.reserves[rid]
                if is_live(r.get('owner') or {}):
                    continue
                self._append({'t': utcnow(), 'kind': 'reconcile', 'id': rid, 'job': r['job'],
                              'outcome': 'interrupted', 'charged': r['amounts'], 'telemetry': 'missing',
                              'reason': 'unsettled after its owner ended: charged in full'})
                done.append(rid)
        return done
