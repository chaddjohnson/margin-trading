// The campaign's OUTCOME JOINS (PROTOCOL.md §10–§11): every join of sealed records — the frozen catalog to its
// qualification evidence, the catalog to the validation / full-run rows, the lot-45 diagnostic rows — goes through the
// generic fail-closed identity join (src/research-outcome/identityJoin.ts) by (arm, id): arm = the member's origin
// ('<track>/<stage>' or 'control'), id = its RC 3 identity (riskId3, which equals RC 2's / Priority 3's identity for a
// configuration without an effective RC 3 control). Never a display or governance label, a position or a fuzzy match.
// Selection reads ONLY the sealed form of the qualification evidence (fold.ts sealedForm: per-lot rows stripped), so this
// module derives everything from fields that survive sealing (the P9-MSFT lesson).
import { type Identity, joinByIdentity } from '../research-outcome/identityJoin.ts';
import type { QEvidence } from './qualify.ts';
import { sEvidenceOf } from './fold.ts';

export interface CatalogMember extends Identity {
  label: string; // governance / display label (report-only)
  roles: string[];
}

export const armOf = (e: Pick<QEvidence, 'track' | 'stage'>) =>
  e.track === 'control' ? 'control' : `${e.track}/${e.stage}`;

export const evidenceRows = (evidence: readonly QEvidence[]) =>
  evidence.map((e) => ({ arm: armOf(e), id: e.id, evidence: e }));

// the frozen catalog ↔ its sealed qualification evidence (every member exactly one row; fail closed)
export const joinCatalogEvidence = (
  catalog: readonly CatalogMember[],
  evidence: readonly QEvidence[],
  what = 'D1DP-C catalog ↔ qualification evidence'
) => {
  const r = joinByIdentity(catalog, evidenceRows(evidence), { what });

  return r.pairs.map((p) => ({ member: p.finalist, evidence: p.row.evidence, s: sEvidenceOf(p.row.evidence) }));
};

// the frozen catalog ↔ later per-member rows (validation, full run, the lot-45 diagnostic): rows carry (arm, id)
export const joinCatalogRows = <R extends Identity>(
  catalog: readonly CatalogMember[],
  rows: readonly R[],
  what: string
) => joinByIdentity(catalog, rows, { what });
