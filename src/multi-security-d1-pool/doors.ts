// MSD1-A01's data doors (PROTOCOL.md §3): P9-MSFT's doors.ts generalized to the study's seven symbols, WITHOUT a FULL
// door. Each canonical file data/<SYM>/data.csv (Alpaca SIP 1-minute, raw prices; verified by `npm run datasets`; sha256
// pinned in data/DOOR_PINS.json) is cut into FOUR physical byte prefixes — D19, D21, D23, D24 (through 2019-12-31,
// 2021-12-31, 2023-12-29, 2024-12-31) — each holding every row whose UTC time is before the New York midnight after its
// last session; each is verified by size, sha256 and last-row time BEFORE a byte is parsed. A door is loaded through the
// canonical session grouping (src/lib/evaluation.ts loadDatasetSessions on the explicit file: the regular session and the
// official closing print only) and forward split-adjusted by the canonical function (src/lib/corporateActions.ts
// adjustSessionsForSplits) with the CENTRAL split ledger config/market-events/splits.json (sha256 pinned). The events the
// ledger lists for a symbol inside the development window must equal the study's frozen expectation (expectedSplits: IYT
// 4-for-1 on 2024-03-07; none for the other six — verified independently by the data audit), or the doors fail closed.
//
// THERE IS NO DOOR BEYOND 2024-12-31: assignment 01 never reads a validation-period (2025-01-01 → 2026-10-23) or later
// price. (The data pins of STANDARD_ADOPTION.json record each file's byte prefix through the validation end — a hash of
// bytes, never a parsed price.)
//
// The order of openings (fold discipline), strictly C19 → C21 → C23 → C24, for all symbols together:
//   D19  C19 training; engineering at any time
//   D21  C19's slices: after selection/C19.json is sealed AND committed; C21's training: after slices/C19.json
//   D23  C21's slices: after selection/C21.json; C23's training: after slices/C21.json
//   D24  C23's slices: after selection/C23.json; C24's training: after slices/C23.json AND sequential.json
//   Engineering BEFORE the protocol freeze: D19–D24 (parity, causality, pilot). Report-only diagnostics of frozen subjects
//   after the record that last opened the door is sealed and committed.
// Every opening is logged in results/doors.jsonl.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MarketSession } from '#types';
import { barsFromSessions } from '../entry-signals/bars.ts';
import { fixtureDataset } from '../four-family/data.ts';
import { adjustSessionsForSplits, readSplits, splitsFile, type SplitEvent } from '../lib/corporateActions.ts';
import { resolveDataset } from '../lib/dataset.ts';
import { loadDatasetSessions } from '../lib/evaluation.ts';
import { resolution } from '../vg-d1-growth-joint/context.ts';
import { type Door, type SymDoor, doorOf } from '../vg-d1-growth-joint/data.ts';
import {
  type CutoffKey,
  type DoorName,
  type Sym,
  SYMBOLS,
  cacheDir,
  chronology,
  doorLog,
  freezeFile,
  repoRoot,
  researchDir,
  resultsDir
} from './context.ts';
import { isCommitted, isSealed, rel } from './records.ts';

export const canonicalFile = (sym: Sym) => path.join(repoRoot, 'data', sym, 'data.csv');
export const splitsLedgerFile = splitsFile;
export const doorPinsFile = path.join(researchDir, 'data', 'DOOR_PINS.json');
export const doorFile = (sym: Sym, d: DoorName) => path.join(cacheDir, 'doors', `${sym}-${d}.csv`);

export const doorSpecs: Record<DoorName, { last: string; capUtc: string }> = {
  D19: { last: '2019-12-31', capUtc: '2020-01-01T05:00:00Z' },
  D21: { last: '2021-12-31', capUtc: '2022-01-01T05:00:00Z' },
  D23: { last: '2023-12-29', capUtc: '2024-01-01T05:00:00Z' },
  D24: { last: '2024-12-31', capUtc: '2025-01-01T05:00:00Z' }
};
export const doorNames: readonly DoorName[] = ['D19', 'D21', 'D23', 'D24'];

