// Assignment 4 S3: seal the user's FULL door authorization (results/doors/FULL-authorization.json) in the EXACT schema of
// src/d1dp-campaign/validation.ts (FullAuthorization; validated by its fullAuthorizationErrors) with the campaign's own
// record tooling (records.ts seal: write-once, 0444, results/seals.jsonl). Operational tool outside the code closure (no
// change to validation.ts, doors.ts or main.ts). Fail closed:
//   - refuses if the authorization exists (once);
//   - the authority (the user's Assignment 4 brief) must exist, hash to --authority-sha and be committed unchanged;
//   - the frozen catalog and the C24 selection must be sealed and committed unchanged (their actual sha256 are bound);
//   - the record must pass fullAuthorizationErrors before it is sealed.
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/authorize-full.ts \
//     --authority research/d1-downside-protection/brief/ASSIGNMENT_04.md --authority-sha <sha256> [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../../src/d1dp-campaign/context.ts';
import { frozenCatalogFile, fullAuthorizationFile, selectionFile } from '../../src/d1dp-campaign/doors.ts';
import { isCommitted, isSealed, rel, seal, sha256File } from '../../src/d1dp-campaign/records.ts';
import { type FullAuthorization, fullAuthorizationErrors } from '../../src/d1dp-campaign/validation.ts';

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);

export const buildFullAuthorization = (authorityPath: string, authoritySha: string): FullAuthorization => ({
  kind: 'd1dp-campaign FULL door authorization',
  schema: 1,
  assignment: 4,
  authority: {
    path: authorityPath,
    sha256: authoritySha,
    by: 'the user (Assignment 4 brief §0: "I authorize Assignment 4, including the separate, one-time formal opening of the FULL validation door for the frozen Assignment 3 catalog, followed by the predeclared reserved post-validation and full-history evaluations. This is my explicit FULL authorization."; §3: the single formal validation through 2026-10-30)'
  },
  catalog: { file: rel(frozenCatalogFile), sha256: sha256File(frozenCatalogFile) },
  c24Selection: { file: rel(selectionFile('C24')), sha256: sha256File(selectionFile('C24')) },
  once: true,
  t: new Date().toISOString()
});

export const preconditionErrors = (authorityPath: string, authoritySha: string) => {
  const e: string[] = [];
  const auth = path.join(repoRoot, authorityPath);

  if (fs.existsSync(fullAuthorizationFile)) e.push(`${rel(fullAuthorizationFile)} exists: the FULL authorization is created once`);
  if (!fs.existsSync(auth)) e.push(`the authority ${authorityPath} does not exist`);
  else {
    if (sha256File(auth) !== authoritySha) e.push(`the authority's sha256 ${sha256File(auth).slice(0, 12)} ≠ --authority-sha`);
    if (!isCommitted(auth)) e.push(`the authority ${authorityPath} is not committed unchanged`);
  }
  for (const f of [frozenCatalogFile, selectionFile('C24')]) {
    if (!isSealed(f)) e.push(`${rel(f)} is not sealed`);
    if (!isCommitted(f)) e.push(`${rel(f)} is not committed unchanged`);
  }
  return e;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const authority = opt('authority');
  const sha = opt('authority-sha');

  if (!authority || !sha) throw new Error('--authority <path> --authority-sha <sha256>');

  const pre = preconditionErrors(authority, sha);

  if (pre.length) throw new Error(`authorize-full refused:\n- ${pre.join('\n- ')}`);

  const record = buildFullAuthorization(authority, sha);
  const errors = fullAuthorizationErrors(record);

  if (errors.length) throw new Error(`authorize-full refused (schema): ${errors.join('; ')}`);
  if (args.includes('--dry-run')) {
    console.log(JSON.stringify({ dryRun: true, record }, null, 1));
  } else {
    const s = seal(fullAuthorizationFile, record, 'FULL door authorization (Assignment 4; the user)');

    console.log(`sealed ${rel(fullAuthorizationFile)} sha256 ${s}`);
  }
}
