// MSD1-A04D stage runners (PROTOCOL.md §6–§9). Each official job evaluates through jobs.ts withA04DJob and seals ONE
// record under assignment04d/results/<stage>/<job>.json; the ledger accounts every requested evaluation, fresh evaluation,
// archive hit and parity subject. A job whose record exists is never rerun; an interrupted job is resumed by name
// (--resume) and reads its archive back.
//
// POOL JOB (S1, P0-DET, S1-SEL; door D24): one pool, both starting rows.
//   centres   every A, B and C arm of every row as one detail + risk item (the arm's official centre)
//   instrument A03's (centre, 10 bps, 2 × 128 selection and 3 × 128 confirmation joint Latin-hypercube rows — the SAME rows as
//             A03 and A04, matched across arms —, Q1–Q6, robust = (P50 + P10)/2) on the PREDECLARED subset (population.ts
//             subsetOfRow; S1-SEL: the selection-only extension's arms); the arm's cap AND cooldown are FIXED on every draw
//   anchors   (fail closed, nothing sealed): every record is its arm's identity; the instrument's centre = the detail centre;
//             the OFF arm's evidence = A03's sealed evidence (A04 offIdentity); every A and B arm's detail-record hash = A04's
//             sealed S1 detail hash of the same row and arm; every instrumented B arm that A04 instrumented has A04's
//             sealed evidence field by field (A04 instrumented every common arm and its two-stage rule's single arms)
//   figures   A04's armFigures + the cooldown figures; B arms versus OFF (A04's versusOff); C arms versus their B arm (versusB)
// FOLD JOB (F19, F21, F23, F24; one pool and door):
//   training  on the cutoff's own training door (D19 for C19, D21 for C21, D23 for C23): every chronology arm of the fold
//             primaries and every common arm of the plain-D1 configuration as a detail + risk centre: the training gate G_T
//   slice     on the cutoff's outer door (D21 for C19, D23 for C21, D24 for C23), A03's continuous-state convention (a run
//             from 2016-01-04, the slice read at the cutoff close): every chronology arm of the fold primaries (LEGACY: the
//             detail centre with the boundary and the session-close series by ≤ 16-boundary chunks); the common arms again
//             with the FLAT-START convention (funding from the first slice session: no lot carried in); the plain-D1
//             common arms (legacy). Anchors: the fold-primary OFF slice = A03's sealed S5-CH record (row, whole run, slice
//             lots); every common B arm (common:5/15/30/60) = A04's sealed S2-CH arm (row, whole run, slice lots).
import fs from 'node:fs';
import path from 'node:path';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import { readPins } from '../multi-security-d1-pool/doors.ts';
import { type PoolCandidate, type PoolEvalOptions, candidateId } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { topologyId } from '../d1-pools/topology.ts';
import { capLabel } from '../d1-hold-cap/config.ts';
import { cooldownLabel } from '../d1-cap-cooldown/config.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { poolCandidateOf } from '../multi-security-d1-pool-a03/candidates.ts';
import { type FamilyDraws, a03Families } from '../multi-security-d1-pool-a03/instrument.ts';
import { type PRec, evidenceOf, instrumentItems, participationOf } from '../multi-security-d1-pool-a03/evidence.ts';
import { jobNameOf as a03JobNameOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { recordFile as a03RecordFile } from '../multi-security-d1-pool-a03/stages.ts';
import { readSealedA03 } from '../multi-security-d1-pool-a03/records.ts';
import { offIdentity, recordFile as a04RecordFile } from '../multi-security-d1-pool-a04/stages.ts';
import { jobNameOf as a04JobNameOf } from '../multi-security-d1-pool-a04/jobs.ts';
import { readSealedA04 } from '../multi-security-d1-pool-a04/records.ts';
import { centreRiskQualified, versusOff } from '../multi-security-d1-pool-a04/metrics.ts';
import { type ArmD, type StartRow, armsOfRowD, chronoArms, commonChronoArms, withPolicy } from './population.ts';
import { type DRec, armFiguresD, versusB } from './metrics.ts';
import { SMOKE, poolDomainOfA04D, withA04DJob } from './jobs.ts';
import {
  CENTRE_CHUNK,
  CHRONO_CAPS,
  type FoldDoor,
  INSTRUMENT_CHUNK,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a04dResults,
  baseOptions,
  ceiling,
  closeChunk,
  folds,
  principalLossLimit,
  bankedDdLimit,
  secondaryCeiling,
  trainingDoorOf
} from './context.ts';
import { appendLedger, codeDigestA04D, headCommit, rel, sealA04D, textOf } from './records.ts';

const chunked = <T>(xs: readonly T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_v, i) => xs.slice(i * n, i * n + n));

