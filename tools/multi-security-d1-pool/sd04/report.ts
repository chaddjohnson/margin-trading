// MSD1-SD04 report I/O (NON-OFFICIAL, purpose diagnostic, report-only; PROTOCOL.md 1.0.0 §14). Renders Markdown from the
// analysis documents (analysis.ts) and the sealed records; no evaluation, no market data; never an input of any official
// stage. Every command writes into --out <dir> (required): render into a scratch directory first, then into
// security-discovery04/ only after the earlier STOP reports are preserved (the final delivery).
//
//   rankings --out D   D/RANKINGS.md from analysis/rankings.json
//   banks --out D      D/POOL_BANKS.md from SD03's sealed banks (banksOf), each member's exact pool-book settings
//                      (poolCandidate of the one member) and every cutoff's sealed selection
//   tables --out D     D/TABLES.md: per-cutoff tables (analysis/<C>.json), chains and fold stability (rankings.json),
//                      real-data reconciliation (both CPU ledgers, the sealed R1a/R1b/R2/export records, the fold
//                      summaries), spend (job ledger), reprojections, storage, comparators (N from the integration's
//                      VERIFICATION.md A1 row, SD03's C24 bank leaders, SD04's C24 selections; nominal with nominal),
//                      leader and representative detail (the C24 P2 records of the sealed rounds B/C for the predeclared
//                      report set of tables_build.ts leaderPicksOf; the supported chains slice by slice).
//                      A section whose inputs do not exist yet says so.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     tools/multi-security-d1-pool/sd04/report.ts <command> --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { decode as decodeStore } from '../../../src/growth140-vgt-s8m/store.ts';
import { banksOf } from '../../../src/multi-security-d1-pool-sd04/banks.ts';
import { poolCandidate } from '../../../src/multi-security-d1-pool-sd04/candidate.ts';
import { CPU_REPLAY_CAP, cutoffKeys, repoRoot, resultsDir, sd04Dir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { censusSizes } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { isSealed, readSealed, rel, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import { selectionFile } from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import type { CutoffSummary, RankingsDoc, SelectionRec } from './analysis_build.ts';
import { type BankView, num, renderCutoffTables, renderPoolBanks, renderRankings, settingsOf } from './report_render.ts';
import {
  type CheckRecord,
  type ComparatorRow,
  type CpuRow,
  type FoldSummary,
  type LeaderRow,
  leaderPicksOf,
  type P2Detail,
  reconOf,
  renderLeaders,
  renderChains,
  renderComparators,
  renderRecon,
  renderReproj,
  renderSpend,
  renderSteps,
  renderStorage,
  reprojOf,
  spendOf,
  type StatusRow,
  stepsOf,
  storageOf
} from './tables_build.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const outDir = () => {
  const d = opt('out');

  if (!d) throw new Error('--out <dir> is required');
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const put = (file: string, text: string) => {
  fs.writeFileSync(file, text);
  console.log(`wrote ${file} (${Buffer.byteLength(text)} bytes)`);
};

const rankings = () => {
  const src = path.join(sd04Dir, 'analysis', 'rankings.json');
  const doc = decodeStore<RankingsDoc>(fs.readFileSync(src, 'utf8'));

  put(path.join(outDir(), 'RANKINGS.md'), renderRankings(doc, { source: rel(src), sha256: sha256File(src) }));
};

const banks = () => {
  const all = Object.fromEntries(cutoffKeys.map((c) => [c, banksOf(c)]));
  const symbols = Object.keys(all.C24!) as (keyof (typeof all)['C24'])[];
  const view = Object.fromEntries(
    cutoffKeys.map((c) => [
      c,
      Object.fromEntries(
        symbols.map((s) => [
          s,
          all[c]![s].map(
            (m): BankView => ({
              index: m.index,
              label: m.label,
              id: m.id,
              roles: m.roles,
              plain: m.plain,
              cap: m.cap,
              em: m.em,
              centreNet: m.centreNet,
              centreDd: m.centreDd,
              selectRobust: m.selectRobust,
              settings: settingsOf(poolCandidate([{ symbol: s, cfg: m.cfg }]) as never)
            })
          )
        ])
      )
    ])
  );
  const selected = Object.fromEntries(
    cutoffKeys.map((c) => {
      const f = selectionFile(c);

      if (!isSealed(f)) return [c, []];
      return [
        c,
        readSealed<SelectionRec>(f)
          .subsets.filter((s) => s.selected)
          .map((s) => ({ subset: s.subset, key: s.selected!.key, id: s.selected!.id, robust: s.selected!.robust, p10: s.selected!.p10, p90Dd: s.selected!.p90Dd }))
      ];
    })
  );
  const sources = cutoffKeys
    .map((c) => (isSealed(selectionFile(c)) ? `\`${rel(selectionFile(c))}\` (\`${sha256File(selectionFile(c)).slice(0, 16)}…\`)` : `${c}: no sealed selection`))
    .join(', ');

  put(
    path.join(outDir(), 'POOL_BANKS.md'),
    renderPoolBanks({
      cutoffs: cutoffKeys,
      symbols,
      banks: view,
      census: Object.fromEntries(cutoffKeys.map((c) => [c, censusSizes(all[c]!)])),
      selected,
      sources: `SD03's sealed banks and the sealed SD04 selections ${sources}`
    })
  );
};

const jsonl = <T>(file: string): T[] =>
  fs.existsSync(file)
    ? fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as T)
    : [];
const src = (f: string) => `\`${rel(f)}\` (\`${sha256File(f).slice(0, 16)}…\`)`;

// N/original and N/emergency in the development period: the A1 row of the integration's verification (continuous run,
// 2016-01-04 → 2024-12-31); parsed and checked against the protocol's stated $388,031.02 (PROTOCOL.md §14)
const nComparators = (): ComparatorRow[] => {
  const f = path.join(repoRoot, 'docs', 'integrations', '2026-12-03-n-emergency', 'VERIFICATION.md');
  const line = fs.readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('| A1 development |'));

  if (!line) throw new Error(`no A1 development row in ${rel(f)}`);
  const c = line.split('|').map((x) => x.trim()).slice(1, -1);
  const n = (x: string) => Number(x.replace(/,/g, '').replace('−', '-'));
  const pair = (x: string) => x.split('/').map((y) => n(y.trim())) as [number, number];
  const [label, eNet, oNet, interest, costs, marked, banked, principal] = c as [string, string, string, string, string, string, string, string];

  if (label !== 'A1 development' || n(eNet) !== 388_031.02 || n(oNet) !== 388_031.02) throw new Error(`unexpected N A1 row: ${line}`);
  const basis = (i: 0 | 1) =>
    `nominal net, development 2016-01-04 → 2024-12-31 (continuous run; interest ${cents(pair(interest)[i])}, costs ${cents(pair(costs)[i])})`;
  const row = (labelN: string, i: 0 | 1, net: number): ComparatorRow => ({
    label: labelN,
    basis: basis(i),
    net,
    markedDd: pair(marked)[i],
    bankedDd: pair(banked)[i],
    principalLoss: pair(principal)[i],
    lots,
    source: src(f)
  });
  // the lot count of the same development run: the 2024-12-31 endpoint row (both nets equal there)
  const end = fs.readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('| 2024-12-31 | $388,031.02 | $388,031.02 |'));
  const lots = end ? Number(end.split('|').map((x) => x.trim())[5]) : null;

  if (lots === null || !Number.isInteger(lots)) throw new Error(`no lot count in the 2024-12-31 endpoint row of ${rel(f)}`);

  return [row('N/emergency', 0, n(eNet)), row('N/original', 1, n(oNet))];
};
const cents = (x: number) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const tables = () => {
  const out: string[] = [
    '# MSD1-SD04 AM4 — tables',
    '',
    'Report-only (PROTOCOL.md 1.0.0 §14; text and Markdown tables only). Generated by `tools/multi-security-d1-pool/sd04/report.ts tables` from the sealed records, the analysis documents (`analysis/`) and the campaign’s append-only logs; never an input of any official stage. Nominal and robust figures are labelled; historical conditional support is not validation; nothing here is deployment-qualified.',
    ''
  ];
  const missing = (what: string) => out.push(`_Not available yet: ${what}._`, '');

  // per-cutoff
  out.push('## 1. Per-cutoff tables', '');
  const per = cutoffKeys.flatMap((c) => {
    const f = path.join(sd04Dir, 'analysis', `${c}.json`);

    return fs.existsSync(f) ? [{ cutoff: c, summary: decodeStore<{ summary: CutoffSummary }>(fs.readFileSync(f, 'utf8')).summary }] : [];
  });

  if (per.length) out.push(`Sources: ${per.map((p) => src(path.join(sd04Dir, 'analysis', `${p.cutoff}.json`))).join(', ')}.`, '', ...renderCutoffTables(per), '');
  else missing('no analysis/<C>.json (analysis.ts cutoff)');

  // chains
  out.push('## 2. Fixed-subset chains and fold stability', '');
  const rk = path.join(sd04Dir, 'analysis', 'rankings.json');

  if (fs.existsSync(rk)) {
    const doc = decodeStore<RankingsDoc>(fs.readFileSync(rk, 'utf8'));

    out.push(`Source: ${src(rk)}.`, '', ...renderChains(doc.chains, doc.stability), '');
  } else missing('analysis/rankings.json (analysis.ts final)');

  // reconciliation
  out.push('## 3. Real-data CPU/GPU reconciliation', '');
  const reconDir = path.join(resultsDir, 'recon');
  const records: CheckRecord[] = [];

  for (const name of fs.existsSync(reconDir) ? fs.readdirSync(reconDir).sort() : []) {
    const m = /^(R1a|R1b|R2)-(C\d\d)(?:-.*)?\.json$/.exec(name); // R1b records are named R1b-<C>.json (no door)

    if (!m) continue;
    const f = path.join(reconDir, name);
    const r = readSealed<{ cutoff?: string; subjects: unknown[] | number; engineRuns?: number; ok: boolean; fieldsCompared?: number; fieldsBitIdentical?: number; maxDollarDelta?: number }>(f);

    records.push({
      file: rel(f),
      sha256: sha256File(f),
      check: m[1]!,
      cutoff: m[1] === 'R2' ? `${m[2]} (C19 slices)` : m[2]!,
      subjects: Array.isArray(r.subjects) ? r.subjects.length : r.subjects,
      engineRuns: r.engineRuns,
      ok: r.ok,
      fieldsCompared: r.fieldsCompared,
      fieldsBitIdentical: r.fieldsBitIdentical,
      maxDollarDelta: r.maxDollarDelta
    });
  }
  const ex = path.join(resultsDir, 'exports', 'C24.json');

  if (isSealed(ex)) {
    const r = readSealed<{ counts: { subjects: number; engineRuns: number; fieldsCompared: number; fieldsBitIdentical: number }; maxDollarDelta: number; ok: boolean }>(ex);

    records.push({ file: rel(ex), sha256: sha256File(ex), check: 'export', cutoff: 'C24', subjects: r.counts.subjects, engineRuns: r.counts.engineRuns, ok: r.ok, fieldsCompared: r.counts.fieldsCompared, fieldsBitIdentical: r.counts.fieldsBitIdentical, maxDollarDelta: r.maxDollarDelta });
  }
  const folds: FoldSummary[] = (['C19', 'C21', 'C23'] as const).flatMap((f) => {
    const s = path.join(resultsDir, 'replay', `${f}.json`);

    return isSealed(s) ? [{ fold: f, ...readSealed<Omit<FoldSummary, 'fold'>>(s) }] : [];
  });
  const recon = reconOf({
    recon: jsonl<CpuRow>(path.join(reconDir, 'cpu-ledger.jsonl')),
    replay: jsonl<CpuRow>(path.join(resultsDir, 'replay', 'cpu-ledger.jsonl')),
    folds,
    records,
    cap: CPU_REPLAY_CAP
  });

  out.push(...renderRecon(recon), '');
  if (recon.problems.length) console.error(`tables: reconciliation problems: ${recon.problems.join('; ')}`);

  // spend
  out.push('## 4. Spend: GPU-job hours against wall time', '');
  const ledger = path.join(resultsDir, 'ledger.jsonl');

  const spend = spendOf(jsonl(ledger));
  const status = path.join(sd04Dir, 'evidence', 'am4', 'campaign-status.jsonl');

  out.push(
    `Source: ${src(ledger)} (one start and one end row per job attempt; GPU-job hours are the end rows’ wall seconds, the reprojection’s “actual” basis; the ledger span runs from a group’s first start to its last end and includes any stop between controller runs).`,
    '',
    ...renderSpend(spend),
    '',
    '### Controller steps (wall time)',
    '',
    `Source: ${src(status)} (start/end pairs of every controller run, the AM4 stop at exit 3 included; a round’s controller wall time sums its round steps, the one-job R1b/R2 steps included).`,
    '',
    ...renderSteps(stepsOf(jsonl<StatusRow>(status)), spend),
    ''
  );
  out.push('### Reprojections (AM4)', '');
  const rp = path.join(resultsDir, 'plan', 'reprojections.jsonl');

  out.push(`Source: ${src(rp)}.`, '', ...renderReproj(reprojOf(jsonl(rp))), '');

  // storage
  out.push('## 5. Storage', '');
  const ja = path.join(sd04Dir, 'storage', 'JOB_ACTIONS.jsonl');
  const da = path.join(sd04Dir, 'storage', 'DATASET_ACTIONS.jsonl');
  const st = path.join(sd04Dir, 'evidence', 'am4', 'campaign-status.jsonl');
  const free = jsonl<{ t: string; step: string; state: string; freeBytes?: number; cacheBytes?: number }>(st).filter(
    (r): r is { t: string; step: string; state: string; freeBytes: number; cacheBytes?: number } => r.state === 'measure' && typeof r.freeBytes === 'number'
  );

  out.push(`Sources: ${src(ja)}, ${src(da)}, ${src(st)}. Every archive’s sha256 (SQLite and zstd) is in the job-actions log; \`tools/multi-security-d1-pool/sd04/restore_check.py\` restores and re-hashes them independently (VERIFY.md).`, '', ...renderStorage(storageOf({ jobs: jsonl(ja), datasets: jsonl(da), free })), '');

  // comparators
  out.push('## 6. Comparators (report-only; nominal with nominal)', '');
  const rows: ComparatorRow[] = [...nComparators()];

  for (const [s, ms] of Object.entries(banksOf('C24')))
    for (const m of ms.filter((x) => x.roles.includes('robust-leader')))
      rows.push({ label: `SD03 ${s} robust leader (${m.label})`, basis: 'SD03 standalone C24 centre, nominal net (one-symbol door, development)', net: m.centreNet, markedDd: m.centreDd, source: 'SD03 sealed C24 bank (banksOf)' });
  if (fs.existsSync(rk)) {
    const doc = decodeStore<RankingsDoc>(fs.readFileSync(rk, 'utf8'));
    const sel = doc.ranking.filter((r) => r.selected && r.selected.qualified);
    const by = (f: (r: (typeof sel)[number]) => number) => [...sel].sort((a, b) => f(b) - f(a))[0];
    const best = [
      ['SD04 C24 best robust selection', by((r) => r.selected!.robust)],
      ['SD04 C24 best nominal selected centre', by((r) => r.selected!.net)]
    ] as const;

    for (const [label, r] of best)
      if (r)
        rows.push({
          label: `${label} (${r.subset}, ${r.selected!.key})`,
          basis: 'SD04 C24 pool centre, nominal net (census row, development); robust under SD04’s instrument only',
          net: r.selected!.net,
          markedDd: r.selected!.dd,
          bankedDd: r.selected!.bdLiq,
          principalLoss: r.selected!.plLiq,
          robust: r.selected!.robust,
          lots: r.trades?.lots ?? null,
          source: src(rk)
        });
  } else missing('SD04 C24 rows (analysis/rankings.json)');
  out.push(
    ...renderComparators(rows),
    '',
    'No claim is made across different economic, risk or chronology definitions: N is one continuous development run; SD03 rows are standalone one-symbol centres; SD04 rows are pool centres on the C24 door. Robust figures are shown only for SD04 (its own instrument).',
    ''
  );

  // leader and representative detail (the C24 P2 records of rounds B and C; the sealed chains via rankings.json)
  out.push('## 7. Leader and representative detail (C24 centres and supported chains)', '');
  const c24 = path.join(sd04Dir, 'analysis', 'C24.json');

  if (fs.existsSync(rk) && fs.existsSync(c24)) {
    const doc = decodeStore<RankingsDoc>(fs.readFileSync(rk, 'utf8'));
    const roles = decodeStore<{ summary: CutoffSummary }>(fs.readFileSync(c24, 'utf8')).summary.roles as unknown as Record<string, { key: string; subset: string } | null>;
    const lrows = doc.ranking as unknown as LeaderRow[];
    const picks = leaderPicksOf(lrows, roles);
    const want = new Set(picks.map((p) => p.key));
    const details = new Map<string, P2Detail>();
    const files: string[] = [];

    for (const round of ['B', 'C']) {
      const dir = path.join(resultsDir, 'C24', round);

      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz')).sort()) {
        const file = path.join(dir, f);
        const rec = readSealed<{ p2?: P2Detail[] }>(file);

        for (const e of rec.p2 ?? [])
          if (want.has(e.key)) {
            if (details.has(e.key)) throw new Error(`leaders: ${e.key} has two P2 records`);
            details.set(e.key, e);
            files.push(rel(file));
          }
      }
    }
    out.push(
      `Sources: ${src(rk)}, ${src(c24)}, the sealed C24 round-B/C records holding the ${num(details.size)} centres (${[...new Set(files)].length} files under \`results/C24/{B,C}/\`, each in \`results/seals.jsonl\`).`,
      '',
      ...renderLeaders(picks, details, lrows),
      ''
    );
  } else missing('analysis/rankings.json and analysis/C24.json');
  put(path.join(outDir(), 'TABLES.md'), `${out.join('\n')}\n`);
};

const cmd = args[0];

try {
  if (cmd === 'rankings') rankings();
  else if (cmd === 'banks') banks();
  else if (cmd === 'tables') tables();
  else throw new Error('usage: report.ts rankings|banks|tables --out <dir>');
} catch (e) {
  console.error(`report ${cmd}: ${(e as Error).stack ?? e}`);
  process.exitCode = 2;
}
