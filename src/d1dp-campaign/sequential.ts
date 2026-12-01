// The SEQUENTIAL VERDICT runner (PROTOCOL_R2.md §11; standard §1.8; R11). No evaluation: it reads the sealed, committed
// fold selections (C19, C21, C23) and slices and seals results/sequential.json, which must be committed before C24's
// training door opens (doors.ts).
//
// THE CHAIN (P5-NS's frozen semantics, src/vg-l0-n-successor/sequential.ts — imported unchanged): each fold's primary over
// its next slice, the slice being the primary's own continuous run with the cutoff close as boundary; 5 bps of the
// $100,000 slot per open lot closed or adopted at a switch (none when the same configuration continues); a fold without
// a primary is FLAT (it closes the previous primary's open lots). The drawdown is the strict drawdown over every mark the
// accepted GPU observes exactly (each slice's minute reset drawdown, every session close, every lot's exact minute
// minimum) — a lower bound of the CPU minute chain that differs only by a cross-boundary intra-session extreme (P5-NS
// AD4, disclosed).
// THE VERDICT (frozen, unchanged): "supported" iff every fold produced a primary for the track, the sequential net > 0
// and the sequential drawdown ≤ $35,000; otherwise "unsupported" or "chronologically incomplete … no chronological
// support". Consequence (adoption, standard §1.8): a track without support is not a deployment-qualified candidate
// without an explicit user decision. A fold where the CONDITIONAL T7V track was not triggered has no T7V primary: it is
// FLAT under the unchanged rule, so T7V can be "supported" only if it was triggered and produced a primary at every fold;
// otherwise it is labelled "not independently chronologically supported (conditional track absent at …)". Nothing is
// fabricated for an absent fold and no rule is changed in T7V's favour.
// BESIDE IT (report-only): per fold and over the chain, the worst funded-D1 lot's marked principal loss and the worst
// realized D1 loss of the track's path against the matched T0 reference's path (the final T0 reference of each fold).
// Descriptive paths: T0's reference and primary, every track's role holders, and the fixed controls N/original and New
// L0 (chosen with later data: descriptive only).
import fs from 'node:fs';
import path from 'node:path';
import { chain, verdictOf } from '../vg-l0-n-successor/sequential.ts';
import { type CutoffKey, foldKeys, resultsDir } from './context.ts';
import { isCommitted, isSealed, readJson, rel, seal, sha256File } from './records.ts';
import { selectionFile, sequentialFile } from './doors.ts';
import { type SliceRow, sliceRecordFile } from './slice.ts';
import { assertCampaignAuthorized } from './stages.ts';
import { isConditional, trackIds, type TrackId } from './tracks.ts';

interface SelectionView {
  cutoff: CutoffKey;
  primaries: Record<string, string | null>;
  t0Reference: { id: string } | null;
  t0: { primary: { primary: { id: string } | null }; roles: Record<string, { id: string } | null> };
  tracks: Record<string, { roles: Record<string, { id: string } | null> }>;
  notRun: { track: string; reason: string }[];
  trigger: { run: boolean; reason: string };
}

const r2 = (x: number) => Math.round(x * 100) / 100;

// one path over the folds (pure): `pick(i)` = the subject id at fold i (null: flat), `why(i)` = the reason for a null
export const pathOf = (
  name: string,
  folds: readonly string[],
  rowsOf: (i: number, id: string) => SliceRow | null,
  pick: (i: number) => string | null,
  why: (i: number) => string | null = () => null
) => {
  const ids = folds.map((_f, i) => pick(i));
  const rows = ids.map((id, i) => (id ? rowsOf(i, id) : null));

  ids.forEach((id, i) => {
    if (id && !rows[i]) throw new Error(`${name}: fold ${folds[i]}'s subject ${id} has no slice row`);
  });

  const c = chain(folds, rows as never);
  const verdict = verdictOf(folds, ids, c);
  const d1 = rows.map((r) =>
    r
      ? {
          fold: r.boundary,
          worstD1PrincipalLossMarked: r.d1.worstD1PrincipalLossMarked,
          worstD1Realized: r.d1.worstD1Realized
        }
      : null
  );
  const worst = (f: (x: NonNullable<(typeof d1)[number]>) => number | null, max: boolean) => {
    const xs = d1.flatMap((x) => (x && f(x) !== null ? [f(x)!] : []));

    return xs.length ? (max ? Math.max(...xs) : Math.min(...xs)) : null;
  };

  return {
    name,
    ids,
    absent: folds.map((f, i) => (ids[i] ? null : { fold: f, reason: why(i) ?? 'no primary' })).filter(Boolean),
    ...c,
    net: r2(c.net),
    drawdown: r2(c.drawdown),
    verdict,
    supported: verdict.startsWith('supported'),
    d1: {
      perFold: d1,
      sequentialWorstPrincipalLossMarked: worst((x) => x.worstD1PrincipalLossMarked, true),
      sequentialWorstRealized: worst((x) => x.worstD1Realized, false)
    }
  };
};

