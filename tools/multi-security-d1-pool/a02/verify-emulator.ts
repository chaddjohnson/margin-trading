// MSD1-A02 S5 — verification of the TIMING-ONLY allocation emulator (src/multi-security-d1-pool-a02/analysis.ts
// emulateFirstEligible on A01's standalone traces) against the CPU reference allocator (src/d1-pools runPoolN through
// runPoolCandidate, detail mode for the funding log) on the PREDECLARED set (assignment02/PROTOCOL.md §5): every pair of
// primaries with the lexical tie order, and the first k symbols of the lexical order for k = 2…5 with the lexical and the
// reversed tie order. NON-OFFICIAL (GPU_POLICY_PURPOSE=diagnostic), D24 only, every pool ≤ 5 books (admitPool).
// Compared: the ordered funding decisions (book, trade, granted/refused, occupant) and the funded lots' (book, trade).
// NOTHING ELSE of the pooled replay is read or written: no pooled net, drawdown or profit leaves this process.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/verify-emulator.ts
import fs from 'node:fs';
import path from 'node:path';
import { runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { candidateId } from '../../../src/d1-pools/config.ts';
import { topologyId } from '../../../src/d1-pools/topology.ts';
import type { SymDoor } from '../../../src/vg-d1-growth-joint/data.ts';
import { emulateFirstEligible, traceFromCsv, type Trace } from '../../../src/multi-security-d1-pool-a02/analysis.ts';
import { UNIVERSE, admitPool, subsets } from '../../../src/multi-security-d1-pool-a02/pools.ts';
import { type Sym, a02Results, frozenCandidates, openDoorA02, poolCandidateOf, poolDoorFrom, requireDiagnostic, researchDir, tickerSymDoor, writeJson } from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/verify-emulator.ts');

const cal = JSON.parse(fs.readFileSync(path.join(a02Results, 'baseline', 'calendar.json'), 'utf8')) as { dates: string[]; closeTime: number[] };
const prim = new Map(frozenCandidates().filter((f) => f.role === 'P').map((f) => [f.symbol as string, f]));
const traces = new Map<string, Trace>(
  [...prim.keys()].map((s) => [s, traceFromCsv(fs.readFileSync(path.join(researchDir, 'trades', `${s}-P.csv`), 'utf8'), fs.readFileSync(path.join(researchDir, 'signals', `${s}-P.csv`), 'utf8'), cal)])
);
const parts = new Map<string, SymDoor>();
let anyDoor: Awaited<ReturnType<typeof openDoorA02>> | null = null;

for (const s of UNIVERSE) {
  const d = await openDoorA02(s as Sym, 'D24', 'S5 emulator verification (CPU reference allocator funding log only; predeclared pools ≤ 5 books)');

  parts.set(s, tickerSymDoor(s as Sym, d));
  anyDoor = d;
}

const lexical = [...UNIVERSE];
const cases: { symbols: string[]; tie: string[]; why: string }[] = [
  ...subsets(2).map((s) => ({ symbols: s, tie: s, why: 'pair of primaries, lexical tie order' })),
  ...[3, 4, 5].map((k) => ({ symbols: lexical.slice(0, k), tie: lexical.slice(0, k), why: `first ${k} of the lexical order, lexical tie order` })),
  ...[2, 3, 4, 5].map((k) => ({ symbols: lexical.slice(0, k), tie: lexical.slice(0, k).reverse(), why: `first ${k} of the lexical order, reversed tie order` }))
];
const results: unknown[] = [];

for (const c of cases) {
  const topo = admitPool({ symbols: c.symbols, tieOrder: c.tie }); // refuses > 5 books before anything runs
  const syms = topo.books.map((b) => b.symbol);
  const pdoor = poolDoorFrom(`MSD1-A02:${syms.join('+')}:D24`, syms.map((s) => parts.get(s)!), anyDoor!);
  const cand = poolCandidateOf(syms.map((s) => prim.get(s)!), c.tie);
  const x = runPoolCandidate(pdoor, cand, {}, true, false, { cache: false });
  const ref = x.result.funding.map((f) => `${f.book.slice(3)}#${f.trade}:${f.outcome}:${f.outcome === 'refused' ? ((f as unknown as { occupantBook: string | null }).occupantBook ?? '').slice(3) : ''}`);
  const emu = emulateFirstEligible(syms.map((s) => traces.get(s)!), c.tie).map((g) => `${g.sym}#${g.trade}:${g.outcome}:${g.occupant ?? ''}`);
  const refLots = x.result.lots.map((l) => `${l.book.slice(3)}#${l.trade.id}`);
  const emuLots = emulateFirstEligible(syms.map((s) => traces.get(s)!), c.tie)
    .filter((g) => g.outcome === 'granted')
    .map((g) => `${g.sym}#${g.trade}`);
  const firstDiff = ref.findIndex((r, i) => r !== emu[i]);
  const equal = ref.length === emu.length && firstDiff < 0 && JSON.stringify(refLots) === JSON.stringify(emuLots);

  results.push({
    symbols: syms,
    tieOrder: c.tie,
    why: c.why,
    topologyId: topologyId(topo),
    candidateId: candidateId(cand),
    decisions: ref.length,
    refused: ref.filter((r) => r.includes(':refused:')).length,
    equal,
    firstDifference: firstDiff < 0 ? null : { index: firstDiff, reference: ref[firstDiff], emulator: emu[firstDiff] ?? null }
  });
  console.log(`${syms.join('+')} tie ${c.tie.join('>')}: ${equal ? 'EQUAL' : 'DIFFERS'} (${ref.length} decisions)`);
}

writeJson(path.join(a02Results, 'complementarity', 'emulator-verification.json'), {
  kind: 'MSD1-A02 emulator verification: timing-only allocation emulator vs the CPU reference allocator funding log (NON-OFFICIAL)',
  finished: new Date().toISOString(),
  purpose: process.env.GPU_POLICY_PURPOSE,
  compared: 'ordered funding decisions (book, trade, outcome, occupant) and funded lot identities; no pooled P&L, drawdown or profit is read or written',
  cases: results.length,
  equal: results.filter((r) => (r as { equal: boolean }).equal).length,
  results
});
console.log('DONE');
