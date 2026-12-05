// MSD1-A03 PRE-FREEZE DRY RUN (NON-OFFICIAL; GPU_POLICY_PURPOSE=cpu-reference): the A03 pipeline (plans, the joint
// instrument, items, the EvalLab archive, evidence, verdicts, the P0-EQ comparison) on the canonical CPU reference, in a
// scratch cache — never the study's official records. It checks that one-book pools under A01's own rows reproduce A01's
// sealed C24 evidence (the P0-EQ criterion) and that a pool configuration's evidence is complete and well formed.
//   GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a03/dryrun.ts \
//     --scratch <dir> --eq COPX:P[,DE:A1…] [--pool COPX+DE] [--n 16]
import fs from 'node:fs';
import path from 'node:path';
import { EvalLab } from '../../../src/gpu-backend/lab.ts';
import { assertNonOfficialCpuRun } from '../../../src/gpu-backend/purpose.ts';
import { type Role, configurationsOf, poolOf, referenceTopology } from '../../../src/multi-security-d1-pool-a03/candidates.ts';
import { openA03PoolDoor } from '../../../src/multi-security-d1-pool-a03/doors.ts';
import { evidenceOf, instrumentItems, type PRec } from '../../../src/multi-security-d1-pool-a03/evidence.ts';
import { a01Check } from '../../../src/multi-security-d1-pool-a03/equivalence.ts';
import { membersOf, planConfiguration } from '../../../src/multi-security-d1-pool-a03/stages.ts';
import { STUDY_ID } from '../../../src/multi-security-d1-pool-a03/context.ts';
import { CpuPoolA03 } from './cpuPoolA03.ts';
import { poolFixtureDoor } from '../../../src/gpu-phase12/fixtures.ts';

assertNonOfficialCpuRun('tools/multi-security-d1-pool/a03/dryrun.ts');

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const scratch = opt('scratch')!;
const n = opt('n') ? Number(opt('n')) : null; // truncate every family to its first n draws (pool dry run only)
const out: Record<string, unknown>[] = [];

const labOn = async (door: Awaited<ReturnType<typeof openA03PoolDoor>>, job: string) => {
  const lab = new EvalLab({ study: STUDY_ID, job, door: door.door.name, doorPin: door.pin, purpose: process.env.GPU_POLICY_PURPOSE!, pool: new CpuPoolA03(door.door), backend: 'cpu:1 in-process (dry run)', codeDigest: 'dryrun', cacheRoot: scratch });

  await lab.open();
  return lab;
};

for (const x of (opt('eq') ?? '').split(',').filter(Boolean)) {
  const [sym, role] = x.split(':') as [string, Role];
  const plan = planConfiguration(referenceTopology(sym), membersOf([sym], { [sym]: role }), x, { [sym]: role }, 'a01');
  const door = await openA03PoolDoor([sym], 'D24', 'A03 pre-freeze dry run (cpu-reference; not official)');
  const lab = await labOn(door, `dryrun-eq-${sym}-${role}`);
  const t0 = Date.now();
  const recs = (await lab.evalMany(plan.items as never, 'dryrun')) as unknown as PRec[];
  const e = evidenceOf(plan.candidate, plan.fams, recs);
  const c = a01Check(plan, e);

  await lab.close('dryrun');
  out.push({ kind: 'P0-EQ dry run', key: x, items: plan.items.length, seconds: (Date.now() - t0) / 1000, check: c, gates: e.gates, select: e.select, confirm: e.confirm });
  console.log(`${x}: ${c.pass ? 'EQUIVALENT' : 'DIFFERS'} ${JSON.stringify(c.checks)} (${plan.items.length} items, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

const pk = opt('pool');

if (pk) {
  const p = poolOf(pk);
  const conf = configurationsOf(p).find((c) => c.primaryOnly)!;
  const plan = planConfiguration(p.topology, membersOf(p.symbols, conf.roles), conf.key, conf.roles, 'a03');

  if (n !== null) {
    plan.fams.forEach((f) => (f.draws = f.draws.slice(0, n)));
    plan.items = instrumentItems(plan.candidate, plan.fams);
  }

  // a SYNTHETIC door (src/gpu-phase12/fixtures.ts; no market data): no pooled outcome of real data exists before the freeze
  const fx = poolFixtureDoor(11, { symbols: p.symbols, sessions: 2264 });
  const door = { door: fx, pin: 'synthetic' };
  const lab = await labOn(door as never, `dryrun-pool-${p.key.replace(/\+/g, '.')}`);
  const t0 = Date.now();
  const recs = (await lab.evalMany(plan.items as never, 'dryrun')) as unknown as PRec[];
  const e = evidenceOf(plan.candidate, plan.fams, recs);

  await lab.close('dryrun');
  out.push({ kind: 'pool dry run on a SYNTHETIC door (no market data; never evidence)', key: conf.key, items: plan.items.length, seconds: (Date.now() - t0) / 1000, evidence: e });
  console.log(`${conf.key}: ${plan.items.length} items in ${((Date.now() - t0) / 1000).toFixed(0)} s; gates ${JSON.stringify(e.gates)}; fields ${Object.keys(e).length}`);
}

fs.mkdirSync(scratch, { recursive: true });
fs.writeFileSync(path.join(scratch, 'dryrun.json'), `${JSON.stringify(out, null, 1)}\n`);
