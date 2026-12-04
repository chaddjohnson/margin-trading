// The DOOR of a D1-only pool (GPU Phase 12, research/gpu-phase12/DESIGN.md §3.3): N symbols' Datasets and daily signal
// bars on ONE common session calendar — Priority 3's door (src/vg-d1-growth-joint/data.ts doorOf / symDoorOf) generalized
// from the two fixed engine slots to an ordered list of 1…5 symbols. Every book of a pool candidate reads its own
// symbol's SymDoor; the pool's timeline runs on the common sessions (the calendars must agree date by date, open time by
// open time and close time by close time — checked, never repaired).
//
// Builders:
//   - poolDoorOf(name, parts, from, to)            the common-calendar check over SymDoors (any source)
//   - openPinnedPoolDoor(spec)                     verified byte prefixes of the canonical files (pinned bytes + sha256 +
//                                                  last-row time, checked BEFORE a byte is parsed), the canonical session
//                                                  grouping, the canonical forward split adjustment with the CENTRAL split
//                                                  ledger (its sha256 pinned; the events inside the window must equal the
//                                                  spec's expectation, or the door fails closed) — the multi-security
//                                                  study's door method, generic
//   - fixturePoolDoorOf(label, histories, order)   synthetic sessions (tests and adversarial fixtures)
//   - poolDoorFromLegacy(door, symbols)            Priority 3's GDX/VGT door viewed as a pool door (the overlap tests)
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MarketSession } from '#types';
import { barsFromSessions } from '../entry-signals/bars.ts';
import { fixtureDataset } from '../four-family/data.ts';
import { adjustSessionsForSplits, readSplits, type SplitEvent } from '../lib/corporateActions.ts';
import { resolveDataset } from '../lib/dataset.ts';
import { loadDatasetSessions } from '../lib/evaluation.ts';
import { resolution } from '../vg-d1-growth-joint/context.ts';
import type { Door, SymDoor } from '../vg-d1-growth-joint/data.ts';
import { POOL_MAX_BOOKS, SYMBOL_PATTERN } from './topology.ts';

export interface PoolDoor {
  kind: 'd1-pool';
  name: string;
  symbols: string[]; // the door's symbol order (the GPU dataset's symbol slots)
  sym: Record<string, SymDoor>;
  dates: string[]; // the common session calendar
  from: string;
  to: string;
  sessions: number;
}

export const isPoolDoor = (d: unknown): d is PoolDoor => (d as { kind?: string } | null)?.kind === 'd1-pool';

// One SymDoor (Priority 3's symDoorOf: the same construction; the symbol is the real ticker)
export const poolSymDoorOf = (symbol: string, history: MarketSession[], dataSha256: string): SymDoor => {
  const ds = fixtureDataset(history);

  ds.id = `${symbol}:${dataSha256.slice(0, 16)}:${ds.lastDate}`;
  ds.dataHash = dataSha256;

  return { symbol: symbol as SymDoor['symbol'], history, ds, bars: barsFromSessions(history, resolution), dataSha256 };
};

export const poolDoorOf = (name: string, parts: readonly SymDoor[], from: string, to: string): PoolDoor => {
  if (parts.length < 1 || parts.length > POOL_MAX_BOOKS)
    throw new Error(`${name}: a pool door holds 1 to ${POOL_MAX_BOOKS} symbols, not ${parts.length}`);

  const symbols = parts.map((p) => p.symbol as string);

  if (new Set(symbols).size !== symbols.length)
    throw new Error(`${name}: a symbol appears twice (${symbols.join(', ')})`);
  for (const s of symbols) if (!SYMBOL_PATTERN.test(s)) throw new Error(`${name}: invalid symbol ${s}`);

  const ref = parts[0]!.ds;

  for (const p of parts) {
    const ds = p.ds;

    if (ds.dates.length !== ref.dates.length || ds.dates.some((d, i) => d !== ref.dates[i]))
      throw new Error(`${name}: the session calendars of ${parts[0]!.symbol} and ${p.symbol} differ`);
    if (ds.sTime.some((t, i) => t !== ref.sTime[i]) || ds.sCloseTime.some((t, i) => t !== ref.sCloseTime[i]))
      throw new Error(`${name}: ${p.symbol} session times or closes differ from ${parts[0]!.symbol}'s`);
  }

  return {
    kind: 'd1-pool',
    name,
    symbols,
    sym: Object.fromEntries(parts.map((p) => [p.symbol, p])),
    dates: [...ref.dates],
    from,
    to,
    sessions: ref.dates.length
  };
};

export const fixturePoolDoorOf = (
  label: string,
  histories: Record<string, MarketSession[]>,
  order: readonly string[] = Object.keys(histories)
): PoolDoor => {
  const first = histories[order[0]!]!;

  return poolDoorOf(
    `fixture:${label}`,
    order.map((s) => poolSymDoorOf(s, histories[s]!, 'fixture')),
    first[0]!.date,
    first.at(-1)!.date
  );
};

// Priority 3's door seen as a pool door over some of its symbols (the same SymDoor objects: the same arrays)
export const poolDoorFromLegacy = (door: Door, symbols: readonly ('GDX' | 'VGT')[]): PoolDoor =>
  poolDoorOf(
    door.name,
    symbols.map((s) => door.sym[s]),
    door.from,
    door.to
  );

// The calendar view every legacy-shaped consumer needs (a reference symbol's Dataset for session times)
export const referenceOf = (door: PoolDoor, symbol?: string) => door.sym[symbol ?? door.symbols[0]!]!;

// ----- pinned byte-prefix doors of the canonical files -----

