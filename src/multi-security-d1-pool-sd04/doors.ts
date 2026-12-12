// MSD1-SD04 doors (PROTOCOL.md §3). SD03's pinned one-symbol training doors D19/D21/D23/D24 (security-discovery03/data/
// DOOR_PINS.json; byte prefixes of the canonical minute files, size + sha256 + last row verified BEFORE parsing; pinned
// split ledger; session count) are REUSED UNCHANGED: each symbol-door is opened once per process through
// src/d1-pools/door.ts openPinnedPoolDoor with SD03's own spec (src/multi-security-d1-pool-sd03/doors.ts doorSpecOf, which
// refuses any door past 2024-12-31) and then combined, without copying data, into 5-symbol SUPERSET pool doors
// (poolDoorOf: one common calendar, enforced). SD03's door log is never written; SD04 logs every opening in
// security-discovery04/results/doors.jsonl. No door reaches 2025; there is no FULL or validation door.
import fs from 'node:fs';
import path from 'node:path';
import { type PoolDoor, openPinnedPoolDoor, poolDoorOf, poolDoorPin } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { DOOR_END, doorPinsFile, doorSpecOf } from '../multi-security-d1-pool-sd03/doors.ts';
import { type DoorName, type Sym, repoRoot, resultsDir } from './context.ts';
import { admit } from './enumerate.ts';
import { sha256File } from './records.ts';

export const DOORS: readonly DoorName[] = ['D19', 'D21', 'D23', 'D24'];
export const LAST_ALLOWED = '2024-12-31';
export const doorLog = path.join(resultsDir, 'doors.jsonl');
export { DOOR_END, doorPinsFile };

export const doorNameOf = (door: DoorName, symbols: readonly string[]) => `SD04-${door}-${admit(symbols).join('_')}`;

const symDoors = new Map<string, SymDoor>();
const symDoorOf = async (sym: Sym, door: DoorName, parsed: string[] = []): Promise<SymDoor> => {
  const k = `${sym}|${door}`;
  let x = symDoors.get(k);

  if (!x) {
    parsed.push(sym);
    const spec = doorSpecOf(sym, door); // refuses a door past 2024-12-31 before any byte is read

    if (spec.last > LAST_ALLOWED) throw new Error(`${sym} ${door}: past ${LAST_ALLOWED}`);
    for (const p of spec.symbols) {
      // SD03's verified prefix file must already exist: SD04 never writes into SD03's cache (prefixFileOf re-verifies it)
      const f = path.join(spec.cacheDir, 'doors', `${p.symbol}-${spec.name}-${p.sha256.slice(0, 16)}.csv`);

      if (!fs.existsSync(f))
        throw new Error(`${sym} ${door}: SD03's prefix file ${path.relative(repoRoot, f)} is missing`);
    }

    const d = await openPinnedPoolDoor(spec, repoRoot);

    if (d.to !== DOOR_END[door]) throw new Error(`${sym} ${door} ends ${d.to}, not ${DOOR_END[door]}`);
    x = d.sym[sym]!;
    symDoors.set(k, x);
  }
  return x;
};

// a pool door of 1–5 symbols (in SD03 order) on a training door; every opening logged
export const openSd04Door = async (
  door: DoorName,
  symbols: readonly string[],
  purpose: string
): Promise<{ door: PoolDoor; pin: string; parsed: string[] }> => {
  if (!DOORS.includes(door)) throw new Error(`${door}: SD04 opens only D19, D21, D23 and D24`);

  const syms = admit(symbols);
  const parts: SymDoor[] = [];
  const parsed: string[] = []; // the symbol-doors parsed by this opening (the rest were memoized in this process)

  for (const s of syms) parts.push(await symDoorOf(s, door, parsed));

  const d = poolDoorOf(doorNameOf(door, syms), parts, parts[0]!.history[0]!.date, DOOR_END[door]);

  if (d.to > LAST_ALLOWED || d.dates.at(-1)! > LAST_ALLOWED) throw new Error(`${d.name} reaches past ${LAST_ALLOWED}`);

  const pin = poolDoorPin(d);

  fs.mkdirSync(path.dirname(doorLog), { recursive: true });
  fs.appendFileSync(
    doorLog,
    `${JSON.stringify({ t: new Date().toISOString(), door, name: d.name, symbols: syms, to: d.to, sessions: d.sessions, pin, purpose })}\n`
  );
  return { door: d, pin, parsed };
};

export const doorPinsSha = () => sha256File(doorPinsFile);
export const releaseDoorCache = () => symDoors.clear();
