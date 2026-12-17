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

Ledger lines (budget.jsonl): reserve | settle | reconcile | charge | incident | acknowledge | close. A settle or charge
record that opens incidents (overrun, malformed telemetry, cap exceeded) lists their ids in its own `incidents` field;
the replay derives them again and refuses a record whose declared list differs (LedgerCorrupt).

Policy 2.1.0 (OPS01B B3, B5, B6) adds meaning and continuity:

- Semantic replay. A record must mean what it says: a reservation states every capped counter; a settlement names its
  reservation's job, and its charge, telemetry and reserved-for list are recomputed from the reservation, the recorded
  actual amounts and the recorded invalid values (a malformed settlement is charged at least its reservation and at
  least every valid reported value); a reconciliation charges exactly the reservation with telemetry `missing`. A JSON
  object with a duplicate key is corrupt. Any difference raises LedgerCorrupt.
- Continuity witness (`budget.witness.json`). After every append the record count, byte length, SHA-256 and last id of
  the whole ledger are written atomically beside it. Before any read or mutation the ledger must extend the witness
  exactly: equal, or the witnessed bytes followed by exactly one complete record that replays (a writer that died
  between its append and its witness write: the witness is caught up and the catch-up counted). A missing, emptied,
  truncated, rolled-back or rewritten ledger, two or more unwitnessed records, or a missing witness where one is
  required raises LedgerCorrupt. A campaign initialized under 2.1.0 requires the witness (`identity.ledgerWitness`;
  `init` writes an empty witness before the identity). A standalone ledger (no identity) is witnessed from its first
  mutation. A ledger written before 2.1.0 (an identity without the flag, or a non-empty ledger without a witness and
  without an identity) stays readable under the semantic replay and is never witnessed afterwards.
- Terminal close (`close`). The gate closes the ledger once, under the lock, only when it replays, every attempt's
  reservation exists and is closed, no reservation is open, no incident is open and no capped counter is beyond its cap
  (an acknowledged cap breach still refuses). The close record carries the final totals; afterwards every reserve,
  settle, charge and acknowledgement is refused (LedgerClosed) and the replay refuses any record after it.

