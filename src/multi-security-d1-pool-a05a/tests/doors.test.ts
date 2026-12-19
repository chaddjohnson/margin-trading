// MSD1-A05A doors on SYNTHETIC minute files in a temporary root (no market data is read): the production control flow
// (admitDoor → openPinnedPoolDoor → pool door → own door log) with a synthetic pin source; prefix invariance; wrong,
// truncated, tampered and later inputs; refused door names; the real SD03 pins checked as declarations only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { after, test } from 'node:test';
import { writeMinuteFixture } from '../../minute-optimizer/fixtures.ts';
import type { PinnedDoorSpec } from '../../d1-pools/door.ts';
import { doorSpecOf } from '../../multi-security-d1-pool-sd03/doors.ts';
import { CANON, DOOR_END } from '../context.ts';
import { DOOR_NAMES, type DoorName, type DoorSource, DoorError, admitDoor, openA05aDoor, releaseDoors } from '../doors.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-doors-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const syms = ['GDX', 'XME'];
const SESSIONS = 80;
const ENDS: Record<DoorName, number> = { D19: 30, D21: 50, D23: 65, D24: 80 };

const setup = async (dir: string) => {
  const files: Record<string, string> = {};
  let dates: string[] = [];

  for (const [i, s] of syms.entries()) {
    const f = await writeMinuteFixture(path.join(dir, 'data', s), {
      seed: 7 + i,
      start: '2016-01-04',
      sessions: SESSIONS,
      singleMinuteProbability: 0,
      noTradeAfterDecisionProbability: 0
    });

    files[s] = f.file;
  }
  // the session dates are the fixture's weekdays
  for (let t = Date.parse('2016-01-04'); dates.length < SESSIONS; t += 86_400_000) {
    const d = new Date(t);

    if (d.getUTCDay() % 6) dates.push(d.toISOString().slice(0, 10));
  }

  const ledger = path.join(dir, 'splits.json');

  fs.writeFileSync(ledger, JSON.stringify({ schemaVersion: 1, splits: [] }));

  const end = Object.fromEntries(DOOR_NAMES.map((d) => [d, dates[ENDS[d] - 1]!])) as Record<DoorName, string>;
  const capOf = (last: string) => `${new Date(Date.parse(last) + 86_400_000).toISOString().slice(0, 10)}T05:00:00Z`;
  const compute = (s: string, d: DoorName): PinnedDoorSpec => {
    const buf = fs.readFileSync(files[s]!);
    const lines = buf.toString('utf8').split('\n');
    const cap = capOf(end[d]);
    let bytes = 0;
    let last = '';

    for (const l of lines) {
      if (!l) continue;

      const t = l.slice(0, l.indexOf(',')).replaceAll('"', '');

      if (t >= cap) break;
      bytes += Buffer.byteLength(l) + 1;
      last = t;
    }
    return {
      name: `${s}-${d}`,
      first: '2016-01-04',
      last: end[d],
      capUtc: cap,
      symbols: [{ symbol: s, file: files[s]!, bytes, sha256: sha(buf.subarray(0, bytes)), lastRowUtc: last, sessions: ENDS[d], splits: [] }],
      splitsLedger: { file: ledger, sha256: sha(fs.readFileSync(ledger)) },
      cacheDir: path.join(dir, 'cache')
    };
  };
  // the pins are frozen once, from the original files (as SD03's DOOR_PINS.json is)
  const frozen = new Map(syms.flatMap((s) => DOOR_NAMES.map((d) => [`${s}|${d}`, compute(s, d)] as const)));
  const specOf = (s: string, d: DoorName): PinnedDoorSpec => structuredClone(frozen.get(`${s}|${d}`)!);
  const src: DoorSource = {
    label: 'synthetic',
    root: dir,
    specOf,
    end,
    cacheDir: path.join(dir, 'cache'),
    requireCached: false,
    log: path.join(dir, 'doors.jsonl')
  };

  return { src, files, end, specOf };
};

test('synthetic doors open through the production flow; each shorter door is a prefix of the longer (prefix invariance)', async () => {
  const { src, end } = await setup(path.join(tmp, 'ok'));
  const opened = [];

  for (const d of DOOR_NAMES) opened.push(await openA05aDoor(src, d, syms, 'test'));
  for (const [k, o] of opened.entries()) {
    assert.equal(o.door.to, end[DOOR_NAMES[k]!]);
    assert.equal(o.door.dates.length, ENDS[DOOR_NAMES[k]!]);
  }
  for (let k = 1; k < opened.length; k++)
    for (const s of syms) {
      const a: unknown[] = opened[k - 1]!.door.sym[s]!.history;
      const b = opened[k]!.door.sym[s]!.history.slice(0, a.length);

      assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), `${DOOR_NAMES[k - 1]} ⊂ ${DOOR_NAMES[k]} ${s}`);
    }
  assert.equal(new Set(opened.map((o) => o.pin)).size, 4, 'distinct door pins');
  assert.equal(fs.readFileSync(src.log!, 'utf8').trim().split('\n').length, 4, 'every opening logged');
  releaseDoors();
});

