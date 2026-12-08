// gpu-phase14 (PROTOCOL.md gate PA): the SUMMARY of the D1-only pool parity campaign (the pool-parity.ts runs of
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
// GPU Phase 14 (gate CDA): COOLDOWN-SUMMARY.json over the runs with --cooldown other than off (the post-cap reentry
// cooldown) with its predeclared checks (≥ 100,000 unique cooled candidates, zero mismatches, zero window violations on
// the GPU's own funding logs, record counters = funding log, every size and five-book slot armed and refusing, binding and
// occupied refusals, several refusals in one window, the expiry open, earlier-precedence reasons inside a window, windows
// past the door end, emergency books, other books granted inside a window, virtual cap exits never arming, the A04D grid,
// every cooldown mode, option set, door kind, real door, size, book and tie order).
//   node --no-maglev --experimental-transform-types tools/gpu-phase14/pool-parity-summary.ts [<dir>]
import fs from 'node:fs';
import path from 'node:path';
import { resultsDir, writeJson } from '../../src/gpu-phase14/context.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';

type Run = {
  kind: string;
  binary: { sha256: string };
  runtime: { maglev: string };
  door: { label: string; spec: { kind: string; n?: number; sparse?: boolean; name?: string }; symbols: string[] };
  topology: { books: string[]; tie: string; bookOrder: string };
  subjects: { mode: string; capMode?: string; cdMode?: string };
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
    cap?: {
      subjects: number;
      books: number;
      perSlot: { id: string; exitsVirtual: number; exitsFunded: number }[];
      bySize: Record<string, number>;
      ageOffset: Record<string, number>;
      preempted: Record<string, number>;
      violations: number;
      profitable: number;
      losing: number;
      zeroNet: number;
      reentry: { within1: number; within5: number; within10: number; never: number };
      sameInstantDecisions: number;
      sameInstantRefused: number;
      sameInstantVirtualDecisions?: number;
      sameInstantVirtualGranted?: number;
      withEmergency: number;
      byHoldMode: Record<string, number>;
      days: Record<string, number>;
    };
    cooldown?: {
      subjects: number;
      books: number;
      sessions: Record<string, number>;
      perSlot: { id: string; armed: number; refused: number }[];
      bySize: Record<string, number>;
      armed: number;
      refused: number;
      refusedLog: number;
      bindingRefusals: number;
      occupiedRefusals: number;
      windowsWithRefusals: number;
      multiRefusalWindows: number;
      sameSessionRefusals: number;
      expiryOpenDecisions: number;
      expiryOpenGranted: number;
      otherReasonInWindow: Record<string, number>;
      windowsPastEnd: number;
      withEmergency: number;
      otherBookGrantedInWindow: number;
      virtualCapExitsOfCooled: number;
      violations: number;
      counterMismatches: number;
    };
  };
  detail?: boolean;
  pass: boolean;
};
const dir = process.argv[2] ?? path.join(resultsDir, 'parity', 'final');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !['SUMMARY.json', 'POOL-SUMMARY.json', 'CAP-SUMMARY.json', 'COOLDOWN-SUMMARY.json'].includes(f));
const runs = files
  .map((f) => ({ f, r: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Run }))
  .filter((x) => x.r.kind === 'gpu-phase14 D1-pool parity run');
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
const pass0 = runs.length > 0 && Object.values(checks).every(Boolean);

