// MSD1-A05A job state (brief §3.2: "Persist RNG, population, generation, archive and other search state needed for
// exact continuation"). Two files in the job's state directory:
//   state.json     the search state after the last COMPLETED call, plus the PENDING call (the exact items about to be
//                  submitted) — written atomically (tmp + fsync + rename) before and after every call; carries the
//                  sha256 of its body and the journal prefix it covers (count + chained hash)
//   points.jsonl   the append-only journal of centre points (one JSON line per evaluated centre, in order), each line
//                  chained: h_i = sha256(h_{i-1} + line). A torn last line (crash during append) is detected and
//                  dropped on open; a journal SHORTER than the state's prefix or with a different chain is refused
//                  (silent tail loss / rewrite) — the job blocks for review.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const STATE_SCHEMA = 'msd1-a05a-job-state/1';
const H0 = '0'.repeat(64);
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export class StateError extends Error {
  readonly exitCode = 4;
  constructor(message: string) {
    super(`A05A-STATE: ${message}`);
  }
}

// the latency of the last durable checkpoint write (E3 slow-checkpoint guard, guard.ts); monotonic milliseconds
export const checkpointLatency = { lastMs: null as number | null, maxMs: 0, writes: 0 };

export const writeAtomic = (file: string, body: string) => {
  const t0 = performance.now();

  fs.mkdirSync(path.dirname(file), { recursive: true });

  const tmp = `${file}.tmp-${process.pid}`;
  const fd = fs.openSync(tmp, 'w');

  try {
    fs.writeSync(fd, body);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);

  const dfd = fs.openSync(path.dirname(file), 'r');

  try {
    fs.fsyncSync(dfd);
  } finally {
    fs.closeSync(dfd);
  }
  checkpointLatency.lastMs = performance.now() - t0;
  checkpointLatency.maxMs = Math.max(checkpointLatency.maxMs, checkpointLatency.lastMs);
  checkpointLatency.writes++;
};

export class Journal<T> {
  private lines: T[] = [];
  private hash = H0;
  private fd: number | null = null;

  constructor(readonly file: string) {}

  // open, verify the chain, drop a torn last line; `expect` (from state.json) must be a prefix of what is on disk
  open(expect: { count: number; hash: string } | null) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });

    const raw = fs.existsSync(this.file) ? fs.readFileSync(this.file, 'utf8') : '';
    const parts = raw.split('\n');
    const torn = parts.at(-1) !== ''; // a complete journal ends with a newline
    const complete = torn ? parts.slice(0, -1) : parts.slice(0, -1);
    const hashes: string[] = [H0];
    const out: T[] = [];

    for (const l of complete) {
      let x: { h: string; v: T };

      try {
        x = JSON.parse(l) as { h: string; v: T };
      } catch {
        throw new StateError(`${this.file}: an unreadable journal line inside the file (not a torn tail)`);
      }

      const h = sha(hashes.at(-1)! + JSON.stringify(x.v));

      if (x.h !== h) throw new StateError(`${this.file}: the hash chain breaks at line ${out.length + 1}`);
      hashes.push(h);
      out.push(x.v);
    }
    if (expect) {
      if (out.length < expect.count)
        throw new StateError(`${this.file}: ${out.length} journal lines, the state covers ${expect.count} (tail loss)`);
      if (hashes[expect.count] !== expect.hash)
        throw new StateError(`${this.file}: the journal prefix differs from the state's (rewritten journal)`);
    }

    const keep = expect ? expect.count : out.length;

    // anything after the state's prefix (or a torn tail) was written by an interrupted call: it is dropped and redone
    this.lines = out.slice(0, keep);
    this.hash = hashes[keep]!;
    if (torn || keep !== out.length) {
      const body = this.lines.map((v, i) => `${JSON.stringify({ h: hashes[i + 1], v })}\n`).join('');

      writeAtomic(this.file, body);
    }
    this.fd = fs.openSync(this.file, 'a');
    return { dropped: out.length - keep + (torn ? 1 : 0) };
  }

  append(v: T) {
    if (this.fd === null) throw new StateError('journal not open');

    const h = sha(this.hash + JSON.stringify(v));

    fs.writeSync(this.fd, `${JSON.stringify({ h, v })}\n`);
    this.hash = h;
    this.lines.push(v);
  }

  sync() {
    if (this.fd !== null) fs.fsyncSync(this.fd);
  }

  close() {
    if (this.fd !== null) fs.closeSync(this.fd);
    this.fd = null;
  }

  get values(): readonly T[] {
    return this.lines;
  }

  get prefix() {
    return { count: this.lines.length, hash: this.hash };
  }
}

export interface Envelope<S> {
  schema: typeof STATE_SCHEMA;
  job: string;
  identity: string; // sha256 of the job identity (domain, seeds, schedule, door pin, code)
  written: string;
  journal: { count: number; hash: string };
  body: S;
  bodySha256: string;
}

export const writeState = <S>(file: string, job: string, identity: string, journal: Journal<unknown>, body: S) => {
  const b = JSON.stringify(body);
  const env: Envelope<S> = {
    schema: STATE_SCHEMA,
    job,
    identity,
    written: new Date().toISOString(),
    journal: journal.prefix,
    body,
    bodySha256: sha(b)
  };

  journal.sync();
  writeAtomic(file, JSON.stringify(env));
};

export const readState = <S>(file: string, job: string, identity: string): Envelope<S> | null => {
  if (!fs.existsSync(file)) return null;

  let env: Envelope<S>;

  try {
    env = JSON.parse(fs.readFileSync(file, 'utf8')) as Envelope<S>;
  } catch {
    throw new StateError(`${file}: unreadable state (an atomic write cannot leave a partial file: blocked for review)`);
  }
  if (env.schema !== STATE_SCHEMA) throw new StateError(`${file}: schema ${String(env.schema)}`);
  if (env.job !== job) throw new StateError(`${file}: the state belongs to ${env.job}, not ${job}`);
  if (env.identity !== identity) throw new StateError(`${file}: the job identity changed (refused: a resume needs the same identity)`);
  if (sha(JSON.stringify(env.body)) !== env.bodySha256) throw new StateError(`${file}: the state body differs from its sha256`);
  return env;
};

export const identityOf = (x: unknown) => sha(JSON.stringify(x));
