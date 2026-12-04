// gpu-phase11: the ACCEPTANCE GENERATOR for the per-D1-book emergency principal-loss protection (PROTOCOL.md §6;
// docs/gpu/PARITY_CHECKLIST.md §2 — a FULL cycle: the CPU closure gained src/d1-emergency/{config,evaluate}.ts and the sealed
// study's book.ts / level.ts / policy.ts (unchanged files, new in the closure); the CUDA sources changed (gb.h protocol v5,
// gb_d1.cuh the port); the host group changed (batch, client, compat, encode, layout, pool, toolchain); the enforcement
// group changed (official, domain, lab, entrypoints and their registry); adapted from tools/gpu-phase9/accept.ts).
//
// FRESH evidence on this study's final binary research/gpu-phase12/build/gb11: the reproducible build (B1), the GPU dataset
// identity with Phase 9 (D1), the parity campaign (A1: Phase 9's runs without policies, >= 100,000 genomes, plus >= 40,000
// subjects with per-book emergency policies, every family, both books, every option set except whole shares, the
// fixtures and the one-ulp boundary doors, determinism), the sealed finalists (A2), the risk-delivery parity R1-R3 and
// with emergency policies R4, the sealed optimizer replays (A3), the fixed-seed mini-optimization (A4) and the emergency
// mini-optimization (A4-EM: CPU = GPU, worker counts, stopped and killed + resumed, the fixed policy), the qualification
// and ranking parity (Q1, Q2), the real-data anchors (EM1) and the boundary census (EM2), the sanitizer (A5), the bounded
// reliability run (A6), the negative and tamper suites (E3, E4: emergency cases included), the report-only throughput
// (P2), the repository and Strategy Lab suites (E7-E10).
// CARRIED (valid only because the files they depend on are unchanged, each checked here against the record in force):
// Phase 5's atomic dataset export (A10, dataset.ts unchanged) and Phase 6's job-isolation campaign (E2, the job module
// unchanged). NOT carried: Phase 5's V8 root-cause evidence (R1-R3) and offline codec equivalence (A2), whose codec files
// changed (the determinism across host-worker counts 0, 1, 3, 12 of A1 replaces them for protocol v5).
// It writes config/gpu-backend/acceptance.json in schema 2 — ACCEPTED only if every gate passed — and names the
// superseded Phase 9 record (sha256 9ebb33ce...).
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
import { SUPPORTED, featureNames } from '../../src/gpu-backend/layout.ts';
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

// ----- the superseded record (Phase 9's, in force at baseline; a copy kept in this study before it is replaced) -----
const supersededFile = R('superseded/acceptance-gpu-phase9.json');

if (!fs.existsSync(supersededFile)) {
  const cur = read<AcceptanceRecord>(acceptanceFile);

  if (cur?.study !== 'research/gpu-phase9') throw new Error(`the record in force is not Phase 9's (${cur?.study})`);
  fs.mkdirSync(path.dirname(supersededFile), { recursive: true });
  fs.copyFileSync(acceptanceFile, supersededFile);
}
const prev = read<AcceptanceRecord>(supersededFile)!;
const PREV_SHA = '9ebb33ce8620dead93ebab349a8263ad3ca8bbc676861771724a745ef2361bf4';

gate('S0 the superseded record is the accepted Phase 9 record (out-of-repository sha256)', null, sha(supersededFile) === PREV_SHA && prev.status === 'ACCEPTED', sha(supersededFile).slice(0, 16));

