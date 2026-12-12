// MSD1-SD04 runner (PROTOCOL.md §13). Started ONLY through the official wrapper (the runner evaluates through the official
// gate src/gpu-backend/official.ts, opened by jobs.ts):
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts \
//     research/multi-security-d1-pool/security-discovery04 src/multi-security-d1-pool-sd04/main.ts <command>
// Commands:
//   plan | status | verify                          (no evaluation)
//   freeze                                          seal results/protocol-freeze.json (before any official evaluation)
//   code-amendment --id A<n> --why <text>           a sealed code amendment (AMENDMENTS.md)
//   pilot <negative|pilot-D19|pilot-D24|pilot-D19-rerun|pilot-D19-stop>
//   size                                            the frozen sizing decision (no evaluation)
//   reproject --cutoff C [--round R] [--note t]     AM3: actual use + the remaining forecast at max(1.25, drift) + 1 %
//                                                   (results/plan/reprojections.jsonl; exit 3 beyond the plan bounds)
//   round --cutoff C --round A|B|C [--resume] [--limit n] [--drop-datasets]   one job per pending superset door, in
//                                                   canonical order; AM3 reprojects every 25 jobs and after the round
//                                                   (exit 3: stopped between jobs, the plan bounds would be exceeded)
//   freeze-am3 | pilot-am3 timing --door D | size-am3   the AM3 amendment chain link, the supplemental timing
//                                                   confirmation and the amended sizing decision (PROTOCOL-1.1.0.md;
//                                                   sealed history: each refuses once its record exists)
//   freeze-am4 | size-am4                           A3: the AM4 chain link and the AM4 sizing decision (PROTOCOL-1.2.0.md;
//                                                   same sealed inputs and model as size-am3, planning bound 53.0 h);
//                                                   every campaign stage (round incl. --resume, plan-b, plan-c, select,
//                                                   reproject) requires the AM4 freeze and the sealed GO record
//   plan-b --cutoff C | plan-c --cutoff C | select --cutoff C   (no evaluation)
// There is no validation command: SD04 never opens 2025-01-01 or later.
import fs from 'node:fs';
import path from 'node:path';
import type { OfficialRunSpec } from '../gpu-backend/official.ts'; // the official gate (opened by jobs.ts withSd4Job)
import { compatManifest } from '../gpu-backend/compat.ts';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { poolDomainHash } from '../d1-pools/genome.ts';
import {
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  type CutoffKey,
  PLAN_EVALUATIONS,
  PLAN_GPU_JOB_HOURS,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  type Round,
  SYMBOLS,
  type DoorName,
  cutoffKeys,
  freezeFile,
  freezeAm3File,
  freezeAm4File,
  sizingAm3File,
  sizingAm4File,
  sizingFile,
  repoRoot,
  sd03Dir,
  sd04Dir
} from './context.ts';
import { bankSizes, sd03SelectionFile } from './banks.ts';
import { doorPinsFile, doorPinsSha } from './doors.ts';
import { domainOf, usage } from './jobs.ts';
import { doorAssignment, worstCase } from './plan.ts';
import {
  allowedCodeDigests,
  amendmentsDir,
  pendingDoors,
  runPlanB,
  runPlanC,
  runRound,
  runSelect,
  studyDocs
} from './stages.ts';
import { runPilot, runSize } from './pilot.ts';
import { freezeAm3, reprojectAm3, runSizeAm3, runTimingPilot } from './am3.ts';
import { freezeAm4, runSizeAm4 } from './am4.ts';
import {
  branchName,
  codeDigest,
  codeFiles,
  dirtyCode,
  headCommit,
  readJson,
  rel,
  seal,
  sha256File,
  sha256Text,
  verifySeals
} from './records.ts';

export type { OfficialRunSpec };

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const flag = (k: string) => args.includes(`--${k}`);
const cutoff = (): CutoffKey => {
  const c = opt('cutoff') as CutoffKey;

  if (!cutoffKeys.includes(c)) throw new Error('--cutoff C19|C21|C23|C24');
  return c;
};

