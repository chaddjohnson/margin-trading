// The campaign's FREEZE CHAIN and LAUNCH AUTHORIZATION (research/d1-downside-protection-campaign/PROTOCOL_R2.md §0, §16;
// AMENDMENTS.md AM1; the user's Assignment 3 brief §6).
//
// REVISION 1 — results/protocol-freeze.json (sealed 2026-12-01T16:38:11Z by `main.ts freeze`; PROTOCOL.md 68ac8b33…, code
// digest f00f66d7…) — is write-once and is NEVER rewritten, re-sealed or deleted. It stays the record of Assignment 2's
// protocol and pilot.
//
// REVISION 2 — results/protocol-freeze-r2.json — is an explicit, versioned SUPERSESSION, written once by
// `main.ts freeze-revision` and only when every precondition holds:
//   - the revision-1 freeze is sealed (0444, its sha256 in results/seals.jsonl) and committed unchanged, and the caller
//     names its sha256, its protocol sha256 and its code digest exactly (the old hashes);
//   - the authorization document (the user's Assignment 3 brief) exists and the caller names its sha256;
//   - PROTOCOL_R2.md, STANDARD_ADOPTION.json and AMENDMENTS.md are committed unchanged, AMENDMENTS.md carries the
//     amendment entry (AM1) that states the change, and the code closure has no uncommitted change;
//   - the revised design records (results/design-r2/: gene inventory, strata, lane plan, seed provenance) are sealed with it.
// From then on the ACTIVE freeze is revision 2: every official stage binds its job identity to it; the runner's code
// digest must equal revision 2's (or a sealed code amendment chained from it, results/amendments/*.json {from, to});
// PROTOCOL_R2.md and STANDARD_ADOPTION.json must hash to the values it recorded; AMENDMENTS.md may only GROW (the
// recorded bytes stay its prefix: append-only). No campaign search, qualification, selection, slice, sequential or catalog
// stage runs under revision 1 (no search job ever ran under it; the pilot's jobs stay engineering-only records).
//
// THE LAUNCH AUTHORIZATION — results/authorization/campaign-launch.json — is the user's Assignment 3 authorization,
// sealed and committed after every mandatory pre-launch check passed. Schema 1 (validated by authorizationErrors):
//   kind 'd1dp-campaign launch authorization', schema 1, assignment 3, authority (the brief's path and sha256),
//   freeze { file, sha256, revision 2 } = the ACTIVE freeze, protocol { path, sha256 } = revision 2's, codeDigest =
//   revision 2's, scope { stages, cutoffs, trainingDoors, sliceDoors, full: false, postValidation: false,
//   assignment4: false }, budget { ceilingRequested }, t.
// A stage outside its scope, a door outside its lists, FULL, post-validation data or any Assignment 4 stage is refused.
import fs from 'node:fs';
import path from 'node:path';
import { STUDY, researchDir, resultsDir, repoRoot } from './context.ts';
import { codeDigest, isCommitted, isSealed, readJson, rel, sha256File, sha256Text } from './records.ts';

export const freezeFileR1 = path.join(resultsDir, 'protocol-freeze.json');
export const freezeFileR2 = path.join(resultsDir, 'protocol-freeze-r2.json');
export const protocolR1 = path.join(researchDir, 'PROTOCOL.md');
export const protocolR2 = path.join(researchDir, 'PROTOCOL_R2.md');
export const adoptionFile = path.join(researchDir, 'STANDARD_ADOPTION.json');
export const amendmentsFile = path.join(researchDir, 'AMENDMENTS.md');
export const amendmentsDir = path.join(resultsDir, 'amendments');
export const designDirR2 = path.join(resultsDir, 'design-r2');
export const authorizationFile = path.join(resultsDir, 'authorization', 'campaign-launch.json');
export const sealsLogFile = path.join(resultsDir, 'seals.jsonl');

export interface FreezeR1 {
  kind: string;
  study: string;
  protocol: { path: string; sha256: string };
  adoption: { path: string; sha256: string };
  codeDigest: string;
  codeFiles: number;
  head: string;
  frozenAt: string;
}

