// MSD1-A01 engineering gates and the pilot (PROTOCOL.md §13) — NON-OFFICIAL (GPU_POLICY_PURPOSE parity-test | benchmark),
// never an outcome-producing search, never official optimization evidence. Engineering output is equality counts,
// pass/fail, hashes, counts and timings: no net, drawdown or P&L of a searched configuration is printed or written.
// P9-MSFT's tools/msft-d1-growth/engineering.ts restricted to arm D, over the seven symbols.
// Commands (repository root, `GPU_POLICY_PURPOSE=<purpose> node --no-maglev … tools/multi-security-d1-pool/engineering.ts <cmd>`):
//   e1                       acceptance verification (independent verifier, rebuild, device) and the entrypoint audit
//   e2                       every symbol's doors = the canonical formal development path (partition all, access
//                            development: the verified byte prefix through 2024-12-31, the central split ledger);
//                            prefix causality across doors; the splits; regular-session semantics (CPU; no strategy)
//   e4                       CPU/GPU record parity on random arm-D configurations (all 8 cells, coarse and fine, box
//                            extremes) × the option sets (base, the 8 stresses, a boundary, a 16-boundary series, the
//                            risk envelope), every symbol, doors D19 and D24
//   e5 [--step run]          determinism (COPX D19): GPU A; GPU B gracefully stopped and resumed; GPU C process-killed
//                            and resumed; GPU D server-killed (fails closed) and resumed; the CPU reference — identical
//   e6                       identities on the GPU, every symbol: the disabled slot and books are inert; causal data
//                            access D19 → D21 → D23 → D24; accounting (Σ lots = net; principal ≤ $100,000)
//   pilot --step lanes --symbols A[,B] | --step summary   the benchmark (BENCH seed keys): 64-lane arm-D jobs on D21,
//                            one symbol alone and two symbols concurrently (throughput, memory, VRAM)
//   record --gate E7 --log <file> --known <n>   a test-suite result
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { deepDiff } from '../../src/gpu-phase1/compare.ts';
import { plain } from '../../src/vg-l0-full-joint/records.ts';
import { stripEnvelopes } from '../../src/vg-l0-risk-envelope-pilot/stages.ts';
import { budgets, laneWorstCase } from '../../src/vg-l0-full-joint/budgets.ts';
import type { DRec, SRec } from '../../src/vg-l0-full-joint/evaluate.ts';
import { audit, registryFile } from '../../src/gpu-backend/entrypoints.ts';
import { serverBinary } from '../../src/gpu-backend/toolchain.ts';
import { resolveDataset } from '../../src/lib/dataset.ts';
import { loadDatasetSessions } from '../../src/lib/evaluation.ts';
import { type DoorName, type Sym, SYMBOLS, armOptions, armPolicy, chronology, repoRoot, resultsDir, cacheDir } from '../../src/multi-security-d1-pool/context.ts';
import * as S from '../../src/multi-security-d1-pool/space.ts';
import type { Cfg } from '../../src/multi-security-d1-pool/space.ts';
import { stresses } from '../../src/multi-security-d1-pool/qualify.ts';
import { runLanes } from '../../src/multi-security-d1-pool/lanes.ts';
import type { LaneSpec } from '../../src/multi-security-d1-pool/search.ts';
import { laneCaps, nl0Caps, perMemberMax, perSubject, replicates, schedules } from '../../src/multi-security-d1-pool/budget.ts';
import { codeDigest } from '../../src/multi-security-d1-pool/records.ts';
import { buildDoor, doorNames, doorSessions, doorSpecs, expectedSplits, readPins, splitsOf } from '../../src/multi-security-d1-pool/doors.ts';
import { openToolLab, purposeOf, writeJson as writeJson0 } from './common.ts';

// every engineering record carries the study code digest it ran under and the rerun tag
const writeJson = (file: string, value: Record<string, unknown>) => writeJson0(file, { ...value, codeDigest: codeDigest(), tag: process.env.MSD1_ENG_TAG ?? null });

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string, d = '') => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const engDir = path.join(resultsDir, 'engineering');
const outFile = (name: string) => path.join(engDir, name);
const now = () => new Date().toISOString();
const TAG = process.env.MSD1_ENG_TAG ? `-${process.env.MSD1_ENG_TAG}` : '';
const J = (name: string) => `${name}${TAG}`;
const readJ = <T>(f: string) => JSON.parse(fs.readFileSync(f, 'utf8')) as T;
const sha = (x: unknown) => execFileSync('sha256sum', { input: JSON.stringify(x) }).toString().slice(0, 64);

// ----- E1 -----

