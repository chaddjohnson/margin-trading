// The screening's frozen identities: the design hash and the code digest of the screening's import closure (the study's
// screening modules and RC 3). Recorded by tools/d1-downside-protection/freeze.ts and verified by screen.ts.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from './context.ts';
import type { ScreenConfig } from './grid.ts';

export const designHash = (d: ScreenConfig[]) =>
  createHash('sha256').update(JSON.stringify(d.map((c) => [c.id, c.canonicalId, c.subject, c.family, c.target]))).digest('hex');

export const screeningCode = [
  'src/d1-downside-protection/analysis.ts',
  'src/d1-downside-protection/context.ts',
  'src/d1-downside-protection/freezeLib.ts',
  'src/d1-downside-protection/grid.ts',
  'src/d1-downside-protection/records.ts',
  'src/d1-downside-protection/screen.ts',
  'src/d1-downside-protection/screenWorker.ts',
  'src/d1-downside-protection/subjects.ts',
  'src/d1-risk-controls-rc3/book.ts',
  'src/d1-risk-controls-rc3/config.ts',
  'src/d1-risk-controls-rc3/run.ts'
];

export const codeDigest = () =>
  createHash('sha256')
    .update(screeningCode.map((f) => `${f}:${createHash('sha256').update(fs.readFileSync(path.join(repoRoot, f))).digest('hex')}`).join('\n'))
    .digest('hex');
