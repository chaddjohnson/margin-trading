// gpu-phase14 (PROTOCOL.md gate E7, adapted — AD6): Strategy Lab's portfolio parity replays its catalog candidates
// through 2026 (validation-window and later sessions) and its e2e suite reads the live data range, so neither runs in this
// campaign (MSD1 A04 keeps 2025-01-01 → 2026-10-23 sealed; the campaign reads training data only). In their place this
// check proves that the change CANNOT reach Strategy Lab: the import closure of every Strategy Lab server, runner and
// shared module contains NONE of the files this integration changed or added under src/ (against the base commit
// 808c4690), so its evaluations are byte-for-byte the accepted ones by construction. (Strategy Lab's typecheck, lint,
// unit tests and build still run: gate E9.)
//   node --no-maglev --experimental-transform-types tools/gpu-phase14/strategy-lab-closure.ts --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { importClosure } from '../../src/vg-l0-risk-families/records.ts';
import { repoRoot, writeJson } from '../../src/gpu-phase14/context.ts';

const out = process.argv[process.argv.indexOf('--out') + 1]!;
const BASE = '808c4690';
const dirs = ['apps/strategy-lab/server', 'apps/strategy-lab/runner', 'apps/strategy-lab/shared'];
const entries = dirs.flatMap((d) =>
  fs.existsSync(path.join(repoRoot, d))
    ? fs.readdirSync(path.join(repoRoot, d)).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => path.join(repoRoot, d, f))
    : []
);
const closure = importClosure(entries);
const changed = spawnSync('git', ['diff', '--name-only', BASE, 'HEAD', '--', 'src'], { cwd: repoRoot, encoding: 'utf8' })
  .stdout.split('\n')
  .filter((f) => f.endsWith('.ts') && !f.includes('/tests/'));
const reached = changed.filter((f) => closure.includes(f));
const pass = entries.length > 20 && closure.length > 100 && changed.length > 0 && reached.length === 0;

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase14 E7 Strategy Lab closure check',
  t: new Date().toISOString(),
  base: BASE,
  head: spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).stdout.trim(),
  entries: entries.length,
  closureFiles: closure.length,
  changedSourceFiles: changed,
  reached,
  summary: `${entries.length} Strategy Lab modules, closure ${closure.length} files, ${changed.length} changed source files, ${reached.length} reached`,
  pass
});
console.log(`${pass ? 'PASS' : 'FAIL'} Strategy Lab closure: ${reached.length} of ${changed.length} changed source files reached (${closure.length} files in the closure)`);
process.exitCode = pass ? 0 : 2;