const e1 = () => {
  purposeOf(['parity-test']);

  const pin = '9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4'; // GPU Phase 9; kept out of band (~/.local/share/margin-trading-gpu/acceptance-pins/)
  let out = '';
  let ok = false;

  try {
    out = execFileSync(path.join(repoRoot, 'tools/gpu-backend/verify-acceptance.sh'), ['--rebuild', '--device', '--expect-record-sha256', pin], { cwd: repoRoot, encoding: 'utf8', timeout: 1_800_000 });
    ok = /\nVERIFIED\s*$/.test(out);
  } catch (e) {
    out = String((e as { stdout?: string }).stdout ?? e);
  }

  const problems = audit(readJ(registryFile));
  const record = {
    gate: 'E1',
    what: 'the acceptance record in force (GPU Phase 9, research/gpu-phase9; sha256 kept out of band in ~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase9-9ebb33ce.json) verified by the independent verifier with a reproducible rebuild and the device; the entrypoint audit of src/ (src/multi-security-d1-pool is an official entrypoint through src/gpu-backend/official.ts); no evaluation-manifest file changed (the acceptance stays valid)',
    verifier: out.trim().split('\n'),
    verified: ok,
    entrypointProblems: problems,
    pass: ok && problems.length === 0,
    finished: now()
  };

  writeJson(outFile('E1-acceptance.json'), record);
  console.log(JSON.stringify({ E1: record.pass, problems }));
};

// ----- E2: the data doors (CPU; no strategy) -----

const sessionHash = (h: { date: string; open: number; high: number; low: number; close: number; volume: number; closingPrint?: number; bars: { time: number; open: number; high: number; low: number; close: number; volume: number }[] }[]) =>
  sha(h.map((s) => [s.date, s.open, s.high, s.low, s.close, s.volume, s.closingPrint ?? null, s.bars.map((b) => [b.time, b.open, b.high, b.low, b.close, b.volume])]));

const e2 = async () => {
  purposeOf(['parity-test']);

  const pins = readPins();
  const perSymbol: Record<string, unknown>[] = [];
  let pass = true;

  for (const sym of SYMBOLS) {
    const rows: Record<string, unknown>[] = [];
    const hist: Partial<Record<DoorName, Awaited<ReturnType<typeof doorSessions>>['history']>> = {};

    for (const d of doorNames) {
      const door = await buildDoor(sym, d, pins);
      const { history, applied } = await doorSessions(sym, d, pins);
      // the canonical formal path: partition all, access development (the verified byte prefix through 2024-12-31 — no
      // later byte is read), the central split ledger (the loader's default for a partition dataset)
      const part = await loadDatasetSessions({ dataset: resolveDataset(sym, 'all'), access: 'development', startDate: chronology.firstSession, endDate: doorSpecs[d].last, warmupSessions: 0 });
      const a = sessionHash(history);
      const b = sessionHash(part.history);
      const sameSlots = door.sym.GDX === door.sym.VGT;
      const ok = a === b && sameSlots && history.length === pins.symbols[sym].doors[d].sessions && door.sessions === history.length;

      hist[d] = history;
      if (!ok) pass = false;
      rows.push({ door: d, sessions: history.length, pinnedSessions: pins.symbols[sym].doors[d].sessions, splitsApplied: applied, doorHash: a, canonicalPathHash: b, equal: a === b, bothSlotsOneSymDoor: sameSlots, ok });
    }

    const causal = doorNames.slice(0, -1).map((d, i) => {
      const next = doorNames[i + 1]!;
      const n = hist[d]!.length;
      const eq = sessionHash(hist[d]!) === sessionHash(hist[next]!.slice(0, n));

      if (!eq) pass = false;
      return { shorter: d, longer: next, sessions: n, prefixEqual: eq };
    });
    // splits: the ledger's development events = the frozen expectation; the RAW split-sized overnight moves (open ÷
    // previous close outside [0.6, 1.6]) of D24 are exactly at the expected effective dates; after the adjustment none remains
    const raw = (await loadDatasetSessions({ dataset: resolveDataset(sym, 'all'), access: 'development', startDate: chronology.firstSession, endDate: chronology.developmentEnd, warmupSessions: 0, splits: [] })).history;
    const adj = hist.D24!;
    const sized = (h: typeof raw) => h.slice(1).flatMap((x, i) => (x.open / h[i]!.close < 0.6 || x.open / h[i]!.close > 1.6 ? [x.date] : []));
    const ledgerEvents = splitsOf(sym, pins).map((e) => `${e.effectiveDate}:${e.ratio}`);
    const rawSized = sized(raw);
    const adjSized = sized(adj);
    const expected = expectedSplits[sym].map((e) => e.effectiveDate);
    const rawEqualsAdjusted = sessionHash(raw) === sessionHash(adj);
    const splits = {
      ledgerEvents,
      expected: expectedSplits[sym],
      rawSplitSizedMoves: rawSized,
      adjustedSplitSizedMoves: adjSized,
      rawLoaderIgnoresLedger: expected.length ? !rawEqualsAdjusted : rawEqualsAdjusted,
      ok: JSON.stringify(rawSized) === JSON.stringify(expected) && adjSized.length === 0 && ledgerEvents.length === expected.length
    };

    if (!splits.ok) pass = false;

    const outside = adj.reduce((a, x) => a + x.bars.filter((b) => b.time < x.openTime || b.time >= x.closeTime).length, 0);
    const noPrint = adj.filter((x) => x.closingPrint === undefined).length;
    const early = adj.filter((x) => x.isEarlyClose);
    const earlyOk = early.every((x) => Math.round((x.closeTime - x.openTime) / 60) === 210);
    // a session without a closing-print bar (no trade in the 16:00 minute) closes at its last regular trade — the canonical
    // MarketSession rule (src/types/session.ts); counted and disclosed (thin COPX, DE), never a failure
    const regular = { barsOutsideRegularMinutes: outside, sessionsWithoutClosingPrint: noPrint, sessionsWithoutClosingPrintFirst: adj.filter((x) => x.closingPrint === undefined).slice(0, 10).map((x) => x.date), earlyCloses: early.length, earlyClosesEndAt1300: earlyOk, ok: outside === 0 && earlyOk };

    if (!regular.ok) pass = false;
    perSymbol.push({ symbol: sym, rows, causal, splits, regular });
    console.log(`${sym}: doors ${rows.map((r) => (r.equal ? 'eq' : 'DIFF')).join(',')}; causal ${causal.every((c) => c.prefixEqual)}; splits ${splits.ok}; regular ${regular.ok}`);
  }

  const record = {
    gate: 'E2',
    what: 'every symbol’s doors (D19, D21, D23, D24): each byte prefix verified (size, sha256, last row) and loaded through the canonical session grouping + the canonical forward split adjustment with the CENTRAL ledger equals, session by session and bar by bar, the canonical formal development path (resolveDataset(sym, "all"), access development: the verified byte prefix through 2024-12-31, the central ledger by default); each shorter door is a prefix of the next (causal data access); both engine slots hold one SymDoor; the splits: the ledger’s development events equal the frozen expectation (IYT 4-for-1 on 2024-03-07; none for the others), the raw split-sized overnight moves are exactly at those dates and none remains after the adjustment; regular-session semantics (no bar outside the regular minutes, early closes end at 13:00; sessions without a closing-print bar close at their last regular trade — the canonical rule — and are counted); no strategy is evaluated; no byte after 2024-12-31 is read',
    perSymbol,
    pass,
    finished: now()
  };

  writeJson(outFile('E2-data.json'), record);
  console.log(JSON.stringify({ E2: record.pass }));
};

