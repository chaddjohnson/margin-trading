// The study's data doors (PROTOCOL.md §3). The canonical QQQ file data/QQQ/data.csv (Alpaca SIP 1-minute, raw prices,
// imported and verified by `npm run datasets`) is cut into four PHYSICAL byte-prefix copies — D19, D21, D23, D24, holding
// every row whose New York date is ≤ 2019-12-31, 2021-12-31, 2023-12-29, 2024-12-31 (src/lib/canonicalPrefix.ts
// prefixThroughDate) — written once (0444) under the git-ignored cache. Every opening verifies the copy's size, sha256 and
// last-row time BEFORE a byte is parsed, logs itself in results/doors.jsonl, and parses only that copy: an analytics or
// benchmark runner therefore cannot read a row after its door, whatever the canonical file holds. There is no FULL /
// validation door in this study (the brief forbids market analysis of 2025–2026); the canonical file's later rows are
// touched only by metadata-only coverage checks (tools/qqq-multi-hour-feasibility/validation-metadata.ts).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MarketSession } from '#types';
import { prefixThroughDate, verifyBytePin } from '../lib/canonicalPrefix.ts';
import { readSplits, splitsFile as splitsRel } from '../lib/corporateActions.ts';
import { loadCsvMinuteBacktestData } from '../lib/csv.ts';
import { groupMarketSessions } from '../lib/session.ts';
import {
  type DoorName,
  SYMBOL,
  canonicalFile,
  doorFile,
  doorLog,
  doorNames,
  doorPinsFile,
  doorSpecs,
  rel,
  repoRoot
} from './context.ts';

export const splitsFile = path.join(repoRoot, splitsRel);

export interface DoorPin {
  last: string; // the door's last New York session date
  bytes: number;
  rows: number;
  sha256: string;
  firstRowUtc: string;
  lastRowUtc: string;
  nextRowUtc: string | null; // the first canonical row after the door (its time only)
}
export interface DoorPins {
  kind: 'qqq-multi-hour-feasibility door pins';
  createdAt: string;
  canonical: { file: string; bytes: number; sha256: string };
  splitsLedger: { file: string; sha256: string; qqqEvents: number };
  doors: Record<DoorName, DoorPin>;
}

export const sha256File = (file: string) => {
  const h = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(1 << 22);

  try {
    for (let n = fs.readSync(fd, buf, 0, buf.length, null); n > 0; n = fs.readSync(fd, buf, 0, buf.length, null))
      h.update(buf.subarray(0, n));
  } finally {
    fs.closeSync(fd);
  }
  return h.digest('hex');
};

const lastLine = (file: string) => {
  const size = fs.statSync(file).size;
  const fd = fs.openSync(file, 'r');
  const n = Math.min(size, 4096);
  const buf = Buffer.alloc(n);

  try {
    fs.readSync(fd, buf, 0, n, size - n);
  } finally {
    fs.closeSync(fd);
  }
  const lines = buf.toString('utf8').trimEnd().split('\n');

  return lines.at(-1)!;
};
const rowUtc = (line: string) => line.slice(0, line.indexOf(',')).replaceAll('"', '');

