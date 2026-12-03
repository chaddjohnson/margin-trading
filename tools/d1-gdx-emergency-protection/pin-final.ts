// S5a: the final vintage (PROTOCOL.md §4, §11): the latest common complete session of the canonical VGT and GDX files
// as they are now (no refresh, no append), each file's byte prefix through it (bytes, sha256), the check that the
// validation pins are still exact byte prefixes, and the split metadata. Sealed (and committed by the operator) before
// the FINAL door reads a byte of price data; the FINAL door refuses without it and without the sealed validation.
import fs from 'node:fs';
import path from 'node:path';
import { commonCompleteEndpoint, prefixThroughDate, verifyBytePin } from '../../src/lib/canonicalPrefix.ts';
import { readSplits } from '../../src/lib/corporateActions.ts';
import { files, isCommitted, isSealed } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { dataRoot, pins, repoRoot } from '../../src/d1-gdx-emergency-protection/context.ts';
import { gitHead, seal } from './common.ts';

if (!isSealed(files.validation) || !isCommitted(files.validation)) throw new Error('the validation record is not sealed and committed');
if (fs.existsSync(files.vintage)) throw new Error('the vintage record exists already');

const cc = commonCompleteEndpoint(['GDX', 'VGT'], dataRoot);
const endpoint = cc.endpoint;
const out: Record<string, unknown> = {};
const pinOut: Record<string, { bytes: number; sha256: string }> = {};

for (const s of ['GDX', 'VGT'] as const) {
  const file = path.join(dataRoot, s, 'data.csv');
  const val = verifyBytePin(file, pins.VAL[s], `${s} validation pin`); // still an exact byte prefix
  const through = prefixThroughDate(file, endpoint);

  pinOut[s] = { bytes: through.bytes, sha256: through.sha256 };
  out[s] = {
    file: `data/${s}/data.csv`,
    fileBytes: fs.statSync(file).size,
    prefix: pinOut[s],
    rows: through.rows,
    nextRowUtc: through.nextRowUtc,
    validationPinStillPrefix: val.laterBytes >= 0,
    split: readSplits().filter((x) => x.symbol === s)
  };
}

const record = {
  kind: 'd1gep final vintage',
  createdAt: new Date().toISOString(),
  head: gitHead(),
  rule: 'the latest common complete session of VGT and GDX in the canonical files as found (no refresh, no append), src/lib/canonicalPrefix.ts commonCompleteEndpoint',
  endpoint,
  limitedBy: cc.limitedBy,
  tail: cc.files.map((f) => ({ symbol: f.symbol, lastRowUtc: f.lastRowUtc, latestCompleteSession: f.latestCompleteSession, bytes: f.bytes })),
  pins: pinOut,
  files: out,
  validation: { file: path.relative(repoRoot, files.validation) }
};

console.log(JSON.stringify(record, null, 1));
if (process.argv.includes('--seal')) console.log('sealed', seal(files.vintage, record));
