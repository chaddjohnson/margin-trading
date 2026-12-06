// MSD1-A04B reference population (PROTOCOL.md §4; brief §3.4): frozen configuration identities taken from the SEALED A03
// selection and the SEALED A04 job records — never a new optimization, never chosen on an A04B outcome. Every subject is
// one (starting row, arm) of A04's population (src/multi-security-d1-pool-a04/population.ts) with its canonical identity;
// the fold subjects are A03's topology-level fold-primary chains (the then-selected A01 fold primaries, A03 S5-CH).
// Nothing here opens a door or evaluates.
import { createHash } from 'node:crypto';
import type { PoolCandidate } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { foldPrimary, poolCandidateOf, poolOf, pools } from '../multi-security-d1-pool-a03/candidates.ts';
import { folds } from '../multi-security-d1-pool-a03/context.ts';
import { jobNameOf as a03JobNameOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { recordFile as a03RecordFile } from '../multi-security-d1-pool-a03/stages.ts';
import { readSealedA03 } from '../multi-security-d1-pool-a03/records.ts';
import { candidateId } from '../d1-pools/config.ts';
import {
  type Arm,
  type StartRow,
  armsOf,
  referenceRows,
  sealedSelection,
  startRows
} from '../multi-security-d1-pool-a04/population.ts';
import { COPX_FREE_REFERENCES, NAMED_REFERENCES } from '../multi-security-d1-pool-a04/context.ts';
import { jobMap } from '../multi-security-d1-pool-a04/plan.ts';
import { recordFile as a04RecordFile } from '../multi-security-d1-pool-a04/stages.ts';
import { readSealedA04 } from '../multi-security-d1-pool-a04/records.ts';
import { admitSymbols } from './doors.ts';

export type Group =
  | 'G1-copx-one-book'
  | 'G2-named-strongest'
  | 'G3-shortlist'
  | 'G4-copx-free'
  | 'G5-other-one-book'
  | 'G6-copx-high-turnover'
  | 'G7-vgt-capital-release'
  | 'G8-stratified';

export interface Subject {
  sid: string; // "<row>@<arm>"
  row: string;
  arm: string;
  pool: string;
  symbols: string[];
  copx: boolean;
  size: number;
  groups: Group[];
  labels: string[]; // provenance labels (post-selection bias, A04 rule, …)
  candidate: PoolCandidate;
  id: string;
  a04: { stage: 'S1' | 'S1-REF'; job: string; centreNet: number; detailHash: string; qualified: boolean | null; selectRobust: number | null; instrumented: boolean };
}

interface SealedArm {
  arm: string;
  kind: string;
  id: string;
  instrumented: boolean;
  figures: { error?: string; detailHash?: string; centre?: { net: number } };
  evidence: { select?: { robust: number }; qualified?: boolean } | null;
}
interface SealedRow {
  row: string;
  id: string;
  arms: SealedArm[];
}

// the frozen parameters of the population (PROTOCOL.md §4)
export const VGT_RELEASE_DAYS = 15; // A04 REPORT §5: the VGT single-cap N with the highest median Δ centre net (+$23,887)
export const COPX_SHORT_DAYS = 5; // A04 REPORT §3/§10: the shortest grid cap (9,931 funded COPX cap exits under common:5)
export const STRATIFIED_PER_CELL = 2; // per pool size 2–5 and per COPX / COPX-free: the first 2 by sha256 rank
export const STRATIFIED_SALT = 'MSD1-A04B|stratified|';

let jobsCache: ReturnType<typeof jobMap>['jobs'] | null = null;
const a04Jobs = () => (jobsCache ??= jobMap().jobs);
const sealedRowsCache = new Map<string, SealedRow[]>();
const sealedRowsOf = (stage: 'S1' | 'S1-REF', key: string) => {
  const k = `${stage}|${key}`;
  let v = sealedRowsCache.get(k);

  if (!v) {
    const j = a04Jobs().find((x) => x.stage === stage && x.key === key);

    if (!j) throw new Error(`A04 has no ${stage} job for ${key}`);
    v = readSealedA04<{ rows: SealedRow[] }>(a04RecordFile(stage, j.job)).rows;
    sealedRowsCache.set(k, v);
  }
  return v;
};

const a04JobOf = (stage: 'S1' | 'S1-REF', key: string) => a04Jobs().find((x) => x.stage === stage && x.key === key)!.job;

const sealedArmOf = (r: StartRow, arm: string): { stage: 'S1' | 'S1-REF'; job: string; a: SealedArm } => {
  const stage = r.role === 'reference' ? 'S1-REF' : 'S1';
  const rows = sealedRowsOf(stage, r.pool);
  const sr = rows.find((x) => x.row === r.row);

  if (!sr || sr.id !== r.id) throw new Error(`${r.row}: no sealed A04 row`);

  const a = sr.arms.find((x) => x.arm === arm);

  if (!a) throw new Error(`${r.row}: no sealed A04 arm ${arm}`);
  if (a.figures.error) throw new Error(`${r.row} ${arm}: the sealed arm failed (${a.figures.error})`);
  return { stage, job: a04JobOf(stage, r.pool), a };
};

// the A04 best capped arm of a row (frozen rule): among the CAPPED (common or single), INSTRUMENTED arms that QUALIFY
// (Q1–Q6, sealed), the highest selection robust; ties → the higher centre net, then the canonical identity. None → null.
export const bestCappedArm = (r: StartRow): string | null => {
  const stage = r.role === 'reference' ? 'S1-REF' : 'S1';
  const sr = sealedRowsOf(stage, r.pool).find((x) => x.row === r.row)!;
  const q = sr.arms.filter((a) => a.kind !== 'off' && !a.figures.error && a.instrumented && a.evidence?.qualified === true);

  q.sort(
    (a, b) =>
      b.evidence!.select!.robust - a.evidence!.select!.robust ||
      b.figures.centre!.net - a.figures.centre!.net ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  return q[0]?.arm ?? null;
};

const rank = (pool: string) => createHash('sha256').update(STRATIFIED_SALT + pool).digest('hex');

export const stratifiedPools = (exclude: ReadonlySet<string>) => {
  const out: string[] = [];

  for (const size of [2, 3, 4, 5])
    for (const copx of [true, false]) {
      const cell = pools()
        .filter((p) => p.size === size && p.symbols.includes('COPX') === copx && !exclude.has(p.key))
        .map((p) => p.key)
        .sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));

      out.push(...cell.slice(0, STRATIFIED_PER_CELL));
    }
  return out;
};

