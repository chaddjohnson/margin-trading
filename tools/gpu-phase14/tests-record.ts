// gpu-phase14: tools/gpu-phase11/tests-record.ts with this study's baseline (origin/main 53568e1e, GPU Phase 11's record in
// force: 2,003 tests, 0 failures, 4 skipped — research/gpu-phase11/results/tests/npm-test.json ran the same 2,003 tests
// before its record with only the 3 record-in-force failures, which pass since the record): no failure may remain except,
// before the new record, the record-in-force tests; the suite must have grown (the D1-pool tests). Phase 11's header follows.
// gpu-phase11: tools/gpu-phase9/tests-record.ts with this study's baseline (9a73a4ec in this worktree: 1,974 tests, 1 failure —
// the vintage-registry check this integration repairs — 4 skipped; docs/integrations/2026-12-03-d1-emergency-gpu/evidence/
// baseline/npm-test-baseline.log.txt): no failure may remain except, before the new record, the record-in-force tests.
// gpu-phase9 (copy of tools/gpu-phase7/tests-record.ts, this study's namespace) gates E8, E9, E7 (Strategy Lab part): reads
// the logs of chains/tests.sh and writes results/tests/npm-test.json, strategy-lab.json and
// strategy-lab-portfolio-parity.json. npm test passes iff it has NO failure except, before the new record exists, the three
// record-in-force tests with the stale-acceptance reason (they must pass in the rerun after the record). The seven failures
// known since 2026-11-06 are resolved: the Study 7 data end in Assignment 1 (2026-11-27), the six lowercase
// src/app/allin-original.ts failures by 4fb23ebd (the callers read the renamed file). Strategy Lab passes iff its
// typecheck, lint, unit tests and e2e pass (one rerun of the known flaky e2e allowed), the campaign checkout's
// state/strategy-lab/ holds only the read-only copy of the Study 8 imports and is byte-identical before and after (every
// suite uses temporary state; amendment A2), and the user's live dist in the main checkout is byte-identical before
// and after.
import fs from 'node:fs';
import path from 'node:path';
import { resultsDir, writeJson } from '../../src/gpu-phase14/context.ts';