Policy 2.1.1 (SD05 F1): a reservation is refused (BudgetRefused) while the campaign beside the ledger is in the unresolved
critical state (its status.json; an unreadable status refuses too): every job admission — the CLI's `budget reserve`
and a worker using this module in-process — honours an escalation. Settlements, charges and acknowledgements are not
affected: reservations already open stay open and are charged when their owner settles or is reconciled.
"""
import hashlib
import json
import math
import os

from .util import DuplicateKey, FileLock, atomic_write_json, loads_strict, stable_id, utcnow

KINDS = ('reserve', 'settle', 'reconcile', 'charge', 'incident', 'acknowledge', 'close')
WITNESS = 'budget.witness.json'
WITNESS_SCHEMA = 'mt-ledger-witness/1'
WITNESS_MODES = ('required', 'auto', 'legacy')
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


class LedgerClosed(BudgetRefused):
    """The terminal gate closed the ledger: no further reservation, settlement, charge or acknowledgement (exit 3)."""


class BudgetConfigError(ValueError):
    """Invalid caps or counter declarations (a manifest error)."""


def _critical(cdir):
    """The unresolved critical state of the campaign whose directory holds this ledger (SD05 F1), else None. A ledger
    without a status beside it (a standalone ledger) has none; an unreadable status is treated as critical."""
    try:
        with open(os.path.join(cdir, 'status.json'), 'rb') as f:
            s = json.loads(f.read())
    except FileNotFoundError:
        return None
    except (OSError, ValueError) as e:
        return {'state': 'unresolved', 'since': None, 'why': f'the campaign status is unreadable ({e})'}
    crit = (s.get('critical') if isinstance(s, dict) else None) or {}
    return crit if crit.get('state') == 'unresolved' else None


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


def init_witness(cdir):
    """The empty witness of a new 2.1.0 campaign ledger (`campaign.py init`, before identity.json is written)."""
    p = os.path.join(cdir, 'budget.jsonl')
    if os.path.exists(p) and os.path.getsize(p):
        raise LedgerCorrupt(f'{p}: a new campaign already has ledger records')
    atomic_write_json(os.path.join(cdir, WITNESS), _witness_doc(b'', 0, None, None))


def _witness_doc(data, records, last_id, last_kind, catch_ups=0, last_catch_up=None):
    return {'schema': WITNESS_SCHEMA, 'records': records, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'lastId': last_id, 'lastKind': last_kind, 't': utcnow(), 'catchUps': catch_ups,
            'lastCatchUp': last_catch_up}


def _same(a, b):
    """Amount mappings equal as numbers (an integer 5 and a float 5.0 alike), keys identical."""
    if not isinstance(a, dict) or not isinstance(b, dict) or set(a) != set(b):
        return False
    return all(a[k] == b[k] for k in a)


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
        self.closed_by = None     # the close record, once the gate closed the ledger
        # continuity (set by Budget._state): the bytes read, the parsed records, the witness and whether it is kept
        self.data, self.records, self.witness, self.witnessed = b'', [], None, False

    def open_ids(self):
        return sorted(r for r in self.reserves if r not in self.closed)


class Budget:
    def __init__(self, cdir, caps, warn_fraction=0.9, counters=None, witness=None):
        self.dir = cdir
        self.path = os.path.join(cdir, 'budget.jsonl')
        self.lockfile = os.path.join(cdir, 'budget.lock')
        self.witness_path = os.path.join(cdir, WITNESS)
        if witness is None:  # a campaign's identity says whether its ledger was born witnessed (policy 2.1.0)
            ip = os.path.join(cdir, 'identity.json')
            try:
                with open(ip, 'rb') as f:
                    ident = loads_strict(f.read())
            except FileNotFoundError:
                ident = None
            except ValueError as e:
                raise LedgerCorrupt(f'{ip}: unreadable ({e}): the ledger\'s witness mode is unknown') from None
            witness = 'auto' if ident is None else ('required' if isinstance(ident, dict)
                                                    and ident.get('ledgerWitness') == 1 else 'legacy')
        if witness not in WITNESS_MODES:
            raise BudgetConfigError(f'witness mode {witness!r} is not one of {WITNESS_MODES}')
        self.witness_mode = witness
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
            m = loads_strict(f.read())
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
    def _read_bytes(self):
        try:
            with open(self.path, 'rb') as f:
                return f.read()
        except FileNotFoundError:
            return b''

    def _parse(self, data):
        if not data:
            return []
        if not data.endswith(b'\n'):
            raise LedgerCorrupt(f'{self.path}: the final record is truncated (no newline at the end)')
        out = []
        for i, raw in enumerate(data[:-1].split(b'\n'), 1):
            try:
                rec = loads_strict(raw)
            except DuplicateKey as e:
                raise LedgerCorrupt(f'{self.path} line {i}: {e}') from None
            except (ValueError, UnicodeDecodeError) as e:
                raise LedgerCorrupt(f'{self.path} line {i}: not valid JSON ({e})') from None
            if not isinstance(rec, dict):
                raise LedgerCorrupt(f'{self.path} line {i}: not a JSON object')
            out.append(rec)
        return out

    def _read(self):
        return self._parse(self._read_bytes())

    def _read_witness(self):
        try:
            with open(self.witness_path, 'rb') as f:
                w = loads_strict(f.read())
        except FileNotFoundError:
            return None
        except ValueError as e:
            raise LedgerCorrupt(f'{self.witness_path}: unreadable ({e})') from None
        ok = (isinstance(w, dict) and w.get('schema') == WITNESS_SCHEMA
              and all(isinstance(w.get(k), int) and not isinstance(w.get(k), bool) and w[k] >= 0
                      for k in ('records', 'bytes', 'catchUps'))
              and isinstance(w.get('sha256'), str) and len(w['sha256']) == 64)
        if not ok:
            raise LedgerCorrupt(f'{self.witness_path}: not a ledger witness ({WITNESS_SCHEMA})')
        return w

    def _state(self):
        """Under the lock: the ledger read, verified against its witness and replayed. One complete valid record beyond
        the witness (a writer that died between its append and its witness write) catches the witness up."""
        data = self._read_bytes()
        w = self._read_witness()
        catch_up = False
        if w is None:
            if self.witness_mode == 'required':
                raise LedgerCorrupt(f'{self.witness_path} is missing: this campaign\'s ledger is witnessed (policy '
                                    '2.1.0); its continuity cannot be proven')
            witnessed = self.witness_mode == 'auto' and not data  # a fresh standalone ledger: witnessed from now on
        else:
            witnessed = True
            n = w['bytes']
            if len(data) < n or hashlib.sha256(data[:n]).hexdigest() != w['sha256']:
                raise LedgerCorrupt(f'{self.path}: {len(data)} bytes do not extend the witnessed {n} bytes '
                                    f'({w["records"]} records, last {w.get("lastId")}): the ledger was truncated, '
                                    'emptied, deleted, rolled back or rewritten')
            if data[:n].count(b'\n') != w['records']:
                raise LedgerCorrupt(f'{self.witness_path}: {w["records"]} records witnessed, {data[:n].count(b"\n")} '
                                    'in the witnessed bytes')
            extra = data[n:]
            if extra:
                if not extra.endswith(b'\n') or extra.count(b'\n') != 1:
                    raise LedgerCorrupt(f'{self.path}: {extra.count(b"\n")} record(s) beyond the witness '
                                        f'({w["records"]} records): only one interrupted append can be caught up')
                catch_up = True
        records = self._parse(data)
        if w is not None and w['records'] and records[w['records'] - 1].get('id') != w.get('lastId'):
            raise LedgerCorrupt(f'{self.path}: record {w["records"]} is not the witnessed {w.get("lastId")}')
        L = self._replay_records(records)
        L.data, L.records, L.witness, L.witnessed = data, records, w, witnessed
        if catch_up:
            last = records[-1]
            L.witness = _witness_doc(data, len(records), last.get('id'), last.get('kind'), w['catchUps'] + 1, utcnow())
            atomic_write_json(self.witness_path, L.witness)
        return L

    def _replay(self, extra=None):
        """The strict replay of the ledger as it is on disk (plus `extra`, records not yet written). No witness check:
        reading goes through _state()."""
        return self._replay_records(self._read() + list(extra or []))

    def _replay_records(self, records):
        """The strict, semantic replay of `records`."""
        L = _Ledger()
        for i, e in enumerate(records, 1):
            where = f'{self.path} line {i}'
            k, rid = e.get('kind'), e.get('id')
            opened_before = set(L.incidents)
            if k not in KINDS:
                raise LedgerCorrupt(f'{where}: unknown record kind {k!r}')
            if not isinstance(rid, str) or not rid:
                raise LedgerCorrupt(f'{where}: missing id')
            if L.closed_by is not None:
                raise LedgerCorrupt(f'{where}: a {k} record after the ledger was closed by {L.closed_by["id"]}')
            if k == 'reserve':
                if rid in L.reserves:
                    raise LedgerCorrupt(f'{where}: duplicate reservation id {rid}')
                amt, bad = self._amounts(e.get('amounts'), where)
                if bad:
                    raise LedgerCorrupt('; '.join(bad))
                unstated = sorted(c for c in self.caps if c not in amt)
                if unstated:
                    raise LedgerCorrupt(f'{where}: reservation {rid} does not state the capped counter(s) '
                                        f'{", ".join(unstated)}')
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
                self._check_meaning(where, k, e, L.reserves[rid], amt, tel)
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
            elif k == 'close':
                self._check_close(where, L, e)
                L.closed_by = e
            if 'incidents' in e:  # the incidents a settle/charge record declares it opened must be exactly the derived
                opened = sorted(set(L.incidents) - opened_before)
                if not isinstance(e['incidents'], list) or sorted(e['incidents']) != opened:
                    raise LedgerCorrupt(f'{where}: the record declares incidents {e["incidents"]!r}, the replay '
                                        f'derives {opened!r}')
            L.entries.append(e)
        return L

    def _check_meaning(self, where, kind, e, res, charged, tel):
        """A settlement or reconciliation must mean what it says (OPS01B B3): recompute it from its reservation."""
        rid = e['id']
        if e.get('job') != res.get('job'):
            raise LedgerCorrupt(f'{where}: {kind} of {rid} names job {e.get("job")!r}, its reservation '
                                f'{res.get("job")!r}')
        reserved = res['amounts']
        if kind == 'reconcile':
            if not _same(charged, reserved) or tel != 'missing':
                raise LedgerCorrupt(f'{where}: reconcile of {rid} charged {charged} ({tel}); a reconciliation charges '
                                    f'exactly its reservation {reserved} with telemetry missing')
            return
        actual = e.get('actual')
        if actual is not None and not isinstance(actual, dict):
            raise LedgerCorrupt(f'{where}: settle of {rid}: actual must be an object or null')
        good, bad = self._amounts(actual or {}, where + ' actual')
        if bad:
            raise LedgerCorrupt('; '.join(bad))
        invalid = e.get('invalid')
        if invalid is not None and (not isinstance(invalid, dict) or not invalid):
            raise LedgerCorrupt(f'{where}: settle of {rid}: invalid must be a non-empty object')
        want_charged, want_tel, _g, _i, want_for = self._expected(reserved, good if actual else None, invalid)
        problems = []
        if not _same(charged, want_charged):
            problems.append(f'charged {charged} ≠ {want_charged}')
        if e.get('telemetry') is not None and tel != want_tel:
            problems.append(f'telemetry {tel} ≠ {want_tel}')
        if e.get('chargedReservedFor') is not None and sorted(e['chargedReservedFor'] or []) != want_for:
            problems.append(f'chargedReservedFor {e["chargedReservedFor"]} ≠ {want_for}')
        if problems:
            raise LedgerCorrupt(f'{where}: settle of {rid} does not follow from its reservation {reserved}, actual '
                                f'{actual} and invalid {invalid}: ' + '; '.join(problems))

    def _check_close(self, where, L, e):
        t = self._totals(L)
        problems = []
        if L.open_ids():
            problems.append(f'open reservations {L.open_ids()}')
        if t['incidents']:
            problems.append('open incidents ' + ', '.join(i['id'] for i in t['incidents']))
        over = self._over_caps(t)
        if over:
            problems.append('beyond a cap: ' + '; '.join(over))
        if not _same(e.get('spent') or {}, t['spent']):
            problems.append(f'its spent {e.get("spent")} ≠ the replay {t["spent"]}')
        if problems:
            raise LedgerCorrupt(f'{where}: close {e["id"]} is not a valid terminal state: ' + '; '.join(problems))

    def _over_caps(self, t):
        return [f'{k}: committed {_fmt(t["committed"].get(k, 0))} > cap {_fmt(cap)}' for k, cap in sorted(self.caps.items())
                if t['committed'].get(k, 0) > cap]

    def _opened_by(self, L, e):
        """The incident ids a new record would open (written into the record itself, so the ledger line says so)."""
        return sorted(set(self._replay_records(L.records + [e]).incidents) - set(L.incidents))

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

    def _append(self, L, rec):
        """Append one record (under the lock, after _state) and, for a witnessed ledger, the witness of the new whole
        ledger. A fresh witnessed ledger gets its empty witness before its first record."""
        if L.closed_by is not None:
            raise LedgerClosed(f'the ledger was closed by the terminal gate ({L.closed_by["id"]} at '
                               f'{L.closed_by.get("t")}): no further {rec.get("kind")}')
        line = (json.dumps(rec, sort_keys=True, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
                + '\n').encode('utf-8')
        if L.witnessed and L.witness is None:
            L.witness = _witness_doc(L.data, len(L.records), None, None)
            atomic_write_json(self.witness_path, L.witness)
        fd = os.open(self.path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o644)
        try:
            n = os.write(fd, line)
            if n != len(line):
                raise OSError(f'short append to {self.path}')
            os.fsync(fd)
        finally:
            os.close(fd)
        L.data += line
        L.records = L.records + [rec]
        if L.witnessed:
            w = L.witness or {}
            L.witness = _witness_doc(L.data, len(L.records), rec.get('id'), rec.get('kind'), w.get('catchUps', 0),
                                     w.get('lastCatchUp'))
            atomic_write_json(self.witness_path, L.witness)

    def _lock(self):
        return FileLock(self.lockfile, timeout=LOCK_TIMEOUT)

    # ----- reading (strict, under the lock) -----
    def entries(self):
        with self._lock():
            return self._state().entries

    def totals(self):
        with self._lock():
            return self._totals(self._state())

    def closed(self):
        """The close record of a ledger closed by the terminal gate, else None."""
        with self._lock():
            return self._state().closed_by

    def check(self):
        """(state, detail): ('ok'|'incident'|'corrupt', text) — never raises for a corrupt ledger."""
        try:
            t = self.totals()
        except LedgerCorrupt as e:
            return 'corrupt', e.reason
        if t['incidents']:
            return 'incident', '; '.join(f'{i["id"]} ({i["reason"]}): {i.get("detail") or ""}' for i in t['incidents'])
        return 'ok', ''

    # ----- writing (each under the ledger lock, after a verified full replay) -----
    def reserve(self, job, amounts, owner=None):
        """Reserve `amounts` for `job`; returns (reservation id, totals). Raises BudgetRefused (fail closed; LedgerClosed
        after the gate) and LedgerCorrupt (integrity)."""
        with self._lock():
            L = self._state()
            t = self._totals(L)
            if L.closed_by is not None:
                raise LedgerClosed(f'the ledger was closed by the terminal gate ({L.closed_by["id"]}): no reservation '
                                   f'for {job!r}', t)
            crit = _critical(self.dir)
            if crit:
                raise BudgetRefused(f'unresolved critical state since {crit.get("since")}: no job is admitted until '
                                    f'the owner has investigated ({str(crit.get("why"))[:300]})', t)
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
            self._append(L, {'t': utcnow(), 'kind': 'reserve', 'id': rid, 'job': job, 'amounts': amt,
                             'owner': owner or {}})
            return rid, self._totals(self._replay_records(L.records))

    def _expected(self, reserved, good, invalid):
        """(charged, telemetry, good, invalid, reserved-for) of a settlement: the one rule both a new settlement and the
        replay apply. `good` = the valid reported amounts (None = nothing reported), `invalid` = raw text of the invalid
        or conflicting values. Invalid actuals never create headroom."""
        if invalid:
            good = good or {}
            charged = {k: max(reserved.get(k, 0), good.get(k, 0)) for k in set(reserved) | set(good)}
            return charged, 'malformed', good, invalid, sorted(k for k in reserved if good.get(k, -1) < reserved[k])
        if not good:
            return dict(reserved), 'missing', None, None, sorted(reserved)
        missing = sorted(k for k in reserved if k not in good)
        charged = dict(good)
        for k in missing:
            charged[k] = reserved[k]
        return charged, ('partial' if missing else 'reported'), good, None, missing

    def _settlement(self, res, actual, conflicts=None):
        """(charged, telemetry, reported, invalid, reserved-for) for a settlement of `res` with `actual`. `conflicts`
        maps a counter reported more than once to all its raw values: malformed, charged at least the largest valid one."""
        reserved = res['amounts']
        good, invalid = {}, {}
        if actual is not None and not isinstance(actual, dict):
            invalid['_'] = str(actual)[:200]
            actual = {}
        for k, v in (actual or {}).items():
            n = check_value(k, v, self.counters) if isinstance(k, str) and k in self.allowed else None
            if n is None:
                invalid[str(k)] = str(v)[:200]
            else:
                good[k] = n
        for k, vals in (conflicts or {}).items():
            valid = [n for n in (check_value(k, v, self.counters) if isinstance(k, str) and k in self.allowed else None
                                 for v in vals) if n is not None]
            invalid[str(k)] = ('conflicting values: ' + ', '.join(str(v) for v in vals))[:200]
            good.pop(k, None)
            if valid:
                good[k] = max(valid)
        if not invalid and not good:
            return self._expected(reserved, None, None)
        return self._expected(reserved, good, invalid or None)

    def _incident(self, L, reason, detail, reservation=None, job=None):
        self._append(L, {'t': utcnow(), 'kind': 'incident',
                         'id': stable_id('incident', reason, reservation, utcnow(), os.urandom(4).hex()),
                         'reason': reason, 'reservation': reservation, 'job': job, 'detail': detail})

    def settle(self, rid, actual, outcome, conflicts=None):
        """Close a reservation with the actual amounts (None or {} = no usage reported; `conflicts` = counters reported
        more than once, with all their values). Idempotent for an identical repeat; a conflicting one raises
        BudgetConflict and records an incident. Refused (LedgerClosed) after the terminal gate."""
        with self._lock():
            L = self._state()
            if L.closed_by is not None:
                raise LedgerClosed(f'the ledger was closed by the terminal gate ({L.closed_by["id"]}): no settlement '
                                   f'of {rid!r}')
            res = L.reserves.get(rid)
            if res is None:
                self._incident(L, 'unknown-reservation', f'settlement of an unknown reservation {rid!r} refused', rid)
                raise BudgetConflict(f'no reservation {rid!r} in the ledger')
            charged, tel, good, invalid, reserved_for = self._settlement(res, actual, conflicts)
            e = {'t': utcnow(), 'kind': 'settle', 'id': rid, 'job': res['job'], 'outcome': outcome,
                 'actual': good, 'charged': charged, 'chargedReservedFor': reserved_for, 'telemetry': tel}
            if invalid:
                e['invalid'] = invalid
            prev = L.closed.get(rid)
            if prev is not None:
                if prev.get('outcome') == outcome and _same(prev.get('charged'), charged) and prev.get('telemetry') == tel:
                    return {'already': True, 'entry': prev}
                self._incident(L, 'conflicting-settlement',
                               f'already closed by its {prev["kind"]} (charged {prev.get("charged")}, '
                               f'{prev.get("telemetry")}); a different settlement (charged {charged}, {tel}, {outcome}) '
                               'was refused', rid, res['job'])
                raise BudgetConflict(f'reservation {rid} is already closed with a different settlement')
            opened = self._opened_by(L, e)
            if opened:
                e['incidents'] = opened
            self._append(L, e)
            return e

    def charge(self, reason, amounts, owner=None):
        """An unconditional charge (gate charges, work measured outside a reservation). Always recorded when valid,
        even beyond a cap (an incident then); an invalid one raises BudgetInvalid and is recorded as an incident.
        Refused (LedgerClosed) after the terminal gate."""
        with self._lock():
            L = self._state()
            if L.closed_by is not None:
                raise LedgerClosed(f'the ledger was closed by the terminal gate ({L.closed_by["id"]}): no charge '
                                   f'{reason!r}')
            amt, bad = self._amounts(amounts, f'charge {reason!r}')
            if bad:
                self._incident(L, 'invalid-charge', '; '.join(bad) + f' (raw {str(amounts)[:200]})', job=reason)
                raise BudgetInvalid('; '.join(bad), self._totals(L))
            cid = stable_id('charge', reason, utcnow(), os.urandom(4).hex())
            e = {'t': utcnow(), 'kind': 'charge', 'id': cid, 'reason': reason, 'amounts': amt, 'owner': owner or {}}
            opened = self._opened_by(L, e)
            if opened:
                e['incidents'] = opened
            self._append(L, e)
            return cid

    def acknowledge(self, incident, by, note):
        """The owner's acknowledgement of an open incident: re-enables admission; never changes a total and never lifts
        a cap. Refused (LedgerClosed) after the terminal gate."""
        if not note:
            raise BudgetInvalid('an acknowledgement needs a note')
        with self._lock():
            L = self._state()
            if L.closed_by is not None:
                raise LedgerClosed(f'the ledger was closed by the terminal gate ({L.closed_by["id"]})')
            if incident not in L.incidents:
                raise BudgetInvalid(f'no incident {incident!r}')
            if incident in L.acked:
                return {'already': True}
            e = {'t': utcnow(), 'kind': 'acknowledge', 'id': stable_id('ack', incident, utcnow(), os.urandom(4).hex()),
                 'incident': incident, 'by': by, 'note': note}
            self._append(L, e)
            return e

    def reconcile(self, is_live):
        """Charge every open reservation whose owner is no longer live, in full (interrupted work: telemetry missing).
        A live owner's reservation is never released. Returns the ids."""
        done = []
        with self._lock():
            L = self._state()
            for rid in L.open_ids():
                r = L.reserves[rid]
                if is_live(r.get('owner') or {}):
                    continue
                self._append(L, {'t': utcnow(), 'kind': 'reconcile', 'id': rid, 'job': r['job'],
                                 'outcome': 'interrupted', 'charged': r['amounts'], 'telemetry': 'missing',
                                 'reason': 'unsettled after its owner ended: charged in full'})
                done.append(rid)
        return done

    def gate_close(self, attempt_reservations=(), by='gate'):
        """The terminal gate's budget verdict, decided and recorded under the ledger lock (OPS01B B6).

        Returns {'verdict': 'ok'|'blocked'|'failed', 'detail', 'totals', 'close'}. 'failed': the ledger does not replay
        or lacks (or has not closed) a reservation an attempt recorded. 'blocked': an open reservation, an open incident
        or a capped counter beyond its cap (acknowledged or not). 'ok': the ledger is closed by this call (or was closed
        already with the same totals); afterwards it refuses every mutation."""
        with self._lock():
            try:
                L = self._state()
            except LedgerCorrupt as e:
                return {'verdict': 'failed', 'detail': f'budget ledger integrity: {e.reason}', 'totals': None,
                        'close': None}
            t = self._totals(L)
            crit = _critical(self.dir)
            if crit and L.closed_by is None:  # never closed while the campaign is critical (2.1.1, SD05 review R1)
                return {'verdict': 'blocked', 'detail': f'unresolved critical state since {crit.get("since")}: '
                        f'{crit.get("why")}', 'totals': t, 'close': None}
            if L.closed_by is not None:
                if _same(L.closed_by.get('spent') or {}, t['spent']):
                    return {'verdict': 'ok', 'detail': 'already closed', 'totals': t, 'close': L.closed_by}
                return {'verdict': 'failed', 'detail': 'closed with different totals', 'totals': t, 'close': None}
            lost = sorted(r for r in attempt_reservations if r and r not in L.reserves)
            if lost:
                return {'verdict': 'failed', 'detail': 'attempt reservation(s) missing from the ledger: ' + ', '.join(lost),
                        'totals': t, 'close': None}
            unclosed = sorted(r for r in attempt_reservations if r and r not in L.closed)
            if unclosed:
                return {'verdict': 'failed', 'detail': 'attempt reservation(s) never settled or reconciled: '
                        + ', '.join(unclosed), 'totals': t, 'close': None}
            problems = []
            if t['open']:
                problems.append('open reservation(s) ' + ', '.join(t['open']))
            if t['incidents']:
                problems.append('open incident(s) ' + '; '.join(f'{i["id"]} ({i["reason"]})' for i in t['incidents']))
            over = self._over_caps(t)
            if over:
                problems.append('beyond a hard cap (an acknowledgement never lifts a cap): ' + '; '.join(over))
            if problems:
                return {'verdict': 'blocked', 'detail': '; '.join(problems), 'totals': t, 'close': None}
            e = {'t': utcnow(), 'kind': 'close', 'id': stable_id('close', utcnow(), os.urandom(4).hex()), 'by': by,
                 'spent': t['spent'], 'caps': self.caps, 'records': len(L.records),
                 'acknowledgedIncidents': sorted(i['id'] for i in t['acknowledgedIncidents'])}
            self._append(L, e)
            return {'verdict': 'ok', 'detail': 'closed', 'totals': self._totals(self._replay_records(L.records)),
                    'close': e}