export interface PinnedSymbol {
  symbol: string;
  file: string; // the canonical file (absolute, or relative to the repository root)
  bytes: number; // the door's byte prefix
  sha256: string;
  lastRowUtc: string;
  sessions: number;
  splits: { effectiveDate: string; ratio: number }[]; // the expected ledger events inside [first, last]
}

export interface PinnedDoorSpec {
  name: string;
  first: string; // the first session (YYYY-MM-DD)
  last: string; // the last session
  capUtc: string; // every row of the prefix is before this UTC instant
  symbols: PinnedSymbol[]; // in the door's symbol order
  splitsLedger: { file: string; sha256: string };
  cacheDir: string; // where the verified prefix files are cut (write-once, verified; a job's own cache)
}

const sha256File = (file: string) => {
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
const rowTime = (line: string) => line.slice(0, line.indexOf(',')).replaceAll('"', '');

// The verified prefix file of one symbol (cut once from the canonical file; an existing file must hold exactly the pinned
// bytes). Nothing after the pinned prefix is ever read.
export const prefixFileOf = (spec: PinnedDoorSpec, p: PinnedSymbol, root: string) => {
  const target = path.join(spec.cacheDir, 'doors', `${p.symbol}-${spec.name}-${p.sha256.slice(0, 16)}.csv`);
  const check = (file: string) => {
    const st = fs.statSync(file);

    if (st.size !== p.bytes) throw new Error(`${file}: ${st.size} bytes, pinned ${p.bytes}`);
    if (sha256File(file) !== p.sha256) throw new Error(`${file}: sha256 differs from the pin ${p.sha256}`);

    const fd = fs.openSync(file, 'r');
    const tail = Buffer.alloc(Math.min(200, st.size));

    fs.readSync(fd, tail, 0, tail.length, st.size - tail.length);
    fs.closeSync(fd);

    const last = rowTime(tail.toString('utf8').trim().split('\n').at(-1)!);

    if (last !== p.lastRowUtc || !(last < spec.capUtc))
      throw new Error(`${file}: last row ${last} (pinned ${p.lastRowUtc})`);
  };

  if (!fs.existsSync(target)) {
    const src = path.isAbsolute(p.file) ? p.file : path.join(root, p.file);
    const fd = fs.openSync(src, 'r');
    const bytes = Buffer.alloc(p.bytes);

    try {
      if (fs.readSync(fd, bytes, 0, p.bytes, 0) !== p.bytes) throw new Error(`${src}: shorter than the pinned prefix`);
    } finally {
      fs.closeSync(fd);
    }
    if (createHash('sha256').update(bytes).digest('hex') !== p.sha256)
      throw new Error(`${src}: the first ${p.bytes} bytes differ from the pin ${p.sha256}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });

    const tmp = `${target}.tmp-${process.pid}`;

    fs.writeFileSync(tmp, bytes);
    try {
      fs.linkSync(tmp, target);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  }
  check(target);
  return target;
};

export const ledgerSplitsOf = (spec: PinnedDoorSpec, p: PinnedSymbol, root: string): SplitEvent[] => {
  const ledger = path.isAbsolute(spec.splitsLedger.file)
    ? spec.splitsLedger.file
    : path.join(root, spec.splitsLedger.file);
  const sha = sha256File(ledger);

  if (sha !== spec.splitsLedger.sha256)
    throw new Error(`${ledger}: sha256 ${sha} ≠ pinned ${spec.splitsLedger.sha256}`);

  const s = readSplits(ledger).filter(
    (x) => x.symbol === p.symbol && x.effectiveDate >= spec.first && x.effectiveDate <= spec.last
  );
  const got = s.map((x) => `${x.effectiveDate}:${x.ratio}`).join(',');
  const want = p.splits.map((x) => `${x.effectiveDate}:${x.ratio}`).join(',');

  if (got !== want)
    throw new Error(
      `${p.symbol}: the split ledger lists [${got}] inside the door; the pinned expectation is [${want}]`
    );
  return s;
};

export const openPinnedPoolDoor = async (spec: PinnedDoorSpec, root: string): Promise<PoolDoor> => {
  const parts: SymDoor[] = [];

  for (const p of spec.symbols) {
    const file = prefixFileOf(spec, p, root);
    const loaded = await loadDatasetSessions({
      dataset: resolveDataset(p.symbol, file),
      startDate: spec.first,
      endDate: spec.last,
      warmupSessions: 0
    });

    if (loaded.warmup !== 0) throw new Error(`${p.symbol} ${spec.name}: unexpected warm-up sessions`);

    const history = adjustSessionsForSplits(loaded.history, p.symbol, ledgerSplitsOf(spec, p, root)).sessions;

    if (history[0]!.date !== spec.first || history.at(-1)!.date !== spec.last)
      throw new Error(`${p.symbol} ${spec.name} covers ${history[0]!.date} → ${history.at(-1)!.date}`);
    if (history.length !== p.sessions)
      throw new Error(`${p.symbol} ${spec.name}: ${history.length} sessions, pinned ${p.sessions}`);
    parts.push(poolSymDoorOf(p.symbol, history, p.sha256));
  }

  return poolDoorOf(spec.name, parts, spec.first, spec.last);
};

// The digest of a pool door's identity (names, calendar, each symbol's data sha256 in the door's order)
export const poolDoorPin = (door: PoolDoor) =>
  createHash('sha256')
    .update(
      JSON.stringify({
        name: door.name,
        symbols: door.symbols,
        sessions: door.sessions,
        from: door.from,
        to: door.to,
        data: door.symbols.map((s) => door.sym[s]!.dataSha256)
      })
    )
    .digest('hex');
