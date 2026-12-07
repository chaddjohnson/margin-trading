// MSD1-A04C candidate bank: A01's SEALED cutoff-specific records, read-only (never rerun, never re-sealed).
//   - roleHolders(cut, sym): A01's then-selected role holders at the cutoff (selection record `roles`): population D's
//     robust-profit (= the fold primary), actual-profit, balanced, lower-drawdown, and population D-A's robust-profit (= the
//     plain-D1 primary, family A without the decline gate), each with its sealed cfg (the selection record's `subjects`);
//   - qualifiedEvidence(cut, sym): every member of population D at the cutoff (A01 stages.ts symEvidence: the broad then the
//     refine qualification record, the first occurrence of each label), with A01's sealed TRAINING evidence (the
//     cutoff's own door only: centre, annual marked nets, envelope, selection family, gates).
// Every figure here was computed on the cutoff's training door by A01's official GPU jobs (standalone, ONE book): never a
// pooled score (brief §4.2) and never a later slice.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { repoRoot, researchDir } from '../multi-security-d1-pool/context.ts';
import * as S from '../multi-security-d1-pool/space.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import { ACTIVE_UNIVERSE, type BankRole, type Cut, DENYLIST } from './context.ts';
import { readSealedAny } from './records.ts';

const resultsDir = path.join(researchDir, 'results');
export const selectionFileA01 = (cut: string, sym: string) => path.join(resultsDir, 'selection', cut, `${sym}.json`);
export const qualificationFileA01 = (cut: string, sym: string, st: 'broad' | 'refine') =>
  path.join(resultsDir, 'qualification', cut, `${sym}-${st}.json`);
export const sliceFileA01 = (cut: string, sym: string) => path.join(resultsDir, 'slices', cut, `${sym}.json`);

const assertActive = (sym: string) => {
  if ((DENYLIST as readonly string[]).includes(sym)) throw new Error(`${sym} is denylisted (A04C brief §0)`);
  if (!(ACTIVE_UNIVERSE as readonly string[]).includes(sym)) throw new Error(`unknown ticker ${sym}`);
};

export interface Holder {
  cut: Cut;
  symbol: string;
  role: BankRole;
  label: string;
  id: string; // A01's rc… / riskId2 identity
  cell: string;
  cfg: Cfg; // canonical (A01's canonicalCfg)
}

interface SelRec {
  cutoff: string;
  symbol: string;
  primaries: Record<string, string | null>;
  diagnostics: Record<string, string | null>;
  roles: Record<string, { roles: Record<string, string> }>;
  subjects: { label: string; id: string; cell: string; cfg: Cfg }[];
  qualification: { file: string; sha256: string }[];
}

const selCache = new Map<string, SelRec>();
export const selectionA01 = (cut: Cut, sym: string): SelRec => {
  assertActive(sym);

  const k = `${cut}|${sym}`;
  let r = selCache.get(k);

  if (!r) {
    r = readSealedAny<SelRec>(selectionFileA01(cut, sym));
    if (r.cutoff !== cut || r.symbol !== sym)
      throw new Error(`${cut} ${sym}: the selection record is ${r.cutoff} ${r.symbol}`);
    selCache.set(k, r);
  }
  return r;
};

const roleLabel = (sel: SelRec, role: BankRole): string | null =>
  role === 'DA-robust-profit' ? (sel.roles['D-A']?.roles['robust-profit'] ?? null) : (sel.roles.D?.roles[role] ?? null);

// the then-selected holder of a role, or null (no holder at the cutoff: the role is unavailable)
export const holderOf = (cut: Cut, sym: string, role: BankRole): Holder | null => {
  const sel = selectionA01(cut, sym);
  const label = roleLabel(sel, role);

  if (!label) return null;
  if (role === 'robust-profit' && sel.primaries.D !== label)
    throw new Error(`${cut} ${sym}: robust-profit ≠ the D primary`);
  if (role === 'DA-robust-profit' && sel.primaries['D-A'] !== label)
    throw new Error(`${cut} ${sym}: D-A robust-profit ≠ the D-A primary`);

  const s = sel.subjects.find((x) => x.label === label);

  if (!s) throw new Error(`${cut} ${sym} ${role}: ${label} is not a sealed selection subject`);
  return { cut, symbol: sym, role, label, id: s.id, cell: s.cell, cfg: S.canonicalCfg(s.cfg) };
};

// ----- the qualified population D (S3's bank) -----
export interface Ev {
  symbol: string;
  label: string;
  id: string;
  cell: string;
  activeInputs: number;
  qualified: boolean;
  cfg: Cfg;
  centre: {
    net: number;
    dd: number;
    lots: number;
    years: Record<string, number>;
    topEpisodeShare: number;
    episodes: number;
    signature: string;
    sessionsHeld: number;
    sessions: number;
  };
  select: { robust: number; p10: number; p90Dd: number };
  envelope: { centre: { bankedDdLiquidation: number; principalLossLiquidation: number } };
  risk: { openShare: number | null; occupancy: number };
}

const evCache = new Map<string, Ev[]>();

export const qualificationFilesA01 = (cut: Cut, sym: string) =>
  (['broad', 'refine'] as const).map((st) => qualificationFileA01(cut, sym, st)).filter((f) => fs.existsSync(f));

// A01 stages.ts symEvidence (the broad then the refine record; the first occurrence of each label); the files must be
// exactly those the sealed selection record lists (sha256)
export const evidenceA01 = (cut: Cut, sym: string): Ev[] => {
  assertActive(sym);

  const k = `${cut}|${sym}`;
  const hit = evCache.get(k);

  if (hit) return hit;

  const sel = selectionA01(cut, sym);
  const files = qualificationFilesA01(cut, sym);

  if (files.length !== sel.qualification.length)
    throw new Error(`${cut} ${sym}: qualification files ≠ the selection's list`);
  for (const q of sel.qualification) {
    const f = path.join(repoRoot, q.file);
    const sha = createHash('sha256').update(fs.readFileSync(f)).digest('hex');

    if (sha !== q.sha256) throw new Error(`${q.file}: sha256 ${sha} ≠ the selection record's ${q.sha256}`);
  }

  const out: Ev[] = [];
  const seen = new Set<string>();

  for (const f of files)
    for (const e of readSealedAny<{ evidence: Ev[] }>(f).evidence)
      if (!seen.has(e.label)) {
        seen.add(e.label);
        out.push({
          symbol: sym,
          label: e.label,
          id: e.id,
          cell: e.cell,
          activeInputs: e.activeInputs,
          qualified: e.qualified,
          cfg: e.cfg,
          centre: {
            net: e.centre.net,
            dd: e.centre.dd,
            lots: e.centre.lots,
            years: e.centre.years,
            topEpisodeShare: e.centre.topEpisodeShare,
            episodes: e.centre.episodes,
            signature: e.centre.signature,
            sessionsHeld: e.centre.sessionsHeld,
            sessions: e.centre.sessions
          },
          select: { robust: e.select.robust, p10: e.select.p10, p90Dd: e.select.p90Dd },
          envelope: {
            centre: {
              bankedDdLiquidation: e.envelope.centre.bankedDdLiquidation,
              principalLossLiquidation: e.envelope.centre.principalLossLiquidation
            }
          },
          risk: { openShare: e.risk.openShare, occupancy: e.risk.occupancy }
        });
      }
  evCache.set(k, out);
  return out;
};

export const clearBankCaches = () => {
  selCache.clear();
  evCache.clear();
};
