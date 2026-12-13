// MSD1-SD04 analysis I/O (NON-OFFICIAL, purpose diagnostic, report-only; PROTOCOL.md 1.0.0 §14; AM4 brief §5). Reads the
// sealed records only (round A/B/C, plan-B, selection, chains); no evaluation, no market data; never an input of an official
// stage. Writes security-discovery04/analysis/ (outside the campaign's commit paths; committed by hand with the reports).
//
//   cutoff --cutoff C   after C's sealed selection: per-subset census aggregates, every P1 centre (selection statistics),
//                       every tested P2 centre rebuilt in the selection's own Rankable form — fail closed unless it
//                       reproduces the sealed selection exactly — then the cutoff summary (attrition, roles, Pareto, strata
//                       leaders, Q1–Q6 failures, confirmation P10/P50/P90, rescue/control probes, rank correlations, the
//                       selected centres with occupancy, productivity and corrected exits) → analysis/<C>.json and the
//                       tested centres with their lots → analysis/<C>-tested.json.gz
//   final               after all four cutoffs and the chains: the numbered ranking of all 1,023 subsets (C24 selections;
//                       chronology status from the chains), the separate rankings, top lists, attrition P0 → P3, fold
//                       stability, the chain summary → analysis/rankings.json; the predeclared ≤ 200 C24 export subjects →
//                       analysis/exports.json
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/analysis.ts <command>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { type CutoffKey, cutoffKeys, resultsDir, sd04Dir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { parseConfigKey, subsets } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { doorAssignment } from '../../../src/multi-security-d1-pool-sd04/plan.ts';
import { isSealed, readSealed, rel, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import {
  type ARecord,
  activeOf,
  configOf,
  isAllPlain,
  planFile,
  recordFile,
  selectionFile
} from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import {
  type CensusPick,
  type ChainRow,
  type CutoffSummary,
  type P1Row,
  type P1Stats,
  type P2Ev,
  type SelectionRec,
  type SubsetCensus,
  type Tested,
  columnIndex,
  cutoffSummary,
  entryOf,
  foldCensus,
  pickOf,
  quantiles,
  stabilityOf,
  subsetRowsOf,
  testedOf
} from './analysis_build.ts';
import { attritionOf, exportSubjects, overallRanking, rankingsOf, statusOf, topLists } from './analysis_core.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
export const analysisDir = path.join(sd04Dir, 'analysis');
const summaryFile = (c: CutoffKey) => path.join(analysisDir, `${c}.json`);
const testedFile = (c: CutoffKey) => path.join(analysisDir, `${c}-tested.json.gz`);
const chainsFile = path.join(resultsDir, 'chronology', 'chains.json.gz');
const LABEL =
  'report-only analysis of sealed SD04 records (no evaluation; never a selection, qualification or ranking input of any official stage); chronology is conditional, discovery-informed historical evidence inside the development window, not validation';

// deterministic JSON (sorted object keys; non-finite numbers as strings, never NaN)
const stable = (v: unknown): unknown => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === 'object')
    return Object.fromEntries(
      Object.keys(v as object)
        .sort()
        .map((k) => [k, stable((v as Record<string, unknown>)[k])])
    );
  return v;
};
const write = (file: string, value: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const text = `${JSON.stringify(stable(value), null, 1)}\n`;

  if (file.endsWith('.gz')) fs.writeFileSync(file, zlib.gzipSync(Buffer.from(text), { level: 9, mtime: 0 } as never));
  else fs.writeFileSync(file, text);
  console.log(`wrote ${rel(file)} (${fs.statSync(file).size} bytes)`);
};
const readGz = <T>(file: string): T => JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')) as T;
const cutoffArg = () => {
  const c = opt('cutoff') as CutoffKey;

  if (!cutoffKeys.includes(c)) throw new Error('--cutoff C19|C21|C23|C24');
  return c;
};

interface BRec {
  p1: { key: string; strata: string[]; stats: P1Stats }[];
  p2: (P2Ev & { confirm: P2Ev['confirm'] })[];
}
interface CRec {
  p2: P2Ev[];
}

// ----- cutoff -----

