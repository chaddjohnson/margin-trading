// gpu-phase11 — the mandatory real-data replay anchors (brief §6 "Mandatory real-data replay anchors"): N/original and
// N/emergency at the pinned DEV / VAL / FINAL byte prefixes of the N/emergency integration's VERIFICATION
// (docs/integrations/2026-12-03-n-emergency/; tools/n-emergency/verify-replay.ts), plus the 2026-11-20 endpoint (the open
// restriction), on THREE paths that must agree:
//   production  src/gdx-emergency-overlay/engine.ts overlayReplay (the N/emergency CPU path of Strategy Lab / manual-eval)
//   generic     src/d1-emergency/evaluate.ts runWithEmergency with the overlay mapped losslessly (emergencyOfOverlay)
//   GPU         the official evaluator (a GpuServer on the given binary) on the generic task
// and the generic run reproduces the SEALED study details: the study's own analyzeRow (unchanged) on the generic run hashes
// to the sealed per-row sha256 (DEV, VAL, FINAL; BASE and E-T0975-AND-n01-r0100). Engineering replay only (purpose
// parity-test): not validation, not search, not evidence of prospective profitability. Run inside tools/n-emergency/
// sandbox.sh (read-only canonical data).
//   GPU_POLICY_PURPOSE=parity-test tools/n-emergency/sandbox.sh node --no-maglev --experimental-transform-types \
//     tools/gpu-phase14/anchors.ts --binary <gb> --out <json>
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { analyzeRow, baseContextOf, windowsFor } from '../../src/d1-gdx-emergency-protection/analysis.ts';
import { nOriginal, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';
import { rowById } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { type RowRun, clearFixedBooks, runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import type { EmergencyVBook } from '../../src/d1-gdx-emergency-protection/book.ts';
import { overlayReplay, type OverlayReplay } from '../../src/gdx-emergency-overlay/engine.ts';
import { emergencyLedgerOf } from '../../src/gdx-emergency-overlay/ledger.ts';
import { nEmergency } from '../../src/gdx-emergency-overlay/portfolio.ts';
import { prefixThroughDate } from '../../src/lib/canonicalPrefix.ts';
import { openPlanDoor, planManualRun } from '../../src/manual-eval/execute.ts';
import { repoRoot } from '../../src/vg-d1-growth-joint/context.ts';
import { recordOf } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';
import { emergencyOfOverlay } from '../../src/d1-emergency/overlay.ts';
import { evaluateDetailEm, emLite, runWithEmergency } from '../../src/d1-emergency/evaluate.ts';
import { emergencyId } from '../../src/d1-emergency/config.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type Task } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { assertNonOfficialCpuRun } from '../../src/gpu-backend/purpose.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { envelopeOf } from '../../src/gpu-phase14/envelope.ts';
import { cacheDir } from '../../src/gpu-phase14/context.ts';

assertNonOfficialCpuRun('gpu-phase14 real-data anchors');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const out = opt('out', '');
const binary = opt('binary', serverBinary);

if (!out) throw new Error('--out <json> is required');

const SELECTED = 'E-T0975-AND-n01-r0100';
const identityKeys = new Set(['stageKey', 'stage', 'stress', 'code', 'ms', 'id', 'index', 'family', 'tBps', 'n', 'rBps', 'effective']);
const maps = { DEV: 'development/row-detail-map.csv', VAL: 'validation/row-detail-map-VAL.csv', FINAL: 'final/row-detail-map-FINAL.csv' } as const;
const pinsOf = {
  DEV: { GDX: 'f78dbe2a1f88666b0095bde886903af4453df79147bc96da7dc916011ff5094c', VGT: 'c144619f0104403710098911b31cb1e84982ca6b724e29003a4ab40770bf9ecb' },
  VAL: { GDX: '77dba9b21c4b684996283e7b8f17917696139f890441b1ca900d664b59ea5049', VGT: '2ee06310f2fa8926220fd9629c093ba77fe5d35fd2515da7f7c54caa50b5412e' },
  FINAL: { GDX: 'f51150892f8688770fbed4373b846ee2a577528f5d68b4de715287edf44aa74c', VGT: '7a65befcf6f063c4d314a4f8e31ff3d4b8129f2596abd3a61557e07c7573b139' }
} as const;
const ends = { DEV: '2024-12-31', VAL: '2026-10-30', FINAL: '2026-12-01' } as const;
// the brief's anchor table (§6): N/original net, N/emergency net, N/emergency maximum marked DD
const anchors = {
  DEV: { off: 388031.02, on: 388031.02, onDd: 19459.83 },
  VAL: { off: 482700.73, on: 481378.6, onDd: 21550.66 },
  FINAL: { off: 477002.83, on: 482155.86, onDd: 21550.66 }
} as const;
const resultsDir = path.join(repoRoot, 'research', 'd1-gdx-emergency-protection', 'results');
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const r2 = (x: number) => Math.round(x * 100) / 100;
const pinnedOf = (kind: keyof typeof maps) =>
  new Map(fs.readFileSync(path.join(resultsDir, maps[kind]), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',') as [string, string]));
const detailOf = (rec: Record<string, unknown>, studyDoorName: string) => {
  const d = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));
  const door = d.door as { name: string };

  return { ...d, door: { ...door, name: studyDoorName } };
};
const withoutEm = <T extends object>(b: T) => {
  const { em, ...rest } = b as T & { em?: unknown };

  void em;
  return rest;
};

