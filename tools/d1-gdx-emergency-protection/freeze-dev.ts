// S3: the development freeze (PROTOCOL.md §8, §11). Reads the S2 row records (and the §9 stress records), checks
// completeness and the stage key, writes the flat development catalog, the content-addressed detail bundle (exact byte
// equality; every logical row maps to one stored detail), the frozen descriptive ordering, tie and behaviour groups,
// the Pareto set, the exact subsets, support labels, grid-neighbour sensitivity, paired comparisons, episodes and the
// stress table — then seals results/freeze/development-freeze.json. Report-only: nothing here evaluates a row.
//   freeze-dev.ts --in <S2 grid dir> --stress-in <S2 stress dir> [--seal]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { EXPECTED_ROWS, type GridRow, grid, neighbours, rowById } from '../../src/d1-gdx-emergency-protection/policy.ts';
import { resultsDir, repoRoot, sha256File } from '../../src/d1-gdx-emergency-protection/context.ts';
import { nyseHolidays } from '../../src/lib/calendar.ts';
import { argOf, codeDigest, gitHead, seal } from './common.ts';

type Any = Record<string, any>;

const inDir = argOf('in');
const stressDir = argOf('stress-in', '');
const outDir = argOf('out', path.join(resultsDir, 'development'));
const gates = JSON.parse(fs.readFileSync(path.join(resultsDir, 'engineering', 'gates.json'), 'utf8')) as { code: { digest: string } };

if (codeDigest().digest !== gates.code.digest) throw new Error('the evaluation code differs from the sealed engineering gates');
fs.mkdirSync(outDir, { recursive: true });

const identityKeys = new Set(['stageKey', 'stage', 'stress', 'code', 'ms', 'id', 'index', 'family', 'tBps', 'n', 'rBps', 'effective']);
const cents = (x: number) => Math.round(x * 100);
const r2 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);

  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : null;
};

// sessions strictly after a and up to b on the NYSE calendar (weekdays without holidays)
const sessionsBetween = (a: string, b: string) => {
  let n = 0;

  for (let t = Date.parse(`${a}T00:00:00Z`) + 86_400_000; t <= Date.parse(`${b}T00:00:00Z`); t += 86_400_000) {
    const d = new Date(t);
    const iso = d.toISOString().slice(0, 10);

    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !nyseHolidays.has(iso)) n++;
  }
  return n;
};

const readRecords = (dir: string, onRecord: (rec: Any) => void) => {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort();
  let keys = new Set<string>();

  for (const f of files) {
    if (!fs.existsSync(path.join(dir, `${f}.done`))) throw new Error(`${f}: the shard did not finish`);
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
      if (!line) continue;

      const rec = JSON.parse(line) as Any;

      keys.add(rec.stageKey);
      onRecord(rec);
    }
  }
  if (keys.size !== 1) throw new Error(`${dir}: ${keys.size} stage keys`);
  return [...keys][0]!;
};

// ----- the flat development row -----

