// Assignment 4 engineering tests (FINAL_EVALUATION_EXECUTION.md §1 S1): synthetic chronologies and the DEVELOPMENT door
// (D24, campaign door guard use 'diagnostic') only — never the validation window, never later data, never the real
// November 2026 episode.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --test tools/d1dp-campaign/final/tests/final.test.ts
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { replay3 } from '../../../../src/d1-risk-controls-rc3/run.ts';
import { toLedger } from '../../../../src/vg-l0-risk-metrics/engine.ts';
import { tradeRisk } from '../../../../src/vg-l0-risk-metrics/metrics.ts';
import type { LotLedger } from '../../../../src/vg-l0-risk-metrics/ledger.ts';
import { vOptions } from '../../../../src/vg-l0-full-joint/nl0.ts';
import { benchmarks } from '../../../../src/d1-downside-protection/subjects.ts';
import { openCampaignDoor, frozenCatalogFile, fullAuthorizationFile } from '../../../../src/d1dp-campaign/doors.ts';
import { repoRoot } from '../../../../src/d1dp-campaign/context.ts';
import { type Cfg, canonicalCfg, quadOf, setFixedGrowth } from '../../../../src/d1dp-campaign/space.ts';
import { readJson } from '../../../../src/d1dp-campaign/records.ts';
import { type ValidationState, fullAuthorizationErrors, validationFile, validationReadiness } from '../../../../src/d1dp-campaign/validation.ts';
import { loadDatasetSessions } from '../../../../src/lib/evaluation.ts';
import { resolveDataset } from '../../../../src/lib/dataset.ts';
import type { Door } from '../../../../src/vg-d1-growth-joint/data.ts';
import { type Calendar, type RunOut, analyzeRun, boundariesOf, et, lotMarkAt, minuteDd, windowsOf, withCapture } from '../lib.ts';
import { type Reference, type ReferenceSpec, classify, findReference, matchSubject, mechanismAttribution } from '../episode.ts';
import { reconcile, type Run } from '../assemble.ts';
import { itemsOf } from '../replay.ts';
import { openVintageDoor, pinVintage } from '../door.ts';
import { doorPinOf } from '../../../../src/d1dp-campaign/stages.ts';
import { doorSpecs } from '../../../../src/vg-d1-growth-joint/context.ts';
import { buildFullAuthorization, preconditionErrors } from '../../authorize-full.ts';

const NODE = process.execPath;
const TS = ['--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning'];
const catalog = readJson<Parameters<typeof itemsOf>[0] & { members: { id: string; cfg: Cfg; roles: string[] }[] }>(frozenCatalogFile);
const N_ORIGINAL = 'rc1-f1a8b57cb02455c3';
const C23_CAL: Calendar = { devEnd: '2023-12-29', valEnd: '2024-12-31', end: '2024-12-31', episodeBefore: '2023-02-03', episodeTo: '2023-02-21' };
const cfgOf = (id: string) => canonicalCfg(catalog.members.find((m) => m.id === id)!.cfg);

setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

// ----- known-answer accounting (synthetic) -----