const cutoffAnalysis = (c: CutoffKey) => {
  const sf = selectionFile(c);

  if (!isSealed(sf)) throw new Error(`${rel(sf)} is not sealed`);

  const selection = readSealed<SelectionRec>(sf);
  const planB = readSealed<{ globalStrata: { key: string; strata: string[] }[] }>(planFile(c, 'B'));
  const globalOf = new Map(planB.globalStrata.map((x) => [x.key, x.strata]));
  const census = new Map<string, SubsetCensus>();
  const p1: P1Row[] = [];
  const tested: Tested[] = [];
  const inputs: { file: string; sha256: string }[] = [
    { file: rel(sf), sha256: sha256File(sf) },
    { file: rel(planFile(c, 'B')), sha256: sha256File(planFile(c, 'B')) },
    { file: rel(planFile(c, 'C')), sha256: sha256File(planFile(c, 'C')) }
  ];
  const t0 = Date.now();

  for (const d of doorAssignment().supersets) {
    const fa = recordFile(c, 'A', d.name);
    const fb = recordFile(c, 'B', d.name);
    const fc = recordFile(c, 'C', d.name);

    if (!isSealed(fa) || !isSealed(fb)) throw new Error(`${d.name}: round A/B record not sealed`);
    inputs.push({ file: rel(fa), sha256: sha256File(fa) }, { file: rel(fb), sha256: sha256File(fb) });

    const a = readSealed<ARecord>(fa);
    const b = readSealed<BRec>(fb);
    const cc: CRec = isSealed(fc) ? readSealed<CRec>(fc) : { p2: [] };

    if (isSealed(fc)) inputs.push({ file: rel(fc), sha256: sha256File(fc) });
    foldCensus(census, a.census.columns, a.census.rows as unknown as unknown[][]);

    const ix = columnIndex(a.census.columns);
    const need = new Set([...a.p1, ...b.p1].map((p) => p.key));
    const rows = new Map<string, CensusPick>();

    for (const r of a.census.rows as unknown as unknown[][]) {
      const k = r[ix.key!] as string;

      if (need.has(k)) rows.set(k, pickOf(r, ix));
    }

    const statsOf = new Map([...a.p1, ...b.p1].map((p) => [p.key, p]));

    for (const p of [...a.p1, ...b.p1]) {
      const row = rows.get(p.key);

      if (!row) throw new Error(`${p.key}: a P1 centre without its census row`);
      p1.push({
        key: p.key,
        strata: [...new Set([...p.strata, ...(globalOf.get(p.key) ?? [])])].sort(),
        robust: p.stats.robust,
        censusNet: row.net,
        riskPass: row.riskPass,
        p90Dd: p.stats.p90Dd
      });
    }
    for (const e of [...b.p2, ...cc.p2]) {
      const p = statsOf.get(e.key);

      if (!p) throw new Error(`${e.key}: a P2 centre without P1 statistics`);

      const cfg = configOf(c, e.key);

      tested.push(
        testedOf(
          e as P2Ev,
          p.stats as P1Stats,
          rows.get(e.key)!,
          { activeInputs: activeOf(cfg.members), allPlain: isAllPlain(c, e.key), symbols: parseConfigKey(e.key).subset.symbols },
          [...new Set([...p.strata, ...(globalOf.get(e.key) ?? [])])]
        )
      );
    }
  }

  const censusBySize: Record<number, number> = {};

  for (const s of subsets()) censusBySize[s.size] = (censusBySize[s.size] ?? 0) + (census.get(s.name)?.rows ?? 0);

  const summary = cutoffSummary({ cutoff: c, census, censusBySize, p1, tested, selection });

  if (summary.problems.length) {
    console.error(summary.problems.slice(0, 20).join('\n'));
    throw new Error(`${c}: the rebuilt centres do not reproduce the sealed selection (${summary.problems.length} problems)`);
  }
  write(summaryFile(c), {
    label: LABEL,
    cutoff: c,
    inputsDigest: inputs.length,
    inputs,
    censusBySize,
    census: Object.fromEntries([...census].sort(([a], [b]) => (a < b ? -1 : 1))),
    summary,
    seconds: (Date.now() - t0) / 1000
  });
  write(testedFile(c), { cutoff: c, tested });
  console.log(
    `analysis ${c}: census ${summary.counts.censusRows}, P1 ${summary.counts.p1Centres}, P2 ${summary.counts.p2Tested} tested / ${summary.counts.qualifiedCentres} qualified, ${summary.counts.selected} selected; selection reproduced`
  );
};

// ----- final -----

