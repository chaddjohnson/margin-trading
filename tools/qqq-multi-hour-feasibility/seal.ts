// Seals result records (standard §0.3): each file is made read-only (0444) and its sha256 appended to
// research/qqq-multi-hour-feasibility/results/seals.jsonl. A file already sealed with the same sha256 is skipped; a sealed
// file whose bytes changed is refused (never re-sealed).
//   node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/seal.ts <label> <file> …
//   node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/seal.ts --verify
import fs from 'node:fs';
import path from 'node:path';
import { rel, repoRoot, resultsDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { sha256Of } from '../../src/qqq-multi-hour-feasibility/guard.ts';

const ledger = path.join(resultsDir, 'seals.jsonl');
const seals = fs.existsSync(ledger)
  ? fs.readFileSync(ledger, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { at: string; label: string; file: string; sha256: string; bytes: number })
  : [];
const [first, ...rest] = process.argv.slice(2);

if (first === '--verify') {
  let bad = 0;

  for (const s of seals) {
    const f = path.join(repoRoot, s.file);
    const ok = fs.existsSync(f) && sha256Of(f) === s.sha256;
    const ro = ok && (fs.statSync(f).mode & 0o222) === 0;

    if (!ok || !ro) bad++;
    console.log(`${ok ? (ro ? 'ok      ' : 'WRITABLE') : 'CHANGED '} ${s.file}`);
  }
  console.log(`${seals.length - bad} of ${seals.length} seals verified`);
  process.exitCode = bad ? 1 : 0;
} else {
  if (!first || !rest.length) throw new Error('usage: seal.ts <label> <file> … | --verify');
  for (const file of rest) {
    const f = path.resolve(file);
    const r = rel(f);
    const sha = sha256Of(f);
    const prior = seals.find((s) => s.file === r);

    if (prior && prior.sha256 !== sha) throw new Error(`${r} was sealed with ${prior.sha256.slice(0, 12)}… and has changed: refused`);
    fs.chmodSync(f, 0o444);
    if (prior) {
      console.log(`already sealed ${r}`);
      continue;
    }

    const rec = { at: new Date().toISOString(), label: first, file: r, sha256: sha, bytes: fs.statSync(f).size };

    fs.appendFileSync(ledger, `${JSON.stringify(rec)}\n`);
    seals.push(rec);
    console.log(`sealed ${r} ${sha}`);
  }
}