export interface FreezeR2 {
  kind: 'D1DP-C protocol freeze (revision 2, superseding revision 1)';
  study: string;
  revision: 2;
  supersedes: {
    file: string;
    sha256: string;
    revision: 1;
    protocol: { path: string; sha256: string };
    adoption: { path: string; sha256: string };
    codeDigest: string;
  };
  protocol: { path: string; sha256: string };
  adoption: { path: string; sha256: string };
  amendments: { path: string; sha256: string; bytes: number; entry: string };
  authority: { path: string; sha256: string };
  codeDigest: string;
  codeFiles: number;
  design: Record<string, { path: string; sha256: string }>;
  acceptance: { path: string; sha256: string };
  head: string;
  frozenAt: string;
}

// the filesystem / git view the freeze checks use (injectable for tests)
export interface FreezeState {
  exists: (file: string) => boolean;
  sealed: (file: string) => boolean;
  committed: (file: string) => boolean;
  sha256: (file: string) => string;
  read: <T>(file: string) => T;
  text: (file: string) => string;
  sealedSha: (file: string) => string | null; // the sha256 seals.jsonl recorded for it (null: none)
  codeDigest: () => string;
}

const sealedShaOf = (file: string): string | null => {
  if (!fs.existsSync(sealsLogFile)) return null;

  const r = rel(file);
  let out: string | null = null;

  for (const l of fs.readFileSync(sealsLogFile, 'utf8').split('\n'))
    if (l.trim()) {
      const x = JSON.parse(l) as { file: string; sha256: string };

      if (x.file === r) out = x.sha256;
    }
  return out;
};

export const fsFreezeState: FreezeState = {
  exists: (f) => fs.existsSync(f),
  sealed: (f) => isSealed(f),
  committed: (f) => isCommitted(f),
  sha256: (f) => sha256File(f),
  read: (f) => readJson(f),
  text: (f) => fs.readFileSync(f, 'utf8'),
  sealedSha: sealedShaOf,
  codeDigest: () => codeDigest()
};

const sealedAndCommitted = (st: FreezeState, file: string, what: string) => {
  if (!st.exists(file)) throw new Error(`${what}: ${rel(file)} does not exist`);
  if (!st.sealed(file)) throw new Error(`${what}: ${rel(file)} is not sealed (0444)`);

  const recorded = st.sealedSha(file);

  if (recorded !== null && recorded !== st.sha256(file))
    throw new Error(`${what}: ${rel(file)} differs from its seals.jsonl hash`);
  if (!st.committed(file)) throw new Error(`${what}: ${rel(file)} is not committed unchanged`);
};

// sealed code amendments chained from a frozen digest (P5-NS's mechanism; none exists at revision 2's freeze)
export const allowedCodeDigests = (frozen: string, st: FreezeState = fsFreezeState) => {
  const out = [frozen];

  if (!fs.existsSync(amendmentsDir)) return out;
  for (const f of fs
    .readdirSync(amendmentsDir)
    .filter((x) => x.endsWith('.json'))
    .sort()
    .map((x) => path.join(amendmentsDir, x))) {
    sealedAndCommitted(st, f, 'code amendment');

    const a = st.read<{ from: string; to: string }>(f);

    if (a.from !== out.at(-1))
      throw new Error(
        `${rel(f)}: an amendment from ${a.from.slice(0, 12)} does not chain from ${out.at(-1)!.slice(0, 12)}`
      );
    out.push(a.to);
  }
  return out;
};

export interface ActiveFreeze {
  revision: 1 | 2;
  file: string;
  sha256: string;
  protocol: { path: string; sha256: string };
  codeDigest: string;
  record: FreezeR1 | FreezeR2;
}

