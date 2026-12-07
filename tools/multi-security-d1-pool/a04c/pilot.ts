// MSD1-A04C PILOT (pre-freeze; brief §6 "a small pilot should measure replay throughput and peak storage"; NON-OFFICIAL,
// purpose diagnostic). It scores NO selector: it replays a predeclared handful of KNOWN fold configurations (A03/A04
// sealed records) to check the replay layer's identity with the sealed GPU records and to time training and outer
// replays. Every replay is counted in assignment04c/results/ledger.jsonl (stage "pilot").
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04c/pilot.ts
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { repoRoot } from '../../../src/multi-security-d1-pool/context.ts';
import { foldOf } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { openA04CPoolDoor } from '../../../src/multi-security-d1-pool-a04c/doors.ts';
import { primaryConfig } from '../../../src/multi-security-d1-pool-a04c/configs.ts';
import { detailHashOfficial, outer, train } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { appendLedger, guardBudget, readSealedAny } from '../../../src/multi-security-d1-pool-a04c/records.ts';
import { textOf } from '../../../src/multi-security-d1-pool/records.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a04c/pilot.ts');

const subjects = [
  { pool: ['DE', 'DIS'], cut: 'C19' as const, cap: null },
  { pool: ['DE', 'DIS'], cut: 'C19' as const, cap: 15 },
  { pool: ['DE', 'DIS', 'GDX', 'ITB', 'VGT'], cut: 'C21' as const, cap: null }
];
const a04Rec = (pool: string[], cut: string) => {
  const f = foldOf(cut);

  return path.join(repoRoot, 'research/multi-security-d1-pool/assignment04/results/S2-CH', `a04-S2CH-${pool.join('.')}-${f.outer}-${cut}.json`);
};

guardBudget(subjects.length * 3);

const out = [];
let replays = 0;
const t0 = performance.now();

for (const s of subjects) {
  const fold = foldOf(s.cut);
  const cfg = primaryConfig(s.cut, s.pool, s.cap);
  const sealed = readSealedAny<{ arms: { arm: string; id: string; row: Record<string, unknown>; wholeRun: Record<string, unknown>; figures: { detailHash: string } }[] }>(a04Rec(s.pool, s.cut));
  const arm = sealed.arms.find((a) => a.arm === (s.cap === null ? 'OFF' : `common:${s.cap}`))!;
  const { door: tDoor } = await openA04CPoolDoor(s.pool, fold.train, 'A04C pilot (training)');
  const { door: oDoor } = await openA04CPoolDoor(s.pool, fold.outer, 'A04C pilot (outer)');
  const a = performance.now();
  const tm = train(tDoor, cfg.candidate);
  const b = performance.now();
  const om = outer(oDoor, cfg.candidate, fold, arm.row.label as string);
  const c = performance.now();
  const h = detailHashOfficial(oDoor, cfg.candidate, fold);
  const d = performance.now();

  replays += 3;

  const rowEq = textOf(om.row) === textOf(arm.row);
  const keys = Object.keys(arm.row).filter((k) => textOf((om.row as Record<string, unknown>)[k]) !== textOf(arm.row[k]));

  out.push({
    subject: `${s.cut} ${s.pool.join('+')} ${s.cap ?? 'OFF'}`,
    id: cfg.id,
    sealedId: arm.id,
    idEqual: cfg.id === arm.id,
    detailHashEqual: h === arm.figures.detailHash,
    rowEqual: rowEq,
    rowFieldsDiffering: keys,
    wholeRunNetEqual: om.wholeRun.net === arm.wholeRun.net,
    wholeRunEnvelope: { cpu: om.wholeRun.envelope, sealed: arm.wholeRun.envelope },
    sliceLedgerVsEngineDd: [om.slice.markedDd, om.slice.markedDdLedger],
    preBoundaryEquity: om.preBoundary.equity,
    trainNet: tm.net,
    trainEqualsPreBoundary: tm.net === om.row.boundaryEquity,
    trainGate: tm.gate,
    seconds: { train: (b - a) / 1000, outer: (c - b) / 1000, officialHash: (d - c) / 1000 },
    rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20)
  });
  console.log(JSON.stringify(out.at(-1)));
}

const seconds = (performance.now() - t0) / 1000;

appendLedger({ stage: 'pilot', unit: 'pilot-identity-timing', replays, seconds: Math.round(seconds * 100) / 100 });
fs.mkdirSync(path.join(repoRoot, 'research/multi-security-d1-pool/assignment04c/evidence/pilot'), { recursive: true });
fs.writeFileSync(
  path.join(repoRoot, `research/multi-security-d1-pool/assignment04c/evidence/pilot/pilot-${new Date().toISOString().replace(/[:.]/g, '-')}.json`),
  `${JSON.stringify({ t: new Date().toISOString(), replays, seconds, subjects: out }, null, 1)}\n`
);
