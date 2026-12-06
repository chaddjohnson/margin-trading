// MSD1-A04B runner — NON-OFFICIAL CPU diagnostic (GPU_POLICY_PURPOSE=diagnostic; the research-only execution adapter is
// UNACCEPTED and never official evaluation). Commands (PROTOCOL.md §11; RUN_COMMANDS.md):
//   plan                       write MANIFEST.json (subjects, identities, scenarios, counts) — no door is opened
//   baseline [--only <sid>]    B0: canonical CPU replay = A04 sealed detail hash; adapter legacy = canonical, exactly;
//                              fold chains: adapter legacy = A03 sealed slice figures (sealed results/baseline/*)
//   freeze                     seal results/protocol-freeze.json (protocol, manifest, adoption, brief, code digest)
//   run --stage main|stress|fold [--only <sid>] [--pilot]
//                              the frozen scenario matrix (sealed per subject: results/<stage>/<subject>.json)
//   liquidity                  §8 data inventory and decision-level capacity of the seven symbols (sealed)
//   audit                      §8.3 A03 original and A04 cap-added funded entries; legacy reproduction (sealed)
//   status | verify
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { canonHash } from '../gpu-backend/canon.ts';
import { booksOfPool, evaluatePoolDetail, runPoolCandidate } from '../d1-pools/evaluate.ts';
import { d1PoolSpec } from '../d1-pools/pool.ts';
import type { VBookN } from '../d1-pools/pool.ts';
import { armsOf, referenceRows, startRows } from '../multi-security-d1-pool-a04/population.ts';
import { repoRoot } from '../multi-security-d1-pool/context.ts';
import {
  BUDGET,
  MAX_REPLAY_SECONDS,
  MAX_SCENARIOS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  RATE,
  UNIVERSE,
  a04bDir,
  a04bResults,
  adoptionFileA04B,
  briefFileA04B,
  freezeFileA04B,
  manifestFileA04B,
  protocolFileA04B,
  storage
} from './context.ts';
import { openA04BPoolDoor, releaseSymDoors } from './doors.ts';
import { clockOfDoor, runPoolExec } from './exec.ts';
import { identityDiffs } from './identity.ts';
import { decisionRowsOf, decisionSummary, inventoryOf } from './liquidity.ts';
import { summarize, timelineOf } from './metrics.ts';
import {
  codeDigestA04B,
  codeFilesA04B,
  headCommit,
  isCommitted,
  readSealedA04B,
  rel,
  sealA04B,
  sealTextA04B,
  sha256File,
  verifySealsA04B
} from './records.ts';
import {
  FOLD_SCENARIOS,
  type ScenarioDef,
  appliesTo,
  mainScenarios,
  modelOf,
  scenarioById,
  stressScenarios
} from './scenarios.ts';
import { type Subject, STRESS_SUBJECTS, foldSubjects, referenceSubjects } from './subjects.ts';

assertNonOfficialCpuRun('src/multi-security-d1-pool-a04b/main.ts');

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (k: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
const flag = (k: string) => argv.includes(`--${k}`);
const r2 = (x: number) => Math.round(x * 100) / 100;
const safe = (s: string) => s.replace(/[|+:@]/g, '_');
const ledgerFile = path.join(a04bResults, 'ledger.jsonl');
const gc = () => (globalThis as { gc?: () => void }).gc?.();

// ----- exports (predeclared reference cases: order timelines and lot details) -----
export const EXPORT_SUBJECTS = [
  'COPX|reference:P@OFF',
  'COPX|reference:A1@OFF',
  'COPX|reference:A2@OFF',
  'COPX+DE+GDX+ITB|selected@OFF',
  'COPX+DE+GDX+ITB|selected@single:D1:COPX:45',
  'COPX+DE+GDX+ITB|selected@single:D1:COPX:5',
  'DE+GDX+ITB+VGT|selected@OFF',
  'DE+GDX+ITB+VGT|selected@single:D1:GDX:15',
  'DE+GDX|selected@OFF',
  'GDX|reference:P@OFF'
] as const;
export const EXPORT_SCENARIOS = ['CANON', 'UNB-S100k', 'CORE-S100k-P10-L0', 'CORE-S50k-P10-L0', 'CORE-S25k-P10-L0', 'CORE-S100k-P5-L5'] as const;

// ----- budget and storage guards (brief §5) -----

const ledgerTotals = () => {
  if (!fs.existsSync(ledgerFile)) return { scenarios: 0, seconds: 0 };

  let scenarios = 0;
  let seconds = 0;

  for (const l of fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean)) {
    const x = JSON.parse(l) as { scenarios: number; replaySeconds: number };

    scenarios += x.scenarios;
    seconds += x.replaySeconds;
  }
  return { scenarios, seconds };
};

