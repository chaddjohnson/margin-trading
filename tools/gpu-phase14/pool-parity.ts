// gpu-phase14 (PROTOCOL gate PA, the D1-only pool parity campaign; NON-OFFICIAL, purpose parity-test): seeded pool
// subjects on one pool door — the CPU reference (src/d1-pools/evaluate.ts in child processes: every book trade by trade,
// the pooled replay with its daily and series arrays, the search or detailed record, the risk-envelope reference) vs the
// GPU through the official host path (the parallel host pipeline, --host-workers N; 0 = the serial path) — ZERO tolerance:
// bit-pattern hashes; the envelope's four dollar values bit for bit. A mismatch is attributed to its first differing
// field from the CPU worker's ORIGINAL objects. A configuration the CPU engine refuses must be refused by the GPU too.
// Determinism (--determinism): the same subjects again with other batch sizes, the reversed input order, other
// host-worker counts and a restarted server — byte-identical records. Coverage (per book slot, per emergency family, the
// allocator's competition events) is counted on the GPU's own outputs.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase14/pool-parity.ts \
//     (--fixture <seed> --n <books> [--sparse] | --pool-boundary <seed> --n <books> | --door D19 --symbols GDX,VGT,COPX)
//     [--tie default|reverse|rotate] --mode <off|mixed|all|first|fixedN> --subjects 200 [--from 0] [--options base,slip25]
//     [--cap off|mixed|all|first|common|single] [--cooldown off|mixed|all|first|common|single] [--detail] [--risk]
//     [--determinism] [--host-workers 8] [--workers 12] --out <json>
// GPU Phase 13: `--cap` gives the subjects seeded per-book unconditional maximum holds (src/gpu-phase14/poolSubjects.ts
// capOfMode); the coverage adds the cap census on the GPU's own outputs, including an INDEPENDENT invariant check: no
// capped lot is open after its first due session (age ≥ N), and an exit at that session that is not the cap's must be one
// of the at-open classes (gapped trailing / protective / emergency stop, due conditional hold, carried buffered sale).
// GPU Phase 14: `--cooldown off|mixed|all|first|common|single` gives the capped books seeded post-cap reentry cooldowns
// (src/gpu-phase14/poolSubjects.ts cooldownOfMode); the coverage adds the cooldown census on the GPU's own outputs with an
// INDEPENDENT window check on the detail funding log: every 'post-cap cooldown' refusal lies in an armed window (a FUNDED
// cap exit of the same book at session S strictly before the decision, decision session < S + N), every decision of a
// cooled book inside an armed window is refused (by the cooldown or an earlier-precedence reason), and the record's
// counters equal the funding log's refusals.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { deepDiff } from '../../src/gpu-phase1/compare.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask, type PoolTaskResult } from '../../src/gpu-backend/client.ts';
import { HostPipeline } from '../../src/gpu-backend/hostPipeline.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { featureNames } from '../../src/gpu-backend/layout.ts';
import { cacheDir, repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';
import { type PoolDoorSpec, poolDoorLabel, resolvePoolDoor } from '../../src/gpu-phase14/poolDoorSpec.ts';
import { PoolRefPool } from '../../src/gpu-phase14/poolRefPool.ts';
import {
  type PoolCapMode,
  type PoolCooldownMode,
  type PoolEmMode,
  randomCooledPoolSubjects
} from '../../src/gpu-phase14/poolSubjects.ts';
import { CAP_REASON } from '../../src/d1-hold-cap/config.ts';
import { COOLDOWN_REASON } from '../../src/d1-cap-cooldown/config.ts';
import type { PoolRefTask } from '../../src/gpu-phase14/poolRefWorker.ts';
import { topologyOf, topologyId } from '../../src/d1-pools/topology.ts';
import { type PoolEvalOptions, canonicalCandidate, candidateId } from '../../src/d1-pools/config.ts';
import { Rng, deriveSeed } from '../../src/optimizer/rng.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('pool-parity: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const flag = (k: string) => args.includes(`--${k}`);
const out = opt('out', '');

if (!out) throw new Error('--out <json> is required');

const spec: PoolDoorSpec = flag('fixture')
  ? { kind: 'pool-fixture', seed: Number(opt('fixture', '1')), n: Number(opt('n', '5')), sessions: Number(opt('sessions', '420')), sparse: flag('sparse') }
  : flag('pool-boundary')
    ? { kind: 'pool-boundary', seed: Number(opt('pool-boundary', '1')), n: Number(opt('n', '5')), sessions: Number(opt('sessions', '420')) }
    : { kind: 'pool-market', name: opt('door', 'D19') as never, symbols: opt('symbols', 'GDX,VGT,DE').split(',') };
const t0 = Date.now();
const door = await resolvePoolDoor(spec, 'gpu-phase14 pool parity');
const label = poolDoorLabel(spec);
const tie = opt('tie', 'default');
// the topology's BOOK order against the door's symbol slots: 'door' (book b = slot b), 'reverse' or 'rotate' (book b on
// another slot: the encoder's slot mapping and the kernels' timeline order are exercised)
const books = opt('books', 'door');
const syms = books === 'reverse' ? [...door.symbols].reverse() : books === 'rotate' ? [...door.symbols.slice(1), door.symbols[0]!] : door.symbols;
const tieSyms = tie === 'reverse' ? [...syms].reverse() : tie === 'rotate' ? [...syms.slice(1), syms[0]!] : undefined;
const topology = topologyOf(syms, tieSyms);
const mode = opt('mode', 'mixed') as PoolEmMode;
const capMode = opt('cap', 'off') as PoolCapMode;
const cdMode = opt('cooldown', 'off') as PoolCooldownMode;
const nSubjects = Number(opt('subjects', '100'));
const from = Number(opt('from', '0'));
const detail = flag('detail');
const risk = flag('risk');
const hostWorkers = Number(opt('host-workers', '8'));
const batch = Number(opt('batch', '8192'));
const at = (q: number) => door.dates[Math.min(door.sessions - 1, Math.max(0, Math.floor(q * (door.sessions - 1))))]!;
const ids = topology.books.map((b) => b.id);
const optionSets: Record<string, PoolEvalOptions> = {
  base: {},
  cost0: { friction: { costBps: 0 } },
  cost10: { friction: { costBps: 10 } },
  cost20: { friction: { costBps: 20 } },
  rate14: { friction: { rate: 0.14 } },
  slip25: { friction: { stopSlippageBps: 25 } },
  nextopen: { friction: { stopFill: 'next-open' } },
  native: { d1Arm: 'native' },
  fund: { fundFrom: at(0.3) },
  blackout: { blackouts: [{ first: at(0.2), last: at(0.27) }, { first: at(0.6), last: at(0.64) }] },
  periods: { boundaries: [at(0.75), at(0.25), at(0.5)] },
  enabled: { enabled: Object.fromEntries(ids.map((b, i) => [b, ids.length === 1 || i !== ids.length - 1])) },
  whole: { wholeShares: true },
  all: {
    friction: { costBps: 10, rate: 0.14, stopFill: 'next-open', stopSlippageBps: 25 },
    d1Arm: 'native',
    fundFrom: at(0.1),
    blackouts: [{ first: at(0.4), last: at(0.45) }],
    boundaries: [at(0.5), at(0.8)]
  }
};
const optionNames = opt('options', 'base').split(',');
// every option set draws its OWN seeded genomes (the label names the option set): the campaign's subjects are distinct
// candidates, never one genome counted once per option set
// (--exact-label: the label verbatim for every option set — the one-ulp boundary doors' PLANTED subjects)
const subjectsOf = (name: string) =>
  flag('exact-label')
    ? randomCooledPoolSubjects(topology, nSubjects, opt('label', 'A'), mode, capMode, cdMode, from)
    : randomCooledPoolSubjects(topology, nSubjects, `PARITY-${opt('label', 'A')}-${name}`, mode, capMode, cdMode, from);
// a policy needs its book (the last book is disabled under 'enabled'): drop policies of disabled books; whole shares
// are refused with any policy (both engines' support rule; tested in the negative suite), so 'whole' keeps policy-free subjects
const tasksOf = (name: string): PoolTask[] => {
  const o = optionSets[name]!;

  return subjectsOf(name)
    .map((s) => {
      let cand = s.cand;

      if (o.enabled && cand.emergency) {
        const books = Object.fromEntries(Object.entries(cand.emergency.books).filter(([b]) => o.enabled![b] !== false));

        cand = canonicalCandidate({ ...cand, emergency: Object.keys(books).length ? { version: 1, books } : null });
      }
      // a cap needs its book too (both engines refuse a cap on a disabled book; tested in the negative suite)
      if (o.enabled && cand.cap) {
        const books = Object.fromEntries(Object.entries(cand.cap.books).filter(([b]) => o.enabled![b] !== false));

        cand = canonicalCandidate({
          ...cand,
          cap: Object.keys(books).length ? { version: 1, books } : null,
          // a cooldown needs its book (and its book's cap): the disabled book's cooldown goes with its cap
          ...(cand.cooldown
            ? (() => {
                const cd = Object.fromEntries(Object.entries(cand.cooldown.books).filter(([b]) => books[b]));

                return { cooldown: Object.keys(cd).length ? { version: 1 as const, books: cd } : null };
              })()
            : {})
        });
      }
      return { k: `${s.key}|${name}`, pool: cand, options: o, detail, ...(risk ? { risk: true } : {}) };
    })
    .filter((t) => !(t.options.wholeShares && t.pool.emergency));
};

const ds = exportPoolDataset(door, path.join(cacheDir, 'pool-datasets'));
let server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
let info = await server.info();

await server.load(ds.file);

const pipes = new Map<number, HostPipeline>();
const pipeOf = async (w: number) => {
  if (w === 0) return null;
  if (!pipes.has(w)) pipes.set(w, await HostPipeline.start({ door, workers: w }));
  return pipes.get(w)!;
};
const gpuRun = async (tasks: PoolTask[], w: number, size: number): Promise<PoolTaskResult[]> => {
  const res: PoolTaskResult[] = [];
  const pipe = await pipeOf(w);

  for (let i = 0; i < tasks.length; i += size) {
    const part = tasks.slice(i, i + size);
    const o = { returnTrades: true, returnSeries: true };

    if (pipe) {
      const p = await pipe.prepare(door, part, o);

      res.push(...(await pipe.complete(p, await server.submit(p), info.uuid, 'full')).results);
    } else res.push(...(await server.evaluate(door, part, o, info.uuid)).results);
  }
  return res;
};
const gpuHashes = (r: PoolTaskResult) => ({
  books: canonHash(r.books.map((b) => bookView(b as never))),
  pool: r.pool ? canonHash(poolView(r.pool as never)) : '',
  record: canonHash(r.record),
  envelope: r.envelope ? [r.envelope.bankedDdMarked, r.envelope.bankedDdLiquidation, r.envelope.principalLossMarked, r.envelope.principalLossLiquidation] : null
});
const sameEnvelope = (a: number[] | null | undefined, b: number[] | null) =>
  (a ?? null) === null ? b === null : b !== null && a!.length === b.length && a!.every((x, i) => Object.is(x, b[i]));

const ref = new PoolRefPool(Number(opt('workers', '12')), spec);

ref.keep = true;
await ref.start();

// ----- coverage on the GPU's outputs -----
const cov = {
  subjects: 0,
  perSlot: ids.map((id) => ({ id, decisions: 0, granted: 0, refused: 0, lots: 0, virtualTrades: 0, emergencyExitsVirtual: 0, emergencyExitsFunded: 0 })),
  refusals: {} as Record<string, number>,
  exitReasons: {} as Record<string, number>,
  lotExitReasons: {} as Record<string, number>,
  sameInstantGroups: { two: 0, threePlus: 0, maxBooks: 0 },
  sameSessionVirtualEmergencies: 0,
  emergency: {} as Record<string, Record<string, number>>,
  restrictedWhileOtherFunded: 0,
  openRestrictionsAtEnd: 0,
  partialFills: 0,
  lots: 0,
  features: {} as Record<string, number>,
  // GPU Phase 13: the unconditional maximum hold, counted on the GPU's own outputs
  cap: {
    subjects: 0,
    books: 0,
    perSlot: ids.map((id) => ({ id, exitsVirtual: 0, exitsFunded: 0 })),
    bySize: {} as Record<string, number>,
    ageOffset: {} as Record<string, number>, // exit age − N at the cap exit (0: day N itself; > 0: a weekend/holiday shift)
    preempted: {} as Record<string, number>, // exits at the first due session that kept another (at-open) label
    violations: 0, // a capped lot open after its due session, or a non-at-open exit at it (must be 0)
    violationExamples: [] as string[],
    profitable: 0,
    losing: 0,
    zeroNet: 0,
    reentry: { within1: 0, within5: 0, within10: 0, never: 0 },
    sameInstantDecisions: 0, // another book's decision at the instant of a FUNDED cap exit (amendment A1)
    sameInstantRefused: 0, // … refused (decisions precede same-instant exits)
    sameInstantVirtualDecisions: 0, // another book's decision at the instant of a VIRTUAL cap exit (informational, A1)
    sameInstantVirtualGranted: 0, // … granted (the capped book held no slot)
    withEmergency: 0, // cap exits of books with an emergency policy
    byHoldMode: {} as Record<string, number>,
    days: {} as Record<string, number>
  },
  // GPU Phase 14: the post-cap reentry cooldown, counted on the GPU's own outputs
  cooldown: {
    subjects: 0,
    books: 0,
    sessions: {} as Record<string, number>,
    perSlot: ids.map((id) => ({ id, armed: 0, refused: 0 })),
    bySize: {} as Record<string, number>, // cooldown refusals by pool size
    armed: 0, // funded cap exits of cooled books (the windows)
    refused: 0, // decisions refused by the cooldown (the record's counters)
    refusedLog: 0, // … the detail funding log's 'post-cap cooldown' rows (= refused in detail runs)
    bindingRefusals: 0, // a cooldown refusal while the slot was free (the cooldown changed the outcome)
    occupiedRefusals: 0, // … while another lot or order held the slot
    windowsWithRefusals: 0,
    multiRefusalWindows: 0, // windows with ≥ 2 refused decisions (several opportunities, none queued)
    sameSessionRefusals: 0, // refused in the cap-exit session itself (S counts as session 1)
    expiryOpenDecisions: 0, // decisions of a cooled book in the first eligible session S + N
    expiryOpenGranted: 0,
    otherReasonInWindow: {} as Record<string, number>, // in-window decisions refused by an earlier-precedence reason
    windowsPastEnd: 0, // windows reaching past the door's last session
    withEmergency: 0, // cooldown refusals of books with an emergency policy
    otherBookGrantedInWindow: 0, // another book's decision granted inside a cooled book's window (other books unaffected)
    virtualCapExitsOfCooled: 0, // virtual-only cap exits of cooled books (never arm)
    violations: 0,
    violationExamples: [] as string[],
    counterMismatches: 0 // record counters ≠ the funding log (detail runs)
  }
};
const AT_OPEN = new Set(['trailing stop gap', 'protective stop gap', 'emergency stop gap', 'maximum hold', 'buffered intraday loss']);
const capCensus = (t: PoolTask, r: PoolTaskResult) => {
  const c = t.pool.cap;

  if (!c || r.status !== 0) return;
  cov.cap.subjects++;

  const cal = door.sym[door.symbols[0]!]!.ds;
  const end = door.sessions - 1;
  const lotOf = new Map<string, boolean>();

  for (const l of r.pool?.lots ?? []) lotOf.set(`${l.book}#${l.trade?.id}`, true);
  for (const b of r.books) {
    const v = c.books[b.book];

    if (v?.mode !== 'on') continue;
    cov.cap.books++;
    cov.cap.days[String(v.days)] = (cov.cap.days[String(v.days)] ?? 0) + 1;

    const hold = t.pool.controls?.[b.book]?.hold?.mode ?? 'legacy';
    const slot = cov.cap.perSlot[ids.indexOf(b.book)]!;
    const trades = b.trades.filter((x) => x.eS >= 0);

    for (const [j, tr] of trades.entries()) {
      let due = -1;

      for (let s = tr.eS + 1; s <= end; s++)
        if ((cal.sTime[s]! - cal.sTime[tr.eS]!) / 86400 >= v.days) {
          due = s;
          break;
        }
      const f = tr.fills.at(-1);
      const bad = (why: string) => {
        cov.cap.violations++;
        if (cov.cap.violationExamples.length < 5) cov.cap.violationExamples.push(`${t.k} ${b.book} trade ${tr.id}: ${why}`);
      };

      if (!f) {
        if (due >= 0) bad(`open after its due session ${door.dates[due]}`);
        continue;
      }
      if (due >= 0 && f.s > due) bad(`exit ${door.dates[f.s]} after its due session ${door.dates[due]}`);
      if (f.reason === CAP_REASON) {
        if (f.s !== due || f.k !== 0) bad(`cap exit at ${door.dates[f.s]} bar ${f.k}, due ${due >= 0 ? door.dates[due] : '-'}`);
        const funded = lotOf.has(`${b.book}#${tr.id}`);

        if (funded) slot.exitsFunded++;
        else slot.exitsVirtual++;
        cov.cap.bySize[String(ids.length)] = (cov.cap.bySize[String(ids.length)] ?? 0) + 1;

        const off = String(Math.min(4, Math.round((cal.sTime[f.s]! - cal.sTime[tr.eS]!) / 86400) - v.days));

        cov.cap.ageOffset[off] = (cov.cap.ageOffset[off] ?? 0) + 1;
        if (tr.vNet > 0) cov.cap.profitable++;
        else if (tr.vNet < 0) cov.cap.losing++;
        else cov.cap.zeroNet++;
        cov.cap.byHoldMode[hold] = (cov.cap.byHoldMode[hold] ?? 0) + 1;
        if (t.pool.emergency?.books[b.book]) cov.cap.withEmergency++;

        const next = trades[j + 1];
        const gap = next ? next.eS - f.s : Infinity;

        if (gap <= 1) cov.cap.reentry.within1++;
        else if (gap <= 5) cov.cap.reentry.within5++;
        else if (gap <= 10) cov.cap.reentry.within10++;
        else cov.cap.reentry.never++;
        // amendment A1: decisions precede same-instant exits — another book's decision at the instant the capped LOT
        // leaves the slot (a FUNDED cap exit) still sees the slot occupied and is refused. At a VIRTUAL cap exit the
        // capped book holds no slot: the decision is granted or refused by whoever holds the slot then (counted apart,
        // informational; the attempt-1 census counted both kinds under one check)
        for (const o of r.books) {
          if (o.book === b.book) continue;
          for (const x of o.trades)
            if (x.dT === f.t) {
              const granted = lotOf.has(`${o.book}#${x.id}`);

              if (funded) {
                cov.cap.sameInstantDecisions++;
                if (!granted) cov.cap.sameInstantRefused++;
              } else {
                cov.cap.sameInstantVirtualDecisions++;
                if (granted) cov.cap.sameInstantVirtualGranted++;
              }
            }
        }
      } else if (f.s === due) {
        // the at-open classes: a gapped stop and a carried buffered sale fill at the opening trade (bar 0); a due
        // conditional hold fills just after the open (its own rule). Anything else at the due session is a violation.
        const atOpen = AT_OPEN.has(f.reason) && (f.reason === 'maximum hold' || f.k === 0);

        if (atOpen) cov.cap.preempted[f.reason] = (cov.cap.preempted[f.reason] ?? 0) + 1;
        else bad(`a '${f.reason}' exit at bar ${f.k} of its due session (the cap should have exited at the open)`);
      }
    }
  }
};
const EARLIER = new Set(['component disabled', 'before the funding start', 'blackout']);
const cooldownCensus = (t: PoolTask, r: PoolTaskResult) => {
  const cd = t.pool.cooldown;

  if (!cd || r.status !== 0) return;
  cov.cooldown.subjects++;

  const rec = r.record as { cooldown?: Record<string, { sessions: number; refused: number }> };
  const bad = (why: string) => {
    cov.cooldown.violations++;
    if (cov.cooldown.violationExamples.length < 5) cov.cooldown.violationExamples.push(`${t.k}: ${why}`);
  };
  const N = (b: string) => (cd.books[b]?.mode === 'on' ? (cd.books[b] as { sessions: number }).sessions : null);

  for (const b of Object.keys(cd.books)) {
    cov.cooldown.books++;
    cov.cooldown.sessions[String(N(b))] = (cov.cooldown.sessions[String(N(b))] ?? 0) + 1;

    const k = rec.cooldown?.[b];

    if (!k || k.sessions !== N(b)) bad(`${b}: the record's cooldown entry ${JSON.stringify(k)}`);
    cov.cooldown.refused += k?.refused ?? 0;
    cov.cooldown.perSlot[ids.indexOf(b)]!.refused += k?.refused ?? 0;
    cov.cooldown.bySize[String(ids.length)] = (cov.cooldown.bySize[String(ids.length)] ?? 0) + (k?.refused ?? 0);
    if (t.pool.emergency?.books[b]) cov.cooldown.withEmergency += k?.refused ?? 0;
  }

  const lots = r.pool?.lots ?? [];
  const funded = new Set(lots.map((l) => `${l.book}#${l.trade?.id}`));
  const windows = lots
    .filter((l) => !l.open && l.fills.at(-1)!.reason === CAP_REASON && N(l.book) !== null)
    .map((l) => ({ book: l.book, s: l.fills.at(-1)!.s, t: l.fills.at(-1)!.t, until: l.fills.at(-1)!.s + N(l.book)!, refused: 0 }));

  cov.cooldown.armed += windows.length;
  for (const w of windows) {
    cov.cooldown.perSlot[ids.indexOf(w.book)]!.armed++;
    if (w.until - 1 > door.sessions - 1) cov.cooldown.windowsPastEnd++;
  }
  for (const b of r.books)
    if (N(b.book) !== null)
      for (const tr of b.trades) if (tr.fills.at(-1)?.reason === CAP_REASON && !funded.has(`${b.book}#${tr.id}`)) cov.cooldown.virtualCapExitsOfCooled++;
  if (!t.detail) return;

  const log = r.pool?.funding ?? [];
  const perBook: Record<string, number> = {};

  for (const f of log) {
    const w = windows.filter((x) => x.book === f.book && x.t < f.t).at(-1);
    const armed = w !== undefined && f.s < w.until;

    if (f.reason === COOLDOWN_REASON) {
      cov.cooldown.refusedLog++;
      perBook[f.book] = (perBook[f.book] ?? 0) + 1;
      if (!armed) bad(`${f.book}#${f.trade} refused by the cooldown outside an armed window`);
      else {
        w.refused++;
        if (f.occupantBook === null) cov.cooldown.bindingRefusals++;
        else cov.cooldown.occupiedRefusals++;
        if (f.s === w.s) cov.cooldown.sameSessionRefusals++;
      }
    } else if (armed) {
      if (EARLIER.has(f.reason)) cov.cooldown.otherReasonInWindow[f.reason] = (cov.cooldown.otherReasonInWindow[f.reason] ?? 0) + 1;
      else bad(`${f.book}#${f.trade} inside an armed window (session ${f.s} < ${w.until}) but '${f.reason || 'granted'}'`);
    }
    if (w !== undefined && f.s === w.until) {
      cov.cooldown.expiryOpenDecisions++;
      if (f.outcome === 'granted') cov.cooldown.expiryOpenGranted++;
    }
    // another book granted inside some cooled book's window
    if (f.outcome === 'granted' && windows.some((x) => x.book !== f.book && x.t < f.t && f.s < x.until)) cov.cooldown.otherBookGrantedInWindow++;
  }
  for (const w of windows) {
    if (w.refused > 0) cov.cooldown.windowsWithRefusals++;
    if (w.refused > 1) cov.cooldown.multiRefusalWindows++;
  }
  for (const b of Object.keys(cd.books))
    if ((perBook[b] ?? 0) !== (rec.cooldown?.[b]?.refused ?? -1)) {
      cov.cooldown.counterMismatches++;
      bad(`${b}: record refused ${rec.cooldown?.[b]?.refused} ≠ funding log ${perBook[b] ?? 0}`);
    }
};
const census = (t: PoolTask, r: PoolTaskResult) => {
  if (r.status !== 0) return;
  cov.subjects++;
  for (const f of featureNames(r.features)) cov.features[f] = (cov.features[f] ?? 0) + 1;

  const byDT = new Map<number, Set<string>>();
  const emBySession = new Map<number, number>();
  const fundedEm = new Set<string>();

  for (const l of r.pool?.lots ?? []) {
    cov.lots++;
    cov.perSlot[ids.indexOf(l.book)]!.lots++;
    for (const f of l.fills) {
      cov.lotExitReasons[f.reason] = (cov.lotExitReasons[f.reason] ?? 0) + 1;
      if (f.partial) cov.partialFills++;
      if (f.reason.startsWith('emergency')) fundedEm.add(`${l.book}#${l.trade?.id}`);
    }
  }
  for (const b of r.books) {
    const slot = cov.perSlot[ids.indexOf(b.book)]!;

    slot.virtualTrades += b.trades.length;
    for (const tr of b.trades) {
      byDT.set(tr.dT, (byDT.get(tr.dT) ?? new Set()).add(b.book));
      for (const f of tr.fills) {
        cov.exitReasons[f.reason] = (cov.exitReasons[f.reason] ?? 0) + 1;
        if (f.reason.startsWith('emergency')) {
          if (fundedEm.has(`${b.book}#${tr.id}`)) slot.emergencyExitsFunded++;
          else slot.emergencyExitsVirtual++;
          emBySession.set(f.s, (emBySession.get(f.s) ?? 0) + 1);
        }
      }
    }
  }
  for (const set of byDT.values()) {
    if (set.size === 2) cov.sameInstantGroups.two++;
    if (set.size >= 3) cov.sameInstantGroups.threePlus++;
    cov.sameInstantGroups.maxBooks = Math.max(cov.sameInstantGroups.maxBooks, set.size);
  }
  for (const n of emBySession.values()) if (n >= 2) cov.sameSessionVirtualEmergencies++;
  for (const [b, d] of Object.entries(r.pool?.decisions ?? {})) {
    const slot = cov.perSlot[ids.indexOf(b)]!;

    slot.decisions += d.total;
    slot.granted += d.granted;
    slot.refused += d.refused;
  }
  for (const [k, n] of Object.entries(r.pool?.refusals ?? {})) cov.refusals[k] = (cov.refusals[k] ?? 0) + n;
  for (const [b, e] of Object.entries(r.em)) {
    const fam = t.pool.emergency!.books[b]!.family;
    const acc = (cov.emergency[fam] ??= {});

    for (const [k, v] of Object.entries(e)) acc[k] = (acc[k] ?? 0) + Number(v);
    if (e.openAtEnd) cov.openRestrictionsAtEnd++;
    if (e.refusedSessions > 0 && Object.entries(r.pool?.decisions ?? {}).some(([o, d]) => o !== b && d.granted > 0)) cov.restrictedWhileOtherFunded++;
  }
};

// ----- the runs -----
const runs: Record<string, unknown>[] = [];
const uniqueCandidates = new Set<string>();
let mismatches = 0;
let identical = 0;
let refusedBoth = 0;
const recordHashes = new Map<string, string>();

for (const name of optionNames) {
  const tasks = tasksOf(name);
  const rt0 = Date.now();

  for (const t of tasks) uniqueCandidates.add(candidateId(t.pool));
  const cpu = await ref.run(tasks as PoolRefTask[], 4);
  const cpuMs = Date.now() - rt0;
  const gt0 = Date.now();
  const gpu = await gpuRun(tasks, hostWorkers, batch);
  const gpuMs = Date.now() - gt0;
  const bad: Record<string, unknown>[] = [];
  let ok = 0;
  let both = 0;

  for (const [i, t] of tasks.entries()) {
    const c = cpu[i]!;
    const g = gpu[i]!;

    if (!c.ok) {
      if (g.status !== 0) {
        ok++;
        both++;
      } else bad.push({ k: t.k, side: 'refusal', cpu: c.error, gpu: 'ok' });
      continue;
    }
    if (g.status !== 0) {
      bad.push({ k: t.k, side: 'refusal', cpu: 'ok', gpu: `${g.statusText} (${g.errInfo})` });
      continue;
    }

    const h = gpuHashes(g);
    const diffs = (['books', 'pool', 'record'] as const).filter((x) => h[x] !== c[x]);

    if (risk && !sameEnvelope(c.envelope, h.envelope)) diffs.push('envelope' as never);
    census(t, g);
    capCensus(t, g);
    cooldownCensus(t, g);
    recordHashes.set(t.k, h.record);
    if (!diffs.length) {
      ok++;
      continue;
    }

    // attribution from the CPU worker's original objects
    const orig = (await ref.explain(t.k)) as { rec: unknown; books: unknown[]; pool: unknown } | null;
    const first: Record<string, unknown> = {};

    if (orig) {
      if (diffs.includes('record')) first.record = deepDiff(orig.rec, g.record, 'record', [], 3);
      if (diffs.includes('pool')) first.pool = deepDiff(poolView(orig.pool as never), poolView(g.pool as never), 'pool', [], 3);
      if (diffs.includes('books')) first.books = deepDiff((orig.books as never[]).map((b) => bookView(b)), g.books.map((b) => bookView(b as never)), 'books', [], 3);
    }
    bad.push({ k: t.k, side: diffs, first, envelope: { cpu: c.envelope, gpu: h.envelope } });
  }
  await ref.release();
  identical += ok;
  refusedBoth += both;
  mismatches += bad.length;
  runs.push({ options: name, n: tasks.length, identical: ok, refusedBoth: both, mismatches: bad.length, first: bad.slice(0, 5), cpuMs, gpuMs });
  console.log(`${label} ${name}: ${ok}/${tasks.length} identical (${both} refused by both), ${bad.length} mismatches; CPU ${cpuMs} ms, GPU ${gpuMs} ms`);
}

// ----- determinism: other batch sizes, reversed order, other host-worker counts, a restarted server -----
const determinism: Record<string, unknown>[] = [];

if (flag('determinism')) {
  const tasks = tasksOf(optionNames[0]!);
  const want = tasks.map((t) => recordHashes.get(t.k) ?? null);
  const check = async (what: string, ts: PoolTask[], w: number, size: number) => {
    const res = await gpuRun(ts, w, size);
    const got = new Map(ts.map((t, i) => [t.k, res[i]!.status === 0 ? canonHash(res[i]!.record) : null]));
    const same = tasks.filter((t, i) => got.get(t.k) === want[i]).length;

    determinism.push({ what, n: tasks.length, identical: same });
    console.log(`determinism ${what}: ${same}/${tasks.length}`);
    mismatches += tasks.length - same;
  };
  const rng = new Rng(deriveSeed('gpu-phase14', 'pool-parity-shuffle', label));
  const shuffled = [...tasks];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);

    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  await check('batch 7, serial', tasks, 0, 7);
  await check('batch 64, 3 host workers, reversed', [...tasks].reverse(), 3, 64);
  await check('one batch, 1 host worker, shuffled', shuffled, 1, 8192);
  await server.close();
  server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
  info = await server.info();
  await server.load(ds.file);
  await check('restarted server, 12 host workers', tasks, 12, 8192);
}

