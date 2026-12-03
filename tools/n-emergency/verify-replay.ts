// N/emergency integration — exact historical reproduction on the PRODUCTION path (brief §4). For each of the study's
// three endpoints it opens the window through the production door code (src/manual-eval/execute.ts: the door of
// `npm run manual-eval` and Strategy Lab), replays
//   OFF  N/original on the existing path (src/vg-l0-risk-metrics/engine.ts replay through overlayReplay with no overlay)
//        and, for the matcher's baseline context, on the study engine with policy null — both must be equal;
//   ON   N/emergency through src/gdx-emergency-overlay/engine.ts overlayReplay,
// then runs the STUDY's own analysis (src/d1-gdx-emergency-protection/analysis.ts analyzeRow, unchanged) on those runs and
// reduces each record to its detail exactly as the study's DetailWriter does. The detail must hash to the sealed per-row
// sha256 of the stage's row-detail map — every funded lot (MAE, principal loss, costs, interest), every D1·GDX virtual
// trade with its funding, every emergency trigger, every restriction event (new lows, closes, refusals, releases), every
// window and every match against the baseline. The only substitution is the door's display NAME (the production door is
// named after its own window and data versions; the study's after its pins), stated in the output; every other byte must
// agree. Non-official CPU diagnostic.
//   GPU_POLICY_PURPOSE=diagnostic tools/n-emergency/sandbox.sh node --no-maglev --experimental-transform-types \
//     tools/n-emergency/verify-replay.ts <reference details dir> <out json>
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { analyzeRow, baseContextOf, windowsFor } from '../../src/d1-gdx-emergency-protection/analysis.ts';
import { nOriginal, vOptions } from '../../src/d1-gdx-emergency-protection/context.ts';
import { rowById } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { type RowRun, clearFixedBooks, runRow } from '../../src/d1-gdx-emergency-protection/run.ts';
import { overlayReplay } from '../../src/gdx-emergency-overlay/engine.ts';
import { emergencyLedgerOf } from '../../src/gdx-emergency-overlay/ledger.ts';
import { nEmergency, studyRowFigures } from '../../src/gdx-emergency-overlay/portfolio.ts';
import { prefixThroughDate } from '../../src/lib/canonicalPrefix.ts';
import { type ManualRunPlan, openPlanDoor, planManualRun } from '../../src/manual-eval/execute.ts';
import { repoRoot } from '../../src/vg-d1-growth-joint/context.ts';
import { toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';

const [refDir, outFile] = process.argv.slice(2);
if (!refDir || !outFile) throw new Error('usage: verify-replay.ts <reference details dir> <out json>');

const SELECTED = 'E-T0975-AND-n01-r0100';
// stage-lib.ts identityKeys (d6d4a7cc), verbatim
const identityKeys = new Set(['stageKey', 'stage', 'stress', 'code', 'ms', 'id', 'index', 'family', 'tBps', 'n', 'rBps', 'effective']);
const maps = { DEV: 'development/row-detail-map.csv', VAL: 'validation/row-detail-map-VAL.csv', FINAL: 'final/row-detail-map-FINAL.csv' } as const;
const pinsOf = { DEV: { GDX: 'f78dbe2a1f88666b0095bde886903af4453df79147bc96da7dc916011ff5094c', VGT: 'c144619f0104403710098911b31cb1e84982ca6b724e29003a4ab40770bf9ecb' }, VAL: { GDX: '77dba9b21c4b684996283e7b8f17917696139f890441b1ca900d664b59ea5049', VGT: '2ee06310f2fa8926220fd9629c093ba77fe5d35fd2515da7f7c54caa50b5412e' }, FINAL: { GDX: 'f51150892f8688770fbed4373b846ee2a577528f5d68b4de715287edf44aa74c', VGT: '7a65befcf6f063c4d314a4f8e31ff3d4b8129f2596abd3a61557e07c7573b139' } } as const;
const ends = { DEV: '2024-12-31', VAL: '2026-10-30', FINAL: '2026-12-01' } as const;
const resultsDir = path.join(repoRoot, 'research', 'd1-gdx-emergency-protection', 'results');
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const r2 = (x: number) => Math.round(x * 100) / 100;
const pinnedOf = (kind: keyof typeof maps) =>
  new Map(
    fs.readFileSync(path.join(resultsDir, maps[kind]), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',') as [string, string])
  );