const computeOf = (lab: EvalLab, fresh0: number, hits0: number, t0: number) => ({
  fresh: lab.fresh - fresh0,
  archiveHits: lab.hits - hits0,
  wallSeconds: Math.round((Date.now() - t0) / 100) / 10,
  rssPeakMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  lab: lab.compute
});

const headerOf = (
  stage: string,
  job: string,
  ctx: { attestation: string; backend: string; doorPin: string; door: { name: string; sessions: number } }
) => ({
  stage,
  protocol: `${PROTOCOL_ID} ${PROTOCOL_VERSION}`,
  job,
  door: ctx.door.name,
  doorSessions: ctx.door.sessions,
  doorPin: ctx.doorPin,
  attestation: ctx.attestation,
  backend: ctx.backend,
  codeDigest: codeDigestA04D(),
  head: headCommit()
});

export const recordFileA04D = (stage: string, job: string) => path.join(a04dResults, stage, `${job}.json`);

const ledgerOf = (o: {
  stage: string;
  job: string;
  door: string;
  books: number;
  configurations: number;
  planned: number;
  requested: number;
  c: ReturnType<typeof computeOf>;
  paritySubjects: number;
  resumed: boolean;
  attestation: string;
  record: string;
}) =>
  appendLedger({
    t: new Date().toISOString(),
    stage: o.stage,
    job: o.job,
    door: o.door,
    books: o.books,
    configurations: o.configurations,
    planned: o.planned,
    requested: o.requested,
    fresh: o.c.fresh,
    archiveHits: o.c.archiveHits,
    paritySubjects: o.paritySubjects,
    smoke: SMOKE,
    wallSeconds: o.c.wallSeconds,
    evalSeconds: Math.round(((o.c.lab as { evalMs?: number }).evalMs ?? 0) / 100) / 10,
    resumed: o.resumed,
    attestation: o.attestation,
    record: o.record,
    rssPeakMiB: o.c.rssPeakMiB
  });

// ----- the instrument of an arm (A03's families; every draw carries the arm's fixed cap and cooldown) -----

export const policyFamilies = (fams: readonly FamilyDraws[], a: ArmD): FamilyDraws[] =>
  a.cap
    ? fams.map((f) => ({
        ...f,
        draws: f.draws.map((d) => {
          const c = withPolicy(d.candidate, a.cap, a.cd);

          return { ...d, candidate: c, id: candidateId(c) };
        })
      }))
    : [...fams];

const familiesOfRow = (r: StartRow) => a03Families(r.topology, r.members, r.id);
export const instrumentSizeA04D = (r: StartRow) => instrumentItems(r.candidate, familiesOfRow(r)).length;

// the evidence without its compact centre (the arm's figures carry the centre)
const withoutCentre = (e: ReturnType<typeof evidenceOf>) => {
  const x: Record<string, unknown> = { ...e };

  delete x.centre;
  return x;
};

const sameCentre = (x: DRec, y: PRec) =>
  x.net === y.net && x.signature === y.signature && x.dd === y.dd && x.lots === y.lots && textOf(x.envelope ?? null) === textOf(y.envelope ?? null);

// ----- A04's sealed S1 record of a pool (the identity anchors of the A and B arms) -----
interface A04Arm {
  arm: string;
  id: string;
  instrumented: boolean;
  evidence: Record<string, unknown> | null;
  figures: { detailHash?: string; error?: string };
}
interface A04Row {
  row: string;
  id: string;
  arms: A04Arm[];
}
const a04S1 = (pool: string) =>
  readSealedA04<{ rows: A04Row[] }>(a04RecordFile('S1', a04JobNameOf('S1', pool, 'D24')));

