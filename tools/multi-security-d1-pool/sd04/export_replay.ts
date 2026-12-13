// MSD1-SD04 C24 export replays (NON-OFFICIAL, purpose diagnostic; PROTOCOL.md 1.0.0 §9.4: "Exported C24 leaders and
// representatives are replayed likewise against their P2 detail hash"; AM4 brief §3: detail identity AND metric values, never
// the hash alone). Outside the study's code digest (tools/). Never a selection, qualification or ranking input.
//
//   run      every subject of analysis/exports.json (≤ 200, predeclared rule in analysis_core.ts exportSubjects; the file
//            committed before this runs) replayed on the authoritative TypeScript engine on its C24 superset door (SD03's
//            pinned D24 prefixes; no data after 2024-12-31): the CPU detail record's canonical hash (evaluatePoolDetail, A04C
//            detailHashA04C) against the GPU P2 detailHash AND the centre and cost-10-bps stress values (recon_core
//            compareP2: counts, ids and flags equal, dollars within $0.01, shares within 1e-9). Per-subject results are
//            appended to results/exports/C24-progress.jsonl (resumable); the sealed record results/exports/C24.json at the
//            end; CPU ledger rows in results/recon/cpu-ledger.jsonl. A mismatch is reported and sealed as it is (exit 4).
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/export_replay.ts run
import fs from 'node:fs';
import path from 'node:path';
import type { PoolCandidate, PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { detailHashA04C } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { CPU_REPLAY_CAP, cutoffs, resultsDir, sd04Dir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { openSd04Door } from '../../../src/multi-security-d1-pool-sd04/doors.ts';
import { poolCandidate } from '../../../src/multi-security-d1-pool-sd04/candidate.ts';
import { subsetByName } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { doorAssignment } from '../../../src/multi-security-d1-pool-sd04/plan.ts';
import { configOf, recordFile } from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import { BASE, STRESSES } from '../../../src/multi-security-d1-pool-sd04/evidence.ts';
import { isCommitted, isSealed, readSealed, rel, seal, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import { type P2Cpu, type P2Gpu, compareP2 } from './recon_core.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const C = 'C24' as const;
const exportsFile = path.join(sd04Dir, 'analysis', 'exports.json');
const outDir = path.join(resultsDir, 'exports');
const progressFile = path.join(outDir, `${C}-progress.jsonl`);
const sealedFile = path.join(outDir, `${C}.json`);
const cpuLedger = path.join(resultsDir, 'recon', 'cpu-ledger.jsonl');
const ENGINE_RUNS_PER_SUBJECT = 5; // detail, centre (record + envelope run), cost-10-bps stress (record + envelope run)
const LABEL = 'diagnostic: C24 export CPU replay (PROTOCOL.md 1.0.0 §9.4); never selection evidence';

const cpuRecord = (door: PoolDoor, cand: PoolCandidate, o: PoolEvalOptions) => {
  const rec = evaluatePool(door, cand, o);
  const x = runPoolCandidate(door, cand, o, false, false, { cache: false });

  return { ...rec, envelope: envelopeOfPool(door, x, o) }; // the Phase 14 pool CPU reference (as recon.ts R1b)
};

// the CPU subjects already used: the sealed fold replays (one subject per replayed slice configuration), the reconciliation
// checkpoints (their ledger) and this tool's own progress
const subjectsUsed = () => {
  let n = 0;

  for (const f of ['C19', 'C21', 'C23']) {
    const s = path.join(resultsDir, 'replay', `${f}.json`); // replay.ts foldSummaryFile: { subjects: number, … }

    if (fs.existsSync(s)) n += readSealed<{ subjects: number }>(s).subjects;
  }
  if (fs.existsSync(cpuLedger))
    for (const l of fs.readFileSync(cpuLedger, 'utf8').split('\n').filter(Boolean)) {
      const r = JSON.parse(l) as { check?: string; subjects?: number };

      if (r.check && r.check !== 'export') n += r.subjects ?? 0;
    }
  return n;
};

interface Subject {
  key: string;
  subset: string;
  reasons: string[];
  role: string;
  qualified: boolean;
  detailHash: string;
}
interface Progress {
  key: string;
  ok: boolean;
  hashEqual: boolean;
  fields: number;
  exactFields: number;
  maxDollarDelta: number;
  mismatches: unknown[];
  record: string;
  seconds: number;
}

const evidenceOf = (key: string, subset: string) => {
  const door = doorAssignment().doorOf[subset]!;

  for (const round of ['B', 'C'] as const) {
    const f = recordFile(C, round, door);

    if (!isSealed(f)) continue;

    const r = readSealed<{ p2: P2Gpu[] }>(f);
    const e = r.p2.find((x) => x.key === key);

    if (e) return { gpu: e, file: f, door };
  }
  throw new Error(`${key}: no P2 evidence in the sealed C24 round-B/C records of ${door}`);
};

const run = async () => {
  if (isSealed(sealedFile)) {
    const r = readSealed<{ ok: boolean }>(sealedFile);

    console.log(`${rel(sealedFile)} exists: ${r.ok ? 'all identical' : 'MISMATCH'}`);
    process.exitCode = r.ok ? 0 : 4;
    return;
  }
  if (!fs.existsSync(exportsFile)) throw new Error(`${rel(exportsFile)} is missing (analysis.ts final)`);
  if (!isCommitted(exportsFile)) throw new Error(`${rel(exportsFile)} is not committed (the subjects are predeclared)`);

  const ex = JSON.parse(fs.readFileSync(exportsFile, 'utf8')) as { subjects: Subject[] };

  if (ex.subjects.length > 200) throw new Error('more than 200 export subjects');

  const done = new Map<string, Progress>(
    fs.existsSync(progressFile)
      ? fs
          .readFileSync(progressFile, 'utf8')
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l) as Progress)
          .map((p) => [p.key, p])
      : []
  );
  const used = subjectsUsed();

  if (used + ex.subjects.length > CPU_REPLAY_CAP)
    throw new Error(`CPU subjects ${used} + ${ex.subjects.length} exports exceed the cap ${CPU_REPLAY_CAP}: STOP`);
  fs.mkdirSync(outDir, { recursive: true });

  const doors = new Map<string, { door: PoolDoor; pin: string }>();
  const t0 = Date.now();
  let fresh = 0;

  for (const s of ex.subjects) {
    if (done.has(s.key)) continue;

    const t1 = Date.now();
    const { gpu, file, door: sup } = evidenceOf(s.key, s.subset);

    if (gpu.detailHash !== s.detailHash) throw new Error(`${s.key}: exports.json detail hash differs from the sealed record`);

    let d = doors.get(sup);

    if (!d) {
      if (doors.size >= 4) doors.clear(); // bounded memory: subjects are grouped by rank, not by door
      d = await openSd04Door(cutoffs[C].door, subsetByName(sup).symbols, `C24 export replay (diagnostic)`);
      doors.set(sup, d);
    }

    const cand = poolCandidate(configOf(C, s.key).members);
    const detail = evaluatePoolDetail(d.door, cand, BASE);
    const centre = cpuRecord(d.door, cand, BASE);
    const s10 = cpuRecord(d.door, cand, STRESSES['cost 10 bps']!);
    const cpu: P2Cpu = {
      id: centre.id,
      detailHash: detailHashA04C(detail),
      centre: {
        net: centre.net,
        dd: centre.dd,
        envelope: centre.envelope as unknown as Record<string, number>,
        lots: centre.lots,
        wins: centre.wins,
        losses: centre.losses,
        interest: centre.interest,
        costs: centre.costs,
        sessionsHeld: centre.sessionsHeld,
        sessions: centre.sessions,
        years: centre.years,
        topEpisodeShare: centre.topEpisodeShare,
        signature: centre.signature,
        funded: centre.funded
      },
      stress10: { net: s10.net, dd: s10.dd, envelope: s10.envelope as unknown as Record<string, number> }
    };
    const c = compareP2(gpu, cpu);
    const p: Progress = {
      key: s.key,
      ok: c.ok,
      hashEqual: c.hashEqual,
      fields: c.checks.length,
      exactFields: c.checks.filter((k) => k.exact).length,
      maxDollarDelta: Math.max(0, ...c.checks.map((k) => k.delta ?? 0)),
      mismatches: c.checks.filter((k) => !k.ok),
      record: rel(file),
      seconds: (Date.now() - t1) / 1000
    };

    fs.appendFileSync(progressFile, `${JSON.stringify(p)}\n`);
    done.set(s.key, p);
    fresh++;
    if (global.gc) global.gc();
    if (fresh % 10 === 0) console.log(`export replay: ${done.size}/${ex.subjects.length}`);
  }

  const subjects = ex.subjects.map((s) => ({ ...s, ...done.get(s.key)! }));
  const ok = subjects.length > 0 && subjects.every((s) => s.ok);

  fs.mkdirSync(path.dirname(cpuLedger), { recursive: true });
  fs.appendFileSync(
    cpuLedger,
    `${JSON.stringify({ t: new Date().toISOString(), check: 'export', cutoff: C, subjects: fresh, engineRuns: fresh * ENGINE_RUNS_PER_SUBJECT, seconds: (Date.now() - t0) / 1000, ok, pid: process.pid })}\n`
  );
  seal(
    sealedFile,
    {
      stage: 'C24 export CPU replays (diagnostic)',
      purpose: LABEL,
      cutoff: C,
      exports: { file: rel(exportsFile), sha256: sha256File(exportsFile) },
      rule: 'every predeclared export subject: the CPU detail record’s canonical hash equal to the GPU P2 detailHash AND the centre and cost-10-bps stress values equal (counts, ids, flags exact; dollars within $0.01; shares within 1e-9); never the hash alone',
      subjects,
      counts: {
        subjects: subjects.length,
        identical: subjects.filter((s) => s.ok).length,
        hashEqual: subjects.filter((s) => s.hashEqual).length,
        engineRuns: subjects.length * ENGINE_RUNS_PER_SUBJECT,
        fieldsCompared: subjects.reduce((a, s) => a + s.fields, 0),
        fieldsBitIdentical: subjects.reduce((a, s) => a + s.exactFields, 0)
      },
      maxDollarDelta: Math.max(0, ...subjects.map((s) => s.maxDollarDelta)),
      ok,
      finished: new Date().toISOString()
    },
    'export replay C24'
  );
  console.log(`export replay C24: ${subjects.filter((s) => s.ok).length}/${subjects.length} identical (${rel(sealedFile)})`);
  process.exitCode = ok ? 0 : 4;
};

const cmd = process.argv[2];

try {
  if (cmd === 'run') await run();
  else throw new Error('usage: export_replay.ts run');
} catch (e) {
  console.error(`export_replay ${cmd}: ${(e as Error).stack ?? e}`);
  process.exitCode = 2;
}
