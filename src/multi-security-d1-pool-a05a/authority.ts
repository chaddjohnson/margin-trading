// MSD1-A05A dispatch authority (brief 2026-12-19 §4: "Keep official dispatch disabled by default and fail closed on
// missing authority or stale attestation"; §1: real acceptance has NO approved allowance until the owner approves
// itemized limits in the D1 session).
//
// Any evaluation that touches real data or the GPU — the official GPU evaluator, and the CPU reference on a real door —
// needs ALL of:
//   1. MSD1_A05A_DISPATCH=enabled in the environment (default: disabled);
//   2. an authority file (MSD1_A05A_AUTHORITY=<path>) of schema `msd1-a05a-dispatch-authority/1`, whose `decision`
//      names an owner decision record inside the repository whose sha256 matches, whose `scope` is the run's scope
//      (acceptance | pilot | campaign), whose `jobs` list contains the job, and whose integer limits are > 0;
//   3. for the GPU: a current acceptance record (checkAcceptance ok, every pinned file re-hashed) — checked here BEFORE
//      the official gate, and again by the gate itself;
//   4. the job's door at or before 2024-12-31 (R1 development; the four pinned SD03 prefixes only).
// No such authority exists at the time of writing (allowance 0 / 0 / no market data): every real path refuses, exit 5.
// Fixture evaluations on synthetic doors need none of this (no data, no GPU) but still declare a non-official purpose.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { checkAcceptance } from '../gpu-backend/acceptance.ts';
import { DOOR_END } from './context.ts';

export const DISPATCH_ENV = 'MSD1_A05A_DISPATCH';
export const AUTHORITY_ENV = 'MSD1_A05A_AUTHORITY';
export const AUTHORITY_SCHEMA = 'msd1-a05a-dispatch-authority/1';
export type Scope = 'acceptance' | 'pilot' | 'campaign';

export class AuthorityError extends Error {
  readonly exitCode = 5;
  constructor(
    readonly code: string,
    message: string
  ) {
    super(`A05A-AUTHORITY-${code}: ${message}`);
  }
}

export interface Authority {
  schema: typeof AUTHORITY_SCHEMA;
  scope: Scope;
  decision: { file: string; sha256: string; approvedBy: 'owner'; approvedAt: string };
  limits: { requestedEvaluations: number; gpuJobSeconds: number; cpuEvaluations: number };
  jobs: string[];
  doors: string[];
  gpu: boolean;
}

const sha256File = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const posInt = (x: unknown) => Number.isInteger(x) && (x as number) > 0;

export interface AuthorityRequest {
  scope: Scope;
  job: string;
  door: string;
  gpu: boolean;
  repoRoot: string;
  env?: NodeJS.ProcessEnv;
  acceptance?: () => { ok: boolean; reasons: string[] }; // injectable for tests (never bypassed in production)
}

// returns the authority or throws AuthorityError (fail closed); never reads market data
export const requireDispatchAuthority = (r: AuthorityRequest): Authority => {
  const env = r.env ?? process.env;

  if (env[DISPATCH_ENV] !== 'enabled')
    throw new AuthorityError('DISABLED', `real dispatch is disabled by default (${DISPATCH_ENV} is not "enabled")`);

  const file = env[AUTHORITY_ENV];

  if (!file) throw new AuthorityError('NO-AUTHORITY', `${AUTHORITY_ENV} names no authority file`);
  if (!fs.existsSync(file)) throw new AuthorityError('NO-AUTHORITY', `${file} does not exist`);

  let a: Authority;

  try {
    a = JSON.parse(fs.readFileSync(file, 'utf8')) as Authority;
  } catch (e) {
    throw new AuthorityError('MALFORMED', `${file}: ${(e as Error).message}`);
  }
  if (a.schema !== AUTHORITY_SCHEMA) throw new AuthorityError('MALFORMED', `${file}: schema ${String(a.schema)}`);
  if (!['acceptance', 'pilot', 'campaign'].includes(a.scope))
    throw new AuthorityError('MALFORMED', `${file}: scope ${String(a.scope)}`);
  if (a.scope !== r.scope) throw new AuthorityError('SCOPE', `the authority is for ${a.scope}, the run is ${r.scope}`);
  if (
    !a.limits ||
    !posInt(a.limits.requestedEvaluations) ||
    !posInt(a.limits.gpuJobSeconds) ||
    !Number.isInteger(a.limits.cpuEvaluations) ||
    a.limits.cpuEvaluations < 0
  )
    throw new AuthorityError('LIMITS', `${file}: the itemized integer limits are missing or not positive`);
  if (!a.decision || a.decision.approvedBy !== 'owner' || typeof a.decision.file !== 'string')
    throw new AuthorityError('DECISION', `${file}: no owner decision record`);

  const dec = path.resolve(r.repoRoot, a.decision.file);

  if (!dec.startsWith(path.resolve(r.repoRoot) + path.sep) || !fs.existsSync(dec))
    throw new AuthorityError('DECISION', `the decision record ${a.decision.file} is not a repository file`);
  if (sha256File(dec) !== a.decision.sha256)
    throw new AuthorityError('DECISION', `the decision record ${a.decision.file} differs from its pinned sha256`);
  if (!Array.isArray(a.jobs) || !a.jobs.includes(r.job))
    throw new AuthorityError('JOB', `job ${r.job} is not in the authority's job list`);
  if (!Array.isArray(a.doors) || !a.doors.includes(r.door))
    throw new AuthorityError('DOOR', `door ${r.door} is not in the authority's door list`);
  if (!(r.door in DOOR_END) || DOOR_END[r.door]! > '2024-12-31')
    throw new AuthorityError('DOOR', `door ${r.door} is not one of the four pinned R1 development prefixes`);
  if (r.gpu && !a.gpu) throw new AuthorityError('GPU', 'the authority does not cover GPU evaluation');
  if (r.gpu) {
    const acc = (r.acceptance ?? (() => checkAcceptance()))();

    if (!acc.ok) throw new AuthorityError('STALE', `the GPU acceptance record is not in force: ${acc.reasons.join('; ')}`);
  }
  return a;
};