const briefFile = path.join(sd04Dir, 'brief', 'BRIEF.md');
const pinnedFiles = () => [rel(briefFile), rel(doorPinsFile), ...cutoffKeys.map((c) => rel(sd03SelectionFile(c)))];

export const plan = () => {
  const a = doorAssignment();

  return {
    protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
    symbols: SYMBOLS,
    banks: Object.fromEntries(cutoffKeys.map((c) => [c, bankSizes(c)])),
    sd03Selections: Object.fromEntries(cutoffKeys.map((c) => [c, sha256File(sd03SelectionFile(c))])),
    doorAssignment: {
      doors: a.supersets.length,
      sha256: sha256Text(JSON.stringify(a.doorOf)),
      loadC24: { min: Math.min(...Object.values(a.load)), max: Math.max(...Object.values(a.load)) }
    },
    domainHash: poolDomainHash(domainOf(['DE', 'GDX', 'IBB', 'XME', 'XLB'])),
    worstCase: worstCase(),
    ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
    planBounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS }
  };
};

const freeze = () => {
  requireStandardAdoption(sd04Dir, { repoRoot });
  if (fs.existsSync(freezeFile)) throw new Error('the protocol is frozen already');

  const dirty = dirtyCode([...studyDocs, ...pinnedFiles()]);

  if (dirty.length)
    throw new Error(`commit the code and the protocol before the freeze: ${dirty.slice(0, 5).join('; ')}`);

  const acc = readJson<{
    status: string;
    acceptedAt: string;
    study: string;
    binary: { path: string; sha256: string };
    device: { uuid: string };
    compat: { digest: string };
  }>(path.join(repoRoot, 'config/gpu-backend/acceptance.json'));

  if (acc.status !== 'ACCEPTED') throw new Error('the acceptance record is not ACCEPTED');

  const record = {
    kind: 'MSD1-SD04 protocol freeze',
    protocol: {
      id: PROTOCOL_ID,
      version: PROTOCOL_VERSION,
      file: rel(path.join(sd04Dir, 'PROTOCOL.md')),
      sha256: sha256File(path.join(sd04Dir, 'PROTOCOL.md'))
    },
    adoption: {
      file: rel(path.join(sd04Dir, 'STANDARD_ADOPTION.json')),
      sha256: sha256File(path.join(sd04Dir, 'STANDARD_ADOPTION.json'))
    },
    documents: pinnedFiles().map((f) => ({ file: f, sha256: sha256File(path.join(repoRoot, f)) })),
    codeDigest: codeDigest(),
    codeFiles: codeFiles(),
    acceptance: {
      file: 'config/gpu-backend/acceptance.json',
      study: acc.study,
      status: acc.status,
      acceptedAt: acc.acceptedAt,
      binary: acc.binary,
      device: acc.device.uuid,
      compat: acc.compat.digest
    },
    acceptanceSha256: sha256File(path.join(repoRoot, 'config/gpu-backend/acceptance.json')),
    compatNow: compatManifest().digest,
    doorPinsSha256: doorPinsSha(),
    sd03: { dir: rel(sd03Dir) },
    plan: plan(),
    head: headCommit(),
    branch: branchName(),
    frozenAt: new Date().toISOString()
  };

  seal(freezeFile, record, 'protocol freeze');
  console.log(`frozen: protocol ${record.protocol.sha256.slice(0, 16)}, code ${record.codeDigest.slice(0, 16)}`);
};

const codeAmendment = () => {
  const id = opt('id');
  const why = opt('why');

  if (!id || !/^A\d+$/.test(id) || !why) throw new Error('--id A<n> --why <text>');

  const fz = readJson<{ codeDigest: string }>(freezeFile);
  const chain = allowedCodeDigests(fz.codeDigest);

  seal(
    path.join(amendmentsDir, `${id}.json`),
    {
      kind: 'code amendment',
      id,
      why,
      from: chain.at(-1),
      to: codeDigest(),
      head: headCommit(),
      t: new Date().toISOString()
    },
    `code amendment ${id}`
  );
};

