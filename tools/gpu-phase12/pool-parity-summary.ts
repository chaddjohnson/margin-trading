// gpu-phase12 (PROTOCOL.md gate PA): the SUMMARY of the D1-only pool parity campaign (the pool-parity.ts runs of
// chains/parity.sh in results/parity/final) with the predeclared coverage checks. POOL-SUMMARY.json — per run: door,
// topology (book order, tie order), mode, option sets, evaluations, unique candidates, identical / refused by both /
// mismatches, determinism; totals; the coverage tables (by size, book slot, emergency family, option set, door kind)
// and the checks:
//   evaluations ≥ 100,000 and unique seeded candidates ≥ 100,000, zero mismatches;
//   every size 1–5; every book slot of the five-book pools funded and with funded AND virtual emergency exits;
//   every family (NONE, STAB, REC, AND, OR) with exits, every restricting family with activations, releases and refusals;
//   three or more books deciding at one instant; several virtual emergencies in one session; restrictions open at the
//   door's end; slot, blackout and funding-start refusals; book orders door / reverse / rotate and tie orders default /
//   reverse / rotate; every pool option set; synthetic, sparse, boundary and real doors D19, D21, D23, D24 with sizes 3–5;
//   determinism runs present and identical; one binary.
//   node --no-maglev --experimental-transform-types tools/gpu-phase12/pool-parity-summary.ts [<dir>]
import fs from 'node:fs';
import path from 'node:path';
import { resultsDir, writeJson } from '../../src/gpu-phase12/context.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

type Run = {
  kind: string;
  binary: { sha256: string };
  runtime: { maglev: string };
  door: { label: string; spec: { kind: string; n?: number; sparse?: boolean; name?: string }; symbols: string[] };
  topology: { books: string[]; tie: string; bookOrder: string };
  subjects: { mode: string };
  runs: { options: string; n: number; identical: number; refusedBoth: number; mismatches: number }[];
  determinism: { what: string; n: number; identical: number }[];
  totals: { identical: number; refusedBoth: number; mismatches: number; evaluations: number; uniqueCandidates: number };
  coverage: {
    perSlot: { id: string; lots: number; emergencyExitsFunded: number; emergencyExitsVirtual: number; decisions: number }[];
    refusals: Record<string, number>;
    sameInstantGroups: { two: number; threePlus: number; maxBooks: number };
    sameSessionVirtualEmergencies: number;
    emergency: Record<string, Record<string, number>>;
    openRestrictionsAtEnd: number;
    restrictedWhileOtherFunded: number;
    exitReasons: Record<string, number>;
  };
  pass: boolean;
};
const dir = process.argv[2] ?? path.join(resultsDir, 'parity', 'final');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'SUMMARY.json' && f !== 'POOL-SUMMARY.json');
const runs = files
  .map((f) => ({ f, r: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Run }))
  .filter((x) => x.r.kind === 'gpu-phase12 D1-pool parity run');
const T = { evaluations: 0, unique: 0, identical: 0, refusedBoth: 0, mismatches: 0, determinism: 0, determinismIdentical: 0 };
const bySize: Record<number, { evaluations: number; runs: number }> = {};
const slots5 = new Map<number, { lots: number; funded: number; virtual: number; decisions: number }>();
const families: Record<string, Record<string, number>> = {};
const refusals: Record<string, number> = {};
const exitReasons: Record<string, number> = {};
const options = new Set<string>();
const bookOrders = new Set<string>();
const ties = new Set<string>();
const doorKinds = new Set<string>();
const realDoors = new Set<string>();
const binaries = new Set<string>();
let threePlus = 0;
let sameSessionEm = 0;
let openAtEnd = 0;
let restrictedCompeting = 0;
let notDisabled = 0;

for (const { r } of runs) {
  const n = r.topology.books.length;

  T.evaluations += r.totals.evaluations;
  T.unique += r.totals.uniqueCandidates;
  T.identical += r.totals.identical;
  T.refusedBoth += r.totals.refusedBoth;
  T.mismatches += r.totals.mismatches;
  for (const d of r.determinism) {
    T.determinism += d.n;
    T.determinismIdentical += d.identical;
  }
  (bySize[n] ??= { evaluations: 0, runs: 0 }).evaluations += r.totals.evaluations;
  bySize[n]!.runs++;
  if (n === 5)
    r.coverage.perSlot.forEach((s, j) => {
      const x = slots5.get(j) ?? { lots: 0, funded: 0, virtual: 0, decisions: 0 };

      x.lots += s.lots;
      x.funded += s.emergencyExitsFunded;
      x.virtual += s.emergencyExitsVirtual;
      x.decisions += s.decisions;
      slots5.set(j, x);
    });
  for (const [f, c] of Object.entries(r.coverage.emergency)) for (const [k, v] of Object.entries(c)) ((families[f] ??= {})[k] = (families[f]![k] ?? 0) + v);
  for (const [k, v] of Object.entries(r.coverage.refusals)) refusals[k] = (refusals[k] ?? 0) + v;
  for (const [k, v] of Object.entries(r.coverage.exitReasons)) exitReasons[k] = (exitReasons[k] ?? 0) + v;
  for (const x of r.runs) options.add(x.options);
  bookOrders.add(r.topology.bookOrder);
  ties.add(r.topology.tie);
  doorKinds.add(r.door.spec.kind + (r.door.spec.sparse ? '-sparse' : ''));
  if (r.door.spec.kind === 'pool-market' && n >= 3) realDoors.add(r.door.spec.name!);
  binaries.add(r.binary.sha256);
  threePlus += r.coverage.sameInstantGroups.threePlus;
  sameSessionEm += r.coverage.sameSessionVirtualEmergencies;
  openAtEnd += r.coverage.openRestrictionsAtEnd;
  restrictedCompeting += r.coverage.restrictedWhileOtherFunded;
  if (r.runtime.maglev !== 'disabled') notDisabled++;
}

