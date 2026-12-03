// Shared helpers of the D1GEP runners: the evaluation-code digest, the storage guard, sealing.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, sealsFile, sha256, sha256File } from '../../src/d1-gdx-emergency-protection/context.ts';

// The frozen evaluation code: every file of src/d1-gdx-emergency-protection/ (tests included) and the row runners.
export const codeFiles = () => {
  const dir = path.join(repoRoot, 'src', 'd1-gdx-emergency-protection');
  const src = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.ts'))
    .map((e) => path.relative(repoRoot, path.join(e.parentPath, e.name)));
  const tools = ['common.ts', 'grid.ts', 'sandbox.sh', 'launch.sh'].map((f) => path.join('tools', 'd1-gdx-emergency-protection', f));

  return [...src, ...tools].sort();
};

export const codeDigest = () => {
  const files = codeFiles();

  return {
    digest: sha256(files.map((f) => `${f}:${sha256File(path.join(repoRoot, f))}`).join('\n')),
    files: files.map((f) => ({ file: f, sha256: sha256File(path.join(repoRoot, f)) }))
  };
};

export const MIN_FREE_GIB = 60;

export const freeGiB = (p = repoRoot) => {
  const s = fs.statfsSync(p);

  return (s.bavail * s.bsize) / 2 ** 30;
};

export const storageGuard = (what: string) => {
  const free = freeGiB();

  if (free < MIN_FREE_GIB) throw new Error(`${what}: storage guard — ${free.toFixed(1)} GiB free < ${MIN_FREE_GIB} GiB`);
  return free;
};

export const gitHead = () => {
  try {
    return execFileSync('git', ['--no-optional-locks', '-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
};

// Seal a record: write once, 0444, sha256 appended to results/seals.jsonl.
export const seal = (file: string, value: unknown) => {
  if (fs.existsSync(file)) throw new Error(`${path.relative(repoRoot, file)} already exists (a sealed record is written once)`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 1)}\n`);
  fs.chmodSync(file, 0o444);

  const h = sha256File(file);

  fs.mkdirSync(path.dirname(sealsFile), { recursive: true });
  fs.appendFileSync(sealsFile, `${JSON.stringify({ t: new Date().toISOString(), file: path.relative(repoRoot, file), sha256: h })}\n`);
  return h;
};

export const argOf = (name: string, dflt?: string) => {
  const i = process.argv.indexOf(`--${name}`);

  if (i < 0) {
    if (dflt === undefined) throw new Error(`missing --${name}`);
    return dflt;
  }
  return process.argv[i + 1]!;
};
