// MSD1-A02 shared plumbing for the NON-OFFICIAL diagnostic tools (assignment02/PROTOCOL.md §2, §4–§8): the purpose gate,
// the assignment's own door log (A01's results/doors.jsonl is never written), the A01-format CSV writer, the sealed
// frozen candidates, and the Phase 12 one-book mapping of a frozen candidate. Nothing here evaluates officially, searches,
// or reads a byte after 2024-12-31: doors are A01's pinned byte prefixes D19–D24, verified before parsing.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import type { Door, SymDoor } from '../../../src/vg-d1-growth-joint/data.ts';
import { type DoorName, type Sym, SYMBOLS, repoRoot, researchDir } from '../../../src/multi-security-d1-pool/context.ts';
import { buildDoor, doorSpecs, frozenCandidatesFile, readPins, verifyDoorFile } from '../../../src/multi-security-d1-pool/doors.ts';
import { readSealed } from '../../../src/multi-security-d1-pool/records.ts';
import * as S from '../../../src/multi-security-d1-pool/space.ts';
import type { Cfg } from '../../../src/multi-security-d1-pool/space.ts';
import { type PoolDoor, poolDoorOf, poolSymDoorOf } from '../../../src/d1-pools/door.ts';
import { topologyOf } from '../../../src/d1-pools/topology.ts';
import type { PoolCandidate } from '../../../src/d1-pools/config.ts';

export const a02Dir = path.join(researchDir, 'assignment02');
export const a02Results = path.join(a02Dir, 'results');
export const a02Cache = path.join(a02Dir, 'cache');
export const doorLogA02 = path.join(a02Results, 'doors.jsonl');
export { SYMBOLS, repoRoot, researchDir };
export type { Sym, Cfg, DoorName };

export const requireDiagnostic = (tool: string) => {
  const p = assertNonOfficialCpuRun(tool);

  if (p !== 'diagnostic') throw new Error(`${tool}: GPU_POLICY_PURPOSE must be "diagnostic" (got ${p})`);
  return p;
};

// ----- doors (A01's pinned prefixes; verified; logged in assignment02/results/doors.jsonl) -----

const DOORS: readonly DoorName[] = ['D19', 'D21', 'D23', 'D24'];

export const openDoorA02 = async (sym: Sym, d: DoorName, use: string): Promise<Door> => {
  if (!DOORS.includes(d)) throw new Error(`${d}: assignment 02 opens only D19–D24 (no door after 2024-12-31)`);
  if (doorSpecs[d].last > '2024-12-31') throw new Error(`${d} ends after the development window`);

  const pins = readPins();
  const v = verifyDoorFile(sym, d, pins);
  const door = await buildDoor(sym, d, pins);

  fs.mkdirSync(path.dirname(doorLogA02), { recursive: true });
  fs.appendFileSync(
    doorLogA02,
    `${JSON.stringify({ t: new Date().toISOString(), door: `${sym}-${d}`, last: doorSpecs[d].last, bytes: v.bytes, sha256: v.sha256, lastRowUtc: v.lastRowUtc, purpose: process.env.GPU_POLICY_PURPOSE, use })}\n`
  );
  return door;
};

// the symbol's SymDoor under its real ticker (the same verified sessions; Phase 12's construction)
export const tickerSymDoor = (sym: Sym, door: Door): SymDoor =>
  poolSymDoorOf(sym, door.sym.VGT.history, door.sym.VGT.dataSha256);

export const poolDoorFrom = (name: string, parts: SymDoor[], door: Door): PoolDoor => poolDoorOf(name, parts, door.from, door.to);

// ----- the sealed frozen candidates -----

export interface Frozen {
  symbol: Sym;
  role: string;
  status: string;
  label: string;
  id: string;
  cell: string;
  cfg: Cfg;
  cfgRaw: Cfg;
  sealed: {
    net: number;
    dd: number;
    lots: number;
    envelope: { bankedDdLiquidation: number; principalLossLiquidation: number; bankedDdMarked: number; principalLossMarked: number };
  };
}

