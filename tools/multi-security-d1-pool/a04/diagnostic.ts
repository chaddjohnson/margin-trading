// MSD1-A04 NON-OFFICIAL diagnostic (PROTOCOL.md §7; purpose `diagnostic`, report-only, never selection or qualification):
// every centre arm of a sealed S1 / S1-REF job record replayed on the CPU reference (src/d1-pools/evaluate.ts
// evaluatePoolDetail, the authoritative engine) and RECONCILED bit-exactly to the official detail-record hash sealed by the
// job (arm.figures.detailHash); a mismatch stops the tool (exit 2). From the replay (runPoolCandidate with detail): entry
// grants and refusals by occupant (the pool's funding records), virtual cap exits per book (the books' standalone trades:
// count, age, net; virtual trades whose exit the cap changed vs OFF), the next same-book virtual decision after a funded cap
// exit and whether it was funded, and per-trade/annual exports for the predeclared subset. Reads only the D24 door files.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     tools/multi-security-d1-pool/a04/diagnostic.ts --stage S1|S1-REF [--only <key>]
// Output: research/multi-security-d1-pool/assignment04/diagnostics/<stage>/<job>.json (sealed, A04's seal log; labelled
// non-official) and diagnostics/exports/trades/*.csv (the predeclared subset).
import fs from 'node:fs';
import path from 'node:path';
import { canonHash } from '../../../src/gpu-backend/canon.ts';
import { evaluatePoolDetail, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import type { VTradeN } from '../../../src/d1-pools/pool.ts';
import { CAP_REASON } from '../../../src/d1-hold-cap/config.ts';
import { poolOf, referenceTopology } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import {
  type StartRow,
  armsOf,
  referenceRows,
  rowsOfPool
} from '../../../src/multi-security-d1-pool-a04/population.ts';
import { openA04PoolDoor, releaseSymDoors } from '../../../src/multi-security-d1-pool-a04/doors.ts';
import { recordFile } from '../../../src/multi-security-d1-pool-a04/stages.ts';
import { jobMap } from '../../../src/multi-security-d1-pool-a04/plan.ts';
import {
  COPX_FREE_REFERENCES,
  NAMED_REFERENCES,
  a04Dir,
  baseOptions
} from '../../../src/multi-security-d1-pool-a04/context.ts';
import { readSealedA04, sealA04 } from '../../../src/multi-security-d1-pool-a04/records.ts';
import { sealedSelection } from '../../../src/multi-security-d1-pool-a04/population.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic')
  throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const stage = opt('stage') ?? 'S1';
const only = opt('only');
const outDir = path.join(a04Dir, 'diagnostics', stage);
const exportDir = path.join(a04Dir, 'diagnostics', 'exports', 'trades');

