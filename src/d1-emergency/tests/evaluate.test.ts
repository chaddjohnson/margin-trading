// The CPU reference (src/d1-emergency/evaluate.ts) on seeded synthetic two-symbol doors (no market data): OFF calls the
// existing path (identical books, pooled replay and records); each ON book is the sealed runD1BookEmergency with its own
// state; a policy on one book never changes another book; the generic assembly equals the sealed study's own assembly
// (booksOfRow) for D1·GDX; the record (em1- identity, rc, em) and its detailed form; virtual-only activations; the
// refusals of unsupported combinations; determinism.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { fixtureDoor } from '../../gpu-phase5/fixtures.ts';
import { vOptions } from '../../vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../vg-d1-growth-joint/evaluate.ts';
import { booksWithControls2, runWithControls2 } from '../../d1-risk-controls-rc2/run.ts';
import { riskId2 } from '../../d1-risk-controls-rc2/config.ts';
import { evaluate, evaluateDetail } from '../../vg-l0-risk-families/evaluate.ts';
import { runD1BookEmergency, type EmergencyVBook } from '../../d1-gdx-emergency-protection/book.ts';
import { booksOfRow, clearFixedBooks } from '../../d1-gdx-emergency-protection/run.ts';
import { randomSubjects } from '../../gpu-phase11/subjects.ts';
import { EmergencyConfigError, emergencyId } from '../config.ts';
import {
  type EmSRec,
  booksWithEmergency,
  emLite,
  emergencySupportErrors,
  evaluateDetailEm,
  evaluateEm,
  runWithEmergency
} from '../evaluate.ts';
import { emergencyDiagnostics } from '../diagnostics.ts';

const doors = [1, 4, 6].map((d) => fixtureDoor(d, 420));
const subjects = randomSubjects(10, 'D1EM-UNIT');
const AND = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;
const policies = [
  { family: 'NONE', tBps: 700 },
  { family: 'STAB', tBps: 800, n: 3 },
  { family: 'REC', tBps: 900, rBps: 250 },
  AND,
  { family: 'OR', tBps: 1000, n: 10, rBps: 800 }
] as const;
const cfgOf = (b: 'D1:GDX' | 'D1:VGT', p: (typeof policies)[number]) => ({ version: 1 as const, books: { [b]: p } });
const ro = { cache: false };
const bookOf = (x: { books: { book: string }[] }, b: string) => x.books.find((y) => y.book === b)!;

test('OFF: the existing functions are called — identical books, pooled replay, search and detailed records', () => {
  const d = doors[0]!;

  for (const s of subjects.slice(0, 4)) {
    for (const off of [null, undefined, { version: 1, books: {} }]) {
      assert.ok(
        isDeepStrictEqual(
          booksWithEmergency(d, s.quad, s.controls, off, vOptions, ro),
          booksWithControls2(d, s.quad, s.controls, vOptions, ro)
        )
      );
      assert.ok(
        isDeepStrictEqual(
          runWithEmergency(d, s.quad, s.controls, off, vOptions, true, false, ro),
          runWithControls2(d, s.quad, s.controls, vOptions, true, false, ro)
        )
      );
      assert.deepEqual(evaluateEm(d, s.quad, s.controls, off, vOptions), evaluate(d, s.quad, s.controls, vOptions));
      assert.deepEqual(
        evaluateDetailEm(d, s.quad, s.controls, off, vOptions),
        evaluateDetail(d, s.quad, s.controls, vOptions)
      );
    }
  }
});

test('each ON book is the sealed runD1BookEmergency; the other books are exactly the OFF run (independent state)', () => {
  let exits = 0;
  let activations = 0;

  for (const d of doors)
    for (const [i, s] of subjects.entries()) {
      const p = policies[i % policies.length]!;
      const off = runWithEmergency(d, s.quad, s.controls, null, vOptions, false, false, ro);

      for (const b of ['D1:GDX', 'D1:VGT'] as const) {
        const on = runWithEmergency(d, s.quad, s.controls, cfgOf(b, p), vOptions, false, false, ro);
        const sym = b === 'D1:GDX' ? 'GDX' : 'VGT';
        const direct = runD1BookEmergency(d.sym[sym].ds, sym, s.quad.d1[sym], s.controls?.books[b], p, {
          armStart: 0,
          accountingStart: 0,
          endIndex: d.sym[sym].ds.sessionCount - 1
        });

        assert.ok(isDeepStrictEqual(bookOf(on, b), direct), `${b} is not the sealed engine's book`);
        for (const other of off.books.filter((x) => x.book !== b))
          assert.ok(isDeepStrictEqual(bookOf(on, other.book), other), `${b}'s policy changed ${other.book}`);
        exits += (bookOf(on, b) as unknown as EmergencyVBook).em.summary.emergencyExits;
        activations += (bookOf(on, b) as unknown as EmergencyVBook).em.summary.restrictionActivations;
      }

      // both books with different policies = each book's single-policy run
      const both = runWithEmergency(
        d,
        s.quad,
        s.controls,
        { version: 1, books: { 'D1:GDX': p, 'D1:VGT': policies[(i + 2) % 5]! } },
        vOptions,
        false,
        false,
        ro
      );

      assert.ok(
        isDeepStrictEqual(
          bookOf(both, 'D1:GDX'),
          bookOf(runWithEmergency(d, s.quad, s.controls, cfgOf('D1:GDX', p), vOptions, false, false, ro), 'D1:GDX')
        )
      );
      assert.ok(
        isDeepStrictEqual(
          bookOf(both, 'D1:VGT'),
          bookOf(
            runWithEmergency(
              d,
              s.quad,
              s.controls,
              cfgOf('D1:VGT', policies[(i + 2) % 5]!),
              vOptions,
              false,
              false,
              ro
            ),
            'D1:VGT'
          )
        )
      );
    }
  assert.ok(exits > 50 && activations > 20, `the policies acted (${exits} exits, ${activations} restrictions)`);
});