const flatOf = (rec: Any, prefix: string): Any => {
  const s = rec.summary;
  const m = rec.matching?.[rec.windows[0].name] ?? rec.matching?.development;
  const h = m?.harm ?? {};
  const eps = rec.episodes as Any[];
  const w = rec.windows[0];
  const o: Any = {
    net: r2(s.net),
    dd: r2(s.dd),
    ddLiq: r2(s.ddLiq),
    bankedDd: r2(s.bankedDd),
    bankedDdLiq: r2(s.bankedDdLiq),
    realizedDd: r2(s.realizedDd),
    lots: s.lots,
    lotsGdx: s.lotsByBook['D1:GDX'],
    lotsVgt: s.lotsByBook['D1:VGT'],
    lotsGrowth: s.lotsByBook['G:VGT'],
    netGdx: r2(s.netByBook['D1:GDX']),
    netVgt: r2(s.netByBook['D1:VGT']),
    netGrowth: r2(s.netByBook['G:VGT']),
    wins: s.wins,
    losses: s.losses,
    worstRealized: r2(s.worstRealized),
    worstRealizedGdx: r2(s.worstRealizedGdx),
    worstGdxLiqLoss: r2(s.worstGdxLiqLoss),
    worstGdxLiqLossLot: s.worstGdxLiqLossLot,
    worstGdxLiqLossDate: s.worstGdxLiqLossDate,
    worstGdxMarkedLoss: r2(s.worstGdxMarkedLoss),
    worstD1LiqLoss: r2(s.worstD1LiqLoss),
    worstLiqLossAll: r2(s.worstLiqLossAll),
    interest: r2(s.interest),
    costs: r2(s.costs),
    exposure: Math.round(s.exposure * 1e6) / 1e6,
    emVirtual: s.emergency.virtualExits,
    emFunded: s.emergency.fundedExits,
    emUnfunded: s.emergency.unfundedExits,
    emGap: s.emergency.gapExits,
    emEntrySession: s.emergency.entrySessionExits,
    emCompeting: s.emergency.competingSessions,
    emIncumbentTies: s.emergency.incumbentLabelTies,
    rsActivations: s.restriction.activations,
    rsFromFunded: s.restriction.fromFunded,
    rsFromUnfunded: s.restriction.fromUnfunded,
    rsRefusedSessions: s.restriction.refusedSessions,
    rsRefusedMinutes: s.restriction.refusedMinutes,
    rsReleases: s.restriction.releases,
    rsReleasesStability: s.restriction.releasesBy?.stability ?? 0,
    rsReleasesRecovery: s.restriction.releasesBy?.recovery ?? 0,
    rsReleasesBoth: s.restriction.releasesBy?.['stability and recovery'] ?? 0,
    rsOpenAtEnd: s.restriction.openAtEnd ? 1 : 0,
    rsOpenAtEndAge: s.restriction.openAtEnd?.age ?? null,
    gateEpisodes: s.gate.episodes,
    gateBlocks: s.gate.blocks,
    gateBlockedMinutes: s.gate.blockedMinutes,
    label: s.label,
    winners: h.winners,
    harmed: h.harmed,
    eliminated: h.eliminated,
    harmedOrEliminated: h.harmedOrEliminated,
    harmDollars: r2(h.harmDollars),
    harmedDollarsPaired: r2(h.harmedDollarsPaired),
    eliminatedDollars: r2(h.eliminatedDollars),
    helped: h.helped,
    helpedDollars: r2(h.helpedDollars),
    ambiguousWinners: h.ambiguousWinners,
    ambiguousUpper: r2(h.ambiguousUpper),
    harmOver100: h.over100,
    harmOver500: h.over500,
    harmOver1000: h.over1000,
    losersImproved: h.losersImproved,
    losersWorsened: h.losersWorsened,
    losersUnchanged: h.losersUnchanged,
    losersEliminated: h.losersEliminated,
    changedTrades: h.changedTrades,
    identicalTrades: h.identicalTrades,
    newLots: h.newLots,
    newlyFunded: h.newlyFunded,
    clsChangedExit: m?.counts['changed exit'] ?? 0,
    clsAlteredEntry: m?.counts['altered entry'] ?? 0,
    clsPreventedRestriction: m?.counts['prevented by new restriction'] ?? 0,
    clsPreventedGate: m?.counts['prevented by decline gate'] ?? 0,
    clsDisplaced: m?.counts['displaced by allocator occupancy'] ?? 0,
    clsNoSetup: m?.counts['no qualifying setup'] ?? 0,
    clsAmbiguous: m?.counts.ambiguous ?? 0,
    changedGdx: h.byBook?.['D1:GDX']?.changed ?? 0,
    changedVgt: h.byBook?.['D1:VGT']?.changed ?? 0,
    changedGrowth: h.byBook?.['G:VGT']?.changed ?? 0,
    harmDollarsGdx: r2(h.byBook?.['D1:GDX']?.harmDollars ?? 0),
    harmDollarsIndirect: r2((h.byBook?.['D1:VGT']?.harmDollars ?? 0) + (h.byBook?.['G:VGT']?.harmDollars ?? 0)),
    episodes: eps.length,
    episodeEmergencyExits: eps.reduce((a, e) => a + e.emergencyExits, 0),
    episodeCumulativeAvoided: r2(eps.reduce((a, e) => a + (e.cumulativeLossAvoided ?? 0), 0)),
    episodeInitialAvoided: r2(eps.reduce((a, e) => a + (e.firstStopped.initialLossAvoided ?? 0), 0)),
    episodesWorseCumulative: eps.filter((e) => (e.cumulativeLossAvoided ?? 0) < -0.005).length,
    episodesInitialGivenBack: eps.filter((e) => (e.firstStopped.initialLossAvoided ?? 0) > 0.005 && (e.cumulativeLossAvoided ?? 0) < -0.005).length,
    windowIdentityError: w.identityError,
    signature: rec.signature
  };

  return Object.fromEntries(Object.entries(o).map(([k, v]) => [`${prefix}${k}`, v]));
};