// ----- the pool job -----

export interface PoolJobA04D {
  stage: string; // S1 | P0-DET | S1-SEL
  key: string;
  topology: PoolTopology;
  rows: StartRow[];
  instrumented: Record<string, string[]>; // row → the instrumented arm labels
  job: string;
  resume: boolean;
  stopAfterFresh?: number;
  batchSize?: number;
  definition?: Record<string, unknown>;
}

export const poolJobPlannedA04D = (rows: readonly StartRow[], instrumented: Record<string, string[]>, centres = true) =>
  rows.reduce(
    (a, r) => a + (centres ? armsOfRowD(r).length : 0) + (instrumented[r.row]?.length ?? 0) * instrumentSizeA04D(r),
    0
  );

export const runPoolJobA04D = async (j: PoolJobA04D) => {
  const out = recordFileA04D(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const planned = poolJobPlannedA04D(j.rows, j.instrumented);
  const domain = poolDomainOfA04D(j.topology, j.rows.flatMap((r) => r.members));
  const arms = j.rows.map((r) => armsOfRowD(r));
  const a04 = a04S1(j.key);

  return withA04DJob({
    stage: j.stage,
    job: j.job,
    resume: j.resume,
    definition: {
      key: j.key,
      topology: topologyId(j.topology),
      tieOrder: j.topology.tieOrder,
      rows: j.rows.map((r) => ({ row: r.row, id: r.id })),
      arms: arms.map((a) => a.map((x) => x.id)),
      instrumented: j.instrumented,
      planned,
      ...(j.definition ?? {})
    },
    symbols,
    door: 'D24',
    domain,
    planned,
    stopAfterFresh: j.stopAfterFresh,
    batchSize: j.batchSize,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dateIndex = new Map(ctx.door.dates.map((d, i) => [d, i]));
      const sessionIndex = (d: string) => {
        const i = dateIndex.get(d);

        if (i === undefined) throw new Error(`${d} is not a session of ${ctx.door.name}`);
        return i;
      };
      let requested = 0;

      // centres (detail + risk) of every arm
      const flat = arms.flatMap((a, ri) => a.map((x) => ({ ri, x })));
      const centres = new Map<string, DRec>();

      for (const group of chunked(flat, CENTRE_CHUNK)) {
        lab.stage = `${j.stage} ${j.key}: centres ${centres.size}/${flat.length}`;

        const recs = (await lab.evalMany(
          group.map((g) => ({ pool: g.x.candidate, options: baseOptions, risk: true, detail: true })) as never,
          `${j.stage} ${j.key} centres`
        )) as unknown as DRec[];

        requested += group.length;
        group.forEach((g, i) => {
          const r = recs[i]!;

          if (!r.error && r.id !== g.x.id) throw new Error(`${j.key} ${g.x.arm}: record ${r.id} is not ${g.x.id}`);
          if (g.x.kind === 'off' && r.error) throw new Error(`${j.rows[g.ri]!.row} OFF: ${r.error}`);
          if (!r.error) checkEnvelope(r.envelope, `${j.key} ${g.x.arm} centre`);
          centres.set(`${g.ri}|${g.x.arm}`, r);
        });
      }

      // the A and B anchors: A04's sealed detail hash of the same row and arm (every A and B arm is an A04 arm)
      const centreAnchors = j.rows.map((r, ri) => {
        const ar = a04.rows.find((x) => x.row === r.row);

        if (!ar || ar.id !== r.id) throw new Error(`${r.row}: no A04 row ${r.id}`);

        const checked = arms[ri]!.filter((x) => x.cls !== 'C').map((x) => {
          const y = ar.arms.find((z) => z.arm === x.arm);
          const f = armFiguresD(x, centres.get(`${ri}|${x.arm}`)!, sessionIndex) as { detailHash?: string };

          return { arm: x.arm, a04: !!y, idEqual: y?.id === x.id, detailHashEqual: !!y && y.figures.detailHash === f.detailHash };
        });
        const bad = checked.filter((c) => !(c.a04 && c.idEqual && c.detailHashEqual));

        if (bad.length) throw new Error(`${r.row}: A/B centres ≠ A04's sealed S1 record: ${bad.map((b) => b.arm).join(', ')}`);
        return { row: r.row, a04Record: rel(a04RecordFile('S1', a04JobNameOf('S1', j.key, 'D24'))), armsChecked: checked.length, identical: true };
      });

      // the instrument on the predeclared arms
      const fams = j.rows.map((r) => familiesOfRow(r));
      const plans = j.rows.flatMap((r, ri) =>
        (j.instrumented[r.row] ?? []).map((label) => {
          const x = arms[ri]!.find((a) => a.arm === label);

          if (!x) throw new Error(`${r.row}: no arm ${label}`);

          const cf = policyFamilies(fams[ri]!, x);

          return { ri, x, cf, items: instrumentItems(x.candidate, cf) };
        })
      );
      const evidence = new Map<string, ReturnType<typeof evidenceOf>>();

      for (const group of chunked(plans, INSTRUMENT_CHUNK)) {
        lab.stage = `${j.stage} ${j.key}: instrument ${evidence.size}/${plans.length}`;

        const recs = (await lab.evalMany(group.flatMap((p) => p.items) as never, `${j.stage} ${j.key} instrument`)) as unknown as PRec[];
        let at = 0;

        for (const p of group) {
          const rs = recs.slice(at, at + p.items.length);

          at += p.items.length;
          requested += p.items.length;

          const c = centres.get(`${p.ri}|${p.x.arm}`)!;

          if (c.error) throw new Error(`${j.key} ${p.x.arm}: an instrumented arm's centre failed`);
          if (!sameCentre(c, rs[0]!)) throw new Error(`${j.rows[p.ri]!.row} ${p.x.arm}: the instrument's centre differs from the detail centre`);
          evidence.set(`${p.ri}|${p.x.arm}`, evidenceOf(p.x.candidate, p.cf, rs));
        }
      }

      // the evidence anchors: OFF = A03's sealed evidence; an instrumented B arm A04 instrumented = A04's sealed evidence
      const evidenceAnchors = plans
        .filter((p) => p.x.cls !== 'C')
        .map((p) => {
          const r = j.rows[p.ri]!;
          const e = evidence.get(`${p.ri}|${p.x.arm}`)!;

          if (p.x.cls === 'A') {
            const o = offIdentity(r, e);

            return { row: r.row, arm: p.x.arm, against: 'A03', identical: o.identical, differing: o.differing };
          }

          const y = a04.rows.find((x) => x.row === r.row)!.arms.find((z) => z.arm === p.x.arm)!;

          if (!y.instrumented) return { row: r.row, arm: p.x.arm, against: 'none (A04 did not instrument this arm)', identical: null, differing: [] };

          const a = withoutCentre(e);
          const keys = Object.keys(a);
          const differing = keys.filter((k) => textOf(a[k] ?? null) !== textOf((y.evidence as Record<string, unknown>)[k] ?? null));

          return { row: r.row, arm: p.x.arm, against: 'A04', identical: differing.length === 0, differing };
        });
      const badE = evidenceAnchors.filter((x) => x.identical === false);

      if (badE.length) throw new Error(`instrument ≠ sealed evidence: ${badE.map((b) => `${b.row} ${b.arm} vs ${b.against} [${b.differing.join(', ')}]`).join('; ')}`);

      const rowsOut = j.rows.map((r, ri) => {
        const off = centres.get(`${ri}|OFF`)!;

        return {
          row: r.row,
          pool: r.pool,
          role: r.role,
          size: r.size,
          category: r.category,
          key: r.key,
          id: r.id,
          a03: r.a03,
          centreAnchor: centreAnchors[ri],
          arms: arms[ri]!.map((x) => {
            const c = centres.get(`${ri}|${x.arm}`)!;
            const e = evidence.get(`${ri}|${x.arm}`);
            const b = x.base ? centres.get(`${ri}|${x.base}`)! : null;

            return {
              arm: x.arm,
              cls: x.cls,
              kind: x.kind,
              book: x.book,
              days: x.days,
              cooldown: x.cooldown,
              base: x.base,
              cap: capLabel(x.cap),
              cd: cooldownLabel(x.cd),
              id: x.id,
              figures: armFiguresD(x, c, sessionIndex),
              versusOff: x.cls === 'B' ? versusOff(off, c) : null,
              versusB: x.cls === 'C' && b ? versusB(b, c, Object.keys(x.cd?.books ?? {})) : null,
              participation: c.error ? null : participationOf(c as unknown as PRec),
              qualifiedCentre: centreRiskQualified(c),
              instrumented: !!e,
              evidence: e ? withoutCentre(e) : null
            };
          })
        };
      });
      const c = computeOf(lab, fresh0, hits0, t0);
      const rec = {
        ...headerOf(j.stage, j.job, ctx),
        key: j.key,
        topology: topologyId(j.topology),
        tieOrder: j.topology.tieOrder,
        planned,
        requested,
        evidenceAnchors,
        rows: rowsOut,
        compute: c,
        finished: new Date().toISOString()
      };

      sealA04D(out, rec, `${j.stage} ${j.key}`);
      ledgerOf({
        stage: j.stage,
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: plans.length,
        planned,
        requested,
        c,
        paritySubjects: ctx.paritySubjects,
        resumed: j.resume,
        attestation: ctx.attestation,
        record: rel(out)
      });
      return rec;
    }
  });
};

