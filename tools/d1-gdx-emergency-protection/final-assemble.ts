// S5c: the final assembly (PROTOCOL.md §11–§13; report-only, manual post-validation evaluation after 2026-10-30):
// reads the FINAL row records (one continuous run per row through the pinned endpoint), reconciles each row's
// development prefix with its frozen S2 record and its historical prefix (through 2026-10-30) with its sealed S4 record,
// evaluates the lot-45 episode by the predeclared correspondence rule (PROTOCOL.md §12), and writes the complete
// all-configurations table (CSV + JSONL, exactly 4,239 rows), the final catalog, the episode table, the content-addressed
// final detail bundle and a sealed manifest.
//   final-assemble.ts --in <S5 grid dir> [--seal]
import fs from 'node:fs';
import path from 'node:path';
import { grid, EXPECTED_ROWS } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { anchors, repoRoot, resultsDir, sha256File } from '../../src/d1-gdx-emergency-protection/context.ts';
import { files } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { argOf, codeDigest, gitHead, seal } from './common.ts';
import { type Any, DetailWriter, csv, prefixFacts, r2, readDetails, readMap, readShards, reconcilePrefix } from './stage-lib.ts';

const inDir = argOf('in');
const outDir = argOf('out', path.join(resultsDir, 'final'));
const freeze = JSON.parse(fs.readFileSync(files.freeze, 'utf8')) as Any;
const validation = JSON.parse(fs.readFileSync(files.validation, 'utf8')) as Any;
const vintage = JSON.parse(fs.readFileSync(files.vintage, 'utf8')) as Any;
const code = codeDigest().digest;

if (code !== freeze.code) throw new Error('the evaluation code differs from the frozen code');
fs.mkdirSync(outDir, { recursive: true });

// ----- the frozen earlier stages -----

const devMap = readMap(path.join(repoRoot, freeze.outputs.rowDetailMap.file));
const devFacts = await readDetails(path.join(repoRoot, freeze.outputs.details.file), (d) => prefixFacts(d, '2024-12-31'));
const valMap = readMap(path.join(repoRoot, validation.outputs.rowDetailMap.file));
const valFacts = await readDetails(path.join(repoRoot, validation.outputs.details.file), (d) => prefixFacts(d, '2026-10-30'));

// ----- the lot-45 episode rule (PROTOCOL.md §12) -----

