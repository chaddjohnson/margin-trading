// N/emergency — the user-selected capital-protection derivative of N/original (2026-12-03, configuration A of the
// D1·GDX emergency-protection study: E-T0975-AND-n01-r0100). It is N/original EXACTLY (identity rc1-f1a8b57cb02455c3,
// read from the pinned Assignment 3 frozen selection through src/vg-l0-risk-metrics/subjects.ts; Growth·VGT
// 134e40dc8739b464; Growth·GDX disabled; the L0 pool, D1 first, GDX before VGT; every incumbent parameter) plus ONE
// overlay on D1·GDX: a 9.75 % liquidation-equivalent principal-loss emergency stop whose execution — funded or virtual
// only — restricts new D1·GDX entries until one completed session without a strictly new low AND a close ≥ 1.00 % above
// the episode low.
//
// Status (never to be dropped from a display of it): USER-SELECTED CAPITAL PROTECTION. It is not statistically qualified,
// not deployment-qualified and not prospectively proven; its historical evidence is two funded emergency exits (one
// adverse, July 2026; one favourable, November 2026, which motivated the study). N/original remains the immutable
// reference and is unchanged. No order is ever placed by this code.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { rowById } from '../d1-gdx-emergency-protection/policy.ts';
import { gId } from '../vg-d1-growth-joint/space.ts';
import { cfgId } from '../vg-l0-full-joint/space.ts';
import { type AuditSubject, auditSubjects } from '../vg-l0-risk-metrics/subjects.ts';
import type { OverlaySubject } from './engine.ts';
import {
  type EmergencyOverlay,
  OVERLAY_BOOK,
  OVERLAY_KIND,
  OVERLAY_VERSION,
  STUDY,
  canonicalOverlay,
  overlaidId,
  studyRowOf
} from './overlay.ts';

const repoRoot = path.resolve(import.meta.dirname, '../..');

export const N_EMERGENCY = {
  key: 'N/emergency',
  catalogId: 'n-emergency',
  name: 'N/emergency',
  base: {
    key: 'N/original',
    id: 'rc1-f1a8b57cb02455c3',
    label: 'C24/informed/GD.VB/R2#1 profit',
    catalogId: 'n-original'
  },
  growthVgt: '134e40dc8739b464',
  studyRow: 'E-T0975-AND-n01-r0100',
  adopted: '2026-12-03',
  status:
    'USER-SELECTED CAPITAL PROTECTION (configuration A, adopted by the user 2026-12-03) — not statistically qualified, not deployment-qualified, not prospectively proven; N/original remains the immutable reference',
  provenance:
    'N/original (Assignment 3 Track N C24/informed/GD.VB/R2#1 profit, rc1-f1a8b57cb02455c3) + the D1·GDX emergency overlay E-T0975-AND-n01-r0100 of research/d1-gdx-emergency-protection (non-official CPU diagnostic, standard 5.0.0); chosen by the user for capital protection, not by any selection rule'
} as const;

export const nEmergencyOverlay = (): EmergencyOverlay => {
  const row = rowById(N_EMERGENCY.studyRow);

  if (!row.policy) throw new Error(`${N_EMERGENCY.studyRow} has no policy`);
  return canonicalOverlay({ kind: OVERLAY_KIND, version: OVERLAY_VERSION, book: OVERLAY_BOOK, policy: row.policy });
};

export interface RegisteredOverlayPortfolio {
  key: string;
  id: string; // the configuration identity: gep1-… (base identity + canonical overlay)
  label: string;
  provenance: string;
  status: string;
  base: AuditSubject;
  overlay: EmergencyOverlay;
  subject: OverlaySubject;
  studyRow: ReturnType<typeof studyRowOf>;
}

