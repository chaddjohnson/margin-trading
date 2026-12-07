// gpu-phase14: the ACCEPTANCE GENERATOR for the OPTIONAL POST-CAP REENTRY COOLDOWN per D1-pool book (MSD1 A04D;
// PROTOCOL.md §6; docs/gpu/PARITY_CHECKLIST.md §2 — a FULL cycle: the CUDA sources changed (gb.h protocol v8: the pool
// structs and the bit; gb_pool.cuh: the cooldown rule in the shared poolCore allocator; gb_server.cu: its admission); the CPU
// closure changed (src/d1-pools/{config,evaluate,genome,pool}.ts: the optional `cooldown`, OFF never serialized; runPoolN's
// rule) and gained src/d1-cap-cooldown/{config,domain,evaluate}.ts; the host group changed (batch, encode, layout,
// toolchain); the enforcement group changed (acceptance: the explicit capCooldown capability; official: its check; domain:
// the cooldown's capability derivation; entrypoints and its registry; this generator); adapted from
// tools/gpu-phase13/accept.ts).
//
// FRESH evidence on this study's final binary research/gpu-phase14/build/gb14 for every execution path — the LEGACY
// topology (its allocator is the same poolCore; development doors only: MSD1 A04D keeps 2025-01-01 → 2026-10-23 sealed),
// the D1-ONLY POOL path (PA, PB, PD, PO, PM, Q3; COPX-free real doors), the CAP (CA, CB, CM, Q4) and the COOLDOWN (CDA the
// cooled pool parity campaign ≥ 100,000 candidates with the window check on the GPU's own funding logs; CDB the planted
// scenarios CPU = GPU and the CPU census with the removal oracle; CDM the cooled pool mini-optimization; Q5 its
// qualification parity; MO the multi-security study's sealed COPX-free configurations and every A04 arm reproduced
// exactly; the cooldown cases of A5, A6, E3, E4, P2).
// CARRIED: Phase 6's job-isolation campaign (E2, the job module unchanged).
// It writes config/gpu-backend/acceptance.json in schema 2 — ACCEPTED only if every gate passed — with the EXPLICIT pool
// capability (maximum five books; emergency off / fixed / search per book), the EXPLICIT cap capability (holdCap) and the
// EXPLICIT cooldown capability (capCooldown: off / fixed / search per book, 1 … 252 exchange trading sessions, triggered by
// a funded unconditional-maximum-hold exit, requires holdCap, D1-only pools), and names the superseded Phase 13 record
// (50f66897...).
//   node --no-maglev --experimental-transform-types tools/gpu-phase14/accept.ts [--dry-run]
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
import { A04_CAP_GRID } from '../../src/d1-hold-cap/domain.ts';
import { CAP_MAX_DAYS, CAP_MIN_DAYS, CAP_VERSION } from '../../src/d1-hold-cap/config.ts';
import { A04D_COOLDOWN_GRID } from '../../src/d1-cap-cooldown/domain.ts';
import { COOLDOWN_MAX_SESSIONS, COOLDOWN_MIN_SESSIONS, COOLDOWN_VERSION } from '../../src/d1-cap-cooldown/config.ts';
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
const study = 'research/gpu-phase14';
const generator = 'tools/gpu-phase14/accept.ts';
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

// ----- the superseded record (Phase 13's, in force at baseline; a copy kept in this study before it is replaced) -----
const supersededFile = R('superseded/acceptance-gpu-phase13.json');

if (!fs.existsSync(supersededFile)) {
  const cur = read<AcceptanceRecord>(acceptanceFile);

  if (cur?.study !== 'research/gpu-phase13') throw new Error(`the record in force is not Phase 13's (${cur?.study})`);
  fs.mkdirSync(path.dirname(supersededFile), { recursive: true });
  fs.copyFileSync(acceptanceFile, supersededFile);
}
const prev = read<AcceptanceRecord>(supersededFile)!;
const PREV_SHA = '50f66897c7be1b88af5e08e79b632d0dec89058e02863803902509a708f43361';

gate('S0 the superseded record is the accepted Phase 13 record (out-of-repository sha256)', null, sha(supersededFile) === PREV_SHA && prev.status === 'ACCEPTED', sha(supersededFile).slice(0, 16));

