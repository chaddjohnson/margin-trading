// Runner guards (PROTOCOL.md §11–§13): every substantive runner of this study, before reading a door,
//  1. requires an explicit NON-OFFICIAL purpose (diagnostic | benchmark | parity-test | cpu-reference; never
//     official-optimization: this study evaluates no strategy for an optimization) and `node --no-maglev`;
//  2. passes the optimization-standard preflight in code (requireStandardAdoption, standard §7.1);
//  3. requires the committed protocol freeze (results/protocol-freeze.json) whose recorded hashes still match the
//     protocol, the specification and the frozen engine files;
//  4. checks the aggregate memory of its systemd slice against the pre-limit dispatch threshold.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { assertNonOfficialCpuRun } from '../gpu-backend/purpose.ts';
import { requireEngineRuntime } from '../gpu-backend/runtime.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { STUDY, freezeFile, rel, repoRoot } from './context.ts';

export const sha256Of = (file: string) => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// The frozen analytics engine (its digest is recorded in the freeze): these files define every Priority 2 measurement.
export const frozenEngineFiles = [
  'src/qqq-multi-hour-feasibility/context.ts',
  'src/qqq-multi-hour-feasibility/doors.ts',
  'src/qqq-multi-hour-feasibility/data.ts',
  'src/qqq-multi-hour-feasibility/spec.ts',
  'src/qqq-multi-hour-feasibility/outcomes.ts',
  'src/qqq-multi-hour-feasibility/events.ts',
  'src/qqq-multi-hour-feasibility/stats.ts',
  'src/qqq-multi-hour-feasibility/analysis.ts',
  'src/qqq-multi-hour-feasibility/liquidity.ts',
  'src/qqq-multi-hour-feasibility/guard.ts',
  'tools/qqq-multi-hour-feasibility/run-analysis.ts'
];

export const engineDigest = (files = frozenEngineFiles) =>
  createHash('sha256')
    .update(files.map((f) => `${f}:${sha256Of(path.join(repoRoot, f))}`).join('\n'))
    .digest('hex');

export interface FreezeRecord {
  kind: 'qqq-multi-hour-feasibility protocol freeze';
  frozenAt: string;
  protocol: { path: string; sha256: string };
  amendmentsHead: { path: string; sha256: string };
  brief: { path: string; sha256: string };
  standardAdoption: { path: string; sha256: string };
  spec: { path: string; sha256: string };
  engine: { files: string[]; digest: string };
  doorPins: { path: string; sha256: string };
  head: string;
}

export const readFreeze = (): FreezeRecord => JSON.parse(fs.readFileSync(freezeFile, 'utf8')) as FreezeRecord;

const committed = (file: string) => {
  try {
    execFileSync('git', ['-C', repoRoot, 'ls-files', '--error-unmatch', rel(file)], { stdio: 'ignore' });
    return (
      execFileSync('git', ['-C', repoRoot, 'status', '--porcelain', '--', rel(file)], { encoding: 'utf8' }).trim() ===
      ''
    );
  } catch {
    return false;
  }
};

export const requireFrozen = () => {
  if (!fs.existsSync(freezeFile))
    throw new Error(`no protocol freeze (${rel(freezeFile)}): substantive stages run only after the committed freeze`);
  if (!committed(freezeFile)) throw new Error(`${rel(freezeFile)} is not committed unmodified`);

  const f = readFreeze();

  for (const x of [f.protocol, f.brief, f.spec, f.doorPins]) {
    const sha = sha256Of(path.join(repoRoot, x.path));

    if (sha !== x.sha256)
      throw new Error(
        `${x.path} changed since the freeze (${sha.slice(0, 12)}… ≠ ${x.sha256.slice(0, 12)}…): record an amendment`
      );
  }
  if (engineDigest(f.engine.files) !== f.engine.digest)
    throw new Error('the frozen engine files changed since the freeze: record an amendment');
  return f;
};

// the aggregate memory of the systemd slice this process runs in (cgroup v2), or null outside a unit
export const sliceMemory = () => {
  try {
    const cg = fs.readFileSync('/proc/self/cgroup', 'utf8').trim().split('::')[1]!;
    const slice = cg
      .split('/')
      .filter((x) => x.endsWith('.slice'))
      .at(-1);

    if (!slice) return null;

    const dir = path.join('/sys/fs/cgroup', cg.slice(0, cg.indexOf(slice) + slice.length));

    return {
      slice,
      current: Number(fs.readFileSync(path.join(dir, 'memory.current'), 'utf8')),
      max: fs.readFileSync(path.join(dir, 'memory.max'), 'utf8').trim()
    };
  } catch {
    return null;
  }
};

export const PRESSURE_BYTES = 40 * 1024 ** 3; // stop dispatching above 40 GiB in the slice (below MemoryHigh 44G)

export const requireMemoryHeadroom = (what: string) => {
  const m = sliceMemory();

  if (m && m.current > PRESSURE_BYTES)
    throw new Error(
      `${what}: slice ${m.slice} uses ${(m.current / 1024 ** 3).toFixed(1)} GiB > the 40 GiB dispatch threshold`
    );
  return m;
};

export const guardRunner = (what: string, opts: { frozen: boolean } = { frozen: true }) => {
  requireEngineRuntime(what);

  const purpose = assertNonOfficialCpuRun(what);

  if (purpose === 'strategy-lab') throw new Error(`${what}: purpose strategy-lab is not a purpose of this study`);

  const adoption = requireStandardAdoption(STUDY, { repoRoot });
  const freeze = opts.frozen ? requireFrozen() : null;

  return { purpose, adoption, freeze, memory: requireMemoryHeadroom(what) };
};