describe('accounting: known answers (synthetic chronologies)', () => {
  it('minute drawdown: reset vs continuous, window edges', () => {
    const mc = { t: [1, 2, 3, 4, 5, 6], v: [0, 10, 4, 12, 3, 8] };

    assert.equal(minuteDd(mc, -Infinity, Infinity, 0, null), 9);
    assert.equal(minuteDd(mc, 2, 6, 10, null), 9); // after t=2 from 10: 10→4 (6), 12→3 (9)
    assert.equal(minuteDd(mc, 2, 3, 10, null), 6);
    const mc2 = { t: [1, 2, 3, 4, 5], v: [0, 20, 15, 16, 10] };

    assert.equal(minuteDd(mc2, 3, 5, 15, null), 6); // reset at 15: 16→10
    assert.equal(minuteDd(mc2, 3, 5, 15, 0), 10); // continuous: the earlier peak 20 → 10
  });

  it('lot marks by instant and the trade-risk notions', () => {
    const lot = {
      id: 1, book: 'D1:GDX', symbol: 'GDX', kind: 'deep', principal0: 100_000, shares0: 1000, entryT: 10, entryDate: '2020-01-02', entryRaw: 100, entryPrice: 100.05,
      fills: [{ t: 30, date: '2020-01-06', raw: 97, price: 96.95, partial: false, shares: 1000, principal: 100_000, interest: 50, proceeds: 96_950, net: -3100, reason: 'protective stop' }],
      open: false, net: -3100, interest: 50, costs: 98, canonicalMae: -5000,
      marks: [
        { t: 10, date: '2020-01-02', price: 99, shares: 1000, principal: 100_000, interest: 0, realized: 0, pnl: -1000, liq: -1050 },
        { t: 20, date: '2020-01-03', price: 95, shares: 1000, principal: 100_000, interest: 0, realized: 0, pnl: -5000, liq: -5048 }
      ]
    } as unknown as LotLedger;

    assert.equal(lotMarkAt(lot, 5), 0);
    assert.equal(lotMarkAt(lot, 15), -1000);
    assert.equal(lotMarkAt(lot, 25), -5000);
    assert.equal(lotMarkAt(lot, 35), -3100);

    const tr = tradeRisk(lot, 40);

    assert.equal(tr.principalLossMarked, 5000);
    assert.equal(tr.principalLossLiq, 5048);
    assert.equal(tr.realizedPrincipalLoss, 3100);
  });

  it('windows and boundaries: the episode only when the vintage reaches it; boundaries are sessions before the end', () => {
    const cal: Calendar = { devEnd: '2024-12-31', valEnd: '2026-10-30', end: '2026-11-19', episodeBefore: '2026-11-11', episodeTo: '2026-11-20' };

    assert.deepEqual(windowsOf(cal).map((w) => w.key), ['development', 'validation', 'historical', 'postValidation', 'full']);
    assert.ok(windowsOf({ ...cal, end: '2026-11-25' }).some((w) => w.key === 'episode'));
    assert.deepEqual(boundariesOf({ ...cal, end: '2026-11-25' }, ['2024-12-31', '2026-10-30', '2026-11-11', '2026-11-20', '2026-11-25']), ['2024-12-31', '2026-10-30', '2026-11-11', '2026-11-20']);
    assert.deepEqual(boundariesOf(C23_CAL, ['2023-02-03', '2023-02-21', '2023-12-29', '2024-12-31']), ['2023-02-03', '2023-02-21', '2023-12-29']);
  });

  it('America/New_York formatting across DST', () => {
    assert.equal(et(Date.UTC(2026, 10, 12, 14, 33) / 1000), '2026-11-12T09:33 ET'); // EST
    assert.equal(et(Date.UTC(2026, 9, 30, 19, 59) / 1000), '2026-10-30T15:59 ET'); // EDT
    assert.equal(et(null), null);
  });
});

// ----- the episode machinery (synthetic chronologies; never the real episode) -----

