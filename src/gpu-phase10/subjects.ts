// gpu-phase10 (a copy of src/gpu-phase5/subjects.ts with this study's seeds) subject sets (PROTOCOL.md §5). Every set is rebuilt identically from sealed records or seeds; nothing is
// chosen by an outcome (AD7).
//   R  the frozen reference identities (New L0, N/original via Phase 1's sealed-record readers; IJ1, C4, C4-refined via
//      Assignment 3's nl0.ts incumbents)
//   A  uniform random Assignment 3 genomes (`decode`, coarse or fine grid), this study's seeds
//   G  Growth-structure strata: a random genome with one structural gene forced to each of its values
//   B  Phase 1's branch-heavy D1 designs; N  Assignment 3 neighbourhoods of the R set
//   C  (Phase 10) the D1 downside-protection CAMPAIGN genome (src/d1dp-campaign/space.ts): a random genome pinned to each of
//      the 45 protected strata in turn (RC 1/RC 2 families, gates, activations and every RC 3 / T1V mechanism, method,
//      reference and activation the campaign can reach), its Growth·VGT a random Assignment 3 Growth vector
//   L  (Phase 10) RC 3 / T1V books at and beyond the campaign domains up to the engineering limits (configuration validity),
//      on random Study 8 D1 vectors, with a random Assignment 3 Growth vector
import { Rng } from '../optimizer/rng.ts';
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import type { RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import type { D1RiskControls3, RiskConfig3 } from '../d1-risk-controls-rc3/config.ts';
import { d1Box } from '../vg-d1-growth-joint/space.ts';
import type { D1Grid } from '../vg-d1-growth-joint/books.ts';
import {
  decode as campaignDecode,
  levelsOf as campaignLevels,
  pinStratum,
  quadOf as campaignQuadOf
} from '../d1dp-campaign/space.ts';
import { structures } from '../d1dp-campaign/tracks.ts';
import { type Cfg, decode, gStructOffset, levelsOf, structuralGenes } from '../vg-l0-full-joint/space.ts';
import { subjectOfCfg } from '../vg-l0-risk-metrics/engine.ts';
import { incumbents } from '../vg-l0-full-joint/nl0.ts';
import {
  branchHeavySubjects as p1Branch,
  neighbourSubjects as p1Neighbours,
  referenceSubjects as p1Refs
} from '../gpu-phase1/subjects.ts';
import { seedOf } from './context.ts'; // gpu-phase10: this study's own seeds

export interface Subject {
  key: string;
  set: 'R' | 'A' | 'G' | 'B' | 'N' | 'C' | 'L';
  quad: Quad;
  controls: RiskConfig2 | RiskConfig3 | null;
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

// ----- Phase 10: the campaign genome (C) and the RC 3 / T1V engineering limits (L) -----

const growthOf = (label: string, i: number) => {
  const rng = new Rng(seedOf(label, 'growth', i));

  return decode(
    levelsOf('coarse').map((l) => rng.int(l)),
    'coarse'
  ).g;
};

export const campaignSubjects = (n: number, label = 'C', from = 0): Subject[] => {
  const strata = structures();
  const lv = campaignLevels();
  const out: Subject[] = [];

  for (let i = from; i < from + n; i++) {
    const rng = new Rng(seedOf(label, 'campaign', i));
    const st = strata[i % strata.length]!;
    const g = pinStratum(
      lv.map((l) => rng.int(l)),
      st,
      Math.floor(i / strata.length),
      Math.max(1, Math.ceil(n / strata.length))
    );
    const cfg = campaignDecode(g, 'fine', growthOf(label, i));

    out.push({ key: `${label}:${st.id}:${i}`, set: 'C', quad: campaignQuadOf(cfg), controls: cfg.controls });
  }
  return out;
};

export const rc3LimitSubjects = (n: number, label = 'L', from = 0): Subject[] => {
  const out: Subject[] = [];

  for (let i = from; i < from + n; i++) {
    const rng = new Rng(seedOf(label, 'limits', i));
    const R = (a: number, b: number) => a + rng.int(b - a + 1);
    const pick = <T>(xs: readonly T[]) => xs[rng.int(xs.length)]!;
    const book = (g: D1Grid): D1RiskControls3 => {
      const c: D1RiskControls3 = {};
      const fam = R(0, 3);

      if (fam > 0)
        c.protectiveStop = {
          mode: 'on',
          stopDistanceTenths: R(1, 400),
          ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
        };
      if (fam === 2) c.hold = { mode: 'disabled' };
      if (fam === 3)
        c.hold = { mode: 'adaptive', extendedHoldDays: g.maximumHoldDays + R(3, 25), progressTenths: R(10, 150) };
      if (rng.next() < 0.5)
        c.declineGate = {
          mode: 'on',
          losses: R(1, 4),
          recoveryTenths: 100 + 10 * R(0, 90),
          maxBlockSessions: R(5, 250)
        };
      if (rng.next() < 0.7)
        c.declineExit =
          rng.next() < 0.5
            ? {
                mode: 'on',
                lossTenths: R(1, 200),
                lookbackSessions: R(1, 20),
                reference: 'clamp',
                scale: { method: pick(['ret', 'atr'] as const), sessions: R(2, 250), zTenths: R(1, 300) },
                ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
              }
            : {
                mode: 'on',
                lossTenths: R(1, 200),
                declineTenths: R(1, 300),
                lookbackSessions: R(1, 20),
                reference: pick(['clamp', 'full', 'market'] as const),
                ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
              };
      if (rng.next() < 0.5)
        c.earlyStop = {
          mode: 'on',
          stopTenths: R(1, 300),
          sessions: R(1, 60),
          ...(rng.next() < 0.5 ? { activation: 'entry-day' as const } : {})
        };
      if (rng.next() < 0.6) {
        const method = pick(['adaptive', 'upCloses', 'sma', 'rebound', 'cooldown'] as const);

        c.reentry = {
          mode: 'on',
          severityTenths: R(1, 200),
          method,
          ...(method === 'adaptive' ? { deeperTenths: R(1, 300), reboundTenths: R(1, 300) } : {}),
          ...(method === 'rebound' ? { reboundTenths: R(1, 300) } : {}),
          ...(method === 'upCloses' ? { upCloses: R(1, 20) } : {}),
          ...(method === 'sma' ? { smaSessions: R(2, 250) } : {}),
          ...(method === 'cooldown' ? { cooldownSessions: R(1, 250) } : {}),
          ...(method !== 'cooldown' && rng.next() < 0.5 ? { maxSessions: R(1, 1000) } : {})
        } as D1RiskControls3['reentry'];
      }
      return c;
    };
    const d1 = {} as Record<'GDX' | 'VGT', D1Grid>;
    const books: RiskConfig3['books'] = {};

    for (const sym of ['GDX', 'VGT'] as const) {
      d1[sym] = Object.fromEntries(d1Box.map((b) => [b.key, R(b.min, b.max)])) as unknown as D1Grid;

      const c = book(d1[sym]);

      if (Object.keys(c).length) books[`D1:${sym}`] = c;
    }

    const base = referenceSubjects()[0]!.quad;

    out.push({
      key: `${label}:limits:${i}`,
      set: 'L',
      quad: { ...base, d1, g: { ...base.g, VGT: growthOf(label, i) } },
      controls: { version: 3, books }
    });
  }
  return out;
};
