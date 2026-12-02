// The FREEZE CHAIN and the LAUNCH AUTHORIZATION (src/d1dp-campaign/freeze.ts; AMENDMENTS.md AM1) on a virtual file state
// (no repository file is read or written): revision 1 stays the active freeze until a sealed, committed revision 2
// supersedes it; revision 2 must name revision 1's exact hashes, the protocol and adoption it froze must stay unchanged,
// AMENDMENTS.md may only grow, the code digest must match; the authorization (schema 1) must be sealed, committed, bound
// to the active revision-2 freeze, never cover FULL / post-validation / Assignment 4, and covers only its stages and doors.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, it, mock } from 'node:test';
import { repoRoot } from '../context.ts';
import { sha256Text } from '../records.ts';
import {
  type Authorization,
  type FreezeState,
  AUTH_STAGES,
  activeFreeze,
  adoptionFile,
  amendmentsDir,
  amendmentsFile,
  assertCampaignAuthorized,
  authorizationErrors,
  authorizationFile,
  freezeFileR1,
  freezeFileR2,
  protocolR1,
  protocolR2,
  revisionPreconditions
} from '../freeze.ts';

const rel = (f: string) => path.relative(repoRoot, f);

// test isolation (AMENDMENTS.md AM5): the virtual file state has no code amendment, but allowedCodeDigests lists the
// REAL results/amendments/ directory with the real fs — once a sealed code amendment exists there (Assignment 4's A1),
// it must not leak into the virtual world of these tests
const realExistsSync = fs.existsSync;

before(() => {
  mock.method(fs, 'existsSync', (p: fs.PathLike) => (String(p) === amendmentsDir ? false : realExistsSync(p)));
});
after(() => mock.restoreAll());
const brief = path.join(repoRoot, 'research/d1-downside-protection/brief/ASSIGNMENT_03.md');

class V implements FreezeState {
  files = new Map<string, string>();
  sealedSet = new Set<string>();
  committedSet = new Set<string>();
  seals = new Map<string, string>();
  digest = 'code-r2';
  put(f: string, v: unknown, o: { seal?: boolean; commit?: boolean } = {}) {
    const text = typeof v === 'string' ? v : JSON.stringify(v);

    this.files.set(f, text);
    if (o.seal) {
      this.sealedSet.add(f);
      this.seals.set(f, sha256Text(text));
    }
    if (o.commit !== false) this.committedSet.add(f);
    return sha256Text(text);
  }
  exists = (f: string) => this.files.has(f);
  sealed = (f: string) => this.sealedSet.has(f);
  committed = (f: string) => this.committedSet.has(f);
  sha256 = (f: string) => sha256Text(this.files.get(f)!);
  read = <T>(f: string) => JSON.parse(this.files.get(f)!) as T;
  text = (f: string) => this.files.get(f)!;
  sealedSha = (f: string) => this.seals.get(f) ?? null;
  codeDigest = () => this.digest;
}

const r1 = {
  kind: 'D1DP-C protocol freeze',
  study: 's',
  protocol: { path: rel(protocolR1), sha256: '' },
  adoption: { path: 'a', sha256: 'a1' },
  codeDigest: 'code-r1',
  codeFiles: 1,
  head: 'h',
  frozenAt: 't'
};

const world = () => {
  const v = new V();
  const p1 = v.put(protocolR1, 'protocol revision 1');

  r1.protocol.sha256 = p1;
  v.put(freezeFileR1, r1, { seal: true });

  const p2 = v.put(protocolR2, 'protocol revision 2');
  const ad = v.put(adoptionFile, { protocol: { path: rel(protocolR2), sha256: p2 } });
  const am = '# AMENDMENTS\n\n## AM1 (2026-12-01) revision 2\n';

  v.put(amendmentsFile, am);

  const b = v.put(brief, 'the brief');
  const r2 = {
    kind: 'D1DP-C protocol freeze (revision 2, superseding revision 1)',
    study: 's',
    revision: 2,
    supersedes: {
      file: rel(freezeFileR1),
      sha256: v.sha256(freezeFileR1),
      revision: 1,
      protocol: r1.protocol,
      adoption: r1.adoption,
      codeDigest: 'code-r1'
    },
    protocol: { path: rel(protocolR2), sha256: p2 },
    adoption: { path: rel(adoptionFile), sha256: ad },
    amendments: { path: rel(amendmentsFile), sha256: sha256Text(am), bytes: Buffer.byteLength(am), entry: 'AM1' },
    authority: { path: rel(brief), sha256: b },
    codeDigest: 'code-r2',
    codeFiles: 2,
    design: {},
    acceptance: { path: 'x', sha256: 'y' },
    head: 'h2',
    frozenAt: 't2'
  };

  return { v, r2, b, p2 };
};