// ----- S1 the change is exactly the declared one -----
const DECLARED = {
  cudaChanged: ['src/gpu-backend/cuda/gb.h', 'src/gpu-backend/cuda/gb_pool.cuh', 'src/gpu-backend/cuda/gb_server.cu'],
  cpuChanged: ['src/d1-pools/config.ts', 'src/d1-pools/evaluate.ts', 'src/d1-pools/genome.ts', 'src/d1-pools/pool.ts'],
  cpuAdded: ['src/d1-cap-cooldown/config.ts', 'src/d1-cap-cooldown/domain.ts', 'src/d1-cap-cooldown/evaluate.ts'],
  hostChanged: ['src/gpu-backend/batch.ts', 'src/gpu-backend/encode.ts', 'src/gpu-backend/layout.ts', 'src/gpu-backend/toolchain.ts']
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
  // the cap's modules and the shared CUDA D1 book are unchanged (the cooldown is an allocator rule)
  const capSame = ['src/d1-hold-cap/book.ts', 'src/d1-hold-cap/config.ts', 'src/d1-hold-cap/domain.ts', 'src/d1-hold-cap/evaluate.ts', 'src/gpu-backend/cuda/gb_d1.cuh'].every(
    (f) => [...prev.compat.cpu.files, ...prev.compat.cuda.files].some((x) => x.path === f && x.sha256 === sha(path.join(repoRoot, f)))
  );

  gate(
    'S1 the evaluation change is exactly the declared one (CUDA: gb.h, gb_pool.cuh, gb_server.cu; CPU closure: src/d1-pools config, evaluate, genome, pool changed, the three src/d1-cap-cooldown modules added; every RC 1/RC 2, emergency and cap file, the shared CUDA d1Book, the sealed emergency study files and the legacy runPool unchanged; host: batch, encode, layout, toolchain)',
    null,
    same(cuda.changed, DECLARED.cudaChanged) && cuda.added.length === 0 && cuda.removed.length === 0 &&
      same(cpu.changed, DECLARED.cpuChanged) && same(cpu.added, DECLARED.cpuAdded) && cpu.removed.length === 0 && sealedSame && legacyPoolSame && capSame &&
      same(host.changed, DECLARED.hostChanged) && host.added.length === 0 && host.removed.length === 0,
    `cuda ${JSON.stringify(cuda)}, cpu ${JSON.stringify(cpu)}, sealed study files unchanged ${sealedSame}, legacy runPool unchanged ${legacyPoolSame}, cap files and d1Book unchanged ${capSame}, host ${JSON.stringify(host)}`
  );
}

// ----- carried evidence (each with the unchanged-file condition that keeps it valid) -----
{
  const prevPins = new Map([...prev.compat.cpu.files, ...prev.compat.cuda.files, ...prev.compat.host.files, ...prev.policy.files].map((f) => [f.path, f.sha256]));
  const unchanged = (files: string[]) => files.every((f) => fs.existsSync(path.join(repoRoot, f)) && prevPins.get(f) === sha(path.join(repoRoot, f)));
  // the dataset export's evidence (Phase 5's A10) is fresh in P5 (the dataset tests, v2 and v3), as in Phase 12
  const groups: { re: RegExp; files: string[]; why: string }[] = [
    { re: /\] E2 job isolation/, files: ['src/gpu-jobs/jobs.ts', 'src/gpu-jobs/lock.ts', 'src/gpu-jobs/cli.ts'], why: 'the job module unchanged' }
  ];
  let n = 0;

  for (const g of groups) {
    const cond = unchanged(g.files);

    for (const e of prev.evidence.filter((x) => g.re.test(x.name))) {
      const f = path.join(repoRoot, e.path);
      const ok = e.pass && cond && fs.existsSync(f) && sha(f) === e.sha256;
      const name = e.name.replace('[carried from research/gpu-phase6 via gpu-phase7, gpu-phase9, gpu-phase11 and gpu-phase12]', '[carried from research/gpu-phase6 via gpu-phase7, gpu-phase9, gpu-phase11, gpu-phase12 and gpu-phase13]');

      n++;
      gate(name, f, ok, ok ? '' : `${e.path} changed or missing, or ${g.why} does not hold`);
    }
  }
  gate('S2 the carried set: Phase 6 E2 (1 entry, the job module unchanged); the dataset export’s tests are fresh in P5 (dataset.ts unchanged since Phase 12)', null, n === 1, `${n} entries`);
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

  for (const x of fs.existsSync(pdir) ? fs.readdirSync(pdir).filter((x) => x.endsWith('.json') && x !== 'SUMMARY.json' && x !== 'POOL-SUMMARY.json' && x !== 'CAP-SUMMARY.json' && x !== 'COOLDOWN-SUMMARY.json') : []) check(path.join(pdir, x));
  for (const j of fs.existsSync(R('jobs')) ? fs.readdirSync(R('jobs')).filter((j) => /^(a3|a2|mini|emmini|pm|pm4|cm|cdm)-/.test(j)) : [])
    if (fs.existsSync(R(`jobs/${j}/profile.json`))) check(R(`jobs/${j}/profile.json`));
  for (const f of ['parity/finalists.json', 'policy/negative-final.json', 'qualify/mini-risk.json', 'qualify/emmini.json', 'qualify/poolmini.json', 'risk-parity/edge-D21.json', 'risk-parity/edge-D24.json', 'risk-parity/finalists-D24.json', 'risk-parity/random-D19.json', 'risk-parity/em-random-D19.json', 'risk-parity/em-finalists-D24.json', 'anchors/anchors.json', 'boundary/census.json', 'boundary/pool-census.json', 'boundary/cap-census.json', 'boundary/cooldown-census.json', 'msd1/off-identity.json', 'qualify/capmini.json', 'qualify/cdmini.json', 'pool-dataset-identity.json', 'overlap/overlap-D19.json', 'overlap/overlap-D24.json', 'throughput/legacy.json', 'throughput/pool.json', 'throughput/pool-cap.json', 'throughput/pool-cooldown.json']) check(R(f));
  gate(`A0 engine runtime: every parity run (legacy, pool, cap and cooldown), job, the finalists, the risk parity, Q1–Q5, the anchors, the censuses (CB and CDB included), MO, PD, PO, the throughput and the negative suite ran under ${ENGINE_FLAG}; this generator too`, null, n >= 560 && bad.length === 0 && engineRuntime().maglev === 'disabled', `${n} records; not disabled: ${bad.slice(0, 6).join(', ') || 'none'}`);
}

