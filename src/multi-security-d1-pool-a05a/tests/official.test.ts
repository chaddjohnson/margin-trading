// MSD1-A05A official path with MOCKED backends (no GPU, no market data): dispatch is disabled by default; every
// authority refusal fires before a job directory, session or pool is opened; the capability check refuses a cooldown
// or an unaccepted size; a failure after the job opened releases it; the full openJob → session → pool → EvalLab wiring
// works with a mock session and the in-process pool on a synthetic door; the CPU reference refuses without authority.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { after, test } from 'node:test';
import { poolDoorPin } from '../../d1-pools/door.ts';
import type { AcceptanceRecord } from '../../gpu-backend/acceptance.ts';
import { AUTHORITY_ENV, AUTHORITY_SCHEMA, AuthorityError, DISPATCH_ENV, requireDispatchAuthority } from '../authority.ts';
import { Space, armDomain } from '../domain.ts';
import { samplePoolGenes } from '../../d1-pools/genome.ts';
import { Rng } from '../../optimizer/rng.ts';
import { seedOf } from '../context.ts';
import { InProcessPool, openInProcessEvaluator } from '../evaluator.ts';
import { calmFixtureDoor } from '../fixtures.ts';
import { type OfficialDeps, type OfficialOptions, capabilityProblem, openOfficialEvaluator } from '../officialEvaluator.ts';
import { openJob } from '../../gpu-jobs/jobs.ts';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-official-'));

after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const record = JSON.parse(fs.readFileSync(path.join(repoRoot, 'config/gpu-backend/acceptance.json'), 'utf8')) as AcceptanceRecord;
const books = ['GDX', 'XME', 'ITB'];
const door = calmFixtureDoor(2, books, 120);
const fake = path.join(tmp, 'repo');

fs.mkdirSync(path.join(fake, 'decisions'), { recursive: true });
fs.writeFileSync(path.join(fake, 'decisions', 'owner.md'), 'owner decision (test)\n');

const decisionSha = createHash('sha256').update(fs.readFileSync(path.join(fake, 'decisions', 'owner.md'))).digest('hex');
const authority = (over: Record<string, unknown> = {}) => ({
  schema: AUTHORITY_SCHEMA,
  scope: 'acceptance',
  decision: { file: 'decisions/owner.md', sha256: decisionSha, approvedBy: 'owner', approvedAt: '2026-12-19T00:00:00Z' },
  limits: { requestedEvaluations: 10, gpuJobSeconds: 10, cpuEvaluations: 0 },
  jobs: ['ea1-job'],
  doors: ['D19'],
  gpu: true,
  ...over
});
let n = 0;
const envOf = (a: unknown, raw?: string) => {
  const f = path.join(tmp, `auth-${n++}.json`);

  fs.writeFileSync(f, raw ?? JSON.stringify(a));
  return { [DISPATCH_ENV]: 'enabled', [AUTHORITY_ENV]: f } as NodeJS.ProcessEnv;
};
const ok = () => ({ ok: true, reasons: [], record });
const req = (env: NodeJS.ProcessEnv, over: Record<string, unknown> = {}) => () =>
  requireDispatchAuthority({ scope: 'acceptance', job: 'ea1-job', door: 'D19', gpu: true, repoRoot: fake, env, acceptance: ok, ...over });
const code = (c: string) => (e: unknown) => e instanceof AuthorityError && e.message.startsWith(`A05A-AUTHORITY-${c}:`) && e.exitCode === 5;

test('dispatch is disabled by default and every authority defect refuses (exit 5)', () => {
  assert.throws(req({}), code('DISABLED'));
  assert.throws(req({ [DISPATCH_ENV]: 'yes' }), code('DISABLED'));
  assert.throws(req({ [DISPATCH_ENV]: 'enabled' }), code('NO-AUTHORITY'));
  assert.throws(req({ [DISPATCH_ENV]: 'enabled', [AUTHORITY_ENV]: path.join(tmp, 'none.json') }), code('NO-AUTHORITY'));
  assert.throws(req(envOf(null, '{ not json')), code('MALFORMED'));
  assert.throws(req(envOf(authority({ schema: 'x' }))), code('MALFORMED'));
  assert.throws(req(envOf(authority({ scope: 'pilot' }))), code('SCOPE'));
  assert.throws(req(envOf(authority({ scope: 'everything' }))), code('MALFORMED'));
  for (const limits of [{}, { requestedEvaluations: 0, gpuJobSeconds: 1, cpuEvaluations: 0 }, { requestedEvaluations: 1.5, gpuJobSeconds: 1, cpuEvaluations: 0 }, { requestedEvaluations: 1, gpuJobSeconds: 1, cpuEvaluations: -1 }])
    assert.throws(req(envOf(authority({ limits }))), code('LIMITS'));
  assert.throws(req(envOf(authority({ decision: { ...authority().decision, approvedBy: 'agent' } }))), code('DECISION'));
  assert.throws(req(envOf(authority({ decision: { ...authority().decision, file: '../outside.md' } }))), code('DECISION'));
  assert.throws(req(envOf(authority({ decision: { ...authority().decision, sha256: '0'.repeat(64) } }))), code('DECISION'));
  assert.throws(req(envOf(authority({ jobs: ['other'] }))), code('JOB'));
  assert.throws(req(envOf(authority({ doors: ['D21'] }))), code('DOOR'));
  assert.throws(req(envOf(authority({ doors: ['FULL'] })), { door: 'FULL' }), code('DOOR'));
  assert.throws(req(envOf(authority({ gpu: false }))), code('GPU'));
  assert.throws(req(envOf(authority()), { acceptance: () => ({ ok: false, reasons: ['STALE: a pinned file changed'] }) }), code('STALE'));
  assert.equal(req(envOf(authority()))().scope, 'acceptance');
});

