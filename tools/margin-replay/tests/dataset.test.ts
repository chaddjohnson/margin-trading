// margin-replay: dataset validation (row schema, byte-prefix, overlap, session coverage, completeness, overnight rows) and
// the published-dataset check (tamper, extra and missing files) on small synthetic minute files.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { check, DatasetError, MANIFEST_KIND, rowProblems, validateSymbol } from '../dataset.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'margin-replay-dataset-test-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
let caseNo = 0;

// One December (EST, UTC−5) session: a row per regular minute 09:30–15:59 ET up to `untilMinute`, plus the 16:00 closing
// print when the session is complete; `close` lets a test revise one bar.
const session = (date: string, o: { untilMinute?: number; price?: number; overnight?: boolean } = {}) => {
  const p = o.price ?? 50;
  const last = o.untilMinute ?? 16 * 60;
  const rows: string[] = [];
  const row = (minuteEt: number, price: number) => {
    const t = new Date(Date.parse(`${date}T00:00:00Z`) + (minuteEt + 5 * 60) * 60_000).toISOString().replace('.000Z', 'Z');

    return `"${t}",${price},${price + 0.02},${price - 0.02},${price},100`;
  };

  for (let m = 9 * 60 + 30; m < Math.min(last, 16 * 60); m++) rows.push(row(m, p + ((m % 7) - 3) * 0.01));
  if (last >= 16 * 60) rows.push(row(16 * 60, p));
  if (o.overnight) rows.push(row(21 * 60 + 5, p)); // 21:05 ET, the overnight session

  return rows;
};

const fixture = (parts: { base: string[]; appended: string[]; download: string[] }) => {
  const dir = path.join(tmp, `case-${++caseNo}`);
  const dataDir = path.join(dir, 'data');
  const file = path.join(dataDir, 'XYZ', 'data.csv');
  const baseText = `${parts.base.join('\n')}\n`;

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, baseText + (parts.appended.length ? `${parts.appended.join('\n')}\n` : ''));
  fs.writeFileSync(path.join(dir, 'download.csv'), `${parts.download.join('\n')}\n`);
  return {
    dataDir,
    download: path.join(dir, 'download.csv'),
    base: { bytes: Buffer.byteLength(baseText), sha256: sha(baseText), latestCompleteSession: '2026-12-02' }
  };
};

const base = [...session('2026-12-01'), ...session('2026-12-02')];
const d3 = session('2026-12-03');
const d4 = session('2026-12-04');

test('row schema: a canonical minute row passes; malformed rows are named', () => {
  assert.deepEqual(rowProblems('"2026-12-04T14:30:00Z",50,50.02,49.98,50.01,100'), []);
  assert.deepEqual(rowProblems('"2026-12-04T14:30:00Z",50,50.02,49.98,50.01'), ['5 fields']);
  assert.ok(rowProblems('"2026-12-04 14:30",50,50.02,49.98,50.01,100').some((p) => p.startsWith('timestamp')));
  assert.ok(rowProblems('"2026-12-04T14:30:00Z",50,49,49.98,50.01,100').includes('high/low inconsistent with open/close'));
  assert.ok(rowProblems('"2026-12-04T14:30:00Z",0,50.02,0,50.01,100').includes('non-positive price'));
  assert.ok(rowProblems('"2026-12-04T14:30:00Z",50,50.02,49.98,50.01,1.5').some((p) => p.startsWith('volume')));
  assert.deepEqual(rowProblems('"2026-12-04T14:30:00Z",x,50.02,49.98,50.01,100'), ['non-numeric field']);
});