// ----- GPU Phase 13 (gate CA): the unconditional maximum hold, over the runs with --cap other than off -----
const capRuns = runs.filter((x) => (x.r.subjects.capMode ?? 'off') !== 'off');
const C = { evaluations: 0, unique: 0, mismatches: 0, determinism: 0, determinismIdentical: 0, cappedSubjects: 0, cappedBooks: 0, violations: 0, profitable: 0, losing: 0, zeroNet: 0, sameInstantDecisions: 0, sameInstantRefused: 0, sameInstantVirtualDecisions: 0, sameInstantVirtualGranted: 0, withEmergency: 0 };
const cAdd = (m: Record<string, number>, k: string, v: number) => (m[k] = (m[k] ?? 0) + v);
const cBySize: Record<string, number> = {};
const cSlots5 = new Map<number, { virtual: number; funded: number }>();
const cOffsets: Record<string, number> = {};
const cPreempted: Record<string, number> = {};
const cHold: Record<string, number> = {};
const cDays: Record<string, number> = {};
const cReentry: Record<string, number> = {};
const cModes = new Set<string>();
const cOptions = new Set<string>();
const cDoorKinds = new Set<string>();
const cRealDoors = new Set<string>();
const cBookOrders = new Set<string>();
const cTies = new Set<string>();

for (const { r } of capRuns) {
  const c = r.coverage.cap!;
  const n = r.topology.books.length;

  C.evaluations += r.totals.evaluations;
  C.unique += r.totals.uniqueCandidates;
  C.mismatches += r.totals.mismatches;
  for (const d of r.determinism) {
    C.determinism += d.n;
    C.determinismIdentical += d.identical;
  }
  C.cappedSubjects += c.subjects;
  C.cappedBooks += c.books;
  C.violations += c.violations;
  C.profitable += c.profitable;
  C.losing += c.losing;
  C.zeroNet += c.zeroNet;
  C.sameInstantDecisions += c.sameInstantDecisions;
  C.sameInstantRefused += c.sameInstantRefused;
  C.sameInstantVirtualDecisions += c.sameInstantVirtualDecisions ?? 0;
  C.sameInstantVirtualGranted += c.sameInstantVirtualGranted ?? 0;
  C.withEmergency += c.withEmergency;
  for (const [k, v] of Object.entries(c.bySize)) cAdd(cBySize, k, v);
  if (n === 5)
    c.perSlot.forEach((x, j) => {
      const y = cSlots5.get(j) ?? { virtual: 0, funded: 0 };

      y.virtual += x.exitsVirtual;
      y.funded += x.exitsFunded;
      cSlots5.set(j, y);
    });
  for (const [k, v] of Object.entries(c.ageOffset)) cAdd(cOffsets, k, v);
  for (const [k, v] of Object.entries(c.preempted)) cAdd(cPreempted, k, v);
  for (const [k, v] of Object.entries(c.byHoldMode)) cAdd(cHold, k, v);
  for (const [k, v] of Object.entries(c.days)) cAdd(cDays, k, v);
  for (const [k, v] of Object.entries(c.reentry)) cAdd(cReentry, k, v);
  cModes.add(r.subjects.capMode!);
  for (const x of r.runs) cOptions.add(x.options);
  cDoorKinds.add(r.door.spec.kind + (r.door.spec.sparse ? '-sparse' : ''));
  if (r.door.spec.kind === 'pool-market') cRealDoors.add(`${r.door.spec.name}:${n}`);
  cBookOrders.add(r.topology.bookOrder);
  cTies.add(r.topology.tie);
}

