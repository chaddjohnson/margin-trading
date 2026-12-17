// Storage Maintenance 02 copy (import path: the staged-stop branch's store.ts beside it). Maintenance 01 (2026-12-05): consumer-readability check of a RESTORED job archive. It opens the archive with the
// project's own reader (src/growth140-vgt-s8m/store.ts `Store`, read-only, the class every EvalLab archive is written
// with) and recomputes the archive digest exactly as tools/gpu-phase{3,4,5}/archive-digest.ts does — rows, configs and
// the sha256 over the sorted `key=sha256(encode(value))[0:20]` lines — WITHOUT writing any raw dump. The caller compares
// the output with the phase's committed archive-digest.json. Reads only the given file; evaluates nothing.
//   node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning \
//     docs/storage-cleanup/2026-12-05/tools/consumer-digest.ts <restored archive.sqlite> [store|json]
// Encoding (default `store`): the store's encode (±Infinity/NaN kept distinct), as every archive-digest tool since
// Phase 2's final G7 run. `json` = plain JSON.stringify (±Infinity/NaN -> null), the documented algorithm of Phase 2's
// development runs g7 and g7p (research/gpu-phase2/RESEARCH_RECOVERY.md: "G7 runs g7 and g7p hashed archive rows with
// plain JSON.stringify (±Inf/NaN → null) ... the final G7 (g7f) hashes in the store's encoding").
import { createHash } from 'node:crypto';
import { Store, encode } from './store.ts';

const file = process.argv[2]!;
const encoding = process.argv[3] ?? 'store';
if (encoding !== 'store' && encoding !== 'json') throw new Error(`unknown encoding ${encoding}`);
const enc = (v: unknown) => (encoding === 'json' ? JSON.stringify(v) : encode(v));
const store = new Store(file, { binding: {}, lruCapacity: 1, commitRows: 1, commitMs: 1, readOnly: true });
const out: Record<string, unknown> = { encoding };

for (const table of ['points', 'configs'] as const) {
  const hashes = new Map<string, string>();

  for (const [k, v] of store.iterate(table)) hashes.set(k, createHash('sha256').update(enc(v)).digest('hex').slice(0, 20));
  const keys = [...hashes.keys()].sort();
  const d = createHash('sha256');

  keys.forEach((k, i) => d.update(`${i ? '\n' : ''}${k}=${hashes.get(k)}`));
  if (table === 'points') [out.rows, out.rowsSha256] = [keys.length, d.digest('hex')];
  else [out.configs, out.configsSha256] = [keys.length, d.digest('hex')];
}
store.close();
console.log(JSON.stringify(out));
