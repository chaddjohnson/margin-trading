// MSD1-A04 supplementary trade/annual exports (PROTOCOL.md §7; NON-OFFICIAL, purpose diagnostic, report-only). The CPU
// diagnostic (diagnostic.ts) exports the predeclared rows (named references, A03 shortlist, COPX-free references); this tool
// adds the rest of §7's export set — per category the instrumented capped arm with the LARGEST and the SMALLEST Δ selection
// robust vs its row's OFF (representative winners and losers), with that row's OFF — and every arm the report cites by name
// (`--arm "<row>@<arm>"`, repeatable). Each export is the CPU reference's detailed replay (src/d1-pools/evaluate.ts
// evaluatePoolDetail) RECONCILED bit-exactly to the arm's official detail-record hash (figures.detailHash); a mismatch
// withholds the export and exits 2. Reads only the D24 door files. Output:
// research/multi-security-d1-pool/assignment04/diagnostics/exports/report-arms/{<row>__<arm>-trades.csv, -annual.csv, index.json}
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     tools/multi-security-d1-pool/a04/export_arms.ts [--arm "<row>@<arm>" ...]
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { canonHash } from '../../../src/gpu-backend/canon.ts';
import { evaluatePoolDetail } from '../../../src/d1-pools/evaluate.ts';
import { poolOf, referenceTopology } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import { type StartRow, armsOf, referenceRows, startRows } from '../../../src/multi-security-d1-pool-a04/population.ts';
import { openA04PoolDoor, releaseSymDoors } from '../../../src/multi-security-d1-pool-a04/doors.ts';
import { recordFile } from '../../../src/multi-security-d1-pool-a04/stages.ts';
import { jobMap } from '../../../src/multi-security-d1-pool-a04/plan.ts';
import { a04Dir, baseOptions } from '../../../src/multi-security-d1-pool-a04/context.ts';
import { readSealedA04 } from '../../../src/multi-security-d1-pool-a04/records.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04/export_arms.ts');

interface SealedArm {
  arm: string;
  kind: string;
  id: string;
  instrumented: boolean;
  figures: { error?: string; detailHash?: string; annualRealized?: Record<string, number> };
  evidence: { select: { robust: number } } | null;
}
interface SealedRow {
  row: string;
  category: string;
  id: string;
  arms: SealedArm[];
}

const argv = process.argv.slice(2);
const named = argv.flatMap((x, i) => (x === '--arm' && argv[i + 1] ? [argv[i + 1]!] : []));
const OUT = path.join(a04Dir, 'diagnostics', 'exports', 'report-arms');
const DIAG_EXPORTS = path.join(a04Dir, 'diagnostics', 'exports', 'trades');
const safe = (row: string, arm: string) => `${row.replace(/[|+:]/g, '_')}__${arm.replace(/[:]/g, '_')}`;

// sealed rows (S1 and S1-REF) by row label, with the job that sealed them
const jobs = jobMap().jobs.filter((j) => j.stage === 'S1' || j.stage === 'S1-REF');
const sealedRows = new Map<string, { row: SealedRow; job: string; stage: string; key: string }>();

for (const j of jobs) {
  const f = recordFile(j.stage, j.job);

  if (!fs.existsSync(f)) throw new Error(`${j.job} is not sealed`);
  for (const r of readSealedA04<{ rows: SealedRow[] }>(f).rows)
    sealedRows.set(r.row, { row: r, job: j.job, stage: j.stage, key: j.key });
}

// the wanted (row, arm, why) set
const want: { row: string; arm: string; why: string }[] = [];
const add = (row: string, arm: string, why: string) => {
  const w = want.find((x) => x.row === row && x.arm === arm);

  if (w) w.why += `; ${why}`;
  else want.push({ row, arm, why });
};

for (const cat of ['neither', 'VGT only', 'GDX only', 'both']) {
  const cands: { row: string; arm: string; d: number }[] = [];

  for (const { row: r, stage } of sealedRows.values()) {
    if (stage !== 'S1' || r.category !== cat) continue;

    const off = r.arms.find((a) => a.kind === 'off')!;

    for (const a of r.arms)
      if (a.kind !== 'off' && a.instrumented && a.evidence && off.evidence)
        cands.push({ row: r.row, arm: a.arm, d: a.evidence.select.robust - off.evidence.select.robust });
  }
  cands.sort((u, v) => v.d - u.d || u.row.localeCompare(v.row) || u.arm.localeCompare(v.arm));

  const best = cands[0]!;
  const worst = cands.at(-1)!;

  add(best.row, best.arm, `${cat}: largest Δ selection robust vs OFF (${best.d.toFixed(2)})`);
  add(best.row, 'OFF', `${cat}: the OFF of the largest-Δ row`);
  add(worst.row, worst.arm, `${cat}: smallest Δ selection robust vs OFF (${worst.d.toFixed(2)})`);
  add(worst.row, 'OFF', `${cat}: the OFF of the smallest-Δ row`);
}
for (const n of named) {
  const [row, arm] = n.split('@') as [string, string];

  add(row, arm, 'cited in REPORT.md');
  add(row, 'OFF', 'the OFF of a cited row');
}

