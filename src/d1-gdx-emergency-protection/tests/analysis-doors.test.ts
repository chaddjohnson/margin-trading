// Pooled rows on a synthetic two-symbol door (book independence, funded / unfunded emergencies, matching, harm,
// window identities) and the door guards (brief §10: data-access gates, bounded parsing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crash, grid, pathOf, whipsaw } from '../../d1-risk-controls/tests/scenarios.ts';
import { fixtureDoorOf } from '../../vg-d1-growth-joint/data.ts';
import type { EvalOptions } from '../../vg-d1-growth-joint/evaluate.ts';
import { resolveDataset } from '../../lib/dataset.ts';
import { loadDatasetSessions } from '../../lib/evaluation.ts';
import { verifyBytePin } from '../../lib/canonicalPrefix.ts';
import { clearFixedBooks, runRow } from '../run.ts';
import { analyzeRow, baseContextOf, matchRow } from '../analysis.ts';
import { rowById } from '../policy.ts';
import { dataRoot, nOriginal, sha256, type Subject } from '../context.ts';
import { guardErrors, isCommitted, isSealed, openDoor } from '../doors.ts';

const flat = (p: number, n = 3) => Array.from({ length: n }, () => p);
const vgtDays = [...whipsaw, flat(89), flat(89), flat(90)];
const door = fixtureDoorOf('d1gep-test', { GDX: pathOf(crash), VGT: pathOf(vgtDays) });
const opts: EvalOptions = { enabled: { 'G:GDX': false, 'G:VGT': false } };
const subject = (): Subject => {
  const n = nOriginal();

  return { id: 'synthetic', cfg: n.cfg, quad: { ...n.quad, d1: { GDX: grid(), VGT: grid() } }, controls: null };
};
const wins = [{ name: 'all', from: null, to: door.to }];

test('the other books are identical in every row; only D1·GDX changes; Σ lots = net; window identity', () => {
  clearFixedBooks();

  const s = subject();
  const base = runRow(door, s, null, opts);

  for (const id of ['E-T0700-NONE', 'E-T0700-STAB-n02', 'E-T0700-OR-n01-r0100', 'E-T1000-NONE']) {
    const r = runRow(door, s, rowById(id).policy, opts);

    assert.deepEqual(r.books.find((b) => b.book === 'D1:VGT'), base.books.find((b) => b.book === 'D1:VGT'));
    assert.equal(r.books.length, base.books.length);

    const rec = analyzeRow(rowById(id), r, baseContextOf(base), wins);
    const sum = rec.lots.reduce((a, l) => a + l.net, 0);
    const sm = rec.summary as { net: number; emergency: { virtualExits: number; fundedExits: number; unfundedExits: number }; restriction: { activations: number; fromFunded: number; fromUnfunded: number } };

    assert.ok(Math.abs(sum - sm.net) < 1e-6);
    assert.ok((rec.windows[0] as { identityError: number }).identityError < 1e-6);
    assert.equal(sm.emergency.fundedExits + sm.emergency.unfundedExits, sm.emergency.virtualExits);
    assert.equal(sm.restriction.fromFunded + sm.restriction.fromUnfunded, sm.restriction.activations);
  }
});

test('matching: the baseline matches itself; restricted rows show prevented entries from the refusal log; harm sums', () => {
  clearFixedBooks();

  const s = subject();
  const base = runRow(door, s, null, opts);
  const ctx = baseContextOf(base);
  const self = matchRow(ctx, base);

  assert.ok(self.funded.every((f) => f.cls === 'identical'));
  assert.equal(self.harm.harmedOrEliminated, 0);
  assert.equal(self.rowOnly.length, 0);

  const st = runRow(door, s, rowById('E-T0700-STAB-n02').policy, opts);
  const m = matchRow(ctx, st);

  assert.ok(m.virtual.some((v) => v.cls === 'prevented by new restriction'));
  assert.ok(!m.virtual.some((v) => v.cls === 'ambiguous'));
  // harm = Σ paired harm + Σ eliminated winners' baseline net; eliminated winners counted at their full net
  const winners = m.funded.filter((f) => f.baseNet > 0.01);
  const paired = winners.filter((f) => f.rowNet !== null && f.harm! > 0.01).reduce((a, f) => a + f.harm!, 0);
  const elim = winners.filter((f) => f.rowNet === null && f.cls !== 'ambiguous');

  assert.ok(Math.abs(m.harm.harmDollars - paired - elim.reduce((a, f) => a + f.baseNet, 0)) < 1e-9);
  for (const f of elim) assert.equal(f.harm, f.baseNet);
  assert.equal(m.harm.changedTrades + m.harm.identicalTrades, m.funded.length);
});

test('door guards: validation and final doors are refused before any data read; unauthorized ends are refused', async () => {
  assert.ok(guardErrors('VAL').length > 0, 'VAL must be refused without the sealed, committed freeze and authorization');
  assert.ok(guardErrors('FINAL').length > 0);
  assert.deepEqual(guardErrors('DEV'), []);
  await assert.rejects(openDoor('VAL', 'test (must be refused)', { log: false }), /door VAL refused/);
  await assert.rejects(openDoor('FINAL', 'test (must be refused)', { log: false }), /door FINAL refused/);
  // the formal development stage refuses an end after 2024-12-31 before a byte is read (the file is not even needed)
  await assert.rejects(
    loadDatasetSessions({ dataset: resolveDataset('GDX', 'all', dataRoot), startDate: '2016-01-04', endDate: '2025-01-02', access: 'development' }),
    /2024-12-31/
  );
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'd1gep-'));

  try {
    const f = path.join(tmp, 'x.json');

    fs.writeFileSync(f, '{}');
    assert.equal(isSealed(f), false);
    fs.chmodSync(f, 0o444);
    assert.equal(isSealed(f), true);
    assert.equal(isCommitted(f), false);
  } finally {
    fs.chmodSync(tmp, 0o755);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('bounded parsing: a pinned prefix of a longer file is the shorter file exactly; a tampered prefix fails closed', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'd1gep-'));

  try {
    const row = (iso: string, p: number) => `"${iso}",${p},${p},${p},${p},100\n`;
    const day = (d: string, p: number) => [14, 15, 16, 17, 18, 19, 20].map((h) => row(`${d}T${h}:31:00Z`, p + h / 100)).join('');
    const short = day('2021-03-01', 10) + day('2021-03-02', 11);
    const long = short + day('2021-03-03', 99) + day('2021-03-04', 1);
    const a = path.join(tmp, 'short.csv');
    const b = path.join(tmp, 'long.csv');

    fs.writeFileSync(a, short);
    fs.writeFileSync(b, long);

    const pin = { bytes: Buffer.byteLength(short), sha256: sha256(short) };
    const fromShort = await loadDatasetSessions({ dataset: resolveDataset('SYN', a), warmupSessions: 0 });
    const fromLong = await loadDatasetSessions({ dataset: resolveDataset('SYN', b), warmupSessions: 0, pin });

    assert.deepEqual(fromLong.history, fromShort.history);
    assert.equal(fromLong.history.at(-1)!.date, '2021-03-02');
    fs.writeFileSync(b, long.replace('10.14', '10.15'));
    assert.throws(() => verifyBytePin(b, pin), /hash/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
