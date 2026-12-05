// MSD1-A03 sealed records, the evaluation ledger and the code digest. A sealed record is written once, atomically, made
// read-only (0444) and its sha256 appended to assignment03/results/seals.jsonl (A01's seals.jsonl is never written). The
// JSON encoding is the store's (non-finite numbers as "__Inf" / "__-Inf" / "__NaN"; readSealedA03 decodes them).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeAtomic } from '../growth140-vgt-s8m/checkpoint.ts';
import { decode as decodeStore } from '../growth140-vgt-s8m/store.ts';
import { importClosure, isSealed, sha256File, sha256Text, textOf } from '../multi-security-d1-pool/records.ts';
import { codeDirA03, ledgerFileA03, repoRoot, sealsLogA03 } from './context.ts';

export { isSealed, sha256File, sha256Text, textOf };

export const rel = (f: string) => path.relative(repoRoot, f);

export const sealA03 = (file: string, value: unknown, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);

  const text = textOf(value);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, text);
  fs.chmodSync(file, 0o444);

  const sha = sha256Text(text);

  fs.mkdirSync(path.dirname(sealsLogA03), { recursive: true });
  fs.appendFileSync(
    sealsLogA03,
    `${JSON.stringify({ t: new Date().toISOString(), stage, file: rel(file), sha256: sha, bytes: Buffer.byteLength(text) })}\n`
  );
  return sha;
};

export const readSealedA03 = <T>(file: string): T => {
  if (!isSealed(file)) throw new Error(`${rel(file)} is not sealed`);
  return decodeStore<T>(fs.readFileSync(file, 'utf8'));
};

export const verifySealsA03 = () => {
  if (!fs.existsSync(sealsLogA03)) return { ok: 0, failed: [] as string[] };

  const lines = fs
    .readFileSync(sealsLogA03, 'utf8')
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

// ----- the evaluation ledger (standard §4.2: requested, fresh, archive hits, parity subjects, per job) -----

export interface LedgerLine {
  t: string;
  stage: string;
  job: string;
  door: string;
  books: number;
  configurations: number;
  requested: number;
  fresh: number;
  archiveHits: number;
  paritySubjects: number;
  smoke: number;
  wallSeconds: number;
  evalSeconds: number;
  resumed: boolean;
  attestation: string;
  record: string | null;
}

export const ledgerLines = (): LedgerLine[] =>
  fs.existsSync(ledgerFileA03)
    ? fs
        .readFileSync(ledgerFileA03, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as LedgerLine)
    : [];

// counted against the 18 M ceiling: every requested official evaluation plus the gate's parity subjects and smoke
export const ledgerUsed = () => ledgerLines().reduce((a, l) => a + l.requested + l.paritySubjects + l.smoke, 0);

export const appendLedger = (l: LedgerLine) => {
  fs.mkdirSync(path.dirname(ledgerFileA03), { recursive: true });
  fs.appendFileSync(ledgerFileA03, `${JSON.stringify(l)}\n`);
};

// ----- code identity -----

export const codeFilesA03 = () => importClosure([path.join(codeDirA03, 'main.ts')]);
export const codeDigestA03 = () =>
  sha256Text(
    codeFilesA03()
      .map((f) => `${f}:${sha256File(path.join(repoRoot, f))}`)
      .join('\n')
  );

const git = (...args: string[]) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trim();

export const isCommittedA03 = (file: string) => {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', '--', rel(file)], { cwd: repoRoot, stdio: 'ignore' });
    execFileSync('git', ['diff', '--quiet', 'HEAD', '--', rel(file)], { cwd: repoRoot, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
export const assertCommittedA03 = (file: string) => {
  if (!isCommittedA03(file)) throw new Error(`${rel(file)} is not committed unchanged (the guard of the next stage)`);
};
export const headCommit = () => git('rev-parse', 'HEAD');
export const dirtyFiles = (files: readonly string[]) => {
  const out = git('status', '--porcelain', '--', ...files);

  return out ? out.split('\n') : [];
};
