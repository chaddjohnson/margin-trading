// The study's doors (PROTOCOL.md §4): DEV (formal development access, equal to Priority 3's D24 prefix), VAL (the
// verified byte prefix through 2026-10-30, behind the development freeze and the validation authorization) and FINAL
// (the pinned vintage through the latest common complete session, behind the sealed validation record). Each reads the
// canonical files in place through the established loader, bounded to its pinned bytes (nothing after them is parsed),
// builds the arrays exactly as Priority 3's FULL door does (symDoorOf, doorOf) and is logged in results/doors.jsonl.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { resolveDataset } from '../lib/dataset.ts';
import { loadDatasetSessions } from '../lib/evaluation.ts';
import { type Door, type SymDoor, doorOf, symDoorOf } from '../vg-d1-growth-joint/data.ts';
import { chronology, dataRoot, doorLogFile, pins, repoRoot, resultsDir, sha256File } from './context.ts';

export type DoorKind = 'DEV' | 'VAL' | 'FINAL';
export type Sym = 'GDX' | 'VGT';
export const syms: readonly Sym[] = ['GDX', 'VGT'];

export interface BytePinOf {
  bytes: number;
  sha256: string;
}

export interface DoorSpec {
  kind: DoorKind;
  end: string;
  pins: Record<Sym, BytePinOf>;
}

export const files = {
  freeze: path.join(resultsDir, 'freeze', 'development-freeze.json'),
  authorization: path.join(resultsDir, 'validation', 'authorization.json'),
  validation: path.join(resultsDir, 'validation', 'validation-record.json'),
  vintage: path.join(resultsDir, 'final', 'vintage.json')
};

export const isSealed = (f: string) => fs.existsSync(f) && (fs.statSync(f).mode & 0o222) === 0;

// Committed: the file's bytes equal its blob at HEAD (read-only git object access; no index write).
export const isCommitted = (f: string) => {
  try {
    const rel = path.relative(repoRoot, f);
    const blob = execFileSync('git', ['--no-optional-locks', '-C', repoRoot, 'show', `HEAD:${rel}`], { maxBuffer: 1 << 30 });

    return Buffer.compare(blob, fs.readFileSync(f)) === 0;
  } catch {
    return false;
  }
};

const readJson = <T>(f: string) => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

// The guard of each door (fail closed).
export const guardErrors = (kind: DoorKind): string[] => {
  const e: string[] = [];

  if (kind === 'DEV') return e;

  for (const f of [files.freeze, files.authorization]) {
    if (!fs.existsSync(f)) e.push(`${path.relative(repoRoot, f)} does not exist`);
    else if (!isSealed(f)) e.push(`${path.relative(repoRoot, f)} is not sealed (read-only)`);
    else if (!isCommitted(f)) e.push(`${path.relative(repoRoot, f)} is not committed at HEAD`);
  }
  if (!e.length) {
    const a = readJson<{ kind: string; freeze: { sha256: string }; once: boolean }>(files.authorization);

    if (a.kind !== 'd1gep validation authorization') e.push('the validation authorization has the wrong kind');
    if (a.freeze?.sha256 !== sha256File(files.freeze)) e.push('the validation authorization is not bound to the sealed development freeze');
  }
  if (kind === 'FINAL') {
    for (const f of [files.validation, files.vintage]) {
      if (!fs.existsSync(f)) e.push(`${path.relative(repoRoot, f)} does not exist`);
      else if (!isSealed(f)) e.push(`${path.relative(repoRoot, f)} is not sealed (read-only)`);
      else if (!isCommitted(f)) e.push(`${path.relative(repoRoot, f)} is not committed at HEAD`);
    }
  }
  return e;
};

export const specOf = (kind: DoorKind): DoorSpec => {
  if (kind === 'DEV') return { kind, end: pins.DEV.end, pins: { GDX: pins.DEV.GDX, VGT: pins.DEV.VGT } };
  if (kind === 'VAL') return { kind, end: pins.VAL.end, pins: { GDX: pins.VAL.GDX, VGT: pins.VAL.VGT } };

  const v = readJson<{ kind: string; endpoint: string; pins: Record<Sym, BytePinOf> }>(files.vintage);

  if (v.kind !== 'd1gep final vintage') throw new Error('the vintage record has the wrong kind');
  return { kind, end: v.endpoint, pins: { GDX: v.pins.GDX, VGT: v.pins.VGT } };
};

export const logDoor = (kind: string, purpose: string, extra: Record<string, unknown>) => {
  fs.mkdirSync(path.dirname(doorLogFile), { recursive: true });
  fs.appendFileSync(doorLogFile, `${JSON.stringify({ t: new Date().toISOString(), door: kind, purpose, pid: process.pid, ...extra })}\n`);
};

export const openDoor = async (kind: DoorKind, purpose: string, o: { log?: boolean } = {}): Promise<Door> => {
  const errors = guardErrors(kind);

  if (errors.length) throw new Error(`door ${kind} refused:\n  - ${errors.join('\n  - ')}`);

  const spec = specOf(kind);
  const parts = {} as Record<Sym, SymDoor>;

  for (const s of syms) {
    const pin = spec.pins[s];
    // DEV: the formal development stage (R1) with its pin; VAL / FINAL: the verified byte prefix (as Priority 3's FULL)
    const loaded = await loadDatasetSessions({
      dataset: resolveDataset(s, 'all', dataRoot),
      startDate: chronology.first,
      endDate: spec.end,
      warmupSessions: 0,
      access: kind === 'DEV' ? 'development' : 'manual evaluation',
      pin
    });
    const rep = loaded.report!;

    if (rep.dataSha256 !== pin.sha256 || rep.dataPrefix?.bytes !== pin.bytes || !rep.dataPrefix.pinned)
      throw new Error(`${s} ${kind}: the input is not the pinned prefix`);
    if (loaded.history[0]!.date !== chronology.first || loaded.history.at(-1)!.date !== spec.end)
      throw new Error(`${s} ${kind} covers ${loaded.history[0]!.date} → ${loaded.history.at(-1)!.date}`);
    parts[s] = symDoorOf(s, loaded.history, pin.sha256);
  }

  const name = `fixture:d1gep ${kind} GDX ${spec.pins.GDX.sha256.slice(0, 12)} VGT ${spec.pins.VGT.sha256.slice(0, 12)}` as const;
  const door = doorOf(name, parts, chronology.first, spec.end);

  if (kind === 'DEV' && door.sessions !== pins.DEV.sessions) throw new Error(`DEV has ${door.sessions} sessions, expected ${pins.DEV.sessions}`);
  if (o.log !== false) logDoor(kind, purpose, { end: spec.end, sessions: door.sessions, pins: spec.pins });
  return door;
};
