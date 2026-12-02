// The FORMAL VALIDATION interface (PROTOCOL_R2.md §11; FINAL_EVALUATION_PLAN.md §1; R11) — ASSIGNMENT 4 ONLY. Assignment 3
// implements and tests it on synthetic and development-only analogues; it never opens FULL and never creates the FULL
// authorization.
//
// PRECONDITIONS (every one sealed AND committed, checked here and again by the door guard doors.ts):
//   selection/C24.json, FROZEN_CATALOG.json, results/doors/FULL-authorization.json (the user's Assignment 4 authorization,
//   schema below, bound to the catalog's and the C24 selection's sha256), and no sealed validation record (it runs ONCE).
// THE RUN (the slice machinery of slice.ts with the C24 boundary): every catalog member (ablations follow in the final
// evaluation, report-only) as one continuous causal run from 2016-01-04 on FULL with the 2024-12-31 boundary; the
// detailed centre and centre, the frozen stresses, the selection family 2 × 128 regenerated exactly; V1 validation P&L > 0,
// V2 reset validation DD ≤ $35,000, V3 whole-run DD ≤ $35,000 — descriptive, never a re-ranking, a new search or a
// change of the catalog. Sealed results/validation/validation.json.
import fs from 'node:fs';
import path from 'node:path';
import { cutoffSpecs, economics, repoRoot, researchDir } from './context.ts';
import { type Cfg, canonicalCfg, cfgId } from './space.ts';
import { isCommitted, isSealed, readJson, rel, seal, sha256File } from './records.ts';
import { frozenCatalogFile, fullAuthorizationFile, selectionFile, sliceFile } from './doors.ts';
import { activeFreeze } from './freeze.ts';
import { type SliceSubject, slicePlan, sliceRowOf } from './slice.ts';
import { definitionOf, withOfficialJob } from './stages.ts';
import type { SRec } from '../vg-l0-full-joint/evaluate.ts';

export const validationFile = sliceFile('C24');

export interface FullAuthorization {
  kind: 'd1dp-campaign FULL door authorization';
  schema: 1;
  assignment: 4;
  authority: { path: string; sha256: string; by: string };
  catalog: { file: string; sha256: string };
  c24Selection: { file: string; sha256: string };
  once: true;
  t: string;
}

export interface ValidationState {
  sealed: (f: string) => boolean;
  committed: (f: string) => boolean;
  exists: (f: string) => boolean;
  sha256: (f: string) => string;
  read: <T>(f: string) => T;
}
export const fsValidationState: ValidationState = {
  sealed: isSealed,
  committed: isCommitted,
  exists: (f) => fs.existsSync(f),
  sha256: sha256File,
  read: (f) => readJson(f)
};

export const fullAuthorizationErrors = (a: FullAuthorization, st: ValidationState = fsValidationState) => {
  const e: string[] = [];

  if (a.kind !== 'd1dp-campaign FULL door authorization') e.push('kind');
  if (a.schema !== 1) e.push('schema ≠ 1');
  if (a.assignment !== 4) e.push('assignment ≠ 4 (the formal validation is Assignment 4)');
  if (a.once !== true) e.push('once must be true');
  if (
    !a.catalog ||
    a.catalog.file !== rel(frozenCatalogFile) ||
    !st.exists(frozenCatalogFile) ||
    st.sha256(frozenCatalogFile) !== a.catalog.sha256
  )
    e.push('not bound to the frozen catalog');
  if (
    !a.c24Selection ||
    a.c24Selection.file !== rel(selectionFile('C24')) ||
    !st.exists(selectionFile('C24')) ||
    st.sha256(selectionFile('C24')) !== a.c24Selection.sha256
  )
    e.push('not bound to the C24 selection');

  const auth = a.authority ? path.join(repoRoot, a.authority.path) : '';

  if (!a.authority || !st.exists(auth) || st.sha256(auth) !== a.authority.sha256)
    e.push('the authority document is missing or differs');
  return e;
};