const opts = (env: NodeJS.ProcessEnv, over: Partial<OfficialOptions> = {}): OfficialOptions => ({
  scope: 'acceptance',
  job: 'ea1-job',
  stage: 'search',
  door,
  doorPin: poolDoorPin(door),
  doorName: 'D19',
  domain: armDomain(books, 'seeded'),
  identity: { test: true },
  cacheRoot: path.join(tmp, 'cache'),
  resultsRoot: path.join(tmp, 'results'),
  resume: false,
  maxFresh: 1000,
  codeDigest: 'test',
  repoRoot: fake,
  env,
  ...over
});
const calls: string[] = [];
const deps = (over: Partial<OfficialDeps> = {}): OfficialDeps => ({
  openJob: (o) => (calls.push('openJob'), openJob(o)),
  openSession: async () => {
    calls.push('openSession');
    return { info: { uuid: 'GPU-mock' }, attestation: { binary: { sha256: 'ab'.repeat(32) } } } as never;
  },
  makePool: () => (calls.push('makePool'), new InProcessPool(door)),
  acceptance: ok,
  ...over
});

test('refusals happen before any job, session or pool is opened', async () => {
  for (const env of [{}, envOf(authority({ jobs: [] })), envOf(authority({ gpu: false }))]) {
    calls.length = 0;
    await assert.rejects(openOfficialEvaluator(opts(env), deps()), AuthorityError);
    assert.deepEqual(calls, []);
  }
  // capability: no pool capability in force, an unaccepted size, a cooldown-reaching domain
  calls.length = 0;
  await assert.rejects(
    openOfficialEvaluator(opts(envOf(authority())), deps({ acceptance: () => ({ ok: true, reasons: [], record: null }) })),
    code('CAPABILITY')
  );
  assert.deepEqual(calls, []);
  assert.match(capabilityProblem(armDomain(books, 'seeded'), { ...record, poolCapability: { ...record.poolCapability!, sizes: [1, 2], maxBooks: 2 } })!, /outside the accepted capability/);
  assert.match(capabilityProblem({ ...armDomain(books, 'seeded'), cooldown: { version: 1, books: {} } } as never, record)!, /cooldown/);
  assert.equal(capabilityProblem(armDomain(books, 'seeded'), record), null);
  assert.equal(capabilityProblem(armDomain(['DE', 'GDX', 'IBB', 'XME', 'KBE'], 'unseeded'), record), null);
});

test('a failure after the job opened releases the job (it can be reopened); the mock wiring evaluates', async () => {
  const env = envOf(authority());

  calls.length = 0;
  await assert.rejects(
    openOfficialEvaluator(opts(env), deps({ openSession: async () => { throw new Error('mock: device lost'); } })),
    /device lost/
  );
  assert.deepEqual(calls, ['openJob']);

  const { ev, job } = await openOfficialEvaluator(opts(env, { resume: true }), deps());

  try {
    assert.match(ev.backend, /^gpu:GPU-mock:abababababababab:[0-9a-f]{16}$/);
    const sp = new Space(armDomain(books, 'seeded'), 'seeded');
    const g = sp.of(samplePoolGenes(sp.domain, new Rng(seedOf('official-mock'))));
    const [r] = await ev.eval([{ pool: g.cand, options: {}, risk: true }], 'mock');

    assert.equal(typeof (r as { net: number }).net, 'number', 'an evaluation flows through the official wiring');
    assert.equal(ev.stats().requested, 1);
    assert.equal(job.holds(), true);
  } finally {
    await ev.close('test');
    job.release('test');
  }
});

test('the CPU reference evaluator on a real door refuses without the owner authority', async () => {
  const real = { ...door, name: 'A05A-D19-GDX_XME_ITB' };

  await assert.rejects(
    openInProcessEvaluator({ kind: 'cpu-reference', job: 'ea3', door: real, doorPin: 'x', cacheRoot: path.join(tmp, 'c3'), codeDigest: 't', purpose: 'parity-test' }),
    code('NO-AUTHORITY')
  );
  await assert.rejects(
    openInProcessEvaluator({ kind: 'cpu-reference', job: 'ea3', door: real, doorPin: 'x', cacheRoot: path.join(tmp, 'c3'), codeDigest: 't', purpose: 'parity-test', authority: { scope: 'acceptance', doorName: 'D19', repoRoot: fake, env: {} } }),
    code('DISABLED')
  );
  await assert.rejects(
    openInProcessEvaluator({ kind: 'fixture', job: 'f', door: real, doorPin: 'x', cacheRoot: path.join(tmp, 'c4'), codeDigest: 't', purpose: 'parity-test' }),
    /only on a synthetic door/
  );
});