const FAMILIES = ['NONE', 'STAB', 'REC', 'AND', 'OR'];
const OPTIONS = ['base', 'cost0', 'cost10', 'cost20', 'rate14', 'slip25', 'nextopen', 'native', 'fund', 'blackout', 'periods', 'enabled', 'whole', 'all'];
const checks: Record<string, boolean> = {
  'evaluations >= 100,000': T.evaluations >= 100_000,
  'unique seeded candidates >= 100,000': T.unique >= 100_000,
  'zero mismatches': T.mismatches === 0 && runs.every((x) => x.r.pass),
  'determinism runs present and identical': T.determinism > 0 && T.determinismIdentical === T.determinism,
  'every size 1-5': [1, 2, 3, 4, 5].every((k) => (bySize[k]?.evaluations ?? 0) > 0),
  'every five-book slot funded, with funded and virtual emergency exits': [0, 1, 2, 3, 4].every((j) => (slots5.get(j)?.lots ?? 0) > 0 && (slots5.get(j)?.funded ?? 0) > 0 && (slots5.get(j)?.virtual ?? 0) > 0),
  'every family with exits': FAMILIES.every((f) => (families[f]?.exits ?? 0) > 0),
  'every restricting family with activations, releases and refused sessions': FAMILIES.filter((f) => f !== 'NONE').every((f) => (families[f]?.activations ?? 0) > 0 && (families[f]?.releases ?? 0) > 0 && (families[f]?.refusedSessions ?? 0) > 0),
  'NONE never restricts': (families.NONE?.activations ?? 0) === 0 && (families.NONE?.refusedMinutes ?? 0) === 0,
  'gap exits, entry-session exits, ties and competing sessions observed': Object.values(families).reduce((a, f) => a + (f.gapExits ?? 0), 0) > 0 && Object.values(families).reduce((a, f) => a + (f.entrySession ?? 0), 0) > 0 && Object.values(families).reduce((a, f) => a + (f.ties ?? 0), 0) > 0 && Object.values(families).reduce((a, f) => a + (f.competing ?? 0), 0) > 0,
  'three or more books deciding at one instant': threePlus > 0,
  'several virtual emergencies in one session': sameSessionEm > 0,
  'restrictions open at the door end': openAtEnd > 0,
  'a restricted book while another book is funded': restrictedCompeting > 0,
  'slot, blackout and funding-start refusals': (refusals['slot occupied'] ?? 0) > 0 && (refusals.blackout ?? 0) > 0 && (refusals['before the funding start'] ?? 0) > 0,
  'book orders door / reverse / rotate': ['door', 'reverse', 'rotate'].every((x) => bookOrders.has(x)),
  'tie orders default / reverse / rotate': ['default', 'reverse', 'rotate'].every((x) => ties.has(x)),
  'every pool option set': OPTIONS.every((o) => options.has(o)),
  'synthetic, sparse, boundary and real doors': ['pool-fixture', 'pool-fixture-sparse', 'pool-boundary', 'pool-market'].every((k) => doorKinds.has(k)),
  'real doors D19, D21, D23, D24 with sizes 3-5': ['D19', 'D21', 'D23', 'D24'].every((d) => realDoors.has(d)),
  'every exit reason class (trailing, protective, emergency, maximum hold, buffer; gaps)': ['trailing stop', 'trailing stop gap', 'protective stop', 'protective stop gap', 'emergency stop', 'emergency stop gap', 'maximum hold', 'buffered intraday loss'].every((k) => (exitReasons[k] ?? 0) > 0),
  'one binary': binaries.size === 1,
  'every run under --no-maglev': notDisabled === 0
};
const pass = runs.length > 0 && Object.values(checks).every(Boolean);

writeJson(path.join(dir, 'POOL-SUMMARY.json'), {
  kind: 'gpu-phase12 D1-pool parity campaign summary (PA)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  runs: runs.length,
  binaries: [...binaries],
  totals: T,
  bySize,
  fiveBookSlots: Object.fromEntries(slots5),
  families,
  refusals,
  exitReasons,
  options: [...options].sort(),
  bookOrders: [...bookOrders],
  ties: [...ties],
  doorKinds: [...doorKinds],
  realDoors: [...realDoors],
  events: { threePlus, sameSessionEm, openAtEnd, restrictedCompeting },
  perRun: runs.map(({ f, r }) => ({ run: f.replace(/\.json$/, ''), door: r.door.label, books: r.topology.books.length, mode: r.subjects.mode, bookOrder: r.topology.bookOrder, tie: r.topology.tie, ...r.totals, determinism: r.determinism.length })),
  checks,
  pass
});
console.log(JSON.stringify({ runs: runs.length, totals: T, failing: Object.entries(checks).filter(([, v]) => !v).map(([k]) => k), pass }));
process.exitCode = pass ? 0 : 2;