// The ACTIVE freeze, fully verified (fail closed). `requireRevision2`: every campaign stage of Assignment 3 onward.
export const activeFreeze = (
  o: { requireRevision2?: boolean; checkCode?: boolean } = {},
  st: FreezeState = fsFreezeState
): ActiveFreeze => {
  sealedAndCommitted(st, freezeFileR1, 'the revision-1 freeze');

  const r1 = st.read<FreezeR1>(freezeFileR1);
  const r1Sha = st.sha256(freezeFileR1);

  if (!st.exists(freezeFileR2)) {
    if (o.requireRevision2)
      throw new Error(
        `${rel(freezeFileR2)} does not exist: the campaign runs only under the revision-2 freeze (AMENDMENTS.md AM1); revision 1 governs Assignment 2's pilot only`
      );
    if (o.checkCode !== false && r1.codeDigest !== st.codeDigest())
      throw new Error(
        `the code closure changed since the revision-1 freeze (${r1.codeDigest.slice(0, 12)} ≠ ${st.codeDigest().slice(0, 12)}): revision 1 is superseded only by a sealed revision-2 freeze`
      );
    return {
      revision: 1,
      file: freezeFileR1,
      sha256: r1Sha,
      protocol: r1.protocol,
      codeDigest: r1.codeDigest,
      record: r1
    };
  }

  sealedAndCommitted(st, freezeFileR2, 'the revision-2 freeze');

  const r2 = st.read<FreezeR2>(freezeFileR2);

  if (r2.revision !== 2) throw new Error(`${rel(freezeFileR2)}: revision ${String(r2.revision)} ≠ 2`);
  if (r2.supersedes.sha256 !== r1Sha)
    throw new Error(
      `${rel(freezeFileR2)} does not supersede the sealed revision-1 freeze (${r2.supersedes.sha256.slice(0, 12)} ≠ ${r1Sha.slice(0, 12)})`
    );
  if (r2.supersedes.codeDigest !== r1.codeDigest || r2.supersedes.protocol.sha256 !== r1.protocol.sha256)
    throw new Error(`${rel(freezeFileR2)}: the superseded hashes differ from the revision-1 freeze's`);
  for (const [what, x] of [
    ['PROTOCOL_R2.md', r2.protocol],
    ['STANDARD_ADOPTION.json', r2.adoption]
  ] as const) {
    const f = path.join(repoRoot, x.path);

    if (!st.exists(f) || st.sha256(f) !== x.sha256)
      throw new Error(`${what} (${x.path}) differs from the revision-2 freeze's ${x.sha256.slice(0, 12)}`);
  }

  // AMENDMENTS.md is append-only: the frozen bytes stay its prefix
  const am = st.text(path.join(repoRoot, r2.amendments.path));
  const prefix = Buffer.from(am, 'utf8').subarray(0, r2.amendments.bytes).toString('utf8');

  if (Buffer.byteLength(am) < r2.amendments.bytes || sha256Text(prefix) !== r2.amendments.sha256)
    throw new Error('AMENDMENTS.md is no longer an append-only extension of the text the revision-2 freeze recorded');

  if (o.checkCode !== false) {
    const allowed = allowedCodeDigests(r2.codeDigest, st);

    if (!allowed.includes(st.codeDigest()))
      throw new Error(
        `the code closure changed since the revision-2 freeze (digest ${st.codeDigest().slice(0, 12)} ∉ {${allowed.map((d) => d.slice(0, 12)).join(', ')}}): a sealed code amendment is required`
      );
  }
  return {
    revision: 2,
    file: freezeFileR2,
    sha256: st.sha256(freezeFileR2),
    protocol: r2.protocol,
    codeDigest: r2.codeDigest,
    record: r2
  };
};

// ----- the revision-2 freeze record (pure; main.ts freeze-revision seals it after its checks) -----

export interface RevisionArgs {
  supersedes: string; // the revision-1 freeze's sha256 (named by the caller)
  oldProtocol: string; // revision 1's protocol sha256
  oldCode: string; // revision 1's code digest
  authority: string; // the authorization document (repository path)
  authoritySha: string; // its sha256 (named by the caller)
  amendmentEntry: string; // e.g. 'AM1'
}

