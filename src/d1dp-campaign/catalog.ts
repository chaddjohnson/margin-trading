// The FROZEN CATALOG (PROTOCOL_R2.md §11; FINAL_EVALUATION_PLAN.md §1, §4; R11). No evaluation, no data: it reads the
// sealed, committed C24 selection, the sealed sequential verdict, the fold selections and the C24 qualification records,
// and seals research/d1-downside-protection-campaign/FROZEN_CATALOG.json — before any formal validation (Assignment 4).
//
// MEMBERS (deterministic; every role and provenance kept; only IDENTICAL effective identities (riskId3) deduplicated):
//   C24, per track (T0, T1, T1V, T3–T7 and T7V when it was triggered at C24): the primary (95 % dual retention), the four
//     role holders (actual-profit, robust-profit, balanced, lower-D1-loss), every member of both Pareto sets
//     (conventional; risk) — over the Q1–Q6-qualified members;
//   informed nominees (revision-2 definition, precommitted): per track, the primary and the four role holders computed with
//     the same rules over the track's C24 INFORMED-lane members only (labelled informed; no chronological test);
//   fold primaries: every track's primary (and T0's primary) at C19, C21 and C23;
//   controls: N/original (rc1-f1a8b57cb02455c3), New L0 literal (a2e385640ca61012, its own Growth), the C24 T0 reference
//     (final and pre-trigger) and every fold's T0 reference.
// Each member: its exact executable configuration (the canonical Cfg: both D1 vectors, the RC 1/2/3 controls, Growth·VGT),
// its readable effective parameters, identity, roles, origin (cutoff, track, stratum, stage, lane, pick, replicate),
// informed flag, its sealed qualification evidence summary (gates Q1–Q6, the statistics Q7 and the rules use), and the
// provenance of the records it came from. Every member stays in the catalog and is reported later, whatever its result.
// ABLATIONS (report-only, FINAL_EVALUATION_PLAN.md §4): for every member with at least one RC 3 / T1V mechanism, each
// new mechanism OFF on each book where it is ON (A1 or T1V, A3, the restriction), and all new mechanisms OFF (the member's
// T0-equivalent), every other parameter unchanged; identities by riskId3; an ablation equal to a catalog member is
// labelled so. Never ranked, selected or promoted.
import fs from 'node:fs';
import path from 'node:path';
import { type CutoffKey, cutoffKeys, cutoffSpecs, foldKeys, repoRoot, researchDir } from './context.ts';
import {
  type Cfg,
  canonicalCfg,
  catGene,
  cfgId,
  controlValuesOf,
  decode,
  encode,
  entryDayOf,
  mechPatternOf,
  rc3Of
} from './space.ts';
import { isCommitted, isSealed, readJson, rel, seal, sha256File } from './records.ts';
import { frozenCatalogFile, selectionFile, sequentialFile } from './doors.ts';
import type { QEvidence } from './qualify.ts';
import { type SEvidence, paretoSets, primaryOf, rolesOf } from './select.ts';
import { assertCampaignAuthorized } from './stages.ts';
import { type QPart, newL0Cfg, qualificationFile, sEvidenceOf } from './fold.ts';
import { symbols } from './context.ts';

export const evaluationPlanFile = path.join(repoRoot, 'research/d1-downside-protection/FINAL_EVALUATION_PLAN.md');
export const lot45SchemaFile = path.join(repoRoot, 'research/d1-downside-protection/schemas/lot45-episode.schema.json');

export interface CatalogMember {
  id: string;
  label: string;
  roles: string[];
  origins: {
    cutoff: CutoffKey | 'control';
    track: string;
    stratum: string;
    stage: string;
    lane: string;
    pick: string;
    replicate: number;
    informed: boolean;
  }[];
  cfg: Cfg;
  parameters: ReturnType<typeof parametersOf>;
  evidence: { cutoff: CutoffKey; source: string; sha256: string; s: SEvidence; gates: unknown } | null;
}

