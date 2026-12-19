// MSD1-A05A doors (PROTOCOL.md §3; brief 2026-12-19 §4 "Data"): R1 development only — SD03's pinned one-symbol training
// prefixes ending 2019-12-31 (D19), 2021-12-31 (D21), 2023-12-29 (D23) and 2024-12-31 (D24), REUSED UNCHANGED (SD03's
// DOOR_PINS.json specs, size + sha256 + last row verified before a byte is parsed; pinned split ledger; pinned session
// count) and combined into the composition's pool door (its books in canonical order; one common calendar, enforced).
// Refused BEFORE any read: any other door name (FULL, D25, validation), a spec whose last session or cap passes
// 2024-12-31, a door whose end is not its cutoff's. A05A NEVER cuts into SD03's cache: the verified prefix files must
// already exist there (ER-13; preflight EA-0); prefixFileOf re-verifies each one at use. Every opening is logged in
// A05A's own door log. The source is injectable so the same control flow is tested on synthetic files.
import fs from 'node:fs';
import path from 'node:path';
import { type PinnedDoorSpec, type PoolDoor, openPinnedPoolDoor, poolDoorOf, poolDoorPin } from '../d1-pools/door.ts';
import type { SymDoor } from '../vg-d1-growth-joint/data.ts';
import { doorSpecOf } from '../multi-security-d1-pool-sd03/doors.ts';
import { CANON, DOOR_END, R1_DEVELOPMENT_END, R1_FIRST } from './context.ts';

export const DOOR_NAMES = ['D19', 'D21', 'D23', 'D24'] as const;
export type DoorName = (typeof DOOR_NAMES)[number];
export const CAP_LIMIT_UTC = '2025-01-01T05:00:00Z';

export class DoorError extends Error {
  readonly exitCode = 5;
}

export interface DoorSource {
  label: string;
  root: string; // the repository root the pinned canonical files are relative to
  specOf: (sym: string, door: DoorName) => PinnedDoorSpec;
  end: Record<DoorName, string>;
  cacheDir: string; // where the verified prefix files already are (never written by A05A when requireCached)
  requireCached: boolean;
  log: string | null;
}

// production: SD03's pins and SD03's verified prefix cache (read-only)
export const sd03DoorSource = (o: { root: string; sd03CacheDir: string; log: string }): DoorSource => ({
  label: 'SD03 pinned training prefixes',
  root: o.root,
  specOf: (s, d) => doorSpecOf(s as never, d),
  end: DOOR_END as Record<DoorName, string>,
  cacheDir: o.sd03CacheDir,
  requireCached: true,
  log: o.log
});

const prefixPath = (spec: PinnedDoorSpec, p: PinnedDoorSpec['symbols'][number]) =>
  path.join(spec.cacheDir, 'doors', `${p.symbol}-${spec.name}-${p.sha256.slice(0, 16)}.csv`);

// the door checks that run BEFORE any byte is read
export const admitDoor = (src: DoorSource, door: string, books: readonly string[]) => {
  if (!DOOR_NAMES.includes(door as DoorName))
    throw new DoorError(`${door}: A05A opens only D19, D21, D23 and D24 (no FULL, validation or later door)`);
  if (!books.length || books.length > 5) throw new DoorError(`${books.length} books`);

  const canon = [...books].sort((a, b) => CANON.indexOf(a as never) - CANON.indexOf(b as never));

  if (books.some((b) => !CANON.includes(b as never)) || canon.join() !== books.join())
    throw new DoorError(`books [${books.join()}] are not canonical A05A symbols in canonical order`);

  const d = door as DoorName;
  const end = src.end[d];

  if (!end || end > R1_DEVELOPMENT_END) throw new DoorError(`${d} ends ${end}: past the R1 development end`);
  return books.map((s) => {
    const spec = { ...src.specOf(s, d), cacheDir: src.cacheDir };

    if (spec.first < R1_FIRST && src.label.startsWith('SD03')) throw new DoorError(`${s} ${d} starts ${spec.first}`);
    if (spec.last !== end) throw new DoorError(`${s} ${d}: spec ends ${spec.last}, the door ends ${end}`);
    if (spec.last > R1_DEVELOPMENT_END || spec.capUtc > CAP_LIMIT_UTC)
      throw new DoorError(`${s} ${d}: a door past ${R1_DEVELOPMENT_END} is refused`);
    for (const p of spec.symbols) {
      if (p.lastRowUtc >= spec.capUtc) throw new DoorError(`${s} ${d}: pinned last row ${p.lastRowUtc} ≥ cap`);
      if (src.requireCached && !fs.existsSync(prefixPath(spec, p)))
        throw new DoorError(`${s} ${d}: the verified prefix file ${path.basename(prefixPath(spec, p))} is missing`);
    }
    return spec;
  });
};

const symDoors = new Map<string, SymDoor>();

export const openA05aDoor = async (
  src: DoorSource,
  door: string,
  books: readonly string[],
  purpose: string
): Promise<{ door: PoolDoor; pin: string; name: string }> => {
  const specs = admitDoor(src, door, books);
  const parts: SymDoor[] = [];

  for (const spec of specs) {
    const k = `${src.label}|${src.cacheDir}|${spec.name}|${spec.symbols.map((p) => p.sha256).join()}`;
    let x = symDoors.get(k);

    if (!x) {
      const d = await openPinnedPoolDoor(spec, src.root);

      if (d.to !== src.end[door as DoorName]) throw new DoorError(`${spec.name} ends ${d.to}`);
      x = d.sym[spec.symbols[0]!.symbol]!;
      symDoors.set(k, x);
    }
    parts.push(x);
  }

  const name = `A05A-${door}-${books.join('_')}`;
  const d = poolDoorOf(name, parts, parts[0]!.history[0]!.date, src.end[door as DoorName]);

  if (d.to > R1_DEVELOPMENT_END || d.dates.at(-1)! > R1_DEVELOPMENT_END)
    throw new DoorError(`${name} reaches past ${R1_DEVELOPMENT_END}`);

  const pin = poolDoorPin(d);

  if (src.log) {
    fs.mkdirSync(path.dirname(src.log), { recursive: true });
    fs.appendFileSync(
      src.log,
      `${JSON.stringify({ t: new Date().toISOString(), door, name, books, to: d.to, sessions: d.dates.length, pin, purpose })}\n`
    );
  }
  return { door: d, pin, name };
};

export const releaseDoors = () => symDoors.clear();
