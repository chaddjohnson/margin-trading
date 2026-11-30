// Binary exchange with the FSW CUDA program (cuda/fsw.cu): the dataset ("QMHD" v1: nSess, total, firstSession, then
// 8-byte-aligned arrays N, start, dayNumber, cp, o, h, l, c, present, rh30, rh60, rh120), the configurations ("QMHC":
// count, then 10 doubles each) and the results ("QMHR": count, detail, maxTrades, then 72-byte records and 32-byte
// trades). Little-endian, as the device host is.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { CONFIG_DOUBLES, type FswConfig, type FswDataset, type FswRecord, type FswTrade } from './fsw.ts';

const pad8 = (n: number) => (n + 7) & ~7;

export const encodeDataset = (ds: FswDataset): Buffer => {
  const total = ds.start[ds.nSess]!;
  const parts: Buffer[] = [];
  const head = Buffer.alloc(24);

  head.write('QMHD', 0, 'latin1');
  head.writeUInt32LE(1, 4);
  head.writeUInt32LE(ds.nSess, 8);
  head.writeUInt32LE(total, 12);
  head.writeUInt32LE(ds.firstSession, 16);
  parts.push(head);

  const add = (view: ArrayBufferView) => {
    const b = Buffer.from(view.buffer, view.byteOffset, view.byteLength);
    const out = Buffer.alloc(pad8(b.length));

    b.copy(out);
    parts.push(out);
  };

  add(ds.N);
  add(ds.start);
  add(ds.dayNumber);
  add(ds.cp);
  add(ds.o.subarray(0, total));
  add(ds.h.subarray(0, total));
  add(ds.l.subarray(0, total));
  add(ds.c.subarray(0, total));
  add(ds.present.subarray(0, total));
  for (const r of ds.rh) add(r.subarray(0, total));
  return Buffer.concat(parts);
};

export const configArray = (cs: readonly FswConfig[]) => {
  const a = new Float64Array(cs.length * CONFIG_DOUBLES);

  cs.forEach((c, i) => a.set([c.family, c.d, c.r, c.wIdx, c.T, c.S, c.H, c.carry, c.c, c.rate], i * CONFIG_DOUBLES));
  return a;
};

export const encodeConfigs = (cs: readonly FswConfig[]): Buffer => {
  const head = Buffer.alloc(8);

  head.write('QMHC', 0, 'latin1');
  head.writeUInt32LE(cs.length, 4);

  const a = configArray(cs);

  return Buffer.concat([head, Buffer.from(a.buffer, a.byteOffset, a.byteLength)]);
};

export const REC_BYTES = 72;
export const TRADE_BYTES = 32;

export interface GpuOut {
  records: FswRecord[];
  overflow: number[];
  ledgers: FswTrade[][];
}

export const decodeResults = (b: Buffer): GpuOut => {
  if (b.readUInt32LE(0) !== 0x52484d51) throw new Error('bad results header');

  const n = b.readUInt32LE(4);
  const detail = b.readUInt32LE(8);
  const maxTrades = b.readUInt32LE(12);

  if (b.length !== 16 + n * REC_BYTES + detail * maxTrades * TRADE_BYTES)
    throw new Error(`results: ${b.length} bytes for ${n} records / ${detail}×${maxTrades} trades`);

  const records: FswRecord[] = [];
  const overflow: number[] = [];

  for (let i = 0; i < n; i++) {
    const o = 16 + i * REC_BYTES;

    records.push({
      trades: b.readUInt32LE(o),
      wins: b.readUInt32LE(o + 4),
      stopExits: b.readUInt32LE(o + 8),
      targetExits: b.readUInt32LE(o + 12),
      timeExits: b.readUInt32LE(o + 16),
      closeExits: b.readUInt32LE(o + 20),
      gapExits: b.readUInt32LE(o + 24),
      hashA: b.readUInt32LE(o + 28),
      hashB: b.readUInt32LE(o + 32),
      realized: b.readDoubleLE(o + 40),
      finalMarked: b.readDoubleLE(o + 48),
      maxDD: b.readDoubleLE(o + 56),
      heldMinutes: b.readDoubleLE(o + 64)
    });
    overflow.push(b.readUInt32LE(o + 36));
  }

  const ledgers: FswTrade[][] = [];
  const base = 16 + n * REC_BYTES;

  for (let i = 0; i < detail; i++) {
    const L: FswTrade[] = [];

    for (let k = 0; k < Math.min(records[i]!.trades, maxTrades); k++) {
      const o = base + (i * maxTrades + k) * TRADE_BYTES;

      L.push({
        entryG: b.readInt32LE(o),
        exitG: b.readInt32LE(o + 4),
        reason: b.readInt32LE(o + 8),
        entry: b.readDoubleLE(o + 16),
        exit: b.readDoubleLE(o + 24)
      });
    }
    ledgers.push(L);
  }
  return { records, overflow, ledgers };
};

export const FIELDS: (keyof FswRecord)[] = [
  'trades',
  'wins',
  'stopExits',
  'targetExits',
  'timeExits',
  'closeExits',
  'gapExits',
  'hashA',
  'hashB',
  'realized',
  'finalMarked',
  'maxDD',
  'heldMinutes'
];

// the first differing field of two records (Object.is: bit-level for doubles except NaN payloads), or null
export const recordDiff = (a: FswRecord, b: FswRecord) => FIELDS.find((f) => !Object.is(a[f], b[f])) ?? null;
export const tradeDiff = (a: FswTrade, b: FswTrade) =>
  (['entryG', 'exitG', 'reason', 'entry', 'exit'] as const).find((f) => !Object.is(a[f], b[f])) ?? null;

// a digest of records (for reporting identity without publishing values)
export const recordsDigest = (rs: readonly FswRecord[]) => {
  const h = createHash('sha256');
  const b = Buffer.alloc(8);

  for (const r of rs)
    for (const f of FIELDS) {
      b.writeDoubleLE(r[f]);
      h.update(b);
    }
  return h.digest('hex');
};

export const writeAtomic = (file: string, buf: Buffer) => {
  fs.writeFileSync(`${file}.tmp-${process.pid}`, buf);
  fs.renameSync(`${file}.tmp-${process.pid}`, file);
};
