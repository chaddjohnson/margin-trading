// MSD1-A02 S8 (assignment02/PROTOCOL.md §8) — the DRAFT assignment 03 candidate manifest: no evaluation, no GPU, no
// official session. For each of the 112 pools (2–5 of the seven symbols; admitPool refuses anything else): the Phase 12
// topology (canonical lexical book order, baseline lexical tie order) and its topologyId; the D24 pool door identity
// (poolDoorPin over the verified A01 D24 prefixes, and the PinnedDoorSpec for openPinnedPoolDoor); the frozen-primary,
// emergency-OFF fixed domain (poolDomainHash, candidateId, gene count, reachable gate features); every role assignment's
// candidate identity (9,072, de-duplication checked); and the 2^k fixed-policy emergency activation masks (policy
// { AND, 975, 1, 100 } on the masked books only) for the LATER emergency ablation design. One five-book door is also opened
// through openPinnedPoolDoor to prove the manifest's door identity equals the API's.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/manifest.ts
import fs from 'node:fs';
import path from 'node:path';
import { type PinnedDoorSpec, openPinnedPoolDoor, poolDoorOf, poolDoorPin } from '../../../src/d1-pools/door.ts';
import { candidateId, poolSupportErrors } from '../../../src/d1-pools/config.ts';
import { decodePoolGenes, fixedPoolDomain, poolDomainCount, poolDomainHash, poolGenes } from '../../../src/d1-pools/genome.ts';
import { topologyId } from '../../../src/d1-pools/topology.ts';
import { d1PoolDomain } from '../../../src/gpu-backend/domain.ts';
import { featureNames } from '../../../src/gpu-backend/layout.ts';
import { readPins, splitsLedgerFile } from '../../../src/multi-security-d1-pool/doors.ts';
import type { SymDoor } from '../../../src/vg-d1-growth-joint/data.ts';
import { UNIVERSE, admitPool, candidateCounts, categoryOf, enumeratePools, excludedSubsets, roleAssignments, standaloneReferences } from '../../../src/multi-security-d1-pool-a02/pools.ts';
import { type Frozen, type Sym, a02Cache, a02Dir, frozenCandidates, openDoorA02, poolCandidateOf, rel, requireDiagnostic, repoRoot, sha256FileOf, tickerSymDoor, writeCsv, writeJson } from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/manifest.ts');

const OUT = path.join(a02Dir, 'amendment');
const DOOR_NAME = 'MSD1-D24';
const FIRST = '2016-01-04';
const LAST = '2024-12-31';
const CAP_UTC = '2025-01-01T05:00:00Z';
const POLICY = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const; // N/emergency's approved policy (fixed)
const pins = readPins();
const frozen = frozenCandidates();
const cand = (s: string, role: string) => frozen.find((f) => f.symbol === s && f.role === role) as Frozen;
const parts = new Map<string, SymDoor>();

for (const s of UNIVERSE) parts.set(s, tickerSymDoor(s as Sym, await openDoorA02(s as Sym, 'D24', 'S8 manifest: pool door identities (no evaluation)')));

const specOf = (symbols: string[], cacheDir: string): PinnedDoorSpec => ({
  name: DOOR_NAME,
  first: FIRST,
  last: LAST,
  capUtc: CAP_UTC,
  symbols: symbols.map((s) => {
    const p = pins.symbols[s as Sym];

    return { symbol: s, file: p.canonical.file, bytes: p.doors.D24.bytes, sha256: p.doors.D24.sha256, lastRowUtc: p.doors.D24.lastRowUtc, sessions: p.doors.D24.sessions, splits: p.splits };
  }),
  splitsLedger: { file: rel(splitsLedgerFile), sha256: pins.splitsLedger.sha256 },
  cacheDir
});

