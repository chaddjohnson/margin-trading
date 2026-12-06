// MSD1-A04 doors (PROTOCOL.md §5): A03's door construction exactly (src/multi-security-d1-pool-a03/doors.ts — pool doors
// of 1–5 symbols from A01's VERIFIED byte-prefix door files D21, D23, D24, the canonical session grouping and pinned split
// adjustment, one common calendar), logged in assignment04/results/doors.jsonl (A01's and A03's door logs are never
// written). No door reaches 2025: D24 ends 2024-12-31; no FULL or validation door exists here. Every opening is admitted
// (≤ 5 books) BEFORE a byte is read.
import fs from 'node:fs';
import path from 'node:path';
import { type DoorName, type Sym, chronology } from '../multi-security-d1-pool/context.ts';
import { doorSessions, doorSpecs, readPins, verifyDoorFile } from '../multi-security-d1-pool/doors.ts';
import { type PoolDoor, poolDoorOf, poolDoorPin, poolSymDoorOf } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { UNIVERSE, assertWithinCap } from '../multi-security-d1-pool-a03/candidates.ts';
import { DEVELOPMENT, doorLogA04, doorNameOf } from './context.ts';

export type A04Door = 'D21' | 'D23' | 'D24';
export const A04_DOORS: readonly A04Door[] = ['D21', 'D23', 'D24'];

const symDoors = new Map<string, { sd: SymDoor; bytes: number; sha256: string; lastRowUtc: string }>();

export const assertA04Door = (d: string): A04Door => {
  if (!(A04_DOORS as readonly string[]).includes(d))
    throw new Error(`${d}: A04 opens only D21, D23 and D24 (no FULL or validation door)`);
  if (doorSpecs[d as DoorName].last > DEVELOPMENT.last) throw new Error(`${d} ends after the development window`);
  return d as A04Door;
};

const symDoor = async (sym: string, d: A04Door) => {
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

export const openA04PoolDoor = async (
  symbols: readonly string[],
  d: string,
  use: string
): Promise<{ door: PoolDoor; pin: string }> => {
  const door = assertA04Door(d);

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

  fs.mkdirSync(path.dirname(doorLogA04), { recursive: true });
  fs.appendFileSync(
    doorLogA04,
    `${JSON.stringify({ t: new Date().toISOString(), door: pd.name, symbols, last: doorSpecs[door].last, sessions: pd.sessions, poolDoorPin: pin, files, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );
  return { door: pd, pin };
};

// release the cached sessions of symbols (memory) — the next opening re-verifies the files
export const releaseSymDoors = () => symDoors.clear();
