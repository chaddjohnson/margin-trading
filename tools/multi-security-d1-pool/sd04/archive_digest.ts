// MSD1-SD04 (a copy of tools/multi-security-d1-pool/sd03/archive_digest.ts) consumer digest of a job archive (READ-ONLY; evaluates nothing): the archive opened with the project's own
// reader (src/growth140-vgt-s8m/store.ts Store, read-only — the class every EvalLab archive is written with), the rows and
// configs hashed as `key=sha256(encode(value))[0:20]` lines over sorted keys (Maintenance 01's consumer-digest.ts, store
// encoding). Used by jobzstd_a04d.py: once before compression (the reference) and on each batch's restored test copy.
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04d/archive_digest.ts <archive.sqlite>
import { createHash } from 'node:crypto';
import { Store, encode } from '../../../src/growth140-vgt-s8m/store.ts';

const file = process.argv[2]!;
const store = new Store(file, { binding: {}, lruCapacity: 1, commitRows: 1, commitMs: 1, readOnly: true });
const out: Record<string, unknown> = { encoding: 'store' };

for (const table of ['points', 'configs'] as const) {
  const hashes = new Map<string, string>();

  for (const [k, v] of store.iterate(table)) hashes.set(k, createHash('sha256').update(encode(v)).digest('hex').slice(0, 20));

  const keys = [...hashes.keys()].sort();
  const d = createHash('sha256');

  keys.forEach((k, i) => d.update(`${i ? '\n' : ''}${k}=${hashes.get(k)}`));
  if (table === 'points') [out.rows, out.rowsSha256] = [keys.length, d.digest('hex')];
  else [out.configs, out.configsSha256] = [keys.length, d.digest('hex')];
}
store.close();
console.log(JSON.stringify(out));