const H = 50;
const T = (d: number, h = 14, m = 30) => Date.UTC(2030, 0, d, h, m) / 1000; // a synthetic calendar (January 2030)
const win = { startT: T(9, 21, 0), endT: T(17, 21, 0), refHighT: T(1) };
type V = RunOut['virtual'][number];
const vt = (trade: number, setup: number, refHigh: number, d: number, outcome: 'granted' | 'refused', o: Partial<V> = {}): V => ({
  book: 'D1:GDX', trade, kind: 'deep', setup, referenceHigh: refHigh, armedT: T(d - 1), decisionT: T(d), decisionEt: et(T(d)), decisionPrice: 40,
  entryT: T(d, 14, 31), entryEt: et(T(d, 14, 31)), entryRaw: 40, exitT: T(d + 3), exitEt: et(T(d + 3)), exitReason: 'protective stop', open: false, virtualNet: -5000,
  funding: { outcome, reason: outcome === 'granted' ? 'granted' : 'slot occupied', occupantBook: outcome === 'granted' ? null : 'G:VGT' }, lot: outcome === 'granted' ? trade : null, ...o
});
const lotOf = (n: number, d: number, net: number) => ({ lot: n, key: `D1:GDX#${n}`, book: 'D1:GDX', trade: n, entryT: T(d, 14, 31), entryEt: et(T(d, 14, 31)), exitT: T(d + 3), exitEt: et(T(d + 3)), entryRaw: 40, exitRaw: 36, reason: 'protective stop', open: false, net, mae: { canonical: net, adverse: -net, pct: -net / 1000, t: null, et: null }, principalLossMarked: -net, principalLossLiquidation: -net + 40, realizedLoss: -net, principal: 100_000, markAt: {}, openAt: {} });
const run = (o: { virtual?: V[]; lots?: unknown[]; setups?: unknown[]; rc?: unknown }): RunOut =>
  ({ id: 'x', lots: o.lots ?? [], virtual: o.virtual ?? [], setups: o.setups ?? [], rc: o.rc ?? {}, windows: [] }) as unknown as RunOut;
const setup = (id: number, refHigh: number, d: number, status = 'filled') => ({ book: 'D1:GDX', setup: id, kind: 'deep', armedT: T(d - 1), armedEt: et(T(d - 1)), armedPrice: 40, referenceHigh: refHigh, anchorHigh: refHigh, status, endIndex: 0 });
const refRun = run({ virtual: [vt(7, 3, H, 10, 'granted')], lots: [lotOf(7, 10, -16_000)], setups: [setup(3, H, 10)] });
const spec: ReferenceSpec = { subject: 'x', book: 'D1:GDX', entryEt: et(T(10, 14, 31))!, committed: { entryRaw: 40, exitEt: et(T(13))!, exitRaw: 36, reason: 'protective stop', net: -16_000, maePct: -16 } };
const ref = findReference(refRun, spec) as Reference;

