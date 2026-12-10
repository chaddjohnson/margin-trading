// MSD1-SD03 runner (PROTOCOL.md §13). Started ONLY through the official wrapper:
//   GPU_POLICY_PURPOSE=official-optimization node --no-maglev --expose-gc --experimental-transform-types \
//     --disable-warning=ExperimentalWarning --max-old-space-size=12288 src/gpu-backend/officialRunner.ts \
//     research/multi-security-d1-pool/security-discovery03 src/multi-security-d1-pool-sd03/main.ts <command>
// Commands:
//   plan | status | verify                               (no evaluation)
//   freeze                                               seal results/protocol-freeze.json (before any official evaluation)
//   code-amendment --id A<n> --why <text>                a sealed code amendment (AMENDMENTS.md)
//   pilot --symbol S --door D19|D24 [--resume]           the frozen pilot (timing only)
//   size                                                 the sizing decision (no evaluation)
//   size --amendment AM1                                 AM1's sizing (the owner's P1 decision): a NEW sealed record
//   symbol --cutoff C --symbol S [--resume]              one symbol-cutoff job (search → qualification → bank)
//   select --cutoff C                                    (no evaluation)
//   slice --cutoff C19|C21|C23 --symbol S [--resume]     the next-door slice job of a symbol's bank
//   slices --cutoff C19|C21|C23                          (no evaluation; needs the CPU replay records)
// There is no validation command: SD03 never opens 2025-01-01 or later.
import '../gpu-backend/official.ts'; // the official gate (its runner imports it: officialRunner.ts checks this module)
import fs from 'node:fs';
import path from 'node:path';
import { requireStandardAdoption } from '../research-standard/preflight.ts';
import { compatManifest } from '../gpu-backend/compat.ts';
import {
  CAP_DAYS,
  CEILING_EVALUATIONS,
  CEILING_GPU_JOB_HOURS,
  EM_POLICY,
  EXCLUDED,
  type CutoffKey,
  type DoorName,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  SYMBOLS,
  type Sym,
  cutoffKeys,
  execution,
  freezeFile,
  isSym,
  effectiveSizingFile,
  repoRoot,
  resultsDir,
  sd03Dir
} from './context.ts';
import {
  PILOT_REPLICATE,
  REFINE_LANE_OPTIONS,
  laneCaps,
  perMemberMax,
  perSubject,
  replicates,
  schedules
} from './budget.ts';
import { doorPinsFile, doorPinsSha } from './doors.ts';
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
  verifySeals
} from './records.ts';
import {
  AM1,
  PILOT,
  PLANNING,
  allowedCodeDigests,
  amendmentsDir,
  broadSpecs,
  runPilot,
  runSelect,
  runSize,
  runSizeAm1,
  runSlice,
  runSlices,
  runSymbol,
  studyDocs,
  symbolBound
} from './stages.ts';
import { domainOf, usage } from './jobs.ts';
import { poolDomainHash } from '../d1-pools/genome.ts';
import { fullCells, laneCells } from './space.ts';

const args = process.argv.slice(2);
const cmd = args[0];
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const resume = args.includes('--resume');
const cutoff = (): CutoffKey => {
  const c = opt('cutoff');

  if (!c || !(cutoffKeys as readonly string[]).includes(c)) throw new Error(`--cutoff ${cutoffKeys.join('|')}`);
  return c as CutoffKey;
};
const symbol = (): Sym => {
  const s = opt('symbol');

  if (!s || !isSym(s)) throw new Error(`--symbol ${SYMBOLS.join('|')}`);
  return s;
};
const door = (): DoorName => {
  const d = opt('door');

  if (d !== 'D19' && d !== 'D24') throw new Error('--door D19|D24');
  return d;
};

const liquidityFile = path.join(resultsDir, 'data', 'liquidity.json');
const briefFile = path.join(sd03Dir, 'brief', 'BRIEF.md');
const pinnedFiles = () => [rel(briefFile), rel(doorPinsFile), rel(liquidityFile)];

export const plan = () => ({
  protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
  symbols: SYMBOLS,
  excluded: EXCLUDED,
  cells: { lane: laneCells().map((c) => c.laneCell), full: fullCells().length },
  capDays: CAP_DAYS,
  emergency: EM_POLICY,
  domainHashes: Object.fromEntries(SYMBOLS.map((s) => [s, poolDomainHash(domainOf(s))])),
  schedules,
  laneCaps,
  replicates,
  perMemberMax,
  perSubject,
  broadLanesPerSymbolCutoff: broadSpecs('C19').length,
  pilot: { cells: PILOT, replicate: PILOT_REPLICATE },
  refineLaneOptions: REFINE_LANE_OPTIONS,
  symbolJobBounds: Object.fromEntries(REFINE_LANE_OPTIONS.map((L) => [L, symbolBound(L)])),
  planning: PLANNING,
  planningAm1: AM1,
  ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
  execution
});

const freeze = () => {
  requireStandardAdoption(sd03Dir, { repoRoot });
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
    kind: 'MSD1-SD03 protocol freeze',
    protocol: {
      id: PROTOCOL_ID,
      version: PROTOCOL_VERSION,
      file: rel(path.join(sd03Dir, 'PROTOCOL.md')),
      sha256: sha256File(path.join(sd03Dir, 'PROTOCOL.md'))
    },
    adoption: {
      file: rel(path.join(sd03Dir, 'STANDARD_ADOPTION.json')),
      sha256: sha256File(path.join(sd03Dir, 'STANDARD_ADOPTION.json'))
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
  const f = effectiveSizingFile();
  const sizing = fs.existsSync(f) ? { file: rel(f), decision: readJson<{ decision: unknown }>(f).decision } : null;

  console.log(
    JSON.stringify(
      {
        usage: u,
        ceilings: { evaluations: CEILING_EVALUATIONS, gpuJobHours: CEILING_GPU_JOB_HOURS },
        sizing,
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
      await runPilot(symbol(), door(), resume);
      return;
    case 'size': {
      const a = opt('amendment');

      if (a === undefined) runSize();
      else if (a === 'AM1') runSizeAm1();
      else throw new Error(`size: unknown amendment ${a} (AM1)`);
      return;
    }
    case 'symbol':
      await runSymbol(cutoff(), symbol(), resume);
      return;
    case 'select':
      runSelect(cutoff());
      return;
    case 'slice':
      await runSlice(cutoff(), symbol(), resume);
      return;
    case 'slices':
      runSlices(cutoff());
      return;
    default:
      throw new Error(
        `unknown command ${cmd} (plan | status | verify | freeze | code-amendment | pilot | size | symbol | select | slice | slices)`
      );
  }
};

await main();