const final = () => {
  for (const c of cutoffKeys) if (!fs.existsSync(summaryFile(c))) throw new Error(`run analysis cutoff --cutoff ${c} first`);
  if (!isSealed(chainsFile)) throw new Error(`${rel(chainsFile)} is not sealed`);

  const per = Object.fromEntries(
    cutoffKeys.map((c) => [c, JSON.parse(fs.readFileSync(summaryFile(c), 'utf8')) as { census: Record<string, SubsetCensus>; summary: CutoffSummary }])
  ) as Record<CutoffKey, { census: Record<string, SubsetCensus>; summary: CutoffSummary }>;
  const sels = Object.fromEntries(cutoffKeys.map((c) => [c, readSealed<SelectionRec>(selectionFile(c))])) as Record<
    CutoffKey,
    SelectionRec
  >;
  const tested24 = readGz<{ tested: Tested[] }>(testedFile('C24')).tested;
  const chainsRec = readSealed<{ counts: Record<string, number>; chains: (ChainRow & { flat: ChainRow['legacy']; size: number })[] }>(
    chainsFile
  );
  const chains = new Map(chainsRec.chains.map((x) => [x.subset, x]));
  const rows = subsetRowsOf({
    subsets: subsets().map((s) => ({ name: s.name, size: s.size, symbols: s.symbols })),
    census: new Map(Object.entries(per.C24.census)),
    selection: sels.C24,
    tested: tested24,
    selectedAt: Object.fromEntries(
      cutoffKeys.map((c) => [c, new Map(sels[c].subsets.map((s) => [s.subset, Boolean(s.selected)]))])
    ),
    chains
  });
  const ranked = overallRanking(rows);
  const tops = topLists(ranked);
  const compact = (r: (typeof ranked)[number]) => ({
    rank: r.rank,
    subset: r.subset,
    size: r.size,
    status: r.status,
    censusRows: r.censusRows,
    bestNominal: r.bestNominal,
    bestAny: r.bestAny,
    p1Centres: r.p1Centres,
    tested: r.tested,
    qualifiedCentres: r.qualifiedCentres,
    selectedAt: r.selectedAt,
    abstention: r.abstention,
    selected: r.selected ? entryOf(r.selected as Tested) : null,
    chain: r.chain
  });
  const ex = exportSubjects({ ranked, centres: tested24 });
  const chainStats = (status: string) => {
    const xs = chainsRec.chains.filter((x) => x.legacy.status === status);

    return {
      count: xs.length,
      net: quantiles(xs.map((x) => x.legacy.net ?? NaN)),
      markedDd: quantiles(xs.map((x) => x.legacy.markedDd ?? NaN))
    };
  };

  write(path.join(analysisDir, 'rankings.json'), {
    label: LABEL,
    rule: 'analysis_core.ts (predeclared before the campaign): overall numbering = the C24 selections in the robust order of their selected centres, then the rest by the best risk-passing census net, the best census net, the name; status first match: not evaluated → nominal-only → incomplete → unsupported → qualified (strict three-cap chain support)',
    inputs: [
      ...cutoffKeys.map((c) => ({ file: rel(summaryFile(c)), sha256: sha256File(summaryFile(c)) })),
      { file: rel(testedFile('C24')), sha256: sha256File(testedFile('C24')) },
      { file: rel(chainsFile), sha256: sha256File(chainsFile) },
      ...cutoffKeys.map((c) => ({ file: rel(selectionFile(c)), sha256: sha256File(selectionFile(c)) }))
    ],
    ranking: ranked.map(compact),
    rankings: rankingsOf(ranked),
    top: {
      overall: tops.overall.map((r) => r.subset),
      bySize: Object.fromEntries(Object.entries(tops.bySize).map(([k, v]) => [k, v.map((r) => r.subset)]))
    },
    attrition: attritionOf(ranked),
    statusCounts: Object.fromEntries(
      ['qualified', 'unsupported', 'incomplete', 'nominal-only', 'not evaluated'].map((s) => [s, ranked.filter((r) => statusOf(r) === s).length])
    ),
    stability: [stabilityOf(sels.C19, sels.C21), stabilityOf(sels.C21, sels.C23), stabilityOf(sels.C23, sels.C24)],
    chains: {
      counts: chainsRec.counts,
      strict: chainStats('strict'),
      legacy: chainStats('legacy'),
      unsupported: chainStats('unsupported'),
      flatStartStatus: Object.fromEntries(
        ['strict', 'legacy', 'unsupported', 'incomplete', 'blocked'].map((s) => [s, chainsRec.chains.filter((x) => x.flat.status === s).length])
      )
    }
  });
  write(path.join(analysisDir, 'exports.json'), {
    label: LABEL,
    rule: 'analysis_core.ts exportSubjects (predeclared before the campaign; PROTOCOL.md 1.0.0 §9.4): role holders, top 20, top 5 per size, top 3 per composition stratum, Pareto (≤ 20), chronology leaders (10), top 5 rescue/control/plain-S4, 10 near-misses, per-size median representative; ≤ 200 in that order',
    cutoff: 'C24',
    subjects: ex.subjects.map((s) => {
      const t = tested24.find((x) => x.key === s.key)!;

      return { ...s, role: t.role, qualified: t.qualified, detailHash: t.detailHash };
    }),
    omitted: ex.omitted
  });
  console.log(`analysis final: ${ranked.length} subsets ranked; ${ex.subjects.length} export subjects (${ex.omitted} omitted)`);
};

const cmd = args[0];

try {
  if (cmd === 'cutoff') cutoffAnalysis(cutoffArg());
  else if (cmd === 'final') final();
  else throw new Error('usage: analysis.ts cutoff --cutoff C | final');
} catch (e) {
  console.error(`analysis ${cmd}: ${(e as Error).stack ?? e}`);
  process.exitCode = 2;
}
