// gpu-phase12: the ACCEPTANCE GENERATOR for the D1-only shared-capital pools of up to five books (PROTOCOL.md §6;
// docs/gpu/PARITY_CHECKLIST.md §2 — a FULL cycle: the CUDA sources changed (gb.h protocol v6, the shared d1Book and
// poolCore, the D1-pool kernels, the v3 dataset); the CPU closure changed (src/d1-emergency/config.ts: an explicit book
// list, legacy outputs unchanged) and gained src/d1-emergency/domain.ts and the generic pool modules src/d1-pools/; the
// host group changed (batch, client, compat, dataset, encode, hostDoor, hostPipeline, hostWorker, layout, pool,
// toolchain); the enforcement group changed (official, acceptance, domain, lab, entrypoints and their registry); adapted
// from tools/gpu-phase11/accept.ts).
//
// FRESH evidence on this study's final binary research/gpu-phase12/build/gb12 for BOTH execution paths: the LEGACY
// topology (Phase 11's gates re-run: B1, D1, A1 >= 100,000 genomes + >= 40,000 with emergency policies, A2, R1–R4, A3,
// A4, A4-EM, Q1, Q2, EM1, EM2, A5, A6, E3, E4, P2, E7–E10) and the D1-ONLY POOL path (PA the pool parity campaign:
// >= 100,000 seeded pool candidates of sizes 1–5, every slot and family, real D19–D24 doors; PB the pool one-ulp census;
// PD the pool dataset identity; PO the overlap of the two paths at sizes 1–2; PM the pool mini-optimization: CPU = GPU,
// serial = parallel host path, stopped and killed + resumed, two pool jobs at once, the fixed-policy domain; Q3 its
// qualification parity; the pool cases of A5, A6, E3, E4 and P2). A10 (the atomic dataset export) is FRESH, not carried:
// dataset.ts changed (the v3 export) — its evidence is the dataset tests of P5 (v2 and v3, child-process races and kills).
// CARRIED: Phase 6's job-isolation campaign (E2, the job module unchanged).
// It writes config/gpu-backend/acceptance.json in schema 2 — ACCEPTED only if every gate passed — with the EXPLICIT pool
// capability (maximum five books; sizes 1–5; emergency off / fixed / search per book) and names the superseded Phase 11
// record (sha256 475b224d...).
//   node --no-maglev --experimental-transform-types tools/gpu-phase12/accept.ts [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { compatManifest, policySources } from '../../src/gpu-backend/compat.ts';
import {
  ACCEPTANCE_SCHEMA,
  ENFORCEMENT_EXTRAS,
  acceptanceFile,
  checkAcceptance,
  headCommit,
  uncommittedPinnedFiles,
  type AcceptanceRecord
} from '../../src/gpu-backend/acceptance.ts';
import { riskEnvelopePilotDomain, assignment3Domain, withEmergencyDomain } from '../../src/gpu-backend/domain.ts';
import { fullSearchDomain } from '../../src/d1-emergency/domain.ts';
import { DEFAULT_HOST_WORKERS } from '../../src/gpu-backend/hostPipeline.ts';
import { DATASET_VERSION_POOL, PROTOCOL_VERSION, SUPPORTED, featureNames } from '../../src/gpu-backend/layout.ts';
import { d1PoolDomain } from '../../src/gpu-backend/domain.ts';
import { canonicalPoolDomain } from '../../src/d1-pools/genome.ts';
import { TOPOLOGY_VERSION, topologyOf } from '../../src/d1-pools/topology.ts';
import { POOL_CANDIDATE_VERSION } from '../../src/d1-pools/config.ts';
import { incumbents } from '../../src/vg-l0-full-joint/nl0.ts';
import { repoRoot, serverBinary } from '../../src/gpu-backend/toolchain.ts';
import { smiUuid } from '../../src/gpu-backend/official.ts';
import { ENGINE_FLAG, engineRuntime } from '../../src/gpu-backend/runtime.ts';

const dry = process.argv.includes('--dry-run');
const study = 'research/gpu-phase12';
const generator = 'tools/gpu-phase12/accept.ts';
const R = (p: string) => path.join(repoRoot, study, 'results', p);
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const read = <T>(f: string): T | null => (fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as T) : null);
const binarySha = fs.existsSync(serverBinary) ? sha(serverBinary) : 'missing';
const final16 = binarySha.slice(0, 16);
const evidence: AcceptanceRecord['evidence'] = [];
const blockers: string[] = [];
const gate = (name: string, file: string | null, pass: boolean, why: string) => {
  if (file && fs.existsSync(file)) evidence.push({ name, path: path.relative(repoRoot, file), sha256: sha(file), pass });
  else if (file) blockers.push(`${name}: evidence ${path.relative(repoRoot, file)} missing`);
  if (!pass) blockers.push(`${name}: ${why}`);
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${pass ? '' : ` — ${why}`}`);
};
const m = compatManifest();
const policy = policySources([...ENFORCEMENT_EXTRAS, generator]);

// ----- the superseded record (Phase 11's, in force at baseline; a copy kept in this study before it is replaced) -----
const supersededFile = R('superseded/acceptance-gpu-phase11.json');

if (!fs.existsSync(supersededFile)) {
  const cur = read<AcceptanceRecord>(acceptanceFile);

  if (cur?.study !== 'research/gpu-phase11') throw new Error(`the record in force is not Phase 11's (${cur?.study})`);
  fs.mkdirSync(path.dirname(supersededFile), { recursive: true });
  fs.copyFileSync(acceptanceFile, supersededFile);
}
const prev = read<AcceptanceRecord>(supersededFile)!;
const PREV_SHA = '475b224da49399129254dd68f7296e1d37ac4321d749c3786b598ac3b69b43c3';

gate('S0 the superseded record is the accepted Phase 11 record (out-of-repository sha256)', null, sha(supersededFile) === PREV_SHA && prev.status === 'ACCEPTED', sha(supersededFile).slice(0, 16));