// Cuts each door once from the canonical file (idempotent: an existing copy must equal the recomputed prefix) and writes
// data/DOOR_PINS.json. Only the canonical rows up to each door's end are hashed or copied (the scan stops at the first
// later row, whose timestamp alone is reported).
export const cutDoors = (now = new Date()): DoorPins => {
  const canonical = {
    file: rel(canonicalFile),
    bytes: fs.statSync(canonicalFile).size,
    sha256: sha256File(canonicalFile)
  };
  const splitsSha = sha256File(splitsFile);
  const qqqEvents = readSplits(splitsFile).filter((s) => s.symbol === SYMBOL).length;
  const doors = {} as Record<DoorName, DoorPin>;

  for (const d of doorNames) {
    const spec = doorSpecs[d];
    const facts = prefixThroughDate(canonicalFile, spec.last);

    if (!facts.firstRowUtc || !facts.lastRowUtc) throw new Error(`door ${d}: empty prefix`);
    if (facts.lastDate !== spec.last)
      throw new Error(`door ${d}: the prefix ends on ${facts.lastDate}, not ${spec.last}`);
    if (facts.nextRowUtc !== null && Date.parse(facts.nextRowUtc) < Date.parse(spec.capUtc))
      throw new Error(`door ${d}: the next canonical row ${facts.nextRowUtc} precedes the door's cap ${spec.capUtc}`);

    const file = doorFile(d);

    if (fs.existsSync(file)) {
      if (fs.statSync(file).size !== facts.bytes || sha256File(file) !== facts.sha256)
        throw new Error(
          `door ${d}: the existing copy ${rel(file)} differs from the canonical prefix (never overwritten)`
        );
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });

      const tmp = `${file}.tmp-${process.pid}`;
      const src = fs.openSync(canonicalFile, 'r');
      const dst = fs.openSync(tmp, 'wx');
      const buf = Buffer.alloc(1 << 22);

      try {
        for (let pos = 0; pos < facts.bytes;) {
          const n = fs.readSync(src, buf, 0, Math.min(buf.length, facts.bytes - pos), pos);

          if (n === 0) throw new Error(`door ${d}: short read`);
          fs.writeSync(dst, buf, 0, n);
          pos += n;
        }
      } finally {
        fs.closeSync(src);
        fs.closeSync(dst);
      }
      if (sha256File(tmp) !== facts.sha256) throw new Error(`door ${d}: the copy does not hash to the prefix`);
      fs.chmodSync(tmp, 0o444);
      fs.renameSync(tmp, file);
    }
    verifyBytePin(canonicalFile, facts, `door ${d} as a prefix of ${rel(canonicalFile)}`);
    doors[d] = {
      last: spec.last,
      bytes: facts.bytes,
      rows: facts.rows,
      sha256: facts.sha256,
      firstRowUtc: facts.firstRowUtc,
      lastRowUtc: facts.lastRowUtc,
      nextRowUtc: facts.nextRowUtc
    };
  }

  const pins: DoorPins = {
    kind: 'qqq-multi-hour-feasibility door pins',
    createdAt: now.toISOString(),
    canonical,
    splitsLedger: { file: rel(splitsFile), sha256: splitsSha, qqqEvents },
    doors
  };

  return pins;
};

export const readPins = (): DoorPins => JSON.parse(fs.readFileSync(doorPinsFile, 'utf8')) as DoorPins;

// Verifies a door copy against its pin BEFORE parsing (size, sha256, last-row time) and logs the opening.
export const verifyDoor = (d: DoorName, pins: DoorPins = readPins(), purpose = 'unspecified') => {
  const pin = pins.doors[d];
  const file = doorFile(d);

  if (!pin) throw new Error(`no pin for door ${d}`);
  if (!fs.existsSync(file))
    throw new Error(`door ${d}: ${rel(file)} is missing (cut it with tools/qqq-multi-hour-feasibility/doors.ts --cut)`);

  const size = fs.statSync(file).size;

  if (size !== pin.bytes) throw new Error(`door ${d}: ${size} bytes ≠ pinned ${pin.bytes}`);

  const sha = sha256File(file);

  if (sha !== pin.sha256)
    throw new Error(`door ${d}: sha256 ${sha.slice(0, 16)}… ≠ pinned ${pin.sha256.slice(0, 16)}…`);

  const last = rowUtc(lastLine(file));

  if (last !== pin.lastRowUtc) throw new Error(`door ${d}: last row ${last} ≠ pinned ${pin.lastRowUtc}`);
  fs.mkdirSync(path.dirname(doorLog), { recursive: true });
  fs.appendFileSync(
    doorLog,
    `${JSON.stringify({ at: new Date().toISOString(), door: d, file: rel(file), sha256: sha, bytes: size, lastRowUtc: last, purpose, pid: process.pid })}\n`
  );
  return { file, pin };
};

// Opens a verified door and returns its regular sessions (the canonical grouping: regular minutes 09:30–15:59 New York —
// 12:59 on early-close days — and the open of the scheduled close minute's bar as the closing print). QQQ has no event in
// the central split ledger and no split in 2016-01-04 → 2026-10-30 (DATA_AUDIT.md), so raw prices need no adjustment; a
// ledger event for QQQ fails the door closed.
export const openDoorSessions = async (
  d: DoorName,
  purpose: string,
  pins: DoorPins = readPins()
): Promise<MarketSession[]> => {
  if (sha256File(splitsFile) !== pins.splitsLedger.sha256)
    throw new Error(`${rel(splitsFile)} changed since the door pins`);
  if (readSplits(splitsFile).some((s) => s.symbol === SYMBOL))
    throw new Error('the central split ledger lists a QQQ event: the frozen data treatment assumes none');

  const { file } = verifyDoor(d, pins, purpose);
  const ticks = await loadCsvMinuteBacktestData(SYMBOL, file);
  const sessions = groupMarketSessions(ticks);
  const last = sessions.at(-1)?.date;

  if (last !== doorSpecs[d].last) throw new Error(`door ${d}: the last session is ${last}, not ${doorSpecs[d].last}`);
  return sessions;
};
