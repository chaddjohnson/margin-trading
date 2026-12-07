// MSD1-A04C sealed records, the replay ledger and code identity (A04B's records.ts with A04C's paths). A sealed record is
// written once, atomically, made read-only (0444) and its sha256 appended to assignment04c/results/seals.jsonl (A01–A04B
// seal logs are never written). JSON in the store's encoding (non-finite numbers as "__Inf" / "__-Inf" / "__NaN").
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { writeAtomic } from '../growth140-vgt-s8m/checkpoint.ts';
import { decode as decodeStore } from '../growth140-vgt-s8m/store.ts';
import { importClosure, isSealed, sha256File, sha256Text, textOf } from '../multi-security-d1-pool/records.ts';
import { repoRoot } from '../multi-security-d1-pool/context.ts';
import { MAX_REPLAYS, MAX_REPLAY_SECONDS, codeDirA04C, ledgerA04C, sealsLogA04C } from './context.ts';

export { isSealed, sha256File, sha256Text, textOf };

export const rel = (f: string) => path.relative(repoRoot, f);

const appendSeal = (file: string, stage: string, text: string) => {
  const sha = sha256Text(text);

  fs.mkdirSync(path.dirname(sealsLogA04C), { recursive: true });
  fs.appendFileSync(
    sealsLogA04C,
    `${JSON.stringify({ t: new Date().toISOString(), stage, file: rel(file), sha256: sha, bytes: Buffer.byteLength(text) })}\n`
  );
  return sha;
};

export const sealA04C = (file: string, value: unknown, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);

  const text = textOf(value);

  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, text);
  fs.chmodSync(file, 0o444);
  return appendSeal(file, stage, text);
};

export const sealTextA04C = (file: string, text: string, stage: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: a sealed record is never rewritten`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, text);
  fs.chmodSync(file, 0o444);
  return appendSeal(file, stage, text);
};

export const readSealedA04C = <T>(file: string): T => {
  if (!isSealed(file)) throw new Error(`${rel(file)} is not sealed`);
  return decodeStore<T>(fs.readFileSync(file, 'utf8'));
};

// a sealed record of another assignment (read-only; the store decoding)
export const readSealedAny = <T>(file: string): T => {
  if (!isSealed(file)) throw new Error(`${rel(file)} is not sealed (0444)`);
  return decodeStore<T>(fs.readFileSync(file, 'utf8'));
};

export const verifySealsA04C = () => {
  if (!fs.existsSync(sealsLogA04C)) return { ok: 0, failed: [] as string[] };

  const lines = fs
    .readFileSync(sealsLogA04C, 'utf8')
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

// ----- the replay ledger (brief §6: every attempt, rerun, sensitivity and failed replay counted) -----
export interface LedgerLine {
  t: string;
  stage: string;
  unit: string; // a job / batch label
  replays: number;
  seconds: number; // replay wall-clock of the batch (the budget's unit)
  failed?: number;
  note?: string;
}

export const ledgerLines = (): LedgerLine[] =>
  fs.existsSync(ledgerA04C)
    ? fs
        .readFileSync(ledgerA04C, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as LedgerLine)
    : [];

export const ledgerTotals = () =>
  ledgerLines().reduce((a, l) => ({ replays: a.replays + l.replays, seconds: a.seconds + l.seconds }), {
    replays: 0,
    seconds: 0
  });

export const appendLedger = (l: Omit<LedgerLine, 't'>) => {
  fs.mkdirSync(path.dirname(ledgerA04C), { recursive: true });
  fs.appendFileSync(ledgerA04C, `${JSON.stringify({ t: new Date().toISOString(), ...l })}\n`);
};

// refuse a batch that would cross either bound (checked before the batch starts)
export const guardBudget = (planned: number, plannedSeconds = 0) => {
  const t = ledgerTotals();

  if (t.replays + planned > MAX_REPLAYS)
    throw new Error(`budget: ${t.replays} + ${planned} replays would exceed ${MAX_REPLAYS} (brief §6)`);
  if (t.seconds + plannedSeconds > MAX_REPLAY_SECONDS)
    throw new Error(
      `budget: ${Math.round(t.seconds)} s + ${plannedSeconds} s would exceed ${MAX_REPLAY_SECONDS} s (brief §6)`
    );
  return t;
};

export const codeFilesA04C = () => importClosure([path.join(codeDirA04C, 'main.ts')]);
export const codeDigestA04C = () =>
  sha256Text(
    codeFilesA04C()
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