// ----- S1 the change is exactly the declared one -----
const DECLARED = {
  cudaChanged: [
    'src/gpu-backend/cuda/gb.h',
    'src/gpu-backend/cuda/gb_common.cuh',
    'src/gpu-backend/cuda/gb_d1.cuh',
    'src/gpu-backend/cuda/gb_pool.cuh',
    'src/gpu-backend/cuda/gb_server.cu'
  ],
  cpuChanged: ['src/d1-emergency/config.ts'],
  cpuAdded: [
    'src/d1-emergency/domain.ts',
    'src/d1-pools/config.ts',
    'src/d1-pools/door.ts',
    'src/d1-pools/evaluate.ts',
    'src/d1-pools/genome.ts',
    'src/d1-pools/pool.ts',
    'src/d1-pools/topology.ts'
  ],
  hostChanged: [
    'src/gpu-backend/batch.ts',
    'src/gpu-backend/client.ts',
    'src/gpu-backend/compat.ts',
    'src/gpu-backend/dataset.ts',
    'src/gpu-backend/encode.ts',
    'src/gpu-backend/hostDoor.ts',
    'src/gpu-backend/hostPipeline.ts',
    'src/gpu-backend/hostWorker.ts',
    'src/gpu-backend/layout.ts',
    'src/gpu-backend/pool.ts',
    'src/gpu-backend/toolchain.ts'
  ]
};
{
  const pinOf = (g: { files: { path: string; sha256: string }[] }) => new Map(g.files.map((f) => [f.path, f.sha256]));
  const delta = (now: { files: { path: string; sha256: string }[] }, was: Map<string, string>) => ({
    changed: now.files.filter((f) => was.has(f.path) && was.get(f.path) !== f.sha256).map((f) => f.path).sort(),
    added: now.files.filter((f) => !was.has(f.path)).map((f) => f.path).sort(),
    removed: [...was.keys()].filter((p) => !now.files.some((f) => f.path === p)).sort()
  });
  const cpu = delta(m.cpu, pinOf(prev.compat.cpu));
  const cuda = delta(m.cuda, pinOf(prev.compat.cuda));
  const host = delta(m.host, pinOf(prev.compat.host));
  const same = (a: string[], b: string[]) => JSON.stringify(a) === JSON.stringify([...b].sort());
  // the sealed emergency study files stay byte-identical (their bytes = the sealed study commit d6d4a7cc's), and the
  // legacy allocator src/vg-d1-growth-joint/pool.ts is unchanged (Strategy Lab's portfolio closure)
  const sealedSame = ['book.ts', 'level.ts', 'policy.ts'].every(
    (f) =>
      spawnSync('git', ['diff', '--quiet', 'd6d4a7cc157fa620191b82fc241619a22021c29f', 'HEAD', '--', `src/d1-gdx-emergency-protection/${f}`], { cwd: repoRoot }).status === 0
  );
  const legacyPoolSame = pinOf(prev.compat.cpu).get('src/vg-d1-growth-joint/pool.ts') === sha(path.join(repoRoot, 'src/vg-d1-growth-joint/pool.ts'));

  gate(
    'S1 the evaluation change is exactly the declared one (CUDA: gb.h, gb_common.cuh, gb_d1.cuh, gb_pool.cuh, gb_server.cu; CPU closure: d1-emergency/config.ts changed, d1-emergency/domain.ts and src/d1-pools added, the sealed emergency study files and the legacy runPool unchanged; host: batch, client, compat, dataset, encode, hostDoor, hostPipeline, hostWorker, layout, pool, toolchain)',
    null,
    same(cuda.changed, DECLARED.cudaChanged) && cuda.added.length === 0 && cuda.removed.length === 0 &&
      same(cpu.changed, DECLARED.cpuChanged) && same(cpu.added, DECLARED.cpuAdded) && cpu.removed.length === 0 && sealedSame && legacyPoolSame &&
      same(host.changed, DECLARED.hostChanged) && host.added.length === 0 && host.removed.length === 0,
    `cuda ${JSON.stringify(cuda)}, cpu ${JSON.stringify(cpu)}, sealed study files unchanged ${sealedSame}, legacy runPool unchanged ${legacyPoolSame}, host ${JSON.stringify(host)}`
  );
}

// ----- carried evidence (each with the unchanged-file condition that keeps it valid) -----
{
  const prevPins = new Map([...prev.compat.cpu.files, ...prev.compat.cuda.files, ...prev.compat.host.files, ...prev.policy.files].map((f) => [f.path, f.sha256]));
  const unchanged = (files: string[]) => files.every((f) => fs.existsSync(path.join(repoRoot, f)) && prevPins.get(f) === sha(path.join(repoRoot, f)));
  // NOT carried: Phase 5's A10 (dataset.ts changed: the v3 export) — fresh in P5 (the dataset tests, v2 and v3)
  const groups: { re: RegExp; files: string[]; why: string }[] = [
    { re: /\] E2 job isolation/, files: ['src/gpu-jobs/jobs.ts', 'src/gpu-jobs/lock.ts', 'src/gpu-jobs/cli.ts'], why: 'the job module unchanged' }
  ];
  let n = 0;

  for (const g of groups) {
    const cond = unchanged(g.files);

    for (const e of prev.evidence.filter((x) => g.re.test(x.name))) {
      const f = path.join(repoRoot, e.path);
      const ok = e.pass && cond && fs.existsSync(f) && sha(f) === e.sha256;
      const name = e.name.replace('[carried from research/gpu-phase6 via gpu-phase7 and gpu-phase9]', '[carried from research/gpu-phase6 via gpu-phase7, gpu-phase9 and gpu-phase11]');

      n++;
      gate(name, f, ok, ok ? '' : `${e.path} changed or missing, or ${g.why} does not hold`);
    }
  }
  gate('S2 the carried set: Phase 6 E2 (1 entry, the job module unchanged); A10 is not carried (dataset.ts changed) and is fresh in P5', null, n === 1, `${n} entries`);
}

// ----- A0 the engine runtime of this study's evidence -----
{
  const bad: string[] = [];
  let n = 0;
  const check = (f: string) => {
    const r = read<{ runtime?: { maglev: string } }>(f);

    n++;
    if (r?.runtime?.maglev !== 'disabled') bad.push(path.relative(R(''), f));
  };
  const pdir = R('parity/final');

  for (const x of fs.existsSync(pdir) ? fs.readdirSync(pdir).filter((x) => x.endsWith('.json') && x !== 'SUMMARY.json' && x !== 'POOL-SUMMARY.json') : []) check(path.join(pdir, x));
  for (const j of fs.existsSync(R('jobs')) ? fs.readdirSync(R('jobs')).filter((j) => /^(a3|a2|mini|emmini|pm)-/.test(j)) : [])
    if (fs.existsSync(R(`jobs/${j}/profile.json`))) check(R(`jobs/${j}/profile.json`));
  for (const f of ['parity/finalists.json', 'policy/negative-final.json', 'qualify/mini-risk.json', 'qualify/emmini.json', 'qualify/poolmini.json', 'risk-parity/edge-D21.json', 'risk-parity/edge-D24.json', 'risk-parity/finalists-D24.json', 'risk-parity/random-D19.json', 'risk-parity/em-random-D19.json', 'risk-parity/em-finalists-D24.json', 'anchors/anchors.json', 'boundary/census.json', 'boundary/pool-census.json', 'pool-dataset-identity.json', 'overlap/overlap-D19.json', 'overlap/overlap-D24.json', 'throughput/legacy.json', 'throughput/pool.json']) check(R(f));
  gate(`A0 engine runtime: every parity run (legacy and pool), job, the finalists, the risk parity, Q1–Q3, the anchors, the censuses, PD, PO, the throughput and the negative suite ran under ${ENGINE_FLAG}; this generator too`, null, n >= 190 && bad.length === 0 && engineRuntime().maglev === 'disabled', `${n} records; not disabled: ${bad.slice(0, 6).join(', ') || 'none'}`);
}