fs.mkdirSync(OUT, { recursive: true });

const index: Record<string, unknown>[] = [];
let mismatches = 0;
const byJob = new Map<string, typeof want>();

for (const w of want) {
  const s = sealedRows.get(w.row);

  if (!s) throw new Error(`no sealed row ${w.row}`);
  if (fs.existsSync(path.join(DIAG_EXPORTS, `${safe(w.row, w.arm)}.csv`))) {
    index.push({ ...w, exportedBy: 'diagnostic.ts (diagnostics/exports/trades/)', file: `${safe(w.row, w.arm)}.csv` });
    continue;
  }
  byJob.set(s.job, [...(byJob.get(s.job) ?? []), w]);
}

for (const [job, ws] of byJob) {
  const s = sealedRows.get(ws[0]!.row)!;
  const symbols =
    s.stage === 'S1' ? poolOf(s.key).symbols : referenceTopology(s.key).books.map((b) => b.symbol);
  const { door } = await openA04PoolDoor(
    symbols,
    'D24',
    `A04 report-arm exports ${job} (non-official, CPU reference; training only)`
  );
  const rowsOf: StartRow[] = s.stage === 'S1' ? startRows().filter((r) => r.pool === s.key) : referenceRows();

  for (const w of ws) {
    const r = rowsOf.find((x) => x.row === w.row)!;
    const a = armsOf(r).find((x) => x.arm === w.arm);
    const sa = sealedRows.get(w.row)!.row.arms.find((x) => x.arm === w.arm);

    if (!a || !sa || sa.id !== a.id) throw new Error(`${w.row}: no arm ${w.arm}`);

    const rec = evaluatePoolDetail(door, a.candidate, baseOptions);
    const reconciled = canonHash(rec) === sa.figures.detailHash;
    const name = safe(w.row, w.arm);

    if (!reconciled) {
      mismatches++;
      index.push({ ...w, reconciled, note: 'withheld: the CPU replay does not reconcile with the official detail hash' });
      continue;
    }

    const lines = ['book,entry,exit,reason,days,net,mae,maeAt'];

    for (const y of rec.risk.rows)
      lines.push([y.book, y.entry, y.exit ?? '', y.reason, y.days, y.net, y.mae, y.maeAt ?? ''].join(','));
    fs.writeFileSync(path.join(OUT, `${name}-trades.csv`), `${lines.join('\n')}\n`);

    const years = [...new Set([...Object.keys(rec.years), ...Object.keys(sa.figures.annualRealized ?? {})])].sort();

    fs.writeFileSync(
      path.join(OUT, `${name}-annual.csv`),
      `${['year,marked,realized', ...years.map((y) => `${y},${rec.years[y] ?? ''},${sa.figures.annualRealized?.[y] ?? ''}`)].join('\n')}\n`
    );
    index.push({ ...w, reconciled, files: [`${name}-trades.csv`, `${name}-annual.csv`], lots: rec.risk.rows.length });
    if (global.gc) global.gc();
  }
  releaseSymDoors();
  console.log(`${job}: ${ws.length} arm(s)`);
}

fs.writeFileSync(
  path.join(OUT, 'index.json'),
  `${JSON.stringify(
    {
      kind: 'MSD1-A04 supplementary report-arm exports (NON-OFFICIAL, purpose diagnostic; CPU replays reconciled to the official detail hashes)',
      generated: new Date().toISOString(),
      purpose: process.env.GPU_POLICY_PURPOSE,
      definitions: {
        trades: 'one row per funded lot of the detailed record (risk.rows): book, entry and exit session, exit reason, calendar days held, net, MAE and its time',
        annual: "marked = the record's change of the marked net inside each calendar year (CPU detailed record); realized = Σ net of the lots closed in the year (the official record's annualRealized)"
      },
      exports: index
    },
    null,
    1
  )}\n`
);
console.log(`report-arm exports: ${index.length} entries, ${mismatches} mismatches`);
if (mismatches) process.exitCode = 2;