const EP_START = '2026-11-11 16:00:00'; // the 2026-11-11 close (ET)
const EP_END = '2026-11-20 16:00:00'; // the 2026-11-20 close (ET)
const etFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const etOf = (iso: string | null) => {
  if (!iso) return null;

  const p = Object.fromEntries(etFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));

  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}:${p.second}`;
};
const cent = (x: number) => Math.round(x * 100);

interface Reference {
  lot: Any;
  vid: number;
  H: number;
  armedEt: string;
  decisionEt: string;
}

let reference: Reference | null = null;

const referenceOf = (rec: Any): Reference => {
  const lot = (rec.lots as Any[]).find((l) => l.book === 'D1:GDX' && (l.entryEt as string).startsWith(anchors.lot45.entryEt));

  if (!lot) throw new Error('the lot-45 reference (D1·GDX entry 2026-11-12 09:33 ET) is not in the baseline run');

  const checks = {
    entryRaw: cent(lot.entryRaw) === cent(anchors.lot45.entryRaw),
    exit: (lot.exitEt as string | null)?.startsWith(anchors.lot45.exitEt) ?? false,
    exitRaw: Math.abs(lot.exitRaw - anchors.lot45.exitRaw) < 1e-4,
    net: cent(lot.net) === cent(anchors.lot45.net)
  };

  if (!Object.values(checks).every(Boolean)) throw new Error(`the lot-45 reference differs from the committed figures: ${JSON.stringify({ checks, lot })}`);

  const v = (rec.gdxVirtual as Any[]).find((x) => x.id === lot.vid)!;

  return { lot, vid: lot.vid, H: v.referenceHigh, armedEt: etOf(v.armedUtc)!, decisionEt: v.decisionEt };
};

const intersects = (a0: string | null, a1: string | null, b0: string, b1: string) => a0 !== null && a0 <= b1 && (a1 === null || a1 >= b0);

const episodeOf = (rec: Any, ref: Reference) => {
  const lotsByVid = new Map((rec.lots as Any[]).filter((l) => l.book === 'D1:GDX').map((l) => [l.vid, l]));
  const sameProv = (rec.gdxVirtual as Any[]).filter((v) => cent(v.referenceHigh) === cent(ref.H) && (etOf(v.armedUtc) ?? '') <= EP_END);
  const cands = sameProv
    .filter((v) => v.decisionEt !== null && v.decisionEt <= EP_END)
    .filter((v) => {
      const lot = lotsByVid.get(v.id);

      return lot ? intersects(lot.entryEt, lot.exitEt, ref.armedEt, EP_END) : v.decisionEt >= ref.armedEt && v.decisionEt <= EP_END;
    })
    .sort((a, b) => (a.decisionEt < b.decisionEt ? -1 : 1));
  const gdxLotsInWindow = (rec.lots as Any[]).filter((l) => l.book === 'D1:GDX' && intersects(l.entryEt, l.exitEt, EP_START, EP_END));
  const refusedInWindow = (rec.gdxVirtual as Any[]).filter((v) => v.allocator === 'refused' && v.decisionEt >= EP_START && v.decisionEt <= EP_END);
  // the new restriction and the incumbent decline gate around the window
  const rEps = rec.restriction.episodes as Any[];
  const inWin = (d: string) => d >= '2026-11-12' && d <= '2026-11-20';
  const rRefusals = rEps.flatMap((e) => e.refusals as Any[]).filter((x) => inWin(x.date));
  const rActiveAtStart = rEps.some((e) => e.armed.date <= '2026-11-11' && (e.released === null || e.released.date >= '2026-11-11'));
  const gRefusals = (rec.restriction.gateRefusals as Any[]).filter((x) => inWin(x.date));
  const gEvents = rec.restriction.gate.events as Any[];
  const gBlockedAtStart = (() => {
    let blocked = false;

    for (const e of gEvents) {
      if (e.date > '2026-11-11') break;
      if (e.type === 'block engaged') blocked = true;
      if (e.type === 'episode end') blocked = false;
    }
    return blocked;
  })();
  let state: string;
  let ambiguous = false;
  let matchedBy = 'decision-provenance-and-time';
  let primary: Any | null = null;

  if (cands.length) {
    primary = cands[0]!;
    ambiguous = cands.length > 1;
    state = lotsByVid.has(primary.id) ? 'entered' : primary.allocator === 'refused' ? 'displaced' : 'rejected';
  } else if (gdxLotsInWindow.length || refusedInWindow.length) {
    matchedBy = 'time-only';
    ambiguous = true;
    primary = (gdxLotsInWindow.length ? (rec.gdxVirtual as Any[]).find((v) => v.id === gdxLotsInWindow[0]!.vid) : refusedInWindow[0]) ?? null;
    state = gdxLotsInWindow.length ? 'entered (time-only)' : 'displaced (time-only)';
  } else if (rRefusals.length || rActiveAtStart || gRefusals.length || gBlockedAtStart) {
    matchedBy = 'none';
    state = 'restriction-blocked';
  } else {
    matchedBy = 'none';
    state = 'no-corresponding-trade';
  }

  const lot = primary ? (lotsByVid.get(primary.id) ?? null) : null;
  const refNet = ref.lot.net as number;
  const outcome =
    lot === null
      ? 'avoided (not entered)'
      : lot.entryEt === ref.lot.entryEt && Math.abs(lot.net - refNet) <= 1
        ? 'unchanged'
        : lot.net >= 0
          ? 'avoided (entered, net ≥ 0)'
          : lot.net > refNet + 1
            ? 'reduced'
            : lot.net < refNet - 1
              ? 'worsened'
              : 'unchanged (different entry)';
  const cause =
    lot === null
      ? state.startsWith('restriction') ? 'restricted-entry' : state.startsWith('displaced') ? 'portfolio-path' : state === 'no-corresponding-trade' ? 'altered-entry' : 'not-attributable'
      : lot.entryEt === ref.lot.entryEt
        ? lot.exitEt === ref.lot.exitEt
          ? 'none'
          : 'exit'
        : 'altered-entry';
  const ew = (rec.windows as Any[]).find((w) => w.name === 'episode')!;
  const pw = (rec.windows as Any[]).find((w) => w.name === 'postValidation')!;
  const em = lot?.emergency ?? null;
  const firstEmT = gdxLotsInWindow.filter((l) => l.emergency).map((l) => l.exitEt as string).sort()[0] ?? null;
  const reentries = firstEmT ? gdxLotsInWindow.filter((l) => l.entryEt > firstEmT) : [];
  const rArmedIn = rEps.filter((e) => inWin(e.armed.date)).map((e) => ({ date: e.armed.date, trade: e.armed.trade, source: lotsByVid.has(e.armed.trade) ? 'funded' : 'virtual (unfunded)', exitRaw: e.armed.exitRaw, released: e.released ? `${e.released.date} (${e.released.reason})` : e.openAtEnd ? `open at end (age ${e.openAtEnd.age}, low ${e.openAtEnd.low})` : null }));

  return {
    state,
    matchedBy,
    ambiguous,
    candidates: cands.length,
    entered: lot !== null,
    entryEt: lot?.entryEt ?? null,
    entryRaw: lot?.entryRaw ?? null,
    principal: lot?.principal ?? null,
    exitEt: lot?.exitEt ?? null,
    exitRaw: lot?.exitRaw ?? null,
    exitReason: lot?.exitReason ?? null,
    net: lot ? r2(lot.net) : null,
    maeSigned: lot ? r2(lot.maeSigned) : null,
    maeEt: lot?.maeEt ?? null,
    principalLossMarked: lot ? r2(lot.principalLossMarked) : null,
    principalLossLiq: lot ? r2(lot.principalLossLiq) : null,
    emergencyExecuted: em !== null,
    emergencyTriggerEt: em ? etOf(new Date(em.triggerT * 1000).toISOString()) : null,
    emergencyFillEt: em ? etOf(new Date(em.fillT * 1000).toISOString()) : null,
    emergencyFillRaw: em ? em.fillRaw : null,
    emergencyKind: em ? em.kind : null,
    emergencyLossAtLevel: em ? em.lossAtLevel : null,
    emergencyLossAtTriggerLow: em ? em.lossAtTriggerLow : null,
    emergencyLossAtFill: em ? em.lossAtFill : null,
    initialLossAvoided: lot ? r2(lot.net - refNet) : null,
    outcome,
    cause,
    displacedBy: state.startsWith('displaced') ? (primary?.refusedBecause ?? null) : null,
    windowGdx: r2(ew.byBook['D1:GDX'] ?? 0),
    windowVgt: r2(ew.byBook['D1:VGT'] ?? 0),
    windowGrowth: r2(ew.byBook['G:VGT'] ?? 0),
    windowPortfolio: r2(ew.change),
    windowResetDd: r2(ew.resetDd),
    windowGdxLots: gdxLotsInWindow.length,
    windowGdxLotsNet: r2(gdxLotsInWindow.reduce((a, l) => a + l.windows.episode, 0)),
    windowGdxLotsDetail: gdxLotsInWindow.map((l) => `${l.entryEt.slice(5, 16)}→${l.exitEt ? l.exitEt.slice(5, 16) : 'open'} ${l.exitReason} ${r2(l.net)}`).join('; '),
    reentriesAfterEmergency: reentries.length,
    reentriesNet: r2(reentries.reduce((a, l) => a + l.windows.episode, 0)),
    restrictionsArmedInWindow: rArmedIn.length,
    restrictionsArmedDetail: rArmedIn.map((x) => `${x.date} trade ${x.trade} ${x.source} → ${x.released ?? 'still active'}`).join('; '),
    restrictionRefusedSessions: rRefusals.length,
    restrictionActiveAtStart: rActiveAtStart,
    gateRefusedSessions: gRefusals.length,
    gateBlockedAtStart: gBlockedAtStart,
    postValidationGdx: r2(pw.byBook['D1:GDX'] ?? 0),
    postValidationPortfolio: r2(pw.change),
    postValidationResetDd: r2(pw.resetDd)
  };
};

// ----- read FINAL -----

const writer = new DetailWriter(path.join(outDir, 'details-FINAL.jsonl.gz'), path.join(outDir, 'row-detail-map-FINAL.csv'));
const flat = new Map<string, Any>();
const ep = new Map<string, Any>();
const recon: Record<string, string[]> = {};
const nearThreshold: Any[] = [];
const recs: Any[] = [];

const stageKey = readShards(inDir, (rec) => {
  if (rec.code !== code) throw new Error(`${rec.id}: code`);
  if (flat.has(rec.id)) throw new Error(`duplicate ${rec.id}`);
  if (rec.id === 'BASE') reference = referenceOf(rec);
  recs.push({ id: rec.id, rec: null }); // order only

  const issues = [
    ...reconcilePrefix(devFacts.get(devMap.get(rec.id)!)!, prefixFacts(rec, '2024-12-31')).map((x) => `dev: ${x}`),
    ...reconcilePrefix(valFacts.get(valMap.get(rec.id)!)!, prefixFacts(rec, '2026-10-30')).map((x) => `val: ${x}`)
  ];

  if (issues.length) recon[rec.id] = issues;

  const W = (n: string) => (rec.windows as Any[]).find((w) => w.name === n)!;
  const post = W('postValidation');
  const pre = W('preEpisode');
  const full = W('full');
  const s = rec.summary;
  const mPre = rec.matching.throughPreEpisode.harm;
  const mFull = rec.matching.full.harm;
  const inPost = (d: string | null) => d !== null && d > '2026-10-30';
  const emPost = (rec.gdxVirtual as Any[]).filter((v) => v.emergencyExit && inPost(v.emergencyExit.session));
  const rsPost = (rec.restriction.episodes as Any[]).filter((e) => inPost(e.armed.date));

  flat.set(rec.id, {
    post_change: r2(post.change),
    post_resetDd: r2(post.resetDd),
    post_gdx: r2(post.byBook['D1:GDX'] ?? 0),
    post_vgt: r2(post.byBook['D1:VGT'] ?? 0),
    post_growth: r2(post.byBook['G:VGT'] ?? 0),
    post_emVirtual: emPost.length,
    post_emFunded: emPost.filter((v) => v.funded).length,
    post_rsActivations: rsPost.length,
    pre_change: r2(pre.change),
    full_net: r2(s.net),
    full_dd: r2(s.dd),
    full_ddLiq: r2(s.ddLiq),
    full_bankedDdLiq: r2(s.bankedDdLiq),
    full_realizedDd: r2(s.realizedDd),
    full_lots: s.lots,
    full_worstGdxLiqLoss: r2(s.worstGdxLiqLoss),
    full_worstGdxLiqLossDate: s.worstGdxLiqLossDate,
    full_worstRealizedGdx: r2(s.worstRealizedGdx),
    full_worstD1LiqLoss: r2(s.worstD1LiqLoss),
    full_emVirtual: s.emergency.virtualExits,
    full_emFunded: s.emergency.fundedExits,
    full_rsActivations: s.restriction.activations,
    full_rsFromFunded: s.restriction.fromFunded,
    full_rsFromUnfunded: s.restriction.fromUnfunded,
    full_rsOpenAtEnd: s.restriction.openAtEnd ? `age ${s.restriction.openAtEnd.age} sessions, low ${s.restriction.openAtEnd.low}` : null,
    full_openLotAtEnd: s.openAtEnd ? `${s.openAtEnd.book} lot ${s.openAtEnd.lot} mark ${r2(s.openAtEnd.mark)}` : null,
    full_check: r2(full.change - s.net),
    preEp_harmedOrEliminated: mPre.harmedOrEliminated,
    preEp_harmDollars: r2(mPre.harmDollars),
    preEp_changedTrades: mPre.changedTrades,
    full_harmedOrEliminated: mFull.harmedOrEliminated,
    full_harmDollars: r2(mFull.harmDollars),
    full_changedTrades: mFull.changedTrades,
    full_signature: rec.signature,
    final_reconciliation: issues.length === 0 ? 'exact' : `MISMATCH: ${issues.slice(0, 3).join('; ')}`,
    final_detailSha256: writer.add(rec)
  });
  ep.set(rec.id, rec); // episode evaluated after the reference is known (BASE may not be first)

  // near-threshold incumbent winners and losers (BASE's D1·GDX funded lots marking ≥ 6 % liquidation loss)
  if (rec.id === 'BASE')
    for (const l of rec.lots as Any[])
      if (l.book === 'D1:GDX' && l.principalLossLiqPct >= 0.06)
        nearThreshold.push({ lot: l.lot, entryEt: l.entryEt, exitEt: l.exitEt, exitReason: l.exitReason, net: r2(l.net), principalLossLiq: r2(l.principalLossLiq), principalLossLiqPct: Math.round(l.principalLossLiqPct * 1e4) / 1e4, principalLossDate: l.principalLossDate, maeSigned: r2(l.maeSigned) });
});

const ref0 = reference as Reference | null;

if (!ref0) throw new Error('BASE missing');

const theRef: Reference = ref0;

// the episode per row (needs the reference); the per-row record objects are then released
const epRows = new Map<string, Any>();

for (const [id, rec] of ep) epRows.set(id, episodeOf(rec, theRef));
ep.clear();

const outputsDetails = await writer.close();

const dry = process.env.D1GEP_DRY === '1'; // scratch tests only: assemble the rows present

if (flat.size !== EXPECTED_ROWS && !dry) throw new Error(`${flat.size} rows`);

// ----- the complete table -----

const readCsv = (file: string) => {
  const [head, ...lines] = fs.readFileSync(file, 'utf8').trim().split('\n');
  const cols = head!.split(',');
  const parse = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;

    for (let i = 0; i < line.length; i++) {
      const c = line[i]!;

      if (q) {
        if (c === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') {
        out.push(cur);
        cur = '';
      } else cur += c;
    }
    out.push(cur);
    return out;
  };

  return new Map(lines.map((l) => {
    const v = parse(l);
    const o = Object.fromEntries(cols.map((c, i) => [c, v[i] === '' ? null : v[i]]));

    return [o.id as string, o];
  }));
};
const dev = readCsv(path.join(repoRoot, freeze.outputs.catalog.file));
const val = readCsv(path.join(repoRoot, validation.outputs.catalog.file));
const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));
const B = { dev: dev.get('BASE')!, val: val.get('BASE')!, fin: flat.get('BASE')!, ep: epRows.get('BASE')! };
const all = grid().filter((r) => !dry || flat.has(r.id)).map((r) => {
  const d = dev.get(r.id)!;
  const v = val.get(r.id)!;
  const f = flat.get(r.id)!;
  const e = epRows.get(r.id)!;
  const noneId = r.tBps === null ? null : `E-T${String(r.tBps).padStart(4, '0')}-NONE`;
  const none = noneId ? (epRows.get(noneId) ?? null) : null;
  const devRet = num(d.dev_net)! / num(B.dev.dev_net)!;
  const fullRet = f.full_net / B.fin.full_net;
  const a = e.outcome === 'reduced' || e.outcome === 'avoided (entered, net ≥ 0)';
  const aNotEntered = e.outcome === 'avoided (not entered)';
  const b = e.windowGdx > B.ep.windowGdx + 1;
  const dd = num(v.hist_harmedOrEliminated) === 0;
  const o: Any = {
    id: r.id,
    index: r.index,
    family: r.family,
    tBps: r.tBps,
    T_percent: r.tBps === null ? null : r.tBps / 100,
    n: r.n,
    rBps: r.rBps,
    r_percent: r.rBps === null ? null : r.rBps / 100,
    effective: r.effective,
    effectiveHash: r.effectiveHash,
    exact8pct: r.tBps === 800 ? 1 : 0
  };

  for (const [k, x] of Object.entries(d)) if (!(k in o)) o[k] = x;
  for (const [k, x] of Object.entries(v)) if (!(k in o)) o[k] = x;
  for (const [k, x] of Object.entries(f)) o[k] = x;
  for (const [k, x] of Object.entries(e)) o[`lot45_${k}`] = x;
  Object.assign(o, {
    pre_deltaChange: r2(f.pre_change - B.fin.pre_change),
    post_deltaChange: r2(f.post_change - B.fin.post_change),
    full_deltaNet: r2(f.full_net - B.fin.full_net),
    full_netRetention: Math.round(fullRet * 1e6) / 1e6,
    dev_netRetentionCheck: Math.round(devRet * 1e6) / 1e6,
    lot45_windowGdxVsBase: r2(e.windowGdx - B.ep.windowGdx),
    lot45_windowGdxVsSameTNone: none ? r2(e.windowGdx - none.windowGdx) : null,
    lot45_windowPortfolioVsBase: r2(e.windowPortfolio - B.ep.windowPortfolio),
    lot45_initialLossAvoidedGivenBack: e.initialLossAvoided !== null && e.initialLossAvoided > 1 && e.windowGdx < B.ep.windowGdx - 1 ? 1 : 0,
    int_a_reducesTradeLoss: a ? 1 : 0,
    int_a_notEntered: aNotEntered ? 1 : 0,
    int_b_reducesEpisodeLoss: b ? 1 : 0,
    int_c_both: (a || aNotEntered) && b ? 1 : 0,
    int_d_noPriorWinnerHarmedThrough20261030: dd ? 1 : 0,
    int_e_jointWith95pctRetention: (a || aNotEntered) && b && dd && devRet >= 0.95 && fullRet >= 0.95 ? 1 : 0
  });
  return o;
});
const intersections = (rows: Any[]) => ({
  rows: rows.length,
  a_reducesCorrespondingTradeLoss_entered: rows.filter((x) => x.int_a_reducesTradeLoss).length,
  a_correspondingTradeNotEntered: rows.filter((x) => x.int_a_notEntered).length,
  b_reducesCumulativeGdxEpisodeLoss: rows.filter((x) => x.int_b_reducesEpisodeLoss).length,
  c_both: rows.filter((x) => x.int_c_both).length,
  d_harmsNoPriorWinnerThrough20261030: rows.filter((x) => x.int_d_noPriorWinnerHarmedThrough20261030).length,
  e_jointWith95pctDevAndFullRetention: rows.filter((x) => x.int_e_jointWith95pctRetention).length,
  outcomes: Object.fromEntries([...new Set(rows.map((x) => x.lot45_outcome))].map((k) => [k, rows.filter((x) => x.lot45_outcome === k).length])),
  states: Object.fromEntries([...new Set(rows.map((x) => x.lot45_state))].map((k) => [k, rows.filter((x) => x.lot45_state === k).length])),
  ambiguous: rows.filter((x) => x.lot45_ambiguous).length
});
const policyRows = all.filter((x) => x.family !== 'BASE');
const outputs = {
  allConfigurationsCsv: csv(all, path.join(outDir, 'all-configurations.csv')),
  allConfigurationsJsonl: (() => {
    const f = path.join(outDir, 'all-configurations.jsonl');

    fs.writeFileSync(f, `${all.map((x) => JSON.stringify(x)).join('\n')}\n`);
    return { file: path.relative(repoRoot, f), rows: all.length, sha256: sha256File(f) };
  })(),
  nearThreshold: csv(nearThreshold, path.join(outDir, 'base-gdx-near-threshold-lots.csv')),
  ...outputsDetails
};
const record = {
  kind: 'd1gep final manifest',
  category: 'manual post-validation evaluation after 2026-10-30 (informational; not formal validation, not prospective); formal historical research through 2026-10-30 reproduced exactly',
  createdAt: new Date().toISOString(),
  head: gitHead(),
  stageKey,
  code,
  vintage: { file: path.relative(repoRoot, files.vintage), sha256: sha256File(files.vintage), endpoint: vintage.endpoint },
  validation: { file: path.relative(repoRoot, files.validation), sha256: sha256File(files.validation) },
  freeze: { file: path.relative(repoRoot, files.freeze), sha256: sha256File(files.freeze) },
  rows: all.length,
  reference: { lot: theRef.lot.lot, entryEt: theRef.lot.entryEt, exitEt: theRef.lot.exitEt, entryRaw: theRef.lot.entryRaw, exitRaw: theRef.lot.exitRaw, net: theRef.lot.net, referenceHigh: theRef.H, armedEt: theRef.armedEt, decisionEt: theRef.decisionEt },
  baseline: { fullNet: B.fin.full_net, fullDd: B.fin.full_dd, fullLots: B.fin.full_lots, postValidationChange: B.fin.post_change },
  reconciliation: { rows: all.length, exact: all.length - Object.keys(recon).length, issues: recon },
  intersections: { all: intersections(policyRows), exact8pct: intersections(policyRows.filter((x) => x.exact8pct === 1)) },
  outputs
};

console.log(JSON.stringify({ ...record, reconciliation: { ...record.reconciliation, issues: Object.keys(recon).length } }, null, 1));
if (dry) fs.writeFileSync(path.join(outDir, 'MANIFEST.json'), `${JSON.stringify(record, null, 1)}\n`); // scratch tests only, never sealed
else if (process.argv.includes('--seal')) console.log('sealed', seal(path.join(outDir, 'MANIFEST.json'), record));