// ----- random configurations of arm D's reachable domain -----

const randomConfigs = (label: string, perCell: number, res: 'coarse' | 'fine') => {
  const out: Cfg[] = [];
  const seen = new Set<string>();

  S.cellsOfArm('D').forEach((cell, ci) => {
    const gs = S.screenGenomes(perCell * 4, res, 'MSD1-E4', label, 'D', ci).map((g, i) => S.pinStratum(g, cell, i, perCell * 4));
    let k = 0;

    for (const g of gs) {
      if (k >= perCell) break;
      try {
        const c = S.decode(g, res, cell);
        const id = S.cfgId(c);

        if (seen.has(id)) continue;
        seen.add(id);
        out.push(S.canonicalCfg(c));
        k++;
      } catch {
        // an invalid genome: skipped
      }
    }
  });
  return out;
};

// box extremes: the all-minimum, all-maximum and two alternating level vectors of every D cell (fine grid)
const extremeConfigs = () => {
  const out: Cfg[] = [];
  const seen = new Set<string>();
  const levels = S.levelsOf('fine');

  S.cellsOfArm('D').forEach((cell, ci) => {
    const gs = [levels.map(() => 0), levels.map((l) => l - 1), levels.map((l, i) => (i % 2 ? l - 1 : 0)), levels.map((l, i) => (i % 2 ? 0 : l - 1))].map((g, i) => S.pinStratum(g, cell, i + ci, 4));

    for (const g of gs) {
      try {
        const c = S.canonicalCfg(S.decode(g, 'fine', cell));
        const id = S.cfgId(c);

        if (seen.has(id)) continue;
        seen.add(id);
        out.push(c);
      } catch {
        // an invalid genome: skipped
      }
    }
  });
  return out;
};

// ----- E4: CPU/GPU parity -----