// ----- B1 the final binary -----
{
  const f = R('final-binary.json');
  const s = read<{ binary: { sha256: string }; compat: { digest: string }; reproducible: boolean; testBinaries: { dev: string; perturbed: string; stale: string }; kernels: { phase11Binary: { sha256: string }; differFromPhase11: boolean; resources: { gb12: Record<string, { local: number }> } } }>(f);

  gate(
    'B1 final binary gb12 (reproducible; built from this tree; its test builds; the device code differs from the accepted gb11 by design: the CUDA sources changed; no kernel uses local memory)',
    f,
    !!s && s.binary.sha256 === binarySha && s.compat.digest === m.digest && s.reproducible && s.testBinaries.dev === binarySha && s.testBinaries.perturbed !== binarySha && s.testBinaries.stale !== binarySha && s.kernels.phase11Binary.sha256 === prev.binary.sha256 && s.kernels.differFromPhase11 && Object.values(s.kernels.resources.gb12).every((r) => r.local === 0),
    s ? `binary ${s.binary.sha256.slice(0, 12)} vs server ${binarySha.slice(0, 12)}, digest ${s.compat.digest.slice(0, 12)} vs ${m.digest.slice(0, 12)}, reproducible ${s.reproducible}` : 'missing'
  );
}

// ----- D1 the GPU input: every real-data door's exported dataset = GPU Phase 9's (= Phase 7's) (tools/gpu-phase12/dataset-identity.ts) -----
{
  const f = R('dataset-identity.json');
  const s = read<{ pass: boolean; binarySha256: string; compared: number; identical: number; doors: string[]; emergencyRuns: { compared: number; identical: number } }>(f);

  gate(
    'D1 GPU dataset identity: every real-data door of the parity campaign (D19-D24, FULL, the regime windows and episodes), with and without emergency policies, exports byte for byte the dataset GPU Phase 9 (= Phase 7) accepted',
    f,
    !!s && s.pass && s.binarySha256 === binarySha && s.compared === 38 && s.identical === s.compared && s.emergencyRuns.compared >= 30 && s.emergencyRuns.identical === s.emergencyRuns.compared && ['D19', 'D21', 'D23', 'D24', 'FULL'].every((d) => s.doors.includes(d)),
    s ? `${s.identical}/${s.compared} runs, emergency ${s.emergencyRuns.identical}/${s.emergencyRuns.compared}, doors ${s.doors.join(',')}` : 'missing'
  );
}

// ----- A1 the parity campaign; A2 the sealed finalists -----
{
  const f = R('parity/final/SUMMARY.json');
  const s = read<{ pass: boolean; checks: Record<string, boolean>; build: { binaries: string[] }; totals: { subjects: number; mismatches: number; randomGenomes: number; emergency: { subjects: number } } }>(f);

  gate(
    'A1 parity campaign through the final host path: Phase 9’s runs without policies (every door and option set, >= 100,000 seeded random genomes, fixtures, determinism) and >= 40,000 subjects with per-D1-book emergency policies (every family, both books, every counter, every door, window and option set except whole shares, the fixtures and the one-ulp boundary doors, determinism); zero mismatches',
    f,
    !!s && s.pass && Object.values(s.checks).every(Boolean) && s.build.binaries.length === 1 && s.build.binaries[0] === binarySha && s.totals.mismatches === 0 && s.totals.randomGenomes >= 100_000 && s.totals.emergency.subjects >= 40_000,
    s ? `subjects ${s.totals.subjects}, mismatches ${s.totals.mismatches}, emergency ${JSON.stringify(s.totals.emergency).slice(0, 160)}, failing checks ${Object.entries(s.checks).filter(([, v]) => !v).map(([k]) => k).join(',') || 'none'}` : 'missing'
  );
  const g = R('parity/finalists.json');
  const t = read<{ pass: boolean; binarySha256: string; runtime?: { maglev: string }; runs: { door: string; tasks: number; identical: number; sealedChecked: number; sealedEqual: number }[] }>(g);

  gate('A2 Assignment 3 sealed finalists on D24: CPU reference (no Maglev) = GPU = sealed C24 figures', g, !!t && t.pass && t.binarySha256 === binarySha && t.runs.length >= 1 && t.runs.every((r) => r.identical === r.tasks && r.sealedChecked > 0 && r.sealedEqual === r.sealedChecked), t ? JSON.stringify(t.runs.map((r) => [r.door, r.identical, r.tasks, r.sealedEqual, r.sealedChecked])) : 'missing');
}