const p = nEmergency();
const em = emergencyOfOverlay(p.overlay)!;
const base = p.subject.base;
const report: Record<string, unknown>[] = [];
let failures = 0;
const fail = (what: string) => {
  failures++;
  console.log(`FAIL ${what}`);
};

const server = GpuServer.start({ binary, libDir: toolkitLib });
const info = await server.info();
const binarySha = sha(fs.readFileSync(binary));

// gpu-phase14 (MSD1 A04: 2025-01-01 → 2026-10-23 sealed; the campaign reads training data only): the DEV endpoint only.
// VAL, FINAL and the 2026-11-20 endpoint read validation-window and later rows and are NOT run (PROTOCOL.md §4, AD3).
for (const kind of ['DEV'] as ('DEV' | 'VAL' | 'FINAL' | 'OPEN-2026-11-20')[]) {
  const t0 = Date.now();
  const end = kind === 'OPEN-2026-11-20' ? '2026-11-20' : ends[kind];
  const plan = planManualRun({ mode: 'custom', from: '2016-01-04', to: end, execution: 'continuous' }, 'continuous');
  const door = await openPlanDoor(plan, `gpu-phase14 anchors ${kind}`);
  const prefix = Object.fromEntries((['GDX', 'VGT'] as const).map((s) => [s, prefixThroughDate(path.join(repoRoot, 'data', s, 'data.csv'), end).sha256]));
  const sealed = kind !== 'OPEN-2026-11-20';
  const pinsOk = !sealed || (['GDX', 'VGT'] as const).every((s) => prefix[s] === pinsOf[kind as keyof typeof pinsOf][s]);
  const windows = sealed ? windowsFor(kind, door.to) : [];
  const boundaries = [...new Set(windows.filter((w) => w.from !== null).map((w) => w.from!))];

  if (!pinsOk) fail(`${kind}: data prefixes differ from the study's pins`);

  // production path (the N/emergency CPU replay)
  clearFixedBooks();
  const prodOff = overlayReplay(door, { base, overlay: null }, { purpose: 'parity-test', boundaries });
  const prodOn = overlayReplay(door, p.subject, { purpose: 'parity-test', boundaries });
  const o = prodOn.options;

  // the generic CPU reference (the same options: detail and every minute-mark change, as the production replay)
  const genOff = runWithEmergency(door, base.quad, base.controls, null, o, true, true, { cache: false });
  const genOn = runWithEmergency(door, base.quad, base.controls, em, o, true, true, { cache: false });
  const genEqualsProduction = {
    offResult: isDeepStrictEqual(genOff.result, prodOff.result),
    offBooks: isDeepStrictEqual(genOff.books, prodOff.books),
    onResult: isDeepStrictEqual(genOn.result, prodOn.result),
    onBooks: isDeepStrictEqual(genOn.books, prodOn.books),
    onRecord: isDeepStrictEqual(recordOf(door, base.quad, genOn, o), prodOn.rec)
  };

  if (!Object.values(genEqualsProduction).every(Boolean)) fail(`${kind}: generic ≠ production ${JSON.stringify(genEqualsProduction)}`);

  // the generic run reproduces the sealed study details (the study's own analyzeRow, unchanged)
  const details: Record<string, { sha256: string; pinned: string | null; identical: boolean; summary: Record<string, number> }> = {};
  let lotChanges: unknown = null;

  if (sealed) {
    const pinned = pinnedOf(kind as keyof typeof maps);
    const baseRun = runRow(door, nOriginal(), null, vOptions, boundaries);
    const ctx = baseContextOf(baseRun);
    const gdx = genOn.books.find((b) => b.book === 'D1:GDX') as unknown as EmergencyVBook;
    const onRun: RowRun = { door, options: o, books: genOn.books, gdx, result: genOn.result, rec: recordOf(door, base.quad, genOn, o), ledger: toLedger({ door, subject: base, options: o, books: genOn.books, result: genOn.result, rec: null as never }) };
    const studyName = (JSON.parse(fs.readFileSync(path.join(repoRoot, 'docs/integrations/2026-12-03-n-emergency/evidence/reference-details', kind, 'BASE.detail.json'), 'utf8')).door as { name: string }).name;
    const lots: Record<string, unknown[]> = {};

    if (!isDeepStrictEqual(genOff.result, baseRun.result) || !isDeepStrictEqual(genOff.books, baseRun.books.map((b) => (b.book === 'D1:GDX' ? withoutEm(b) : b))))
      fail(`${kind}: the generic OFF run differs from the study engine with policy null`);
    // BASE: the study engine with policy null (its GDX provenance feeds the matcher), proven equal to the generic OFF run
    for (const [id, run] of [['BASE', baseRun], [SELECTED, onRun]] as const) {
      const rec = analyzeRow(rowById(id), run, ctx, windows) as unknown as Record<string, unknown>;
      const detail = detailOf(rec, studyName);
      const h = sha(JSON.stringify(detail));

      details[id] = { sha256: h, pinned: pinned.get(id) ?? null, identical: h === pinned.get(id), summary: detail.summary as Record<string, number> };
      lots[id] = detail.lots as unknown[];
      if (h !== pinned.get(id)) fail(`${kind} ${id}: detail ${h.slice(0, 16)} ≠ sealed ${pinned.get(id)?.slice(0, 16)}`);
    }

    type LotRow = { lot: number; book: string; entryUtc: string; exitUtc: string | null; exitReason: string; net: number; principalLossLiq: number; setup: { kind: string; armedUtc: string; referenceHigh: number; anchorHigh: number } | null };
    const keyOf = (l: LotRow) => (l.book === 'D1:GDX' && l.setup ? `${l.book}|${l.setup.kind}|${l.setup.armedUtc}|${l.setup.referenceHigh}|${l.setup.anchorHigh}` : `${l.book}|${l.entryUtc}`);
    const baseLots = new Map((lots.BASE as LotRow[]).map((l) => [keyOf(l), l]));
    const rowLots = lots[SELECTED] as LotRow[];
    const changed = rowLots
      .filter((l) => {
        const b = baseLots.get(keyOf(l));

        return !b || b.exitUtc !== l.exitUtc || b.exitReason !== l.exitReason || b.net !== l.net;
      })
      .map((l) => ({ lot: l.lot, book: l.book, entryUtc: l.entryUtc, base: baseLots.get(keyOf(l)) ? r2(baseLots.get(keyOf(l))!.net) : null, row: r2(l.net), exitReason: l.exitReason, exitUtc: l.exitUtc, principalLossLiq: r2(l.principalLossLiq) }));

    lotChanges = { funded: rowLots.length, unchanged: rowLots.length - changed.length, changed };
  }

  // the emergency ledger (funded / virtual exits, restriction episodes) of the generic run = the production ledger
  const genReplay: OverlayReplay = {
    ...prodOn,
    books: genOn.books,
    result: genOn.result,
    rec: recordOf(door, base.quad, genOn, o),
    gdx: genOn.books.find((b) => b.book === 'D1:GDX') as unknown as EmergencyVBook
  };
  const ledger = emergencyLedgerOf(genReplay);
  const ledgerEqualsProduction = isDeepStrictEqual(ledger, emergencyLedgerOf(prodOn));

  if (!ledgerEqualsProduction) fail(`${kind}: the generic emergency ledger differs from the production ledger`);

  // the GPU on the generic task (detail + risk), OFF and ON, against the generic CPU reference
  const ds = exportDataset(door, path.join(cacheDir, 'anchors'));

  await server.load(ds.file);

  const tasks: Task[] = [
    { k: `${kind}:OFF`, quad: base.quad, controls: base.controls, options: o, detail: true, risk: true },
    { k: `${kind}:ON`, quad: base.quad, controls: base.controls, options: o, detail: true, risk: true, emergency: em }
  ];
  const g = await server.evaluate(door, tasks, { returnTrades: true, returnSeries: true }, info.uuid);
  const gpu: Record<string, unknown> = {};

  for (const [i, t] of tasks.entries()) {
    const r = g.results[i]!;
    const x = i === 0 ? genOff : genOn;
    const rec = evaluateDetailEm(door, t.quad, t.controls, t.emergency ?? null, t.options, { cache: false });
    const env = envelopeOf(door, x, t.options);
    const gEnv = r.envelope ? [r.envelope.bankedDdMarked, r.envelope.bankedDdLiquidation, r.envelope.principalLossMarked, r.envelope.principalLossLiquidation] : null;
    const same = {
      status: r.status === 0,
      books: r.status === 0 && canonHash(x.books.map(bookView)) === canonHash(r.books.map(bookView)),
      pool: r.status === 0 && canonHash(poolView(x.result)) === canonHash(poolView(r.pool!)),
      record: r.status === 0 && canonHash(rec) === canonHash(r.record),
      envelope: JSON.stringify(env) === JSON.stringify(gEnv),
      emCounters:
        i === 0
          ? r.status === 0 && Object.keys(r.em).length === 0
          : r.status === 0 && isDeepStrictEqual(r.em['D1:GDX'], emLite((genOn.books.find((b) => b.book === 'D1:GDX') as unknown as EmergencyVBook).em))
    };
    const ok = Object.values(same).every(Boolean);
    const rr = r.record as { id: string; net: number; dd: number; em?: unknown } | null;

    if (!ok) fail(`${t.k}: GPU ≠ CPU ${JSON.stringify(same)} ${r.statusText}`);
    gpu[i === 0 ? 'off' : 'on'] = {
      identical: ok,
      checks: same,
      id: rr?.id ?? null,
      net: rr ? r2(rr.net) : null,
      em: rr?.em ?? null,
      envelope: gEnv
    };
  }
  if ((gpu.on as { id: string }).id !== emergencyId((gpu.off as { id: string }).id, em)) fail(`${kind}: the ON record identity is not em1(base id)`);

  // the anchor figures (brief §6)
  const figures = {
    offNet: r2(prodOff.rec.net),
    onNet: r2(prodOn.rec.net),
    onDd: details[SELECTED] ? r2(details[SELECTED]!.summary.dd) : null,
    worstGdxLiqLoss: details[SELECTED] ? r2(details[SELECTED]!.summary.worstGdxLiqLoss) : null
  };

  if (sealed) {
    const a = anchors[kind as keyof typeof anchors];

    if (figures.offNet !== a.off || figures.onNet !== a.on || figures.onDd !== a.onDd)
      fail(`${kind}: anchor figures ${JSON.stringify(figures)} ≠ ${JSON.stringify(a)}`);
  }

  const gdxEm = (genOn.books.find((b) => b.book === 'D1:GDX') as unknown as EmergencyVBook).em;

  report.push({
    endpoint: end,
    stage: kind,
    door: { name: door.name, from: door.from, to: door.to, sessions: door.sessions },
    dataPrefix: { through: end, sha256: prefix, equalsStudyPins: sealed ? pinsOk : 'n/a (not a sealed endpoint)' },
    genericEqualsProduction: genEqualsProduction,
    sealedDetails: details,
    lotChanges,
    figures,
    ledgerEqualsProduction,
    ledger: { counts: ledger.counts, exits: ledger.exits, episodes: ledger.episodes },
    emergencySummary: gdxEm.summary,
    gpu,
    seconds: (Date.now() - t0) / 1000
  });
  console.log(
    `${kind} ${end}: generic=production ${Object.values(genEqualsProduction).every(Boolean)}; sealed ${JSON.stringify(Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.identical])))}; figures ${JSON.stringify(figures)}; GPU ${JSON.stringify(Object.fromEntries(Object.entries(gpu).map(([k, v]) => [k, (v as { identical: boolean }).identical])))}; open at end ${gdxEm.summary.openAtEnd}; ${(Date.now() - t0) / 1000}s`
  );
  clearFixedBooks();
}
await server.close();

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(
  out,
  `${JSON.stringify(
    {
      kind: 'gpu-phase14 real-data replay anchors (production CPU path = generic CPU reference = GPU; generic = sealed study details)',
      t: new Date().toISOString(),
      runtime: engineRuntime(),
      binary: { path: path.relative(repoRoot, binary), sha256: binarySha },
      device: info.uuid,
      portfolio: { key: p.key, id: p.id, overlay: p.overlay, generic: em },
      results: report,
      failures
    },
    null,
    1
  )}\n`
);
console.log(failures ? `${failures} FAILURE(S)` : 'ALL ANCHORS VERIFIED');
process.exitCode = failures ? 1 : 0;