const e4 = async () => {
  const purpose = purposeOf(['parity-test']);
  const doors = ['D19', 'D24'] as const;
  const boundaryOf: Record<string, string> = { D19: '2018-12-31', D24: '2023-12-29' };
  const rows: Record<string, unknown>[] = [];
  let pass = true;
  const only = opt('symbols') ? (opt('symbols').split(',') as Sym[]) : SYMBOLS;

  for (const sym of only)
    for (const door of doors) {
      const cfgs = [...randomConfigs(`${door}`, 4, 'coarse'), ...randomConfigs(`${door}-fine`, 1, 'fine'), ...extremeConfigs()];
      type It = { cfg: Cfg; options: (typeof armOptions)['D']; detail?: boolean; risk?: true };
      const items: It[] = [];
      const o = armOptions.D;
      const sk = Object.values(stresses);

      cfgs.forEach((c, i) => {
        items.push({ cfg: c, options: o, detail: true, risk: true }, { cfg: c, options: o, risk: true });
        items.push({ cfg: c, options: { ...o, friction: { ...sk[i % sk.length]! } }, risk: true });
        items.push({ cfg: c, options: { ...o, boundaries: [boundaryOf[door]!] }, risk: true });
        if (i % 4 === 0) items.push({ cfg: c, options: { ...o, boundaries: [] } });
      });

      const recs: Record<string, SRec[]> = {};
      let dates: string[] = [];

      for (const backend of ['gpu', 'cpu'] as const) {
        const t = await openToolLab({ backend, sym, door, area: 'engineering', job: J(`E4-${sym}-${door}-${backend}`), purpose: `${purpose}: E4 parity`, cpuWorkers: 12, ledger: path.join(engDir, 'E4', `${sym}-${door}-${backend}${TAG}-receipts.jsonl`) });

        try {
          if (!dates.length) dates = t.door.dates.filter((d) => d > boundaryOf[door]!).slice(0, 16);

          const its = items.map((x) => (x.options.boundaries && x.options.boundaries.length === 0 ? { ...x, options: { ...x.options, boundaries: dates } } : x));

          recs[backend] = await t.lab.evalMany<SRec>(its, `E4 ${sym} ${door}`);
        } finally {
          await t.close();
        }
      }

      let diff = 0;
      const first: unknown[] = [];

      recs.gpu!.forEach((g, i) => {
        const d = deepDiff(plain(recs.cpu![i]), plain(g), `$[${i}]`, [], 5);

        if (d.length) {
          diff++;
          if (first.length < 5) first.push(...d.slice(0, 2));
        }
      });
      if (diff) pass = false;

      const fundedSome = recs.gpu!.filter((r) => r.lots > 0).length;

      rows.push({ symbol: sym, door, configurations: cfgs.length, cells: new Set(cfgs.map((c) => c.cell)).size, evaluations: items.length, differing: diff, first, recordsWithFundedLots: fundedSome, sixteenBoundaryRuns: items.filter((x) => x.options.boundaries?.length === 0).length });
      console.log(`${sym} ${door}: ${diff}/${items.length} differ (${cfgs.length} configs; ${fundedSome} records with lots)`);
    }

  const record = {
    gate: 'E4',
    what: 'CPU/GPU parity of every record field (detailed and compact records, trade-level lot rows, the risk envelope) on random configurations of arm D’s reachable domain — all 8 cells (families A–D × decline gate), coarse and fine grids, screen strata, plus the box-extreme genomes of every cell (all-minimum, all-maximum, alternating; fine grid) — under the arm’s options: base, the 8 stresses (one per configuration in turn), a cutoff boundary and a 16-boundary session-close series; for EVERY study symbol on D19 and D24 (D24 includes IYT’s forward-adjusted split). Zero tolerance (bit-identical, deepDiff on the plain records)',
    rows,
    pass,
    finished: now()
  };

  writeJson(outFile(`E4-parity${only.length === SYMBOLS.length ? '' : `-${only.join('-')}`}.json`), record);
  console.log(JSON.stringify({ E4: pass, rows: rows.map((r) => `${r.symbol} ${r.door}: ${r.differing}/${r.evaluations}`) }));
};

// ----- E5: determinism (COPX, D19) -----

const miniBroad = budgets.pilot.broad;
const miniSeeded = budgets.pilot.refine;
const miniSpecs = () => {
  const broad = (cell: string): LaneSpec => {
    const key = `E5/D/broad/${cell}/R1`;

    return { key, seedKey: key, position: key, stage: 'broad', replicate: 1, cutoff: 'E5', kind: 'indep', res: 'coarse', cell: S.cellOf(cell) };
  };
  const rc = S.cellOf('D.B1');
  const seeds = S.screenGenomes(4, 'fine', 'MSD1-E5', 'seeds').map((g, i) => ({ label: `E5 seed ${i}`, cfg: S.decode(S.pinStratum(g, rc, i, 4), 'fine', rc), focus: i === 0 }));
  const refine: LaneSpec = { key: 'E5/D/refine/D.B1/R1', seedKey: 'E5/D/refine/D.B1/R1', position: 'E5/D/refine/D.B1/R1', stage: 'refine', replicate: 1, cutoff: 'E5', kind: 'refine', res: 'fine', cell: rc, seeds };

  return { broad: [broad('D.A0'), broad('D.C1'), broad('D.D0')], refine };
};