// the member's readable effective parameters (from the canonical configuration)
export const parametersOf = (cfg: Cfg) => ({
  cell: cfg.cell,
  mechanisms: mechPatternOf(cfg),
  d1: cfg.d1,
  controls: Object.fromEntries(
    symbols.map((s) => [s, { values: controlValuesOf(cfg, s), stopEntryDay: entryDayOf(cfg, s), rc3: rc3Of(cfg, s) }])
  ),
  rawControls: cfg.controls,
  growthVGT: cfg.g
});

const hasNew = (cfg: Cfg) =>
  symbols.some((s) => {
    const r = rc3Of(cfg, s);

    return r.a1 !== 'off' || r.a3 || r.b;
  });

// the report-only ablation set of one member (pure)
export const ablationsOf = (cfg: Cfg) => {
  if (!hasNew(cfg)) return [];

  const g0 = encode(cfg);
  const out: { which: string; id: string; cfg: Cfg }[] = [];
  const off = (genes: number[], which: string) => {
    const g = [...g0];

    for (const i of genes) g[i] = 0;

    const c = canonicalCfg(decode(g, 'fine', cfg.g));

    out.push({ which, id: cfgId(c), cfg: c });
  };

  for (const s of symbols) {
    const r = rc3Of(cfg, s);

    if (r.a1 !== 'off') off([catGene(s, 'a1')], `${s} ${r.a1 === 'vol' ? 'T1V' : 'A1'} OFF`);
    if (r.a3) off([catGene(s, 'a3')], `${s} A3 OFF`);
    if (r.b) off([catGene(s, 'b')], `${s} restriction OFF`);
  }
  off(
    symbols.flatMap((s) => [catGene(s, 'a1'), catGene(s, 'a3'), catGene(s, 'b')]),
    'all new mechanisms OFF (T0-equivalent)'
  );
  return out;
};

interface SelectionRecord {
  cutoff: CutoffKey;
  qualification: { file: string; sha256: string }[];
  t0Reference: SEvidence | null;
  t0ReferencePreTrigger: SEvidence | null;
  t0: { primary: { primary: SEvidence | null }; roles: Record<string, SEvidence | null> };
  tracks: Record<
    string,
    {
      primary: { primary: SEvidence | null };
      roles: Record<string, SEvidence | null>;
      pareto: { conventional: string[]; risk: string[] };
    }
  >;
  trigger: { run: boolean; reason: string };
  subjects: { id: string; label: string; roles: string[] }[];
}