// ----- S1 the change is exactly the declared one: CUDA gb.h and gb_d1.cuh; CPU closure: nothing changed, the generic
// module (config.ts, evaluate.ts) and the sealed study's unchanged book.ts / level.ts / policy.ts added; host group: the
// codec, client, manifest, encoder, layout, pool and toolchain -----
const DECLARED = {
  cudaChanged: ['src/gpu-backend/cuda/gb.h', 'src/gpu-backend/cuda/gb_d1.cuh'],
  cpuChanged: [] as string[],
  cpuAdded: [
    'src/d1-emergency/config.ts',
    'src/d1-emergency/evaluate.ts',
    'src/d1-gdx-emergency-protection/book.ts',
    'src/d1-gdx-emergency-protection/level.ts',
    'src/d1-gdx-emergency-protection/policy.ts'
  ],
  hostChanged: [
    'src/gpu-backend/batch.ts',
    'src/gpu-backend/client.ts',
    'src/gpu-backend/compat.ts',
    'src/gpu-backend/encode.ts',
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
  // the sealed study files enter the closure UNCHANGED: their bytes = the sealed study commit d6d4a7cc's
  const sealedSame = ['book.ts', 'level.ts', 'policy.ts'].every(
    (f) =>
      spawnSync('git', ['diff', '--quiet', 'd6d4a7cc157fa620191b82fc241619a22021c29f', 'HEAD', '--', `src/d1-gdx-emergency-protection/${f}`], { cwd: repoRoot }).status === 0
  );

  gate(
    'S1 the evaluation change is exactly the declared one (CUDA: gb.h, gb_d1.cuh; CPU closure: no file changed, src/d1-emergency/config.ts and evaluate.ts added with the sealed study’s unchanged book.ts, level.ts, policy.ts; host: batch, client, compat, encode, layout, pool, toolchain)',
    null,
    same(cuda.changed, DECLARED.cudaChanged) && cuda.added.length === 0 && cuda.removed.length === 0 &&
      same(cpu.changed, DECLARED.cpuChanged) && same(cpu.added, DECLARED.cpuAdded) && cpu.removed.length === 0 && sealedSame &&
      same(host.changed, DECLARED.hostChanged) && host.added.length === 0 && host.removed.length === 0,
    `cuda ${JSON.stringify(cuda)}, cpu ${JSON.stringify(cpu)}, sealed study files unchanged ${sealedSame}, host ${JSON.stringify(host)}`
  );
}

// ----- carried evidence (each with the unchanged-file condition that keeps it valid) -----
{
  const prevPins = new Map([...prev.compat.cpu.files, ...prev.compat.cuda.files, ...prev.compat.host.files, ...prev.policy.files].map((f) => [f.path, f.sha256]));
  const unchanged = (files: string[]) => files.every((f) => fs.existsSync(path.join(repoRoot, f)) && prevPins.get(f) === sha(path.join(repoRoot, f)));
  const codec = ['src/gpu-backend/batch.ts', 'src/gpu-backend/encode.ts', 'src/gpu-backend/client.ts', 'src/gpu-backend/layout.ts', 'src/gpu-backend/hostPipeline.ts', 'src/gpu-backend/hostWorker.ts', 'src/gpu-backend/hostDoor.ts'];
  const sameEngine = engineRuntime().node === prev.runtime?.node && engineRuntime().v8 === prev.runtime?.v8;
  // NOT carried: Phase 5's R1-R3 and A2 (the codec files changed for protocol v5) and every kernel, parity, optimizer,
  // sanitizer and reliability entry — replaced by this study's fresh evidence
  void codec;
  void sameEngine;
  const groups: { re: RegExp; files: string[]; extra: boolean; why: string }[] = [
    { re: /^\[carried from research\/gpu-phase5 via gpu-phase6 and gpu-phase7\] A10 atomic dataset export/, files: ['src/gpu-backend/dataset.ts'], extra: true, why: 'the dataset export unchanged' },
    { re: /^\[carried from research\/gpu-phase6 via gpu-phase7\] E2 job isolation/, files: ['src/gpu-jobs/jobs.ts', 'src/gpu-jobs/lock.ts', 'src/gpu-jobs/cli.ts'], extra: true, why: 'the job module unchanged' }
  ];
  let n = 0;

  for (const g of groups) {
    const cond = unchanged(g.files) && g.extra;

    for (const e of prev.evidence.filter((x) => g.re.test(x.name))) {
      const f = path.join(repoRoot, e.path);
      const ok = e.pass && cond && fs.existsSync(f) && sha(f) === e.sha256;
      const name = e.name
        .replace('[carried from research/gpu-phase5 via gpu-phase6 and gpu-phase7]', '[carried from research/gpu-phase5 via gpu-phase6, gpu-phase7 and gpu-phase9]')
        .replace('[carried from research/gpu-phase6 via gpu-phase7]', '[carried from research/gpu-phase6 via gpu-phase7 and gpu-phase9]');

      n++;
      gate(name, f, ok, ok ? '' : `${e.path} changed or missing, or ${g.why} does not hold`);
    }
  }
  gate('S2 the carried set: Phase 5 A10 atomic export (4) and Phase 6 E2 (1) — 5 entries, each with its unchanged-file condition (R1-R3 and A2 are not carried: the codec changed)', null, n === 5, `${n} entries`);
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

  for (const x of fs.existsSync(pdir) ? fs.readdirSync(pdir).filter((x) => x.endsWith('.json') && x !== 'SUMMARY.json') : []) check(path.join(pdir, x));
  for (const j of fs.existsSync(R('jobs')) ? fs.readdirSync(R('jobs')).filter((j) => /^(a3|a2|mini|emmini)-/.test(j)) : [])
    if (fs.existsSync(R(`jobs/${j}/profile.json`))) check(R(`jobs/${j}/profile.json`));
  for (const f of ['parity/finalists.json', 'policy/negative-final.json', 'qualify/mini-risk.json', 'qualify/emmini.json', 'risk-parity/edge-D21.json', 'risk-parity/edge-D24.json', 'risk-parity/finalists-D24.json', 'risk-parity/random-D19.json', 'risk-parity/em-random-D19.json', 'risk-parity/em-finalists-D24.json', 'anchors/anchors.json', 'boundary/census.json', 'throughput/throughput.json']) check(R(f));
  gate(`A0 engine runtime: every parity run, job, the finalists, the risk parity, Q1/Q2, the anchors, the census, the throughput and the negative suite ran under ${ENGINE_FLAG}; this generator too`, null, n >= 120 && bad.length === 0 && engineRuntime().maglev === 'disabled', `${n} records; not disabled: ${bad.slice(0, 6).join(', ') || 'none'}`);
}

// ----- B1 the final binary -----
{
  const f = R('final-binary.json');
  const s = read<{ binary: { sha256: string }; compat: { digest: string }; reproducible: boolean; testBinaries: { dev: string; perturbed: string; stale: string }; kernels: { phase9Binary: { sha256: string }; differFromPhase9: boolean } }>(f);

  gate(
    'B1 final binary gb11 (reproducible; built from this tree; its test builds; the device code differs from the accepted gb9 by design: the CUDA sources changed)',
    f,
    !!s && s.binary.sha256 === binarySha && s.compat.digest === m.digest && s.reproducible && s.testBinaries.dev === binarySha && s.testBinaries.perturbed !== binarySha && s.testBinaries.stale !== binarySha && s.kernels.phase9Binary.sha256 === prev.binary.sha256 && s.kernels.differFromPhase9,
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
for (const [name, file, min] of [
  ['Q1 qualification and ranking parity on the risk mini archives (both policies, every evaluation; CPU = GPU)', 'qualify/mini-risk.json', 20_000],
  ['Q2 qualification and ranking parity on the emergency mini archives (both policies, every evaluation with policies; CPU = GPU)', 'qualify/emmini.json', 300]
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
  const s = read<{ binarySha256?: string; emergencySubjects?: number; rows: { tool: string; errors: number | null; subjects: number; identical: number; smoke: boolean }[] }>(f);
  const ok = !!s && s.binarySha256 === binarySha && (s.emergencySubjects ?? 0) > 0 && ['memcheck', 'racecheck', 'initcheck', 'synccheck'].every((t) => s.rows.some((r) => r.tool === t)) && s.rows.every((r) => r.errors === 0 && r.smoke && r.identical === r.subjects);

  gate('A5 compute-sanitizer (memcheck, racecheck, initcheck, synccheck) on the final binary, requests from the host path (risk mode and emergency policies included)', f, ok, s ? JSON.stringify(s.rows.map((r) => [r.tool, r.errors, r.identical, r.subjects])) : 'missing');
}
for (const p of ['p0', 'p1']) {
  const f = R(`sustained/${p}/summary.json`);
  const s = read<{ pass: boolean; finished: string | null; started: string; binary: { sha256: string }; failures: unknown[]; parity: { samples: number; mismatches: number }; repeat: { checks: number; mismatches: number }; cpuScored: number }>(f);
  const minutes = s?.finished ? (Date.parse(s.finished) - Date.parse(s.started)) / 60000 : 0;

  gate(
    `A6 bounded reliability run (${p}, Mode A: two concurrent processes; no failure, CPU parity samples incl. envelopes, repeatability)`,
    f,
    !!s && s.pass && minutes >= 30 && minutes <= 75 && s.binary.sha256 === binarySha && s.failures.length === 0 && s.parity.samples > 0 && s.parity.mismatches === 0 && s.repeat.checks > 0 && s.repeat.mismatches === 0 && s.cpuScored === 0,
    s ? `minutes ${minutes.toFixed(1)}, failures ${s.failures.length}, parity ${s.parity.samples}/${s.parity.mismatches}, repeat ${s.repeat.checks}/${s.repeat.mismatches}` : 'missing'
  );
}

// ----- E3, E4 the negative and tamper suites on the final pinned files -----
const pinnedPaths = [...m.cpu.files, ...m.cuda.files, ...m.host.files, ...policy.files].map((f) => f.path);
const samePins = (commit: string | undefined) => !!commit && spawnSync('git', ['diff', '--quiet', commit, 'HEAD', '--', ...pinnedPaths], { cwd: repoRoot }).status === 0;
{
  const f = R('policy/negative-final.json');
  const s = read<{ pass: boolean; total: number; passed: number; head: string; binaries: { dev: string }; rows: { group: string }[] }>(f);

  gate('E3 negative tests on the final pinned files (final binary; job, runtime, risk-delivery and emergency cases included)', f, !!s && s.pass && s.binaries.dev === binarySha && samePins(s.head) && s.rows.filter((r) => r.group === 'job').length >= 10 && s.rows.filter((r) => r.group === 'risk').length >= 6 && s.rows.filter((r) => r.group === 'emergency').length >= 18, s ? `${s.passed}/${s.total} at ${s.head.slice(0, 12)}, pins equal ${samePins(s.head)}, emergency ${s.rows.filter((r) => r.group === 'emergency').length}` : 'missing');
  const g = R('policy/tamper-final.json');
  const t = read<{ pass: boolean; cases: number; passed: number; baselineOk: boolean; head?: string; mainHead?: string; rows: { id: string }[] }>(g);
  const th = t?.head ?? t?.mainHead;

  gate('E4 source-tamper tests in a sandbox clone (T1-T27, the emergency cases T24-T27 included; out-of-band pin)', g, !!t && t.pass && t.baselineOk && samePins(th) && t.cases >= 27 && ['T21', 'T22', 'T23', 'T24', 'T25', 'T26', 'T27'].every((id) => t.rows.some((r) => r.id === id)), t ? `${t.passed}/${t.cases} at ${th?.slice(0, 12)}` : 'missing');
}

// ----- P2 the throughput of the OFF and ON paths (report-only: measured, never a pass/fail threshold) -----
{
  const f = R('throughput/throughput.json');
  const t = read<{ binary: { sha256: string }; rows: { failed: number }[]; summary: Record<string, unknown> }>(f);

  gate('P2 throughput of the OFF and ON paths measured (joint and multi-security D1 topologies; OFF / both books / one book; report-only)', f, !!t && t.binary.sha256 === binarySha && t.rows.length >= 18 && t.rows.every((r) => r.failed === 0) && Object.keys(t.summary).length === 6, t ? JSON.stringify(t.summary).slice(0, 200) : 'missing');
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
  const r = spawnSync(
    process.execPath,
    [
      ENGINE_FLAG,
      '--experimental-transform-types',
      '--disable-warning=ExperimentalWarning',
      '--test',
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
      'src/d1-emergency/tests/gpu-interface.test.ts'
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
  gate('P5 policy, enforcement, layout, host-pipeline, dataset, jobs, risk-envelope and emergency tests (before the record: only the record-in-force tests may fail)', dry ? null : f, /# pass [1-9]/.test(r.stdout) && expectedStale && failing.length <= 2, failing.join(' | ') || 'all pass');
}

const draft = { compat: { cpu: m.cpu, cuda: m.cuda, host: m.host }, policy } as unknown as AcceptanceRecord;
const dirty = uncommittedPinnedFiles(draft);

if (dirty.length) blockers.push(`pinned files are not committed unmodified: ${dirty.slice(0, 8).join('; ')}`);

const uuid = smiUuid();
const grid = incumbents().NL0.quad.d1.VGT;
const domain = withEmergencyDomain(riskEnvelopePilotDomain(grid), grid, fullSearchDomain());
const a3 = assignment3Domain(grid);

if ((domain.features & ~SUPPORTED) !== 0n || (a3.features & ~SUPPORTED) !== 0n)
  blockers.push(`domain features outside the supported set: ${featureNames((domain.features | a3.features) & ~SUPPORTED).join(', ')}`);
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
    name: 'Assignment 3 genome ∪ risk-envelope pilot domain (NL0 controls grid) ∪ the per-D1-book emergency protection over its whole supported domain (both D1 books, every family, T 700…1000 bps step 25, n 1…10, r 100…800 bps step 50; GPU Phase 11); the risk-envelope inputs delivered through EvalLab items with risk: true (GPU Phase 7)',
    features: (domain.features | a3.features).toString(16)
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
