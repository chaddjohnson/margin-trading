// MSD1-A04D doors (PROTOCOL.md §5): A03's door construction exactly (pool doors of 1–5 COPX-free symbols from A01's VERIFIED
// byte-prefix door files D19, D21, D23, D24, the canonical session grouping and pinned split adjustment, one common
// calendar; A04's doors.ts with D19 admitted), logged in assignment04d/results/doors.jsonl (no earlier study's door log is
// written). No door reaches 2025: D24 ends 2024-12-31; no FULL or validation door exists here. Every opening is admitted
// (≤ 5 books, no COPX, no unknown symbol) BEFORE a byte is read.
import fs from 'node:fs';
import path from 'node:path';
import { type DoorName, type Sym, chronology } from '../multi-security-d1-pool/context.ts';
import { doorSessions, doorSpecs, readPins, verifyDoorFile } from '../multi-security-d1-pool/doors.ts';
import { type PoolDoor, poolDoorOf, poolDoorPin, poolSymDoorOf } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { DEVELOPMENT, FOLD_DOORS, type FoldDoor, doorLogA04D, doorNameOf } from './context.ts';
import { admitSymbolsA04D } from './population.ts';

const symDoors = new Map<string, { sd: SymDoor; bytes: number; sha256: string; lastRowUtc: string }>();

export const assertA04DDoor = (d: string): FoldDoor => {
  if (!(FOLD_DOORS as readonly string[]).includes(d))
    throw new Error(`${d}: A04D opens only D19, D21, D23 and D24 (no FULL or validation door)`);
  if (doorSpecs[d as DoorName].last > DEVELOPMENT.last) throw new Error(`${d} ends after the development window`);
  return d as FoldDoor;
};

const symDoor = async (sym: string, d: FoldDoor) => {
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

export const openA04DPoolDoor = async (
  symbols: readonly string[],
  d: string,
  use: string
): Promise<{ door: PoolDoor; pin: string }> => {
  const door = assertA04DDoor(d);

  admitSymbolsA04D(symbols); // ≤ 5 books, no COPX, eligible symbols only — before any byte is read

  const parts = [];
  const files = [];

  for (const s of symbols) {
    const x = await symDoor(s, door);

    parts.push(x.sd);
    files.push({ symbol: s, door, bytes: x.bytes, sha256: x.sha256, lastRowUtc: x.lastRowUtc });
  }

  const pd = poolDoorOf(doorNameOf(door, symbols), parts, chronology.firstSession, doorSpecs[door].last);
  const pin = poolDoorPin(pd);

  fs.mkdirSync(path.dirname(doorLogA04D), { recursive: true });
  fs.appendFileSync(
    doorLogA04D,
    `${JSON.stringify({ t: new Date().toISOString(), door: pd.name, symbols, last: doorSpecs[door].last, sessions: pd.sessions, poolDoorPin: pin, files, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );
  return { door: pd, pin };
};

// release the cached sessions of symbols (memory) — the next opening re-verifies the files
export const releaseSymDoorsA04D = () => symDoors.clear();