// ----- read S2 -----

const rows = grid();
const byId = new Map<string, Any>();
const restrictionArmings = new Map<string, string[]>(); // id → armed dates with ≥ 1 refusal
const episodeRows: Any[] = [];
const detailFile = path.join(outDir, 'details-DEV.jsonl.gz');
const mapFile = path.join(outDir, 'row-detail-map.csv');

if (fs.existsSync(detailFile)) throw new Error(`${detailFile} exists`);

const gz = zlib.createGzip({ level: 6 });
const sink = fs.createWriteStream(detailFile);

gz.pipe(sink);

const stored = new Set<string>();
const map: string[] = ['id,detailSha256'];
let bytesRaw = 0;
const stageKey = readRecords(inDir, (rec) => {
  if (rec.code !== gates.code.digest) throw new Error(`${rec.id}: code ${rec.code}`);
  if (byId.has(rec.id)) throw new Error(`duplicate row ${rec.id}`);

  const g = rowById(rec.id);

  if (g.index !== rec.index || g.effective !== rec.effective) throw new Error(`${rec.id}: identity mismatch`);

  const detail = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));
  const json = JSON.stringify(detail);
  const h = createHash('sha256').update(json).digest('hex');

  if (!stored.has(h)) {
    stored.add(h);
    gz.write(`${JSON.stringify({ detailSha256: h, detail })}\n`);
    bytesRaw += json.length;
  }
  map.push(`${rec.id},${h}`);
  byId.set(rec.id, { ...flatOf(rec, 'dev_'), detailSha256: h });
  restrictionArmings.set(
    rec.id,
    (rec.restriction.episodes as Any[]).filter((e) => e.refusals.length > 0).map((e) => e.armed.date as string)
  );
  for (const [i, e] of (rec.episodes as Any[]).entries())
    episodeRows.push({
      id: rec.id,
      episode: i + 1,
      from: e.from,
      to: e.to,
      emergencyExits: e.emergencyExits,
      fundedEmergencyExits: e.fundedEmergencyExits,
      firstTrade: e.firstStopped.trade,
      firstFunded: e.firstStopped.funded ? 1 : 0,
      firstNet: r2(e.firstStopped.net),
      firstVirtualNet: r2(e.firstStopped.virtualNet),
      baseFunded: e.firstStopped.baseFunded ? 1 : 0,
      baseNet: r2(e.firstStopped.baseNet),
      initialLossAvoided: r2(e.firstStopped.initialLossAvoided),
      rowGdx: r2(e.rowGdx),
      baseGdx: r2(e.baseGdx),
      cumulativeLossAvoided: r2(e.cumulativeLossAvoided),
      rowPortfolio: r2(e.rowPortfolio),
      basePortfolio: r2(e.basePortfolio),
      reentries: e.reentries.length,
      reentriesFunded: e.reentries.filter((x: Any) => x.funded).length,
      reentriesNet: r2(e.reentries.filter((x: Any) => x.funded).reduce((a: number, x: Any) => a + x.net, 0))
    });
});