// The frozen expectation of split events inside the development window (2016-01-04 → 2024-12-31) per symbol. VGT's
// 2026-04-21 8-for-1 split lies after every door and is never applied by a door.
export const expectedSplits: Record<Sym, { effectiveDate: string; ratio: number }[]> = {
  COPX: [],
  ITB: [],
  DE: [],
  DIS: [],
  IYT: [{ effectiveDate: '2024-03-07', ratio: 4 }],
  VGT: [],
  GDX: []
};

export interface Pin {
  bytes: number;
  rows: number;
  sha256: string;
  lastRowUtc: string;
  sessions: number;
}
export interface SymPins {
  canonical: { file: string; bytes: number; rows: number; sha256: string; firstRowUtc: string; lastRowUtc: string };
  splits: { effectiveDate: string; ratio: number }[];
  doors: Record<DoorName, Pin>;
}
export interface DoorPins {
  kind: 'MSD1-A01 door pins';
  splitsLedger: { file: string; sha256: string };
  symbols: Record<Sym, SymPins>;
}

export const sha256File = (file: string) => {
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

export const readPins = (): DoorPins => JSON.parse(fs.readFileSync(doorPinsFile, 'utf8')) as DoorPins;

// A symbol's events in the central split ledger inside the development window, the ledger verified against its pin and
// the events against the frozen expectation (fail closed on any difference)
export const splitsOf = (sym: Sym, pins: DoorPins | null = readPins()): SplitEvent[] => {
  if (pins) {
    const sha = sha256File(splitsLedgerFile);

    if (sha !== pins.splitsLedger.sha256)
      throw new Error(`${rel(splitsLedgerFile)}: sha256 ${sha} ≠ pinned ${pins.splitsLedger.sha256}`);
  }

  const s = readSplits(splitsLedgerFile).filter(
    (x) =>
      x.symbol === sym && x.effectiveDate >= chronology.firstSession && x.effectiveDate <= chronology.developmentEnd
  );
  const got = s.map((x) => `${x.effectiveDate}:${x.ratio}`).join(',');
  const want = expectedSplits[sym].map((x) => `${x.effectiveDate}:${x.ratio}`).join(',');

  if (got !== want)
    throw new Error(
      `${sym}: the central split ledger lists [${got}] in the development window; the study's frozen expectation is [${want}]`
    );
  return s;
};

// Cuts every prefix door of a symbol from its canonical file (byte prefixes; written atomically once) and returns the pins.
export const cutDoors = (
  sym: Sym
): { canonical: SymPins['canonical']; doors: Record<DoorName, Omit<Pin, 'sessions'>> } => {
  const file0 = canonicalFile(sym);
  const text = fs.readFileSync(file0);
  const lines = text.toString('utf8').trimEnd().split('\n');
  const doors = {} as Record<DoorName, Omit<Pin, 'sessions'>>;

  for (const d of doorNames) {
    const spec = doorSpecs[d];
    let start = 0;
    let rows = 0;

    while (start < text.length) {
      let end = text.indexOf(10, start);

      if (end < 0) end = text.length;
      if (rowTime(text.subarray(start, Math.min(end, start + 40)).toString('utf8')) >= spec.capUtc) break;
      rows++;
      start = end + 1;
    }

    const file = doorFile(sym, d);
    const bytes = text.subarray(0, start);

    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) {
      if (!fs.readFileSync(file).equals(bytes)) throw new Error(`${rel(file)} exists with other bytes`);
    } else {
      fs.writeFileSync(`${file}.tmp`, bytes);
      fs.renameSync(`${file}.tmp`, file);
    }
    doors[d] = {
      bytes: start,
      rows,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      lastRowUtc: rowTime(lines[rows - 1]!)
    };
  }

  return {
    canonical: {
      file: rel(file0),
      bytes: text.length,
      rows: lines.length,
      sha256: createHash('sha256').update(text).digest('hex'),
      firstRowUtc: rowTime(lines[0]!),
      lastRowUtc: rowTime(lines.at(-1)!)
    },
    doors
  };
};

