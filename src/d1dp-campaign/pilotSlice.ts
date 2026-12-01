// The slice / validation machinery's ENGINEERING PILOT (R11; the user's Assignment 3 brief §5: "test on authorized bounded
// development data"). Door D24 under the pilot use (D19 / D24 only, after the freeze; engineering-only, never selection
// evidence, never read by a fold), boundary 2023-12-29 (the C23 boundary), slice 2024-01-02 → 2024-12-31; subjects fixed
// before any result: N/original, New L0 literal, and one seeded screen genome of T0/r2-both-stops and of T7V/V+A3+B;
// selection families of 8 draws (not the campaign's 128: an engineering check). The job runs slicePlan / sliceRowOf
// (slice.ts) exactly as the official slice does, then checks the records' internal consistency, the chain of the
// sequential runner (sequential.ts) over the real rows, and the validation interface's pure parts (validation.ts) on a
// synthetic catalog of the same subjects. Its output (results/pilot/slice-engineering.json) is BOOLEANS AND COUNTS ONLY:
// no net, drawdown or risk value is written or printed.
import fs from 'node:fs';
import path from 'node:path';
import { Rng } from '../optimizer/rng.ts';
import type { SRec } from '../vg-l0-full-joint/evaluate.ts';
import { resultsDir, seedOf } from './context.ts';
import { cfgId, decode, levelsOf, pinStratum } from './space.ts';
import { structureOf } from './tracks.ts';
import { definitionOf, nOriginalCfg, withOfficialJob } from './stages.ts';
import { newL0Cfg } from './fold.ts';
import { type SliceSubject, slicePlan, sliceRowOf } from './slice.ts';
import { sequentialRecordOf } from './sequential.ts';
import { catalogSubjects, validationTests } from './validation.ts';

export const pilotSliceSpec = { end: '2023-12-29', slice: ['2024-01-02', '2024-12-31'] as [string, string] };

export const pilotSliceSubjects = (): SliceSubject[] => {
  const seeded = (id: string, i: number) => {
    const rng = new Rng(seedOf('pilot-slice', id));

    return decode(
      pinStratum(
        levelsOf().map((l) => rng.int(l)),
        structureOf(id),
        i,
        2
      )
    );
  };
  const xs: {
    label: string;
    track: string;
    roles: string[];
    kind: 'selected' | 'control';
    cfg: ReturnType<typeof nOriginalCfg>;
  }[] = [
    {
      label: 'control N/original',
      track: 'control',
      roles: ['control N/original', 'primary T1'],
      kind: 'control',
      cfg: nOriginalCfg()
    },
    {
      label: 'control New L0 (literal)',
      track: 'control',
      roles: ['control New L0'],
      kind: 'control',
      cfg: newL0Cfg()
    },
    {
      label: 'engineering T0/r2-both-stops',
      track: 'T0',
      roles: ['T0 reference (final)'],
      kind: 'selected',
      cfg: seeded('T0/r2-both-stops', 0)
    },
    {
      label: 'engineering T7V/V+A3+B',
      track: 'T7V',
      roles: ['primary T7V'],
      kind: 'selected',
      cfg: seeded('T7V/V+A3+B', 1)
    }
  ];

  return xs.map((x) => ({ ...x, id: cfgId(x.cfg) }));
};