gz.end();
await new Promise<void>((res) => sink.on('finish', () => res()));

if (byId.size !== EXPECTED_ROWS) throw new Error(`${byId.size} rows, expected ${EXPECTED_ROWS}`);
for (const r of rows) if (!byId.has(r.id)) throw new Error(`missing ${r.id}`);
fs.writeFileSync(mapFile, `${map.join('\n')}\n`);

// ----- ordering, ties, behaviour groups, Pareto -----

const base = byId.get('BASE')!;
const key = (x: Any) => [x.dev_harmedOrEliminated, cents(x.dev_harmDollars), cents(x.dev_worstGdxLiqLoss), -cents(x.dev_net), x.dev_changedTrades];
const sorted = [...rows].sort((a, b) => {
  const ka = key(byId.get(a.id)!);
  const kb = key(byId.get(b.id)!);

  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
  return a.id < b.id ? -1 : 1;
});
let rank = 0;
let prev = '';

sorted.forEach((r, i) => {
  const x = byId.get(r.id)!;
  const k = JSON.stringify(key(x));

  if (k !== prev) {
    rank++;
    prev = k;
  }
  x.dev_order = i + 1;
  x.dev_rank = rank;
  x.dev_tieGroup = `T${String(rank).padStart(4, '0')}`;
});

const tieSize = new Map<string, number>();
const behSize = new Map<string, number>();

for (const x of byId.values()) {
  tieSize.set(x.dev_tieGroup, (tieSize.get(x.dev_tieGroup) ?? 0) + 1);
  behSize.set(x.dev_signature, (behSize.get(x.dev_signature) ?? 0) + 1);
}

const obj = (x: Any) => ({ a: x.dev_harmedOrEliminated, b: cents(x.dev_harmDollars), c: x.dev_eliminated, d: cents(x.dev_worstGdxLiqLoss), e: cents(x.dev_net) });
const dominates = (p: ReturnType<typeof obj>, q: ReturnType<typeof obj>) =>
  p.a <= q.a && p.b <= q.b && p.c <= q.c && p.d <= q.d && p.e >= q.e && (p.a < q.a || p.b < q.b || p.c < q.c || p.d < q.d || p.e > q.e);
const objs = rows.map((r) => obj(byId.get(r.id)!));

rows.forEach((r, i) => {
  const x = byId.get(r.id)!;

  x.dev_pareto = objs.some((q, j) => j !== i && dominates(q, objs[i]!)) ? 0 : 1;
  x.dev_tieGroupSize = tieSize.get(x.dev_tieGroup);
  x.dev_behaviourGroupSize = behSize.get(x.dev_signature);
  x.dev_identicalToBase = x.dev_signature === base.dev_signature ? 1 : 0;
  x.dev_zeroHarm = x.dev_harmedOrEliminated === 0 ? 1 : 0;
  x.dev_zeroEliminated = x.dev_eliminated === 0 ? 1 : 0;
  x.dev_zeroChanged = x.dev_changedTrades === 0 ? 1 : 0;
  x.dev_netRetention = Math.round((x.dev_net / base.dev_net) * 1e6) / 1e6;
  x.dev_profitSacrifice = r2(base.dev_net - x.dev_net);
  x.dev_sacrificeOver1pct = base.dev_net - x.dev_net > 0.01 * base.dev_net ? 1 : 0;
  x.dev_sacrificeOver5pct = base.dev_net - x.dev_net > 0.05 * base.dev_net ? 1 : 0;
  x.dev_deltaNet = r2(x.dev_net - base.dev_net);
  x.dev_deltaWorstGdxLiqLoss = r2(x.dev_worstGdxLiqLoss - base.dev_worstGdxLiqLoss);
  x.dev_deltaDd = r2(x.dev_dd - base.dev_dd);
});