export const verifyDoorFile = (sym: Sym, d: DoorName, pins: DoorPins = readPins()) => {
  const pin = pins.symbols[sym].doors[d];
  const file = doorFile(sym, d);
  const stat = fs.statSync(file);

  if (stat.size !== pin.bytes) throw new Error(`${rel(file)}: ${stat.size} bytes, expected ${pin.bytes}`);

  const sha = sha256File(file);

  if (sha !== pin.sha256) throw new Error(`${rel(file)}: sha256 ${sha}, expected ${pin.sha256}`);

  const fd = fs.openSync(file, 'r');
  const tailBuf = Buffer.alloc(Math.min(200, stat.size));

  fs.readSync(fd, tailBuf, 0, tailBuf.length, stat.size - tailBuf.length);
  fs.closeSync(fd);

  const last = rowTime(tailBuf.toString('utf8').trim().split('\n').at(-1)!);

  if (last !== pin.lastRowUtc || !(last < doorSpecs[d].capUtc)) throw new Error(`${rel(file)}: last row ${last}`);
  return { bytes: stat.size, sha256: sha, lastRowUtc: last, rows: pin.rows };
};

// One SymDoor (Priority 3's symDoorOf, unexported there: the same construction); the engine slot is the VGT-named one
export const symDoorOf = (sym: Sym, history: MarketSession[], dataSha256: string): SymDoor => {
  const ds = fixtureDataset(history);

  ds.id = `${sym}:${dataSha256.slice(0, 16)}:${ds.lastDate}`;
  ds.dataHash = dataSha256;

  return { symbol: 'VGT', history, ds, bars: barsFromSessions(history, resolution), dataSha256 };
};

// The sessions of a door file: canonical grouping of the explicit file, then the canonical forward split adjustment.
export const doorSessions = async (sym: Sym, d: DoorName, pins: DoorPins | null = readPins()) => {
  const loaded = await loadDatasetSessions({
    dataset: resolveDataset(sym, doorFile(sym, d)),
    startDate: chronology.firstSession,
    endDate: doorSpecs[d].last,
    warmupSessions: 0
  });

  if (loaded.warmup !== 0) throw new Error(`${sym} ${d}: unexpected warm-up sessions`);

  const adjusted = adjustSessionsForSplits(loaded.history, sym, splitsOf(sym, pins));

  return { history: adjusted.sessions, applied: adjusted.applied };
};

// The engine door: both engine slots carry the one SymDoor of the symbol (only the VGT-named slot's D1 book trades).
export const buildDoor = async (sym: Sym, d: DoorName, pins: DoorPins = readPins()): Promise<Door> => {
  const v = verifyDoorFile(sym, d, pins);
  const { history } = await doorSessions(sym, d, pins);

  if (history[0]!.date !== chronology.firstSession || history.at(-1)!.date !== doorSpecs[d].last)
    throw new Error(`${sym} ${d} covers ${history[0]!.date} → ${history.at(-1)!.date}`);
  if (history.length !== pins.symbols[sym].doors[d].sessions)
    throw new Error(`${sym} ${d}: ${history.length} sessions, pinned ${pins.symbols[sym].doors[d].sessions}`);

  const sd = symDoorOf(sym, history, v.sha256);

  // the door's name is the plain door (every official job is ONE symbol with its own dataset cache, src/gpu-jobs/jobs.ts);
  // the symbol is carried by the dataset id (symDoorOf), the EvalLab door pin `<SYM>:<sha256>` and the job id
  return doorOf(d, { GDX: sd, VGT: sd }, chronology.firstSession, doorSpecs[d].last);
};

// ----- the guard of every opening -----

export const symSelectionFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'selection', cut, `${sym}.json`);
export const selectionFile = (cut: CutoffKey) => path.join(resultsDir, 'selection', `${cut}.json`);
export const symSliceFile = (cut: CutoffKey, sym: Sym) => path.join(resultsDir, 'slices', cut, `${sym}.json`);
export const sliceFile = (cut: CutoffKey) => path.join(resultsDir, 'slices', `${cut}.json`);
export const sequentialFile = path.join(resultsDir, 'sequential.json');
export const frozenCandidatesFile = path.join(researchDir, 'frozen_candidates.json');

