// S4a: the validation authorization record (PROTOCOL.md §11): bound to the sealed, committed development freeze and to
// the user's brief (which authorizes exactly one formal validation of every logical row). Sealed once; the VAL door
// refuses without it (src/d1-gdx-emergency-protection/doors.ts guardErrors).
import fs from 'node:fs';
import path from 'node:path';
import { files, isCommitted, isSealed } from '../../src/d1-gdx-emergency-protection/doors.ts';
import { repoRoot, sha256File, studyDir } from '../../src/d1-gdx-emergency-protection/context.ts';
import { gitHead, seal } from './common.ts';

const brief = path.join(studyDir, 'brief', 'BRIEF.md');

if (!isSealed(files.freeze) || !isCommitted(files.freeze)) throw new Error('the development freeze is not sealed and committed');
if (sha256File(brief) !== 'e24dfec5d537bb0a2ef6629a6c7d1cbbe6df7183718af58563d996994559a91d') throw new Error('the brief differs from its pin');
if (fs.existsSync(files.authorization)) throw new Error('the validation authorization exists already (once)');

const h = seal(files.authorization, {
  kind: 'd1gep validation authorization',
  createdAt: new Date().toISOString(),
  head: gitHead(),
  authority: {
    by: 'the user (brief §0: "Implement, verify, exhaustively evaluate, freeze development results, formally validate, perform the reserved later-data evaluation"; §6 stage 4: "Open the bounded formal validation door only after the freeze and required authorization. Evaluate every row with the same execution semantics")',
    brief: { file: path.relative(repoRoot, brief), sha256: sha256File(brief) }
  },
  freeze: { file: path.relative(repoRoot, files.freeze), sha256: sha256File(files.freeze) },
  door: { kind: 'VAL', from: '2016-01-04', to: '2026-10-30', boundary: '2024-12-31' },
  once: true,
  scope: 'every one of the 4,239 frozen logical rows, one continuous causal run each, the frozen code and semantics; no row added, removed, promoted or tuned'
});

console.log('sealed', h);