const armsCache = new Map<string, Arm[]>();
const armsCached = (r: StartRow) => {
  let v = armsCache.get(r.row);

  if (!v) armsCache.set(r.row, (v = armsOf(r)));
  return v;
};

export const referenceSubjects = (): Subject[] => {
  const rows = startRows();
  const refs = referenceRows();
  const sel = sealedSelection();
  const rowOf = (label: string) => {
    const r = rows.find((x) => x.row === label) ?? refs.find((x) => x.row === label);

    if (!r) throw new Error(`no starting row ${label}`);
    return r;
  };
  const out = new Map<string, Subject>();
  const add = (label: string, arm: string, group: Group, ...labels: string[]) => {
    const r = rowOf(label);
    const a: Arm | undefined = armsCached(r).find((x) => x.arm === arm);

    if (!a) throw new Error(`${label}: no arm ${arm}`);

    const symbols = r.members.map((m) => m.symbol);

    admitSymbols(symbols);

    const sid = `${r.row}@${arm}`;
    const ex = out.get(sid);

    if (ex) {
      if (!ex.groups.includes(group)) ex.groups.push(group);
      for (const l of labels) if (!ex.labels.includes(l)) ex.labels.push(l);
      return;
    }

    const s = sealedArmOf(r, arm);

    if (s.a.id !== a.id) throw new Error(`${sid}: identity ${a.id} ≠ sealed ${s.a.id}`);
    out.set(sid, {
      sid,
      row: r.row,
      arm,
      pool: r.pool,
      symbols,
      copx: symbols.includes('COPX'),
      size: symbols.length,
      groups: [group],
      labels: [...labels],
      candidate: a.candidate,
      id: a.id,
      a04: {
        stage: s.stage,
        job: s.job,
        centreNet: s.a.figures.centre!.net,
        detailHash: s.a.figures.detailHash!,
        qualified: s.a.instrumented ? (s.a.evidence?.qualified ?? null) : null,
        selectRobust: s.a.instrumented ? (s.a.evidence?.select?.robust ?? null) : null,
        instrumented: s.a.instrumented
      }
    });
  };
  const withBest = (label: string, group: Group) => {
    add(label, 'OFF', group, 'A03 selected configuration (uncapped)');

    const best = bestCappedArm(rowOf(label));

    if (best) add(label, best, group, 'A04 best capped arm (frozen rule; post-selection bias: best of up to 70 arms on one path)');
    return best;
  };

  // G1: COPX one-book references (A01 frozen candidates P, A1, A2)
  for (const role of ['P', 'A1', 'A2']) add(`COPX|reference:${role}`, 'OFF', 'G1-copx-one-book');
  // G2: the strongest A03 pool and its A04 matched COPX 45-day cap reference, with OFF
  add('COPX+DE+GDX+ITB|selected', 'OFF', 'G2-named-strongest', 'A03 strongest overall');
  add('COPX+DE+GDX+ITB|selected', 'single:D1:COPX:45', 'G2-named-strongest', 'A04 matched cap reference (COPX 45 days)');
  // G3: the 12 A03 shortlisted pools (selected configuration) and each one's A04 best capped arm
  for (const p of sel.shortlist) withBest(`${p}|selected`, 'G3-shortlist');
  // G4: the 12 predeclared COPX-free reference pools (sealed qualified configuration) and each one's A04 best capped arm
  for (const p of COPX_FREE_REFERENCES) withBest(`${p}|selected`, 'G4-copx-free');
  // G5: one-book references of the six other symbols
  for (const sym of ['DE', 'DIS', 'GDX', 'ITB', 'IYT', 'VGT'])
    for (const role of ['P', 'A1', 'A2']) add(`${sym}|reference:${role}`, 'OFF', 'G5-other-one-book');
  // G6: COPX short-cap high-turnover references on the named strongest row
  add('COPX+DE+GDX+ITB|selected', `single:D1:COPX:${COPX_SHORT_DAYS}`, 'G6-copx-high-turnover');
  add('COPX+DE+GDX+ITB|selected', `common:${COPX_SHORT_DAYS}`, 'G6-copx-high-turnover');
  // G7: the VGT single-cap capital-release references (fixed N): the named GDX+VGT rows and every shortlisted / COPX-free
  // reference VGT pool's selected row
  for (const label of ['GDX+VGT|primary', 'GDX+VGT|selected'])
    add(label, `single:D1:VGT:${VGT_RELEASE_DAYS}`, 'G7-vgt-capital-release');
  for (const p of [...sel.shortlist, ...COPX_FREE_REFERENCES].filter((x) => x.split('+').includes('VGT')))
    add(`${p}|selected`, `single:D1:VGT:${VGT_RELEASE_DAYS}`, 'G7-vgt-capital-release');
  // G8: the stratified sample (primary-only rows, OFF), pools outside the named/shortlist/COPX-free sets
  const exclude = new Set<string>([...NAMED_REFERENCES, ...sel.shortlist, ...COPX_FREE_REFERENCES]);

  for (const p of stratifiedPools(exclude)) add(`${p}|primary`, 'OFF', 'G8-stratified', 'primary-only configuration (qualified or not)');

  return [...out.values()];
};