// ----- support labels per (family, T) -----

const support: Any[] = [];

for (const fam of ['STAB', 'REC', 'AND', 'OR']) {
  for (const t of [...new Set(rows.filter((r) => r.family === fam).map((r) => r.tBps!))]) {
    const rs = rows.filter((r) => r.family === fam && r.tBps === t);
    const dates = [...new Set(rs.flatMap((r) => restrictionArmings.get(r.id)!))].sort();
    let episodes = 0;
    let last: string | null = null;

    for (const d of dates) {
      if (last === null || sessionsBetween(last, d) > 20) episodes++;
      last = d;
    }

    const behaviours = new Set(rs.map((r) => byId.get(r.id)!.dev_signature)).size;
    const underdetermined = episodes < 3 || behaviours === 1;

    support.push({ family: fam, tBps: t, rows: rs.length, informativeEpisodes: episodes, informativeDates: dates.join(' '), distinctBehaviours: behaviours, releaseParameters: underdetermined ? 'underdetermined' : `${episodes} informative episodes` });
    for (const r of rs) {
      const x = byId.get(r.id)!;

      x.dev_supportInformativeEpisodes = episodes;
      x.dev_supportDistinctBehaviours = behaviours;
      x.dev_supportLabel = underdetermined ? 'underdetermined' : 'evidence available (not reliability)';
    }
  }
}
for (const r of rows)
  if (r.family === 'BASE' || r.family === 'NONE') {
    const x = byId.get(r.id)!;

    x.dev_supportInformativeEpisodes = null;
    x.dev_supportDistinctBehaviours = null;
    x.dev_supportLabel = r.family === 'BASE' ? 'baseline' : 'no release parameters';
  }

// ----- local sensitivity -----

for (const r of rows) {
  const x = byId.get(r.id)!;
  const nb = neighbours(r);
  const all = [...nb.single, ...nb.joint].map((n) => byId.get(n.id)!);
  const st = (f: (y: Any) => number) => {
    const v = all.map(f);

    return v.length ? [Math.min(...v), median(v), Math.max(...v)] : [null, null, null];
  };
  const [nMin, nMed, nMax] = st((y) => y.dev_net);
  const [wMin, wMed, wMax] = st((y) => y.dev_worstGdxLiqLoss);
  const [hMin, hMed, hMax] = st((y) => y.dev_harmedOrEliminated);

  Object.assign(x, {
    dev_nbrSingle: nb.single.length,
    dev_nbrJoint: nb.joint.length,
    dev_nbrTruncated: nb.truncated,
    dev_nbrSameBehaviour: all.filter((y) => y.dev_signature === x.dev_signature).length,
    dev_nbrNetMin: r2(nMin),
    dev_nbrNetMedian: r2(nMed),
    dev_nbrNetMax: r2(nMax),
    dev_nbrWorstGdxMin: r2(wMin),
    dev_nbrWorstGdxMedian: r2(wMed),
    dev_nbrWorstGdxMax: r2(wMax),
    dev_nbrHarmMin: hMin,
    dev_nbrHarmMedian: hMed,
    dev_nbrHarmMax: hMax
  });
}

// ----- paired comparisons -----

const pairs: Any[] = [];