export const revisionPreconditions = (a: RevisionArgs, st: FreezeState = fsFreezeState) => {
  const errors: string[] = [];

  if (st.exists(freezeFileR2)) errors.push(`${rel(freezeFileR2)} exists: revision 2 is frozen once`);
  try {
    sealedAndCommitted(st, freezeFileR1, 'the revision-1 freeze');
  } catch (e) {
    errors.push((e as Error).message);
  }

  const r1 = st.exists(freezeFileR1) ? st.read<FreezeR1>(freezeFileR1) : null;

  if (!r1) return errors;
  if (st.sha256(freezeFileR1) !== a.supersedes)
    errors.push(`--supersedes ${a.supersedes.slice(0, 12)} ≠ the revision-1 freeze's sha256`);
  if (r1.protocol.sha256 !== a.oldProtocol)
    errors.push(`--old-protocol ${a.oldProtocol.slice(0, 12)} ≠ revision 1's protocol sha256`);
  if (r1.codeDigest !== a.oldCode) errors.push(`--old-code ${a.oldCode.slice(0, 12)} ≠ revision 1's code digest`);
  if (st.exists(protocolR1) && st.sha256(protocolR1) !== r1.protocol.sha256)
    errors.push('PROTOCOL.md (revision 1) was modified: it must stay byte-identical');

  const auth = path.join(repoRoot, a.authority);

  if (!st.exists(auth)) errors.push(`the authorization document ${a.authority} does not exist`);
  else if (st.sha256(auth) !== a.authoritySha) errors.push(`the authorization document's sha256 ≠ --authority-sha`);
  for (const f of [protocolR2, adoptionFile, amendmentsFile, auth])
    if (st.exists(f) && !st.committed(f)) errors.push(`${rel(f)} is not committed unchanged`);
  if (!st.exists(protocolR2)) errors.push('PROTOCOL_R2.md does not exist');
  if (st.exists(amendmentsFile) && !new RegExp(`^## ${a.amendmentEntry}\\b`, 'm').test(st.text(amendmentsFile)))
    errors.push(`AMENDMENTS.md has no "## ${a.amendmentEntry}" entry`);

  const adoption = st.exists(adoptionFile)
    ? st.read<{ protocol: { path: string; sha256: string } }>(adoptionFile)
    : null;

  if (
    !adoption ||
    adoption.protocol.path !== rel(protocolR2) ||
    (st.exists(protocolR2) && adoption.protocol.sha256 !== st.sha256(protocolR2))
  )
    errors.push('STANDARD_ADOPTION.json does not adopt PROTOCOL_R2.md with its current sha256');
  return errors;
};

export const revisionRecord = (
  a: RevisionArgs,
  extra: { design: FreezeR2['design']; head: string; codeFiles: number; acceptanceSha: string },
  st: FreezeState = fsFreezeState
): FreezeR2 => {
  const r1 = st.read<FreezeR1>(freezeFileR1);
  const am = st.text(amendmentsFile);

  return {
    kind: 'D1DP-C protocol freeze (revision 2, superseding revision 1)',
    study: STUDY,
    revision: 2,
    supersedes: {
      file: rel(freezeFileR1),
      sha256: st.sha256(freezeFileR1),
      revision: 1,
      protocol: r1.protocol,
      adoption: r1.adoption,
      codeDigest: r1.codeDigest
    },
    protocol: { path: rel(protocolR2), sha256: st.sha256(protocolR2) },
    adoption: { path: rel(adoptionFile), sha256: st.sha256(adoptionFile) },
    amendments: {
      path: rel(amendmentsFile),
      sha256: sha256Text(am),
      bytes: Buffer.byteLength(am),
      entry: a.amendmentEntry
    },
    authority: { path: a.authority, sha256: a.authoritySha },
    codeDigest: st.codeDigest(),
    codeFiles: extra.codeFiles,
    design: extra.design,
    acceptance: { path: 'config/gpu-backend/acceptance.json', sha256: extra.acceptanceSha },
    head: extra.head,
    frozenAt: new Date().toISOString()
  };
};

// ----- the launch authorization (schema 1) -----

export const AUTH_STAGES = [
  'search',
  'round',
  'refine-plan',
  'qualify',
  't7v-trigger',
  'select',
  'slice',
  'sequential',
  'catalog'
] as const;
export type AuthStage = (typeof AUTH_STAGES)[number];

export interface Authorization {
  kind: 'd1dp-campaign launch authorization';
  schema: 1;
  assignment: 3;
  authority: { path: string; sha256: string; by: string };
  freeze: { file: string; sha256: string; revision: 2 };
  protocol: { path: string; sha256: string };
  codeDigest: string;
  scope: {
    stages: AuthStage[];
    cutoffs: ('C19' | 'C21' | 'C23' | 'C24')[];
    trainingDoors: ('D19' | 'D21' | 'D23' | 'D24')[];
    sliceDoors: ('D21' | 'D23' | 'D24')[];
    full: false;
    postValidation: false;
    assignment4: false;
  };
  budget: { ceilingRequested: number };
  t: string;
}