for (const p of pipes.values()) await p.close();
await server.close();
await ref.close();

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 D1-pool parity run',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  head: execFileSync('git', ['rev-parse', 'HEAD']).toString().trim(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex'), compat: info.compatDigest },
  device: info.uuid,
  door: { label, spec, sessions: door.sessions, symbols: door.symbols, dataset: ds.sha256, dataSha256: ds.dataSha256 },
  topology: { id: topologyId(topology), books: ids, tieOrder: topology.tieOrder, tie, bookOrder: books },
  subjects: { mode, capMode, cdMode, n: nSubjects, from, label: opt('label', 'A') },
  detail,
  risk,
  hostWorkers,
  batch,
  runs,
  determinism,
  coverage: cov,
  totals: { identical, refusedBoth, mismatches, evaluations: identical + mismatches, uniqueCandidates: uniqueCandidates.size },
  wallSeconds: Math.round((Date.now() - t0) / 1000),
  pass: mismatches === 0 && cov.cap.violations === 0 && cov.cooldown.violations === 0
});
const passed = mismatches === 0 && cov.cap.violations === 0 && cov.cooldown.violations === 0;

console.log(`${passed ? 'PASS' : 'FAIL'} ${label}: ${identical} identical (${refusedBoth} refused by both), ${mismatches} mismatches, cap violations ${cov.cap.violations}, cooldown violations ${cov.cooldown.violations} (refused ${cov.cooldown.refused}, armed ${cov.cooldown.armed})`);
process.exit(passed ? 0 : 1);