// ----- PA the D1-only pool parity campaign; PB the pool one-ulp census; PD the pool dataset identity; PO the overlap -----
{
  const f = R('parity/final/POOL-SUMMARY.json');
  const s = read<{ pass: boolean; checks: Record<string, boolean>; binaries: string[]; totals: { evaluations: number; unique: number; mismatches: number } }>(f);

  gate(
    'PA D1-only pool parity campaign through the final host path: >= 100,000 seeded pool candidates (unique) of sizes 1–5 on synthetic (dense, sparse), one-ulp boundary and real pinned D19–D24 doors; every five-book slot funded with funded and virtual emergency exits; every family; three-book same-instant decisions, same-session virtual emergencies, open restrictions; slot, blackout and funding-start refusals; book and tie orders off the door order; every pool option set; determinism; zero mismatches',
    f,
    !!s && s.pass && Object.values(s.checks).every(Boolean) && s.binaries.length === 1 && s.binaries[0] === binarySha && s.totals.mismatches === 0 && s.totals.unique >= 100_000,
    s ? `evaluations ${s.totals.evaluations}, unique ${s.totals.unique}, mismatches ${s.totals.mismatches}, failing ${Object.entries(s.checks).filter(([, v]) => !v).map(([k]) => k).join(',') || 'none'}` : 'missing'
  );
  const b = R('boundary/pool-census.json');
  const c = read<{ pass: boolean; sizes: number[]; totals: { exactLevelFills: number; aboveHeld: number; aboveTriggeredByTarget: number; bad: number }; perBookSlot: Record<string, number> }>(b);

  gate('PB one-ulp boundary census of the pool doors (sizes 3–5, every book slot): lows at / one ulp below L_e trigger as the inclusive rule requires with exact-level fills; one ulp above never triggers', b, !!c && c.pass && c.totals.bad === 0 && c.totals.aboveTriggeredByTarget === 0 && c.totals.exactLevelFills >= 100 && c.totals.aboveHeld >= 50 && [3, 4, 5].every((k) => c.sizes.includes(k)) && Object.keys(c.perBookSlot).length === 12, c ? JSON.stringify(c.totals) : 'missing');
  const d = R('pool-dataset-identity.json');
  const x = read<{ pass: boolean; rows: { door: string; pass: boolean }[] }>(d);

  gate('PD pool dataset identity: the pool door of GDX and VGT on D19, D21, D23, D24 holds Priority 3’s arrays, bars, calendar and data pins, and its v3 export carries the v2 per-symbol payload byte for byte', d, !!x && x.pass && x.rows.length === 4 && x.rows.every((r) => r.pass), x ? JSON.stringify(x.rows.map((r) => [r.door, r.pass])) : 'missing');
  for (const door of ['D19', 'D24']) {
    const o = R(`overlap/overlap-${door}.json`);
    const y = read<{ pass: boolean; total: number; mismatches: number; binary: { sha256: string } }>(o);

    gate(`PO overlap of the two execution paths on ${door} (sizes 1–2: GDX, VGT, GDX+VGT; emergency OFF / mixed / both; base and next-open + slippage): pool GPU = legacy GPU = CPU (books, pooled replay, records)`, o, !!y && y.pass && y.mismatches === 0 && y.total >= 540 && y.binary.sha256 === binarySha, y ? `${y.total - y.mismatches}/${y.total}` : 'missing');
  }
}

// ----- R1–R3 the risk-envelope delivery parity through the EvalLab (records, envelopes, qualification, rankings) -----
for (const [name, min, edge] of [
  ['edge-D21', 2000, true],
  ['edge-D24', 2000, true],
  ['finalists-D24', 48, false],
  ['random-D19', 1000, false],
  ['em-random-D19', 800, false],
  ['em-finalists-D24', 48, false]
] as const) {
  const f = R(`risk-parity/${name}.json`);
  const x = read<{
    pass: boolean;
    build: { binarySha256: string };
    subjects: { total: number };
    r1: { compared: number; differing: number };
    r2: { differing: number; archive: { compared: number; differing: number } };
    r3: { differing: number; rankings: Record<string, { sameQualifiedOrder: boolean; sameConstrainedOrder: boolean }> };
    emergency?: string;
    emergencyItems?: number;
  }>(f);
  const em = name.startsWith('em-');
  const ok =
    !!x &&
    (em ? x.emergency !== 'off' && (x.emergencyItems ?? 0) >= min : (x.emergency ?? 'off') === 'off') &&
    x.pass &&
    x.build.binarySha256 === binarySha &&
    x.subjects.total >= (edge ? min / 2 : min) &&
    x.r1.differing === 0 &&
    x.r2.differing === 0 &&
    x.r2.archive.differing === 0 &&
    (!edge || x.r2.archive.compared >= 1000) &&
    x.r3.differing === 0 &&
    Object.values(x.r3.rankings).every((r) => r.sameQualifiedOrder && r.sameConstrainedOrder);

  gate(
    `${em ? 'R4' : 'R1–R3'} risk-delivery parity ${name}${em ? ' with per-D1-book emergency policies' : ''}: delivered values GPU = CPU, records unchanged by the request${edge ? ' and = Assignment 3’s archived records' : ''}, both policies' decisions and rankings identical`,
    f,
    ok,
    x ? JSON.stringify({ n: x.subjects.total, r1: x.r1.differing, r2: x.r2.differing, archive: x.r2.archive, r3: x.r3.differing }) : 'missing'
  );
}

// ----- A3 sealed optimizer replays (plain, and with the envelope requested: the control-arm invariance) -----
for (const [name, file, strip] of [
  ['A3 Assignment 3 C19 broad1 search replay = sealed record (final binary, host path)', 'compare/a3-plain-vs-sealed.json', false],
  ['A3 Assignment 3 C19 broad1 search replay WITH the risk envelope requested = sealed record (envelopes stripped; every decision identical)', 'compare/a3-risk-vs-sealed.json', true],
  ['A3 Assignment 2 C19 base search replay = sealed record (Growth fixed; final binary, host path)', 'compare/a2-plain-vs-sealed.json', false]
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; replay: { backend: string } }>(f);

  gate(name, f, !!s && s.identical && s.replay.backend.includes(final16) && (strip ? (s.envelopesStripped ?? 0) > 0 : s.envelopesStripped === null), s ? `identical ${s.identical}, stripped ${s.envelopesStripped}, backend ${s.replay.backend}` : 'missing');
}