const e5Run = async (name: string, backend: 'gpu' | 'cpu', stopAfterFresh?: number) => {
  const purpose = purposeOf(['parity-test']);
  const t = await openToolLab({ backend, sym: 'COPX', door: 'D19', area: 'engineering', job: J(name), purpose: `${purpose}: E5 determinism`, cpuWorkers: 12, stopAfterFresh, ledger: path.join(engDir, 'E5', `${name}${TAG}-receipts.jsonl`) });

  try {
    const sp = miniSpecs();
    const ov = { schedule: miniBroad, laneCap: laneWorstCase(miniBroad, 0, 0), nl0Cap: 3 };
    const b = await runLanes(t.lab, armPolicy('D'), sp.broad, 'broad', 'E5 broad', ov);
    const r = await runLanes(t.lab, armPolicy('D'), [sp.refine], 'refine', 'E5 refine', { schedule: miniSeeded, laneCap: laneWorstCase(miniSeeded, 4 * 5 + 2 * 8, 2), nl0Cap: 3 });

    return { lanes: [...b.results, ...r.results].map((x) => stripEnvelopes(x)), rounds: [b.rounds, r.rounds] };
  } finally {
    await t.close();
  }
};

// the child runs one GPU mini run; it is killed MID-RUN — on its first "island 1:" log line (some lanes have measured an
// island, none has finished), or after killAfterMs as a fallback — so the resumed run must replay a partial archive
const runChild = (stepArgs: string[], killAfterMs: number, target: 'process' | 'server') =>
  new Promise<{ killed: boolean; code: number | null; signal: string | null; trigger: string }>((resolve) => {
    const child = spawn(process.execPath, [...process.execArgv, path.join(repoRoot, 'tools/multi-security-d1-pool/engineering.ts'), ...stepArgs], {
      cwd: repoRoot,
      env: process.env,
      stdio: ['ignore', 'pipe', 'inherit']
    });
    let killed = false;
    let trigger = 'none';
    const kill = (why: string) => {
      if (killed) return;
      try {
        if (target === 'process') child.kill('SIGKILL');
        else {
          const pids = execFileSync('pgrep', ['-P', String(child.pid), '-f', path.basename(serverBinary)], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);

          for (const p of pids) process.kill(Number(p), 'SIGKILL');
          if (!pids.length) return;
        }
        killed = true;
        trigger = why;
      } catch {
        killed = false;
      }
    };
    const timer = setTimeout(() => kill(`timer ${killAfterMs} ms`), killAfterMs);

    child.stdout!.on('data', (b: Buffer) => {
      process.stdout.write(b);
      if (/ island 1: /.test(b.toString())) kill('first "island 1:" line (mid-run)');
    });
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      resolve({ killed, code, signal, trigger });
    });
  });

const e5 = async () => {
  if (opt('step') === 'run') {
    await e5Run(opt('name'), 'gpu');
    return;
  }

  const a = await e5Run('E5-gpu-a', 'gpu');
  let graceful = 'not interrupted';

  try {
    await e5Run('E5-gpu-b', 'gpu', 300);
  } catch (e) {
    graceful = `stopped as planned: ${(e as Error).message.slice(0, 100)}`;
  }

  const b = await e5Run('E5-gpu-b', 'gpu');
  const killProcess = await runChild(['e5', '--step', 'run', '--name', 'E5-gpu-c'], 25_000, 'process');
  const c = await e5Run('E5-gpu-c', 'gpu');
  const killServer = await runChild(['e5', '--step', 'run', '--name', 'E5-gpu-d'], 25_000, 'server');
  const d = await e5Run('E5-gpu-d', 'gpu');
  const cpu = await e5Run('E5-cpu', 'cpu');
  const diffs = { gracefulResume: deepDiff(plain(a), plain(b)), processKillResume: deepDiff(plain(a), plain(c)), serverKillResume: deepDiff(plain(a), plain(d)), cpu: deepDiff(plain(a), plain(cpu)) };
  const record = {
    gate: 'E5',
    what: 'a fixed-seed mini lane set of arm D (broad D.A0, D.C1, D.D0 and a seeded D.B1 refinement lane) with the two-tier extension rule on COPX D19: GPU run A; GPU run B gracefully stopped after 300 fresh evaluations and resumed from its archive; GPU run C whose process was SIGKILLed after 25 s and resumed; GPU run D whose GPU server was SIGKILLed after 25 s (the job fails closed) and resumed; the CPU reference — every lane result and extension decision identical',
    graceful,
    killProcess,
    killServer,
    differences: Object.fromEntries(Object.entries(diffs).map(([k, v]) => [k, { count: v.length, first: v.slice(0, 5) }])),
    pass: Object.values(diffs).every((v) => v.length === 0) && graceful.startsWith('stopped') && killProcess.killed && killServer.killed,
    finished: now()
  };

  writeJson(outFile('E5-determinism.json'), record);
  console.log(JSON.stringify({ E5: record.pass, graceful, killProcess, killServer, diffs: Object.fromEntries(Object.entries(diffs).map(([k, v]) => [k, v.length])) }));
};

// ----- E6: identities on the GPU, every symbol -----

const strip = (r: SRec) => {
  const x = plain(r) as unknown as Record<string, unknown>;

  delete x.id;
  return x;
};

