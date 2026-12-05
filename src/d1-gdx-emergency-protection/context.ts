// D1GEP constants: paths, the incumbent's pinned source, the data pins and the reconciliation anchors (PROTOCOL.md).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { type Cfg, canonicalCfg, cfgId, cellOfControls, quadOf } from '../vg-l0-full-joint/space.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import type { EvalOptions } from '../vg-d1-growth-joint/evaluate.ts';

export const repoRoot = path.resolve(import.meta.dirname, '../..');
export const STUDY = 'd1-gdx-emergency-protection';
export const studyDir = path.join(repoRoot, 'research', STUDY);
export const resultsDir = path.join(studyDir, 'results');
export const cacheDir = path.join(repoRoot, '.cache', STUDY);
export const doorLogFile = path.join(resultsDir, 'doors.jsonl');
export const sealsFile = path.join(resultsDir, 'seals.jsonl');

// The canonical files are read in place inside the read-only sandbox (tools/d1-gdx-emergency-protection/sandbox.sh
// binds them at <worktree>/data/<SYM>); the data root is the worktree's own data/ (its tracked partitions.json).
export const dataRoot = path.join(repoRoot, 'data');

export const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
export const sha256File = (f: string) => sha256(fs.readFileSync(f));

export const incumbentSource = {
  file: path.join(repoRoot, 'research', 'vg-l0-full-joint', 'FROZEN_SELECTION.json'),
  sha256: '4080d4b1ca4db93296876f009307ce7cd055e1ab04f16133f7761c40a288f2d7',
  label: 'C24/informed/GD.VB/R2#1 profit',
  id: 'rc1-f1a8b57cb02455c3'
} as const;

// The V options of every L0 phenotype: Growth·GDX disabled (never run or funded).
export const vOptions: EvalOptions = { enabled: { 'G:GDX': false } };

export interface Subject {
  id: string;
  cfg: Cfg;
  quad: Quad;
  controls: RiskConfig2 | null;
}

let subjectCache: Subject | null = null;

export const nOriginal = (): Subject => {
  if (subjectCache) return subjectCache;

  const text = fs.readFileSync(incumbentSource.file);

  if (sha256(text) !== incumbentSource.sha256) throw new Error(`${incumbentSource.file}: sha256 differs from its pin`);

  const f = JSON.parse(text.toString('utf8')) as { finalists: { label: string; id: string; cfg: Cfg; track: string }[] };
  const row = f.finalists.find((x) => x.id === incumbentSource.id && x.label === incumbentSource.label);

  if (!row || row.track !== 'N') throw new Error('N/original is not in the frozen selection');

  const cfg = canonicalCfg(row.cfg);

  if (cfgId(cfg) !== incumbentSource.id) throw new Error(`N/original's identity ${cfgId(cfg)} ≠ ${incumbentSource.id}`);
  if (cellOfControls(cfg.controls) !== cfg.cell) throw new Error('N/original: controls do not express its cell');

  subjectCache = { id: incumbentSource.id, cfg, quad: quadOf(cfg), controls: cfg.controls };
  return subjectCache;
};

// Door pins (PROTOCOL.md §4). DEV must equal Priority 3's D24 prefix files; VAL is the adoption manifest's pin.
export const pins = {
  DEV: {
    end: '2024-12-31',
    GDX: { bytes: 63_940_594, sha256: 'f78dbe2a1f88666b0095bde886903af4453df79147bc96da7dc916011ff5094c' },
    VGT: { bytes: 42_469_694, sha256: 'c144619f0104403710098911b31cb1e84982ca6b724e29003a4ab40770bf9ecb' },
    sessions: 2264
  },
  VAL: {
    end: '2026-10-30',
    GDX: { bytes: 80_036_100, sha256: '77dba9b21c4b684996283e7b8f17917696139f890441b1ca900d664b59ea5049' },
    VGT: { bytes: 53_395_054, sha256: '2ee06310f2fa8926220fd9629c093ba77fe5d35fd2515da7f7c54caa50b5412e' }
  }
} as const;

export const chronology = {
  first: '2016-01-04',
  developmentEnd: '2024-12-31',
  validationEnd: '2026-10-30',
  preEpisode: '2026-11-11',
  episodeEnd: '2026-11-20'
} as const;

export const anchors = {
  development: { net: 388_031.02, dd: 19_459.83, lots: 32, worstD1Liq: 8_092.81 },
  validation: { net: 482_700.73, dd: 20_385.99, lots: 44 },
  final20261201: { net: 477_002.83, dd: 25_794.56, lots: 46 },
  lot45: { entryEt: '2026-11-12 09:33', entryRaw: 82.94, exitEt: '2026-11-20 11:01', exitRaw: 69.75254, net: -16_225.15 }
} as const;

export const cents = (x: number) => Math.round(x * 100) / 100;