for (const r of rows) {
  if (r.family === 'BASE' || r.family === 'NONE') continue;

  const x = byId.get(r.id)!;
  const none = byId.get(`E-T${String(r.tBps).padStart(4, '0')}-NONE`)!;

  x.dev_vsNoneDeltaNet = r2(x.dev_net - none.dev_net);
  x.dev_vsNoneDeltaWorstGdx = r2(x.dev_worstGdxLiqLoss - none.dev_worstGdxLiqLoss);
  x.dev_vsNoneDeltaHarmed = x.dev_harmedOrEliminated - none.dev_harmedOrEliminated;
  x.dev_vsNoneDeltaHarmDollars = r2(x.dev_harmDollars - none.dev_harmDollars);
  x.dev_vsNoneDeltaEpisodeCumulative = r2(x.dev_episodeCumulativeAvoided - none.dev_episodeCumulativeAvoided);
  x.dev_vsNoneSameBehaviour = x.dev_signature === none.dev_signature ? 1 : 0;
}

const pad = (v: number, w: number) => String(v).padStart(w, '0');

for (const r of rows.filter((q) => q.family === 'AND')) {
  const T = pad(r.tBps!, 4);
  const ids = {
    AND: r.id,
    OR: `E-T${T}-OR-n${pad(r.n!, 2)}-r${pad(r.rBps!, 4)}`,
    STAB: `E-T${T}-STAB-n${pad(r.n!, 2)}`,
    REC: `E-T${T}-REC-r${pad(r.rBps!, 4)}`,
    NONE: `E-T${T}-NONE`
  };
  const o: Any = { tBps: r.tBps, n: r.n, rBps: r.rBps };

  for (const [k, id] of Object.entries(ids)) {
    const y = byId.get(id)!;

    o[`${k}_net`] = y.dev_net;
    o[`${k}_worstGdx`] = y.dev_worstGdxLiqLoss;
    o[`${k}_harmed`] = y.dev_harmedOrEliminated;
    o[`${k}_harmDollars`] = y.dev_harmDollars;
    o[`${k}_refusedSessions`] = y.dev_rsRefusedSessions;
    o[`${k}_signature`] = y.dev_signature;
  }
  o.andEqualsOr = o.AND_signature === o.OR_signature ? 1 : 0;
  o.andEqualsStab = o.AND_signature === o.STAB_signature ? 1 : 0;
  o.andEqualsRec = o.AND_signature === o.REC_signature ? 1 : 0;
  o.orEqualsNone = o.OR_signature === o.NONE_signature ? 1 : 0;
  pairs.push(o);
}

// ----- stresses -----

const stressRows: Any[] = [];

if (stressDir)
  for (const s of fs.readdirSync(stressDir).sort()) {
    const recs = new Map<string, Any>();

    readRecords(path.join(stressDir, s), (rec) => {
      if (rec.code !== gates.code.digest) throw new Error(`stress ${s} ${rec.id}: code`);
      recs.set(rec.id, flatOf(rec, ''));
    });
    if (recs.size !== 327) throw new Error(`stress ${s}: ${recs.size} rows, expected 327`);

    const b = recs.get('BASE')!;

    for (const [id, x] of recs)
      stressRows.push({
        stress: s,
        id,
        net: x.net,
        dd: x.dd,
        worstGdxLiqLoss: x.worstGdxLiqLoss,
        harmedOrEliminated: x.harmedOrEliminated,
        harmDollars: x.harmDollars,
        emVirtual: x.emVirtual,
        emFunded: x.emFunded,
        rsActivations: x.rsActivations,
        deltaNetVsStressedBase: r2(x.net - b.net),
        deltaWorstGdxVsStressedBase: r2(x.worstGdxLiqLoss - b.worstGdxLiqLoss),
        sameBehaviourAsUnstressedRow: null
      });
  }

// ----- outputs -----

