// MSD1-SD04 code-digest check (read-only; purpose diagnostic): the evaluation code digest (the import closure of
// src/multi-security-d1-pool-sd04/main.ts, records.ts codeDigest) must equal the AM4 freeze's and code amendment A3's.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     tools/multi-security-d1-pool/sd04/digest_check.ts
import fs from 'node:fs';
import path from 'node:path';
import { resultsDir } from '../../../src/multi-security-d1-pool-sd04/context.ts';
import { codeDigest } from '../../../src/multi-security-d1-pool-sd04/records.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official)');

const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(resultsDir, f), 'utf8')) as T;
const freeze = read<{ codeDigest: string }>('protocol-freeze-AM4.json');
const a3 = read<{ to: string }>('amendments/A3.json');
const now = codeDigest();
const ok = now === freeze.codeDigest && now === a3.to;

console.log(JSON.stringify({ now, am4Freeze: freeze.codeDigest, a3To: a3.to, ok }, null, 1));
process.exitCode = ok ? 0 : 1;
