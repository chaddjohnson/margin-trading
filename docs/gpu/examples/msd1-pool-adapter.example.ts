// docs/gpu/D1_POOLS.md §6 — an ILLUSTRATIVE adapter for a future assignment of the multi-security study
// (research/multi-security-d1-pool, "MSD1"). It is NOT part of that study, changes nothing in it and starts no research:
// it reads MSD1's sealed frozen_candidates.json READ-ONLY from its branch through git (never a checkout), maps each
// chosen symbol's frozen primary — which MSD1 recorded in the two-slot engine's VGT-named slot (cfg.d1.VGT, controls
// 'D1:VGT'; src/multi-security-d1-pool/context.ts) — to a FIXED book of an N-book D1 pool, attaches per-book emergency
// choices (fixed, searchable, OFF), and checks the result against the actual API: the domain canonicalizes, the fixed
// books carry no genes, the identities are stable, the gate's reachable features derive. The only evaluation is the CPU
// reference on a SYNTHETIC door with the same symbols (NON-OFFICIAL, purpose cpu-reference; no market data, no figure of
// any candidate). A real next assignment needs its own brief, protocol, standard adoption, authorization and the
// official gate (§4 of the guide); merging main alone activates nothing in MSD1's frozen protocol.
//   GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types docs/gpu/examples/msd1-pool-adapter.example.ts \
//     [--symbols COPX,ITB,DE,DIS,IYT] [--ref research/multi-security-d1-pool]
import { execFileSync } from 'node:child_process';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { d1PoolDomain } from '../../../src/gpu-backend/domain.ts';
import { featureNames } from '../../../src/gpu-backend/layout.ts';
import { fullSearchDomain } from '../../../src/d1-emergency/domain.ts';
import { topologyOf } from '../../../src/d1-pools/topology.ts';
import { candidateId } from '../../../src/d1-pools/config.ts';
import { type BookD1Mode, canonicalPoolDomain, decodePoolGenes, poolDomainCount, poolDomainHash, poolGenes, samplePoolGenes } from '../../../src/d1-pools/genome.ts';
import { evaluatePool } from '../../../src/d1-pools/evaluate.ts';
import { Rng, deriveSeed } from '../../../src/optimizer/rng.ts';
import { poolFixtureDoor } from '../../../src/gpu-phase12/fixtures.ts';

assertNonOfficialCpuRun('docs/gpu/examples/msd1-pool-adapter.example.ts');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const ref = opt('ref', 'research/multi-security-d1-pool');
const symbols = opt('symbols', 'COPX,ITB,DE,DIS,IYT').split(',');
type Frozen = { symbols: { symbol: string; status: string; candidates: { role: string; id: string; label: string; cfg: { d1: { VGT: unknown }; controls: { books: Record<string, unknown> } | null } }[] }[] };
const frozen = JSON.parse(execFileSync('git', ['show', `${ref}:research/multi-security-d1-pool/frozen_candidates.json`], { encoding: 'utf8' })) as Frozen;

// one FIXED book per symbol: its frozen primary's D1 phenotype and RC controls, moved from the 'VGT' engine slot to D1:<SYM>
const books: Record<string, BookD1Mode> = {};
const provenance: Record<string, string> = {};

for (const s of symbols) {
  const p = frozen.symbols.find((x) => x.symbol === s)?.candidates.find((c) => c.role === 'P');

  if (!p) throw new Error(`${s}: no frozen primary in ${ref}`);
  books[`D1:${s}`] = { mode: 'fixed', d1: p.cfg.d1.VGT as never, controls: (p.cfg.controls?.books['D1:VGT'] ?? null) as never };
  provenance[`D1:${s}`] = `${p.id} (${p.label})`;
}

const t = topologyOf(symbols); // book order = tie order = the listed order (a protocol fixes it explicitly)
const ids = t.books.map((b) => b.id);
// per-book emergency choices, for illustration: book 0 the N/emergency-style FIXED policy, book 1 searchable over the
// whole supported domain (OFF allowed), the others OFF (no entry)
const domain = canonicalPoolDomain({
  version: 1,
  topology: t,
  books,
  emergency: { version: 1, books: { [ids[0]!]: { mode: 'fixed', policy: { family: 'AND', tBps: 975, n: 1, rBps: 100 } }, [ids[1]!]: fullSearchDomain([ids[1]!], true).books[ids[1]!]! } }
});
const genes = poolGenes(domain); // only book 1's emergency genes: fixed books and OFF policies add none
const rng = new Rng(deriveSeed('docs', 'msd1-pool-adapter'));
const c = decodePoolGenes(domain, samplePoolGenes(domain, rng));
const door = poolFixtureDoor(11, { symbols, sessions: 300 }); // synthetic: same symbols, no market data
const rec = evaluatePool(door, c, {}, { cache: false }) as { id: string; lots: number };

console.log(
  JSON.stringify(
    {
      ref,
      symbols,
      provenance,
      domainHash: poolDomainHash(domain),
      genes: genes.map((g) => `${g.book}:${g.name}`),
      candidates: String(poolDomainCount(domain)),
      sampled: candidateId(c),
      features: featureNames(d1PoolDomain(domain, { risk: true }).features).join(' '),
      cpuFixture: { idIsCandidate: rec.id === candidateId(c), lots: rec.lots }
    },
    null,
    1
  )
);
