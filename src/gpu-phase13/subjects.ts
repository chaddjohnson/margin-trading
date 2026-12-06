// gpu-phase13: a copy of src/gpu-phase9/subjects.ts with this study's seeds, plus the emergency policies (emergencyOf).
// gpu-phase9 (a copy of src/gpu-phase5/subjects.ts with this study's seeds) subject sets (PROTOCOL.md §5). Every set is rebuilt identically from sealed records or seeds; nothing is
// chosen by an outcome (AD7).
//   R  the frozen reference identities (New L0, N/original via Phase 1's sealed-record readers; IJ1, C4, C4-refined via
//      Assignment 3's nl0.ts incumbents)
//   A  uniform random Assignment 3 genomes (`decode`, coarse or fine grid), this study's seeds
//   G  Growth-structure strata: a random genome with one structural gene forced to each of its values
//   B  Phase 1's branch-heavy D1 designs; N  Assignment 3 neighbourhoods of the R set
import { Rng } from '../optimizer/rng.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import { type Cfg, decode, gStructOffset, levelsOf, structuralGenes } from '../vg-l0-full-joint/space.ts';
import { subjectOfCfg } from '../vg-l0-risk-metrics/engine.ts';
import { incumbents } from '../vg-l0-full-joint/nl0.ts';
import {
  branchHeavySubjects as p1Branch,
  neighbourSubjects as p1Neighbours,
  referenceSubjects as p1Refs
} from '../gpu-phase1/subjects.ts';
import { seedOf } from './context.ts'; // gpu-phase13: this study's own seeds
import { D1_BOOKS, type EmergencyConfig } from '../d1-emergency/config.ts';
import { decodeEmergencyGenes, fullSearchDomain, sampleEmergencyGenes } from '../d1-emergency/domain.ts';

export interface Subject {
  key: string;
  set: 'R' | 'A' | 'G' | 'B' | 'N';
  quad: Quad;
  controls: RiskConfig2 | null;
  cfg?: Cfg;
}

export const referenceSubjects = (): Subject[] => {
  const p1 = p1Refs().map((s) => ({ ...s, set: 'R' as const }));
  const inc = incumbents();
  const more = (['IJ1', 'C4', 'C4R'] as const).map((k) => ({
    key: `R:${k}`,
    set: 'R' as const,
    quad: inc[k].quad,
    controls: null
  }));

  return [...p1, ...more];
};

export const genomeSubject = (genome: number[], res: 'coarse' | 'fine', key: string, set: Subject['set']): Subject => {
  const cfg = decode(genome, res);
  const s = subjectOfCfg(cfg);

  return { key, set, quad: s.quad, controls: s.controls, cfg };
};

export const randomSubjects = (n: number, label = 'A', res: 'coarse' | 'fine' = 'coarse', from = 0): Subject[] => {
  const levels = levelsOf(res);
  const out: Subject[] = [];

  for (let i = from; i < from + n; i++) {
    const rng = new Rng(seedOf(label, res, i));

    out.push(
      genomeSubject(
        levels.map((l) => rng.int(l)),
        res,
        `${label}:${res}:${i}`,
        'A'
      )
    );
  }
  return out;
};

// every value of every Growth structural gene, `per` random genomes each (the rest of the genome random)
export const growthStrata = (per: number, label = 'G', res: 'coarse' | 'fine' = 'coarse'): Subject[] => {
  const levels = levelsOf(res);
  const out: Subject[] = [];

  structuralGenes.forEach((sg, gi) => {
    sg.options.forEach((opt, v) => {
      for (let i = 0; i < per; i++) {
        const rng = new Rng(seedOf(label, res, sg.key, opt, i));
        const genome = levels.map((l) => rng.int(l));

        genome[gStructOffset + gi] = v;
        // a breakout entry makes eligibility inactive; force the Rise entry when the stratum is an eligibility policy
        if (sg.key === 'elig' && v > 0) genome[gStructOffset + structuralGenes.findIndex((x) => x.key === 'entry')] = 0;
        out.push(genomeSubject(genome, res, `${label}:${sg.key}=${opt}:${i}`, 'G'));
      }
    });
  });
  return out;
};

export const branchHeavySubjects = (refQuad: Quad): Subject[] =>
  p1Branch(refQuad).map((s) => ({ ...s, set: 'B' as const }));
export const neighbourSubjects = (refs: Subject[], n: number): Subject[] =>
  p1Neighbours(refs.filter((r) => r.cfg).map((r) => ({ ...r, set: 'R' as const })) as never, n).map((s) => ({
    ...s,
    set: 'N' as const
  }));

// ----- the emergency policies of a subject (GPU Phase 11; precommitted seeds, never chosen by an outcome) -----
//   off      none (the legacy task)
//   mixed    each D1 book independently OFF or any policy of the supported domain (the whole grid; at least one ON)
//   gdx/vgt  that book only (any policy of the domain)
//   both     both books, independent policies
//   adopted  N/emergency's adopted policy on D1:GDX (E-T0975-AND-n01-r0100)
export type EmergencyMode = 'off' | 'mixed' | 'gdx' | 'vgt' | 'both' | 'adopted';
export const emergencyModes: EmergencyMode[] = ['off', 'mixed', 'gdx', 'vgt', 'both', 'adopted'];

export const emergencyOf = (mode: EmergencyMode, key: string, label = 'EM'): EmergencyConfig | null => {
  if (mode === 'off') return null;
  if (mode === 'adopted') return { version: 1, books: { 'D1:GDX': { family: 'AND', tBps: 975, n: 1, rBps: 100 } } };

  const rng = new Rng(seedOf(label, mode, key));
  const books = mode === 'gdx' ? (['D1:GDX'] as const) : mode === 'vgt' ? (['D1:VGT'] as const) : D1_BOOKS;
  const dom = fullSearchDomain(books, mode === 'mixed');

  for (let j = 0; j < 64; j++) {
    const c = decodeEmergencyGenes(dom, sampleEmergencyGenes(dom, rng));

    if (c !== null && (mode !== 'both' || (c.books['D1:GDX'] && c.books['D1:VGT']))) return c;
  }
  throw new Error(`no emergency configuration drawn for ${key}`);
};