// ----- the fold jobs (chronology) -----

export interface FoldConfig {
  bank: 'fold primaries' | 'plain-D1';
  cut: CutoffKey;
  members: { symbol: string; cfg: Cfg }[];
  memberLabels: { symbol: string; label: string; id: string }[];
}

const sessionsAfter = (dates: readonly string[], boundary: string) => dates.filter((d) => d > boundary);

export const sliceSessionsOfA04D = (cut: CutoffKey) => {
  const pins = readPins();
  const prev = { C19: 'D19', C21: 'D21', C23: 'D23' } as const;
  const next = { C19: 'D21', C21: 'D23', C23: 'D24' } as const;
  const k = cut as 'C19' | 'C21' | 'C23';

  return pins.symbols.DE.doors[next[k]].sessions - pins.symbols.DE.doors[prev[k]].sessions;
};

// the slice items of one arm: the detail centre and the risk centre with the boundary and the close-series chunks (flat:
// funding from the first slice session, on every item)
export const sliceItems = (candidate: PoolCandidate, boundary: string, dates: readonly string[] | null, flatFrom: string | null) => {
  const fund: PoolEvalOptions = flatFrom ? { fundFrom: flatFrom } : {};
  const chunks = dates ? chunked(dates, closeChunk) : [];

  const opts: PoolEvalOptions = { ...baseOptions, ...fund, boundaries: [boundary] };

  // A03/A04's fold items exactly (stages.ts foldItems / foldItemsCapped) without the report-only selection neighbourhood:
  // the detail centre, the plain risk centre (its period gives the slice), the close-series chunks
  return {
    chunks,
    items: [
      { pool: candidate, options: opts, detail: true, risk: true },
      { pool: candidate, options: opts, risk: true },
      ...chunks.map((ch) => ({ pool: candidate, options: { ...baseOptions, ...fund, boundaries: ch } }))
    ] as { pool: PoolCandidate; options: PoolEvalOptions; risk?: true; detail?: boolean }[]
  };
};

