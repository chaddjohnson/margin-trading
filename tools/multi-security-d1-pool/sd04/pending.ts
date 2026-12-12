// MSD1-SD04 controller helper (NON-OFFICIAL, purpose diagnostic; outside the code digest): prints the number of pending
// superset doors of a cutoff's round (stages.ts `pendingDoors`: A and B every door without a sealed record; C the doors of
// the sealed plan-C remainder without one). Reads file existence and the sealed plan only.
//
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     tools/multi-security-d1-pool/sd04/pending.ts --cutoff C19 --round A
import { type CutoffKey, cutoffKeys } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { pendingDoors } from '../../../src/multi-security-d1-pool-sd04/stages.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const c = opt('cutoff') as CutoffKey;
const r = opt('round') as 'A' | 'B' | 'C';

if (!cutoffKeys.includes(c) || !['A', 'B', 'C'].includes(r)) throw new Error('--cutoff C19|C21|C23|C24 --round A|B|C');
console.log(pendingDoors(c, r).length);
