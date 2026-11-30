// Writes the protocol freeze record (PROTOCOL.md §14) once: the sha256 of the protocol, the amendment log, the brief, the
// adoption manifest, the diagnostic specification and the door pins; the frozen engine files and their digest; HEAD. The
// preflight must pass first. The record is sealed (0444) and must be COMMITTED before any outcome-bearing stage
// (guard.ts requireFrozen refuses otherwise).
//   node --no-maglev --experimental-transform-types tools/qqq-multi-hour-feasibility/freeze.ts
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STUDY, doorPinsFile, freezeFile, rel, repoRoot, researchDir } from '../../src/qqq-multi-hour-feasibility/context.ts';
import { type FreezeRecord, engineDigest, frozenEngineFiles, sha256Of } from '../../src/qqq-multi-hour-feasibility/guard.ts';
import { requireStandardAdoption } from '../../src/research-standard/preflight.ts';

if (fs.existsSync(freezeFile)) throw new Error(`${rel(freezeFile)} exists: the protocol is already frozen (amend instead)`);

const pf = requireStandardAdoption(STUDY, { repoRoot });
const item = (p: string) => ({ path: rel(p), sha256: sha256Of(p) });
const rec: FreezeRecord = {
  kind: 'qqq-multi-hour-feasibility protocol freeze',
  frozenAt: new Date().toISOString(),
  protocol: item(path.join(researchDir, 'PROTOCOL.md')),
  amendmentsHead: item(path.join(researchDir, 'AMENDMENTS.md')),
  brief: item(path.join(researchDir, 'brief', 'BRIEF.md')),
  standardAdoption: item(path.join(researchDir, 'STANDARD_ADOPTION.json')),
  spec: item(path.join(repoRoot, 'src', 'qqq-multi-hour-feasibility', 'spec.ts')),
  engine: { files: frozenEngineFiles, digest: engineDigest() },
  doorPins: item(doorPinsFile),
  head: execFileSync('git', ['-C', repoRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
};

fs.mkdirSync(path.dirname(freezeFile), { recursive: true });
fs.writeFileSync(freezeFile, `${JSON.stringify({ ...rec, preflight: { ok: pf.ok, version: pf.version, scope: pf.scope, notices: pf.notices } }, null, 1)}\n`);
console.log(fs.readFileSync(freezeFile, 'utf8'));