const SCOPE: Authorization['scope'] = {
  stages: [...AUTH_STAGES],
  cutoffs: ['C19', 'C21', 'C23', 'C24'],
  trainingDoors: ['D19', 'D21', 'D23', 'D24'],
  sliceDoors: ['D21', 'D23', 'D24'],
  full: false,
  postValidation: false,
  assignment4: false
};
const auth = (v: V, b: string, p2: string, over: Partial<Authorization> = {}): Authorization => ({
  kind: 'd1dp-campaign launch authorization',
  schema: 1,
  assignment: 3,
  authority: { path: rel(brief), sha256: b, by: 'the user' },
  freeze: { file: rel(freezeFileR2), sha256: v.sha256(freezeFileR2), revision: 2 },
  protocol: { path: rel(protocolR2), sha256: p2 },
  codeDigest: 'code-r2',
  scope: {
    stages: [...AUTH_STAGES],
    cutoffs: ['C19', 'C21', 'C23', 'C24'],
    trainingDoors: ['D19', 'D21', 'D23', 'D24'],
    sliceDoors: ['D21', 'D23', 'D24'],
    full: false,
    postValidation: false,
    assignment4: false
  },
  budget: { ceilingRequested: 200_000_000 },
  t: 't',
  ...over
});

describe('the freeze chain', () => {
  it('revision 1 alone: active only while the code digest is revision 1’s; the campaign requires revision 2', () => {
    const { v } = world();

    v.digest = 'code-r1';
    assert.equal(activeFreeze({}, v).revision, 1);
    assert.throws(() => activeFreeze({ requireRevision2: true }, v), /runs only under the revision-2 freeze/);
    v.digest = 'code-r2';
    assert.throws(() => activeFreeze({}, v), /superseded only by a sealed revision-2 freeze/);
  });

  it('a sealed, committed revision 2 that names revision 1 exactly is the active freeze', () => {
    const { v, r2 } = world();

    v.put(freezeFileR2, r2, { seal: true });
    assert.equal(activeFreeze({ requireRevision2: true }, v).revision, 2);
  });

  it('refusals: unsealed or uncommitted, wrong superseded hash, changed protocol or adoption, rewritten amendments, other code', () => {
    const cases: [string, (w: ReturnType<typeof world>) => void, RegExp][] = [
      ['unsealed', (w) => w.v.put(freezeFileR2, w.r2), /is not sealed/],
      ['uncommitted', (w) => w.v.put(freezeFileR2, w.r2, { seal: true, commit: false }), /not committed/],
      [
        'wrong supersedes',
        (w) => w.v.put(freezeFileR2, { ...w.r2, supersedes: { ...w.r2.supersedes, sha256: 'bad' } }, { seal: true }),
        /does not supersede/
      ],
      [
        'protocol edited',
        (w) => (w.v.put(freezeFileR2, w.r2, { seal: true }), w.v.put(protocolR2, 'edited')),
        /PROTOCOL_R2\.md/
      ],
      [
        'adoption edited',
        (w) => (w.v.put(freezeFileR2, w.r2, { seal: true }), w.v.put(adoptionFile, { x: 1 })),
        /STANDARD_ADOPTION/
      ],
      [
        'amendments rewritten',
        (w) => (w.v.put(freezeFileR2, w.r2, { seal: true }), w.v.put(amendmentsFile, '# rewritten\n')),
        /append-only/
      ],
      [
        'code changed',
        (w) => (w.v.put(freezeFileR2, w.r2, { seal: true }), (w.v.digest = 'code-x')),
        /sealed code amendment/
      ],
      [
        'revision-1 tampered',
        (w) => (
          w.v.put(freezeFileR2, w.r2, { seal: true }),
          w.v.files.set(freezeFileR1, JSON.stringify({ ...r1, head: 'x' }))
        ),
        /differs from its seals\.jsonl hash/
      ]
    ];

    for (const [name, mutate, re] of cases) {
      const w = world();

      mutate(w);
      assert.throws(() => activeFreeze({ requireRevision2: true }, w.v), re, name);
    }
  });

  it('appending to AMENDMENTS.md after the freeze is allowed (append-only)', () => {
    const { v, r2 } = world();

    v.put(freezeFileR2, r2, { seal: true });
    v.put(amendmentsFile, `${v.text(amendmentsFile)}\n## O1 operational note\n`);
    assert.equal(activeFreeze({ requireRevision2: true }, v).revision, 2);
  });

  it('freeze-revision preconditions name the old hashes and the authority exactly', () => {
    const { v, b } = world();
    const ok = {
      supersedes: v.sha256(freezeFileR1),
      oldProtocol: r1.protocol.sha256,
      oldCode: 'code-r1',
      authority: rel(brief),
      authoritySha: b,
      amendmentEntry: 'AM1'
    };

    assert.deepEqual(revisionPreconditions(ok, v), []);
    assert.ok(revisionPreconditions({ ...ok, supersedes: 'x' }, v).some((e) => e.includes('--supersedes')));
    assert.ok(revisionPreconditions({ ...ok, oldCode: 'x' }, v).some((e) => e.includes('--old-code')));
    assert.ok(revisionPreconditions({ ...ok, authoritySha: 'x' }, v).some((e) => e.includes('authorization document')));
    assert.ok(revisionPreconditions({ ...ok, amendmentEntry: 'AM9' }, v).some((e) => e.includes('AM9')));
    v.put(protocolR1, 'edited revision 1');
    assert.ok(revisionPreconditions(ok, v).some((e) => e.includes('must stay byte-identical')));
  });
});