export const runPilotSlice = async (o: { resume: boolean }) => {
  const subjects = pilotSliceSubjects();
  const NB = 8;

  return withOfficialJob({
    job: 'pilot-SL-D24',
    resume: o.resume,
    identity: definitionOf('pilot', {
      shape: 'SL-D24',
      spec: pilotSliceSpec,
      nb: NB,
      subjects: subjects.map((s) => s.id)
    }),
    door: 'D24',
    use: 'pilot',
    doorPurpose: 'engineering pilot SL-D24 (the slice / sequential / validation machinery; never selection evidence)',
    maxFresh: subjects.length * 200,
    body: async (lab, ctx) => {
      const dates = ctx.door.dates.filter((d) => d > pilotSliceSpec.end);
      const datesOk = dates[0] === pilotSliceSpec.slice[0] && dates.at(-1) === pilotSliceSpec.slice[1];
      const plans = slicePlan(subjects, 'E24', pilotSliceSpec, dates, NB);
      const items = plans.flatMap((p) => p.items);
      const recs = await lab.evalMany<SRec>(items, 'pilot slice');
      let at = 0;
      const rows = plans.map((p) => {
        const mine = recs.slice(at, at + p.items.length);

        at += p.items.length;
        return sliceRowOf(p, mine, pilotSliceSpec, null);
      });
      const eq = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
      const checks = rows.map((r) => ({
        subject: r.label,
        closes: r.closes.length,
        closesEqualSessions: r.closes.length === dates.length,
        boundaryPlusSliceEqualsWhole: eq(r.boundaryEquity + r.sliceNet, r.wholeNet),
        lastCloseEqualsWhole: eq(r.closes.at(-1)!.equity, r.wholeNet),
        lotsSumEqualsWhole: eq(
          r.lots.reduce((a, l) => a + l.net, 0),
          r.wholeNet
        ),
        sliceDdNonNegative: r.sliceDd >= 0,
        d1StatsPresent: typeof r.d1.d1Lots === 'number',
        wholeD1RiskPresent: r.wholeD1Risk.fundedLots >= 0,
        neighbourhoodDraws: r.neighbourhood.draws,
        stresses: Object.keys(r.stresses).length,
        exposureComputed: r.exposure.openAtBoundary.length >= 0
      }));
      // the sequential runner over the real rows (one engineering fold) and a two-fold synthetic chain (the same rows
      // twice: flat → primary → switch), checked only for completing and for its verdict strings
      const view = (primary: string | null) => ({
        cutoff: 'C19' as const,
        primaries: { T1: primary, T7V: rows[3]!.id },
        t0Reference: { id: rows[2]!.id },
        t0: { primary: { primary: { id: rows[2]!.id } }, roles: {} },
        tracks: {},
        notRun: [],
        trigger: { run: true, reason: 'engineering' }
      });
      const seq = sequentialRecordOf([view(rows[0]!.id)], [{ rows }], ['E24']);
      const seq2 = sequentialRecordOf([view(null), view(rows[0]!.id)], [{ rows }, { rows }], ['E1', 'E2']);
      const catalog = {
        members: subjects.map((s) => ({
          id: s.id,
          label: s.label,
          roles: s.roles,
          cfg: s.cfg,
          origins: [{ track: s.track }]
        }))
      };
      const vSubjects = catalogSubjects(catalog);
      const vTests = rows.map((r) => Object.keys(validationTests(r)).length === 3);
      const out = {
        kind: 'd1dp-campaign engineering pilot: slice / sequential / validation machinery (engineering only; no outcome value)',
        door: 'D24 (pilot use)',
        boundary: pilotSliceSpec.end,
        sliceDatesMatch: datesOk,
        subjects: subjects.length,
        requested: items.length,
        recordsConsumed: at === recs.length,
        checks,
        allChecks: checks.every(
          (c) =>
            c.closesEqualSessions &&
            c.boundaryPlusSliceEqualsWhole &&
            c.lastCloseEqualsWhole &&
            c.lotsSumEqualsWhole &&
            c.sliceDdNonNegative
        ),
        sequential: {
          oneFold: seq.procedures.map((p) => ({
            track: p.track,
            verdictKind: p.verdict.split(' ')[0],
            folds: p.ids.length
          })),
          twoFolds: seq2.procedures.map((p) => ({
            track: p.track,
            verdictKind: p.verdict.split(' ')[0],
            absent: p.absent.length
          })),
          descriptivePaths: seq.descriptive.length
        },
        validation: {
          catalogSubjects: vSubjects.length,
          identitiesReproduced: vSubjects.every((s, i) => s.id === subjects[i]!.id),
          testsComputed: vTests.every(Boolean)
        },
        compute: lab.compute
      };

      fs.mkdirSync(path.join(resultsDir, 'pilot'), { recursive: true });
      fs.writeFileSync(path.join(resultsDir, 'pilot', 'slice-engineering.json'), `${JSON.stringify(out, null, 1)}\n`);
      fs.writeFileSync(path.join(ctx.job.dirs.results, 'pilot.json'), `${JSON.stringify(out, null, 1)}\n`);
      return { allChecks: out.allChecks, requested: out.requested, sliceDatesMatch: datesOk };
    }
  });
};
