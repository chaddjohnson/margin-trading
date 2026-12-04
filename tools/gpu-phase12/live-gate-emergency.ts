// gpu-phase11 POST-RECORD (not campaign evidence): the LIVE official gate with an EMERGENCY domain, on the committed
// record. tools/gpu-backend/official-preflight.ts (pinned) opens the gate for the pilot / Assignment 3 domains only;
// this opens it exactly as an official optimization that declares a per-D1-book emergency domain would — the base
// domain (pilot) widened by withEmergencyDomain (src/gpu-backend/domain.ts) with a domain of the whole supported policy
// grid on both D1 books (or N/emergency's fixed policy with --fixed) — so the reachable-feature check includes
// F_D1_EMERGENCY and the parity mini-set adds the precommitted emergency subjects (official.ts emergencyParitySet). It
// evaluates no search candidate; a study job of the preflight kind, like the pinned tool's. Exit 0: open; 3: refused.
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --experimental-transform-types \
//     tools/gpu-phase12/live-gate-emergency.ts --study research/gpu-phase12 --door D24 [--fixed] [--batch 8192]
import path from 'node:path';
import { openOfficialGpuSession } from '../../src/gpu-backend/official.ts';
import { PolicyError } from '../../src/gpu-backend/purpose.ts';
import { riskEnvelopePilotDomain, withEmergencyDomain } from '../../src/gpu-backend/domain.ts';
import { incumbents } from '../../src/vg-l0-full-joint/nl0.ts';
import { type StudyDoor, openStudyDoor } from '../../src/gpu-backend/doors.ts';
import { repoRoot } from '../../src/gpu-backend/toolchain.ts';
import { JobError, openJob } from '../../src/gpu-jobs/jobs.ts';
import { emergencyDomainHash, fixedDomain, fullSearchDomain } from '../../src/d1-emergency/domain.ts';
import { FEATURE } from '../../src/gpu-backend/layout.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const study = opt('study', '');

if (!study) {
  console.error('usage: GPU_POLICY_PURPOSE=official-optimization live-gate-emergency.ts --study research/<study> --door D24 [--fixed] [--batch 8192]');
  process.exit(2);
}
const grid = incumbents().NL0.quad.d1.VGT;
const em = args.includes('--fixed')
  ? fixedDomain({ version: 1, books: { 'D1:GDX': { family: 'AND', tBps: 975, n: 1, rBps: 100 } } })
  : fullSearchDomain(['D1:GDX', 'D1:VGT'], true);
const domain = withEmergencyDomain(riskEnvelopePilotDomain(grid), grid, em);

if ((domain.features & FEATURE.D1_EMERGENCY) === 0n) throw new Error('the emergency domain reaches no emergency feature');
console.log(`emergency domain ${args.includes('--fixed') ? 'fixed N/emergency (D1:GDX AND 975/1/100)' : 'full search on D1:GDX and D1:VGT (OFF allowed)'}, hash ${emergencyDomainHash(em)}`);

const door = await openStudyDoor(study, opt('door', 'D24') as StudyDoor, `official live gate with an emergency domain for ${study}`);
let job: ReturnType<typeof openJob> | null = null;

try {
  job = openJob({
    study,
    label: 'preflight',
    identity: {
      kind: 'official preflight',
      door: opt('door', 'D24'),
      domain: `pilot+emergency:${emergencyDomainHash(em)}`,
      batch: Number(opt('batch', '8192'))
    },
    purpose: process.env.GPU_POLICY_PURPOSE ?? 'none',
    datasetCache: { shared: path.join(repoRoot, '.cache', 'gpu-backend', 'datasets') }
  });

  const s = await openOfficialGpuSession({
    study,
    job,
    purpose: process.env.GPU_POLICY_PURPOSE,
    door,
    domain,
    plannedBatch: Number(opt('batch', '8192'))
  });

  for (const c of s.attestation.checks) console.log(`ok   ${c.name}: ${c.detail}`);
  console.log(`GATE OPEN — job ${job.id}, attestation ${path.relative(repoRoot, s.attestationFile)}`);
  await s.pipeline?.close();
  await s.server.close();
  job.complete({ attestation: path.relative(repoRoot, s.attestationFile) });
  job.release('gate open');
} catch (e) {
  job?.release(`refused: ${(e as Error).message.slice(0, 200)}`);
  if (e instanceof PolicyError || e instanceof JobError) {
    console.error(`REFUSED — ${e.message}`);
    process.exit(3);
  }
  throw e;
}
