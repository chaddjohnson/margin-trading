// MSD1 SD01 — bounded door reader tests (synthetic files only; no market data is read).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test \
//     tools/multi-security-d1-pool/sd01/tests/doors.test.ts
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { DEV_END, expectedSessions, openDoor, summarize, type DoorSpec } from '../extract.ts';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sd01-doors-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));

// Two New York sessions (EST, UTC−5): 2016-01-04 and 2016-01-05, three regular bars each and a closing print.
const good = [
  '"2016-01-04T14:30:00Z",100,101,99,100.5,1000',
  '"2016-01-04T14:31:00Z",100.5,102,100,101,2000',
  '"2016-01-04T20:59:00Z",101,101,100,100,500',
  '"2016-01-04T21:00:00Z",100.2,100.2,100.2,100.2,9000',
  '"2016-01-05T14:30:00Z",99,99,98,98.5,1000',
  '"2016-01-05T15:00:00Z",98.5,99.5,98,99,1000',
  '"2016-01-05T20:59:00Z",99,99,99,99,0',
  ''
].join('\n');
// Bytes after the pin: a row that the CSV loader would refuse (and a post-boundary date) — reading it would throw.
const poison = '"2025-01-02T14:30:00Z",NOT_A_NUMBER,1,1,1,1\n';
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');

const make = (name: string, doorBody: string, canonicalBody: string, over: Partial<DoorSpec> = {}): DoorSpec => {
  fs.writeFileSync(path.join(dir, `${name}-door.csv`), doorBody);
  fs.writeFileSync(path.join(dir, `${name}-canon.csv`), canonicalBody);
  return {
    symbol: 'TEST',
    doorFile: `${name}-door.csv`,
    bytes: Buffer.byteLength(good),
    sha256: sha(good),
    lastRowUtc: '2016-01-05T20:59:00Z',
    canonicalFile: `${name}-canon.csv`,
    devSplits: [],
    ...over
  };
};

test('a door is read through its pin only: poisoned bytes after the pin in the canonical file are never parsed', async () => {
  const door = make('ok', good, good + poison);
  const log = path.join(dir, 'doors.jsonl');
  const opened = await openDoor(door, { root: dir, log });
  assert.equal(opened.sessions.length, 2);
  assert.equal(opened.lineage, true);
  assert.deepEqual(opened.sessions.map((s) => s.date), ['2016-01-04', '2016-01-05']);
  assert.equal(opened.sessions[0]!.closingPrint, 100.2);
  assert.equal(opened.sessions[0]!.close, 100.2);
  assert.equal(opened.sessions[1]!.close, 99); // no closing print: the last regular bar's close
  const entry = JSON.parse(fs.readFileSync(log, 'utf8').trim());
  assert.equal(entry.lastRowNewYorkDate, '2016-01-05');
});

test('a door file with extra bytes, a changed byte or a wrong hash is refused before parsing', async () => {
  await assert.rejects(openDoor(make('long', good + poison, good + poison), { root: dir }), /bytes, pinned/);
  const altered = good.replace('100.5,1000', '100.6,1000');
  await assert.rejects(openDoor(make('alt', altered, altered), { root: dir }), /sha256/);
});

test('lineage: a canonical file whose prefix differs from the door is refused', async () => {
  const altered = good.replace('98.5,1000', '98.6,1000');
  await assert.rejects(openDoor(make('lin', good, altered + poison), { root: dir }), /lineage/);
});

test('COPX, FULL doors and ends after the development end are refused before any read', async () => {
  await assert.rejects(openDoor(make('copx', good, good, { symbol: 'COPX' }), { root: dir }), /excluded/);
  const full = make('full', good, good);
  await assert.rejects(openDoor({ ...full, doorFile: 'X-FULL.csv' }, { root: dir }), /FULL/);
  await assert.rejects(openDoor(make('late', good, good), { root: dir, devEnd: '2025-01-02' }), /after the development end/);
  assert.equal(DEV_END, '2024-12-31');
});

test('a pinned last row that differs from the file is refused', async () => {
  await assert.rejects(openDoor(make('lr', good, good, { lastRowUtc: '2016-01-05T21:00:00Z' }), { root: dir }), /last row/);
});

test('summarize: turnover, near-open windows, missing sessions against the NYSE calendar, causal split factor', async () => {
  const opened = await openDoor(make('sum', good, good), { root: dir });
  const splits = [{ symbol: 'TEST', effectiveDate: '2016-01-05', ratio: 2, source: 'synthetic test split' }];
  const { csv, facts } = summarize(opened, splits, '2016-01-07');
  const lines = csv.trim().split('\n');
  const head = lines[0]!.split(',');
  const r0 = Object.fromEntries(lines[1]!.split(',').map((v, i) => [head[i], v]));
  const r1 = Object.fromEntries(lines[2]!.split(',').map((v, i) => [head[i], v]));
  // bar dollars: OHLC4 × volume on raw values; the closing-print minute is excluded
  const dv0 = ((100 + 101 + 99 + 100.5) / 4) * 1000 + ((100.5 + 102 + 100 + 101) / 4) * 2000 + ((101 + 101 + 100 + 100) / 4) * 500;
  assert.equal(Number(r0.dollar_volume), dv0);
  assert.equal(Number(r0.dv30), ((100 + 101 + 99 + 100.5) / 4) * 1000 + ((100.5 + 102 + 100 + 101) / 4) * 2000);
  assert.equal(Number(r0.split_factor), 1); // before the split
  assert.equal(Number(r1.split_factor), 2); // from the effective date on (raw prices stay raw in the file)
  assert.equal(Number(r1.zero_volume_bars), 1);
  assert.equal(Number(r1.closing_print), 0);
  assert.deepEqual(facts.missingSessions, ['2016-01-06', '2016-01-07']);
  assert.equal(facts.sessionsOnClosedDays.length, 0);
});

test('the NYSE calendar: 2,264 expected sessions 2016-01-04 → 2024-12-31; holidays excluded', () => {
  const e = expectedSessions('2016-01-04', '2024-12-31');
  assert.equal(e.length, 2264);
  assert.ok(!e.includes('2020-11-26')); // Thanksgiving
  assert.ok(!e.includes('2018-12-05')); // national day of mourning
  assert.ok(e.includes('2020-03-16'));
});
