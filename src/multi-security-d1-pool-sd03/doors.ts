// MSD1-SD03 doors (PROTOCOL.md §3): one-symbol pool doors of the pinned byte prefixes of the canonical minute files
// (security-discovery03/data/DOOR_PINS.json, written by tools/multi-security-d1-pool/sd03/data.ts pins and frozen by the
// protocol freeze), opened through src/d1-pools/door.ts openPinnedPoolDoor (bytes, sha256, last row before the cap, the
// pinned split-ledger events inside the window, the session count — every check fails closed). D19/D21/D23/D24 end on
// 2019-12-31 / 2021-12-31 / 2023-12-29 / 2024-12-31; NO door of this study reaches 2025. Every opening is logged.
import fs from 'node:fs';
import path from 'node:path';
import { type PinnedDoorSpec, type PoolDoor, openPinnedPoolDoor, poolDoorPin } from '../d1-pools/door.ts';
import { type DoorName, type Sym, cacheDir, isSym, repoRoot, resultsDir, sd03Dir } from './context.ts';
import { sha256File } from './records.ts';

export const doorPinsFile = path.join(sd03Dir, 'data', 'DOOR_PINS.json');
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export const DOOR_END: Record<DoorName, string> = {
  D19: '2019-12-31',
  D21: '2021-12-31',
  D23: '2023-12-29',
  D24: '2024-12-31'
};
const LAST_ALLOWED = '2024-12-31';

interface Pins {
  first: string;
  doors: Record<DoorName, { last: string; capUtc: string }>;
  splitsLedger: { file: string; sha256: string };
  symbols: Record<string, { file: string; doors: Record<DoorName, PinnedDoorSpec['symbols'][number]> }>;
  allChecksPass: boolean;
}

let pinsCache: Pins | null = null;
export const readPins = (): Pins => {
  if (!pinsCache) {
    const p = JSON.parse(fs.readFileSync(doorPinsFile, 'utf8')) as Pins;

    if (!p.allChecksPass) throw new Error('DOOR_PINS.json: a pin check failed');
    pinsCache = p;
  }
  return pinsCache;
};

export const doorSpecOf = (sym: Sym, door: DoorName): PinnedDoorSpec => {
  if (!isSym(sym)) throw new Error(`${sym} is not an SD03 symbol`);

  const P = readPins();
  const d = P.doors[door];
  const s = P.symbols[sym]?.doors[door];

  if (!d || !s) throw new Error(`no pin for ${sym} ${door}`);
  if (d.last > LAST_ALLOWED || d.capUtc > '2025-01-01T05:00:00Z' || s.lastRowUtc >= d.capUtc)
    throw new Error(`${sym} ${door}: a door past 2024-12-31 is refused`);
  return {
    name: `${sym}-${door}`,
    first: P.first,
    last: d.last,
    capUtc: d.capUtc,
    symbols: [{ ...s, splits: s.splits.map((x) => ({ ...x })) }],
    splitsLedger: { ...P.splitsLedger },
    cacheDir
  };
};

export const openSd3Door = async (
  sym: Sym,
  door: DoorName,
  purpose: string
): Promise<{ door: PoolDoor; pin: string }> => {
  const spec = doorSpecOf(sym, door);
  const d = await openPinnedPoolDoor(spec, repoRoot);

  if (d.to !== DOOR_END[door]) throw new Error(`${sym} ${door} ends ${d.to}, not ${DOOR_END[door]}`);

  const pin = poolDoorPin(d);

  fs.mkdirSync(path.dirname(doorLog), { recursive: true });
  fs.appendFileSync(
    doorLog,
    `${JSON.stringify({ t: new Date().toISOString(), symbol: sym, door, to: d.to, sessions: d.dates.length, sha256: spec.symbols[0]!.sha256, pin, purpose })}\n`
  );
  return { door: d, pin };
};

export const doorPinsSha = () => sha256File(doorPinsFile);
