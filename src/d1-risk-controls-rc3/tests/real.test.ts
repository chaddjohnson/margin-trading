// RC 3 on the DEVELOPMENT door D24 (Priority 3's verified byte prefixes through 2024-12-31; no validation or later data):
//   - N/original and New L0 through the RC 3 runner equal their sealed D24 targets to the cent and RC 2's complete pooled
//     result (books, funding, lots, marks, drawdowns) and record, identity and key byte for byte;
//   - 24 random configurations of the existing D1 + RC 1/RC 2 space (Study 8's D1 box, families A–D, the gate, both
//     activations) give byte-identical pooled results on both runners;
//   - the RC 3 book itself (forced, with RC 1/RC 2 controls only) equals RC 2's book on the real D1 books.
// Skipped when the door files are absent (a data-less worktree).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { doorFile } from '../../vg-d1-growth-joint/context.ts';
import { type Door, openPrefixDoor } from '../../vg-d1-growth-joint/data.ts';
import type { D1Grid } from '../../vg-d1-growth-joint/books.ts';
import { d1Box } from '../../vg-d1-growth-joint/space.ts';
import { runD1BookRc2 } from '../../d1-risk-controls-rc2/book.ts';
import type { D1RiskControls2, RiskConfig2 } from '../../d1-risk-controls-rc2/config.ts';
import { evaluateWithControls2, runWithControls2 } from '../../d1-risk-controls-rc2/run.ts';
import { benchmarks, evalOptions } from '../../d1-downside-protection/subjects.ts';
import { d24Targets } from '../../d1-downside-protection/context.ts';
import { runD1BookRc3 } from '../book.ts';
import { evaluateWithControls3, runWithControls3 } from '../run.ts';

const present = fs.existsSync(doorFile('D24', 'GDX')) && fs.existsSync(doorFile('D24', 'VGT'));
const r2 = (x: number) => Math.round(x * 100) / 100;
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const behaviour = (b: unknown) => {
  const { rc: _rc, key: _key, ...rest } = b as { rc: unknown; key: unknown };

  return rest;
};

describe('RC 3 on D24 (development only)', { skip: !present && 'the D24 door files are absent' }, () => {
  let door: Door;

  it('opens D24', async () => {
    door = await openPrefixDoor('D24', 'd1-risk-controls-rc3 tests (development)', true);
    assert.equal(door.dates.at(-1), '2024-12-31');
  });

  it('N/original and New L0: sealed D24 targets to the cent; RC 3 runner = RC 2 runner byte for byte', () => {
    for (const [key, b] of Object.entries(benchmarks())) {
      const x3 = runWithControls3(door, b.subject.quad, b.subject.controls, evalOptions, true, true, { cache: false });
      const x2 = runWithControls2(door, b.subject.quad, b.subject.controls, evalOptions, true, true, { cache: false });
      const t = d24Targets[key as keyof typeof d24Targets];

      assert.deepEqual(x3, x2);
      assert.equal(r2(x3.result.net), t.net);
      assert.equal(r2(x3.result.dd.max), t.dd);
      assert.equal(x3.result.lots.length, t.lots);

      const e3 = evaluateWithControls3(door, b.subject.quad, b.subject.controls, evalOptions);
      const e2 = evaluateWithControls2(door, b.subject.quad, b.subject.controls, evalOptions);

      assert.deepEqual(e3, e2);
      assert.equal(e3.risk.id, t.id);
    }
  });

  it('24 random existing-space configurations: identical pooled results; the forced RC 3 book equals RC 2’s on the real books', () => {
    const r = rng(2026);
    const nOrig = benchmarks()['N/original'].subject;

    for (let i = 0; i < 24; i++) {
      const d1 = {} as Record<'GDX' | 'VGT', D1Grid>;
      const books: RiskConfig2['books'] = {};

      for (const s of ['GDX', 'VGT'] as const) {
        d1[s] = Object.fromEntries(d1Box.map((b) => [b.key, b.min + Math.floor(r() * (b.max - b.min + 1))])) as unknown as D1Grid;

        const fam = Math.floor(r() * 4);
        const c: D1RiskControls2 = {};

        if (fam > 0) c.protectiveStop = { mode: 'on', stopDistanceTenths: 30 + Math.floor(r() * 221), ...(r() < 0.5 ? { activation: 'entry-day' as const } : {}) };
        if (fam === 2) c.hold = { mode: 'disabled' };
        if (fam === 3) c.hold = { mode: 'adaptive', extendedHoldDays: d1[s].maximumHoldDays + 3 + Math.floor(r() * 20), progressTenths: 10 + Math.floor(r() * 141) };
        if (r() < 0.5) c.declineGate = { mode: 'on', losses: 1 + Math.floor(r() * 4), recoveryTenths: 100 + 10 * Math.floor(r() * 91), maxBlockSessions: 5 + Math.floor(r() * 246) };
        if (Object.keys(c).length) books[`D1:${s}`] = c;
      }

      const cfg: RiskConfig2 = { version: 2, books };
      const q = { ...nOrig.quad, d1 };
      const x3 = runWithControls3(door, q, cfg, evalOptions, false, false, { cache: false });
      const x2 = runWithControls2(door, q, cfg, evalOptions, false, false, { cache: false });

      assert.deepEqual(x3.result, x2.result, `config ${i}`);

      for (const s of ['GDX', 'VGT'] as const) {
        const ds = door.sym[s].ds;
        const o = { armStart: 0, accountingStart: 0, endIndex: ds.sessionCount - 1 };
        const c = books[`D1:${s}`] ?? null;

        assert.deepEqual(behaviour(runD1BookRc3(ds, s, d1[s], c, o)), behaviour(runD1BookRc2(ds, s, d1[s], c, o)), `config ${i} ${s}`);
      }
    }
  });
});
