// MSD1-A05A job matrix (preparation/plan/job-matrix.json): read and VALIDATED in full before use (brief §3.1: "Reject
// malformed or incomplete matrices, wrong doors and missing jobs"). The TypeScript core reads only entries it validated;
// the Python runner (tools/multi-security-d1-pool/a05a/runner.py) applies the same rules independently.
import fs from 'node:fs';
import path from 'node:path';
import { ARMS, type Arm, CANON, CUTOFFS, type Cutoff, DOOR_OF, GATE_CHARGE, hexOf, seedOf, wordsOf } from './context.ts';

export const MATRIX_FILE = 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json';
export const SIZES: Record<number, number> = { 1: 11, 2: 12, 3: 11, 4: 9, 5: 17 };

export interface SearchJob {
  job: string;
  kind: 'search';
  cutoff: Cutoff;
  door: string;
  composition: string;
  books: string[];
  size: number;
  arm: Arm;
  requested: { search: number; selection: number; gate: number };
  plannedBound: number;
  seed: { labels: string[]; hex: string };
  selectionSeeds: [string, string];
}
export interface ConfirmJob {
  job: string;
  kind: 'confirmation';
  cutoff: Cutoff;
  door: string;
  composition: string;
  books: string[];
  size: number;
  requested: Record<string, number>;
  plannedBound: number;
  confirmationSeeds: [string, string, string];
  dependsOn: string[];
  carriesForwardSliceOf: string | null;
}

export class MatrixError extends Error {
  readonly exitCode = 5;
}

export const validateMatrix = (m: { search?: unknown[]; confirmation?: unknown[] }) => {
  const e: string[] = [];
  const S = (m.search ?? []) as SearchJob[];
  const C = (m.confirmation ?? []) as ConfirmJob[];

  if (S.length !== 720) e.push(`${S.length} search jobs, 720 required`);
  if (C.length !== 240) e.push(`${C.length} confirmation jobs, 240 required`);

  const ids = new Set<string>();
  const comps = new Map<string, string[]>();

  for (const j of [...S, ...C]) {
    if (ids.has(j.job)) e.push(`duplicate job ${j.job}`);
    ids.add(j.job);
    if (!CUTOFFS.includes(j.cutoff)) e.push(`${j.job}: cutoff ${j.cutoff}`);
    if (j.door !== DOOR_OF[j.cutoff]) e.push(`${j.job}: door ${j.door} is not ${DOOR_OF[j.cutoff]} (wrong door)`);
    if (!Array.isArray(j.books) || j.books.length !== j.size || j.size < 1 || j.size > 5)
      e.push(`${j.job}: books/size malformed`);
    else if (
      j.books.some((b) => !CANON.includes(b as never)) ||
      j.books.join() !==
        [...j.books].sort((a, b) => CANON.indexOf(a as never) - CANON.indexOf(b as never)).join()
    )
      e.push(`${j.job}: books not in the canonical order`);

    const prev = comps.get(j.composition);

    if (prev && prev.join() !== j.books.join()) e.push(`${j.job}: composition ${j.composition} books differ`);
    comps.set(j.composition, j.books);
  }
  for (const j of S) {
    if (j.kind !== 'search' || !ARMS.includes(j.arm)) e.push(`${j.job}: kind/arm malformed`);
    if (j.job !== `a05a-${j.cutoff}-${j.composition}-${j.arm}`) e.push(`${j.job}: id is not a05a-<C>-<comp>-<arm>`);
    if (!j.requested || j.requested.search !== 50_000 || j.requested.selection !== 2_560 || j.requested.gate !== GATE_CHARGE)
      e.push(`${j.job}: requested lines differ from the frozen schedule`);
    else if (j.plannedBound !== j.requested.search + j.requested.selection + j.requested.gate)
      e.push(`${j.job}: plannedBound ${j.plannedBound} ≠ Σ requested`);
    try {
      const want = hexOf(seedOf(j.cutoff, j.composition, j.arm, 'search'));

      if (!j.seed?.hex || j.seed.hex !== want) e.push(`${j.job}: search seed ${j.seed?.hex} ≠ derived ${want}`);
      if (!Array.isArray(j.selectionSeeds) || j.selectionSeeds.length !== 2) e.push(`${j.job}: two selection seeds`);
      else
        j.selectionSeeds.forEach((h, k) => {
          wordsOf(h);
          if (h !== hexOf(seedOf(j.cutoff, j.composition, j.arm, 'select', k + 1)))
            e.push(`${j.job}: selection seed ${k + 1} differs from its derivation`);
        });
    } catch (x) {
      e.push(`${j.job}: ${(x as Error).message}`);
    }
  }
  for (const j of C) {
    if (j.kind !== 'confirmation') e.push(`${j.job}: kind`);
    const deps = ARMS.map((a) => `a05a-${j.cutoff}-${j.composition}-${a}`);

    if (!Array.isArray(j.dependsOn) || j.dependsOn.join() !== deps.join()) e.push(`${j.job}: dependsOn ≠ its three arms`);
    for (const d of j.dependsOn ?? []) if (!ids.has(d)) e.push(`${j.job}: missing job ${d}`);
    if (!Array.isArray(j.confirmationSeeds) || j.confirmationSeeds.length !== 3) e.push(`${j.job}: three confirmation seeds`);
    else
      j.confirmationSeeds.forEach((h, k) => {
        if (h !== hexOf(seedOf(j.cutoff, j.composition, 'confirm', k + 1)))
          e.push(`${j.job}: confirmation seed ${k + 1} differs from its derivation`);
      });

    const sum = Object.values(j.requested ?? {}).reduce((a, x) => a + (x as number), 0);

    if (j.plannedBound !== sum) e.push(`${j.job}: plannedBound ${j.plannedBound} ≠ Σ requested ${sum}`);
  }

  const bySize: Record<number, number> = {};

  for (const [, b] of comps) bySize[b.length] = (bySize[b.length] ?? 0) + 1;
  for (const [k, n] of Object.entries(SIZES))
    if ((bySize[Number(k)] ?? 0) !== n) e.push(`size ${k}: ${bySize[Number(k)] ?? 0} compositions, ${n} frozen`);
  if (comps.size !== 60) e.push(`${comps.size} compositions, 60 frozen`);
  for (const c of comps.keys())
    for (const cut of CUTOFFS) {
      for (const a of ARMS) if (!ids.has(`a05a-${cut}-${c}-${a}`)) e.push(`missing job a05a-${cut}-${c}-${a}`);
      if (!ids.has(`a05a-${cut}-${c}-confirm`)) e.push(`missing job a05a-${cut}-${c}-confirm`);
    }
  if (e.length) throw new MatrixError(`job matrix refused (${e.length}): ${e.slice(0, 12).join('; ')}`);
  return { search: S, confirmation: C, compositions: comps };
};

export const readMatrix = (repoRoot: string, file = MATRIX_FILE) => {
  let m: unknown;

  try {
    m = JSON.parse(fs.readFileSync(path.join(repoRoot, file), 'utf8'));
  } catch (x) {
    throw new MatrixError(`job matrix unreadable: ${(x as Error).message}`);
  }
  return validateMatrix(m as never);
};
