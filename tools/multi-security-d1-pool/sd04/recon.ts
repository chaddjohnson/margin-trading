// MSD1-SD04 real-data CPU/GPU risk reconciliation checkpoints (PROTOCOL-1.2.0.md §6; NON-OFFICIAL, purpose diagnostic; the
// authoritative TypeScript engine on the same superset door and cutoff as the GPU job; SD03's pinned prefixes, no data
// after 2024-12-31). Never a selection, qualification or ranking input. Outside the study's code digest (tools/).
//
//   r1a --cutoff C   the earliest sealed round-A record of C (canonical door order): ≤ 48 census rows, every column
//                    against `censusRow` of the CPU record → results/recon/R1a-<C>-<door>.json (sealed)
//   r1b --cutoff C   the first ≤ 6 P2 centres of the sealed round-B records (canonical door order, record order): detail
//                    hash AND centre/stress values → results/recon/R1b-<C>.json (sealed)
//   fixture          pre-campaign: R1a's comparison and R1b's detail construction on pilot-D24's real sealed GPU
//                    census rows and slice detail hashes → evidence/am4/recon-fixture.json (not sealed)
//   r2               the first sealed C21 round-A record holding C19 slice rows: its sealed slice replay
//                    (results/replay/C19/<door>.json.gz, written by `replay.ts replay --fold C19`) checked complete and
//                    reconciled → results/recon/R2-C21-<door>.json (sealed)
// Exit: 0 reconciled (or already sealed and reconciled); 4 a mismatch (the evidence is sealed as it is: STOP); 5 pending
// (no applicable record yet: the controller runs one more job); 2 any other error. CPU ledger results/recon/cpu-ledger.jsonl.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 tools/multi-security-d1-pool/sd04/recon.ts <command>
import fs from 'node:fs';
import path from 'node:path';
import type { PoolCandidate, PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { envelopeOfPool, evaluatePool, evaluatePoolDetail, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { detailHashA04C } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { type CutoffKey, cutoffKeys, cutoffs, resultsDir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { openSd04Door } from '../../../src/multi-security-d1-pool-sd04/doors.ts';
import { poolCandidate } from '../../../src/multi-security-d1-pool-sd04/candidate.ts';
import { subsetByName } from '../../../src/multi-security-d1-pool-sd04/enumerate.ts';
import { doorAssignment } from '../../../src/multi-security-d1-pool-sd04/plan.ts';
import { type ARecord, configOf, recordFile } from '../../../src/multi-security-d1-pool-sd04/stages.ts';
import { BASE, CENSUS_COLUMNS, STRESSES, censusRow } from '../../../src/multi-security-d1-pool-sd04/evidence.ts';
import { isSealed, readSealed, rel, seal, sha256File } from '../../../src/multi-security-d1-pool-sd04/records.ts';
import {
  type P2Cpu,
  type P2Gpu,
  type ReplaySubjectLite,
  R1A_MAX,
  R1B_MAX,
  R2_MAX,
  compareCensusRow,
  compareP2,
  pickCensusRows,
  r2Verdict
} from './recon_core.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const reconDir = path.join(resultsDir, 'recon');
const ledger = path.join(reconDir, 'cpu-ledger.jsonl');
const fileOf = (door: string) => `${door.replace(/\+/g, '_')}.json`;
const LABEL = 'diagnostic: real-data CPU/GPU risk reconciliation checkpoint (PROTOCOL-1.2.0.md §6); never selection evidence';

// the sealed round records of a cutoff and round, as the contiguous prefix of the canonical door order (rounds run in
// that order; a gap ends the prefix)
const sealedPrefix = (c: CutoffKey, round: 'A' | 'B') => {
  const out: { door: string; file: string }[] = [];

  for (const d of doorAssignment().supersets) {
    const f = recordFile(c, round, d.name);

    if (!isSealed(f)) break;
    out.push({ door: d.name, file: f });
  }
  return out;
};
const done = (file: string) => {
  const r = readSealed<{ ok: boolean }>(file);

  console.log(`${rel(file)} exists: ${r.ok ? 'reconciled' : 'MISMATCH'}`);
  process.exitCode = r.ok ? 0 : 4;
};
const ledgerRow = (row: Record<string, unknown>) => {
  fs.mkdirSync(reconDir, { recursive: true });
  fs.appendFileSync(ledger, `${JSON.stringify({ t: new Date().toISOString(), ...row, pid: process.pid })}\n`);
};
const cpuRecord = (door: PoolDoor, cand: PoolCandidate, o: PoolEvalOptions) => {
  const rec = evaluatePool(door, cand, o);
  const x = runPoolCandidate(door, cand, o, false, false, { cache: false });

  return { ...rec, envelope: envelopeOfPool(door, x, o) }; // the Phase 14 pool CPU reference (cpuEvalWorker.ts)
};
const cutoff = () => {
  const c = opt('cutoff') as CutoffKey;

  if (!cutoffKeys.includes(c)) throw new Error('--cutoff C19|C21|C23|C24');
  return c;
};

// ----- R1a -----

const r1a = async (c: CutoffKey) => {
  const first = sealedPrefix(c, 'A')[0];

  if (!first) {
    console.log(`R1a ${c}: pending (no sealed round-A record)`);
    process.exitCode = 5;
    return;
  }

  const out = path.join(reconDir, `R1a-${c}-${fileOf(first.door)}`);

  if (fs.existsSync(out)) return done(out);
  for (const f of fs.existsSync(reconDir) ? fs.readdirSync(reconDir) : [])
    if (f.startsWith(`R1a-${c}-`)) throw new Error(`R1a ${c} exists for another record (${f})`);

  const t0 = Date.now();
  const a = readSealed<ARecord & { superset: string; trainingDoor: string }>(first.file);

  if (JSON.stringify(a.census.columns) !== JSON.stringify(CENSUS_COLUMNS)) throw new Error('census columns differ');

  const rows = pickCensusRows(
    a.census.rows,
    (r) => r[0] as string,
    (r) => configOf(c, r[0] as string).subset.size
  );
  const { door, pin } = await openSd04Door(cutoffs[c].door, subsetByName(a.superset).symbols, `R1a census reconciliation ${c} (diagnostic)`);
  const subjects = rows.map((g) => {
    const key = g[0] as string;
    const x = configOf(c, key);
    const cand = poolCandidate(x.members);
    const cpu = censusRow(key, cand, cpuRecord(door, cand, BASE));
    const cmp = compareCensusRow(CENSUS_COLUMNS, g, cpu);

    if (global.gc) global.gc();
    return { key, size: x.subset.size, ok: cmp.ok, exactFields: cmp.checks.filter((k) => k.exact).length, fields: cmp.checks.length, mismatches: cmp.checks.filter((k) => !k.ok), maxDollarDelta: Math.max(0, ...cmp.checks.map((k) => k.delta ?? 0)) };
  });
  const ok = subjects.length > 0 && subjects.every((s) => s.ok);

  seal(
    out,
    {
      stage: 'R1a census whole-run reconciliation (diagnostic)',
      purpose: LABEL,
      cutoff: c,
      door: cutoffs[c].door,
      superset: a.superset,
      doorPin: pin,
      roundA: { file: rel(first.file), sha256: sha256File(first.file) },
      rule: `≤ ${R1A_MAX} census rows (one per size present, then evenly spaced in canonical key order); every CENSUS_COLUMNS field of the GPU row against censusRow of the CPU record (evaluatePool + envelopeOfPool, the pool CPU reference): ids, counts, flags and per-book lots equal; dollar fields within $0.01`,
      rowsInRecord: a.census.rows.length,
      subjects,
      engineRuns: subjects.length * 2,
      fieldsCompared: subjects.reduce((s, x) => s + x.fields, 0),
      fieldsBitIdentical: subjects.reduce((s, x) => s + x.exactFields, 0),
      maxDollarDelta: Math.max(0, ...subjects.map((s) => s.maxDollarDelta)),
      ok,
      finished: new Date().toISOString()
    },
    `recon R1a ${c}`
  );
  ledgerRow({ check: 'R1a', cutoff: c, subjects: subjects.length, engineRuns: subjects.length * 2, seconds: (Date.now() - t0) / 1000, ok });
  console.log(`R1a ${c}: ${ok ? 'reconciled' : 'MISMATCH'} (${subjects.filter((s) => s.ok).length}/${subjects.length} rows; ${rel(out)})`);
  process.exitCode = ok ? 0 : 4;
};

// ----- R1b -----

type BRec = { superset: string; p2: (P2Gpu & { subset: string; role: string })[] };

const r1b = async (c: CutoffKey) => {
  const out = path.join(reconDir, `R1b-${c}.json`);

  if (fs.existsSync(out)) return done(out);

  const centres: { rec: { door: string; file: string }; superset: string; p2: BRec['p2'][number] }[] = [];

  for (const r of sealedPrefix(c, 'B')) {
    const b = readSealed<BRec>(r.file);

    for (const p of b.p2) if (centres.length < R1B_MAX) centres.push({ rec: r, superset: b.superset, p2: p });
    if (centres.length >= R1B_MAX) break;
  }
  if (!centres.length) {
    console.log(`R1b ${c}: pending (no P2 evidence in the sealed round-B records yet)`);
    process.exitCode = 5;
    return;
  }

  const t0 = Date.now();
  const doors = new Map<string, { door: PoolDoor; pin: string }>();
  const subjects = [];

  for (const x of centres) {
    let d = doors.get(x.superset);

    if (!d) {
      d = await openSd04Door(cutoffs[c].door, subsetByName(x.superset).symbols, `R1b P2 reconciliation ${c} (diagnostic)`);
      doors.set(x.superset, d);
    }

    const cand = poolCandidate(configOf(c, x.p2.key).members);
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
    const cmp = compareP2(x.p2, cpu);

    if (global.gc) global.gc();
    subjects.push({
      key: x.p2.key,
      subset: x.p2.subset,
      role: x.p2.role,
      roundB: rel(x.rec.file),
      ok: cmp.ok,
      hashEqual: cmp.hashEqual,
      exactFields: cmp.checks.filter((k) => k.exact).length,
      fields: cmp.checks.length,
      mismatches: cmp.checks.filter((k) => !k.ok),
      maxDollarDelta: Math.max(0, ...cmp.checks.map((k) => k.delta ?? 0))
    });
  }

  const ok = subjects.length > 0 && subjects.every((s) => s.ok);
  const recs = [...new Set(centres.map((x) => x.rec.file))];

  seal(
    out,
    {
      stage: 'R1b P2 detail identity and metric values (diagnostic)',
      purpose: LABEL,
      cutoff: c,
      door: cutoffs[c].door,
      doorPins: Object.fromEntries([...doors].map(([k, v]) => [k, v.pin])),
      roundB: recs.map((f) => ({ file: rel(f), sha256: sha256File(f) })),
      rule: `the first ≤ ${R1B_MAX} P2 centres (canonical door order, record order): the CPU detail record's canonical hash (evaluatePoolDetail, A04C detailHashA04C) equal to the GPU detailHash AND the centre (net, DD, envelope, lots, wins, losses, interest, costs, sessions held, sessions, years, top-episode share, signature, funded) and the cost-10-bps stress (net, DD, envelope): counts, ids and flags equal, dollars within $0.01, shares within 1e-9; never the hash alone`,
      subjects,
      engineRuns: subjects.length * 6,
      fieldsCompared: subjects.reduce((s, x) => s + x.fields, 0),
      fieldsBitIdentical: subjects.reduce((s, x) => s + x.exactFields, 0),
      maxDollarDelta: Math.max(0, ...subjects.map((s) => s.maxDollarDelta)),
      ok,
      finished: new Date().toISOString()
    },
    `recon R1b ${c}`
  );
  ledgerRow({ check: 'R1b', cutoff: c, subjects: subjects.length, engineRuns: subjects.length * 6, seconds: (Date.now() - t0) / 1000, ok });
  console.log(`R1b ${c}: ${ok ? 'reconciled' : 'MISMATCH'} (${subjects.filter((s) => s.ok).length}/${subjects.length} centres; ${rel(out)})`);
  process.exitCode = ok ? 0 : 4;
};

// ----- R2 -----

const r2 = () => {
  const target = sealedPrefix('C21', 'A').find((r) => readSealed<ARecord>(r.file).slices.length > 0);

  if (!target) {
    console.log('R2: pending (no sealed C21 round-A record holds C19 slice rows yet)');
    process.exitCode = 5;
    return;
  }

  const out = path.join(reconDir, `R2-C21-${fileOf(target.door)}`);

  if (fs.existsSync(out)) return done(out);

  const a = readSealed<ARecord>(target.file);
  const replayFile = path.join(resultsDir, 'replay', 'C19', path.basename(target.file));

  if (!isSealed(replayFile)) throw new Error(`R2: ${rel(replayFile)} is not sealed: run replay.ts replay --fold C19 first`);
  if (a.slices.length > R2_MAX) throw new Error(`R2: ${a.slices.length} slice rows > ${R2_MAX}`);

  const rp = readSealed<{ roundA: { sha256: string }; subjects: (ReplaySubjectLite & Record<string, unknown>)[]; engineRuns: number }>(replayFile);

  if (rp.roundA.sha256 !== sha256File(target.file)) throw new Error('R2: the replay was made from another round-A record');

  const v = r2Verdict(
    a.slices.map((s) => s.key),
    rp.subjects
  );

  seal(
    out,
    {
      stage: 'R2 slice-level envelope and chain semantics (diagnostic)',
      purpose: LABEL,
      fold: 'C19',
      roundA: { file: rel(target.file), sha256: sha256File(target.file) },
      replay: { file: rel(replayFile), sha256: sha256File(replayFile) },
      rule: 'every C19 slice row of the record replayed (legacy and flat start; A04C outer): id equal, detail hash and envelope reconciled field by field within $0.01 (replay_core reconcile), and the §4.1 semantics (chained marked DD, slice principal loss liq., boundary-reset banked DD liq.; continuous banked DD report-only) OK',
      sliceRows: a.slices.length,
      subjects: rp.subjects.map((s) => ({ key: s.key, ok: s.ok, semanticsOk: s.semanticsOk, idEqual: s.idEqual })),
      engineRuns: rp.engineRuns,
      problems: v.problems,
      ok: v.ok,
      finished: new Date().toISOString()
    },
    'recon R2'
  );
  ledgerRow({ check: 'R2', fold: 'C19', subjects: rp.subjects.length, engineRuns: 0, note: 'engine runs counted in results/replay/cpu-ledger.jsonl', ok: v.ok });
  console.log(`R2: ${v.ok ? 'reconciled' : `MISMATCH (${v.problems.join('; ')})`} (${rel(out)})`);
  process.exitCode = v.ok ? 0 : 4;
};

// ----- fixture (pre-campaign; real sealed GPU evidence of pilot-D24, never selection evidence) -----

// R1a's comparison on pilot-D24's real GPU census rows (CENSUS_COLUMNS schema, GPU envelopes; one row per size, ≤ 6) and
// R1b's CPU detail construction (evaluatePoolDetail → detailHashA04C) on its four real GPU slice detail hashes (detail +
// risk items, legacy and flat start); written to evidence/am4/recon-fixture.json (not sealed; not campaign subjects)
const fixture = async () => {
  const pilotFile = path.join(resultsDir, 'pilot', 'pilot-D24.json');
  const pilot = readSealed<{
    superset: string;
    nominalRows: Record<string, unknown[][]>;
    slice: { rows: { id: string; sliceNet: number; detailHash: string }[] };
  }>(pilotFile);
  const c: CutoffKey = 'C24';
  const all = Object.values(pilot.nominalRows).flat();
  const rows = pickCensusRows(
    all,
    (r) => r[0] as string,
    (r) => configOf(c, r[0] as string).subset.size,
    6
  );
  const { door, pin } = await openSd04Door('D24', subsetByName(pilot.superset).symbols, 'recon fixture (diagnostic; pilot-D24)');
  const census = rows.map((g) => {
    const key = g[0] as string;
    const cand = poolCandidate(configOf(c, key).members);
    const cmp = compareCensusRow(CENSUS_COLUMNS, g, censusRow(key, cand, cpuRecord(door, cand, BASE)));

    return { key, ok: cmp.ok, fields: cmp.checks.length, exactFields: cmp.checks.filter((k) => k.exact).length, mismatches: cmp.checks.filter((k) => !k.ok) };
  });
  const { configAt, configKey } = await import('../../../src/multi-security-d1-pool-sd04/enumerate.ts');
  const { banksOf } = await import('../../../src/multi-security-d1-pool-sd04/banks.ts');
  const { sliceOptions } = await import('../../../src/multi-security-d1-pool-sd04/stages.ts');
  const banks = banksOf(c);
  const two = subsetByName('EWA+SLV');
  const five = subsetByName('EWA+SLV+XLV+KBE+ITB');
  const so = sliceOptions('C23');
  const detail = [configKey(two, configAt(two, banks, 0)), configKey(five, configAt(five, banks, 0))].flatMap((k, i) => {
    const cand = poolCandidate(configOf(c, k).members);

    return (['legacy', 'flat'] as const).map((start, j) => {
      const g = pilot.slice.rows[2 * i + j]!;
      const d = evaluatePoolDetail(door, cand, so[start]);
      const h = detailHashA04C(d);

      return { key: k, start, idEqual: d.id === g.id, hashEqual: h === g.detailHash, gpu: g.detailHash, cpu: h };
    });
  });
  const ok = census.length > 0 && census.every((x) => x.ok) && detail.every((x) => x.idEqual && x.hashEqual);
  const out = path.join(resultsDir, '..', 'evidence', 'am4', 'recon-fixture.json');

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(
    out,
    `${JSON.stringify(
      {
        purpose: 'diagnostic: the AM4 reconciliation tool on real sealed GPU evidence (pilot-D24) before the campaign; never selection evidence; not campaign subjects',
        pilot: { file: rel(pilotFile), sha256: sha256File(pilotFile) },
        doorPin: pin,
        census: { rule: 'R1a compareCensusRow on ≤ 6 GPU census rows (one per size)', rows: census },
        detail: { rule: 'R1b CPU detail construction: detailHashA04C(evaluatePoolDetail(door, cand, options)) = the GPU detailHash (detail + risk items)', items: detail },
        engineRuns: census.length * 2 + detail.length * 2,
        ok,
        finished: new Date().toISOString()
      },
      null,
      2
    )}\n`
  );
  console.log(`recon fixture: ${ok ? 'OK' : 'FAILED'} (census ${census.filter((x) => x.ok).length}/${census.length}; detail ${detail.filter((x) => x.hashEqual && x.idEqual).length}/${detail.length}; ${rel(out)})`);
  process.exitCode = ok ? 0 : 4;
};

const cmd = args[0];

try {
  if (cmd === 'r1a') await r1a(cutoff());
  else if (cmd === 'r1b') await r1b(cutoff());
  else if (cmd === 'r2') r2();
  else if (cmd === 'fixture') await fixture();
  else throw new Error('usage: recon.ts r1a --cutoff C | r1b --cutoff C | r2 | fixture');
} catch (e) {
  console.error(`recon ${cmd}: ${(e as Error).stack ?? e}`);
  process.exitCode = 2;
}