export const authorizationErrors = (
  a: Authorization,
  active: ActiveFreeze,
  st: FreezeState = fsFreezeState
): string[] => {
  const e: string[] = [];

  if (a.kind !== 'd1dp-campaign launch authorization') e.push('kind');
  if (a.schema !== 1) e.push('schema ≠ 1');
  if (a.assignment !== 3) e.push('assignment ≠ 3');
  if (active.revision !== 2) e.push('the active freeze is not revision 2');
  if (a.freeze?.revision !== 2 || a.freeze.sha256 !== active.sha256 || a.freeze.file !== rel(active.file))
    e.push('the authorization is not bound to the active revision-2 freeze');
  if (a.protocol?.sha256 !== active.protocol.sha256)
    e.push("the authorization's protocol sha256 ≠ the active freeze's");
  if (a.codeDigest !== active.codeDigest) e.push("the authorization's code digest ≠ the active freeze's");

  const auth = a.authority ? path.join(repoRoot, a.authority.path) : '';

  if (!a.authority || !st.exists(auth) || st.sha256(auth) !== a.authority.sha256)
    e.push('the authority document is missing or differs from its sha256');
  if (!a.scope) e.push('scope missing');
  else {
    if (a.scope.full !== false) e.push('scope.full must be false (FULL is never authorized here)');
    if (a.scope.postValidation !== false) e.push('scope.postValidation must be false');
    if (a.scope.assignment4 !== false) e.push('scope.assignment4 must be false');
    for (const s of a.scope.stages ?? [])
      if (!(AUTH_STAGES as readonly string[]).includes(s)) e.push(`unknown stage ${s}`);
    for (const d of [...(a.scope.trainingDoors ?? []), ...(a.scope.sliceDoors ?? [])])
      if (!['D19', 'D21', 'D23', 'D24'].includes(d)) e.push(`door ${d} is not a development door`);
  }
  if (!(a.budget?.ceilingRequested > 0)) e.push('budget.ceilingRequested');
  return e;
};

// Every campaign stage of Assignment 3 calls this: the active freeze is revision 2 and verifies, the authorization is
// sealed, committed, valid and covers the stage (and its door).
export const assertCampaignAuthorized = (
  stage: AuthStage,
  door?: { name: string; use: 'training' | 'slice' | 'validation' | 'pilot' | 'engineering' | 'diagnostic' },
  st: FreezeState = fsFreezeState
): { freeze: ActiveFreeze; authorization: Authorization } => {
  const freeze = activeFreeze({ requireRevision2: true }, st);

  if (!st.exists(authorizationFile))
    throw new Error(
      `${rel(authorizationFile)} does not exist: the campaign's stages need the user's Assignment 3 authorization, bound to the revision-2 freeze`
    );
  sealedAndCommitted(st, authorizationFile, 'the launch authorization');

  const a = st.read<Authorization>(authorizationFile);
  const errors = authorizationErrors(a, freeze, st);

  if (errors.length) throw new Error(`the launch authorization is invalid: ${errors.join('; ')}`);
  if (!a.scope.stages.includes(stage)) throw new Error(`the launch authorization does not cover the stage ${stage}`);
  if (door) {
    if (door.name === 'FULL') throw new Error('FULL is outside Assignment 3: the launch authorization never covers it');
    if (door.use === 'training' && !(a.scope.trainingDoors as string[]).includes(door.name))
      throw new Error(`the launch authorization does not cover training on ${door.name}`);
    if (door.use === 'slice' && !(a.scope.sliceDoors as string[]).includes(door.name))
      throw new Error(`the launch authorization does not cover the slice door ${door.name}`);
    if (door.use === 'validation') throw new Error('validation is Assignment 4 (a separate authorization)');
  }
  return { freeze, authorization: a };
};

export const readFreezeR2 = () => readJson<FreezeR2>(freezeFileR2);