interface SealedArm {
  arm: string;
  kind: string;
  id: string;
  instrumented: boolean;
  figures: { error?: string; detailHash?: string; centre?: { net: number } };
  evidence: { select?: { robust: number }; qualified?: boolean } | null;
}
interface SealedRow {
  row: string;
  role: string;
  category: string;
  id: string;
  arms: SealedArm[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;
const sel = sealedSelection();
const subjectPools = new Set<string>([...NAMED_REFERENCES, ...sel.shortlist, ...COPX_FREE_REFERENCES]);

// the predeclared export subset of a row (PROTOCOL.md §7): OFF, the instrumented capped arm with the highest selection
// robust among the Q1–Q6-qualified, the capped arm with the highest centre net
const exportArms = (r: SealedRow) => {
  if (!subjectPools.has(r.row.split('|')[0]!)) return new Set<string>();

  const capped = r.arms.filter((a) => a.kind !== 'off' && !a.figures.error);
  const q = capped.filter((a) => a.instrumented && a.evidence?.qualified);
  const bestRobust = [...q].sort((a, b) => b.evidence!.select!.robust - a.evidence!.select!.robust)[0];
  const bestNet = [...capped].sort((a, b) => b.figures.centre!.net - a.figures.centre!.net)[0];

  return new Set(['OFF', bestRobust?.arm, bestNet?.arm].filter(Boolean) as string[]);
};

const capExitOf = (t: VTradeN) => !t.open && t.fills.length > 0 && t.fills.at(-1)!.reason === CAP_REASON;

const runJob = async (job: string, key: string, rows: StartRow[], topologySymbols: string[]) => {
  const out = path.join(outDir, `${job}.json`);

  if (fs.existsSync(out)) {
    console.log(`skip ${job}: diagnosed`);
    return;
  }

  const sealed = readSealedA04<{ rows: SealedRow[] }>(recordFile(stage, job));
  const { door } = await openA04PoolDoor(topologySymbols, 'D24', `A04 diagnostic ${job} (non-official, CPU reference)`);
  const sTime = door.sym[door.symbols[0]!]!.ds.sTime;
  const rowsOut = [];
  let mismatches = 0;

  for (const r of rows) {
    const sr = sealed.rows.find((x) => x.row === r.row);

    if (!sr || sr.id !== r.id) throw new Error(`${job}: no sealed row ${r.row}`);

    const arms = armsOf(r);
    const exp = exportArms(sr);
    const offX = runPoolCandidate(door, arms[0]!.candidate, baseOptions, true);
    const offTrades = new Map(
      offX.books.flatMap((b) => b.trades.map((t) => [`${b.book}|${t.eS}|${t.eRaw}`, t] as const))
    );
    const armsOut = [];

    for (const a of arms) {
      const s = sr.arms.find((x) => x.arm === a.arm);

      if (!s || s.id !== a.id) throw new Error(`${job} ${r.row}: no sealed arm ${a.arm}`);
      if (s.figures.error) {
        armsOut.push({ arm: a.arm, error: s.figures.error });
        continue;
      }

      const rec = evaluatePoolDetail(door, a.candidate, baseOptions);
      const hash = canonHash(rec);
      const reconciled = hash === s.figures.detailHash;

      if (!reconciled) mismatches++;

      const x = runPoolCandidate(door, a.candidate, baseOptions, true);
      const fund = x.result.funding;
      const byOccupant: Record<string, Record<string, number>> = {};
      const granted: Record<string, number> = {};

      for (const f of fund) {
        if (f.outcome === 'granted') granted[f.book] = (granted[f.book] ?? 0) + 1;
        else {
          const m = (byOccupant[f.book] ??= {});
          const k = f.reason === 'slot occupied' ? (f.occupantBook ?? 'order') : f.reason;

          m[k] = (m[k] ?? 0) + 1;
        }
      }

      // virtual cap exits and the virtual trades the cap changed vs OFF
      const virtual = Object.fromEntries(
        x.books.map((b) => {
          const caps = b.trades.filter(capExitOf);
          const ages = caps.map((t) => (sTime[t.fills.at(-1)!.s]! - sTime[t.eS]!) / 86400);
          let changed = 0;
          let changedDelta = 0;

          for (const t of caps) {
            const o = offTrades.get(`${b.book}|${t.eS}|${t.eRaw}`);

            if (o && (o.fills.at(-1)?.s !== t.fills.at(-1)!.s || o.vNet !== t.vNet)) {
              changed++;
              changedDelta += t.vNet - o.vNet;
            }
          }
          return [
            b.book,
            {
              trades: b.trades.length,
              capExits: caps.length,
              capAgeMax: ages.length ? Math.max(...ages) : null,
              capAgeMin: ages.length ? Math.min(...ages) : null,
              capNet: r2(caps.reduce((u, t) => u + t.vNet, 0)),
              capWins: caps.filter((t) => t.vNet > 0).length,
              changedVsOff: changed,
              changedVsOffDelta: r2(changedDelta)
            }
          ];
        })
      );

      // after each FUNDED cap exit: the same book's next virtual decision and its funding outcome
      const nextDecision = x.result.lots
        .filter((l) => !l.open && l.fills.at(-1)!.reason === CAP_REASON)
        .map((l) => {
          const s0 = l.fills.at(-1)!.s;
          const book = x.books.find((b) => b.book === l.book)!;
          const t = book.trades.find((u) => u.dS >= s0 && u.id !== l.trade.id) ?? null;
          const f = t ? fund.find((u) => u.book === l.book && u.trade === t.id) : undefined;

          return {
            book: l.book,
            exit: door.dates[s0],
            nextDecision: t ? door.dates[t.dS] : null,
            sessions: t ? t.dS - s0 : null,
            outcome: f ? f.outcome : null,
            occupant: f && f.outcome === 'refused' ? (f.occupantBook ?? f.reason) : null
          };
        });

      if (exp.has(a.arm)) {
        fs.mkdirSync(exportDir, { recursive: true });

        const lines = ['book,entry,exit,reason,days,net,mae,maeAt'];

        for (const y of rec.risk.rows)
          lines.push([y.book, y.entry, y.exit ?? '', y.reason, y.days, y.net, y.mae, y.maeAt ?? ''].join(','));
        fs.writeFileSync(
          path.join(exportDir, `${r.row.replace(/[|+:]/g, '_')}__${a.arm.replace(/[:]/g, '_')}.csv`),
          `${lines.join('\n')}\n`
        );
      }
      armsOut.push({
        arm: a.arm,
        id: a.id,
        reconciled,
        cpuHash: hash,
        grantedByBook: granted,
        refusedByBookAndOccupant: byOccupant,
        virtual,
        afterFundedCapExit: nextDecision,
        annual: { marked: rec.years },
        exported: exp.has(a.arm)
      });
    }
    rowsOut.push({ row: r.row, id: r.id, arms: armsOut });
    if (global.gc) global.gc();
  }
  releaseSymDoors();
  sealA04(
    out,
    {
      kind: 'MSD1-A04 non-official CPU diagnostic (purpose diagnostic; report-only; reconciled to the official records)',
      t: new Date().toISOString(),
      stage,
      job,
      key,
      mismatches,
      rows: rowsOut
    },
    `A04 diagnostic ${job}`
  );
  console.log(`${job}: ${rowsOut.reduce((u, x) => u + x.arms.length, 0)} arms, ${mismatches} hash mismatches`);
  if (mismatches) {
    console.error(`STOP: ${mismatches} arm(s) of ${job} do not reconcile with the official detail hash`);
    process.exit(2);
  }
};

const main = async () => {
  for (const j of jobMap().jobs.filter((x) => x.stage === stage)) {
    if (only && j.key !== only) continue;
    if (!fs.existsSync(recordFile(stage, j.job))) {
      console.log(`skip ${j.job}: not sealed`);
      continue;
    }
    if (stage === 'S1') await runJob(j.job, j.key, rowsOfPool(j.key), poolOf(j.key).symbols);
    else if (stage === 'S1-REF')
      await runJob(
        j.job,
        j.key,
        referenceRows().filter((r) => r.pool === j.key),
        referenceTopology(j.key).books.map((b) => b.symbol)
      );
    else throw new Error(`the diagnostic covers S1 and S1-REF (got ${stage})`);
  }
};

await main();