export const sequentialRecordOf = (
  sels: readonly SelectionView[],
  slices: readonly { rows: SliceRow[] }[],
  folds: readonly string[] = foldKeys
) => {
  const rowsOf = (i: number, id: string) => slices[i]!.rows.find((r) => r.id === id) ?? null;
  const t0Ref = pathOf(
    'T0 reference (matched control, final reference per fold; descriptive)',
    folds,
    rowsOf,
    (i) => sels[i]!.t0Reference?.id ?? null,
    () => 'no Q1–Q6-qualified T0 member'
  );
  const tracks = trackIds.filter((t) => t !== 'T0');
  const procedures = tracks.map((t: TrackId) => {
    const p = pathOf(
      `${t}/primary`,
      folds,
      rowsOf,
      (i) => sels[i]!.primaries[t] ?? null,
      (i) =>
        isConditional(t) && !sels[i]!.trigger.run
          ? `not triggered at ${folds[i]} (${sels[i]!.trigger.reason})`
          : 'no qualifying improvement (no Q1–Q7 member retaining 95 % of both the T0 reference and N/original)'
    );
    const absentConditional = isConditional(t) && sels.some((s) => !s.trigger.run);

    return {
      track: t,
      independent: true,
      conditional: isConditional(t),
      ...p,
      label: p.supported
        ? 'chronologically supported (frozen rule)'
        : absentConditional
          ? `not independently chronologically supported (conditional track absent at ${folds.filter((_f, i) => !sels[i]!.trigger.run).join(', ')}); no chronological support`
          : 'no chronological support: the final selection is not a deployment-qualified candidate without an explicit user decision',
      d1VsT0: p.d1.perFold.map((x, i) => ({
        fold: folds[i],
        track: x?.worstD1PrincipalLossMarked ?? null,
        t0: t0Ref.d1.perFold[i]?.worstD1PrincipalLossMarked ?? null,
        difference:
          x &&
          t0Ref.d1.perFold[i] &&
          x.worstD1PrincipalLossMarked !== null &&
          t0Ref.d1.perFold[i]!.worstD1PrincipalLossMarked !== null
            ? r2(x.worstD1PrincipalLossMarked - t0Ref.d1.perFold[i]!.worstD1PrincipalLossMarked!)
            : null
      }))
    };
  });
  const roleNames = ['actual-profit', 'robust-profit', 'balanced', 'lower-D1-loss'];
  const descriptive = [
    t0Ref,
    pathOf('T0 primary (descriptive)', folds, rowsOf, (i) => sels[i]!.t0.primary.primary?.id ?? null),
    ...tracks.flatMap((t) =>
      roleNames.map((role) =>
        pathOf(`${t}: role ${role} (descriptive)`, folds, rowsOf, (i) => sels[i]!.tracks[t]?.roles[role]?.id ?? null)
      )
    ),
    pathOf(
      'N/original, fixed (descriptive: chosen with later data)',
      folds,
      rowsOf,
      (i) => slices[i]!.rows.find((r) => r.roles.includes('control N/original'))?.id ?? null
    ),
    pathOf(
      'New L0 literal, fixed (descriptive: chosen with later data; its own Growth)',
      folds,
      rowsOf,
      (i) => slices[i]!.rows.find((r) => r.roles.includes('control New L0'))?.id ?? null
    )
  ];

  return { procedures, descriptive };
};

export const runSequential = () => {
  assertCampaignAuthorized('sequential');
  if (fs.existsSync(sequentialFile)) throw new Error(`${rel(sequentialFile)} exists: the sequential verdict is sealed`);

  const files = foldKeys.flatMap((c) => [selectionFile(c), sliceRecordFile(c)]);

  for (const f of files) {
    if (!isSealed(f)) throw new Error(`sequential: ${rel(f)} is not sealed`);
    if (!isCommitted(f)) throw new Error(`sequential: ${rel(f)} is not committed unchanged`);
  }

  const sels = foldKeys.map((c) => readJson<SelectionView>(selectionFile(c)));
  const slices = foldKeys.map((c) => readJson<{ rows: SliceRow[] }>(sliceRecordFile(c)));
  const { procedures, descriptive } = sequentialRecordOf(sels, slices);
  const record = {
    kind: 'd1dp-campaign sequential verdict',
    protocol: 'D1DP-C revision 2 (PROTOCOL_R2.md §11)',
    folds: foldKeys.map((c, i) => ({
      fold: c,
      selection: { file: rel(selectionFile(c)), sha256: sha256File(selectionFile(c)) },
      slice: { file: rel(sliceRecordFile(c)), sha256: sha256File(sliceRecordFile(c)) },
      primaries: sels[i]!.primaries,
      t7v: sels[i]!.trigger
    })),
    switchCharge: '5 bps of $100,000 per open lot closed or adopted at a switch (P5-NS)',
    drawdown:
      'the strict drawdown of the chain over every exactly observed GPU mark (each slice’s minute reset drawdown, every session close, every lot’s exact minute minimum; P5-NS AD4, a lower bound of the CPU minute chain)',
    verdictRule:
      'supported iff every fold produced a primary for the track, the sequential net > 0 and the sequential drawdown ≤ $35,000 (frozen)',
    consequence:
      'standard §1.8 default (adopted): a track without support is not a deployment-qualified candidate without an explicit user decision; informed-lane selections (C24 only) have no independent chronological test',
    scope:
      'retrospective, conditional D1 procedure tests: Growth·VGT fixed at N/original (selected with 2016–2024 in view) and the hypothesis motivated by November 2026; every slice is previously examined development history',
    procedures,
    descriptive,
    finished: new Date().toISOString()
  };

  seal(sequentialFile, record, 'sequential');
  return procedures.map((p) => ({ track: p.track, verdict: p.verdict }));
};

export const sequentialPath = path.relative(resultsDir, sequentialFile);
