// MSD1-SD04 sealed records (SD03's records.ts pattern with SD04's paths): write-once files (mode 0444) logged with their
// sha256 in security-discovery04/results/seals.jsonl; large per-door records are sealed gzip JSON (`.json.gz`, level 9,
// deterministic header) — the sha256 is of the stored bytes; non-finite numbers use the store's "__Inf" / "__-Inf" /
// "__NaN" encoding and are decoded on read. The committed-record guard and the code digest (the import closure of
// src/multi-security-d1-pool-sd04/main.ts) are SD03's.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { writeAtomic } from '../growth140-vgt-s8m/checkpoint.ts';
import { decode as decodeStore } from '../growth140-vgt-s8m/store.ts';
import { importClosure, isSealed, readJson, sha256File, sha256Text, textOf } from '../vg-l0-full-joint/records.ts';
import { codeDir, repoRoot, sealsLog } from './context.ts';

export { importClosure, isSealed, readJson, sha256File, sha256Text, textOf };

export const rel = (file: string) => path.relative(repoRoot, file);
const isGz = (f: string) => f.endsWith('.gz');

export const seal = (file: string, value: unknown, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);

  const text = textOf(value);
  const bytes = isGz(file) ? zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 }) : Buffer.from(text, 'utf8');
  const tmp = `${file}.tmp-${process.pid}`;

  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (isGz(file)) {
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, file);
  } else writeAtomic(file, text);
  fs.chmodSync(file, 0o444);

  const sha = sha256File(file);

  fs.mkdirSync(path.dirname(sealsLog), { recursive: true });
  fs.appendFileSync(
    sealsLog,
    `${JSON.stringify({ t: new Date().toISOString(), stage, file: rel(file), sha256: sha, bytes: bytes.length })}\n`
  );
  return sha;
};

export const readSealed = <T>(file: string): T => {
  if (!isSealed(file)) throw new Error(`${rel(file)} is not sealed`);

  const raw = fs.readFileSync(file);

  return decodeStore<T>(isGz(file) ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8'));
};

export const sealedSha = (file: string): string | null => {
  if (!fs.existsSync(sealsLog)) return null;

  const r = rel(file);
  let sha: string | null = null;

  for (const l of fs.readFileSync(sealsLog, 'utf8').trim().split('\n').filter(Boolean)) {
    const s = JSON.parse(l) as { file: string; sha256: string };

    if (s.file === r) sha = s.sha256;
  }
  return sha;
};

export const verifySeals = () => {
  if (!fs.existsSync(sealsLog)) return { ok: 0, failed: [] as string[] };

  const failed: string[] = [];
  const lines = fs
    .readFileSync(sealsLog, 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { file: string; sha256: string });

  for (const s of lines) {
    const f = path.join(repoRoot, s.file);

    if (!fs.existsSync(f) || sha256File(f) !== s.sha256 || !isSealed(f)) failed.push(s.file);
  }
  return { ok: lines.length - failed.length, failed };
};

const git = (...args: string[]) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();

export const isCommitted = (file: string) => {
  const r = rel(file);

  try {
    execFileSync('git', ['ls-files', '--error-unmatch', '--', r], { cwd: repoRoot, stdio: 'ignore' });
    execFileSync('git', ['diff', '--quiet', 'HEAD', '--', r], { cwd: repoRoot, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
export const assertCommitted = (file: string) => {
  if (!isCommitted(file)) throw new Error(`${rel(file)} is not committed unchanged (the guard of the next stage)`);
};

export const headCommit = () => git('rev-parse', 'HEAD');
export const branchName = () => git('rev-parse', '--abbrev-ref', 'HEAD');

export const codeFiles = () => importClosure([path.join(codeDir, 'main.ts')]);
export const codeDigest = () =>
  sha256Text(
    codeFiles()
      .map((f) => `${f}:${sha256File(path.join(repoRoot, f))}`)
      .join('\n')
  );

export const dirtyCode = (studyFiles: readonly string[]) => {
  const files = [...codeFiles(), 'package.json', ...studyFiles];
  const out = git('status', '--porcelain', '--', ...files);

  return out ? out.split('\n') : [];
};
