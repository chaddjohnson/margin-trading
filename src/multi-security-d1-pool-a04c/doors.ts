// MSD1-A04C doors and pool admission. Pool doors of 1–5 ACTIVE symbols built from A01's VERIFIED byte-prefix door files
// (size, sha256 and last row checked BEFORE parsing; the canonical session grouping and the pinned split adjustment; one
// common calendar), exactly A03/A04/A04B's construction, logged in assignment04c/results/doors.jsonl. Doors: D19 (C19's
// training door), D21, D23, D24 (training doors of C21/C23 and outer doors of C19/C21/C23). No door reaches 2025; no FULL
// or validation door exists here. EVERY request is admitted BEFORE a byte is read: zero books, six or more, duplicates,
// unknown tickers and the denylisted COPX are refused (brief §0, §1.1).
import fs from 'node:fs';
import path from 'node:path';
import { type DoorName, type Sym, chronology } from '../multi-security-d1-pool/context.ts';
import { doorSessions, doorSpecs, readPins, verifyDoorFile } from '../multi-security-d1-pool/doors.ts';
import { type PoolDoor, poolDoorOf, poolDoorPin, poolSymDoorOf } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { type PoolTopology, topologyOf } from '../d1-pools/topology.ts';
import { categoryOf } from '../multi-security-d1-pool-a02/pools.ts';
import {
  type A04CDoor,
  A04C_DOORS,
  ACTIVE_UNIVERSE,
  DENYLIST,
  DEVELOPMENT,
  MAX_BOOKS,
  doorLogA04C
} from './context.ts';

export class A04CAdmissionError extends Error {
  constructor(readonly errors: string[]) {
    super(`A04C refused before any data access: ${errors.join('; ')}`);
  }
}

// errors of a symbol list (empty = admissible); a one-book list is admissible (standalone diagnostics)
export const admissionErrorsA04C = (symbols: unknown): string[] => {
  if (!Array.isArray(symbols)) return ['symbols must be a list'];

  const e: string[] = [];

  if (symbols.length < 1) e.push('zero-book configuration');
  if (symbols.length > MAX_BOOKS) e.push(`${symbols.length} books (at most ${MAX_BOOKS}; never 6 or 7)`);
  if (new Set(symbols).size !== symbols.length) e.push(`duplicate book in [${symbols.join(', ')}]`);
  for (const s of symbols) {
    if ((DENYLIST as readonly unknown[]).includes(s))
      e.push(`${String(s)} is denylisted (owner decision, A04C brief §0)`);
    else if (!(ACTIVE_UNIVERSE as readonly unknown[]).includes(s)) e.push(`unknown ticker ${JSON.stringify(s)}`);
  }
  return e;
};

export const admitSymbolsA04C = (symbols: readonly string[]): string[] => {
  const e = admissionErrorsA04C(symbols);

  if (e.length) throw new A04CAdmissionError(e);
  return [...symbols].sort((a, b) => ACTIVE_UNIVERSE.indexOf(a as never) - ACTIVE_UNIVERSE.indexOf(b as never));
};

// the canonical topology (lexical book order and lexical tie order), admitted first
export const topologyA04C = (symbols: readonly string[]): PoolTopology => {
  const s = admitSymbolsA04C(symbols);

  return topologyOf(s, s);
};

export const assertA04CDoor = (d: string): A04CDoor => {
  if (!(A04C_DOORS as readonly string[]).includes(d))
    throw new A04CAdmissionError([`${d}: A04C opens only D19, D21, D23 and D24 (no FULL or validation door)`]);
  if (doorSpecs[d as DoorName].last > DEVELOPMENT.last) throw new Error(`${d} ends after the development window`);
  return d as A04CDoor;
};

const symDoors = new Map<string, { sd: SymDoor; bytes: number; sha256: string; lastRowUtc: string }>();

const symDoor = async (sym: string, d: A04CDoor) => {
  const key = `${sym}|${d}`;
  let x = symDoors.get(key);

  if (!x) {
    const pins = readPins();
    const v = verifyDoorFile(sym as Sym, d, pins); // size, sha256 and last row BEFORE parsing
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

export const doorNameA04C = (door: string, symbols: readonly string[]) => `MSD1-A04C-${door}-${symbols.join('+')}`;

const poolDoors = new Map<string, { door: PoolDoor; pin: string }>();

export const openA04CPoolDoor = async (
  symbols: readonly string[],
  d: string,
  use: string
): Promise<{ door: PoolDoor; pin: string }> => {
  const syms = admitSymbolsA04C(symbols); // before any byte is read
  const door = assertA04CDoor(d);
  const key = `${door}|${syms.join('+')}`;
  const hit = poolDoors.get(key);

  if (hit) return hit;

  const parts = [];
  const files = [];

  for (const s of syms) {
    const x = await symDoor(s, door);

    parts.push(x.sd);
    files.push({ symbol: s, door, bytes: x.bytes, sha256: x.sha256, lastRowUtc: x.lastRowUtc });
  }

  const pd = poolDoorOf(doorNameA04C(door, syms), parts, chronology.firstSession, doorSpecs[door].last);
  const pin = poolDoorPin(pd);

  fs.mkdirSync(path.dirname(doorLogA04C), { recursive: true });
  fs.appendFileSync(
    doorLogA04C,
    `${JSON.stringify({ t: new Date().toISOString(), door: pd.name, symbols: syms, last: doorSpecs[door].last, sessions: pd.sessions, poolDoorPin: pin, files, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );

  const out = { door: pd, pin };

  poolDoors.set(key, out);
  return out;
};

export const releaseDoorsA04C = () => {
  symDoors.clear();
  poolDoors.clear();
};

// ----- the 56 COPX-free pools of the active universe (2–5 distinct books) -----
export interface PoolA04C {
  key: string;
  symbols: string[];
  size: number;
  category: ReturnType<typeof categoryOf>;
}

const subsets = (k: number, from: readonly string[]): string[][] => {
  if (k === 0) return [[]];
  if (from.length < k) return [];

  const [h, ...rest] = from;

  return [...subsets(k - 1, rest).map((s) => [h!, ...s]), ...subsets(k, rest)];
};

export const poolsA04C = (): PoolA04C[] => {
  const out: PoolA04C[] = [];

  for (let k = 2; k <= MAX_BOOKS; k++)
    for (const s of subsets(k, ACTIVE_UNIVERSE)) {
      admitSymbolsA04C(s);
      out.push({ key: s.join('+'), symbols: s, size: k, category: categoryOf(s) });
    }
  return out;
};
