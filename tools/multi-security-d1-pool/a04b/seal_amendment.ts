// MSD1-A04B: seal a code amendment record (results/amendments/<id>.json) with the frozen and the amended code digests and
// the changed closure files; the runner then accepts the amended digest (main.ts requireFreeze).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a04b/seal_amendment.ts <id> "<summary>"
import path from 'node:path';
import { a04bResults, freezeFileA04B } from '../../../src/multi-security-d1-pool-a04b/context.ts';
import { codeDigestA04B, codeFilesA04B, headCommit, isCommitted, readSealedA04B, sealA04B, sha256File } from '../../../src/multi-security-d1-pool-a04b/records.ts';
import { repoRoot } from '../../../src/multi-security-d1-pool/context.ts';

const [id, summary] = process.argv.slice(2);

if (!id || !summary) throw new Error('usage: <id> <summary>');

const f = readSealedA04B<{ codeDigest: string; codeFiles: string[] }>(freezeFileA04B);
const files = codeFilesA04B();

for (const x of files) if (!isCommitted(path.join(repoRoot, x))) throw new Error(`${x} is not committed`);
sealA04B(
  path.join(a04bResults, 'amendments', `${id}.json`),
  {
    kind: 'MSD1-A04B sealed code amendment',
    id,
    t: new Date().toISOString(),
    head: headCommit(),
    summary,
    frozenCodeDigest: f.codeDigest,
    codeDigest: codeDigestA04B(),
    files: files.map((x) => ({ file: x, sha256: sha256File(path.join(repoRoot, x)) })),
    addedFiles: files.filter((x) => !f.codeFiles.includes(x)),
    removedFiles: f.codeFiles.filter((x) => !files.includes(x))
  },
  `amendment:${id}`
);
console.log(JSON.stringify({ id, frozen: f.codeDigest, amended: codeDigestA04B() }));
