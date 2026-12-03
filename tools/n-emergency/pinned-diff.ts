// N/emergency integration — every file the GPU acceptance pins (compatibility manifest: CPU closure, CUDA, host path;
// enforcement group + ENFORCEMENT_EXTRAS) compared between a base revision and HEAD. Empty = the accepted record cannot
// have gone stale through this change.
//   node --no-maglev --experimental-transform-types tools/n-emergency/pinned-diff.ts <base revision>
import { execFileSync } from 'node:child_process';
import { compatManifest, policySources } from '../../src/gpu-backend/compat.ts';
import { ENFORCEMENT_EXTRAS } from '../../src/gpu-backend/acceptance.ts';

const base = process.argv[2] ?? 'main';
const m = compatManifest();
const files = [...m.cpu.files, ...m.cuda.files, ...m.host.files, ...policySources(ENFORCEMENT_EXTRAS).files].map((f) => f.path);
const changed = execFileSync('git', ['diff', '--name-only', base, 'HEAD', '--', ...files], { encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain', '--', ...files], { encoding: 'utf8' }).trim();

console.log(JSON.stringify({ base, head: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), pinnedFiles: files.length, evaluationDigest: m.digest, changedVsBase: changed ? changed.split('\n') : [], uncommitted: dirty ? dirty.split('\n') : [] }, null, 1));
if (changed || dirty) process.exitCode = 1;