// the first differing paths of two JSON values (for a readable report on a mismatch)
const diffPaths = (a: unknown, b: unknown, p = '$', out: string[] = []): string[] => {
  if (out.length >= 12) return out;
  if (isDeepStrictEqual(a, b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];

    for (const k of keys) diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${p}.${k}`, out);
    return out;
  }
  out.push(`${p}: ${JSON.stringify(a)?.slice(0, 120)} ≠ ${JSON.stringify(b)?.slice(0, 120)}`);
  return out;
};

const detailOf = (rec: Record<string, unknown>, studyDoorName: string) => {
  const d = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));
  const door = d.door as { name: string };

  return { detail: { ...d, door: { ...door, name: studyDoorName } }, productionDoorName: door.name };
};

const withoutEm = <T extends object>(b: T) => {
  const { em, ...rest } = b as T & { em?: unknown };

  void em;
  return rest;
};

const planOf = (kind: keyof typeof maps): ManualRunPlan =>
  kind === 'VAL'
    ? planManualRun({ mode: 'research' }, 'continuous')
    : planManualRun({ mode: 'custom', from: '2016-01-04', to: ends[kind], execution: 'continuous' }, 'continuous');

const report: Record<string, unknown>[] = [];
let failures = 0;
const p = nEmergency();
const figures = studyRowFigures();

for (const kind of ['DEV', 'VAL', 'FINAL'] as const) {
  const t0 = Date.now();
  const plan = planOf(kind);
  const door = await openPlanDoor(plan, `n-emergency verification ${kind}`);
  const prefix = Object.fromEntries((['GDX', 'VGT'] as const).map((s) => [s, prefixThroughDate(path.join(repoRoot, 'data', s, 'data.csv'), ends[kind]).sha256]));
  const pinsOk = (['GDX', 'VGT'] as const).every((s) => prefix[s] === pinsOf[kind][s]);
  const windows = windowsFor(kind, door.to);
  const boundaries = [...new Set(windows.filter((w) => w.from !== null).map((w) => w.from!))];
  const pinned = pinnedOf(kind);
  const ref = (id: string) => JSON.parse(fs.readFileSync(path.join(refDir, kind, `${id}.detail.json`), 'utf8')) as Record<string, unknown>;
  const studyName = (ref('BASE').door as { name: string }).name;

  // OFF: the production path, and the study engine with policy null (the matcher's baseline needs its GDX provenance)
  clearFixedBooks();
  const off = overlayReplay(door, { base: p.subject.base, overlay: null }, { purpose: 'diagnostic', boundaries });
  const baseRun = runRow(door, nOriginal(), null, vOptions, boundaries);
  const offParity = {
    result: isDeepStrictEqual(off.result, baseRun.result),
    record: isDeepStrictEqual(off.rec, baseRun.rec),
    books: isDeepStrictEqual(off.books, baseRun.books.map((b) => (b.book === 'D1:GDX' ? withoutEm(b) : b)))
  };
  const ctx = baseContextOf(baseRun);

  // ON: production
  const on = overlayReplay(door, p.subject, { purpose: 'diagnostic', boundaries });
  const onRun: RowRun = { door, options: on.options, books: on.books, gdx: on.gdx!, result: on.result, rec: on.rec, ledger: toLedger(on) };
  const ledger = emergencyLedgerOf(on);

  const details: Record<string, Record<string, unknown>> = {};

  for (const [id, run] of [['BASE', baseRun], [SELECTED, onRun]] as const) {
    const rec = analyzeRow(rowById(id), run, ctx, windows) as unknown as Record<string, unknown>;
    const { detail, productionDoorName } = detailOf(rec, studyName);
    const json = JSON.stringify(detail);
    const h = sha(json);

    details[id] = detail;
    const ok = h === pinned.get(id);
    const diffs = ok ? [] : diffPaths(detail, ref(id));

    if (!ok) failures++;
    const s = detail.summary as Record<string, number>;
    report.push({
      endpoint: ends[kind],
      stage: kind,
      id,
      door: { production: productionDoorName, study: studyName, from: door.from, to: door.to, sessions: door.sessions },
      dataPrefix: { through: ends[kind], sha256: prefix, equalsStudyPins: pinsOk },
      detailSha256: h,
      pinnedSha256: pinned.get(id) ?? null,
      byteIdentical: ok,
      diffs,
      net: r2(s.net),
      dd: r2(s.dd),
      lots: s.lots,
      worstGdxLiqLoss: r2(s.worstGdxLiqLoss)
    });
    console.log(`${ok ? 'BYTE-IDENTICAL' : 'MISMATCH      '} ${kind} ${ends[kind]} ${id.padEnd(22)} net ${r2(s.net)} dd ${r2(s.dd)} lots ${s.lots} worst GDX liq ${r2(s.worstGdxLiqLoss)} sha ${h.slice(0, 16)} (pinned ${pinned.get(id)?.slice(0, 16)})${diffs.length ? `\n   ${diffs.join('\n   ')}` : ''}`);
  }
  // funded positions matched by provenance (book; D1·GDX by its setup: kind, arming instant, reference and anchor highs;
  // the other books by their entry instant, their virtual books being identical in both runs), never by lot ordinal
  type LotRow = { lot: number; book: string; entryUtc: string; exitUtc: string | null; exitReason: string; net: number; maeSigned: number | null; principalLossLiq: number; setup: { kind: string; armedUtc: string; referenceHigh: number; anchorHigh: number } | null };
  const keyOf = (l: LotRow) => (l.book === 'D1:GDX' && l.setup ? `${l.book}|${l.setup.kind}|${l.setup.armedUtc}|${l.setup.referenceHigh}|${l.setup.anchorHigh}` : `${l.book}|${l.entryUtc}`);
  const baseLots = new Map((details.BASE!.lots as LotRow[]).map((l) => [keyOf(l), l]));
  const rowLots = details[SELECTED]!.lots as LotRow[];
  const changed = rowLots
    .filter((l) => {
      const b = baseLots.get(keyOf(l));

      return !b || b.exitUtc !== l.exitUtc || b.exitReason !== l.exitReason || b.net !== l.net;
    })
    .map((l) => {
      const b = baseLots.get(keyOf(l)) ?? null;

      return {
        lot: l.lot,
        book: l.book,
        entryUtc: l.entryUtc,
        base: b && { lot: b.lot, exitUtc: b.exitUtc, exitReason: b.exitReason, net: r2(b.net), mae: b.maeSigned === null ? null : r2(b.maeSigned), principalLossLiq: r2(b.principalLossLiq) },
        row: { exitUtc: l.exitUtc, exitReason: l.exitReason, net: r2(l.net), mae: l.maeSigned === null ? null : r2(l.maeSigned), principalLossLiq: r2(l.principalLossLiq) }
      };
    });
  const lotChanges = { funded: rowLots.length, unchanged: rowLots.length - changed.length, onlyInBase: [...baseLots.keys()].filter((k) => !rowLots.some((l) => keyOf(l) === k)).length, changed };

  console.log(`  ${kind}: funded positions by provenance: ${lotChanges.unchanged} unchanged, ${changed.length} changed (${changed.map((c) => `lot ${c.lot} ${c.base?.net ?? '—'} → ${c.row.net} ${c.row.exitReason}`).join('; ')}), ${lotChanges.onlyInBase} only in N/original`);
  if (!pinsOk) failures++;
  if (!offParity.result || !offParity.record || !offParity.books) failures++;
  report.push({ endpoint: ends[kind], stage: kind, offParity, ledgerCounts: ledger.counts, lotChanges, seconds: (Date.now() - t0) / 1000 });
  console.log(`  ${kind}: data prefixes = the study's pins: ${pinsOk}; OFF parity (production path = study engine with policy null): ${JSON.stringify(offParity)}; ledger ${JSON.stringify(ledger.counts)}`);
  clearFixedBooks();
}

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(
  outFile,
  `${JSON.stringify({ kind: 'n-emergency exact historical reproduction (production path vs the sealed study details)', portfolio: { key: p.key, id: p.id, overlay: p.overlay, studyRow: p.studyRow }, sealedFigures: { hist_net: figures.validation.hist_net, full_net: figures.final.full_net, full_dd: figures.final.full_dd }, results: report, failures }, null, 1)}\n`
);
if (failures) {
  console.error(`${failures} failure(s)`);
  process.exitCode = 1;
} else console.log('ALL ENDPOINTS BYTE-IDENTICAL to the sealed study details (door display name normalized); OFF parity exact');