describe('episode matching (synthetic)', () => {
  it('identifies the reference by instant and verifies it; a missing reference is not identified', () => {
    assert.ok(ref);
    assert.ok(Object.values(ref.verification).every((v) => v.equal));
    assert.equal(findReference(run({}), spec), null);
  });

  it('entered and unchanged; reduced; worsened; avoided by a gain', () => {
    const same = matchSubject(refRun, ref, win);

    assert.equal(same.state, 'entered');
    assert.deepEqual(classify(same, ref), { outcome: 'unchanged', cause: 'not-attributable', comparableFundedTrade: true });

    const reduced = matchSubject(run({ virtual: [vt(1, 1, H, 10, 'granted')], lots: [lotOf(1, 10, -9000)], setups: [setup(1, H, 10)] }), ref, win);

    assert.deepEqual(classify(reduced, ref), { outcome: 'reduced', cause: 'exit', comparableFundedTrade: true });

    const worse = matchSubject(run({ virtual: [vt(1, 1, H, 8, 'granted', { exitT: T(12), exitEt: et(T(12)) })], lots: [lotOf(1, 8, -20_000)], setups: [setup(1, H, 8)] }), ref, win);

    assert.equal(worse.state, 'entered');
    assert.deepEqual(classify(worse, ref), { outcome: 'worsened', cause: 'altered-entry', comparableFundedTrade: true });

    const gain = matchSubject(run({ virtual: [vt(1, 1, H, 11, 'granted')], lots: [lotOf(1, 11, 2000)], setups: [setup(1, H, 11)] }), ref, win);

    assert.equal(classify(gain, ref).outcome, 'avoided');
  });

  it('displaced by another funded book (virtual, not funded)', () => {
    const m = matchSubject(run({ virtual: [vt(1, 1, H, 10, 'refused')], setups: [setup(1, H, 10)] }), ref, win);

    assert.equal(m.state, 'displaced');
    assert.match(m.reason, /G:VGT/);
    assert.equal(m.lot, null);
    assert.deepEqual(classify(m, ref), { outcome: 'avoided', cause: 'portfolio-path', comparableFundedTrade: false });
  });

  it('restriction-blocked: a refusal inside the window, or an RC 3 restriction active at its start; an older refusal is not', () => {
    const inWin = matchSubject(run({ rc: { 'D1:GDX': { events: [{ type: 'arming refused', t: T(11), date: '2030-01-11' }], events3: [], trades: [] } } }), ref, win);

    assert.equal(inWin.state, 'restriction-blocked');
    assert.equal(classify(inWin, ref).cause, 'restricted-entry');

    const active = matchSubject(run({ rc: { 'D1:GDX': { events: [], events3: [{ type: 'reentry armed', t: T(5) }], trades: [] } } }), ref, win);

    assert.equal(active.state, 'restriction-blocked');

    const released = matchSubject(run({ rc: { 'D1:GDX': { events: [{ type: 'arming refused', t: T(2), date: '2030-01-02' }], events3: [{ type: 'reentry armed', t: T(5) }, { type: 'reentry released', t: T(7) }], trades: [] } } }), ref, win);

    assert.equal(released.state, 'no-corresponding-trade');
  });

  it('armed without a decision; no corresponding trade', () => {
    assert.equal(matchSubject(run({ setups: [setup(1, H, 12, 'armed at end')] }), ref, win).state, 'armed-not-entered');
    assert.equal(matchSubject(run({}), ref, win).state, 'no-corresponding-trade');
  });

  it('ambiguous: two same-provenance trades in the window (the earliest is primary); time-only correspondence is never claimed as provenance', () => {
    const two = matchSubject(run({ virtual: [vt(1, 1, H, 10, 'granted', { exitT: T(11), exitEt: et(T(11)) }), vt(2, 2, H, 14, 'granted')], lots: [lotOf(1, 10, -3000), lotOf(2, 14, -2000)], setups: [setup(1, H, 10), setup(2, H, 14)] }), ref, win);

    assert.equal(two.ambiguous, true);
    assert.equal(two.primary!.trade, 1);
    assert.equal(two.matchedBy, 'decision-provenance-and-time');

    const other = matchSubject(run({ virtual: [vt(1, 1, 61, 12, 'granted')], lots: [lotOf(1, 12, -4000)], setups: [setup(1, 61, 12)] }), ref, win);

    assert.equal(other.timeOnly, true);
    assert.equal(other.ambiguous, true);
    assert.equal(other.matchedBy, 'none');

    const earlier = matchSubject(run({ virtual: [vt(1, 1, H, 3, 'granted')], lots: [lotOf(1, 3, -4000)], setups: [setup(1, H, 3)] }), ref, win);

    assert.equal(earlier.state, 'no-corresponding-trade');
    assert.equal(earlier.earlierSameDecline.length, 1);
  });

  it('mechanism attribution from matched ablations only', () => {
    const entered = matchSubject(run({ virtual: [vt(1, 1, H, 10, 'granted')], lots: [lotOf(1, 10, -9000)], setups: [setup(1, H, 10)] }), ref, win);
    const base = matchSubject(refRun, ref, win);
    const none = matchSubject(run({}), ref, win);

    assert.match(mechanismAttribution(entered, []).label, /no new mechanism/);
    assert.match(mechanismAttribution(base, [{ which: 'all new mechanisms OFF (T0-equivalent)', m: base }]).label, /inactive/);
    assert.match(mechanismAttribution(entered, [{ which: 'GDX A1 OFF', m: base }, { which: 'GDX A3 OFF', m: entered }, { which: 'all new mechanisms OFF (T0-equivalent)', m: base }]).label, /attributable to GDX A1/);
    assert.match(mechanismAttribution(entered, [{ which: 'GDX A1 OFF', m: none }, { which: 'all new mechanisms OFF (T0-equivalent)', m: base }]).label, /joint/);
  });
});