// ----- the door identity proof: openPinnedPoolDoor on one five-book pool equals the manifest's construction -----
const proofSyms = ['COPX', 'DE', 'DIS', 'GDX', 'ITB'];
const proofDoor = await openPinnedPoolDoor(specOf(proofSyms, path.join(a02Cache, 'pool-doors')), repoRoot);
const builtDoor = poolDoorOf(DOOR_NAME, proofSyms.map((s) => parts.get(s)!), FIRST, LAST);
const arraysEqual = proofSyms.every((s) => {
  const a = proofDoor.sym[s]!.ds;
  const b = builtDoor.sym[s]!.ds;

  return a.sessionCount === b.sessionCount && a.barCount === b.barCount && (['bTime', 'bOpen', 'bHigh', 'bLow', 'bClose', 'sTime', 'sCloseTime', 'sClose'] as const).every((k) => a[k].every((v, i) => Object.is(v, b[k][i])));
});
const doorProof = { symbols: proofSyms, pinViaApi: poolDoorPin(proofDoor), pinViaManifest: poolDoorPin(builtDoor), equalPins: poolDoorPin(proofDoor) === poolDoorPin(builtDoor), equalArrays: arraysEqual, sessions: proofDoor.sessions };

if (!doorProof.equalPins || !doorProof.equalArrays) throw new Error(`door identity proof failed: ${JSON.stringify(doorProof)}`);

// ----- the 112 pools -----
const pools = enumeratePools();
const ids = new Set<string>();
const rows: Record<string, unknown>[] = [];
const maskRows: Record<string, unknown>[] = [];
const featureSets = new Set<string>();
let roleCandidates = 0;

for (const p of pools) {
  const topo = admitPool({ symbols: p.symbols, tieOrder: p.tieOrder });
  const door = poolDoorOf(DOOR_NAME, p.symbols.map((s) => parts.get(s)!), FIRST, LAST);
  const primary = poolCandidateOf(p.symbols.map((s) => cand(s, 'P')), p.tieOrder);
  const dom = fixedPoolDomain(primary, null);
  const genes = poolGenes(dom).length;
  const decoded = decodePoolGenes(dom, []);
  const feats = featureNames(d1PoolDomain(dom, { risk: true }).features).join(' ');

  featureSets.add(feats);
  if (candidateId(decoded) !== candidateId(primary)) throw new Error(`${p.key}: the fixed domain does not decode to its candidate`);

  // every role assignment (P/A1/A2 per member): identities and de-duplication
  const roleIds = roleAssignments(p.symbols).map((ra) => candidateId(poolCandidateOf(p.symbols.map((s) => cand(s, ra[s]!)), p.tieOrder)));

  for (const id of roleIds) ids.add(id);
  roleCandidates += roleIds.length;

  // emergency activation masks: 2^k fixed-policy domains (the empty mask = OFF = the row above)
  for (let m = 0; m < 1 << p.size; m++) {
    const on = p.symbols.filter((_, i) => m & (1 << i));
    const emDom = on.length ? { version: 1 as const, books: Object.fromEntries(on.map((s) => [`D1:${s}`, { mode: 'fixed' as const, policy: { ...POLICY } }])) } : null;
    const d = fixedPoolDomain(primary, emDom as never);
    const c = decodePoolGenes(d, []);

    maskRows.push({
      pool: p.key,
      size: p.size,
      mask: on.length ? on.join('+') : 'OFF',
      books_on: on.length,
      genes: poolGenes(d).length,
      domain_candidates: poolDomainCount(d),
      domain_hash: poolDomainHash(d),
      candidate_id: candidateId(c),
      supported_fractional: poolSupportErrors(c, {}).length === 0 ? 1 : 0,
      refused_whole_shares: on.length ? (poolSupportErrors(c, { wholeShares: true }).length > 0 ? 1 : 0) : ''
    });
  }

  rows.push({
    index: p.index,
    pool: p.key,
    size: p.size,
    category: categoryOf(p.symbols),
    book_order: topo.books.map((b) => b.id).join(' '),
    tie_order: topo.tieOrder.join(' '),
    topology_id: topologyId(topo),
    door_name: DOOR_NAME,
    door_pin: poolDoorPin(door),
    primary_candidate_id: candidateId(primary),
    primary_domain_hash: poolDomainHash(dom),
    primary_domain_genes: genes,
    primary_domain_candidates: poolDomainCount(dom),
    primary_supported: poolSupportErrors(primary, {}).length === 0 ? 1 : 0,
    role_candidates: roleIds.length,
    role_candidates_distinct: new Set(roleIds).size,
    gate_features: feats,
    members: p.symbols.map((s) => `${s}:${cand(s, 'P').id}`).join(' ')
  });
}

