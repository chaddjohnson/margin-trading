// S4c: seal the formal validation (PROTOCOL.md §11): every one of the 4,239 frozen rows on VAL (2016-01-04 → 2026-10-30,
// one continuous run each, boundary 2024-12-31), the validation-window and historical figures, the behaviour
// preservation through 2026-10-30, and the reconciliation of each row's development prefix with its frozen S2 record.
//   seal-validation.ts --in <S4 grid dir> [--seal]
import fs from 'node:fs';
import path from 'node:path';
import { grid, EXPECTED_ROWS } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { anchors, repoRoot, resultsDir, sha256File } from '../../src/d1-gdx-emergency-protection/context.ts';
import { files } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { argOf, codeDigest, gitHead, seal } from './common.ts';
import { type Any, DetailWriter, csv, prefixFacts, r2, readDetails, readMap, readShards, reconcilePrefix } from './stage-lib.ts';

const inDir = argOf('in');
const outDir = argOf('out', path.join(resultsDir, 'validation'));
const freeze = JSON.parse(fs.readFileSync(files.freeze, 'utf8')) as Any;
const code = codeDigest().digest;

if (code !== freeze.code) throw new Error('the evaluation code differs from the frozen development code');
fs.mkdirSync(outDir, { recursive: true });

// the frozen development facts through 2024-12-31, per row
const devMap = readMap(path.join(repoRoot, freeze.outputs.rowDetailMap.file));
const devFacts = await readDetails(path.join(repoRoot, freeze.outputs.details.file), (d) => prefixFacts(d, '2024-12-31'));
const writer = new DetailWriter(path.join(outDir, 'details-VAL.jsonl.gz'), path.join(outDir, 'row-detail-map-VAL.csv'));
const flat = new Map<string, Any>();
const reconIssues: Record<string, string[]> = {};

const stageKey = readShards(inDir, (rec) => {
  if (rec.code !== code) throw new Error(`${rec.id}: code`);
  if (flat.has(rec.id)) throw new Error(`duplicate ${rec.id}`);

  const wv = (rec.windows as Any[]).find((w) => w.name === 'validation')!;
  const wh = (rec.windows as Any[]).find((w) => w.name === 'historical')!;
  const s = rec.summary;
  const mh = rec.matching.historical;
  const h = mh.harm;
  const inVal = (d: string | null) => d !== null && d > '2024-12-31';
  const emVal = (rec.gdxVirtual as Any[]).filter((v) => v.emergencyExit && inVal(v.emergencyExit.session));
  const rsVal = (rec.restriction.episodes as Any[]).filter((e) => inVal(e.armed.date));
  const valLots = (rec.lots as Any[]).filter((l) => inVal(l.entryDate));
  const gdxVal = valLots.filter((l) => l.book === 'D1:GDX');
  const issues = reconcilePrefix(devFacts.get(devMap.get(rec.id)!)!, prefixFacts(rec, '2024-12-31'));

  if (issues.length) reconIssues[rec.id] = issues;
  flat.set(rec.id, {
    val_change: r2(wv.change),
    val_startEquity: r2(wv.startEquity),
    val_resetDd: r2(wv.resetDd),
    val_resetDdLiq: r2(wv.resetDdLiq),
    val_bankedDd: r2(wv.bankedDd),
    val_bankedDdLiq: r2(wv.bankedDdLiq),
    val_realizedDd: r2(wv.realizedDd),
    val_gdx: r2(wv.byBook['D1:GDX'] ?? 0),
    val_vgt: r2(wv.byBook['D1:VGT'] ?? 0),
    val_growth: r2(wv.byBook['G:VGT'] ?? 0),
    val_lotsEntered: wv.lotsEntered,
    val_emVirtual: emVal.length,
    val_emFunded: emVal.filter((v) => v.funded).length,
    val_rsActivations: rsVal.length,
    val_rsRefusedSessions: rsVal.reduce((a, e) => a + e.refusals.length, 0),
    val_worstGdxLiqLossEntered: r2(Math.max(0, ...gdxVal.map((l) => l.principalLossLiq))),
    val_worstRealizedGdxEntered: r2(Math.min(0, ...gdxVal.filter((l) => !l.open).map((l) => l.net))),
    hist_net: r2(s.net),
    hist_dd: r2(s.dd),
    hist_ddLiq: r2(s.ddLiq),
    hist_bankedDd: r2(s.bankedDd),
    hist_lots: s.lots,
    hist_worstGdxLiqLoss: r2(s.worstGdxLiqLoss),
    hist_worstD1LiqLoss: r2(s.worstD1LiqLoss),
    hist_worstRealizedGdx: r2(s.worstRealizedGdx),
    hist_emVirtual: s.emergency.virtualExits,
    hist_emFunded: s.emergency.fundedExits,
    hist_rsActivations: s.restriction.activations,
    hist_rsOpenAtEnd: s.restriction.openAtEnd ? 1 : 0,
    hist_openLotAtEnd: s.openAtEnd ? `${s.openAtEnd.book} lot ${s.openAtEnd.lot} mark ${r2(s.openAtEnd.mark)}` : null,
    hist_winners: h.winners,
    hist_harmedOrEliminated: h.harmedOrEliminated,
    hist_harmed: h.harmed,
    hist_eliminated: h.eliminated,
    hist_harmDollars: r2(h.harmDollars),
    hist_changedTrades: h.changedTrades,
    hist_identicalTrades: h.identicalTrades,
    hist_newLots: h.newLots,
    hist_losersImproved: h.losersImproved,
    hist_losersWorsened: h.losersWorsened,
    hist_clsPreventedRestriction: mh.counts['prevented by new restriction'] ?? 0,
    hist_clsDisplaced: mh.counts['displaced by allocator occupancy'] ?? 0,
    hist_clsAmbiguous: mh.counts.ambiguous ?? 0,
    hist_signature: rec.signature,
    val_reconDevPrefix: issues.length === 0 ? 'exact' : `MISMATCH: ${issues.slice(0, 3).join('; ')}`,
    val_detailSha256: writer.add(rec)
  });
});
const outputsDetails = await writer.close();