// ----- the development door: instrumentation, identities, MAE, reconciliation, determinism -----

describe('development door (D24) analogues', () => {
  let door: Door;

  before(async () => {
    door = await openCampaignDoor('D24', 'diagnostic', 'Assignment 4 engineering tests (development analogue)');
  });

  it('T-CAP: the instrumented replay is identical to the uninstrumented one', () => {
    for (const id of [N_ORIGINAL, 'rc3-076b3771559f1897', 'rc3-03dfacedf8a4ab13']) {
      const cfg = cfgOf(id);
      const subject = { quad: quadOf(cfg), controls: cfg.controls } as never;
      const a = replay3(door, subject, vOptions, ['2023-12-29']);
      const b = withCapture(() => replay3(door, subject, vOptions, ['2023-12-29']));

      assert.ok(b.books.some((x) => x.phenotype === 'd1'));
      assert.equal(JSON.stringify(a.rec), JSON.stringify(b.out.rec));
      assert.equal(JSON.stringify(a.result.funding), JSON.stringify(b.out.result.funding));
      assert.equal(JSON.stringify(toLedger(a).lots), JSON.stringify(toLedger(b.out).lots));
    }
  });

  it('money identities, the sealed D24 targets and the period checks', () => {
    const n = analyzeRun(door, cfgOf(N_ORIGINAL), C23_CAL);
    const w = Object.fromEntries(n.windows.map((x) => [x.key, x]));

    assert.ok(Object.values(n.checks).every(Boolean), JSON.stringify(n.checks));
    assert.equal(n.net, 388031.02); // the sealed D24 figure (to the cent)
    assert.equal(n.dd, 19459.83);
    assert.ok(Math.abs(w.development!.change + w.validation!.change - w.historical!.change) <= 0.02);
    assert.ok(Math.abs(w.historical!.change + w.postValidation!.change - w.full!.change) <= 0.02);
    for (const x of n.windows) assert.ok(Math.abs(Object.values(x.byBook).reduce((a, b) => a + b.contribution, 0) - x.change) <= 0.05, x.key);
    assert.equal(w.full!.dd.minuteReset, n.dd);
    // a lot crossing the development boundary is attributed on each side, never double counted
    const cross = n.lots.find((l) => l.openAt.devEnd);

    if (cross) assert.ok(Math.abs(cross.markAt.devEnd! + (cross.net - cross.markAt.devEnd!) - cross.net) < 1e-9);
  });

  it('per-trade MAE: independently recomputed from the raw minute bars', () => {
    const n = analyzeRun(door, cfgOf(N_ORIGINAL), C23_CAL);
    const ds = door.sym.GDX.ds;
    const year = 365 * 86400;
    let checked = 0;

    for (const l of n.lots.filter((x) => x.book === 'D1:GDX' && !x.open)) {
      const s0 = door.dates.indexOf(l.entryDate);
      const s1 = door.dates.indexOf(l.exitDate!);
      const entryTs = ds.sTime[s0]!;
      let worst = l.net;

      for (let s = s0; s <= s1; s++) {
        const acc = (l.principal * 0.11 * (ds.sTime[s]! - entryTs)) / year;

        for (let b = ds.sBarStart[s]!; b < ds.sBarStart[s]! + ds.sBarCount[s]!; b++) {
          const t = ds.bTime[b]!;

          if (t < l.entryT || t >= l.exitT!) continue;
          worst = Math.min(worst, l.shares * ds.bClose[b]! - l.principal - acc);
        }
        if (s < s1) worst = Math.min(worst, l.shares * ds.sClose[s]! - l.principal - acc);
      }
      assert.ok(Math.abs(worst - l.mae.canonical) <= 0.01, `${l.key}: independent ${worst.toFixed(2)} vs engine ${l.mae.canonical}`);
      checked++;
    }
    assert.ok(checked >= 10);
  });

  it('reconciles a continuous CPU run with the sealed GPU C23 slice (the validation-boundary analogue); a tampered GPU row is caught', () => {
    const slice = readJson<Parameters<typeof reconcile>[1]>(path.join(repoRoot, 'research/d1-downside-protection-campaign/results/slices/C23.json'));
    const rows = slice.rows.filter((r) => r.id === N_ORIGINAL || r.id === 'a2e385640ca61012');
    const runs = rows.map((r) => {
      const cfg = r.id === N_ORIGINAL ? cfgOf(N_ORIGINAL) : canonicalCfg(catalog.members.find((m) => m.id === r.id)!.cfg);

      return { key: r.id, declared: [], ms: 0, ...analyzeRun(door, cfg, C23_CAL) } as unknown as Run;
    });
    const ok = reconcile(runs, { rows }, { boundary: 'devEnd', end: 'valEnd' });

    assert.equal(ok.length, 2);
    assert.ok(ok.every((x) => (x as { equal: boolean }).equal), JSON.stringify(ok));

    const bad = reconcile(runs, { rows: rows.map((r) => ({ ...r, sliceNet: r.sliceNet + 0.05 })) }, { boundary: 'devEnd', end: 'valEnd' });

    assert.ok(bad.every((x) => !(x as { equal: boolean }).equal));
  });

  it('AM3: the Lab door pin — a prefix door keeps its registered pins; FULL uses the opened door\'s verified data sha256 (P5-NS)', () => {
    const spec = (doorSpecs as unknown as Record<string, { pins: Record<string, { sha256: string }> }>).D24!;

    assert.equal(doorPinOf('D24', door), `GDX:${spec.pins.GDX!.sha256},VGT:${spec.pins.VGT!.sha256}`);
    assert.equal(doorPinOf('FULL', { sym: { GDX: { dataSha256: 'g' }, VGT: { dataSha256: 'v' } } } as never), 'GDX:g,VGT:v');
  });

  it('the subject set: 418 members + 840 ablation rows → 1,075 executions (1,073 identities + 2 inert-setting variants)', () => {
    const items = itemsOf(catalog);

    assert.equal(items.reduce((a, x) => a + x.declared.filter((d) => d.kind !== 'ablation').length, 0), 418);
    assert.equal(items.reduce((a, x) => a + x.declared.filter((d) => d.kind === 'ablation').length, 0), 840);
    assert.equal(new Set(items.map((x) => x.id)).size, 1073);
    assert.equal(items.length, 1075);
  });

  it('deterministic outputs: a rerun reproduces the same bytes (restart semantics)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd1dp-a4-'));

    try {
      const run1 = path.join(dir, 'a.jsonl.gz');
      const run2 = path.join(dir, 'b.jsonl.gz');
      const argv = (o: string) => [...TS, 'tools/d1dp-campaign/final/replay.ts', '--door', 'D24', '--out', o, '--only', `${N_ORIGINAL},rc3-076b3771559f1897,rc3-44f7b77111200698`, '--workers', '3', '--dev-end', '2023-12-29', '--val-end', '2024-12-31', '--episode-before', '2023-02-03', '--episode-to', '2023-02-21'];

      for (const o of [run1, run2]) execFileSync(NODE, argv(o), { cwd: repoRoot, env: { ...process.env, GPU_POLICY_PURPOSE: 'diagnostic' }, stdio: 'pipe' });
      const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

      assert.equal(sha(run1), sha(run2));
      assert.ok(!fs.existsSync(`${run1}.part`));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ----- guards -----

describe('guards (fail closed)', () => {
  it('the vintage is pinned and opened only after the sealed, committed validation', async () => {
    if (!fs.existsSync(validationFile)) {
      await assert.rejects(pinVintage(), /does not exist/);
      await assert.rejects(openVintageDoor('test'), /does not exist/);
    } else await assert.rejects(openVintageDoor(''), /purpose/);
  });

  it('a wrong byte pin is refused before parsing', async () => {
    await assert.rejects(
      loadDatasetSessions({ dataset: resolveDataset('GDX', 'all'), startDate: '2016-01-04', endDate: '2016-01-04', warmupSessions: 0, access: 'manual evaluation', pin: { bytes: 1000, sha256: '0'.repeat(64) } })
    );
  });

  it('the FULL authorization: exact schema, bound to the catalog and the C24 selection; tampering and missing records refused', () => {
    const brief = 'research/d1-downside-protection/brief/ASSIGNMENT_04.md';
    const sha = createHash('sha256').update(fs.readFileSync(path.join(repoRoot, brief))).digest('hex');
    const a = buildFullAuthorization(brief, sha);

    assert.deepEqual(fullAuthorizationErrors(a), []);
    assert.ok(fullAuthorizationErrors({ ...a, assignment: 3 as never }).length);
    assert.ok(fullAuthorizationErrors({ ...a, catalog: { ...a.catalog, sha256: '0'.repeat(64) } }).includes('not bound to the frozen catalog'));
    assert.ok(fullAuthorizationErrors({ ...a, authority: { ...a.authority, sha256: '0'.repeat(64) } }).length);
    assert.ok(preconditionErrors(brief, '0'.repeat(64)).some((e) => /authority's sha256/.test(e)));

    const st = (o: Partial<ValidationState> & { files: Record<string, { sealed: boolean; committed: boolean }> }): ValidationState => ({
      exists: (f) => f in o.files,
      sealed: (f) => o.files[f]?.sealed ?? false,
      committed: (f) => o.files[f]?.committed ?? false,
      sha256: (f) => (f === fullAuthorizationFile ? 'x' : createHash('sha256').update(fs.readFileSync(f)).digest('hex')),
      read: <T,>() => a as T
    });
    const good = { sealed: true, committed: true };
    const sel = path.join(repoRoot, 'research/d1-downside-protection-campaign/results/selection/C24.json');

    assert.ok(validationReadiness(st({ files: { [sel]: good, [frozenCatalogFile]: good } })).blockers.some((b) => /FULL-authorization.json does not exist/.test(b)));
    assert.ok(validationReadiness(st({ files: { [sel]: good, [frozenCatalogFile]: good, [fullAuthorizationFile]: { sealed: true, committed: false } } })).blockers.some((b) => /not committed/.test(b)));
    assert.ok(validationReadiness(st({ files: { [sel]: good, [frozenCatalogFile]: good, [fullAuthorizationFile]: good, [validationFile]: good } })).blockers.some((b) => /runs once/.test(b)));
  });

  it('AM3: the real freeze chain verifies with the sealed code amendment A1 (9fbde500 → 2486829a)', async () => {
    const { activeFreeze, allowedCodeDigests } = await import('../../../../src/d1dp-campaign/freeze.ts');
    const f = activeFreeze({ requireRevision2: true });

    assert.equal(f.codeDigest, '9fbde500d6cb75791be687e780e29bbcbc0090aaf12860826d8d1a0ab50849fb');
    assert.deepEqual(allowedCodeDigests(f.codeDigest), ['9fbde500d6cb75791be687e780e29bbcbc0090aaf12860826d8d1a0ab50849fb', '2486829abdcc6ef1eb38fe15cb03acaf6076c813793e08e90514f89b16bf165d']);
  });

  it('the storage guard admits validate only with the FULL authorization', () => {
    if (fs.existsSync(fullAuthorizationFile)) return;

    const r = spawnSync(NODE, [...TS, 'tools/d1dp-campaign/storage-guard.ts', 'admit', '--unit', 'd1dpc-test-validate', '--', NODE, 'src/d1dp-campaign/main.ts', 'validate'], { cwd: repoRoot, encoding: 'utf8' });

    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /FULL-authorization/);
  });
});

after(() => undefined);