const capChecks: Record<string, boolean> = {
  'capped evaluations >= 100,000': C.evaluations >= 100_000,
  'unique capped candidates >= 100,000': C.unique >= 100_000,
  'zero mismatches and zero cap invariant violations (GPU outputs)': C.mismatches === 0 && C.violations === 0 && capRuns.every((x) => x.r.pass),
  'determinism with caps present and identical': C.determinism > 0 && C.determinismIdentical === C.determinism,
  'cap exits at every size 1-5': [1, 2, 3, 4, 5].every((k) => (cBySize[String(k)] ?? 0) > 0),
  'every five-book slot with funded and virtual cap exits': [0, 1, 2, 3, 4].every((j) => (cSlots5.get(j)?.funded ?? 0) > 0 && (cSlots5.get(j)?.virtual ?? 0) > 0),
  'day N itself and a weekend/holiday shift (age offsets 0 and >= 1)': (cOffsets['0'] ?? 0) > 0 && Object.entries(cOffsets).some(([k, v]) => Number(k) >= 1 && v > 0),
  'every at-open precedence class kept its label at a due session': ['trailing stop gap', 'protective stop gap', 'emergency stop gap', 'maximum hold', 'buffered intraday loss'].every((k) => (cPreempted[k] ?? 0) > 0),
  'profitable and losing cap exits': C.profitable > 0 && C.losing > 0,
  'cap exits under the legacy, disabled and adaptive holds': ['legacy', 'disabled', 'adaptive'].every((k) => (cHold[k] ?? 0) > 0),
  'cap exits of books with an emergency policy': C.withEmergency > 0,
  'rapid re-entries (within one session) and later ones after cap exits': (cReentry.within1 ?? 0) > 0 && (cReentry.within5 ?? 0) + (cReentry.within10 ?? 0) > 0,
  // amendment A1: the check covers decisions at a FUNDED cap exit's instant (the capped lot holds the slot); decisions at
  // a VIRTUAL cap exit's instant are reported apart (informational: the capped book held no slot)
  'decisions at a funded cap exit instant, all refused (decisions precede same-instant exits)': C.sameInstantDecisions > 0 && C.sameInstantRefused === C.sameInstantDecisions,
  'every A04 grid value used as a cap': [5, 10, 15, 20, 30, 45, 60, 90, 120, 180].every((d) => (cDays[String(d)] ?? 0) > 0),
  'cap modes mixed, all, first, common, single': ['mixed', 'all', 'first', 'common', 'single'].every((m) => cModes.has(m)),
  'every pool option set with caps': OPTIONS.every((o) => cOptions.has(o)),
  'synthetic, sparse, boundary and real doors with caps': ['pool-fixture', 'pool-fixture-sparse', 'pool-boundary', 'pool-market'].every((k) => cDoorKinds.has(k)),
  'real doors D19, D21, D23, D24 with caps': ['D19', 'D21', 'D23', 'D24'].every((d) => [...cRealDoors].some((x) => x.startsWith(`${d}:`))),
  'real-door caps at sizes 1-5': [1, 2, 3, 4, 5].every((k) => [...cRealDoors].some((x) => x.endsWith(`:${k}`))),
  'book orders door / reverse / rotate and tie orders default / reverse / rotate with caps': ['door', 'reverse', 'rotate'].every((x) => cBookOrders.has(x)) && ['default', 'reverse', 'rotate'].every((x) => cTies.has(x))
};
const capPass = capRuns.length > 0 && Object.values(capChecks).every(Boolean);

writeJson(path.join(dir, 'CAP-SUMMARY.json'), {
  kind: 'gpu-phase14 unconditional-maximum-hold parity summary (CA)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  runs: capRuns.length,
  binaries: [...new Set(capRuns.map((x) => x.r.binary.sha256))],
  totals: C,
  bySize: cBySize,
  fiveBookSlots: Object.fromEntries(cSlots5),
  ageOffsets: cOffsets,
  preempted: cPreempted,
  byHoldMode: cHold,
  days: cDays,
  reentry: cReentry,
  modes: [...cModes].sort(),
  options: [...cOptions].sort(),
  doorKinds: [...cDoorKinds],
  realDoors: [...cRealDoors].sort(),
  checks: capChecks,
  pass: capPass
});
console.log(JSON.stringify({ cap: { runs: capRuns.length, totals: C, failing: Object.entries(capChecks).filter(([, v]) => !v).map(([k]) => k), pass: capPass } }));