export const frozenCandidates = (): Frozen[] => {
  const fc = readSealed<{
    symbols: {
      symbol: Sym;
      candidates: { role: string; status: string; label: string; id: string; cell: string; cfg: Cfg; training: { centreNet: number; centreDd: number; lots: number; centreEnvelope: Frozen['sealed']['envelope'] } }[];
    }[];
  }>(frozenCandidatesFile);

  return fc.symbols.flatMap((s) =>
    s.candidates.map((c) => ({
      symbol: s.symbol,
      role: c.role,
      status: c.status,
      label: c.label,
      id: c.id,
      cell: c.cell,
      cfg: S.canonicalCfg(c.cfg),
      cfgRaw: c.cfg,
      sealed: { net: c.training.centreNet, dd: c.training.centreDd, lots: c.training.lots, envelope: c.training.centreEnvelope }
    }))
  );
};

// The Phase 12 mapping (brief §5): the frozen candidate's legacy VGT-named slot → the book D1:<SYM>, phenotype values and
// controls unchanged, emergency OFF. Raw sealed values are used (never a re-derived configuration).
export const bookOf = (sym: string) => `D1:${sym}`;
export const mapToPoolBook = (f: { symbol: string; cfgRaw: Cfg }) => {
  const raw = f.cfgRaw as unknown as { d1: { VGT: unknown }; controls: { books: Record<string, unknown> } | null };

  return {
    d1: raw.d1.VGT as PoolCandidate['d1'][string],
    controls: (raw.controls?.books['D1:VGT'] ?? null) as NonNullable<PoolCandidate['controls']>[string] | null
  };
};

export const poolCandidateOf = (members: { symbol: string; cfgRaw: Cfg }[], tieSymbols?: string[]): PoolCandidate => {
  const symbols = members.map((m) => m.symbol);
  const d1: PoolCandidate['d1'] = {};
  const controls: NonNullable<PoolCandidate['controls']> = {};

  for (const m of members) {
    const b = mapToPoolBook(m);

    d1[bookOf(m.symbol)] = b.d1;
    if (b.controls) controls[bookOf(m.symbol)] = b.controls;
  }
  return { topology: topologyOf(symbols, tieSymbols), d1, controls: Object.keys(controls).length ? controls : null, emergency: null };
};

// ----- A01-format CSV and time formatting (tools/multi-security-d1-pool/diagnostics.ts, byte for byte) -----

export const r2 = (x: number) => Math.round(x * 100) / 100;
export const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const nyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' });
export const et = (t: number) => {
  if (!Number.isFinite(t)) return '';
  const p = Object.fromEntries(nyFmt.formatToParts(new Date(t * 1000)).map((x) => [x.type, x.value]));

  return `${p.year}-${p.month}-${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}:${p.second} ${p.timeZoneName}`;
};
export const utc = (t: number) => (Number.isFinite(t) ? new Date(t * 1000).toISOString().replace('.000Z', 'Z') : '');
export const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(v) : String(v);

  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const csvText = (rows: Record<string, unknown>[], cols?: string[]) => {
  const c = cols ?? (rows.length ? Object.keys(rows[0]!) : []);

  return `${c.join(',')}\n${rows.map((r) => c.map((k) => csvCell(r[k])).join(',')).join('\n')}${rows.length ? '\n' : ''}`;
};
export const writeCsv = (file: string, rows: Record<string, unknown>[], cols?: string[]) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, csvText(rows, cols));
};
export const writeJson = (file: string, value: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    `${JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? `0x${v.toString(16)}` : typeof v === 'number' && !Number.isFinite(v) ? (Number.isNaN(v) ? '__NaN' : v > 0 ? '__Inf' : '__-Inf') : v), 1)}\n`
  );
};
export const sha256Text = (t: string) => createHash('sha256').update(t).digest('hex');
export const sha256FileOf = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const rel = (f: string) => path.relative(repoRoot, f);