// the parts of a fold job on its door (the training gates of the cutoff trained on it; the slice of the cutoff it is the
// outer door of)
export const foldParts = (door: FoldDoor) => ({
  training: (Object.entries(trainingDoorOf) as [CutoffKey, string][]).filter(([, d]) => d === door).map(([c]) => c),
  slice: folds.filter((f) => f.door === door).map((f) => f.cut as CutoffKey)
});

export const foldJobPlannedA04D = (door: FoldDoor, configs: readonly FoldConfig[], topology: PoolTopology) => {
  const ids = topology.books.map((b) => b.id);
  const parts = foldParts(door);
  let n = 0;

  for (const c of configs) {
    const base = poolCandidateOf(topology, c.members);
    const all = c.bank === 'fold primaries' ? chronoArms(base, ids) : commonChronoArms(base, ids);

    if (parts.training.includes(c.cut)) n += all.length;
    if (parts.slice.includes(c.cut)) {
      const k = 2 + Math.ceil(sliceSessionsOfA04D(c.cut) / closeChunk);

      n += all.length * k; // legacy
      if (c.bank === 'fold primaries') n += commonChronoArms(base, ids).length * k; // flat start
    }
  }
  return n;
};

// G_T, the pooled training gate (A04C): training net > 0, marked DD ≤ $40k, principal loss (liq) ≤ $25k, banked DD (liq)
// ≤ $25k, every book funded
export const trainingGate = (r: DRec, books: number) => {
  if (r.error) return { pass: false, reasons: ['error'] };

  const reasons: string[] = [];

  if (!(r.net > 0)) reasons.push('net ≤ 0');
  if (!(r.dd <= ceiling)) reasons.push('marked DD > $40,000');
  if (!(r.envelope!.principalLossLiquidation <= principalLossLimit)) reasons.push('principal loss > $25,000');
  if (!(r.envelope!.bankedDdLiquidation <= bankedDdLimit)) reasons.push('banked DD > $25,000');
  if (r.funded.length !== books) reasons.push('not every book funded');
  return { pass: reasons.length === 0, reasons };
};