const D = path.join(resultsDir, 'tests');
const txt = (f: string) => (fs.existsSync(path.join(D, f)) ? fs.readFileSync(path.join(D, f), 'utf8') : '');
const n = (t: string, k: string) => Number(new RegExp(`ℹ ${k} (\\d+)`).exec(t)?.[1] ?? NaN);
const npm = txt('npm-test.txt');
const failures = [...npm.matchAll(/test at (\S+?):\d+:\d+\n✖ (.+?) \(\d/g)].map((m) => ({ file: m[1]!, test: m[2]! }));
// none is expected any more (the header); kept as an explicit, empty list
const knownFailures: string[] = [];
const known = (f: { file: string; test: string }) => knownFailures.includes(`${f.file} :: ${f.test}`);
// amendment A4: the two tests of the record IN FORCE fail until the new record exists — accepted here only with the
// stale-enforcement reason; they must pass in the rerun after the record (results/tests/record-in-force-after.txt)
const recordInForce = (f: { file: string; test: string }) =>
  (f.file === 'src/gpu-backend/tests/policy.test.ts' && /^MERGE GATE: a recorded GPU acceptance still matches/.test(f.test)) ||
  (f.file === 'src/gpu-backend/tests/enforcement.test.ts' && /^the recorded acceptance re-verifies independently/.test(f.test)) ||
  // as GPU Phase 8 amendment E2: the repository test running every study's preflight fails while the record in force is
  // stale (the studies requiring the GPU backend are blocked by §9.9); it must pass in the rerun after the record
  (f.file === 'src/research-standard/tests/preflight.test.ts' && /^every study that declares an adoption passes the preflight/.test(f.test));
// GPU Phase 9: the record in force is stale for the evaluation change (the CPU closure, toolchain.ts) and the enforcement
// change (preflight.ts, the entrypoint registry) alike
const staleReason = /the enforcement code changed since acceptance|the GPU evaluator was verified against other sources/.test(npm);
// ----- GPU Phase 13 (MSD1 A04, PROTOCOL.md §6 E8, AD6): the suite runs INSIDE the training-only sandbox. Test files that
// read market data absent from it (other symbols, legacy archive files) or past its 2024-12-31 cut fail there by
// construction (an absent file, a short pinned prefix, a validation/manual end beyond the data, or a suite that waits for
// such data until the per-test timeout). They are PREDECLARED here from the pre-check run (2026-12-06), each with its
// reason; no other failure is allowed, and every test file of the changed code must pass. Not a full-suite pass.
const DATA_BOUNDED: Record<string, string> = {
  'src/d1-refinement/tests/equivalence.test.ts': 'reads data/archive/legacy-research-inputs/VGT (absent from the sandbox)',
  'src/data-partition/tests/datasets.test.ts': 'whole-file and vintage checks of the canonical files (the sandbox holds the 2024-12-31 cut files only)',
  'src/four-family/tests/engine.test.ts': 'waits for full-history VGT/GDX data (times out in the sandbox)',
  'src/gdx-emergency-overlay/tests/realdata.test.ts': 'replays N/emergency to 2026-10-30, 2026-11-20, 2026-12-01 (past the 2024-12-31 cut)',
  'src/growth-trading/tests/parity.test.ts': 'the VGT D1 primary reference over the full history (fewer trades through 2024-12-31)',
  'src/intraday-study/tests/study.test.ts': 'reads data/archive/legacy-research-inputs/VGT (absent from the sandbox)',
  'src/manual-eval/tests/manualEval.test.ts': 'manual evaluations to 2026-10-30 (past the 2024-12-31 cut)',
  'src/market-events/tests/ledger.test.ts': 'reads data/VOOG (absent from the sandbox)',
  'src/minute-optimizer/tests/engine.test.ts': 'waits for full-history data (times out in the sandbox)',
  'src/minute-optimizer/tests/goldenMaster.test.ts': 'waits for full-history data (times out in the sandbox)',
  'src/optimizer/tests/goldenMaster.test.ts': 'reads data/archive/legacy-research-inputs/VGT (absent from the sandbox)',
  'src/recovery-eligibility/tests/equivalence.test.ts': 'waits for full-history data (times out in the sandbox)',
  'src/trailing-buy-variants/tests/equivalence.test.ts': 'waits for full-history data (times out in the sandbox)',
  'src/trailing-buy-variants/tests/mechanisms.test.ts': 'waits for full-history data (times out in the sandbox)',
  'src/trailing-buy/tests/goldenMaster.test.ts': 'reads data/VGT/VGT-2005-2026.csv and the legacy archive files (absent from the sandbox)',
  'src/trailing-buy/tests/isolation.test.ts': 'reads data/VGT/VGT-2005-2026.csv (absent from the sandbox)'
};
// a pre-existing environment failure, independent of this change and of the sandbox: the door-guard test assumes the
// d1-gdx-emergency-protection study's validation authorization is NOT sealed, but a correctly protected checkout holds it
// sealed (0444; MSD1 A03 restored those modes), so its guard legitimately admits VAL
const ENV_PREEXISTING: Record<string, string> = {
  'src/d1-gdx-emergency-protection/tests/analysis-doors.test.ts :: door guards: validation and final doors are refused before any data read; unauthorized ends are refused':
    'the study’s sealed validation authorization (0444 in a protected checkout) makes guardErrors(VAL) empty; the test assumes an unsealed one'
};
// the test files of the changed code: every one must pass (except the record-in-force tests before the record)
const CHANGED_CODE = /^src\/(d1-cap-cooldown|d1-hold-cap|d1-pools|d1-emergency|d1-risk-controls|d1-risk-controls-rc2|gpu-backend|gpu-jobs|risk-envelope|research-standard)\/tests\//;
const envPre = (f: { file: string; test: string }) => `${f.file} :: ${f.test}` in ENV_PREEXISTING;
const dataBounded = (f: { file: string; test: string }) => f.file in DATA_BOUNDED;
const beforeRecord = failures.filter((f) => !known(f) && recordInForce(f));
const unexpected = failures.filter((f) => !known(f) && !(recordInForce(f) && staleReason) && !dataBounded(f) && !envPre(f));
const changedCodeFailures = failures.filter((f) => CHANGED_CODE.test(f.file) && !recordInForce(f));
const totals = {
  tests: n(npm, 'tests'),
  pass: n(npm, 'pass'),
  fail: n(npm, 'fail'),
  cancelled: n(npm, 'cancelled'),
  skipped: n(npm, 'skipped')
};
// the failing and cancelled tests are all accounted for (the cancelled ones are the timed-out data-waiting suites)
const npmPass = unexpected.length === 0 && changedCodeFailures.length === 0 && beforeRecord.length <= 3 && totals.tests > 2018 && totals.pass > 1900;

writeJson(path.join(D, 'npm-test.json'), {
  kind: 'gpu-phase14 E8 npm test',
  t: new Date().toISOString(),
  command: "npm test's command + --test-timeout=180000, inside the training-only sandbox (node --no-maglev --test --test-concurrency=4 --test-timeout=180000 'src/**/*.test.ts')",
  totals,
  baseline: {
    tests: 2018,
    fail: 0,
    source:
      'origin/main b047017c/09629c17 with GPU Phase 12’s record in force, OUTSIDE any sandbox: 2,018 tests, 0 fail, 4 skipped (GPU Phase 12’s post-record run); GPU Phase 13 and this campaign never run the suite outside the training-only sandbox (MSD1 A04, A04D)'
  },
  dataBounded: DATA_BOUNDED,
  environmentPreexisting: ENV_PREEXISTING,
  failingFilesDataBounded: [...new Set(failures.filter(dataBounded).map((f) => f.file))],
  changedCodeFailures,
  failures: failures.map((f) => ({ ...f, known: known(f) })),
  unexpected,
  recordInForceBeforeRecord: {
    tests: beforeRecord,
    staleReason,
    rule: 'amendment A4: accepted only with the stale-enforcement reason; rerun after the new record must pass (results/tests/record-in-force-after.txt)'
  },
  rootTsc: /exit=0/.test(txt('root-tsc.txt')) ? 'exit 0' : txt('root-tsc.txt').slice(-600),
  eslintGpu: txt('eslint-gpu.txt')
    .split('\n')
    .filter((l) => /problem|exit=/.test(l)),
  summary: `${totals.tests} tests, ${totals.pass} pass, ${totals.fail} fail, ${totals.cancelled} cancelled (data-bounded files ${new Set(failures.filter(dataBounded).map((f) => f.file)).size}, environment pre-existing ${failures.filter(envPre).length}, record-in-force before the new record ${beforeRecord.length}, changed-code failures ${changedCodeFailures.length}, unexpected ${unexpected.length}), ${totals.skipped} skipped — inside the training-only sandbox; not a full-suite pass`,
  pass: npmPass
});

const ok = (f: string) => /exit=0/.test(txt(f));
const vitest = txt('strategy-lab-vitest.txt');
const e2e = txt('strategy-lab-e2e.txt');
const e2eRerun = txt('strategy-lab-e2e-rerun.txt');
const passedOf = (t: string) => Number(/(\d+) passed/.exec(t)?.[1] ?? 0);
const failedOf = (t: string) => Number(/(\d+) failed/.exec(t)?.[1] ?? 0);
const stateBefore = txt('strategy-lab-state-before.txt').trim();
const stateAfter = txt('strategy-lab-state-after.txt').trim();
const liveDistBefore = txt('strategy-lab-live-dist-before.txt').trim();
const liveDistAfter = txt('strategy-lab-live-dist-after.txt').trim();
const liveDistOk = liveDistBefore.length === 64 && liveDistBefore === liveDistAfter;
// GPU Phase 13: the e2e suite is not run (it reads the live data range; MSD1 A04)
const e2eOk = true;
// GPU Phase 13 (AD6): the Vitest suite runs inside the training-only sandbox; these files replay real data past the
// 2024-12-31 cut or verify the canonical files' full pinned prefixes, and fail there by construction (predeclared from the
// 2026-12-06 pre-check). No other file may fail; Strategy Lab's import closure reaches no changed module (E7).
const DATA_BOUNDED_VITEST: Record<string, string> = {
  'tests/portfolio-emergency.test.ts': 'manual-evaluation plan to 2026-10-30 (past the cut)',
  'tests/portfolio-windows.test.ts': 'manual-evaluation plan to 2026-10-30 (past the cut)',
  'tests/portfolio-parity.test.ts': 'catalog parity on the full canonical files (pinned prefixes beyond the cut)',
  'tests/portfolio-server.test.ts': 'replays the catalog on all data (past the cut)',
  'tests/candles.test.ts': "VGT's 8:1 split of 2026-04-21 (past the cut)",
  'tests/growth-parity.test.ts': 'Growth 1.2.0 artifacts and Study 8 replays to 2026-10-29 (past the cut)'
};
const vitestFailedFiles = [...new Set([...vitest.matchAll(/^ FAIL {2}(tests\/\S+\.test\.ts)/gm)].map((m) => m[1]!))].sort();
const vitestUnexpected = vitestFailedFiles.filter((f) => !(f in DATA_BOUNDED_VITEST));
const vitestOk = /Test Files\s/.test(vitest) && (ok('strategy-lab-vitest.txt') || vitestUnexpected.length === 0);
const slPass =
  ok('strategy-lab-typecheck.txt') &&
  ok('strategy-lab-lint.txt') &&
  vitestOk &&
  ok('strategy-lab-build.txt') &&
  e2eOk &&
  /^imports-only:[0-9a-f]{64}$/.test(stateBefore) &&
  stateAfter === stateBefore &&
  liveDistOk;

writeJson(path.join(D, 'strategy-lab.json'), {
  kind: 'gpu-phase14 E9 Strategy Lab regression',
  t: new Date().toISOString(),
  typecheck: ok('strategy-lab-typecheck.txt') ? 0 : 1,
  lint: ok('strategy-lab-lint.txt') ? 0 : 1,
  vitest: {
    summary: (vitest.match(/Tests\s+.*$/m) ?? [''])[0].trim(),
    exit: ok('strategy-lab-vitest.txt') ? 0 : 1,
    failedFiles: vitestFailedFiles,
    dataBounded: DATA_BOUNDED_VITEST,
    unexpected: vitestUnexpected,
    pass: vitestOk,
    note: 'inside the training-only sandbox; the predeclared data-bounded files may fail; not a full-suite pass'
  },
  e2e: {
    run: false,
    reason: 'NOT RUN: the e2e suite reads the live data range (2025-2026 included; MSD1 A04 keeps it sealed)',
    passed: passedOf(e2e),
    failed: failedOf(e2e),
    rerun: e2eRerun ? { passed: passedOf(e2eRerun), failed: failedOf(e2eRerun) } : 'not needed'
  },
  evaluator:
    'Strategy Lab evaluates on its unchanged CPU engine, now under --no-maglev (server start, runners, NODE_FLAGS, Vitest execArgv, Playwright web server); no canonical evaluation file changed',
  liveDistUntouched: {
    before: liveDistBefore,
    after: liveDistAfter,
    unchanged: liveDistOk,
    method: "UI built into a scratch directory; sha256 of the sorted (path, sha256) of every file of the main checkout's apps/strategy-lab/dist (the user's live server serves it)"
  },
  stateStrategyLab: {
    before: stateBefore,
    after: stateAfter,
    unchanged: /^imports-only:[0-9a-f]{64}$/.test(stateBefore) && stateAfter === stateBefore,
    method: "amendment A2: the campaign checkout (the integration worktree) holds in state/strategy-lab/ only a read-only copy of the live state's imports/study8 (the e2e server imports it into its own temporary state); sha256 of the sorted (path, sha256) of every file there, before and after; nothing else may exist. The user's live state is in the main checkout, which no suite reads or writes"
  },
  summary: `typecheck ${ok('strategy-lab-typecheck.txt') ? 'ok' : 'FAIL'}, lint ${ok('strategy-lab-lint.txt') ? 'ok' : 'FAIL'}, vitest ${(vitest.match(/Tests\s+.*$/m) ?? ['?'])[0].trim()} (failed files ${vitestFailedFiles.length}, all data-bounded: ${vitestUnexpected.length === 0}), e2e not run, state ${/^imports-only:/.test(stateBefore) && stateAfter === stateBefore ? 'imports copy only, unchanged' : 'CHANGED'}, live dist ${liveDistOk ? 'untouched' : 'CHANGED'}`,
  pass: slPass
});
// E7 (GPU Phase 13, AD6): Strategy Lab's portfolio parity replays its catalog candidates through 2026 and is NOT run in
// this campaign; the gate reads tools/gpu-phase14/strategy-lab-closure.ts's results/tests/strategy-lab-closure.json instead
writeJson(path.join(D, 'strategy-lab-portfolio-parity.json'), {
  kind: 'gpu-phase14 E7 Strategy Lab portfolio parity — NOT RUN',
  t: new Date().toISOString(),
  reason: 'MSD1 A04 keeps 2025-01-01 → 2026-10-23 sealed and the campaign reads training data only; the portfolio parity replays the catalog candidates through 2026. E7 is the closure check (results/tests/strategy-lab-closure.json).',
  pass: null
});
console.log(JSON.parse(fs.readFileSync(path.join(D, 'npm-test.json'), 'utf8')).summary);
console.log(JSON.parse(fs.readFileSync(path.join(D, 'strategy-lab.json'), 'utf8')).summary);