// ----- A4 the fixed-seed mini-optimization -----
for (const [name, file, strip] of [
  ['A4 mini-optimization CPU = GPU (final binary, host path)', 'compare/mini-gpu-vs-cpu.json', false],
  ['A4 mini-optimization host workers 1 = 8', 'compare/mini-w1-vs-w8.json', false],
  ['A4 mini-optimization serial path (host workers 0) = 8', 'compare/mini-w0-vs-w8.json', false],
  ['A4 mini-optimization stopped (exit 75) + resumed = uninterrupted', 'compare/mini-stopped-resumed-vs-ref.json', false],
  ['A4 mini-optimization SIGKILLed + resumed = uninterrupted', 'compare/mini-killed-resumed-vs-ref.json', false],
  ['A4 mini-optimization with the risk envelope requested: CPU = GPU (every record and envelope)', 'compare/mini-risk-gpu-vs-cpu.json', false],
  ['A4 mini-optimization with the risk envelope requested = without it (every decision; envelopes stripped)', 'compare/mini-risk-vs-plain.json', true],
  ['A4 two jobs at once on one GPU (plain + risk): the plain job = its isolated reference', 'compare/mini-concurrent-plain-vs-ref.json', false],
  ['A4 two jobs at once on one GPU (plain + risk): the risk job = its isolated reference', 'compare/mini-concurrent-risk-vs-ref.json', false]
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; a: { backend: string }; b: { backend: string } }>(f);
  const gpuSide = `${s?.a.backend ?? ''} ${s?.b.backend ?? ''}`;

  gate(name, f, !!s && s.identical && gpuSide.includes(final16) && (strip ? (s.envelopesStripped ?? 0) > 0 : s.envelopesStripped === null), s ? `identical ${s.identical}, stripped ${s.envelopesStripped}, backends ${gpuSide}` : 'missing');
}
// ----- A4-EM the fixed-seed emergency mini-optimization (tools/gpu-phase12/emmini.ts) -----
for (const [name, file] of [
  ['A4-EM emergency mini-optimization CPU = GPU (canonical genes, sampling, crossover, mutation, ranking with stable ties, neighbourhoods)', 'compare/emmini-gpu-vs-cpu.json'],
  ['A4-EM emergency mini-optimization serial path (host workers 0) = 8', 'compare/emmini-w0-vs-w8.json'],
  ['A4-EM emergency mini-optimization stopped (exit 75) + resumed = uninterrupted', 'compare/emmini-stopped-resumed-vs-ref.json'],
  ['A4-EM emergency mini-optimization SIGKILLed + resumed = uninterrupted', 'compare/emmini-killed-resumed-vs-ref.json'],
  ['A4-EM emergency mini-optimization with the FIXED adopted policy: CPU = GPU (its whole search space: N/original + the 6 seeded bases)', 'compare/emmini-fixed-gpu-vs-cpu.json']
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; a: { backend: string }; b: { backend: string }; archivedEvaluations: { a: number } }>(f);
  const gpuSide = `${s?.a.backend ?? ''} ${s?.b.backend ?? ''}`;

  // Amendment A3: the mixed-domain arms need >= 40 archived evaluations; the FIXED arm searches only `base`, whose space
  // has exactly 7 points (N/original + the job's default 6 seeded bases): it must evaluate all of them
  const enough = file.includes('emmini-fixed') ? s?.archivedEvaluations.a === 7 : (s?.archivedEvaluations.a ?? 0) >= 40;

  gate(name, f, !!s && s.identical && gpuSide.includes(final16) && s.envelopesStripped === null && enough, s ? `identical ${s.identical}, evaluations ${s.archivedEvaluations.a}, backends ${gpuSide}` : 'missing');
}
// ----- PM the fixed-seed D1-pool mini-optimization (tools/gpu-phase12/poolmini.ts, five books, real D19) -----
for (const [name, file, min] of [
  ['PM pool mini-optimization CPU = GPU (five books: searchable, narrowed and fixed phenotypes; emergency off / fixed / search per book; ranking with stable ties; neighbourhoods)', 'compare/pm-gpu-vs-cpu.json', 300],
  ['PM pool mini-optimization serial path (host workers 0) = 8', 'compare/pm-w0-vs-w8.json', 300],
  ['PM pool mini-optimization stopped (exit 75) + resumed = uninterrupted', 'compare/pm-stopped-resumed-vs-ref.json', 300],
  ['PM pool mini-optimization SIGKILLed + resumed = uninterrupted', 'compare/pm-killed-resumed-vs-ref.json', 300],
  ['PM two pool jobs at once on one GPU (five books on D19 + four books on D21): the five-book job = its isolated reference', 'compare/pm-concurrent-5-vs-ref.json', 300],
  ['PM two pool jobs at once on one GPU (five books on D19 + four books on D21): the four-book job = its isolated reference', 'compare/pm-concurrent-4-vs-ref.json', 300],
  ['PM pool mini-optimization with fixed phenotypes and FIXED adopted policies: CPU = GPU', 'compare/pm-fixed-gpu-vs-cpu.json', 40]
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; a: { backend: string }; b: { backend: string }; archivedEvaluations: { a: number } }>(f);
  const gpuSide = `${s?.a.backend ?? ''} ${s?.b.backend ?? ''}`;

  gate(name, f, !!s && s.identical && gpuSide.includes(final16) && s.envelopesStripped === null && (s?.archivedEvaluations.a ?? 0) >= min, s ? `identical ${s.identical}, evaluations ${s.archivedEvaluations.a}, backends ${gpuSide}` : 'missing');
}
for (const [name, file, min] of [
  ['Q1 qualification and ranking parity on the risk mini archives (both policies, every evaluation; CPU = GPU)', 'qualify/mini-risk.json', 20_000],
  ['Q2 qualification and ranking parity on the emergency mini archives (both policies, every evaluation with policies; CPU = GPU)', 'qualify/emmini.json', 300],
  ['Q3 qualification and ranking parity on the pool mini archives (both policies, every pool evaluation; CPU = GPU)', 'qualify/poolmini.json', 300]
] as const) {
  const f = R(file);
  const q = read<{ pass: boolean; assessmentsCompared: number; assessmentsDiffering: number; evaluationsWithoutRisk: number }>(f);

  gate(name, f, !!q && q.pass && q.assessmentsCompared >= min && q.assessmentsDiffering === 0 && q.evaluationsWithoutRisk === 0, q ? JSON.stringify(q).slice(0, 200) : 'missing');
}

// ----- EM1 the mandatory real-data anchors; EM2 the one-ulp boundary census -----
{
  const f = R('anchors/anchors.json');
  const a = read<{ failures: number; binary: { sha256: string }; results: { stage: string; gpu: Record<string, { identical: boolean }>; sealedDetails: Record<string, { identical: boolean }>; genericEqualsProduction: Record<string, boolean> }[] }>(f);
  const stages = a?.results.map((r) => r.stage) ?? [];

  gate(
    'EM1 real-data anchors (brief §6): N/original and N/emergency at 2024-12-31, 2026-10-30, 2026-12-01 = the brief’s figures; production CPU = generic CPU = GPU (records, books, pool, envelope, counters); the generic run reproduces the sealed study details (6/6); 46 funded lots, 44 unchanged; the three events; the open restriction at 2026-11-20',
    f,
    !!a && a.failures === 0 && a.binary.sha256 === binarySha && ['DEV', 'VAL', 'FINAL', 'OPEN-2026-11-20'].every((x) => stages.includes(x)) &&
      a.results.every((r) => Object.values(r.gpu).every((g) => g.identical) && Object.values(r.genericEqualsProduction).every(Boolean)) &&
      a.results.filter((r) => r.stage !== 'OPEN-2026-11-20').every((r) => Object.values(r.sealedDetails).length === 2 && Object.values(r.sealedDetails).every((d) => d.identical)),
    a ? `failures ${a.failures}, stages ${stages.join(',')}` : 'missing'
  );
  const g = R('boundary/census.json');
  const c = read<{ pass: boolean; totals: { targets: number; exactLevelFills: number; aboveHeld: number; bad: number } }>(g);

  gate('EM2 one-ulp boundary census (8 boundary doors): planted lows exactly at, one ulp above and one ulp below the emergency level behave as the inclusive trigger requires; exact-level fills observed (the GPU equality on the same doors is part of A1)', g, !!c && c.pass && c.totals.bad === 0 && c.totals.exactLevelFills >= 100 && c.totals.aboveHeld >= 50, c ? JSON.stringify(c.totals) : 'missing');
}

