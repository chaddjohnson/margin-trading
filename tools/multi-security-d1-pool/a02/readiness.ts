// MSD1-A02 GPU readiness checks (brief §5; no GPU session, no evaluation of any MSD1 candidate): (1) the documented MSD1
// adapter example (docs/gpu/examples/msd1-pool-adapter.example.ts) run as documented on its synthetic door; (2) for every
// domain KIND the later assignments would use, the reachable gate features (d1PoolDomain, as openOfficialGpuSession
// derives them) against the record's capability mask and the compiled SUPPORTED mask, and the pool size against the
// record's poolCapability (poolCapabilityProblem) — the A03 fixed primaries with emergency OFF, every emergency mask
// size, a non-lexical tie order, and an A05-shaped domain (every book's D1 searchable, emergency searchable).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/readiness.ts
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { type AcceptanceRecord, poolCapabilityProblem } from '../../../src/gpu-backend/acceptance.ts';
import { d1PoolDomain } from '../../../src/gpu-backend/domain.ts';
import { SUPPORTED, featureNames } from '../../../src/gpu-backend/layout.ts';
import { fullSearchDomain } from '../../../src/d1-emergency/domain.ts';
import { canonicalPoolDomain, fixedPoolDomain, poolDomainCount, poolDomainHash, poolGenes } from '../../../src/d1-pools/genome.ts';
import { bookIdsOf } from '../../../src/d1-pools/topology.ts';
import { admitPool } from '../../../src/multi-security-d1-pool-a02/pools.ts';
import { a02Results, frozenCandidates, poolCandidateOf, repoRoot, requireDiagnostic, writeJson } from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/readiness.ts');

const record = JSON.parse(fs.readFileSync(path.join(repoRoot, 'config/gpu-backend/acceptance.json'), 'utf8')) as AcceptanceRecord;
const capMask = BigInt(`0x${record.capabilities}`);
const P = (s: string) => frozenCandidates().find((f) => f.symbol === s && f.role === 'P')!;
const POLICY = { family: 'AND', tBps: 975, n: 1, rBps: 100 } as const;

// (1) the documented adapter example, exactly as its header documents (purpose cpu-reference)
const ex = spawnSync(process.execPath, ['--no-maglev', '--experimental-transform-types', '--disable-warning=ExperimentalWarning', 'docs/gpu/examples/msd1-pool-adapter.example.ts', '--symbols', 'COPX,ITB,DE,DIS,IYT', '--ref', 'HEAD'], {
  cwd: repoRoot,
  encoding: 'utf8',
  env: { ...process.env, GPU_POLICY_PURPOSE: 'cpu-reference' }
});

// (2) capability coverage of the domain kinds
const check = (label: string, d: ReturnType<typeof canonicalPoolDomain>) => {
  const f = d1PoolDomain(d, { risk: true }).features;
  const books = d.topology.books.length;

  return {
    label,
    books,
    domainHash: poolDomainHash(d),
    genes: poolGenes(d).length,
    candidates: poolDomainCount(d),
    features: featureNames(f),
    withinRecordCapabilities: (f & ~capMask) === 0n,
    withinCompiledSupported: (f & ~SUPPORTED) === 0n,
    poolSizeProblem: poolCapabilityProblem(record, books)
  };
};
const five = ['COPX', 'DE', 'DIS', 'ITB', 'IYT'];
const primary = (syms: string[], tie?: string[]) => poolCandidateOf(syms.map(P), tie);
const em = (syms: string[]) => ({ version: 1 as const, books: Object.fromEntries(syms.map((s) => [`D1:${s}`, { mode: 'fixed' as const, policy: { ...POLICY } }])) });
const kinds = [
  check('A03 baseline: 2 fixed primaries, emergency OFF, lexical tie', fixedPoolDomain(primary(['COPX', 'DE']))),
  check('A03 baseline: 5 fixed primaries, emergency OFF, lexical tie', fixedPoolDomain(primary(five))),
  check('later tie sensitivity: 5 fixed primaries, reversed tie', fixedPoolDomain(primary(five, [...five].reverse()))),
  check('later emergency ablation: 5 fixed primaries, fixed policy on 1 book', fixedPoolDomain(primary(five), em(['COPX']) as never)),
  check('later emergency ablation: 5 fixed primaries, fixed policy on all 5 books', fixedPoolDomain(primary(five), em(five) as never)),
  (() => {
    const t = admitPool({ symbols: five });

    return check(
      'A05-shaped: 5 books, D1 searchable (Assignment 3 structures), emergency searchable incl. OFF',
      canonicalPoolDomain({ version: 1, topology: t, books: Object.fromEntries(bookIdsOf(t).map((b) => [b, { mode: 'search' }])), emergency: fullSearchDomain(bookIdsOf(t), true) })
    );
  })()
];

writeJson(path.join(a02Results, 'gpu-readiness', 'readiness.json'), {
  kind: 'MSD1-A02 GPU readiness checks (no GPU session; no MSD1 candidate evaluated)',
  finished: new Date().toISOString(),
  record: { sha256: '16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d', status: record.status, capabilities: record.capabilities, poolCapability: record.poolCapability, binary: record.binary, device: record.device },
  compiledSupported: SUPPORTED.toString(16),
  adapterExample: { command: 'GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types docs/gpu/examples/msd1-pool-adapter.example.ts --symbols COPX,ITB,DE,DIS,IYT --ref HEAD', status: ex.status, stdout: (() => { try { return JSON.parse(ex.stdout); } catch { return ex.stdout; } })(), stderr: ex.stderr.slice(0, 2000) },
  domainKinds: kinds,
  allCovered: kinds.every((k) => k.withinRecordCapabilities && k.withinCompiledSupported && k.poolSizeProblem === null),
  sizes: Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n, poolCapabilityProblem(record, n) ?? 'accepted']))
});
console.log(`adapter example exit ${ex.status}; domain kinds covered: ${kinds.every((k) => k.withinRecordCapabilities && k.withinCompiledSupported && k.poolSizeProblem === null)}`);