export interface FoldJobA04D {
  stage: string; // F19 | F21 | F23 | F24
  key: string;
  topology: PoolTopology;
  door: FoldDoor;
  configs: FoldConfig[];
  job: string;
  resume: boolean;
}

const a03FoldRecord = (key: string, cut: string) => {
  const f = folds.find((x) => x.cut === cut)!;

  return a03RecordFile('S5-CH', a03JobNameOf('S5CH', key, f.door, `-${cut}`));
};
const a04FoldRecord = (key: string, cut: string) => {
  const f = folds.find((x) => x.cut === cut)!;

  return a04RecordFile('S2-CH', a04JobNameOf('S2CH', key, f.door, `-${cut}`));
};

export const runFoldJobA04D = async (j: FoldJobA04D) => {
  const out = recordFileA04D(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const ids = j.topology.books.map((b) => b.id);
  const domain = poolDomainOfA04D(j.topology, j.configs.flatMap((c) => c.members));
  const planned = foldJobPlannedA04D(j.door, j.configs, j.topology);
  const parts = foldParts(j.door);

  return withA04DJob({
    stage: j.stage,
    job: j.job,
    resume: j.resume,
    definition: {
      key: j.key,
      door: j.door,
      parts,
      configs: j.configs.map((c) => ({ bank: c.bank, cut: c.cut, members: c.memberLabels })),
      planned
    },
    symbols,
    door: j.door,
    domain,
    planned,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dateIndex = new Map(ctx.door.dates.map((d, i) => [d, i]));
      const sessionIndex = (d: string) => dateIndex.get(d)!;
      let requested = 0;
      const training: Record<string, unknown>[] = [];
      const slices: Record<string, unknown>[] = [];

      for (const c of j.configs) {
        const base = poolCandidateOf(j.topology, c.members);
        const arms = c.bank === 'fold primaries' ? chronoArms(base, ids) : commonChronoArms(base, ids);

        // the training gates on this (training) door
        if (parts.training.includes(c.cut)) {
          lab.stage = `${j.stage} ${j.key} ${c.cut} ${c.bank}: training`;

          const recs = (await lab.evalMany(
            arms.map((a) => ({ pool: a.candidate, options: baseOptions, risk: true, detail: true })) as never,
            `${j.stage} ${j.key} ${c.cut} training`
          )) as unknown as DRec[];

          requested += arms.length;
          arms.forEach((a, i) => {
            const r = recs[i]!;

            if (!r.error && r.id !== a.id) throw new Error(`${j.key} ${c.cut} ${a.arm}: record ${r.id} is not ${a.id}`);
            if (!r.error) checkEnvelope(r.envelope, `${j.key} ${c.cut} ${a.arm} training`);
            training.push({
              bank: c.bank,
              cut: c.cut,
              arm: a.arm,
              cls: a.cls,
              id: a.id,
              gate: trainingGate(r, symbols.length),
              figures: armFiguresD(a, r, sessionIndex)
            });
          });
        }

        // the slice on this (outer) door
        if (parts.slice.includes(c.cut)) {
          const fold = folds.find((f) => f.cut === c.cut)!;
          const dates = sessionsAfter(ctx.door.sym[symbols[0]!]!.ds.dates, fold.boundary);

          if (dates[0] !== fold.slice[0] || dates.at(-1) !== fold.slice[1] || dates.length !== sliceSessionsOfA04D(c.cut))
            throw new Error(`${c.cut}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${fold.slice.join('…')}`);

          const conventions: ('legacy' | 'flat')[] = c.bank === 'fold primaries' ? ['legacy', 'flat'] : ['legacy'];

          for (const conv of conventions) {
            const xs = conv === 'legacy' ? arms : commonChronoArms(base, ids);

            for (const a of xs) {
              lab.stage = `${j.stage} ${j.key} ${c.cut} ${c.bank} ${conv}: ${a.arm}`;

              const p = sliceItems(a.candidate, fold.boundary, dates, conv === 'flat' ? fold.slice[0] : null);
              const recs = (await lab.evalMany(p.items as never, `${j.stage} ${j.key} ${c.cut} ${a.arm} ${conv}`)) as unknown as PRec[];
              const detail = recs[0] as unknown as DRec & PRec;
              const centre = recs[1]!;
              const closeEquity: number[] = [];
              const closeDates: string[] = [];

              requested += p.items.length;
              if (detail.error || centre.error) throw new Error(`${j.key} ${c.cut} ${a.arm} ${conv}: the centre failed`);
              if (!detail.error && detail.id !== a.id) throw new Error(`${j.key} ${c.cut} ${a.arm}: record ${detail.id} is not ${a.id}`);
              p.chunks.forEach((ch, k) => {
                const r = recs[2 + k]!;

                if (r.periods.length !== ch.length) throw new Error(`${j.key}: ${r.periods.length} periods for ${ch.length} boundaries`);
                r.periods.forEach((x, i) => {
                  if (x.boundary !== ch[i]) throw new Error(`${j.key}: period ${x.boundary} ≠ ${ch[i]}`);
                  closeDates.push(x.boundary);
                  closeEquity.push(x.equity);
                });
                if (r.net !== centre.net || r.signature !== centre.signature) throw new Error(`${j.key}: a close-series run differs from the centre`);
              });
              if (centre.net !== detail.net || centre.signature !== detail.signature) throw new Error(`${j.key}: the detailed centre differs`);

              const period = centre.periods[0]!;
              const lots = detail.risk.rows;
              const after = (d: string) => d > fold.boundary;
              const sliceLots = lots.filter((x) => after(x.entry) || x.exit === null || after(x.exit));
              const row = {
                label: `${c.cut}:${c.bank === 'fold primaries' ? 'fold primaries' : 'plain-D1'}`,
                id: a.id,
                boundary: fold.boundary,
                boundaryEquity: period.equity,
                sliceNet: period.after,
                sliceDd: period.dd,
                closes: closeDates.map((d, i) => ({ date: d, equity: closeEquity[i]! })),
                lots: lots.map((x) => ({ book: x.book, entry: x.entry, exit: x.exit, net: x.net, mae: x.mae, maeAt: x.maeAt, reason: x.reason, days: x.days }))
              };
              const wholeRun = { net: centre.net, dd: centre.dd, lots: centre.lots, envelope: checkEnvelope(centre.envelope, `${j.key} ${c.cut} centre`), years: centre.years };
              const sliceLotsOut = {
                count: sliceLots.length,
                worstMae: sliceLots.length ? Math.min(...sliceLots.map((x) => x.mae)) : null,
                worstPrincipalLossMarked: sliceLots.length ? Math.max(0, ...sliceLots.map((x) => -x.mae)) : 0,
                participation: participationOf(centre)
              };
              if (conv === 'flat' && period.equity !== 0) throw new Error(`${j.key} ${c.cut} ${a.arm}: a funded lot before the slice under the flat start`);

              slices.push({
                bank: c.bank,
                cut: c.cut,
                convention: conv,
                arm: a.arm,
                cls: a.cls,
                base: a.base,
                cap: capLabel(a.cap),
                cd: cooldownLabel(a.cd),
                id: a.id,
                row,
                wholeRun,
                sliceLots: sliceLotsOut,
                sliceCooldownRefusals: detail.cooldown ?? null,
                figures: armFiguresD(a, detail, sessionIndex),
                requested: p.items.length
              });
            }
          }
        }
      }

      // the anchors of the fold-primary legacy slice (fail closed): OFF = A03's S5-CH; every common B arm = A04's S2-CH
      const anchors: Record<string, unknown>[] = [];

      for (const cut of parts.slice) {
        const s = (arm: string) =>
          slices.find((x) => x.bank === 'fold primaries' && x.cut === cut && x.convention === 'legacy' && x.arm === arm) as
            | { row: unknown; wholeRun: unknown; sliceLots: unknown }
            | undefined;
        const a03 = readSealedA03<{ row: unknown; wholeRun: unknown; sliceLots: unknown }>(a03FoldRecord(j.key, cut));
        const a04 = readSealedA04<{ arms: { arm: string; row: unknown; wholeRun: unknown; sliceLots: unknown }[] }>(a04FoldRecord(j.key, cut));
        const cmp = (x: { row: unknown; wholeRun: unknown; sliceLots: unknown } | undefined, y: { row: unknown; wholeRun: unknown; sliceLots: unknown } | undefined) => ({
          row: !!x && !!y && textOf(x.row) === textOf(y.row),
          wholeRun: !!x && !!y && textOf(x.wholeRun) === textOf(y.wholeRun),
          sliceLots: !!x && !!y && textOf(x.sliceLots) === textOf(y.sliceLots)
        });
        const checks = [
          { cut, arm: 'OFF', against: rel(a03FoldRecord(j.key, cut)), ...cmp(s('OFF'), a03) },
          ...CHRONO_CAPS.map((n) => `common:${n}`).map((arm) => ({ cut, arm, against: rel(a04FoldRecord(j.key, cut)), ...cmp(s(arm), a04.arms.find((y) => y.arm === arm)) }))
        ];

        for (const x of checks)
          if (!(x.row && x.wholeRun && x.sliceLots)) throw new Error(`${j.key} ${cut} ${x.arm} ≠ ${x.against}: ${JSON.stringify(x)}`);
        anchors.push(...checks);
      }

      const c = computeOf(lab, fresh0, hits0, t0);
      const rec = {
        ...headerOf(j.stage, j.job, ctx),
        key: j.key,
        parts,
        basis:
          'slices: a continuous run from 2016-01-04 on the outer door; slice net = marked net at the slice end − marked net at the cutoff close; slice DD = the minute drawdown reset at the cutoff close; flat start = funding from the first slice session (no lot carried in). Training: the arm on its cutoff’s own training door.',
        configs: j.configs.map((x) => ({ bank: x.bank, cut: x.cut, members: x.memberLabels })),
        anchors,
        training,
        slices,
        planned,
        requested,
        compute: c,
        finished: new Date().toISOString()
      };

      sealA04D(out, rec, `${j.stage} ${j.key}`);
      ledgerOf({
        stage: j.stage,
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: training.length + slices.length,
        planned,
        requested,
        c,
        paritySubjects: ctx.paritySubjects,
        resumed: j.resume,
        attestation: ctx.attestation,
        record: rel(out)
      });
      return rec;
    }
  });
};

export { secondaryCeiling };