describe('the launch authorization (schema 1)', () => {
  const ready = () => {
    const w = world();

    w.v.put(freezeFileR2, w.r2, { seal: true });
    return w;
  };

  it('valid when bound to the active revision-2 freeze; the stage and door scope is enforced', () => {
    const { v, b, p2 } = ready();

    v.put(authorizationFile, auth(v, b, p2), { seal: true });
    assert.equal(assertCampaignAuthorized('search', { name: 'D19', use: 'training' }, v).freeze.revision, 2);
    assert.throws(
      () => assertCampaignAuthorized('search', { name: 'FULL', use: 'training' }, v),
      /FULL is outside Assignment 3/
    );
    assert.throws(() => assertCampaignAuthorized('slice', { name: 'D24', use: 'validation' }, v), /Assignment 4/);
    assert.throws(() => assertCampaignAuthorized('slice', { name: 'D19', use: 'slice' }, v), /slice door D19/);
  });

  it('refused: missing, unsealed, uncommitted, bound to another freeze, FULL / post-validation / Assignment 4 in scope, unknown stage', () => {
    {
      const { v } = ready();

      assert.throws(() => assertCampaignAuthorized('search', undefined, v), /does not exist/);
    }

    const bad: [Partial<Authorization>, RegExp][] = [
      [{ freeze: { file: 'x', sha256: 'old', revision: 2 } }, /not bound to the active revision-2 freeze/],
      [{ scope: { ...SCOPE, full: true as never } }, /FULL is never authorized/],
      [{ scope: { ...SCOPE, postValidation: true as never } }, /postValidation/],
      [{ scope: { ...SCOPE, assignment4: true as never } }, /assignment4/],
      [{ codeDigest: 'code-r1' }, /code digest/],
      [{ assignment: 4 as never }, /assignment ≠ 3/]
    ];

    for (const [over, re] of bad) {
      const { v, b, p2 } = ready();

      v.put(authorizationFile, auth(v, b, p2, over), { seal: true });
      assert.throws(() => assertCampaignAuthorized('search', undefined, v), re);
    }

    const { v, b, p2 } = ready();

    v.put(authorizationFile, auth(v, b, p2), { seal: false });
    assert.throws(() => assertCampaignAuthorized('search', undefined, v), /not sealed/);

    const w = ready();

    w.v.put(authorizationFile, auth(w.v, w.b, w.p2), { seal: true, commit: false });
    assert.throws(() => assertCampaignAuthorized('search', undefined, w.v), /not committed/);

    const u = ready();

    u.v.put(authorizationFile, auth(u.v, u.b, u.p2, { scope: { ...auth(u.v, u.b, u.p2).scope, stages: ['search'] } }), {
      seal: true
    });
    assert.throws(() => assertCampaignAuthorized('slice', undefined, u.v), /does not cover the stage slice/);
    assert.ok(
      authorizationErrors(
        { ...auth(u.v, u.b, u.p2), scope: { ...auth(u.v, u.b, u.p2).scope, stages: ['validate' as never] } },
        activeFreeze({ requireRevision2: true }, u.v),
        u.v
      ).includes('unknown stage validate')
    );
  });
});
