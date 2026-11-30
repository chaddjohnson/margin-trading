// Write-once sealed records of THIS study (results/seals.jsonl) and pinned reads of other studies' sealed records. Another
// study's records are read with their sha256 checked first, never written.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { decode, encode } from '../growth140-vgt-s8m/store.ts';
import { repoRoot, resultsDir, sealsLog } from './context.ts';

export const sha256Text = (text: string | Buffer) => createHash('sha256').update(text).digest('hex');
export const sha256File = (file: string) => sha256Text(fs.readFileSync(file));
export const rel = (file: string) => path.relative(repoRoot, file);

export const readPinned = <T>(file: string, sha256: string): T => {
  const text = fs.readFileSync(file, 'utf8');
  const got = sha256Text(text);

  if (got !== sha256) throw new Error(`${rel(file)}: sha256 ${got}, expected ${sha256}`);
  return decode<T>(text);
};

export const isSealed = (file: string) => fs.existsSync(file) && (fs.statSync(file).mode & 0o222) === 0;

// Write once (refuses to overwrite), make read-only (0444), append {file, sha256, label, t} to seals.jsonl.
export const sealText = (file: string, text: string, label: string) => {
  if (!path.resolve(file).startsWith(resultsDir + path.sep)) throw new Error(`refusing to seal outside ${rel(resultsDir)}`);
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: sealed records are write-once`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, text);
  fs.renameSync(`${file}.tmp`, file);
  fs.chmodSync(file, 0o444);

  const sha256 = sha256Text(text);

  fs.appendFileSync(sealsLog, `${JSON.stringify({ t: new Date().toISOString(), file: rel(file), sha256, label })}\n`);
  return sha256;
};
export const sealJson = (file: string, value: unknown, label: string) => sealText(file, `${encode(value)}\n`, label);

// Re-hash every sealed record of this study against seals.jsonl; returns the count verified (throws on the first problem).
export const verifySeals = () => {
  if (!fs.existsSync(sealsLog)) return 0;

  let n = 0;

  for (const line of fs.readFileSync(sealsLog, 'utf8').split('\n').filter(Boolean)) {
    const s = JSON.parse(line) as { file: string; sha256: string };
    const f = path.join(repoRoot, s.file);

    if (sha256File(f) !== s.sha256) throw new Error(`${s.file}: sha256 differs from its seal`);
    n++;
  }
  return n;
};