const freeGiB = () => {
  const s = fs.statfsSync(repoRoot);

  return (s.bavail * s.bsize) / 2 ** 30;
};

const guard = (planned: number) => {
  const t = ledgerTotals();

  if (t.scenarios + planned > MAX_SCENARIOS) {
    console.error(`STOP: ${t.scenarios} + ${planned} scenarios would exceed the bound ${MAX_SCENARIOS}`);
    process.exit(3);
  }
  if (t.seconds >= MAX_REPLAY_SECONDS) {
    console.error(`STOP: cumulative replay time ${t.seconds.toFixed(0)} s reached the bound ${MAX_REPLAY_SECONDS} s`);
    process.exit(3);
  }

  const g = freeGiB();

  if (g <= storage.reserveGiB) {
    console.error(`STOP: ${g.toFixed(1)} GiB free ≤ the ${storage.reserveGiB} GiB reserve`);
    process.exit(4);
  }
  if (g < storage.warnGiB) console.warn(`WARN: ${g.toFixed(1)} GiB free < ${storage.warnGiB} GiB`);
};

const requireFreeze = () => {
  if (!fs.existsSync(freezeFileA04B)) throw new Error('the protocol is not frozen (run freeze first)');

  const f = readSealedA04B<{ protocolSha256: string; manifestSha256: string; codeDigest: string }>(freezeFileA04B);

  if (sha256File(protocolFileA04B) !== f.protocolSha256) throw new Error('PROTOCOL.md changed since the freeze');
  if (sha256File(manifestFileA04B) !== f.manifestSha256) throw new Error('MANIFEST.json changed since the freeze');
  const digest = codeDigestA04B();
  const amendDir = path.join(a04bResults, 'amendments');
  const amended = fs.existsSync(amendDir)
    ? fs.readdirSync(amendDir).filter((x) => x.endsWith('.json')).map((x) => readSealedA04B<{ codeDigest?: string }>(path.join(amendDir, x)).codeDigest)
    : [];

  if (digest !== f.codeDigest && !amended.includes(digest))
    throw new Error('the A04B code changed since the freeze (a sealed code amendment is required)');
  if (!isCommitted(freezeFileA04B)) throw new Error('the freeze record is not committed');
  return f;
};

// ----- scenario lists -----

const scenariosOfSubject = (s: Subject, stage: 'main' | 'stress') =>
  (stage === 'main' ? mainScenarios() : stressScenarios()).filter((sc) => appliesTo(sc, s.copx));

const stressSet = new Set<string>(STRESS_SUBJECTS);

// ----- plan -----

