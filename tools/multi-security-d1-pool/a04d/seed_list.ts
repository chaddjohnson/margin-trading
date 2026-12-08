// MSD1-A04D exact seed list (brief §7). A04D draws no seed of its own: the instrument uses A03's matched rows
// (deriveSeed("multi-security-d1-pool", "a03", "nbhd", role, rep); the units digest sealed in results/protocol-freeze.json),
// the §6.2 subset and the §6.3 selection are deterministic by construction, and each job's gate derives its parity subjects
// from the job identity (recorded in its attestation). Prints the five family seeds and the freeze's units digest.
// Evaluates nothing, opens no door, reads no market data.
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04d/seed_list.ts > <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { deriveSeed } from '../../../src/optimizer/rng.ts';
import { a04dResults } from '../../../src/multi-security-d1-pool-a04d/context.ts';

const freeze = JSON.parse(fs.readFileSync(path.join(a04dResults, 'protocol-freeze.json'), 'utf8')) as {
  seeds: { units: { source: string; columns: number; rows: number; families: string[]; sha256: string }; own: string };
};
const families = [
  ['select', 1],
  ['select', 2],
  ['confirm', 1],
  ['confirm', 2],
  ['confirm', 3]
] as const;

console.log(
  JSON.stringify(
    {
      kind: 'MSD1-A04D seed list',
      derivation: 'deriveSeed("multi-security-d1-pool", "a03", "nbhd", role, rep) (src/optimizer/rng.ts: sha256 of the labels joined by "|", four little-endian uint32; sfc32)',
      families: families.map(([role, rep]) => ({ family: `${role}${rep}`, labels: ['multi-security-d1-pool', 'a03', 'nbhd', role, rep], seed: deriveSeed('multi-security-d1-pool', 'a03', 'nbhd', role, rep) })),
      units: freeze.seeds.units,
      own: freeze.seeds.own,
      subset: 'PROTOCOL.md §6.2: by construction (the pool index in its size stratum); no seed',
      selection: 'PROTOCOL.md §6.3: largest and smallest nominal Δnet per pool size (ties: the lower identity); no seed',
      gate: 'each job gate: 28 parity subjects + 1 smoke item derived from the job identity (recorded in each attestation)'
    },
    null,
    1
  )
);