// ----- A5 sanitizer; A6 bounded reliability -----
{
  const f = R('sanitizer-final/sanitizer.json');
  const s = read<{ binarySha256?: string; emergencySubjects?: number; rows: { tool: string; errors: number | null; subjects: number; identical: number; smoke: boolean; poolSubjects: number; poolIdentical: number }[] }>(f);
  const ok = !!s && s.binarySha256 === binarySha && (s.emergencySubjects ?? 0) > 0 && ['memcheck', 'racecheck', 'initcheck', 'synccheck'].every((t) => s.rows.some((r) => r.tool === t)) && s.rows.every((r) => r.errors === 0 && r.smoke && r.identical === r.subjects && r.poolSubjects >= 32 && r.poolIdentical === r.poolSubjects);

  gate('A5 compute-sanitizer (memcheck with leak check, racecheck, initcheck, synccheck) on the final binary, requests from the host path: the legacy batch (risk mode, emergency policies) and a five-book D1-pool batch (mixed policies, detail, risk, a disabled book, blackouts, periods) in one process', f, ok, s ? JSON.stringify(s.rows.map((r) => [r.tool, r.errors, r.identical, r.subjects, r.poolIdentical, r.poolSubjects])) : 'missing');
}
{
  const f = R('sustained/p0/summary.json');
  const s = read<{ pass: boolean; finished: string | null; started: string; binary: { sha256: string }; failures: unknown[]; parity: { samples: number; mismatches: number }; repeat: { checks: number; mismatches: number }; cpuScored: number }>(f);
  const minutes = s?.finished ? (Date.parse(s.finished) - Date.parse(s.started)) / 60000 : 0;

  gate(
    'A6 bounded reliability run (p0, the LEGACY process of Mode A, concurrent with the pool process: no failure, CPU parity samples incl. envelopes, repeatability)',
    f,
    !!s && s.pass && minutes >= 30 && minutes <= 75 && s.binary.sha256 === binarySha && s.failures.length === 0 && s.parity.samples > 0 && s.parity.mismatches === 0 && s.repeat.checks > 0 && s.repeat.mismatches === 0 && s.cpuScored === 0,
    s ? `minutes ${minutes.toFixed(1)}, failures ${s.failures.length}, parity ${s.parity.samples}/${s.parity.mismatches}, repeat ${s.repeat.checks}/${s.repeat.mismatches}` : 'missing'
  );
  const g = R('sustained/p1/summary.json');
  const t = read<{ pass: boolean; finished: string | null; started: string; binarySha256: string; failures: unknown[]; parity: { samples: number; mismatches: number }; repeat: { checks: number; mismatches: number }; evaluations: number; byDoor: Record<string, unknown> }>(g);
  const tm = t?.finished ? (Date.parse(t.finished) - Date.parse(t.started)) / 60000 : 0;

  gate(
    'A6 bounded reliability run (p1, the FIVE-BOOK POOL process of Mode A: real D19–D24 doors, every mix; no failure, CPU parity samples, repeatability)',
    g,
    !!t && t.pass && tm >= 30 && tm <= 75 && t.binarySha256 === binarySha && t.failures.length === 0 && t.parity.samples > 0 && t.parity.mismatches === 0 && t.repeat.checks > 0 && t.repeat.mismatches === 0 && Object.keys(t.byDoor).length === 4,
    t ? `minutes ${tm.toFixed(1)}, evaluations ${t.evaluations}, parity ${t.parity.samples}/${t.parity.mismatches}, repeat ${t.repeat.checks}/${t.repeat.mismatches}` : 'missing'
  );
}

// ----- E3, E4 the negative and tamper suites on the final pinned files -----
const pinnedPaths = [...m.cpu.files, ...m.cuda.files, ...m.host.files, ...policy.files].map((f) => f.path);
const samePins = (commit: string | undefined) => !!commit && spawnSync('git', ['diff', '--quiet', commit, 'HEAD', '--', ...pinnedPaths], { cwd: repoRoot }).status === 0;
{
  const f = R('policy/negative-final.json');
  const s = read<{ pass: boolean; total: number; passed: number; head: string; binaries: { dev: string }; rows: { group: string }[] }>(f);

  gate('E3 negative tests on the final pinned files (final binary; job, runtime, risk-delivery, emergency and D1-pool cases included: sizes 6–7, duplicate and malformed symbols, invalid mappings and tie orders, raw batches, wrong dataset kinds, the v5 server, records without or beyond the pool capability, the perturbed kernel)', f, !!s && s.pass && s.binaries.dev === binarySha && samePins(s.head) && s.rows.filter((r) => r.group === 'job').length >= 10 && s.rows.filter((r) => r.group === 'risk').length >= 6 && s.rows.filter((r) => r.group === 'emergency').length >= 18 && s.rows.filter((r) => r.group === 'pool').length >= 40, s ? `${s.passed}/${s.total} at ${s.head.slice(0, 12)}, pins equal ${samePins(s.head)}, emergency ${s.rows.filter((r) => r.group === 'emergency').length}, pool ${s.rows.filter((r) => r.group === 'pool').length}` : 'missing');
  const g = R('policy/tamper-final.json');
  const t = read<{ pass: boolean; cases: number; passed: number; baselineOk: boolean; head?: string; mainHead?: string; rows: { id: string }[] }>(g);
  const th = t?.head ?? t?.mainHead;

  gate('E4 source-tamper tests in a sandbox clone (T1-T31: the emergency cases T24-T27 and the D1-pool cases T28-T31 included; out-of-band pin)', g, !!t && t.pass && t.baselineOk && samePins(th) && t.cases >= 31 && ['T21', 'T22', 'T23', 'T24', 'T25', 'T26', 'T27', 'T28', 'T29', 'T30', 'T31'].every((id) => t.rows.some((r) => r.id === id)), t ? `${t.passed}/${t.cases} at ${th?.slice(0, 12)}` : 'missing');
}