const plan = () => {
  const S = referenceSubjects();
  const F = foldSubjects();
  const main = S.map((s) => ({ sid: s.sid, n: scenariosOfSubject(s, 'main').length }));
  // a stress subject also replays CANON (the displacement reference): counted
  const stress = S.filter((s) => stressSet.has(s.sid)).map((s) => ({ sid: s.sid, n: scenariosOfSubject(s, 'stress').length + 1 }));

  for (const sid of STRESS_SUBJECTS) if (!S.some((s) => s.sid === sid)) throw new Error(`stress subject ${sid} is not a reference subject`);
  for (const sid of EXPORT_SUBJECTS) if (!S.some((s) => s.sid === sid)) throw new Error(`export subject ${sid} is not a reference subject`);

  const fold = F.map((f) => ({ fid: f.fid, n: FOLD_SCENARIOS.filter((id) => appliesTo(scenarioById(id), f.copx)).length }));
  const counts = {
    subjects: S.length,
    copxSubjects: S.filter((s) => s.copx).length,
    copxFreeSubjects: S.filter((s) => !s.copx).length,
    main: main.reduce((a, x) => a + x.n, 0),
    stressSubjects: stress.length,
    stress: stress.reduce((a, x) => a + x.n, 0),
    foldSubjects: F.length,
    fold: fold.reduce((a, x) => a + x.n, 0)
  };
  const total = counts.main + counts.stress + counts.fold;
  const manifest = {
    kind: `${PROTOCOL_ID} ${PROTOCOL_VERSION} frozen manifest (non-official diagnostic)`,
    generated: new Date().toISOString(),
    economics: { budget: BUDGET, rate: RATE, canonicalCostBps: 5, riskPolicy: 're-40-25-25@1.0.0' },
    bounds: { maxScenarios: MAX_SCENARIOS, maxReplaySeconds: MAX_REPLAY_SECONDS, newOfficialEvaluations: 0 },
    counts: { ...counts, totalScenarios: total },
    scenarios: {
      main: mainScenarios(),
      stress: stressScenarios(),
      fold: FOLD_SCENARIOS
    },
    stressSubjects: STRESS_SUBJECTS,
    exports: { subjects: EXPORT_SUBJECTS, scenarios: EXPORT_SCENARIOS },
    subjects: S.map((s) => ({
      sid: s.sid,
      row: s.row,
      arm: s.arm,
      pool: s.pool,
      symbols: s.symbols,
      copx: s.copx,
      groups: s.groups,
      labels: s.labels,
      id: s.id,
      a04: s.a04,
      mainScenarios: scenariosOfSubject(s, 'main').length,
      stressScenarios: stressSet.has(s.sid) ? scenariosOfSubject(s, 'stress').length : 0
    })),
    folds: F.map((f) => ({ fid: f.fid, pool: f.pool, cut: f.cut, door: f.door, boundary: f.boundary, slice: f.slice, id: f.id, copx: f.copx, a03: f.a03 }))
  };

  fs.writeFileSync(manifestFileA04B, `${JSON.stringify(manifest, null, 1)}\n`);
  console.log(JSON.stringify(manifest.counts));
};

// ----- baseline (B0) -----