// ----- GPU Phase 14 (gate CDA): the post-cap reentry cooldown, over the runs with --cooldown other than off -----
const cdRuns = runs.filter((x) => (x.r.subjects.cdMode ?? 'off') !== 'off');
const D = { evaluations: 0, unique: 0, mismatches: 0, determinism: 0, determinismIdentical: 0, cooledSubjects: 0, cooledBooks: 0, armed: 0, refused: 0, refusedLog: 0, refusedOnDetailRuns: 0, binding: 0, occupied: 0, windowsWithRefusals: 0, multiRefusalWindows: 0, sameSessionRefusals: 0, expiryOpenDecisions: 0, expiryOpenGranted: 0, windowsPastEnd: 0, withEmergency: 0, otherBookGrantedInWindow: 0, virtualCapExitsOfCooled: 0, violations: 0, capViolations: 0, counterMismatches: 0 };
const dBySize: Record<string, number> = {};
const dSlots5 = new Map<number, { armed: number; refused: number }>();
const dSessions: Record<string, number> = {};
const dOther: Record<string, number> = {};
const dModes = new Set<string>();
const dOptions = new Set<string>();
const dDoorKinds = new Set<string>();
const dRealDoors = new Set<string>();
const dBookOrders = new Set<string>();
const dTies = new Set<string>();

for (const { r } of cdRuns) {
  const c = r.coverage.cooldown!;
  const n = r.topology.books.length;

  D.evaluations += r.totals.evaluations;
  D.unique += r.totals.uniqueCandidates;
  D.mismatches += r.totals.mismatches;
  for (const d of r.determinism) {
    D.determinism += d.n;
    D.determinismIdentical += d.identical;
  }
  D.cooledSubjects += c.subjects;
  D.cooledBooks += c.books;
  D.armed += c.armed;
  D.refused += c.refused;
  D.refusedLog += c.refusedLog;
  if (r.detail) D.refusedOnDetailRuns += c.refused;
  D.binding += c.bindingRefusals;
  D.occupied += c.occupiedRefusals;
  D.windowsWithRefusals += c.windowsWithRefusals;
  D.multiRefusalWindows += c.multiRefusalWindows;
  D.sameSessionRefusals += c.sameSessionRefusals;
  D.expiryOpenDecisions += c.expiryOpenDecisions;
  D.expiryOpenGranted += c.expiryOpenGranted;
  D.windowsPastEnd += c.windowsPastEnd;
  D.withEmergency += c.withEmergency;
  D.otherBookGrantedInWindow += c.otherBookGrantedInWindow;
  D.virtualCapExitsOfCooled += c.virtualCapExitsOfCooled;
  D.violations += c.violations;
  D.capViolations += r.coverage.cap?.violations ?? 0;
  D.counterMismatches += c.counterMismatches;
  for (const [k, v] of Object.entries(c.bySize)) cAdd(dBySize, k, v);
  for (const [k, v] of Object.entries(c.sessions)) cAdd(dSessions, k, v);
  for (const [k, v] of Object.entries(c.otherReasonInWindow)) cAdd(dOther, k, v);
  if (n === 5)
    c.perSlot.forEach((x, j) => {
      const y = dSlots5.get(j) ?? { armed: 0, refused: 0 };

      y.armed += x.armed;
      y.refused += x.refused;
      dSlots5.set(j, y);
    });
  dModes.add(r.subjects.cdMode!);
  for (const x of r.runs) dOptions.add(x.options);
  dDoorKinds.add(r.door.spec.kind + (r.door.spec.sparse ? '-sparse' : ''));
  if (r.door.spec.kind === 'pool-market') dRealDoors.add(`${r.door.spec.name}:${n}`);
  dBookOrders.add(r.topology.bookOrder);
  dTies.add(r.topology.tie);
}

