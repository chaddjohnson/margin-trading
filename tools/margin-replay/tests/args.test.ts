// margin-replay: the command line (variant selection, end dates, options) and the NYSE session helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXIT, ReplayError, parseArgs, sessionOnOrBefore } from '../args.ts';
import { defaultThrough, isSession, sessionsBetween } from '../calendar.ts';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    assert.ok(e instanceof ReplayError, String(e));
    return e.code;
  }
  return 'no error';
};

test('a variant must be named, and only N/emergency and N/original are accepted', () => {
  assert.equal(parseArgs(['N/emergency']).variant, 'N/emergency');
  assert.equal(parseArgs(['N/original']).variant, 'N/original');
  assert.equal(code(() => parseArgs([])), EXIT.usage);
  for (const bad of ['New L0', 'n/emergency', 'N/RA1', 'N/emergency2', 'emergency'])
    assert.equal(code(() => parseArgs([bad])), EXIT.usage, bad);
  assert.equal(code(() => parseArgs(['N/original', 'N/emergency'])), EXIT.usage);
});

test('options: --to is a real calendar date, --out and --no-out exclude each other, unknown options are refused', () => {
  const a = parseArgs(['N/original', '--to', '2026-12-16', '--out', '/x']);

  assert.deepEqual([a.to, a.out, a.writeOutputs], ['2026-12-16', '/x', true]);
  assert.equal(parseArgs(['N/original', '--no-out']).writeOutputs, false);
  assert.equal(parseArgs(['N/original']).to, null);
  for (const bad of [['--to', '2026-13-01'], ['--to', '2026-02-30'], ['--to', '16-12-2026'], ['--to'], ['--out', '/x', '--no-out'], ['--from', '2020-01-01'], ['--fast']])
    assert.equal(code(() => parseArgs(['N/original', ...bad])), EXIT.usage, bad.join(' '));
  assert.equal(code(() => parseArgs(['--help'])), EXIT.ok);
});

test('the dataset manifest comes from --manifest or the wrapper environment', () => {
  assert.equal(parseArgs(['N/original'], { MARGIN_REPLAY_DATASET_MANIFEST: '/m.json' }).manifest, '/m.json');
  assert.equal(parseArgs(['N/original', '--manifest', '/n.json'], { MARGIN_REPLAY_DATASET_MANIFEST: '/m.json' }).manifest, '/n.json');
  assert.equal(parseArgs(['N/original']).manifest, null);
});

test('an inclusive end date without a session means the last session before it', () => {
  assert.equal(sessionOnOrBefore('2026-12-16'), '2026-12-16'); // Wednesday
  assert.equal(sessionOnOrBefore('2026-12-13'), '2026-12-11'); // Sunday → Friday
  assert.equal(sessionOnOrBefore('2026-12-25'), '2026-12-24'); // Christmas → the early-close session before it
  assert.equal(sessionOnOrBefore('2026-11-26'), '2026-11-25'); // Thanksgiving
  assert.equal(sessionOnOrBefore('2016-01-04'), '2016-01-04');
  for (const outside of ['2027-01-05', '2016-01-03'])
    assert.equal(code(() => sessionOnOrBefore(outside)), EXIT.usage, outside); // beyond / before the calendar's coverage
});

test('NYSE sessions of December 2026 and the latest final session', () => {
  assert.deepEqual(sessionsBetween('2026-12-01', '2026-12-16'), [
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-07',
    '2026-12-08',
    '2026-12-09',
    '2026-12-10',
    '2026-12-11',
    '2026-12-14',
    '2026-12-15',
    '2026-12-16'
  ]);
  assert.equal(isSession('2026-12-25'), false);
  assert.equal(isSession('2026-12-24'), true);
  // a session's rows are final after 20:20 ET (extended hours end at 20:00; 15-minute recent-SIP delay)
  assert.equal(defaultThrough(new Date('2026-12-17T15:10:00Z')), '2026-12-16'); // Thu 10:10 ET
  assert.equal(defaultThrough(new Date('2026-12-17T01:10:00Z')), '2026-12-15'); // Wed 20:10 ET
  assert.equal(defaultThrough(new Date('2026-12-17T01:25:00Z')), '2026-12-16'); // Wed 20:25 ET
  assert.equal(defaultThrough(new Date('2026-12-13T18:00:00Z')), '2026-12-11'); // Sunday
  assert.equal(defaultThrough(new Date('2026-11-27T15:00:00Z')), '2026-11-25'); // the Friday after Thanksgiving, mid-session
  assert.throws(() => isSession('2027-01-04'), /calendar coverage/);
});