// what blocks the validation now (Assignment 3: always at least the missing FULL authorization)
export const validationReadiness = (st: ValidationState = fsValidationState) => {
  const blockers: string[] = [];

  for (const f of [selectionFile('C24'), frozenCatalogFile, fullAuthorizationFile]) {
    if (!st.exists(f)) blockers.push(`${rel(f)} does not exist`);
    else {
      if (!st.sealed(f)) blockers.push(`${rel(f)} is not sealed`);
      if (!st.committed(f)) blockers.push(`${rel(f)} is not committed unchanged`);
    }
  }
  if (st.exists(fullAuthorizationFile))
    blockers.push(
      ...fullAuthorizationErrors(st.read<FullAuthorization>(fullAuthorizationFile), st).map(
        (x) => `FULL authorization: ${x}`
      )
    );
  if (st.exists(validationFile)) blockers.push(`${rel(validationFile)} exists: the validation runs once`);
  return { ready: blockers.length === 0, blockers };
};

// the catalog's members as validation subjects (pure; deterministic order = the catalog's)
export const catalogSubjects = (catalog: {
  members: { id: string; label: string; roles: string[]; cfg: Cfg; origins: { track: string }[] }[];
}): SliceSubject[] =>
  catalog.members.map((m) => {
    const cfg = canonicalCfg(m.cfg);

    if (cfgId(cfg) !== m.id)
      throw new Error(`catalog member ${m.id}: its configuration does not reproduce its identity`);
    return {
      id: m.id,
      label: m.label,
      track: m.origins[0]?.track ?? 'control',
      roles: m.roles,
      kind: m.roles.some((r) => r.startsWith('control')) ? ('control' as const) : ('selected' as const),
      cfg
    };
  });

// the V1–V3 tests of one validation row (pure)
export const validationTests = (row: { sliceNet: number; sliceDd: number; wholeDd: number }) => ({
  V1: row.sliceNet > 0,
  V2: row.sliceDd <= economics.ceiling,
  V3: row.wholeDd <= economics.ceiling
});

export const runValidation = async (resume = false) => {
  const r = validationReadiness();

  if (!r.ready) throw new Error(`the formal validation is not authorized (Assignment 4): ${r.blockers.join('; ')}`);

  const freeze = activeFreeze({ requireRevision2: true });
  const catalog = readJson<Parameters<typeof catalogSubjects>[0]>(frozenCatalogFile);
  const subjects = catalogSubjects(catalog);
  const spec = cutoffSpecs.C24;

  return withOfficialJob({
    // AMENDMENTS.md AM3: the first job of this name, C24-validation, failed before any evaluation (the FULL door pin);
    // its records are kept unchanged and results are never overwritten, so the single validation runs as a new job
    job: 'C24-validation-2',
    resume,
    identity: definitionOf('validation', {
      door: 'FULL',
      slice: spec.slice,
      boundary: spec.end,
      subjects: subjects.map((s) => s.id)
    }),
    door: 'FULL',
    use: 'validation',
    doorPurpose: 'the formal validation of the frozen catalog (once; Assignment 4)',
    maxFresh: subjects.length * 400,
    fullAuthorized: true,
    body: async (lab, ctx) => {
      const dates = ctx.door.dates.filter((d) => d > spec.end);
      const plans = slicePlan(subjects, 'C24', spec, []);
      const recs = await lab.evalMany<SRec>(
        plans.flatMap((p) => p.items),
        'validation'
      );
      let at = 0;
      const rows = plans.map((p) => {
        const mine = recs.slice(at, at + p.items.length);

        at += p.items.length;

        const row = sliceRowOf(p, mine, spec, null);

        return { ...row, validation: validationTests(row) };
      });

      seal(
        validationFile,
        {
          kind: 'd1dp-campaign formal validation (once)',
          door: 'FULL',
          slice: spec.slice,
          sessions: dates.length,
          boundary: spec.end,
          catalog: { file: rel(frozenCatalogFile), sha256: sha256File(frozenCatalogFile) },
          freeze: { revision: freeze.revision, sha256: freeze.sha256 },
          label:
            'validation on previously examined history (2025–2026): not an untouched holdout; no re-ranking, no new search',
          rows,
          requested: plans.reduce((a, p) => a + p.items.length, 0),
          finished: new Date().toISOString()
        },
        'validation'
      );
      return { rows: rows.length };
    }
  });
};

export const validationDir = path.join(researchDir, 'results', 'validation');