const e6 = async () => {
  const purpose = purposeOf(['parity-test']);
  const perSymbol: Record<string, unknown>[] = [];
  let pass = true;
  const all = randomConfigs('E6-all', 3, 'coarse');

  for (const sym of SYMBOLS) {
    const runs: Partial<Record<DoorName, DRec[]>> = {};
    let inert: Record<string, number> = {};

    for (const door of doorNames) {
      const t = await openToolLab({ backend: 'gpu', sym, door, area: 'engineering', job: J(`E6-${sym}-${door}`), purpose: `${purpose}: E6 identities`, ledger: path.join(engDir, 'E6', `${sym}-${door}${TAG}-receipts.jsonl`) });

      try {
        const prev = ({ D21: 'D19', D23: 'D21', D24: 'D23' } as Record<string, DoorName>)[door];
        const boundary = prev ? doorSpecs[prev].last : null;

        runs[door] = await t.lab.evalMany<DRec>(all.map((c) => ({ cfg: c, options: { ...armOptions.D, ...(boundary ? { boundaries: [boundary] } : {}) }, detail: true, risk: true })), `E6 ${sym} ${door} causal`);

        if (door === 'D24') {
          // the disabled books are inert: another D1·GDX-slot vector, and the Growth·VGT-slot book switched to a non-default
          // Growth configuration, change no field of an arm-D record
          const gAlt = S.decode(S.pinStratum(S.screenGenomes(1, 'coarse', 'MSD1-E6', 'growth')[0]!, S.cellOf('G.h1.s1'), 0, 1), 'coarse', S.cellOf('G.h1.s1')).g;
          const items = all.flatMap((c) => [
            { cfg: c, options: armOptions.D },
            { cfg: { ...c, d1: { ...c.d1, GDX: Object.fromEntries(S.d1Box.map((b) => [b.key, b.max])) as unknown as Cfg['d1']['GDX'] } }, options: armOptions.D },
            { cfg: { ...c, g: gAlt }, options: armOptions.D }
          ]);
          const recs = await t.lab.evalMany<SRec>(items, `E6 ${sym} inert`);
          let slot = 0;
          let growth = 0;

          for (let i = 0; i < all.length; i++) {
            const r = recs.slice(3 * i, 3 * i + 3);

            if (deepDiff(strip(r[0]!), strip(r[1]!)).length) slot++;
            if (deepDiff(strip(r[0]!), strip(r[2]!)).length) growth++;
          }
          inert = { configurations: all.length, gdxSlotD1Differ: slot, disabledGrowthDiffer: growth };
          if (slot || growth) pass = false;
        }
      } finally {
        await t.close();
      }
    }

    const causal = (['D21', 'D23', 'D24'] as const).map((door) => {
      const prev = ({ D21: 'D19', D23: 'D21', D24: 'D23' } as const)[door];
      let equityDiff = 0;
      let lotDiff = 0;

      all.forEach((_c, i) => {
        const a = runs[prev]![i]!;
        const b = runs[door]![i]!;
        const end = doorSpecs[prev].last;

        if (b.periods[0]!.equity !== a.net) equityDiff++;

        const closedA = a.risk.rows.filter((x) => x.exit !== null).map((x) => [x.book, x.entry, x.exit, x.net]);
        const closedB = b.risk.rows.filter((x) => x.exit !== null && x.exit <= end).map((x) => [x.book, x.entry, x.exit, x.net]);
        const openA = a.risk.rows.filter((x) => x.exit === null).map((x) => [x.book, x.entry]);
        const openB = b.risk.rows.filter((x) => x.entry <= end && (x.exit === null || x.exit > end)).map((x) => [x.book, x.entry]);

        if (JSON.stringify(closedA) !== JSON.stringify(closedB) || JSON.stringify(openA) !== JSON.stringify(openB)) lotDiff++;
      });
      if (equityDiff || lotDiff) pass = false;
      return { shorter: prev, longer: door, configurations: all.length, boundaryEquityDiffer: equityDiff, lotsDiffer: lotDiff };
    });
    let acct = 0;

    for (const door of Object.keys(runs) as DoorName[])
      for (const r of runs[door]!) {
        const sum = r.risk.rows.reduce((a, x) => a + x.net, 0);

        if (Math.abs(sum - r.net) > 0.05 || Math.abs(r.realized + r.unrealized - r.net) > 0.02 || r.peakPrincipal > 100_000 + 1e-6) acct++;
      }
    if (acct) pass = false;
    perSymbol.push({ symbol: sym, inert, causal, accounting: { runs: Object.values(runs).reduce((a, x) => a + x!.length, 0), violations: acct } });
    console.log(`${sym}: inert ${JSON.stringify(inert)}; causal ${causal.map((c) => c.boundaryEquityDiffer + c.lotsDiffer).join(',')}; acct ${acct}`);
  }

  const record = {
    gate: 'E6',
    what: 'identities on the GPU evaluator (standard §5.1), for every symbol: (a) the disabled books are inert — another D1·GDX-slot vector and a non-default Growth·VGT-slot configuration change no field of an arm-D record (so a one-book arm equals that book’s standalone run); (b) causal data access — on D21, D23 and D24 every configuration has, at the previous door’s last close, exactly that shorter run’s marked net and the same funded lots; (c) accounting — Σ lot nets = net, net = realized + unrealized, peak principal ≤ $100,000. Counts only',
    perSymbol,
    pass,
    finished: now()
  };

  writeJson(outFile('E6-identities.json'), record);
  console.log(JSON.stringify({ E6: pass }));
};