// the catalog's membership from the sealed records (pure over its inputs)
export const catalogOf = (
  c24: SelectionRecord,
  folds: readonly SelectionRecord[],
  evidence: (c: CutoffKey) => { file: string; sha256: string; rows: QEvidence[] }[]
) => {
  const members = new Map<string, CatalogMember>();
  const evByCut = new Map<CutoffKey, Map<string, { e: QEvidence; file: string; sha256: string }>>();
  const evOf = (c: CutoffKey) => {
    let m = evByCut.get(c);

    if (!m) {
      m = new Map();
      for (const f of evidence(c))
        for (const e of f.rows)
          if (!m.has(e.id) || e.track !== 'control') m.set(e.id, { e, file: f.file, sha256: f.sha256 });
      evByCut.set(c, m);
    }
    return m;
  };
  const add = (c: CutoffKey, id: string | null | undefined, role: string) => {
    if (!id) return;

    const x = evOf(c).get(id);

    if (!x) throw new Error(`catalog: ${c} member ${id} (${role}) has no sealed qualification evidence`);

    const origin = {
      cutoff: x.e.track === 'control' ? ('control' as const) : c,
      track: x.e.track,
      stratum: x.e.stratum,
      stage: x.e.stage,
      lane: x.e.lane,
      pick: x.e.pick,
      replicate: x.e.replicate,
      informed: x.e.stage === 'informed'
    };
    const m = members.get(id);

    if (m) {
      if (!m.roles.includes(role)) m.roles.push(role);
      if (!m.origins.some((o) => JSON.stringify(o) === JSON.stringify(origin))) m.origins.push(origin);
      return;
    }

    const cfg = canonicalCfg(x.e.cfg);

    if (cfgId(cfg) !== id) throw new Error(`catalog: ${id}'s configuration does not reproduce its identity`);
    members.set(id, {
      id,
      label: x.e.label,
      roles: [role],
      origins: [origin],
      cfg,
      parameters: parametersOf(cfg),
      evidence: { cutoff: c, source: x.file, sha256: x.sha256, s: sEvidenceOf(x.e), gates: x.e.p0 }
    });
  };

  // C24: primaries, roles, Pareto members per track (T0 included)
  const c24ev = [...evOf('C24').values()].map((x) => x.e).filter((e) => e.track !== 'control');
  const ref = c24.t0Reference;
  const nOrig = sEvidenceOf([...evOf('C24').values()].find((x) => x.e.pick === 'N/original')!.e);
  const trackList = [...new Set(c24ev.map((e) => e.track))].sort();

  for (const t of trackList) {
    const mine = c24ev.filter((e) => e.track === t).map(sEvidenceOf);
    const prim = t === 'T0' ? c24.t0.primary.primary : (c24.tracks[t]?.primary.primary ?? null);
    const roles = t === 'T0' ? c24.t0.roles : (c24.tracks[t]?.roles ?? {});

    add('C24', prim?.id, `C24 primary ${t}`);
    for (const [r, e] of Object.entries(roles)) add('C24', e?.id, `C24 role ${t}/${r}`);

    const par = paretoSets(mine);

    for (const id of par.conventional) add('C24', id, `C24 Pareto (conventional) ${t}`);
    for (const id of par.risk) add('C24', id, `C24 Pareto (risk) ${t}`);

    // informed nominees: the same rules over the track's C24 informed-lane members only
    const inf = c24ev.filter((e) => e.track === t && e.stage === 'informed').map(sEvidenceOf);

    if (inf.length) {
      add('C24', primaryOf(inf, ref, nOrig).primary?.id, `informed nominee ${t}/primary`);
      for (const [r, e] of Object.entries(rolesOf(inf, ref))) add('C24', e?.id, `informed nominee ${t}/${r}`);
    }
  }

  // fold primaries and fold T0 references
  for (const f of folds) {
    for (const [t, sel] of Object.entries(f.tracks))
      add(f.cutoff, sel.primary.primary?.id, `fold primary ${f.cutoff} ${t}`);
    add(f.cutoff, f.t0.primary.primary?.id, `fold primary ${f.cutoff} T0`);
    add(f.cutoff, f.t0Reference?.id, `fold T0 reference ${f.cutoff}`);
  }

  // controls
  add('C24', ref?.id, 'control: C24 T0 reference (final)');
  add('C24', c24.t0ReferencePreTrigger?.id, 'control: C24 T0 reference (pre-trigger)');
  add('C24', nOrig.id, 'control: N/original');

  const nl0 = [...evOf('C24').values()].find((x) => x.e.pick === 'New L0');

  add('C24', nl0?.e.id ?? cfgId(newL0Cfg()), 'control: New L0 literal (its own Growth)');

  const list = [...members.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const ids = new Set(list.map((m) => m.id));
  const ablations = list.flatMap((m) =>
    ablationsOf(m.cfg).map((a) => ({
      of: m.id,
      which: a.which,
      id: a.id,
      cfg: a.cfg,
      equalsCatalogMember: ids.has(a.id) ? a.id : null
    }))
  );

  return { members: list, ablations };
};

export const runCatalog = () => {
  const g = assertCampaignAuthorized('catalog');

  if (fs.existsSync(frozenCatalogFile)) throw new Error(`${rel(frozenCatalogFile)} exists: the catalog is frozen once`);

  const need = [...cutoffKeys.map((c) => selectionFile(c)), sequentialFile];

  for (const f of need) {
    if (!isSealed(f)) throw new Error(`catalog: ${rel(f)} is not sealed`);
    if (!isCommitted(f)) throw new Error(`catalog: ${rel(f)} is not committed unchanged`);
  }

  const sel = (c: CutoffKey) => readJson<SelectionRecord>(selectionFile(c));
  const evidence = (c: CutoffKey) =>
    sel(c).qualification.map((q) => {
      const f = path.join(repoRoot, q.file);

      if (sha256File(f) !== q.sha256) throw new Error(`${q.file} differs from the ${c} selection's hash`);
      return { file: q.file, sha256: q.sha256, rows: readJson<{ evidence: QEvidence[] }>(f).evidence };
    });
  const cat = catalogOf(sel('C24'), foldKeys.map(sel), evidence);
  const accept = path.join(repoRoot, 'config/gpu-backend/acceptance.json');
  const acceptance = readJson<{ binary: { sha256: string }; compat: { digest: string }; study: string }>(accept);
  const record = {
    kind: 'd1dp-campaign FROZEN CATALOG (before any formal validation)',
    protocol: 'D1DP-C revision 2 (PROTOCOL_R2.md §11)',
    frozenAt: new Date().toISOString(),
    freeze: { revision: g.freeze.revision, sha256: g.freeze.sha256 },
    head: g.head,
    codeDigest: g.freeze.codeDigest,
    engine: {
      acceptance: {
        file: 'config/gpu-backend/acceptance.json',
        sha256: sha256File(accept),
        study: acceptance.study,
        binary: acceptance.binary.sha256,
        compat: acceptance.compat.digest
      },
      evaluator:
        'the accepted GPU evaluator through openOfficialGpuSession → GpuPool → EvalLab; the TypeScript engine is the authoritative reference'
    },
    data: {
      developmentDoor: 'D24 (2016-01-04 → 2024-12-31; Priority 3 verified byte prefix)',
      dataPins: readJson<{ dataPins: unknown }>(path.join(researchDir, 'STANDARD_ADOPTION.json')).dataPins
    },
    records: {
      selections: cutoffKeys.map((c) => ({
        cutoff: c,
        file: rel(selectionFile(c)),
        sha256: sha256File(selectionFile(c))
      })),
      sequential: { file: rel(sequentialFile), sha256: sha256File(sequentialFile) }
    },
    applicability:
      'every member is a pooled N/original-architecture portfolio configuration (D1·GDX, D1·VGT, fixed Growth·VGT 134e40dc8739b464; New L0 literal with its own Growth) evaluated pooled; per-book standalone runs (the enabled mask) are report-only',
    membership:
      'C24 per track: primary, the four role holders, both Pareto sets; informed nominees (the same rules over each track’s C24 informed members); fold primaries (C19/C21/C23, every track and T0); controls: N/original, New L0 literal, the C24 T0 reference (final, pre-trigger), each fold’s T0 reference; identical identities deduplicated with every role kept',
    members: cat.members,
    ablations: {
      rule: 'FINAL_EVALUATION_PLAN.md §4 (report-only; never ranked, selected or promoted)',
      rows: cat.ablations
    },
    evaluationPlan: {
      plan: { file: rel(evaluationPlanFile), sha256: sha256File(evaluationPlanFile) },
      lot45Schema: { file: rel(lot45SchemaFile), sha256: sha256File(lot45SchemaFile) },
      validation: {
        door: 'FULL',
        slice: cutoffSpecs.C24.slice,
        boundary: cutoffSpecs.C24.end,
        once: true,
        subjects: 'every catalog member (the ablations follow in the final evaluation, report-only)',
        evaluations:
          'per member: the detailed centre and the centre with the 2024-12-31 boundary, the frozen stresses, the selection family 2 × 128 regenerated exactly — with the risk envelope and the per-book D1 risk outputs',
        tests:
          'V1 validation P&L > 0; V2 reset validation DD ≤ $35,000; V3 whole-run DD ≤ $35,000 (descriptive; no re-ranking, no new search)',
        authorization:
          'results/doors/FULL-authorization.json — Assignment 4 only (the user’s separate authorization); never created in Assignment 3',
        label:
          'validation on previously examined history (2025–2026 examined by many studies): not an untouched holdout'
      },
      postValidation:
        'FINAL_EVALUATION_PLAN.md §1–§3: one pinned vintage, continuous full runs of every member, ablation and control, per-period attribution; the lot-45 episode diagnostic report-only (previously examined manual post-validation evaluation; never a target or selector)'
    },
    counts: {
      members: cat.members.length,
      ablations: cat.ablations.length,
      informedNominees: cat.members.filter((m) => m.roles.some((r) => r.startsWith('informed nominee'))).length
    }
  };

  seal(frozenCatalogFile, record, 'frozen catalog');
  return record.counts;
};

export type QPartRef = QPart;
export const catalogQualificationFile = qualificationFile;