test('the generic D1·GDX assembly equals the sealed study’s own assembly (booksOfRow) and pooled replay', () => {
  const o: EvalOptions = { enabled: { 'G:GDX': false } };

  for (const d of doors)
    for (const s of subjects.slice(0, 5))
      for (const p of policies) {
        clearFixedBooks();
        const study = booksOfRow(d, { id: 'unit', cfg: null, quad: s.quad, controls: s.controls } as never, p, o);

        clearFixedBooks();
        assert.ok(isDeepStrictEqual(booksWithEmergency(d, s.quad, s.controls, cfgOf('D1:GDX', p), o, ro), study.books));
      }
});

test('the record: em1- identity over RC 2’s riskId2, rc = the existing counters, em per ON book only; detail adds risk', () => {
  const d = doors[1]!;

  for (const [i, s] of subjects.entries()) {
    const p = policies[i % 5]!;
    const cfg = cfgOf('D1:GDX', p);
    const rec = evaluateEm(d, s.quad, s.controls, cfg, vOptions) as EmSRec;
    const off = evaluate(d, s.quad, s.controls, vOptions);
    const x = runWithEmergency(d, s.quad, s.controls, cfg, vOptions, false, false, ro);

    assert.equal(rec.id, emergencyId(riskId2(s.quad, s.controls), cfg));
    assert.ok(rec.id.startsWith('em1-'));
    assert.deepEqual(Object.keys(rec.em), ['D1:GDX']);
    assert.deepEqual(rec.em['D1:GDX'], emLite((bookOf(x, 'D1:GDX') as unknown as EmergencyVBook).em));
    assert.deepEqual(rec.rc['D1:VGT'], off.rc['D1:VGT'], 'the OFF book’s counters are the existing ones');
    assert.deepEqual(Object.keys(rec).slice(-2), ['rc', 'em']);

    const det = evaluateDetailEm(d, s.quad, s.controls, cfg, vOptions) as EmSRec & { risk: unknown };

    assert.deepEqual({ ...det, risk: undefined }, { ...rec, risk: undefined });
    assert.deepEqual(Object.keys(det).slice(-3), ['rc', 'em', 'risk']);
  }
});

test('a virtual-only emergency exit (its trade refused by the pool) arms the restriction like a funded one', () => {
  let virtualArmed = 0;

  for (const d of doors)
    for (const s of subjects) {
      const cfg = { version: 1 as const, books: { 'D1:GDX': AND, 'D1:VGT': AND } };
      const x = runWithEmergency(d, s.quad, s.controls, cfg, vOptions, false, false, ro);

      for (const b of ['D1:GDX', 'D1:VGT'] as const) {
        const vb = bookOf(x, b) as unknown as EmergencyVBook;
        const funded = new Set(x.result.lots.filter((l) => l.book === b).map((l) => l.trade?.id));
        const armed = vb.em.restriction.filter((e) => e.type === 'restriction armed') as { trade: number }[];

        virtualArmed += armed.filter((e) => !funded.has(e.trade)).length;
      }
    }
  assert.ok(virtualArmed > 0, 'virtual-only activations occurred and armed restrictions');
});

test('unsupported combinations are refused before evaluation; malformed configurations too', () => {
  const d = doors[0]!;
  const s = subjects[0]!;
  const cfg = cfgOf('D1:GDX', AND);

  assert.deepEqual(emergencySupportErrors(null, { wholeShares: true }), []);
  assert.match(emergencySupportErrors(cfg as never, { wholeShares: true }).join(), /whole shares/);
  assert.match(emergencySupportErrors(cfg as never, { enabled: { 'D1:GDX': false } }).join(), /disabled/);
  assert.throws(
    () => runWithEmergency(d, s.quad, s.controls, cfg, { ...vOptions, wholeShares: true }),
    EmergencyConfigError
  );
  assert.throws(() => evaluateEm(d, s.quad, s.controls, cfg, { enabled: { 'D1:GDX': false } }), EmergencyConfigError);
  assert.throws(
    () => evaluateEm(d, s.quad, s.controls, { version: 1, books: { 'D1:GDX': { ...AND, tBps: 990 } } }, vOptions),
    EmergencyConfigError
  );
  // every accepted option set of the domain is supported (frictions, native arming, funding start, blackouts, periods,
  // tie order, Growth first, enabled books)
  for (const o of [
    {
      ...vOptions,
      friction: { costBps: 20, rate: 0.14, stopSlippageBps: 25, stopFill: 'next-open' as const },
      d1Arm: 'native' as const
    },
    {
      ...vOptions,
      fundFrom: d.dates[120]!,
      blackouts: [{ first: d.dates[200]!, last: d.dates[230]! }],
      boundaries: [d.dates[300]!]
    },
    { ...vOptions, tieOrder: ['G:VGT', 'D1:VGT', 'G:GDX', 'D1:GDX'] as never }
  ])
    assert.deepEqual(emergencySupportErrors(cfg as never, o), []);
});