// ----- the pilot (benchmark): budgets, throughput and concurrency -----

const cgroupPeak = () => {
  try {
    const cg = fs.readFileSync('/proc/self/cgroup', 'utf8').trim().split(':').at(-1)!;

    return Number(fs.readFileSync(path.join('/sys/fs/cgroup', cg, 'memory.peak'), 'utf8'));
  } catch {
    return null;
  }
};
const dirBytes = (d: string): number =>
  fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? dirBytes(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0) : 0;
const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / Math.max(1, xs.length);
const summarizeLanes = (lanes: { structure: string; requested: number; islands: number; stop: string }[]) => {
  const byStop: Record<string, number> = {};
  const islands: Record<number, number> = {};

  for (const l of lanes) {
    byStop[l.stop] = (byStop[l.stop] ?? 0) + 1;
    islands[l.islands] = (islands[l.islands] ?? 0) + 1;
  }
  const req = lanes.map((l) => l.requested).sort((a, b) => a - b);

  return { lanes: lanes.length, meanRequested: Math.round(mean(req)), medianRequested: req[Math.floor(req.length / 2)], maxRequested: req.at(-1), byStop, islands };
};
const vramUsedMiB = () => {
  try {
    return Number(execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], { encoding: 'utf8' }).trim());
  } catch {
    return null;
  }
};

const benchSpec = (cell: string, r: number): LaneSpec => {
  const key = `BENCH-C21/D/broad/${cell}/R${r}`;

  return { key, seedKey: key, position: key, stage: 'broad', replicate: r, cutoff: 'BENCH-C21', kind: 'indep', res: 'coarse', cell: S.cellOf(cell) };
};

// one symbol's 64-lane broad job (8 cells × 8 BENCH replicates) on D21 — the official job's shape
const pilotJob = async (sym: Sym, tag: string) => {
  const t0 = Date.now();
  const t = await openToolLab({ backend: 'gpu', sym, door: 'D21', area: 'pilot', job: J(`pilot-${tag}-${sym}`), purpose: 'benchmark: pilot', ledger: path.join(engDir, 'pilot', `${tag}-${sym}${TAG}-receipts.jsonl`) });
  let vramPeak = vramUsedMiB() ?? 0;
  const timer = setInterval(() => {
    vramPeak = Math.max(vramPeak, vramUsedMiB() ?? 0);
  }, 5000);

  try {
    const specs = S.cellsOfArm('D').flatMap((c) => Array.from({ length: 8 }, (_v, i) => benchSpec(c.id, 9001 + i)));
    const r = await runLanes(t.lab, armPolicy('D'), specs, 'broad', `pilot ${sym}`);
    const wall = (Date.now() - t0) / 1000;
    const requested = r.results.reduce((a, x) => a + x.requested, 0);

    return {
      symbol: sym,
      lanes: r.results.map((x) => ({ key: x.key, structure: x.structure, requested: x.requested, islands: x.islands.length, stop: x.extension.stop })),
      requested,
      fresh: t.lab.fresh,
      hits: t.lab.hits,
      wallSeconds: Math.round(wall),
      requestedPerSecond: Math.round(requested / wall),
      archiveBytes: dirBytes(path.join(cacheDir, 'pilot', 'jobs', J(`pilot-${tag}-${sym}`))),
      vramPeakMiB: vramPeak
    };
  } finally {
    clearInterval(timer);
    await t.close();
  }
};