// ----- the representative stress subset (PROTOCOL.md §6.3; fixed before outcomes) -----
// COPX: the COPX one-book primary and each A03 category's rank-1 shortlisted pool (selected configuration, OFF);
// COPX-free: the A04 best COPX-free capped pool's row, DE+GDX, DE+DIS+ITB (selected, OFF) and the GDX one-book primary.
export const STRESS_SUBJECTS = [
  'COPX|reference:P@OFF',
  'COPX+DE+ITB|selected@OFF',
  'COPX+ITB+IYT+VGT|selected@OFF',
  'COPX+DE+GDX+ITB|selected@OFF',
  'COPX+DE+GDX+VGT|selected@OFF',
  'DE+GDX+ITB+VGT|selected@OFF',
  'DE+GDX|selected@OFF',
  'DE+DIS+ITB|selected@OFF',
  'GDX|reference:P@OFF'
] as const;

// ----- the fold subjects: A03's topology-level fold-primary chains (then-selected roles, pinned slices) -----

export interface FoldSubject {
  fid: string; // "<pool>@<cut>"
  pool: string;
  symbols: string[];
  copx: boolean;
  cut: 'C19' | 'C21' | 'C23';
  door: 'D21' | 'D23' | 'D24';
  boundary: string;
  slice: [string, string];
  topology: PoolTopology;
  candidate: PoolCandidate;
  id: string;
  a03: { job: string; sliceNet: number; sliceDd: number; boundaryEquity: number; wholeNet: number; wholeDd: number; wholeLots: number };
}

export const FOLD_POOLS = (): string[] => [...sealedSelection().shortlist, ...COPX_FREE_REFERENCES];

export const foldSubjects = (): FoldSubject[] => {
  const out: FoldSubject[] = [];

  for (const key of FOLD_POOLS()) {
    const p = poolOf(key);

    admitSymbols(p.symbols);
    for (const f of folds) {
      const members = p.symbols.map((s) => ({ symbol: s, cfg: foldPrimary(f.cut, s).cfg }));
      const candidate = poolCandidateOf(p.topology, members);
      const id = candidateId(candidate);
      const job = a03JobNameOf('S5CH', key, f.door, `-${f.cut}`);
      const rec = readSealedA03<{
        row: { id: string; sliceNet: number; sliceDd: number; boundaryEquity: number };
        wholeRun: { net: number; dd: number; lots: number };
      }>(a03RecordFile('S5-CH', job));

      if (rec.row.id !== id) throw new Error(`${key} ${f.cut}: fold identity ${id} ≠ sealed ${rec.row.id}`);
      out.push({
        fid: `${key}@${f.cut}`,
        pool: key,
        symbols: [...p.symbols],
        copx: p.symbols.includes('COPX'),
        cut: f.cut,
        door: f.door,
        boundary: f.boundary,
        slice: f.slice,
        topology: p.topology,
        candidate,
        id,
        a03: {
          job,
          sliceNet: rec.row.sliceNet,
          sliceDd: rec.row.sliceDd,
          boundaryEquity: rec.row.boundaryEquity,
          wholeNet: rec.wholeRun.net,
          wholeDd: rec.wholeRun.dd,
          wholeLots: rec.wholeRun.lots
        }
      });
    }
  }
  return out;
};