if (flat.size !== EXPECTED_ROWS) throw new Error(`${flat.size} rows`);

const base = flat.get('BASE')!;
const catalog = grid().map((r) => {
  const x = flat.get(r.id);

  if (!x) throw new Error(`missing ${r.id}`);
  return {
    id: r.id,
    family: r.family,
    tBps: r.tBps,
    n: r.n,
    rBps: r.rBps,
    ...x,
    val_deltaChange: r2(x.val_change - base.val_change),
    hist_deltaNet: r2(x.hist_net - base.hist_net),
    hist_identicalToBase: x.hist_signature === base.hist_signature ? 1 : 0
  };
});
const anchorChecks = {
  net: Math.round(base.hist_net * 100) === Math.round(anchors.validation.net * 100),
  dd: Math.round(base.hist_dd * 100) === Math.round(anchors.validation.dd * 100),
  lots: base.hist_lots === anchors.validation.lots
};
const outputs = { catalog: csv(catalog, path.join(outDir, 'catalog-VAL.csv')), ...outputsDetails };
const record = {
  kind: 'd1gep validation record',
  statement: 'The single formal validation of every frozen logical row (non-official CPU diagnostic; previously examined history, not an untouched holdout). Descriptive only: it changes no ordering, row, rule or label.',
  sealedAt: new Date().toISOString(),
  head: gitHead(),
  stageKey,
  code,
  freeze: { file: path.relative(repoRoot, files.freeze), sha256: sha256File(files.freeze) },
  authorization: { file: path.relative(repoRoot, files.authorization), sha256: sha256File(files.authorization) },
  rows: catalog.length,
  baseline: { historicalNet: base.hist_net, historicalDd: base.hist_dd, lots: base.hist_lots, validationChange: base.val_change, validationResetDd: base.val_resetDd, anchorChecks },
  reconciliation: { rows: catalog.length, exact: catalog.length - Object.keys(reconIssues).length, issues: reconIssues },
  outputs
};

console.log(JSON.stringify({ ...record, reconciliation: { ...record.reconciliation, issues: Object.keys(reconIssues).length } }, null, 1));
if (!Object.values(anchorChecks).every(Boolean)) console.error('WARNING: the baseline does not reproduce the validation anchors');
if (process.argv.includes('--seal')) console.log('sealed', seal(files.validation, record));