const counts = candidateCounts();
const maskTotal = maskRows.length;

writeCsv(path.join(OUT, 'A03-pools.csv'), rows);
writeCsv(path.join(OUT, 'A03-emergency-masks.csv'), maskRows);
writeJson(path.join(OUT, 'A03-candidate-manifest.json'), {
  kind: 'MSD1 assignment 03 DRAFT candidate manifest (prepared in assignment 02; NOT adopted, NOT authorized; no evaluation was run)',
  status: 'DRAFT — requires the user’s authorization and the amendment’s adoption before any official gate opens',
  generated: new Date().toISOString(),
  universe: UNIVERSE,
  hardCap: { maxBooks: 5, minScreenBooks: 2, rule: 'brief §0: at most five distinct securities/books per pool for every topology, screen, optimization, ablation, benchmark, validation and production candidate' },
  excludedSubsets: excludedSubsets().map((s) => s.join('+')),
  standaloneReferences: standaloneReferences(),
  ordering: { books: 'canonical lexical (COPX < DE < DIS < GDX < ITB < IYT < VGT)', tieOrderBaseline: 'lexical (neutral; no VGT/GDX treatment); tie-order sensitivity is a separate, later, predeclared arm' },
  counts: {
    pools: pools.length,
    bySize: Object.fromEntries([2, 3, 4, 5].map((k) => [k, pools.filter((p) => p.size === k).length])),
    byCategory: Object.fromEntries(['neither', 'VGT only', 'GDX only', 'both'].map((c) => [c, pools.filter((p) => p.category === c).length])),
    primaryOnlyCandidates: counts.primaryOnly,
    allRoleCandidates: counts.allRoles,
    allRoleCandidatesComputed: roleCandidates,
    distinctCandidateIdentities: ids.size,
    emergencyMaskDomains: maskTotal,
    note: 'configurations (candidates) are not optimizer evaluations or parity subjects; every frozen role is a distinct phenotype (A01: distinct funded-lot ledgers), so no canonical-ID de-duplication removed a candidate'
  },
  door: {
    name: DOOR_NAME,
    window: `${FIRST} → ${LAST} (D24; development only)`,
    perSymbol: Object.fromEntries(UNIVERSE.map((s) => [s, { file: pins.symbols[s as Sym].canonical.file, bytes: pins.symbols[s as Sym].doors.D24.bytes, sha256: pins.symbols[s as Sym].doors.D24.sha256, lastRowUtc: pins.symbols[s as Sym].doors.D24.lastRowUtc, sessions: pins.symbols[s as Sym].doors.D24.sessions, splits: pins.symbols[s as Sym].splits }])),
    splitsLedger: { file: rel(splitsLedgerFile), sha256: pins.splitsLedger.sha256 },
    doorPinsFile: { file: 'research/multi-security-d1-pool/data/DOOR_PINS.json', sha256: sha256FileOf(path.join(repoRoot, 'research/multi-security-d1-pool/data/DOOR_PINS.json')) },
    identityProof: doorProof,
    calendar: 'identical session dates, session open/close times across the seven symbols (assignment02/results/baseline/baseline.json calendarCheck); never aligned or mutated'
  },
  emergencyAblation: { policy: POLICY, masks: 'per pool all 2^k activation masks (k ≤ 5 → ≤ 32), each a FIXED domain (0 genes, 1 candidate): the API expresses the binary-only ablation by enumeration without widening the searchable domain', wholeShares: 'refused with any policy (Phase 11/12 limitation); MSD1 uses fractional shares (A01 sizing), so unaffected' },
  gateFeatureSets: [...featureSets],
  files: { pools: 'A03-pools.csv', masks: 'A03-emergency-masks.csv' }
});
console.log(`DONE: ${pools.length} pools, ${roleCandidates} role candidates (${ids.size} distinct), ${maskTotal} mask domains; door proof ${doorProof.equalPins && doorProof.equalArrays}`);
fs.rmSync(path.join(a02Cache, 'pool-doors'), { recursive: true, force: true });