export type DoorUse = 'training' | 'slice' | 'engineering' | 'diagnostic';

export interface DoorState {
  exists: (file: string) => boolean;
  sealed: (file: string) => boolean;
  committed: (file: string) => boolean;
}
export const fsState: DoorState = {
  exists: (f) => fs.existsSync(f),
  sealed: (f) => isSealed(f),
  committed: (f) => isCommitted(f)
};

const trainingPrereq: Record<DoorName, CutoffKey | null> = { D19: null, D21: 'C19', D23: 'C21', D24: 'C23' };
const sliceOf: Partial<Record<DoorName, CutoffKey>> = { D21: 'C19', D23: 'C21', D24: 'C23' };

export const doorGuard = (sym: Sym, name: DoorName, use: DoorUse, purpose: string, st: DoorState = fsState) => {
  const sealedCommitted = (file: string) => st.sealed(file) && st.committed(file);
  const require_ = (file: string, why: string) => {
    if (!st.sealed(file)) throw new Error(`${why}: ${rel(file)} is not sealed`);
    if (!st.committed(file)) throw new Error(`${why}: ${rel(file)} is not committed unchanged`);
  };

  if (!SYMBOLS.includes(sym)) throw new Error(`${sym} is not a study symbol`);
  if (!doorNames.includes(name))
    throw new Error(`${name}: the study has no such door (nothing after 2024-12-31 is ever opened)`);
  if (!purpose) throw new Error('a door opening needs its purpose');
  if (use === 'engineering') {
    if (name === 'D19') return;
    if (st.exists(freezeFile)) throw new Error(`engineering reads ${name} only before the protocol freeze`);
    return;
  }
  if (use === 'training') {
    const prev = trainingPrereq[name];

    if (prev) require_(sliceFile(prev), `${sym} ${name} (training)`);
    if (name === 'D24') require_(sequentialFile, `${sym} D24 (C24 training)`);
    return;
  }
  if (use === 'slice') {
    const cut = sliceOf[name];

    if (!cut) throw new Error(`${name} is not a slice door`);
    require_(selectionFile(cut), `${sym} ${name} (${cut} next slice)`);
    if (st.exists(symSliceFile(cut, sym)))
      throw new Error(
        `${sym} ${name}: the ${cut} slice record is sealed; the official slice evaluation is not repeated`
      );
    return;
  }
  // report-only diagnostics of frozen subjects: a door only after the sealed, committed record that last opened it (D24:
  // the frozen candidates, after the C24 selection)
  if (name === 'D24') {
    if (!sealedCommitted(selectionFile('C24')))
      throw new Error('D24: diagnostics read it only after the sealed, committed C24 selection');
  } else {
    const cut = sliceOf[name];

    if (cut && !sealedCommitted(sliceFile(cut)))
      throw new Error(`${name}: diagnostics only after the sealed ${cut} slice record`);
  }
};

export const logDoor = (door: string, purpose: string, extra: Record<string, unknown> = {}) => {
  fs.mkdirSync(path.dirname(doorLog), { recursive: true });
  fs.appendFileSync(
    doorLog,
    `${JSON.stringify({ t: new Date().toISOString(), door, purpose, pid: process.pid, ...extra })}\n`
  );
};

const doorCache = new Map<string, Door>();

export const openStudyDoor = async (sym: Sym, name: DoorName, use: DoorUse, purpose: string): Promise<Door> => {
  doorGuard(sym, name, use, purpose);

  const key = `${sym}-${name}`;
  const door = doorCache.get(key) ?? (await buildDoor(sym, name));

  doorCache.set(key, door);
  logDoor(key, `${use}: ${purpose}`, {
    sha256: door.sym.VGT.dataSha256,
    sessions: door.sessions,
    first: door.dates[0],
    last: door.dates.at(-1)
  });
  return door;
};