// ----- B1 the final binary -----
{
  const f = R('final-binary.json');
  const s = read<{ binary: { sha256: string }; compat: { digest: string }; reproducible: boolean; testBinaries: { dev: string; perturbed: string; stale: string }; kernels: { phase13Binary: { sha256: string }; differFromPhase13: boolean; resources: { gb14: Record<string, { local: number }> } } }>(f);

  gate(
    'B1 final binary gb14 (reproducible; built from this tree; its test builds; the device code differs from the accepted gb13 by design: the CUDA sources changed; no kernel uses local memory)',
    f,
    !!s && s.binary.sha256 === binarySha && s.compat.digest === m.digest && s.reproducible && s.testBinaries.dev === binarySha && s.testBinaries.perturbed !== binarySha && s.testBinaries.stale !== binarySha && s.kernels.phase13Binary.sha256 === prev.binary.sha256 && s.kernels.differFromPhase13 && Object.values(s.kernels.resources.gb14).every((r) => r.local === 0),
    s ? `binary ${s.binary.sha256.slice(0, 12)} vs server ${binarySha.slice(0, 12)}, digest ${s.compat.digest.slice(0, 12)} vs ${m.digest.slice(0, 12)}, reproducible ${s.reproducible}` : 'missing'
  );
}

// ----- D1 the GPU input: every real-data door's exported dataset = GPU Phase 9's (= Phase 7's) (tools/gpu-phase14/dataset-identity.ts) -----
{
  const f = R('dataset-identity.json');
  const s = read<{ pass: boolean; binarySha256: string; compared: number; identical: number; doors: string[]; emergencyRuns: { compared: number; identical: number } }>(f);

  gate(
    'D1 GPU dataset identity: every real-data door of the parity campaign (the development doors D19-D24, the regime windows and episodes inside 2016-2024; no FULL door, no 2025 episode), with and without emergency policies, exports byte for byte the dataset GPU Phase 9 (= Phase 7) accepted',
    f,
    !!s && s.pass && s.binarySha256 === binarySha && s.compared === 31 && s.identical === s.compared && s.emergencyRuns.compared === 29 && s.emergencyRuns.identical === s.emergencyRuns.compared && ['D19', 'D21', 'D23', 'D24'].every((d) => s.doors.includes(d)) && !s.doors.includes('FULL'),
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

// ----- CA the capped pool parity campaign; CB the planted scenarios and the census; MO the multi-security OFF identity -----
{
  const f = R('parity/final/CAP-SUMMARY.json');
  const s = read<{ pass: boolean; checks: Record<string, boolean>; binaries: string[]; totals: { evaluations: number; unique: number; mismatches: number; violations: number } }>(f);

  gate(
    'CA capped pool parity campaign through the final host path: >= 100,000 unique seeded capped pool candidates (cap modes mixed, all, first, common, single; sizes 1-5; synthetic dense and sparse, boundary and real D19-D24 doors; every pool option set; emergency policies mixed in; book and tie orders; determinism), zero mismatches, zero cap invariant violations on the GPU outputs, every five-book slot with funded and virtual cap exits, day N and weekend/holiday shifts, the at-open classes, every hold policy, emergency books, re-entries, every A04 grid value',
    f,
    !!s && s.pass && Object.values(s.checks).every(Boolean) && s.binaries.length === 1 && s.binaries[0] === binarySha && s.totals.mismatches === 0 && s.totals.violations === 0 && s.totals.unique >= 100_000,
    s ? `evaluations ${s.totals.evaluations}, unique ${s.totals.unique}, mismatches ${s.totals.mismatches}, violations ${s.totals.violations}, failing ${Object.entries(s.checks).filter(([, v]) => !v).map(([k]) => k).join(',') || 'none'}` : 'missing'
  );
  const b = R('boundary/cap-census.json');
  const c = read<{ pass: boolean; binary: { sha256: string }; planted: { pass: boolean }[]; census: { exits: number; violations: number }; checks: Record<string, boolean> }>(b);

  gate(
    'CB the cap census: every planted scenario (each at-open class and E4 tie, the pre-empted decisions, day N vs N-1, weekend, holiday, early close, missing opening minute, adaptive hold, the emergency window at H(s), continuation, decline gate, zero net, the same-instant refusal, a refused book capped) CPU = GPU with the expected exit; the CPU census of seeded capped candidates (synthetic and real D24) without violation',
    b,
    !!c && c.pass && c.binary.sha256 === binarySha && c.planted.length >= 25 && c.planted.every((x) => x.pass) && c.census.exits >= 2000 && c.census.violations === 0 && Object.values(c.checks).every(Boolean),
    c ? `planted ${c.planted.filter((x) => x.pass).length}/${c.planted.length}, census exits ${c.census.exits}, violations ${c.census.violations}` : 'missing'
  );
  const o = R('msd1/off-identity.json');
  const y = read<{ pass: boolean; binary: { sha256: string }; counts: { a03: number; a01: number; pools: number; a04Arms: number; a04CpuChecked: number }; checks: Record<string, boolean> }>(o);

  gate(
    'MO OFF identity of the multi-security study, COPX-free (COPX excluded by the owner): the 18 COPX-free A01 frozen candidates (one-book pools: centre net, drawdown, lots exactly, the envelope within A03 P0-EQ’s relative 1e-9), both rows of all 56 COPX-free A03 pools (identity, every sealed centre field, the envelope bit for bit; GPU = CPU) and every A04 S1 arm of those pools (OFF and every common and single cap: A04’s sealed bit-exact detail-record hash and envelope; the CPU reference for the A04D grid’s common caps of every primary row) on the final binary; omitted = explicit OFF for the cap and the cooldown',
    o,
    !!y && y.pass && y.binary.sha256 === binarySha && y.counts.a01 === 18 && y.counts.a03 >= 100 && y.counts.pools === 56 && y.counts.a04Arms >= 3000 && y.counts.a04CpuChecked === 224 && Object.values(y.checks).every(Boolean),
    y ? JSON.stringify(y.counts) : 'missing'
  );
}

// ----- CDA the cooled pool parity campaign; CDB the planted cooldown scenarios and the CPU census -----
{
  const f = R('parity/final/COOLDOWN-SUMMARY.json');
  const s = read<{ pass: boolean; checks: Record<string, boolean>; binaries: string[]; totals: { evaluations: number; unique: number; mismatches: number; violations: number; capViolations: number; refused: number; armed: number } }>(f);

  gate(
    'CDA cooled pool parity campaign through the final host path: >= 100,000 unique seeded cooled pool candidates (cooldown modes mixed, all, first, common, single over capped books; sizes 1-5; synthetic dense and sparse, boundary and real COPX-free D19-D24 doors; every pool option set; emergency policies mixed in; book and tie orders; determinism), zero mismatches (records, books, pooled replays with their funding logs, envelopes), zero window violations on the GPU’s own funding logs, record counters = funding logs, every five-book slot armed and refusing, binding and occupied refusals, several refusals per window, the expiry open, a blackout inside a window, windows past the door end, emergency books, other books granted inside a window, virtual cap exits never arming, the A04D grid',
    f,
    !!s && s.pass && Object.values(s.checks).every(Boolean) && s.binaries.length === 1 && s.binaries[0] === binarySha && s.totals.mismatches === 0 && s.totals.violations === 0 && s.totals.capViolations === 0 && s.totals.unique >= 100_000,
    s ? `evaluations ${s.totals.evaluations}, unique ${s.totals.unique}, mismatches ${s.totals.mismatches}, violations ${s.totals.violations}, refused ${s.totals.refused}, armed ${s.totals.armed}, failing ${Object.entries(s.checks).filter(([, v]) => !v).map(([k]) => k).join(',') || 'none'}` : 'missing'
  );
  const b = R('boundary/cooldown-census.json');
  const c = read<{ pass: boolean; binary: { sha256: string }; search: { missing: string[] }; planted: { name: string; optional: boolean; pass: boolean }[]; census: { windows: number; refusals: number; violations: number; oracleMismatches: number }; checks: Record<string, boolean> }>(b);

  gate(
    'CDB the cooldown census: every required planted class (profitable and losing funded cap exits arming, several refusals in one window, the expiry open with its N + 1 twin refused, the last window session, a holiday, an early close and a one-minute session inside a window, a window past the door end, another book granted inside a window, a refusal while another book holds the slot, virtual-only and non-cap exits never arming, a cooled emergency book, a blackout inside a window, a decision at a funded cap-exit instant) CPU = GPU with the class and the window rule on the GPU outputs and the books unchanged; the CPU census (synthetic and real D24) without violation, counter mismatch, book change or removal-oracle difference',
    b,
    !!c && c.pass && c.binary.sha256 === binarySha && c.planted.filter((x) => !x.optional).length >= 16 && c.planted.filter((x) => !x.optional).every((x) => x.pass) && c.census.windows >= 2000 && c.census.refusals >= 1000 && c.census.violations === 0 && c.census.oracleMismatches === 0 && Object.values(c.checks).every(Boolean),
    c ? `planted ${c.planted.filter((x) => x.pass).length}/${c.planted.length} (missing ${c.search.missing.join(',') || 'none'}), census windows ${c.census.windows}, refusals ${c.census.refusals}, violations ${c.census.violations}` : 'missing'
  );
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
// ----- A4-EM the fixed-seed emergency mini-optimization (tools/gpu-phase14/emmini.ts) -----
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
// ----- PM the fixed-seed D1-pool mini-optimization (tools/gpu-phase14/poolmini.ts, five books, real D19) -----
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
// ----- CM the fixed-seed CAPPED pool mini-optimization (tools/gpu-phase14/poolmini.ts --pm-domain capmixed / capfixed) -----
for (const [name, file, min] of [
  ['CM capped pool mini-optimization CPU = GPU (five books: per-book cap genes searchable with and without OFF, fixed and OFF, beside searchable phenotypes and emergency policies; ranking; neighbourhoods incl. the days steps)', 'compare/cm-gpu-vs-cpu.json', 300],
  ['CM capped pool mini-optimization serial path (host workers 0) = 8', 'compare/cm-w0-vs-w8.json', 300],
  ['CM capped pool mini-optimization stopped (exit 75) + resumed = uninterrupted', 'compare/cm-stopped-resumed-vs-ref.json', 300],
  ['CM capped pool mini-optimization SIGKILLed + resumed = uninterrupted', 'compare/cm-killed-resumed-vs-ref.json', 300],
  ['CM capped pool mini-optimization with fixed phenotypes and FIXED caps: CPU = GPU', 'compare/cm-fixed-gpu-vs-cpu.json', 40]
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; a: { backend: string }; b: { backend: string }; archivedEvaluations: { a: number } }>(f);
  const gpuSide = `${s?.a.backend ?? ''} ${s?.b.backend ?? ''}`;

  gate(name, f, !!s && s.identical && gpuSide.includes(final16) && s.envelopesStripped === null && (s?.archivedEvaluations.a ?? 0) >= min, s ? `identical ${s.identical}, evaluations ${s.archivedEvaluations.a}, backends ${gpuSide}` : 'missing');
}
// ----- CDM the fixed-seed COOLED pool mini-optimization (tools/gpu-phase14/poolmini.ts --pm-domain cdmixed / cdfixed) -----
for (const [name, file, min] of [
  ['CDM cooled pool mini-optimization CPU = GPU (five books: per-book cooldown genes searchable with and without OFF, fixed and OFF, conditional on the per-book cap genes, beside searchable phenotypes and emergency policies; ranking; neighbourhoods incl. the sessions steps)', 'compare/cdm-gpu-vs-cpu.json', 300],
  ['CDM cooled pool mini-optimization serial path (host workers 0) = 8', 'compare/cdm-w0-vs-w8.json', 300],
  ['CDM cooled pool mini-optimization stopped (exit 75) + resumed = uninterrupted', 'compare/cdm-stopped-resumed-vs-ref.json', 300],
  ['CDM cooled pool mini-optimization SIGKILLed + resumed = uninterrupted', 'compare/cdm-killed-resumed-vs-ref.json', 300],
  ['CDM cooled pool mini-optimization with fixed phenotypes and FIXED cooldowns: CPU = GPU', 'compare/cdm-fixed-gpu-vs-cpu.json', 40]
] as const) {
  const f = R(file);
  const s = read<{ identical: boolean; envelopesStripped: number | null; a: { backend: string }; b: { backend: string }; archivedEvaluations: { a: number } }>(f);
  const gpuSide = `${s?.a.backend ?? ''} ${s?.b.backend ?? ''}`;

  gate(name, f, !!s && s.identical && gpuSide.includes(final16) && s.envelopesStripped === null && (s?.archivedEvaluations.a ?? 0) >= min, s ? `identical ${s.identical}, evaluations ${s.archivedEvaluations.a}, backends ${gpuSide}` : 'missing');
}
for (const [name, file, min] of [
  ['Q1 qualification and ranking parity on the risk mini archives (both policies, every evaluation; CPU = GPU)', 'qualify/mini-risk.json', 20_000],
  ['Q2 qualification and ranking parity on the emergency mini archives (both policies, every evaluation with policies; CPU = GPU)', 'qualify/emmini.json', 300],
  ['Q3 qualification and ranking parity on the pool mini archives (both policies, every pool evaluation; CPU = GPU)', 'qualify/poolmini.json', 300],
  ['Q4 qualification and ranking parity on the capped pool mini archives (both policies, every capped pool evaluation; CPU = GPU)', 'qualify/capmini.json', 300],
  ['Q5 qualification and ranking parity on the cooled pool mini archives (both policies, every cooled pool evaluation; CPU = GPU)', 'qualify/cdmini.json', 300]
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
    'EM1 real-data anchors at the DEVELOPMENT endpoint only (MSD1 A04: VAL, FINAL and 2026-11-20 read sealed or later rows and are not run): N/original and N/emergency at 2024-12-31 = the sealed figures; production CPU = generic CPU = GPU (records, books, pool, envelope, counters); the generic run reproduces the sealed study details (2/2)',
    f,
    !!a && a.failures === 0 && a.binary.sha256 === binarySha && stages.length === 1 && stages[0] === 'DEV' &&
      a.results.every((r) => Object.values(r.gpu).every((g) => g.identical) && Object.values(r.genericEqualsProduction).every(Boolean)) &&
      a.results.every((r) => Object.values(r.sealedDetails).length === 2 && Object.values(r.sealedDetails).every((d) => d.identical)),
    a ? `failures ${a.failures}, stages ${stages.join(',')}` : 'missing'
  );
  const g = R('boundary/census.json');
  const c = read<{ pass: boolean; totals: { targets: number; exactLevelFills: number; aboveHeld: number; bad: number } }>(g);

  gate('EM2 one-ulp boundary census (8 boundary doors): planted lows exactly at, one ulp above and one ulp below the emergency level behave as the inclusive trigger requires; exact-level fills observed (the GPU equality on the same doors is part of A1)', g, !!c && c.pass && c.totals.bad === 0 && c.totals.exactLevelFills >= 100 && c.totals.aboveHeld >= 50, c ? JSON.stringify(c.totals) : 'missing');
}

// ----- A5 sanitizer; A6 bounded reliability -----
{
  const f = R('sanitizer-final/sanitizer.json');
  const s = read<{ binarySha256?: string; emergencySubjects?: number; rows: { tool: string; errors: number | null; subjects: number; identical: number; smoke: boolean; poolSubjects: number; poolCapSubjects?: number; poolCooldownSubjects?: number; poolIdentical: number }[] }>(f);
  const ok = !!s && s.binarySha256 === binarySha && (s.emergencySubjects ?? 0) > 0 && ['memcheck', 'racecheck', 'initcheck', 'synccheck'].every((t) => s.rows.some((r) => r.tool === t)) && s.rows.every((r) => r.errors === 0 && r.smoke && r.identical === r.subjects && r.poolSubjects >= 32 && (r.poolCapSubjects ?? 0) >= 16 && (r.poolCooldownSubjects ?? 0) >= 12 && r.poolIdentical === r.poolSubjects);

  gate('A5 compute-sanitizer (memcheck with leak check, racecheck, initcheck, synccheck) on the final binary, requests from the host path: the legacy batch (risk mode, emergency policies) and a five-book D1-pool batch (mixed policies, per-book caps, post-cap cooldowns on half the subjects, detail, risk, a disabled book, blackouts, periods) in one process', f, ok, s ? JSON.stringify(s.rows.map((r) => [r.tool, r.errors, r.identical, r.subjects, r.poolIdentical, r.poolSubjects, r.poolCooldownSubjects])) : 'missing');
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
  const t = read<{ pass: boolean; finished: string | null; started: string; binarySha256: string; failures: unknown[]; parity: { samples: number; mismatches: number }; repeat: { checks: number; mismatches: number }; evaluations: number; byDoor: Record<string, unknown>; cap?: { roundsMixed: number; roundsOff: number; cappedTasks: number }; cooldown?: { rounds: number; cooledTasks: number } }>(g);
  const tm = t?.finished ? (Date.parse(t.finished) - Date.parse(t.started)) / 60000 : 0;

  gate(
    'A6 bounded reliability run (p1, the FIVE-BOOK POOL process of Mode A: real COPX-free D19–D24 doors, every mix, door cycles with caps and post-cap cooldowns, caps only, and neither; no failure, CPU parity samples, repeatability)',
    g,
    !!t && t.pass && tm >= 30 && tm <= 75 && t.binarySha256 === binarySha && t.failures.length === 0 && t.parity.samples > 0 && t.parity.mismatches === 0 && t.repeat.checks > 0 && t.repeat.mismatches === 0 && Object.keys(t.byDoor).length === 4 && (t.cap?.roundsMixed ?? 0) > 0 && (t.cap?.roundsOff ?? 0) > 0 && (t.cap?.cappedTasks ?? 0) > 0 && (t.cooldown?.rounds ?? 0) > 0 && (t.cooldown?.cooledTasks ?? 0) > 0,
    t ? `minutes ${tm.toFixed(1)}, evaluations ${t.evaluations}, parity ${t.parity.samples}/${t.parity.mismatches}, repeat ${t.repeat.checks}/${t.repeat.mismatches}, cap rounds capped/off ${t.cap?.roundsMixed}/${t.cap?.roundsOff}, capped subjects ${t.cap?.cappedTasks}, cooled rounds ${t.cooldown?.rounds}, cooled subjects ${t.cooldown?.cooledTasks}` : 'missing'
  );
}

// ----- E3, E4 the negative and tamper suites on the final pinned files -----
const pinnedPaths = [...m.cpu.files, ...m.cuda.files, ...m.host.files, ...policy.files].map((f) => f.path);
const samePins = (commit: string | undefined) => !!commit && spawnSync('git', ['diff', '--quiet', commit, 'HEAD', '--', ...pinnedPaths], { cwd: repoRoot }).status === 0;
{
  const f = R('policy/negative-final.json');
  const s = read<{ pass: boolean; total: number; passed: number; head: string; binaries: { dev: string }; rows: { group: string }[] }>(f);

  gate('E3 negative tests on the final pinned files (final binary; job, runtime, risk-delivery, emergency, D1-pool, CAP and COOLDOWN cases included: invalid sessions and a cooldown without its cap refused before evaluation, raw pool and legacy batches with cooldowns refused by the server, the v7 and v6 servers, records without, with a malformed or with a cap-less cooldown capability, cooled positive controls)', f, !!s && s.pass && s.binaries.dev === binarySha && samePins(s.head) && s.rows.filter((r) => r.group === 'job').length >= 10 && s.rows.filter((r) => r.group === 'risk').length >= 6 && s.rows.filter((r) => r.group === 'emergency').length >= 18 && s.rows.filter((r) => r.group === 'pool').length >= 40 && s.rows.filter((r) => r.group === 'cap').length >= 20 && s.rows.filter((r) => r.group === 'cooldown').length >= 25, s ? `${s.passed}/${s.total} at ${s.head.slice(0, 12)}, pins equal ${samePins(s.head)}, emergency ${s.rows.filter((r) => r.group === 'emergency').length}, pool ${s.rows.filter((r) => r.group === 'pool').length}, cap ${s.rows.filter((r) => r.group === 'cap').length}, cooldown ${s.rows.filter((r) => r.group === 'cooldown').length}` : 'missing');
  const g = R('policy/tamper-final.json');
  const t = read<{ pass: boolean; cases: number; passed: number; baselineOk: boolean; head?: string; mainHead?: string; rows: { id: string }[] }>(g);
  const th = t?.head ?? t?.mainHead;

  gate('E4 source-tamper tests in a sandbox clone (T1-T36: the emergency cases T24-T27, the D1-pool cases T28-T31, the cap cases T32-T33 and the cooldown cases T34-T36 included; out-of-band pin)', g, !!t && t.pass && t.baselineOk && samePins(th) && t.cases >= 36 && ['T21', 'T22', 'T23', 'T24', 'T25', 'T26', 'T27', 'T28', 'T29', 'T30', 'T31', 'T32', 'T33', 'T34', 'T35', 'T36'].every((id) => t.rows.some((r) => r.id === id)), t ? `${t.passed}/${t.cases} at ${th?.slice(0, 12)}` : 'missing');
}

// ----- P2 the throughput of the OFF and ON paths (report-only: measured, never a pass/fail threshold) -----
{
  const f = R('throughput/legacy.json');
  const t = read<{ binary: { sha256: string }; rows: { failed: number }[]; summary: Record<string, unknown> }>(f);

  gate('P2 legacy-path throughput measured on the final binary (joint, two-book and one-book D1 topologies; emergency OFF / both / one book; the same tool and seeds as the before-change baseline; report-only)', f, !!t && t.binary.sha256 === binarySha && t.rows.length >= 24 && t.rows.every((r) => r.failed === 0) && Object.keys(t.summary).length === 8, t ? JSON.stringify(t.summary).slice(0, 200) : 'missing');
  const g = R('throughput/pool.json');
  const u = read<{ binary: { sha256: string }; rows: { failed: number }[]; summary: Record<string, unknown>; cpu: unknown[] }>(g);

  gate('P2 D1-pool throughput by size measured on the final binary (real D24 doors of 1–5 books; emergency OFF / all ON / mixed; caps OFF; the CPU reference beside it; report-only)', g, !!u && u.binary.sha256 === binarySha && u.rows.length >= 45 && u.rows.every((r) => r.failed === 0) && Object.keys(u.summary).length === 15 && u.cpu.length === 5, u ? JSON.stringify(u.summary).slice(0, 200) : 'missing');
  const gc = R('throughput/pool-cap.json');
  const uc = read<{ binary: { sha256: string }; capMode: string; rows: { failed: number }[]; summary: Record<string, unknown> }>(gc);

  gate('P2 D1-pool throughput by size WITH a cap on every book measured on the final binary (real D24 doors of 1–5 books; emergency OFF / all ON / mixed; report-only)', gc, !!uc && uc.binary.sha256 === binarySha && uc.capMode === 'all' && uc.rows.length >= 45 && uc.rows.every((r) => r.failed === 0), uc ? JSON.stringify(uc.summary).slice(0, 200) : 'missing');
  // GPU Phase 14: a cap AND a post-cap cooldown on every book; the before-change baseline (gb13 with Phase 13's own host
  // path and tools on the same COPX-free symbols, measured before the freeze from the base commit; report-only)
  const gd = R('throughput/pool-cooldown.json');
  const ud = read<{ binary: { sha256: string }; capMode: string; cdMode: string; rows: { failed: number }[]; summary: Record<string, unknown> }>(gd);

  gate('P2 D1-pool throughput by size WITH a cap and a post-cap cooldown on every book measured on the final binary (real COPX-free D24 doors of 1–5 books; emergency OFF / all ON / mixed; report-only)', gd, !!ud && ud.binary.sha256 === binarySha && ud.capMode === 'all' && ud.cdMode === 'all' && ud.rows.length >= 45 && ud.rows.every((r) => r.failed === 0), ud ? JSON.stringify(ud.summary).slice(0, 200) : 'missing');
  for (const x of ['legacy', 'pool', 'pool-cap']) {
    const h = R(`baseline/bench-gb13-${x}.json`);
    const v = read<{ binary: { sha256: string }; rows: { failed: number }[] }>(h);

    gate(`P2 the before-change baseline ${x} on gb13 (Phase 13's host path and tools at the base commit, the same COPX-free symbols; report-only)`, h, !!v && v.binary.sha256 === prev.binary.sha256 && v.rows.length >= 24 && v.rows.every((r) => r.failed === 0), v ? `${v.rows.length} rows` : 'missing');
  }
  // the sensitivity runs (five books, D24, mixed policies): batch sizes, host-worker counts, two concurrent processes
  for (const x of ['pool-batch-2048', 'pool-batch-32768', 'pool-hw-1', 'pool-hw-4', 'pool-hw-12', 'pool-conc-a', 'pool-conc-b']) {
    const h = R(`throughput/${x}.json`);
    const v = read<{ binary: { sha256: string }; rows: { failed: number }[] }>(h);

    gate(`P2 D1-pool sensitivity run ${x} measured on the final binary (report-only)`, h, !!v && v.binary.sha256 === binarySha && v.rows.length >= 3 && v.rows.every((r) => r.failed === 0), v ? `${v.rows.length} rows` : 'missing');
  }
}

// ----- E7–E10 suites, Strategy Lab, integrity -----
{
  // E7 adapted (PROTOCOL.md AD6): the portfolio parity replays catalog candidates through 2026 (not run); the change cannot
  // reach Strategy Lab: its import closure holds none of the changed source files
  const p = R('tests/strategy-lab-closure.json');
  const x = read<{ pass: boolean; summary: string; reached: string[] }>(p);

  gate('E7 Strategy Lab cannot be reached by the change: the import closure of every Strategy Lab server, runner and shared module contains none of the source files changed or added against the base commit (the portfolio parity replays 2026 data and is not run: MSD1 A04)', p, !!x && x.pass && x.reached.length === 0, x ? x.summary : 'missing');
  const f = R('tests/npm-test.json');
  const s = read<{ pass: boolean; summary: string; rootTsc: string }>(f);

  gate('E8 npm test inside the training-only sandbox: every test file of the changed code passes; the only failures are the record-in-force tests (before the record) and the predeclared data-bounded test files (they read market data past the 2024-12-31 cut or absent from the sandbox); not claimed as a full-suite pass', f, !!s && s.pass, s ? s.summary : 'missing');
  gate('E8 root TypeScript check: 0 errors', f, !!s && s.rootTsc === 'exit 0', s ? s.rootTsc.slice(0, 200) : 'missing');
  const g = R('tests/strategy-lab.json');
  const t = read<{ pass: boolean; summary: string }>(g);

  gate('E9 Strategy Lab (typecheck, lint, Vitest, build; the e2e suite reads the live data range and is not run: MSD1 A04)', g, !!t && t.pass, t ? t.summary : 'missing');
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
      'src/d1-pools/tests/poolDataset.test.ts',
      'src/d1-hold-cap/tests/book.test.ts',
      'src/d1-hold-cap/tests/pool.test.ts',
      'src/d1-hold-cap/tests/domain.test.ts',
      'src/d1-cap-cooldown/tests/pool.test.ts',
      'src/d1-cap-cooldown/tests/domain.test.ts',
      'src/d1-cap-cooldown/tests/gpu-interface.test.ts'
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
  gate('P5 policy, enforcement, layout, host-pipeline, dataset (v2 and v3: golden bytes, write-once, conflicts, invalid caches, killed writers, concurrent writers and readers), jobs, risk-envelope, emergency, D1-pool, CAP and COOLDOWN tests (before the record: only the record-in-force tests may fail)', dry ? null : f, /# pass [1-9]/.test(r.stdout) && expectedStale && failing.length <= 2, failing.join(' | ') || 'all pass');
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
    emergency: fullSearchDomain(['D1:AAA', 'D1:BBB', 'D1:CCC', 'D1:DDD', 'D1:EEE'], true),
    // GPU Phase 13: every book's unconditional maximum hold searchable over the A04 grid with OFF
    cap: { version: 1, books: Object.fromEntries(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((x) => [`D1:${x}`, { mode: 'search', allowOff: true, days: [...A04_CAP_GRID] }])) },
    // GPU Phase 14: every book's post-cap reentry cooldown searchable over the A04D grid with OFF
    cooldown: { version: 1, books: Object.fromEntries(['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((x) => [`D1:${x}`, { mode: 'search', allowOff: true, sessions: [...A04D_COOLDOWN_GRID] }])) }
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
    name: 'Assignment 3 genome ∪ risk-envelope pilot domain (NL0 controls grid) ∪ the per-D1-book emergency protection over its whole supported domain (both D1 books, every family, T 700…1000 bps step 25, n 1…10, r 100…800 bps step 50; GPU Phase 11); the risk-envelope inputs delivered through EvalLab items with risk: true (GPU Phase 7); ∪ the D1-only shared-capital pool of 1–5 books (GPU Phase 12): every book searchable over Assignment 3’s structures and boxes or fixed, each with its own emergency policy OFF / fixed / searchable over the whole supported domain, every pool option, explicit book and tie orders; ∪ the unconditional maximum hold per D1-pool book (GPU Phase 13, MSD1 A04): OFF / fixed / searchable per book, 1 … 3,650 calendar days; ∪ the post-cap reentry cooldown per D1-pool book (GPU Phase 14, MSD1 A04D): OFF / fixed / searchable per book, conditional on the book’s cap, 1 … 252 exchange trading sessions, triggered by a funded unconditional-maximum-hold exit',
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
    datasetVersion: DATASET_VERSION_POOL,
    holdCap: {
      kind: 'unconditional maximum hold',
      version: CAP_VERSION,
      minDays: CAP_MIN_DAYS,
      maxDays: CAP_MAX_DAYS,
      modes: ['off', 'fixed', 'search'],
      topologies: 'd1-only pools'
    },
    capCooldown: {
      kind: 'post-cap reentry cooldown',
      version: COOLDOWN_VERSION,
      minSessions: COOLDOWN_MIN_SESSIONS,
      maxSessions: COOLDOWN_MAX_SESSIONS,
      unit: 'exchange trading sessions',
      trigger: 'funded unconditional maximum hold exit',
      modes: ['off', 'fixed', 'search'],
      requires: 'holdCap',
      topologies: 'd1-only pools'
    }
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
