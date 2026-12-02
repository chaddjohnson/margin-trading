// Assignment 4: the ONE pinned evaluation vintage and its door (FINAL_EVALUATION_EXECUTION.md §1 S5, §7). Fail closed:
//   pin   — only after results/validation/validation.json is sealed AND committed; once (refuses an existing vintage);
//           the latest common complete VGT/GDX session of the canonical files (src/lib/canonicalPrefix.ts), each file's
//           verified byte prefix through it (bytes, sha256, rows, first/last row), sealed results/final/vintage.json.
//   open  — only with the sealed, committed validation record AND the sealed, committed vintage; both byte pins verified
//           before a byte is parsed, nothing after them read (src/lib/evaluation.ts pin, access 'manual evaluation');
//           every opening logged in results/final/access.jsonl. Never FULL (the formal validation reads FULL itself).
import fs from 'node:fs';
import path from 'node:path';
import { loadDatasetSessions } from '../../../src/lib/evaluation.ts';
import { resolveDataset } from '../../../src/lib/dataset.ts';
import { commonCompleteEndpoint, prefixThroughDate, readVintages, tailStatus, vintageOf } from '../../../src/lib/canonicalPrefix.ts';
import { type Door, doorOf, symDoorOf } from '../../../src/vg-d1-growth-joint/data.ts';
import { repoRoot, resultsDir } from '../../../src/d1dp-campaign/context.ts';
import { isCommitted, isSealed, readJson, rel, seal } from '../../../src/d1dp-campaign/records.ts';
import { validationFile } from '../../../src/d1dp-campaign/validation.ts';

export const FIRST = '2016-01-04';
export const finalDir = path.join(resultsDir, 'final');
export const vintageFile = path.join(finalDir, 'vintage.json');
export const accessLog = path.join(finalDir, 'access.jsonl');
const SYMS = ['GDX', 'VGT'] as const;

export interface Vintage {
  kind: 'd1dp-campaign Assignment 4 evaluation vintage (one pin for every subject; report-only manual post-validation evaluation)';
  end: string;
  first: string;
  pins: Record<'GDX' | 'VGT', { file: string; bytes: number; sha256: string; rows: number; firstRowUtc: string | null; lastRowUtc: string | null; fileBytes: number; registeredVintage: unknown }>;
  sessions: number;
  splitAdjustments: Record<string, unknown>;
  common: unknown;
  validation: { file: string };
  label: string;
  t: string;
}

export const assertValidationSealed = () => {
  if (!fs.existsSync(validationFile)) throw new Error(`${rel(validationFile)} does not exist: the vintage follows the sealed formal validation`);
  if (!isSealed(validationFile)) throw new Error(`${rel(validationFile)} is not sealed`);
  if (!isCommitted(validationFile)) throw new Error(`${rel(validationFile)} is not committed unchanged`);
};

const loadSym = async (s: 'GDX' | 'VGT', end: string, pin: { bytes: number; sha256: string }) => {
  const loaded = await loadDatasetSessions({
    dataset: resolveDataset(s, 'all'),
    startDate: FIRST,
    endDate: end,
    warmupSessions: 0,
    access: 'manual evaluation',
    pin
  });

  if (loaded.history[0]!.date !== FIRST || loaded.history.at(-1)!.date !== end)
    throw new Error(`${s}: the vintage covers ${loaded.history[0]!.date} → ${loaded.history.at(-1)!.date}, not ${FIRST} → ${end}`);
  return loaded;
};

// the pin (S5): the latest common complete session, or an explicit `through` no later than it
export const pinVintage = async (o: { through?: string } = {}) => {
  assertValidationSealed();
  if (fs.existsSync(vintageFile)) throw new Error(`${rel(vintageFile)} exists: ONE vintage, never advanced`);

  const common = commonCompleteEndpoint([...SYMS], path.join(repoRoot, 'data'));
  const latest = common.endpoint;

  const end = o.through ?? latest;

  if (end > latest) throw new Error(`${end} is after the latest common complete session ${latest}`);

  const pins = {} as Vintage['pins'];
  const splits: Record<string, unknown> = {};
  let sessions = -1;

  for (const s of SYMS) {
    const file = path.join(repoRoot, 'data', s, 'data.csv');
    const facts = prefixThroughDate(file, end);
    const tail = tailStatus(file);
    const loaded = await loadSym(s, end, { bytes: facts.bytes, sha256: facts.sha256 });

    pins[s] = {
      file: rel(file),
      bytes: facts.bytes,
      sha256: facts.sha256,
      rows: facts.rows,
      firstRowUtc: facts.firstRowUtc,
      lastRowUtc: facts.lastRowUtc,
      fileBytes: tail.bytes,
      registeredVintage: vintageOf(s, facts.sha256, readVintages()) ?? null
    };
    splits[s] = loaded.report?.splitAdjustments ?? [];
    if (sessions >= 0 && sessions !== loaded.history.length) throw new Error(`the VGT and GDX session counts differ through ${end}`);
    sessions = loaded.history.length;
  }

  const v: Vintage = {
    kind: 'd1dp-campaign Assignment 4 evaluation vintage (one pin for every subject; report-only manual post-validation evaluation)',
    end,
    first: FIRST,
    pins,
    sessions,
    splitAdjustments: splits,
    common: { endpoint: common.endpoint, limitedBy: common.limitedBy, tails: common.files.map((f) => ({ symbol: f.symbol, bytes: f.bytes, lastRowUtc: f.lastRowUtc, latestCompleteSession: f.latestCompleteSession, incomplete: f.incomplete })) },
    validation: { file: rel(validationFile) },
    label:
      'manual post-validation evaluation on previously examined data (the November 2026 episode motivated the study): informational, never selection, qualification or formal validation evidence; not prospective',
    t: new Date().toISOString()
  };

  seal(vintageFile, v, 'Assignment 4 evaluation vintage');
  return v;
};

// the vintage door (S6–S8): guarded, pinned, logged
export const openVintageDoor = async (purpose: string): Promise<Door> => {
  if (!purpose) throw new Error('a door opening needs its purpose');
  assertValidationSealed();
  if (!fs.existsSync(vintageFile) || !isSealed(vintageFile) || !isCommitted(vintageFile))
    throw new Error(`${rel(vintageFile)} must exist, be sealed and be committed before the vintage door opens`);

  const v = readJson<Vintage>(vintageFile);
  const parts = {} as Parameters<typeof doorOf>[1];

  for (const s of SYMS) {
    const loaded = await loadSym(s, v.end, { bytes: v.pins[s].bytes, sha256: v.pins[s].sha256 });

    parts[s] = symDoorOf(s, loaded.history, v.pins[s].sha256);
  }

  const door = doorOf(`fixture:vintage-${v.end}`, parts, FIRST, v.end);

  fs.mkdirSync(finalDir, { recursive: true });
  fs.appendFileSync(
    accessLog,
    `${JSON.stringify({ t: new Date().toISOString(), door: `vintage ${v.end}`, purpose, pid: process.pid, sha256: { GDX: v.pins.GDX.sha256, VGT: v.pins.VGT.sha256 }, sessions: door.sessions, first: door.dates[0], last: door.dates.at(-1) })}\n`
  );
  return door;
};