const csv = (objs: Any[], file: string) => {
  const cols = [...new Set(objs.flatMap((o) => Object.keys(o)))];
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return '';

    const s = String(v);

    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };

  fs.writeFileSync(file, `${cols.join(',')}\n${objs.map((o) => cols.map((c) => esc(o[c])).join(',')).join('\n')}\n`);
  return { file: path.relative(repoRoot, file), rows: objs.length, columns: cols.length, sha256: sha256File(file) };
};
const catalog: Any[] = rows.map((r: GridRow) => ({ id: r.id, index: r.index, family: r.family, tBps: r.tBps, n: r.n, rBps: r.rBps, effective: r.effective, effectiveHash: r.effectiveHash, ...byId.get(r.id)! }));
const outputs = {
  catalog: csv(catalog, path.join(outDir, 'catalog-DEV.csv')),
  episodes: csv(episodeRows, path.join(outDir, 'episodes-DEV.csv')),
  support: csv(support, path.join(outDir, 'support-DEV.csv')),
  pairs: csv(pairs, path.join(outDir, 'release-pairs-DEV.csv')),
  stresses: stressRows.length ? csv(stressRows, path.join(outDir, 'stresses-DEV.csv')) : null,
  details: { file: path.relative(repoRoot, detailFile), uniqueDetails: stored.size, rawBytes: bytesRaw, sha256: sha256File(detailFile), bytes: fs.statSync(detailFile).size },
  rowDetailMap: { file: path.relative(repoRoot, mapFile), sha256: sha256File(mapFile) }
};
const pareto = catalog.filter((x) => x.dev_pareto === 1).map((x) => x.id);
const summary = {
  rows: catalog.length,
  identicalToBase: catalog.filter((x) => x.dev_identicalToBase === 1).length,
  behaviourGroups: behSize.size,
  tieGroups: tieSize.size,
  pareto: pareto.length,
  zeroHarm: catalog.filter((x) => x.dev_zeroHarm === 1).length,
  zeroEliminated: catalog.filter((x) => x.dev_zeroEliminated === 1).length,
  zeroChanged: catalog.filter((x) => x.dev_zeroChanged === 1).length,
  labels: Object.fromEntries(['inert', 'exit-only', 'restriction-active'].map((l) => [l, catalog.filter((x) => x.dev_label === l).length]))
};
const record = {
  kind: 'd1gep development freeze',
  statement:
    'The complete catalog of 4,239 logical rows, their development results on DEV (2016-01-04 → 2024-12-31), the descriptive lexicographic ordering, tie and behaviour groups, the Pareto set, the exact subsets, the support / insufficiency labels and every report-only comparator are frozen here. No row may be added, removed, promoted or tuned after this freeze; the ordering is descriptive and never a selection (PROTOCOL.md §8, §11).',
  frozenAt: new Date().toISOString(),
  head: gitHead(),
  protocol: { file: 'research/d1-gdx-emergency-protection/PROTOCOL.md', sha256: sha256File(path.join(repoRoot, 'research/d1-gdx-emergency-protection/PROTOCOL.md')) },
  gates: { file: 'research/d1-gdx-emergency-protection/results/engineering/gates.json', sha256: sha256File(path.join(resultsDir, 'engineering', 'gates.json')) },
  code: gates.code.digest,
  stageKey,
  orderingRule:
    'lexicographic: (1) min negatively affected or eliminated incumbent profitable funded trades; (2) min aggregate harm to them (cents); (3) min worst funded D1·GDX liquidation-basis principal loss (cents); (4) max portfolio net (cents); (5) min changed incumbent funded trades; display ties by logical id',
  paretoObjectives: 'min negatively affected (incl. eliminated) winners; min $ harm to them; min eliminated winners; min worst funded D1·GDX liquidation-basis principal loss; max net',
  summary,
  ordering: [...catalog].sort((a, b) => a.dev_order - b.dev_order).map((x) => [x.id, x.dev_rank, x.dev_tieGroup]),
  pareto,
  outputs
};

console.log(JSON.stringify({ ...record, ordering: `${record.ordering.length} rows` }, null, 1));
if (process.argv.includes('--seal')) console.log('sealed', seal(path.join(resultsDir, 'freeze', 'development-freeze.json'), record));
