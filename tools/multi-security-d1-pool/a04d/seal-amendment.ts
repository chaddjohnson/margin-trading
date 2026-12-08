// MSD1-A04D sealed code amendment (PROTOCOL.md §13: "a code change to the closure after the freeze needs a sealed code
// amendment (results/amendments/) before any official stage continues"). Evaluates nothing, opens no door, reads no market
// data. It records the frozen and the amended code digest of the import closure of src/multi-security-d1-pool-a04d/main.ts,
// every closure file whose content differs from the committed HEAD (old and new sha256), the sealed records that exist,
// the ledger total and the explanation in AMENDMENTS.md; main.ts's freeze guard then accepts the amended digest.
// Run (repo root): GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types \
//   tools/multi-security-d1-pool/a04d/seal-amendment.ts --id AM1 --summary "<one line>" [--evidence <path> ...]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { a04dResults, freezeFileA04D, repoRoot } from '../../../src/multi-security-d1-pool-a04d/context.ts';
import {
  codeDigestA04D,
  codeFilesA04D,
  ledgerUsed,
  readSealedA04D,
  rel,
  sealA04D,
  sha256File,
  sha256Text
} from '../../../src/multi-security-d1-pool-a04d/records.ts';

const argv = process.argv.slice(2);
const opt = (k: string) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : undefined);
const many = (k: string) => argv.flatMap((x, i) => (x === `--${k}` && argv[i + 1] ? [argv[i + 1]!] : []));
const id = opt('id');
const summary = opt('summary');

if (!id || !/^AM\d+$/.test(id) || !summary) throw new Error('usage: --id AM<n> --summary "<text>" [--evidence <path>]');

const out = path.join(a04dResults, 'amendments', `${id}.json`);
const freeze = readSealedA04D<{ codeDigest: string; head: string }>(freezeFileA04D);
const prior = fs.existsSync(path.dirname(out))
  ? fs
      .readdirSync(path.dirname(out))
      .map((x) => readSealedA04D<{ id: string; codeDigest: string }>(path.join(path.dirname(out), x)))
  : [];
const git = (...a: string[]) => execFileSync('git', a, { cwd: repoRoot, encoding: 'utf8' });
const headOf = (f: string) => {
  try {
    return sha256Text(git('show', `HEAD:${f}`));
  } catch {
    return null; // a new file of the closure
  }
};
const files = codeFilesA04D();
const changed = files
  .map((f) => ({ file: f, head: headOf(f), now: sha256File(path.join(repoRoot, f)) }))
  .filter((x) => x.head !== x.now);
const digest = codeDigestA04D();

if (changed.length === 0) throw new Error('no closure file differs from HEAD: nothing to amend');
if (digest === freeze.codeDigest || prior.some((p) => p.codeDigest === digest))
  throw new Error(`the code digest ${digest.slice(0, 16)} is already accepted`);

const sealedIn = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);

        if (e.isDirectory()) return ['jobs', 'superseded', 'amendments'].includes(e.name) ? [] : sealedIn(p);
        return e.name.endsWith('.json') && (fs.statSync(p).mode & 0o222) === 0 ? [rel(p)] : [];
      })
    : [];
const existing = sealedIn(a04dResults);
const byStage: Record<string, number> = {};

for (const f of existing) {
  const s = path.relative(rel(a04dResults), f).split(path.sep)[0]!;

  byStage[s] = (byStage[s] ?? 0) + 1;
}

const sha = sealA04D(
  out,
  {
    kind: 'MSD1-A04D sealed code amendment',
    id,
    t: new Date().toISOString(),
    summary,
    explanation: 'research/multi-security-d1-pool/assignment04d/AMENDMENTS.md',
    frozenCodeDigest: freeze.codeDigest,
    priorAmendments: prior.map((p) => ({ id: p.id, codeDigest: p.codeDigest })),
    codeDigest: digest,
    closureFiles: files.length,
    changed,
    head: git('rev-parse', 'HEAD').trim(),
    resultsExisting: { sealedRecords: existing.length, byStage, ledgerRequested: ledgerUsed() },
    evidence: many('evidence').map((p) => ({ path: p, exists: fs.existsSync(path.join(repoRoot, p)) })),
    rule: 'no grid, arm, rule, threshold, seed, budget or subject change; criteria never loosened (PROTOCOL.md §13)'
  },
  `amendment ${id}`
);

console.log(JSON.stringify({ sealed: rel(out), sha256: sha, codeDigest: digest, changed }, null, 1));