const groupByPool = <T extends { symbols: string[] }>(xs: readonly T[]) => {
  const m = new Map<string, T[]>();

  for (const x of xs) {
    const k = x.symbols.join('+');

    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return m;
};

const baseline = async () => {
  const only = opt('only');
  const S = referenceSubjects().filter((s) => !only || s.sid === only);
  const out = path.join(a04bResults, 'baseline', 'reference.json');

  if (!only && fs.existsSync(out)) throw new Error(`${rel(out)} exists (sealed)`);

  const rows = [];
  let mismatches = 0;

  for (const [key, subs] of groupByPool(S)) {
    const { door } = await openA04BPoolDoor(key.split('+'), 'D24', 'A04B B0 baseline (canonical CPU reference vs A04 sealed; adapter legacy identity)');

    for (const s of subs) {
      const rec = evaluatePoolDetail(door, s.candidate, {}, { cache: false });
      const hash = canonHash(rec);
      const reconciled = hash === s.a04.detailHash;
      const diffs = identityDiffs(door, s.candidate);

      if (!reconciled || diffs.length) mismatches++;
      rows.push({
        sid: s.sid,
        id: s.id,
        cpuNet: rec.net,
        a04CentreNet: s.a04.centreNet,
        lots: rec.lots,
        detailHash: hash,
        a04DetailHash: s.a04.detailHash,
        reconciled,
        adapterLegacyIdentical: diffs.length === 0,
        diffs
      });
      console.log(`${s.sid}: detail ${reconciled ? 'OK' : 'MISMATCH'}, legacy identity ${diffs.length ? `${diffs.length} DIFFS` : 'exact'}`);
      gc();
    }
    releaseSymDoors();
  }

  // the fold chains (A03 S5-CH): adapter legacy slice figures = A03's sealed figures
  const F = foldSubjects().filter((f) => !only || f.fid === only);
  const folds = [];

  for (const f of F) {
    const { door } = await openA04BPoolDoor(f.symbols, f.door, `A04B B0 fold ${f.fid} (adapter legacy vs A03 sealed S5-CH)`);
    const b = door.dates.indexOf(f.boundary);
    const books = booksOfPool(door, f.candidate, {}, { cache: false });
    const x = runPoolExec(door, books, d1PoolSpec(f.topology), modelOf(scenarioById('CANON')), { endIndex: door.sessions - 1 });
    const sm = summarize(door, clockOfDoor(door), x, { boundaries: [b] });
    const p = sm.periods[0]!;
    const checks = {
      sliceNet: [p.after, f.a03.sliceNet],
      sliceDd: [p.dd, f.a03.sliceDd],
      boundaryEquity: [p.equity, f.a03.boundaryEquity],
      wholeNet: [sm.net, f.a03.wholeNet],
      wholeDd: [sm.markedDd, f.a03.wholeDd],
      wholeLots: [sm.lots, f.a03.wholeLots]
    };
    const ok = Object.values(checks).every(([a, c]) => a === c);
    const diffs = identityDiffs(door, f.candidate);

    if (!ok || diffs.length) mismatches++;
    folds.push({ fid: f.fid, id: f.id, door: f.door, checks, reconciled: ok, adapterLegacyIdentical: diffs.length === 0, diffs });
    console.log(`${f.fid}: A03 slice ${ok ? 'OK' : 'MISMATCH'}, legacy identity ${diffs.length ? 'DIFFS' : 'exact'}`);
    releaseSymDoors();
    gc();
  }

  const value = {
    kind: `${PROTOCOL_ID} B0 baseline reconciliation (non-official CPU; no model outcome)`,
    t: new Date().toISOString(),
    head: headCommit(),
    purpose: process.env.GPU_POLICY_PURPOSE,
    subjects: rows.length,
    folds: folds.length,
    mismatches,
    rows,
    foldRows: folds
  };

  if (only) {
    console.log(JSON.stringify({ mismatches, rows: rows.length, folds: folds.length }));
    return;
  }
  sealA04B(out, value, 'B0');
  console.log(`B0: ${rows.length} subjects, ${folds.length} fold subjects, ${mismatches} mismatches`);
  if (mismatches) process.exit(2);
};

// ----- freeze -----

const freeze = () => {
  if (fs.existsSync(freezeFileA04B)) throw new Error('already frozen');
  for (const f of [protocolFileA04B, manifestFileA04B, adoptionFileA04B, briefFileA04B, ...codeFilesA04B().map((x) => path.join(repoRoot, x))])
    if (!isCommitted(f)) throw new Error(`${rel(f)} is not committed unchanged`);

  const b0 = path.join(a04bResults, 'baseline', 'reference.json');

  if (!fs.existsSync(b0)) throw new Error('B0 baseline missing');

  const v = {
    kind: `${PROTOCOL_ID} ${PROTOCOL_VERSION} protocol freeze (before any scored scenario)`,
    t: new Date().toISOString(),
    head: headCommit(),
    protocolSha256: sha256File(protocolFileA04B),
    manifestSha256: sha256File(manifestFileA04B),
    adoptionSha256: sha256File(adoptionFileA04B),
    briefSha256: sha256File(briefFileA04B),
    baselineSha256: sha256File(b0),
    codeDigest: codeDigestA04B(),
    codeFiles: codeFilesA04B(),
    scoredScenariosBefore: ledgerTotals().scenarios
  };

  if (v.scoredScenariosBefore !== 0) throw new Error('scored scenarios exist before the freeze');
  sealA04B(freezeFileA04B, v, 'freeze');
  console.log(JSON.stringify({ frozen: v.t, protocol: v.protocolSha256, manifest: v.manifestSha256, code: v.codeDigest }));
};

// ----- run -----

const worstLots = (x: ReturnType<typeof runPoolExec>, dates: readonly string[]) =>
  [...x.lots]
    .sort((a, b) => b.slippage.entry + b.slippage.exit - (a.slippage.entry + a.slippage.exit))
    .slice(0, 3)
    .map((l) => timelineOf(l.order, l, dates));

const runSubject = (door: Parameters<typeof runPoolExec>[0], s: { sid: string; candidate: Subject['candidate']; copx: boolean }, scs: readonly ScenarioDef[], books: VBookN[], boundaries: number[], exportScs: ReadonlySet<string>) => {
  const spec = d1PoolSpec(s.candidate.topology);
  const clock = clockOfDoor(door);
  const out: Record<string, unknown> = {};
  const exports: Record<string, unknown> = {};
  let canonGranted: Set<string> | null = null;
  let seconds = 0;

  for (const sc of scs) {
    const t0 = performance.now();
    const x = runPoolExec(door, books, spec, modelOf(sc), { endIndex: door.sessions - 1 });
    const sm = summarize(door, clock, x, { canonicalGranted: canonGranted, boundaries });

    seconds += (performance.now() - t0) / 1000;
    if (sc.id === 'CANON') canonGranted = new Set(x.funding.filter((f) => f.outcome === 'granted').map((f) => `${f.book}|${f.trade}`));
    out[sc.id] = { ...sm, worstSlippageLots: worstLots(x, door.dates), replaySeconds: r2((performance.now() - t0) / 1000) };
    if (exportScs.has(sc.id))
      exports[sc.id] = {
        orders: x.orders.map((o) => timelineOf(o, x.lots.find((l) => l.id === o.lot), door.dates)),
        lots: x.lots.map((l) => ({
          id: l.id,
          book: l.book,
          trade: l.trade.id,
          entryDate: door.dates[l.tranches[0]!.s],
          exitDate: l.open ? null : door.dates[l.exitS.at(-1)!],
          reason: l.open ? 'open' : l.exits.at(-1)!.reason,
          tranches: l.tranches.map((t) => ({ t: new Date(t.t * 1000).toISOString().slice(0, 16), raw: t.raw, shares: t.shares, principal: t.principal })),
          exits: l.exits.map((f) => ({ t: new Date(f.t * 1000).toISOString().slice(0, 16), raw: f.raw, shares: f.shares, net: f.net, partial: f.partial })),
          net: l.net,
          interest: l.interest,
          costs: l.costs,
          slippage: l.slippage
        }))
      };
    if (sc.id === 'CANON' && !canonGranted) throw new Error('no CANON');
  }
  return { out, exports, seconds };
};

const runStage = async () => {
  const stage = opt('stage') as 'main' | 'stress' | 'fold';
  const only = opt('only');
  const pilot = flag('pilot');

  if (!['main', 'stress', 'fold'].includes(stage)) throw new Error('--stage main|stress|fold');
  requireFreeze();

  const dir = path.join(a04bResults, stage);
  const exportDir = path.join(a04bResults, 'exports');

  fs.mkdirSync(dir, { recursive: true });

  if (stage === 'fold') {
    for (const f of foldSubjects()) {
      if (only && f.fid !== only) continue;

      const file = path.join(dir, `${safe(f.fid)}.json`);

      if (fs.existsSync(file)) continue;

      const scs = FOLD_SCENARIOS.map((id) => scenarioById(id)).filter((sc) => appliesTo(sc, f.copx));

      guard(scs.length);

      const { door } = await openA04BPoolDoor(f.symbols, f.door, `A04B fold ${f.fid} (non-official diagnostic)`);
      const b = door.dates.indexOf(f.boundary);
      const books = booksOfPool(door, f.candidate, {}, { cache: false });
      const t0 = Date.now();
      const r = runSubject(door, { sid: f.fid, candidate: f.candidate, copx: f.copx }, scs, books, [b], new Set());
      const canon = r.out.CANON as { periods: { after: number; dd: number }[]; net: number; lots: number };

      if (canon.periods[0]!.after !== f.a03.sliceNet || canon.periods[0]!.dd !== f.a03.sliceDd || canon.net !== f.a03.wholeNet) {
        console.error(`STOP: ${f.fid} CANON ≠ A03 sealed (${canon.periods[0]!.after} vs ${f.a03.sliceNet})`);
        process.exit(2);
      }
      sealA04B(file, { kind: `${PROTOCOL_ID} fold scenarios (non-official diagnostic)`, t: new Date().toISOString(), fid: f.fid, pool: f.pool, cut: f.cut, door: f.door, boundary: f.boundary, slice: f.slice, id: f.id, a03: f.a03, scenarios: r.out }, `run:${stage}`);
      fs.appendFileSync(ledgerFile, `${JSON.stringify({ t: new Date().toISOString(), stage, subject: f.fid, scenarios: scs.length, replaySeconds: r2(r.seconds), wallSeconds: r2((Date.now() - t0) / 1000) })}\n`);
      console.log(`${f.fid}: ${scs.length} scenarios, ${r.seconds.toFixed(1)} s`);
      releaseSymDoors();
      gc();
    }
    return;
  }

  const S = referenceSubjects().filter((s) => (stage === 'stress' ? stressSet.has(s.sid) : true));
  const pilotSet = new Set(['COPX+DE+GDX+ITB|selected@OFF', 'DE+GDX+ITB+VGT|selected@OFF', 'COPX|reference:P@OFF']);
  const exportSet = new Set<string>(EXPORT_SUBJECTS);

  for (const [key, subs] of groupByPool(S)) {
    const todo = subs.filter((s) => (!only || s.sid === only) && (!pilot || pilotSet.has(s.sid)) && !fs.existsSync(path.join(dir, `${safe(s.sid)}.json`)));

    if (!todo.length) continue;

    const { door } = await openA04BPoolDoor(key.split('+'), 'D24', `A04B ${stage} (non-official diagnostic)`);

    for (const s of todo) {
      const file = path.join(dir, `${safe(s.sid)}.json`);
      const scs = scenariosOfSubject(s, stage);

      guard(scs.length);

      const t0 = Date.now();
      const books = booksOfPool(door, s.candidate, {}, { cache: false });
      const exScs = stage === 'main' && exportSet.has(s.sid) ? new Set<string>(EXPORT_SCENARIOS) : new Set<string>();
      const r = runSubject(door, s, stage === 'stress' ? [scenarioById('CANON'), ...scs] : scs, books, [], exScs);
      const canon = r.out.CANON as { net: number; lots: number };

      if (canon.net !== s.a04.centreNet) {
        console.error(`STOP: ${s.sid} CANON net ${canon.net} ≠ A04 sealed centre ${s.a04.centreNet}`);
        process.exit(2);
      }
      for (const [scId, e] of Object.entries(r.exports))
        sealA04B(path.join(exportDir, `${safe(s.sid)}__${scId}.json`), { kind: `${PROTOCOL_ID} export (non-official diagnostic)`, sid: s.sid, scenario: scId, ...(e as object) }, `export`);
      sealA04B(
        file,
        {
          kind: `${PROTOCOL_ID} ${stage} scenarios (NON-OFFICIAL diagnostic; causal model unaccepted)`,
          t: new Date().toISOString(),
          sid: s.sid,
          row: s.row,
          arm: s.arm,
          pool: s.pool,
          symbols: s.symbols,
          copx: s.copx,
          groups: s.groups,
          labels: s.labels,
          id: s.id,
          a04: s.a04,
          pilot,
          scenarios: r.out
        },
        `run:${stage}`
      );
      // the stress stage re-runs CANON for the displacement reference: counted
      const n = stage === 'stress' ? scs.length + 1 : scs.length;

      fs.appendFileSync(ledgerFile, `${JSON.stringify({ t: new Date().toISOString(), stage, subject: s.sid, pilot, scenarios: n, replaySeconds: r2(r.seconds), wallSeconds: r2((Date.now() - t0) / 1000), rssMiB: Math.round(process.memoryUsage().rss / 2 ** 20) })}\n`);
      console.log(`${s.sid}: ${n} scenarios, ${r.seconds.toFixed(1)} s replay, ${((Date.now() - t0) / 1000).toFixed(1)} s wall, rss ${Math.round(process.memoryUsage().rss / 2 ** 20)} MiB`);
      gc();
    }
    releaseSymDoors();
  }
};

// ----- liquidity (§8) -----

const liquidity = async () => {
  requireFreeze();

  const dir = path.join(a04bResults, 'liquidity');

  fs.mkdirSync(dir, { recursive: true });
  for (const sym of UNIVERSE) {
    const file = path.join(dir, `${sym}.json`);

    if (fs.existsSync(file)) continue;

    const t0 = Date.now();
    const { door } = await openA04BPoolDoor([sym], 'D24', `A04B liquidity ${sym} (descriptive, training only)`);
    const inv = inventoryOf(door, sym);
    const books: Record<string, VBookN> = {};

    for (const r of referenceRows().filter((x) => x.pool === sym)) {
      const cand = r.candidate;
      const b = booksOfPool(door, cand, {}, { cache: false });

      books[r.row.split(':')[1]!] = b[0]!;
    }

    const rows = decisionRowsOf(door, sym, books);
    const csv = [
      'symbol,roles,trade,decision_utc,date,year,slice,regime,entry_minute_dollar_volume,exit_minute_dollar_volume,exit_reason,next1,next5,next15,next30,next60,entry_min_100k_p10,entry_min_50k_p10,entry_min_25k_p10,exit_min_100k_p10,exit_min_50k_p10,entry_move_bps_100k_p10,exit_move_bps_100k_p10',
      ...rows.map((r) =>
        [
          r.symbol,
          `"${r.roles}"`,
          r.trade,
          r.decisionUtc,
          r.date,
          r.year,
          r.slice,
          r.regime,
          r.entryMinuteDollarVolume ?? '',
          r.exitMinuteDollarVolume ?? '',
          r.exitReason ?? '',
          r.next['1'],
          r.next['5'],
          r.next['15'],
          r.next['30'],
          r.next['60'],
          r.entry['100000|0.1']!.minutes ?? 'censored',
          r.entry['50000|0.1']!.minutes ?? 'censored',
          r.entry['25000|0.1']!.minutes ?? 'censored',
          r.exit['100000|0.1']?.minutes ?? (r.exit['100000|0.1'] ? 'censored' : ''),
          r.exit['50000|0.1']?.minutes ?? (r.exit['50000|0.1'] ? 'censored' : ''),
          r.entryPriceMoveBps['100000|0.1'] ?? '',
          r.exitPriceMoveBps['100000|0.1'] ?? ''
        ].join(',')
      )
    ].join('\n');

    sealTextA04B(path.join(dir, `decisions-${sym}.csv`), `${csv}\n`, 'liquidity');
    sealA04B(
      file,
      {
        kind: `${PROTOCOL_ID} liquidity diagnostics (descriptive; training-only D24 minutes; retrospective volume is not decision-time information)`,
        t: new Date().toISOString(),
        symbol: sym,
        inventory: inv,
        decisions: {
          all: decisionSummary(rows, () => 'all')['all'],
          byYear: decisionSummary(rows, (r) => r.year),
          bySlice: decisionSummary(rows, (r) => r.slice),
          byRegime: decisionSummary(rows, (r) => r.regime)
        }
      },
      'liquidity'
    );
    console.log(`${sym}: ${rows.length} distinct decisions, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    releaseSymDoors();
    gc();
  }
};

// ----- audit (§8.3): funded entries of A03 originals and A04 cap-added/moved lots; reproduction of A03/A04 figures -----

// the OFF candidate of a starting row (A04 population: the row's first arm is OFF, identical to the configuration)
const offCandidateOf = (row: string) => {
  const r = [...startRows(), ...referenceRows()].find((x) => x.row === row);

  if (!r) throw new Error(`no starting row ${row}`);

  const off = armsOf(r)[0]!;

  if (off.arm !== 'OFF' || off.id !== r.id) throw new Error(`${row}: the first arm is not the OFF configuration`);
  return off.candidate;
};

const audit = async () => {
  requireFreeze();

  const out = path.join(a04bResults, 'audit', 'funded-entries.json');

  if (fs.existsSync(out)) throw new Error('audit sealed');

  const S = referenceSubjects();
  const rows: Record<string, unknown>[] = [];

  for (const [key, subs] of groupByPool(S)) {
    const { door } = await openA04BPoolDoor(key.split('+'), 'D24', 'A04B audit of funded entries (canonical lots; descriptive)');

    for (const s of subs) {
      const x = runPoolCandidate(door, s.candidate, {}, false, false, { cache: false });
      // AM1: the uncapped comparator is the row's own OFF arm (A04's matched-lot convention), whether or not that OFF arm
      // is itself a reference subject (e.g. GDX+VGT|primary@single:D1:VGT:15 has no OFF reference subject)
      const offCandidate = s.arm === 'OFF' ? null : offCandidateOf(s.row);
      const offKeys =
        offCandidate === null
          ? null
          : new Set(runPoolCandidate(door, offCandidate, {}, false, false, { cache: false }).result.lots.map((l) => `${l.book}|${l.entryS}|${l.entryRaw}`));

      for (const l of x.result.lots) {
        const ds = door.sym[l.symbol]!.ds;
        const vol = door.sym[l.symbol]!.history;
        const mdv = (s0: number, k: number) => {
          const b = vol[s0]!.bars[k];

          return b ? b.close * b.volume : null;
        };
        const sdv = (s0: number) => vol[s0]!.bars.reduce((a, b) => a + b.close * b.volume, 0);
        const ef = l.trade.eK;
        const xf = l.fills.at(-1);

        rows.push({
          sid: s.sid,
          arm: s.arm,
          origin: s.arm === 'OFF' ? 'A03 original (uncapped)' : offKeys!.has(`${l.book}|${l.entryS}|${l.entryRaw}`) ? 'capped arm, also funded uncapped' : 'A04 cap-added or moved',
          lot: l.id,
          book: l.book,
          trade: l.trade.id,
          entryUtc: new Date(l.entryT * 1000).toISOString().slice(0, 16),
          entryDate: door.dates[l.entryS],
          exitDate: xf ? door.dates[xf.s] : null,
          entryMinuteDollarVolume: mdv(l.entryS, ef),
          exitMinuteDollarVolume: xf ? mdv(xf.s, xf.k) : null,
          entrySessionDollarVolume: sdv(l.entryS),
          net: l.net
        });
        void ds;
      }
      gc();
    }
    releaseSymDoors();
  }
  sealA04B(out, { kind: `${PROTOCOL_ID} funded-entry audit (canonical lots of the reference subjects; descriptive)`, t: new Date().toISOString(), rows }, 'audit');
  console.log(`audit: ${rows.length} funded lots`);
};

const status = () => {
  const t = ledgerTotals();

  console.log(JSON.stringify({ frozen: fs.existsSync(freezeFileA04B), ...t, seals: verifySealsA04B(), freeGiB: Number(freeGiB().toFixed(1)) }, null, 1));
};

const main = async () => {
  if (cmd === 'plan') plan();
  else if (cmd === 'baseline') await baseline();
  else if (cmd === 'freeze') freeze();
  else if (cmd === 'run') await runStage();
  else if (cmd === 'liquidity') await liquidity();
  else if (cmd === 'audit') await audit();
  else if (cmd === 'status') status();
  else if (cmd === 'verify') {
    const v = verifySealsA04B();

    console.log(JSON.stringify(v));
    if (v.failed.length) process.exit(2);
  } else throw new Error(`unknown command ${cmd}`);
};

if (!process.env.A04B_NO_MAIN) await main();
void a04bDir;