const status = () => {
  const u = usage();
  const sizingIn = [sizingAm4File, sizingAm3File, sizingFile].find((f) => fs.existsSync(f));
  const sizing = sizingIn ? readJson<{ decision: unknown; plan: unknown }>(sizingIn) : null;
  const rounds: Record<string, Record<string, number>> = {};

  for (const c of cutoffKeys)
    for (const r of ['A', 'B'] as Round[]) {
      try {
        (rounds[c] ??= {})[r] = pendingDoors(c, r).length;
      } catch {
        /* a round not yet planned */
      }
    }
  console.log(
    JSON.stringify(
      {
        usage: u,
        ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
        planBounds: { evaluations: PLAN_EVALUATIONS, gpuJobHours: PLAN_GPU_JOB_HOURS },
        sizing: sizing
          ? {
              file: path.basename(sizingIn!),
              decision: sizing.decision,
              plan: sizing.plan
            }
          : null,
        am3Frozen: fs.existsSync(freezeAm3File),
        am4Frozen: fs.existsSync(freezeAm4File),
        pendingDoors: rounds,
        seals: verifySeals()
      },
      null,
      1
    )
  );
};

const main = async () => {
  switch (cmd) {
    case 'plan':
      console.log(JSON.stringify(plan(), null, 1));
      return;
    case 'status':
      return status();
    case 'verify': {
      const v = verifySeals();

      console.log(JSON.stringify(v));
      if (v.failed.length) process.exitCode = 1;
      return;
    }
    case 'freeze':
      return freeze();
    case 'code-amendment':
      return codeAmendment();
    case 'pilot':
      await runPilot(args[1] ?? '');
      return;
    case 'size':
      runSize();
      return;
    case 'round': {
      const r = opt('round') as Round;

      if (!['A', 'B', 'C'].includes(r)) throw new Error('--round A|B|C');
      const out = await runRound(cutoff(), r, {
        resume: flag('resume'),
        dropDatasets: flag('drop-datasets'),
        ...(opt('limit') ? { limit: Number(opt('limit')) } : {}),
        check: (w) =>
          reprojectAm3({ cutoff: w.cutoff, round: w.round, note: `drift check after ${w.done}/${w.of} jobs` }).fits
      });

      if (out.stopped) process.exitCode = 3;
      else if (
        !reprojectAm3({ cutoff: cutoff(), round: r, note: `after round ${r} (${out.n} jobs this process)` }).fits
      )
        process.exitCode = 3;
      return;
    }
    case 'reproject': {
      const p = reprojectAm3({
        cutoff: cutoff(),
        ...(opt('round') ? { round: opt('round')! } : {}),
        ...(opt('note') ? { note: opt('note')! } : {})
      });

      console.log(JSON.stringify({ projected: p.projected, drift: p.drift, multipliers: p.multipliers, fits: p.fits }));
      if (!p.fits) process.exitCode = 3;
      return;
    }
    case 'freeze-am3':
      freezeAm3();
      return;
    case 'pilot-am3': {
      if (args[1] !== 'timing') throw new Error('pilot-am3 timing --door D19|D21|D23|D24');

      const d = opt('door') as DoorName;

      if (!['D19', 'D21', 'D23', 'D24'].includes(d)) throw new Error('--door D19|D21|D23|D24');
      await runTimingPilot(d);
      return;
    }
    case 'size-am3': {
      const r = runSizeAm3();

      console.log(JSON.stringify({ decision: r.decision, requested: r.requested, scenarios: r.scenarios }, null, 1));
      return;
    }
    case 'freeze-am4':
      freezeAm4();
      return;
    case 'size-am4': {
      const r = runSizeAm4();

      console.log(
        JSON.stringify(
          { decision: r.decision, requested: r.requested, scenarios: r.scenarios, margins: r.margins },
          null,
          1
        )
      );
      return;
    }
    case 'plan-b':
      runPlanB(cutoff());
      return;
    case 'plan-c':
      runPlanC(cutoff());
      return;
    case 'select':
      runSelect(cutoff());
      return;
    default:
      throw new Error(
        `unknown command ${cmd} (plan | status | verify | freeze | code-amendment | pilot | size | reproject | round | plan-b | plan-c | select | freeze-am3 | pilot-am3 | size-am3 | freeze-am4 | size-am4)`
      );
  }
};

await main();