const pilot = async () => {
  const step = opt('step');
  const pilotDir = path.join(engDir, 'pilot');

  if (step === 'lanes') {
    purposeOf(['benchmark']);

    const syms = opt('symbols', 'COPX').split(',') as Sym[];
    const tag = syms.length > 1 ? 'concurrent' : 'single';
    const t0 = Date.now();
    const jobs = await Promise.all(syms.map((s) => pilotJob(s, tag)));
    const wall = (Date.now() - t0) / 1000;

    writeJson(path.join(pilotDir, `lanes-${tag}.json`), {
      door: 'D21',
      mode: tag,
      symbols: syms,
      jobs: jobs.map((j) => ({ ...j, laneSummary: summarizeLanes(j.lanes) })),
      wallSeconds: Math.round(wall),
      requestedPerSecondCombined: Math.round(jobs.reduce((a, j) => a + j.requested, 0) / wall),
      cgroupPeakBytes: cgroupPeak(),
      rssPeakBytes: process.resourceUsage().maxRSS * 1024
    });
    console.log(JSON.stringify({ tag, wall: Math.round(wall), perJob: jobs.map((j) => [j.symbol, j.requested, j.requestedPerSecond, j.vramPeakMiB]) }));
    return;
  }

  // the summary: expected costs (the launch rule only), the concurrency decision
  const single = readJ<{ jobs: { requested: number; fresh: number; archiveBytes: number; laneSummary: { meanRequested: number }; vramPeakMiB: number }[]; requestedPerSecondCombined: number; wallSeconds: number; cgroupPeakBytes: number }>(path.join(pilotDir, 'lanes-single.json'));
  const conc = fs.existsSync(path.join(pilotDir, 'lanes-concurrent.json'))
    ? readJ<{ jobs: { requested: number; vramPeakMiB: number; laneSummary: { meanRequested: number } }[]; requestedPerSecondCombined: number; wallSeconds: number; cgroupPeakBytes: number }>(path.join(pilotDir, 'lanes-concurrent.json'))
    : null;
  const meanLane = Math.round(mean([...single.jobs, ...(conc?.jobs ?? [])].map((j) => j.laneSummary.meanRequested)));
  const doors = ['D19', 'D21', 'D23', 'D24'];
  // refinement lanes are priced at P9-MSFT's measured arm-D refinement mean ratio (refine ≈ 2.2 × broad; its pilot 30,766 vs
  // 13,910) — planning only, never a decision input
  const refineMean = Math.round(meanLane * (30_766 / 13_910));
  const expected = { perLane: { broad: Object.fromEntries(doors.map((d) => [d, meanLane])), refine: Object.fromEntries(doors.map((d) => [d, refineMean])) }, perMember: perMemberMax, perSubject };
  const perSymbolCutoff = 8 * replicates.base * meanLane + 8 * replicates.refine * refineMean;
  const speedup = conc ? conc.requestedPerSecondCombined / single.requestedPerSecondCombined : null;
  const record = {
    gate: 'E9 (pilot / benchmark)',
    what: 'the study-schedule pilot (NON-OFFICIAL, purpose benchmark, BENCH seed keys never used by the study) on D21: a 64-lane arm-D broad job (8 cells × 8 BENCH replicates — the official job shape) for one symbol alone, and two such jobs for two symbols concurrently on the one GPU, with the frozen two-tier island rule — requested per lane, islands, stop reasons, throughput, VRAM, memory and archive bytes; outputs are counts and timings only (no profit or drawdown of any searched configuration was read)',
    single,
    concurrent: conc,
    concurrencySpeedup: speedup,
    concurrencyDecision:
      speedup !== null && speedup >= 1.25
        ? `run two symbol jobs concurrently (combined throughput × ${speedup.toFixed(2)} measured; within the slice’s 48G cap and the VRAM)`
        : `run one symbol job at a time (combined throughput × ${speedup?.toFixed(2) ?? 'n/a'} does not justify concurrency)`,
    expected,
    planning: {
      perSymbolCutoffRequested: perSymbolCutoff,
      studyRequestedEstimate: 7 * 4 * perSymbolCutoff,
      hoursAtSingleThroughput: Math.round((7 * 4 * perSymbolCutoff) / single.requestedPerSecondCombined / 360) / 10,
      bytesPerFresh: single.jobs[0]!.fresh ? Math.round(single.jobs[0]!.archiveBytes / single.jobs[0]!.fresh) : null,
      note: 'before replicate rounds and qualification (≈ 650 requested per qualified member)'
    },
    laneCaps,
    nl0Caps,
    islandCaps: Object.fromEntries((['broad', 'refine'] as const).map((k) => [k, schedules[k].islandsMax])),
    pass: single.jobs.length === 1 && single.jobs[0]!.requested > 0,
    finished: now()
  };

  writeJson(outFile('pilot.json'), record);
  console.log(JSON.stringify({ pilot: record.pass, meanLane, refineMean, speedup, decision: record.concurrencyDecision, planning: record.planning }));
};

// ----- E7: a test-suite result -----

const recordTests = () => {
  const gate = opt('gate');
  const log = opt('log');
  const known = Number(opt('known', '0'));
  const text = fs.readFileSync(log, 'utf8');
  const num = (k: string) => Number((text.match(new RegExp(`^(?:#|ℹ) ${k} (\\d+)`, 'm')) ?? [])[1] ?? NaN);
  const failingFiles = [...text.matchAll(/^not ok \d+ - (.+)$/gm)].map((mm) => mm[1]!);
  const record = {
    gate,
    log: path.relative(repoRoot, log),
    tests: num('tests'),
    pass: num('fail') <= known,
    passed: num('pass'),
    failed: num('fail'),
    skipped: num('skipped'),
    cancelled: num('cancelled'),
    knownFailures: known,
    failing: failingFiles,
    finished: now()
  };

  writeJson(outFile('E7-tests.json'), record);
  console.log(JSON.stringify(record));
};

const main = async () => {
  switch (cmd) {
    case 'e1':
      return e1();
    case 'e2':
      return e2();
    case 'e4':
      return e4();
    case 'e5':
      return e5();
    case 'e6':
      return e6();
    case 'pilot':
      return pilot();
    case 'record':
      return recordTests();
    default:
      throw new Error(`unknown command ${cmd ?? ''}`);
  }
};

await main();