test('wrong, truncated, tampered, later and foreign inputs are refused', async () => {
  const dir = path.join(tmp, 'bad');
  const { src, files, specOf } = await setup(dir);
  const fresh = (k: string): DoorSource => ({ ...src, cacheDir: path.join(dir, `cache-${k}`), log: null });
  const orig = fs.readFileSync(files.GDX!);

  // wrong: one byte inside the pinned prefix changed (the source no longer matches its pin)
  fs.writeFileSync(files.GDX!, Buffer.concat([orig.subarray(0, 100), Buffer.from('9'), orig.subarray(101)]));
  await assert.rejects(openA05aDoor(fresh('w'), 'D19', syms, 't'), /differ from the pin/);
  // truncated: the source is shorter than the pinned prefix
  fs.writeFileSync(files.GDX!, orig.subarray(0, 1000));
  await assert.rejects(openA05aDoor(fresh('t'), 'D19', syms, 't'), /shorter than the pinned prefix/);
  fs.writeFileSync(files.GDX!, orig);
  // a cached prefix file that was cut and then tampered with or truncated
  const c = fresh('c');

  releaseDoors();
  await openA05aDoor(c, 'D19', syms, 't');
  releaseDoors();

  const cached = fs.readdirSync(path.join(c.cacheDir, 'doors')).find((f) => f.startsWith('GDX-'))!;
  const cf = path.join(c.cacheDir, 'doors', cached);

  fs.chmodSync(cf, 0o644);
  fs.truncateSync(cf, 500);
  await assert.rejects(openA05aDoor(c, 'D19', syms, 't'), /bytes, pinned/);
  // later: a spec reaching past 2024-12-31 is refused before any byte is read (its file does not even exist)
  const later: DoorSource = {
    ...fresh('l'),
    end: { ...src.end, D24: '2025-01-02' },
    specOf: (s, d) => ({ ...specOf(s, d), last: '2025-01-02', capUtc: '2025-01-03T05:00:00Z', symbols: [{ ...specOf(s, d).symbols[0]!, file: '/nonexistent' }] })
  };

  assert.throws(() => admitDoor(later, 'D24', syms), DoorError);
  const capLate: DoorSource = { ...fresh('cl'), specOf: (s, d) => ({ ...specOf(s, d), capUtc: '2025-01-02T05:00:00Z' }) };

  assert.throws(() => admitDoor(capLate, 'D19', syms), /past 2024-12-31/);
  // names: FULL, D25, validation; books out of order or foreign
  for (const d of ['FULL', 'D25', 'V25', 'd19', '']) assert.throws(() => admitDoor(src, d, syms), DoorError, d);
  assert.throws(() => admitDoor(src, 'D19', ['XME', 'GDX']), /canonical order/);
  assert.throws(() => admitDoor(src, 'D19', ['GDX', 'COPX']), /canonical/);
  // the production source never cuts into another study's cache: a missing verified prefix file is refused
  assert.throws(() => admitDoor({ ...fresh('rc'), requireCached: true }, 'D19', syms), /prefix file .* is missing/);
  // a spec whose end is not its door's
  assert.throws(() => admitDoor({ ...src, specOf: (s, d) => ({ ...specOf(s, d), last: src.end.D21 }) }, 'D19', syms), /spec ends/);
});

test('the real SD03 pins (declarations only, no market data): door ends, caps and monotone byte prefixes', () => {
  for (const s of CANON) {
    let prev = { bytes: 0, sessions: 0, last: '' };
    let file = '';

    for (const d of DOOR_NAMES) {
      const spec = doorSpecOf(s, d);
      const p = spec.symbols[0]!;

      assert.equal(spec.last, DOOR_END[d], `${s} ${d}`);
      assert.ok(spec.last <= '2024-12-31' && spec.capUtc <= '2025-01-01T05:00:00Z' && p.lastRowUtc < spec.capUtc);
      if (file) assert.equal(p.file, file, `${s}: one canonical file across the doors`);
      file = p.file;
      assert.ok(p.bytes > prev.bytes && p.sessions > prev.sessions && p.lastRowUtc > prev.last, `${s} ${d} extends the previous door`);
      prev = { bytes: p.bytes, sessions: p.sessions, last: p.lastRowUtc };
    }
  }
});
