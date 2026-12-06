// MSD1-A04B sealed records and code identity (A04's records.ts with A04B's paths). A sealed record is written once,
// atomically, made read-only (0444) and its sha256 appended to assignment04b/results/seals.jsonl (A01–A04 seal logs are
// never written). JSON in the store's encoding (non-finite numbers as "__Inf" / "__-Inf" / "__NaN").
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeAtomic } from '../growth140-vgt-s8m/checkpoint.ts';
import { decode as decodeStore } from '../growth140-vgt-s8m/store.ts';
import { importClosure, isSealed, sha256File, sha256Text, textOf } from '../multi-security-d1-pool/records.ts';
import { repoRoot } from '../multi-security-d1-pool/context.ts';
import { codeDirA04B, sealsLogA04B } from './context.ts';

export { isSealed, sha256File, sha256Text, textOf };

export const rel = (f: string) => path.relative(repoRoot, f);

export const sealA04B = (file: string, value: unknown, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);

  const text = textOf(value);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, text);
  fs.chmodSync(file, 0o444);

  const sha = sha256Text(text);

  fs.mkdirSync(path.dirname(sealsLogA04B), { recursive: true });
  fs.appendFileSync(
    sealsLogA04B,
    `${JSON.stringify({ t: new Date().toISOString(), stage, file: rel(file), sha256: sha, bytes: Buffer.byteLength(text) })}\n`
  );
  return sha;
};

// a text record (CSV) sealed as written
export const sealTextA04B = (file: string, text: string, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, text);
  fs.chmodSync(file, 0o444);

  const sha = sha256Text(text);

  fs.appendFileSync(
    sealsLogA04B,
    `${JSON.stringify({ t: new Date().toISOString(), stage, file: rel(file), sha256: sha, bytes: Buffer.byteLength(text) })}\n`
  );
  return sha;
};

export const readSealedA04B = <T>(file: string): T => {
  if (!isSealed(file)) throw new Error(`${rel(file)} is not sealed`);
  return decodeStore<T>(fs.readFileSync(file, 'utf8'));
};

export const verifySealsA04B = () => {
  if (!fs.existsSync(sealsLogA04B)) return { ok: 0, failed: [] as string[] };

  const lines = fs
    .readFileSync(sealsLogA04B, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { file: string; sha256: string });
  const failed = lines.filter((s) => {
    const f = path.join(repoRoot, s.file);

    return !fs.existsSync(f) || sha256File(f) !== s.sha256 || !isSealed(f);
  });

  return { ok: lines.length - failed.length, failed: failed.map((s) => s.file) };
};

export const codeFilesA04B = () => importClosure([path.join(codeDirA04B, 'main.ts')]);
export const codeDigestA04B = () =>
  sha256Text(
    codeFilesA04B()
      .map((f) => `${f}:${sha256File(path.join(repoRoot, f))}`)
      .join('\n')
  );

const git = (...args: string[]) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();

export const isCommitted = (file: string) => {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', '--', rel(file)], { cwd: repoRoot, stdio: 'ignore' });
    execFileSync('git', ['diff', '--quiet', 'HEAD', '--', rel(file)], { cwd: repoRoot, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
export const assertCommitted = (file: string) => {
  if (!isCommitted(file)) throw new Error(`${rel(file)} is not committed unchanged (the guard of the next stage)`);
};
export const headCommit = () => git('rev-parse', 'HEAD');