test('a clean append of two complete sessions validates', async () => {
  const f = fixture({ base, appended: [...d3, ...d4], download: [...session('2026-12-02'), ...d3, ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.deepEqual(v.errors, []);
  assert.equal(v.basePrefix.isBytePrefix, true);
  assert.equal(v.appended.rows, 2 * 391);
  assert.equal(v.overlap.downloadRowsInOverlap, 391);
  assert.equal(v.overlap.downloadRowsDifferent, 0);
  assert.equal(v.latestCompleteSession, '2026-12-04');
  assert.deepEqual(v.sessions.map((s) => [s.date, s.regularBars, s.closingPrint]), [
    ['2026-12-02', 390, true],
    ['2026-12-03', 390, true],
    ['2026-12-04', 390, true]
  ]);
  assert.ok(v.anomalies.some((a) => /only 2 earlier full sessions/.test(a)));
});

test('a missing session fails', async () => {
  const f = fixture({ base, appended: d4, download: [...session('2026-12-02'), ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.ok(v.errors.some((e) => /2026-12-03: an NYSE session with no regular-session bars/.test(e)));
});

test('an incomplete last session fails (the through date is not complete)', async () => {
  const f = fixture({ base, appended: [...d3, ...session('2026-12-04', { untilMinute: 12 * 60 })], download: [...session('2026-12-02'), ...d3] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.equal(v.latestCompleteSession, '2026-12-03');
  assert.ok(v.errors.some((e) => /latest complete session is 2026-12-03, not --through 2026-12-04/.test(e)));
});

test('a revised bar in the overlap fails; an overlap row absent from the download is only reported', async () => {
  const revised = session('2026-12-02');

  revised[100] = revised[100]!.replace(/,100$/, ',101');
  const f = fixture({ base, appended: [...d3, ...d4], download: [...revised, ...d3, ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.equal(v.overlap.downloadRowsDifferent, 1);
  assert.ok(v.errors.some((e) => /differ from/.test(e)));

  const short = session('2026-12-02').filter((_, i) => i !== 50);
  const g = fixture({ base, appended: [...d3, ...d4], download: [...short, ...d3, ...d4] });
  const w = await validateSymbol(g.dataDir, 'XYZ', g.base, g.download, '2026-12-04');

  assert.deepEqual(w.errors, []);
  assert.equal(w.overlap.canonicalRowsMissingInDownload.length, 1);
  assert.ok(w.anomalies.some((a) => /absent from the new download/.test(a)));
});

test('a changed base (not a byte prefix) and a download without overlap fail', async () => {
  const f = fixture({ base, appended: [...d3, ...d4], download: [...d3, ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', { ...f.base, sha256: sha('another base') }, f.download, '2026-12-04');

  assert.equal(v.basePrefix.isBytePrefix, false);
  assert.ok(v.errors.some((e) => /not a byte prefix/.test(e)));
  assert.ok(v.errors.some((e) => /does not overlap/.test(e)));
});

test('rows beyond --through and malformed appended rows fail', async () => {
  const f = fixture({ base, appended: [...d3, ...d4, '"2026-12-07T14:30:00Z",50,50.02,49.98,50.01,-3'], download: [...session('2026-12-02'), ...d3, ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.ok(v.errors.some((e) => /dated after --through/.test(e)));
  assert.ok(v.errors.some((e) => /appended row .*volume/.test(e)));
});

test('overnight-session rows are stored and reported, not fatal', async () => {
  const d3n = session('2026-12-03', { overnight: true });
  const f = fixture({ base, appended: [...d3n, ...d4], download: [...session('2026-12-02'), ...d3n, ...d4] });
  const v = await validateSymbol(f.dataDir, 'XYZ', f.base, f.download, '2026-12-04');

  assert.deepEqual(v.errors, []);
  assert.equal(v.outsideStoredHours.appended, 1);
  assert.deepEqual(v.outsideStoredHours.byDate, { '2026-12-03': 1 });
  assert.ok(v.anomalies.some((a) => /outside 04:00–20:00 ET/.test(a)));
});

test('check: a published dataset must match its manifest exactly', () => {
  const dir = path.join(tmp, 'published');
  const files: Record<string, string> = {};

  for (const s of ['VGT', 'GDX']) {
    const rel = `data/${s}/data.csv`;
    const text = `${session('2026-12-01').join('\n')}\n`;

    fs.mkdirSync(path.join(dir, 'data', s), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
    files[rel] = sha(text);
  }
  const manifest = {
    kind: MANIFEST_KIND,
    schema: 1,
    id: 'test',
    files,
    symbols: { VGT: { file: 'data/VGT/data.csv', sha256: files['data/VGT/data.csv'] }, GDX: { file: 'data/GDX/data.csv', sha256: files['data/GDX/data.csv'] } }
  };

  fs.writeFileSync(path.join(dir, 'MANIFEST.json'), JSON.stringify(manifest));
  assert.equal(check(dir).id, 'test');

  // tamper: one byte of one file
  const vgt = path.join(dir, 'data/VGT/data.csv');
  const original = fs.readFileSync(vgt);

  fs.writeFileSync(vgt, Buffer.concat([original.subarray(0, -2), Buffer.from('1\n')]));
  assert.throws(() => check(dir), /does not match its manifest sha256/);
  fs.writeFileSync(vgt, original);
  assert.equal(check(dir).id, 'test');

  // an extra file, then a missing one
  fs.writeFileSync(path.join(dir, 'data', 'extra.txt'), 'x');
  assert.throws(() => check(dir), /files differ from the manifest/);
  fs.rmSync(path.join(dir, 'data', 'extra.txt'));
  fs.rmSync(path.join(dir, 'data/GDX/data.csv'));
  assert.throws(() => check(dir), DatasetError);
  assert.throws(() => check(path.join(tmp, 'nowhere')), /not a published replay dataset/);
});