// N/emergency, rebuilt from the pinned sealed records on every call and checked field by field (fail closed).
export const nEmergency = (): RegisteredOverlayPortfolio => {
  const base = auditSubjects().find((s) => s.key === N_EMERGENCY.base.key);

  if (!base || !base.cfg) throw new Error('N/emergency: N/original is not among the sealed audit subjects');
  if (base.label !== N_EMERGENCY.base.label)
    throw new Error(`N/emergency: the base label ${base.label} ≠ ${N_EMERGENCY.base.label}`);
  if (cfgId(base.cfg) !== N_EMERGENCY.base.id)
    throw new Error(`N/emergency: the base identity ${cfgId(base.cfg)} ≠ ${N_EMERGENCY.base.id}`);
  if (gId(base.subject.quad.g.VGT) !== N_EMERGENCY.growthVgt)
    throw new Error(`N/emergency: Growth·VGT ${gId(base.subject.quad.g.VGT)} ≠ ${N_EMERGENCY.growthVgt}`);

  const overlay = nEmergencyOverlay();
  const studyRow = studyRowOf(overlay);

  if (studyRow.logicalId !== N_EMERGENCY.studyRow)
    throw new Error(`N/emergency: the overlay is ${studyRow.logicalId}, not ${N_EMERGENCY.studyRow}`);
  return {
    key: N_EMERGENCY.key,
    id: overlaidId(N_EMERGENCY.base.id, overlay),
    label: `${N_EMERGENCY.name} = N/original + D1·GDX emergency overlay ${N_EMERGENCY.studyRow}`,
    provenance: N_EMERGENCY.provenance,
    status: N_EMERGENCY.status,
    base,
    overlay,
    subject: { base: base.subject, overlay },
    studyRow
  };
};

// The registry of overlaid portfolios (one entry; adding another needs the user's decision).
export const overlayPortfolios = (): RegisteredOverlayPortfolio[] => [nEmergency()];

// ----- the sealed study figures of the selected row (read, hash-checked, never typed) -----

const sha256 = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

// Each file is pinned by the sha256 a sealed study record lists for it (validation record, development freeze, final
// manifest); the records themselves are pinned by their seals.
export const STUDY_TABLES = {
  development: {
    file: `${STUDY.dir}/results/development/catalog-DEV.csv`,
    sha256: '77d8dfd311ff0889978ce8eaaa4213c0d42df79990d21c6931104b1d44dedb57',
    sealedBy: 'results/freeze/development-freeze.json outputs.catalog'
  },
  validation: {
    file: `${STUDY.dir}/results/validation/catalog-VAL.csv`,
    sha256: 'ea50b0248ed4abef9fcc6f89305802f81a89871f73350b66d54fd38f8056ee71',
    sealedBy: 'results/validation/validation-record.json outputs.catalog'
  },
  final: {
    file: `${STUDY.dir}/results/final/all-configurations.csv`,
    sha256: '4fc9237005cdffa3387ec1342934be95145f658f7a848e6098c7768d05a12f39',
    sealedBy: 'results/final/MANIFEST.json outputs.allConfigurationsCsv'
  }
} as const;

// A minimal RFC 4180 reader (quoted fields with commas and doubled quotes).
const parseCsv = (text: string): Record<string, string>[] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;

    if (q) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  const [head, ...body] = rows;

  return body.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ''])));
};

export const studyRowFigures = (id: string = N_EMERGENCY.studyRow) => {
  const read = (t: (typeof STUDY_TABLES)[keyof typeof STUDY_TABLES]) => {
    const b = fs.readFileSync(path.join(repoRoot, t.file));

    if (sha256(b) !== t.sha256) throw new Error(`${t.file}: sha256 differs from its seal (${t.sealedBy})`);

    const row = parseCsv(b.toString('utf8')).find((r) => r.id === id);

    if (!row) throw new Error(`${t.file}: no row ${id}`);
    return row;
  };

  return {
    development: read(STUDY_TABLES.development),
    validation: read(STUDY_TABLES.validation),
    final: read(STUDY_TABLES.final)
  };
};
