// MSD1-A04B doors: A03/A04's door construction exactly (src/multi-security-d1-pool-a04/doors.ts: pool doors of 1–5
// symbols from A01's VERIFIED byte-prefix door files D21, D23, D24 — size, sha256 and last row checked BEFORE parsing —,
// the canonical session grouping and pinned split adjustment, one common calendar), logged in
// assignment04b/results/doors.jsonl (A01–A04's door logs are never written). No door reaches 2025: D24 ends 2024-12-31;
// no FULL or validation door exists here. Every opening is admitted (≤ 5 distinct known symbols) BEFORE a byte is read.
import fs from 'node:fs';
import path from 'node:path';
import { type DoorName, type Sym, chronology } from '../multi-security-d1-pool/context.ts';
import { doorSessions, doorSpecs, readPins, verifyDoorFile } from '../multi-security-d1-pool/doors.ts';
import { type PoolDoor, poolDoorOf, poolDoorPin, poolSymDoorOf } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { DEVELOPMENT, UNIVERSE, doorLogA04B } from './context.ts';

export type A04BDoor = 'D21' | 'D23' | 'D24';
export const A04B_DOORS: readonly A04BDoor[] = ['D21', 'D23', 'D24'];

// the topology guard (brief §1.1): 1–5 distinct known books, refused before any data or job access
export const admitSymbols = (symbols: readonly string[]) => {
  if (!Array.isArray(symbols) || symbols.length < 1) throw new Error('A04B: zero-book configuration refused');
  if (symbols.length > 5) throw new Error(`A04B: ${symbols.length} books refused (at most five, never 6 or 7)`);
  if (new Set(symbols).size !== symbols.length) throw new Error(`A04B: duplicate book in ${symbols.join('+')}`);
  for (const s of symbols)
    if (!(UNIVERSE as readonly string[]).includes(s)) throw new Error(`A04B: unknown book ${s}`);
  return symbols;
};

export const assertA04BDoor = (d: string): A04BDoor => {
  if (!(A04B_DOORS as readonly string[]).includes(d))
    throw new Error(`${d}: A04B opens only D21, D23 and D24 (no FULL or validation door)`);
  if (doorSpecs[d as DoorName].last > DEVELOPMENT.last) throw new Error(`${d} ends after the development window`);
  return d as A04BDoor;
};

const symDoors = new Map<string, { sd: SymDoor; bytes: number; sha256: string; lastRowUtc: string }>();

const symDoor = async (sym: string, d: A04BDoor) => {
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
    if (history.at(-1)!.date > DEVELOPMENT.last) throw new Error(`${sym} ${d}: a session after the development end`);
    x = { sd: poolSymDoorOf(sym, history, v.sha256), bytes: v.bytes, sha256: v.sha256, lastRowUtc: v.lastRowUtc };
    symDoors.set(key, x);
  }
  return x;
};

export const doorNameOf = (door: string, symbols: readonly string[]) => `MSD1-A04B-${door}-${symbols.join('+')}`;

export const openA04BPoolDoor = async (
  symbols: readonly string[],
  d: string,
  use: string
): Promise<{ door: PoolDoor; pin: string }> => {
  admitSymbols(symbols); // before any byte is read
  const door = assertA04BDoor(d);
  const parts = [];
  const files = [];

  for (const s of symbols) {
    const x = await symDoor(s, door);

    parts.push(x.sd);
    files.push({ symbol: s, door, bytes: x.bytes, sha256: x.sha256, lastRowUtc: x.lastRowUtc });
  }

  const pd = poolDoorOf(doorNameOf(door, symbols), parts, chronology.firstSession, doorSpecs[door].last);
  const pin = poolDoorPin(pd);

  fs.mkdirSync(path.dirname(doorLogA04B), { recursive: true });
  fs.appendFileSync(
    doorLogA04B,
    `${JSON.stringify({ t: new Date().toISOString(), door: pd.name, symbols, last: doorSpecs[door].last, sessions: pd.sessions, poolDoorPin: pin, files, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );
  return { door: pd, pin };
};

export const releaseSymDoors = () => symDoors.clear();