const cdChecks: Record<string, boolean> = {
  'cooled evaluations >= 100,000': D.evaluations >= 100_000,
  'unique cooled candidates >= 100,000': D.unique >= 100_000,
  'zero mismatches, zero cooldown window violations and zero cap invariant violations (GPU outputs)': D.mismatches === 0 && D.violations === 0 && D.capViolations === 0 && cdRuns.every((x) => x.r.pass),
  'record counters = the detail funding logs (every detail run)': D.counterMismatches === 0 && D.refusedLog === D.refusedOnDetailRuns && D.refusedLog > 0,
  'determinism with cooldowns present and identical': D.determinism > 0 && D.determinismIdentical === D.determinism,
  'cooldown refusals at every size 1-5': [1, 2, 3, 4, 5].every((k) => (dBySize[String(k)] ?? 0) > 0),
  'every five-book slot armed and refusing': [0, 1, 2, 3, 4].every((j) => (dSlots5.get(j)?.armed ?? 0) > 0 && (dSlots5.get(j)?.refused ?? 0) > 0),
  'binding refusals (slot free) and refusals while another lot or order held the slot': D.binding > 0 && D.occupied > 0,
  'several refusals inside one window (none queued)': D.multiRefusalWindows > 0,
  'decisions at the expiry open S + N, some granted': D.expiryOpenDecisions > 0 && D.expiryOpenGranted > 0,
  // (a window needs a FUNDED cap exit, so no decision inside one can precede the funding start: the blackout is the
  // earlier-precedence reason that can occur inside a window)
  'an earlier-precedence reason inside a window (blackout)': (dOther.blackout ?? 0) > 0,
  "windows reaching past the door's end": D.windowsPastEnd > 0,
  'cooldown refusals of books with an emergency policy': D.withEmergency > 0,
  "another book granted inside a cooled book's window (other books unaffected)": D.otherBookGrantedInWindow > 0,
  'virtual-only cap exits of cooled books (never armed)': D.virtualCapExitsOfCooled > 0,
  'every A04D grid value (1, 2, 3, 5, 10) and longer cooldowns (> 40 sessions)': [1, 2, 3, 5, 10].every((d) => (dSessions[String(d)] ?? 0) > 0) && Object.keys(dSessions).some((k) => Number(k) > 40),
  'cooldown modes mixed, all, first, common, single': ['mixed', 'all', 'first', 'common', 'single'].every((m) => dModes.has(m)),
  'every pool option set with cooldowns': OPTIONS.every((o) => dOptions.has(o)),
  'synthetic, sparse, boundary and real doors with cooldowns': ['pool-fixture', 'pool-fixture-sparse', 'pool-boundary', 'pool-market'].every((k) => dDoorKinds.has(k)),
  'real doors D19, D21, D23, D24 with cooldowns': ['D19', 'D21', 'D23', 'D24'].every((d) => [...dRealDoors].some((x) => x.startsWith(`${d}:`))),
  'real-door cooldowns at sizes 1-5': [1, 2, 3, 4, 5].every((k) => [...dRealDoors].some((x) => x.endsWith(`:${k}`))),
  'book orders door / reverse / rotate and tie orders default / reverse / rotate with cooldowns': ['door', 'reverse', 'rotate'].every((x) => dBookOrders.has(x)) && ['default', 'reverse', 'rotate'].every((x) => dTies.has(x))
};
const cdPass = cdRuns.length > 0 && Object.values(cdChecks).every(Boolean);

writeJson(path.join(dir, 'COOLDOWN-SUMMARY.json'), {
  kind: 'gpu-phase14 post-cap reentry cooldown parity summary (CDA)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  runs: cdRuns.length,
  binaries: [...new Set(cdRuns.map((x) => x.r.binary.sha256))],
  totals: D,
  bySize: dBySize,
  fiveBookSlots: Object.fromEntries(dSlots5),
  sessions: dSessions,
  otherReasonInWindow: dOther,
  modes: [...dModes].sort(),
  options: [...dOptions].sort(),
  doorKinds: [...dDoorKinds],
  realDoors: [...dRealDoors].sort(),
  checks: cdChecks,
  pass: cdPass
});
console.log(JSON.stringify({ cooldown: { runs: cdRuns.length, totals: D, failing: Object.entries(cdChecks).filter(([, v]) => !v).map(([k]) => k), pass: cdPass } }));
const pass = pass0 && capPass && cdPass;

writeJson(path.join(dir, 'POOL-SUMMARY.json'), {
  kind: 'gpu-phase14 D1-pool parity campaign summary (PA)',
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
