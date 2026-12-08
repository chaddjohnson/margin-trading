// gpu-phase14: real-data D1-pool doors from the study's verified pins (research/gpu-phase14/data/POOL_DOOR_PINS.json,
// tools/gpu-phase14/door-pins.ts: byte prefixes of the canonical files of seven symbols on the development doors D19–D24,
// equal to the multi-security study's sealed pins and Priority 3's). A door is any 1…5 of those symbols in a given
// order, built by src/d1-pools/door.ts openPinnedPoolDoor (the prefix verified before a byte is parsed, the canonical
// session grouping, the central split ledger with the pinned expectation). Every opening is logged in this study's
// results/doors.jsonl. Development windows only: nothing after 2024-12-31 is pinned or read.
import fs from 'node:fs';
import path from 'node:path';
import { type PoolDoor, openPinnedPoolDoor } from '../d1-pools/door.ts';
import { cacheDir, logDoor, repoRoot, researchDir } from './context.ts';

export const poolPinsFile = path.join(researchDir, 'data', 'POOL_DOOR_PINS.json');
export type PoolDoorName = 'D19' | 'D21' | 'D23' | 'D24';

interface Pins {
  first: string;
  doors: Record<PoolDoorName, { last: string; capUtc: string }>;
  splitsLedger: { file: string; sha256: string };
  symbols: Record<
    string,
    {
      file: string;
      splits: { effectiveDate: string; ratio: number }[];
      doors: Record<PoolDoorName, { bytes: number; sha256: string; lastRowUtc: string; sessions: number }>;
    }
  >;
  allChecksPass: boolean;
}

export const readPoolPins = (): Pins => {
  const p = JSON.parse(fs.readFileSync(poolPinsFile, 'utf8')) as Pins;

  if (!p.allChecksPass) throw new Error(`${poolPinsFile}: the pins did not verify`);
  return p;
};

// GPU Phase 14 (MSD1 A04D): the six eligible symbols; COPX is excluded by the owner from every new run
export const POOL_SYMBOLS = ['ITB', 'DE', 'DIS', 'IYT', 'VGT', 'GDX'] as const;
const cache = new Map<string, PoolDoor>();

// gpu-phase14: release every cached door (a tool that walks many pool doors keeps one at a time)
export const clearPoolDoorCache = () => cache.clear();

export const poolDoorName = (name: PoolDoorName, symbols: readonly string[]) => `${name}:${symbols.join('+')}`;

export const openPoolDoor = async (
  name: PoolDoorName,
  symbols: readonly string[],
  purpose: string
): Promise<PoolDoor> => {
  const key = poolDoorName(name, symbols);
  const hit = cache.get(key);

  if (hit) return hit;

  const pins = readPoolPins();
  const spec = pins.doors[name];
  const door = await openPinnedPoolDoor(
    {
      name: key,
      first: pins.first,
      last: spec.last,
      capUtc: spec.capUtc,
      splitsLedger: pins.splitsLedger,
      cacheDir: path.join(cacheDir, 'pool-doors'),
      symbols: symbols.map((s) => {
        const p = pins.symbols[s];

        if (!p) throw new Error(`${s} is not a pinned symbol (${Object.keys(pins.symbols).join(', ')})`);
        // the expected ledger events inside THIS door's window (the pins list the whole development window's)
        return {
          symbol: s,
          file: p.file,
          ...p.doors[name],
          splits: p.splits.filter((x) => x.effectiveDate >= pins.first && x.effectiveDate <= spec.last)
        };
      })
    },
    repoRoot
  );

  logDoor(key, purpose, {
    sha256: Object.fromEntries(door.symbols.map((s) => [s, door.sym[s]!.dataSha256])),
    sessions: door.sessions,
    first: door.dates[0],
    last: door.dates.at(-1)
  });
  cache.set(key, door);
  return door;
};