// ----- P2 the throughput of the OFF and ON paths (report-only: measured, never a pass/fail threshold) -----
{
  const f = R('throughput/legacy.json');
  const t = read<{ binary: { sha256: string }; rows: { failed: number }[]; summary: Record<string, unknown> }>(f);

  gate('P2 legacy-path throughput measured on the final binary (joint, two-book and one-book D1 topologies; emergency OFF / both / one book; the same tool and seeds as the before-change baseline; report-only)', f, !!t && t.binary.sha256 === binarySha && t.rows.length >= 24 && t.rows.every((r) => r.failed === 0) && Object.keys(t.summary).length === 8, t ? JSON.stringify(t.summary).slice(0, 200) : 'missing');
  const g = R('throughput/pool.json');
  const u = read<{ binary: { sha256: string }; rows: { failed: number }[]; summary: Record<string, unknown>; cpu: unknown[] }>(g);

  gate('P2 D1-pool throughput by size measured on the final binary (real D24 doors of 1–5 books; emergency OFF / all ON / mixed; the CPU reference beside it; report-only)', g, !!u && u.binary.sha256 === binarySha && u.rows.length >= 45 && u.rows.every((r) => r.failed === 0) && Object.keys(u.summary).length === 15 && u.cpu.length === 5, u ? JSON.stringify(u.summary).slice(0, 200) : 'missing');
  // the sensitivity runs (five books, D24, mixed policies): batch sizes, host-worker counts, two concurrent processes
  for (const x of ['pool-batch-2048', 'pool-batch-32768', 'pool-hw-1', 'pool-hw-4', 'pool-hw-12', 'pool-conc-a', 'pool-conc-b']) {
    const h = R(`throughput/${x}.json`);
    const v = read<{ binary: { sha256: string }; rows: { failed: number }[] }>(h);

    gate(`P2 D1-pool sensitivity run ${x} measured on the final binary (report-only)`, h, !!v && v.binary.sha256 === binarySha && v.rows.length >= 3 && v.rows.every((r) => r.failed === 0), v ? `${v.rows.length} rows` : 'missing');
  }
}

// ----- E7–E10 suites, Strategy Lab, integrity -----
{
  const p = R('tests/strategy-lab-portfolio-parity.json');
  const x = read<{ pass: boolean; summary: string }>(p);

  gate('E7 Strategy Lab portfolio parity: every catalog candidate (the five Priority 6 pooled candidates, New L0 among them, N/original and N/emergency) = its sealed records (runners under --no-maglev)', p, !!x && x.pass, x ? x.summary : 'missing');
  const f = R('tests/npm-test.json');
  const s = read<{ pass: boolean; summary: string; rootTsc: string }>(f);

  gate('E8 npm test (known failures only; new tests pass)', f, !!s && s.pass, s ? s.summary : 'missing');
  gate('E8 root TypeScript check: 0 errors', f, !!s && s.rootTsc === 'exit 0', s ? s.rootTsc.slice(0, 200) : 'missing');
  const g = R('tests/strategy-lab.json');
  const t = read<{ pass: boolean; summary: string }>(g);

  gate('E9 Strategy Lab (typecheck, lint, Vitest, build, Playwright)', g, !!t && t.pass, t ? t.summary : 'missing');
  const i = R('integrity/integrity.json');
  const n = read<{ pass: boolean; summary: string }>(i);

  gate('E10 historical research files, study preflights, sealed-file modes, the B4/B5 freeze status and the CPU/CUDA groups unchanged', i, !!n && n.pass, n ? n.summary : 'missing');
}

// ----- P1 policy text; P5 the policy, enforcement, layout, host-pipeline, dataset, jobs and risk-envelope tests -----
{
  const reg = read<{ current: string; versions: { version: string; sha256: string }[] }>(path.join(repoRoot, 'docs/research/optimization-standard.versions.json'))!;
  const std = sha(path.join(repoRoot, 'docs/research/OPTIMIZATION_STANDARD.md'));
  const claude = fs.readFileSync(path.join(repoRoot, 'CLAUDE.md'), 'utf8');

  gate('P1 policy text (CLAUDE.md, standard 5.0.0 registered, current and unchanged)', null, reg.current === '5.0.0' && reg.versions.some((v) => v.version === '5.0.0' && v.sha256 === std) && claude.includes('GPU-only official optimization and CPU/GPU parity (MANDATORY'), `registry current ${reg.current}`);
  // one test file at a time (amendment A3): the engine-runtime control "the probe detects Maglev in an unprotected
  // process" can miss Maglev while 15 other test files compete for the CPU; serially it holds, so the protection checks
  // after it are not vacuous. The pass criterion below is unchanged.
  const r = spawnSync(
    process.execPath,
    [
      ENGINE_FLAG,
      '--experimental-transform-types',
      '--disable-warning=ExperimentalWarning',
      '--test',
      '--test-concurrency=1',
      '--test-reporter=tap',
      'src/gpu-backend/tests/policy.test.ts',
      'src/gpu-backend/tests/layout.test.ts',
      'src/gpu-backend/tests/hostPipeline.test.ts',
      'src/gpu-backend/tests/enforcement.test.ts',
      'src/gpu-backend/tests/dataset.test.ts',
      'src/gpu-jobs/tests/jobs.test.ts',
      'src/risk-envelope/tests/policy.test.ts',
      'src/risk-envelope/tests/labRisk.test.ts',
      'src/risk-envelope/tests/diagnostics.test.ts',
      'src/d1-emergency/tests/config.test.ts',
      'src/d1-emergency/tests/domain.test.ts',
      'src/d1-emergency/tests/evaluate.test.ts',
      'src/d1-emergency/tests/gpu-interface.test.ts',
      'src/d1-pools/tests/pool.test.ts',
      'src/d1-pools/tests/genome.test.ts',
      'src/d1-pools/tests/poolDataset.test.ts'
    ],
    { cwd: repoRoot, encoding: 'utf8', timeout: 900_000 }
  );
  // the tests that check the record in force against the tree can only pass once this record exists (rerun after it)
  const failing = r.stdout.split('\n').filter((l) => /^not ok/.test(l));
  const expectedStale = failing.every((l) => /MERGE GATE|re-verifies independently/.test(l));
  const f = R('policy/policy-tests.txt');

  if (!dry) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `${r.stdout}\n${r.stderr}`);
  }
  gate('P5 policy, enforcement, layout, host-pipeline, dataset (v2 and v3: the fresh A10 — golden bytes, write-once, conflicts, invalid caches, killed writers, concurrent writers and readers), jobs, risk-envelope, emergency and D1-pool tests (before the record: only the record-in-force tests may fail)', dry ? null : f, /# pass [1-9]/.test(r.stdout) && expectedStale && failing.length <= 2, failing.join(' | ') || 'all pass');
}

