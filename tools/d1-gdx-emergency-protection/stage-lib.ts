// Shared readers for the stage tools: shard records, the content-addressed detail bundles, flat window rows,
// CSV writing and the prefix reconciliation of a continuous run against an earlier stage's records.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import { repoRoot, sha256File } from '../../src/d1-gdx-emergency-protection/context.ts';

export type Any = Record<string, any>;

export const r2 = (x: number | null | undefined) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

export const identityKeys = new Set(['stageKey', 'stage', 'stress', 'code', 'ms', 'id', 'index', 'family', 'tBps', 'n', 'rBps', 'effective']);

export const readShards = (dir: string, onRecord: (rec: Any) => void) => {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort();
  const keys = new Set<string>();

  for (const f of files) {
    if (!fs.existsSync(path.join(dir, `${f}.done`))) throw new Error(`${f}: the shard did not finish`);

    // line by line without holding the file as one string
    const fd = fs.openSync(path.join(dir, f), 'r');
    const buf = Buffer.alloc(1 << 24);
    let carry = '';
    let n: number;

    try {
      while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
        const parts = (carry + buf.subarray(0, n).toString('utf8')).split('\n');

        carry = parts.pop()!;
        for (const line of parts) {
          if (!line) continue;

          const rec = JSON.parse(line) as Any;

          keys.add(rec.stageKey);
          onRecord(rec);
        }
      }
      if (carry) {
        const rec = JSON.parse(carry) as Any;

        keys.add(rec.stageKey);
        onRecord(rec);
      }
    } finally {
      fs.closeSync(fd);
    }
  }
  if (keys.size !== 1) throw new Error(`${dir}: ${keys.size} stage keys`);
  return [...keys][0]!;
};

// A content-addressed detail bundle: one gzip JSONL line per distinct detail, and the logical-row map.
export class DetailWriter {
  private gz = zlib.createGzip({ level: 6 });
  private sink: fs.WriteStream;
  private stored = new Set<string>();
  readonly map: string[] = ['id,detailSha256'];
  rawBytes = 0;

  constructor(readonly file: string, readonly mapFile: string) {
    if (fs.existsSync(file)) throw new Error(`${file} exists`);
    this.sink = fs.createWriteStream(file);
    this.gz.pipe(this.sink);
  }

  add(rec: Any) {
    const detail = Object.fromEntries(Object.entries(rec).filter(([k]) => !identityKeys.has(k)));
    const json = JSON.stringify(detail);
    const h = createHash('sha256').update(json).digest('hex');

    if (!this.stored.has(h)) {
      this.stored.add(h);
      this.gz.write(`${JSON.stringify({ detailSha256: h, detail })}\n`);
      this.rawBytes += json.length;
    }
    this.map.push(`${rec.id},${h}`);
    return h;
  }

  async close() {
    this.gz.end();
    await new Promise<void>((res) => this.sink.on('finish', () => res()));
    fs.writeFileSync(this.mapFile, `${this.map.join('\n')}\n`);
    return {
      details: { file: path.relative(repoRoot, this.file), uniqueDetails: this.stored.size, rawBytes: this.rawBytes, sha256: sha256File(this.file), bytes: fs.statSync(this.file).size },
      rowDetailMap: { file: path.relative(repoRoot, this.mapFile), rows: this.map.length - 1, sha256: sha256File(this.mapFile) }
    };
  }
}

// Stream a bundle's details (detailSha256 → detail) through a projection.
export const readDetails = async <T>(file: string, project: (d: Any) => T) => {
  const out = new Map<string, T>();
  const rl = readline.createInterface({ input: fs.createReadStream(file).pipe(zlib.createGunzip()), crlfDelay: Infinity });

  for await (const line of rl) {
    if (!line) continue;

    const x = JSON.parse(line) as { detailSha256: string; detail: Any };

    out.set(x.detailSha256, project(x.detail));
  }
  return out;
};

export const readMap = (file: string) =>
  new Map(
    fs
      .readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .slice(1)
      .map((l) => l.split(',') as [string, string])
  );

export const csv = (objs: Any[], file: string) => {
  const cols = [...new Set(objs.flatMap((o) => Object.keys(o)))];
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return '';

    const s = String(v);

    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };

  fs.writeFileSync(file, `${cols.join(',')}\n${objs.map((o) => cols.map((c) => esc(o[c])).join(',')).join('\n')}\n`);
  return { file: path.relative(repoRoot, file), rows: objs.length, columns: cols.length, sha256: sha256File(file) };
};

// The compact facts of a run through a boundary used by the prefix reconciliation.
export const prefixFacts = (rec: Any, boundary: string) => {
  const w = (rec.windows as Any[]).find((x) => x.to === boundary && x.from === null);
  const lots = (rec.lots as Any[])
    .filter((l) => l.entryDate <= boundary)
    .map((l) => ({
      key: `${l.book}#${l.vid}#${l.entryUtc}`,
      closedBy: !l.open && l.exitDate <= boundary,
      exitUtc: !l.open && l.exitDate <= boundary ? l.exitUtc : null,
      net: !l.open && l.exitDate <= boundary ? l.net : null,
      boundaryValue: w ? l.windows[w.name] : null
    }));

  return { equity: w ? w.endEquity : rec.summary.net, dd: w ? w.continuousDd : rec.summary.dd, lots };
};

// A shorter stage's facts (its run ends at `boundary`) against a longer continuous run's facts through it.
export const reconcilePrefix = (short: ReturnType<typeof prefixFacts>, long: ReturnType<typeof prefixFacts>) => {
  const issues: string[] = [];

  if (Math.abs(short.equity - long.equity) > 0.005) issues.push(`equity ${short.equity} vs ${long.equity}`);
  if (Math.abs(short.dd - long.dd) > 0.005) issues.push(`dd ${short.dd} vs ${long.dd}`);
  if (short.lots.length !== long.lots.length) issues.push(`lots ${short.lots.length} vs ${long.lots.length}`);

  const lm = new Map(long.lots.map((l) => [l.key, l]));

  for (const s of short.lots) {
    const l = lm.get(s.key);

    if (!l) {
      issues.push(`lot ${s.key} missing`);
      continue;
    }
    if (s.closedBy !== l.closedBy || s.exitUtc !== l.exitUtc) issues.push(`lot ${s.key} exit`);
    if (s.closedBy && Math.abs(s.net! - l.net!) > 0.005) issues.push(`lot ${s.key} net`);
    if (!s.closedBy && s.boundaryValue !== null && l.boundaryValue !== null && Math.abs(s.boundaryValue - l.boundaryValue) > 0.005)
      issues.push(`open lot ${s.key} boundary mark`);
  }
  return issues;
};