test('deterministic: repeated and cached evaluations are identical', () => {
  const d = doors[2]!;
  const s = subjects[3]!;
  const cfg = { version: 1 as const, books: { 'D1:GDX': policies[1], 'D1:VGT': policies[4] } };
  const a = evaluateEm(d, s.quad, s.controls, cfg, vOptions);
  const b = evaluateEm(d, s.quad, s.controls, cfg, vOptions); // the emergency cache
  const c = evaluateEm(d, s.quad, s.controls, cfg, vOptions, ro);

  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
});

test('a restricted book is never funded through any entry path: no decision, fill or funded lot inside a restriction', () => {
  let windows = 0;

  for (const d of doors)
    for (const s of subjects) {
      const cfg = {
        version: 1 as const,
        books: { 'D1:GDX': AND, 'D1:VGT': { family: 'OR' as const, tBps: 700, n: 3, rBps: 300 } }
      };
      const x = runWithEmergency(d, s.quad, s.controls, cfg, vOptions, true, false, ro);

      for (const b of ['D1:GDX', 'D1:VGT'] as const) {
        const vb = bookOf(x, b) as unknown as EmergencyVBook;
        const ds = d.sym[b === 'D1:GDX' ? 'GDX' : 'VGT'].ds;
        // [armed instant, eligibility instant): eligible from the session after the release (open at the end: ∞)
        const spans: [number, number][] = [];
        let armed: number | null = null;

        for (const e of vb.em.restriction) {
          if (e.type === 'restriction armed') armed = e.t;
          if (e.type === 'restriction released' && armed !== null) {
            const i = d.dates.indexOf(e.date);

            spans.push([armed, i + 1 < d.dates.length ? ds.sTime[i + 1]! : Infinity]);
            armed = null;
          }
        }
        if (armed !== null) spans.push([armed, Infinity]);
        windows += spans.length;

        const inside = (t: number) => spans.some(([a, z]) => t > a && t < z);

        for (const t of vb.trades) assert.ok(!inside(t.dT), `${b} decision inside a restriction`);
        for (const l of x.result.lots.filter((y) => y.book === b))
          assert.ok(!inside(l.entryT), `${b} funded entry inside a restriction`);
        for (const f of x.result.funding.filter((y) => y.book === b))
          assert.ok(!inside(f.t), `${b} funding decision inside a restriction`);
      }
    }
  assert.ok(windows > 20, `restrictions occurred (${windows})`);
});

test('the diagnostics reconcile with the record counters (funded / virtual exits, episodes, releases, open at end)', () => {
  let exits = 0;
  let virtual = 0;

  for (const d of doors)
    for (const [i, s] of subjects.entries()) {
      const cfg = { version: 1 as const, books: { 'D1:GDX': policies[i % 5]!, 'D1:VGT': policies[(i + 3) % 5]! } };
      const x = runWithEmergency(d, s.quad, s.controls, cfg, vOptions, true, false, ro);
      const rec = evaluateEm(d, s.quad, s.controls, cfg, vOptions, ro) as EmSRec;

      for (const g of emergencyDiagnostics(d, x)) {
        assert.deepEqual(g.counts, rec.em[g.book]);
        assert.equal(g.exits.length, g.counts.exits);
        assert.equal(g.exits.filter((e) => e.reason === 'emergency stop gap').length, g.counts.gapExits);
        assert.equal(g.exits.filter((e) => e.entrySession).length, g.counts.entrySession);
        assert.equal(g.episodes.length, g.counts.activations);
        assert.equal(g.episodes.filter((e) => e.released).length, g.counts.releases);
        assert.equal(
          g.episodes.some((e) => e.openAtEnd),
          g.counts.openAtEnd
        );
        assert.equal(
          g.episodes.reduce((a, e) => a + e.refusals.length, 0),
          g.counts.refusedSessions
        );
        assert.equal(
          g.episodes.reduce((a, e) => a + e.refusals.reduce((m, r) => m + r.minutes, 0), 0),
          g.counts.refusedMinutes
        );
        for (const e of g.exits)
          assert.ok(e.fillRaw <= e.level || e.kind === 'low', 'a gap or open fill is at or below the level');
        exits += g.exits.length;
        virtual += g.exits.filter((e) => e.scope === 'virtual').length;
      }
    }
  assert.ok(exits > 50 && virtual > 0, `${exits} exits, ${virtual} virtual-only`);
});