const draft = { compat: { cpu: m.cpu, cuda: m.cuda, host: m.host }, policy } as unknown as AcceptanceRecord;
const dirty = uncommittedPinnedFiles(draft);

if (dirty.length) blockers.push(`pinned files are not committed unmodified: ${dirty.slice(0, 8).join('; ')}`);

const uuid = smiUuid();
const grid = incumbents().NL0.quad.d1.VGT;
const domain = withEmergencyDomain(riskEnvelopePilotDomain(grid), grid, fullSearchDomain());
const a3 = assignment3Domain(grid);
// the D1-only pool domain the evidence covers: five searchable books (every structure) with the whole emergency domain
// per book (OFF allowed), the risk-envelope inputs; its features are derived by encoding (domain.ts d1PoolDomain)
const pool5 = d1PoolDomain(
  canonicalPoolDomain({
    version: 1,
    topology: topologyOf(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'], ['EEE', 'DDD', 'CCC', 'BBB', 'AAA']),
    books: Object.fromEntries(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((x) => [`D1:${x}`, { mode: 'search' }])),
    emergency: fullSearchDomain(['D1:AAA', 'D1:BBB', 'D1:CCC', 'D1:DDD', 'D1:EEE'], true)
  }),
  { risk: true }
);

if ((domain.features & ~SUPPORTED) !== 0n || (a3.features & ~SUPPORTED) !== 0n || (pool5.features & ~SUPPORTED) !== 0n)
  blockers.push(`domain features outside the supported set: ${featureNames((domain.features | a3.features | pool5.features) & ~SUPPORTED).join(', ')}`);
if (uuid !== prev.device.uuid) blockers.push(`device ${uuid} ≠ the accepted ${prev.device.uuid}`);

const stdReg = read<{ versions: { version: string; sha256: string }[] }>(path.join(repoRoot, 'docs/research/optimization-standard.versions.json'))!;
const git = (...a: string[]) => spawnSync('git', a, { cwd: repoRoot, encoding: 'utf8' }).stdout.trim();
const record: AcceptanceRecord = {
  kind: 'gpu-backend acceptance',
  schema: ACCEPTANCE_SCHEMA as 2,
  status: blockers.length ? 'NOT_ACCEPTED' : 'ACCEPTED',
  study,
  acceptedAt: new Date().toISOString(),
  standard: { version: '5.0.0', sha256: stdReg.versions.find((v) => v.version === '5.0.0')?.sha256 ?? 'unregistered' },
  compat: {
    digest: m.digest,
    cpu: m.cpu,
    cuda: m.cuda,
    host: m.host,
    nvcc: m.nvcc,
    nvccFlags: m.nvccFlags,
    protocolVersion: m.protocolVersion,
    datasetVersion: m.datasetVersion,
    version: m.version
  },
  policy: { ...policy, generator },
  source: { commit: headCommit(), tree: git('rev-parse', 'HEAD^{tree}'), branch: git('rev-parse', '--abbrev-ref', 'HEAD') },
  hostPath: { defaultWorkers: DEFAULT_HOST_WORKERS, modes: ['serial (hostWorkers 0)', 'parallel (worker threads)'] },
  binary: { path: path.relative(repoRoot, serverBinary), sha256: binarySha },
  device: prev.device,
  capabilities: SUPPORTED.toString(16),
  domain: {
    name: 'Assignment 3 genome ∪ risk-envelope pilot domain (NL0 controls grid) ∪ the per-D1-book emergency protection over its whole supported domain (both D1 books, every family, T 700…1000 bps step 25, n 1…10, r 100…800 bps step 50; GPU Phase 11); the risk-envelope inputs delivered through EvalLab items with risk: true (GPU Phase 7); ∪ the D1-only shared-capital pool of 1–5 books (GPU Phase 12): every book searchable over Assignment 3’s structures and boxes or fixed, each with its own emergency policy OFF / fixed / searchable over the whole supported domain, every pool option, explicit book and tie orders',
    features: (domain.features | a3.features | pool5.features).toString(16)
  },
  poolCapability: {
    kind: 'd1-only shared-capital pool',
    maxBooks: 5,
    sizes: [1, 2, 3, 4, 5],
    emergency: ['off', 'fixed', 'search'],
    topologyVersion: TOPOLOGY_VERSION,
    candidateVersion: POOL_CANDIDATE_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    datasetVersion: DATASET_VERSION_POOL
  },
  runtime: {
    ...engineRuntime(),
    requiredOptions: [ENGINE_FLAG],
    enforcedBy:
      'src/gpu-backend/runtime.ts (official gate, official runner; from GPU Phase 6 also the legacy runner gate with the child-process guard, Strategy Lab server and runners, every npm script)'
  },
  evidence,
  blockers,
  supersedes: { study: prev.study, acceptedAt: prev.acceptedAt, sha256: sha(supersededFile) }
} as AcceptanceRecord;

console.log(`${record.status}${blockers.length ? `: ${blockers.length} blocker(s)` : ''}`);
if (!dry) {
  if (blockers.length) {
    // never replace the record in force with a NOT_ACCEPTED one: the failed draft is kept in this study only
    fs.writeFileSync(R('acceptance-not-accepted.json'), `${JSON.stringify(record, null, 1)}\n`);
    console.log(`blockers: ${blockers.join(' | ')}`);
  } else {
    fs.writeFileSync(acceptanceFile, `${JSON.stringify(record, null, 1)}\n`);
    const c = checkAcceptance({ binary: serverBinary, uuid });

    console.log(`written ${path.relative(repoRoot, acceptanceFile)}; static check: ${c.status} ${c.reasons.join('; ')}`);
  }
}
process.exitCode = blockers.length ? 2 : 0;
