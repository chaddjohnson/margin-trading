// MSD1-A03 doors (PROTOCOL.md §5): pool doors of 1–5 symbols built from A01's VERIFIED byte-prefix door files (D21, D23,
// D24 only: training through 2021-12-31, 2023-12-29 and 2024-12-31; no door reaches 2025, no FULL door), with the
// canonical session grouping and the pinned split adjustment (A01 doors.ts doorSessions), the symbol under its real ticker
// (src/d1-pools/door.ts poolSymDoorOf) and one common calendar (poolDoorOf refuses differing calendars). A02 proved this
// construction equal to openPinnedPoolDoor. Every opening is admitted (≤ 5 books) BEFORE a byte is read and logged in
// assignment03/results/doors.jsonl (A01's own door log is never written).
import fs from 'node:fs';
import path from 'node:path';
import { type DoorName, type Sym, chronology } from '../multi-security-d1-pool/context.ts';
import { doorSessions, doorSpecs, readPins, verifyDoorFile } from '../multi-security-d1-pool/doors.ts';
import { type PoolDoor, poolDoorOf, poolDoorPin, poolSymDoorOf } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { UNIVERSE, assertWithinCap } from './candidates.ts';
import { type A03Door, A03_DOORS, DEVELOPMENT, doorLogA03, doorNameOf } from './context.ts';

const symDoors = new Map<string, { sd: SymDoor; bytes: number; sha256: string; lastRowUtc: string }>();

export const assertA03Door = (d: string): A03Door => {
  if (!(A03_DOORS as readonly string[]).includes(d))
    throw new Error(`${d}: A03 opens only D21, D23 and D24 (no FULL or validation door)`);
  if (doorSpecs[d as DoorName].last > DEVELOPMENT.last) throw new Error(`${d} ends after the development window`);
  return d as A03Door;
};

const symDoor = async (sym: string, d: A03Door) => {
  const key = `${sym}|${d}`;
  let x = symDoors.get(key);

  if (!x) {
    const pins = readPins();
    const v = verifyDoorFile(sym as Sym, d, pins); // size, sha256 and last row (before the door's cap) BEFORE parsing
    const { history } = await doorSessions(sym as Sym, d, pins);

    if (history[0]!.date !== chronology.firstSession || history.at(-1)!.date !== doorSpecs[d].last)
      throw new Error(`${sym} ${d} covers ${history[0]!.date} → ${history.at(-1)!.date}`);
    if (history.length !== pins.symbols[sym as Sym].doors[d].sessions)
      throw new Error(`${sym} ${d}: ${history.length} sessions, pinned ${pins.symbols[sym as Sym].doors[d].sessions}`);
    x = { sd: poolSymDoorOf(sym, history, v.sha256), bytes: v.bytes, sha256: v.sha256, lastRowUtc: v.lastRowUtc };
    symDoors.set(key, x);
  }
  return x;
};

export const openA03PoolDoor = async (
  symbols: readonly string[],
  d: string,
  use: string
): Promise<{ door: PoolDoor; pin: string }> => {
  const door = assertA03Door(d);

  assertWithinCap({ symbols }); // the 5-book cap before any byte is read
  for (const s of symbols)
    if (!(UNIVERSE as readonly string[]).includes(s)) throw new Error(`${s} is not in the universe`);

  const parts = [];
  const files = [];

  for (const s of symbols) {
    const x = await symDoor(s, door);

    parts.push(x.sd);
    files.push({ symbol: s, door, bytes: x.bytes, sha256: x.sha256, lastRowUtc: x.lastRowUtc });
  }

  const pd = poolDoorOf(doorNameOf(door, symbols), parts, chronology.firstSession, doorSpecs[door].last);
  const pin = poolDoorPin(pd);

  fs.mkdirSync(path.dirname(doorLogA03), { recursive: true });
  fs.appendFileSync(
    doorLogA03,
    `${JSON.stringify({ t: new Date().toISOString(), door: pd.name, symbols, last: doorSpecs[door].last, sessions: pd.sessions, poolDoorPin: pin, files, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );
  return { door: pd, pin };
};

// release the cached sessions of symbols (memory) — the next opening re-verifies the files
export const releaseSymDoors = () => symDoors.clear();
