// MSD1-A04 stage runners (PROTOCOL.md §6–§8). Each official job evaluates through jobs.ts withA04Job and seals ONE record
// under assignment04/results/<stage>/<job>.json; the ledger accounts every requested evaluation, fresh evaluation,
// archive hit and parity subject. A job whose record exists is never rerun; an interrupted job is resumed by name
// (--resume) and reads its archive back.
//
// POOL JOB (S1, S1-REF, P0-DET; door D24): one pool, all its starting rows.
//   A  centres: every arm of every row as one detail + risk item (the official centre of the arm)
//   R  the frozen two-stage rule (singleRule): per row and capped book, among that book's ten single arms whose centre is
//      risk-qualified (centreRiskQualified), the highest centre net, then the lower centre marked DD, then the shorter
//      duration, then the canonical identity; none qualified = a recorded shortfall (no backfill)
//   B  the instrument (A03's, unchanged: centre, 10 bps, 2 × 128 selection and 3 × 128 confirmation joint Latin-hypercube
//      rows — the SAME rows as A03, matched across arms —, Q1–Q6, robust = (P50 + P10)/2) on the OFF arm, the ten common
//      arms and the rule's single arms; the cap is FIXED within an arm (every draw carries the arm's cap: robustness
//      conditional on the cap; duration sensitivity only through the grid)
//   checks (fail closed, nothing sealed): every record is its arm's identity; the instrument's centre = the detail centre
//      (net, signature, DD, lots, envelope); the OFF arm's evidence = A03's sealed evidence of that configuration, field
//      by field (byte-identical store encoding)
// FOLD JOB (S2-CH, S2-RM; doors D21, D23, D24): one pool, one cutoff, the fold configuration (A03's members), arms OFF and
//   the ten common caps, each with A03's fold structure exactly (detail centre, centre, the selection draws with the
//   boundary period, the close chunks); the OFF arm = A03's sealed fold record (row, slice lots, neighbourhood, whole run).
import fs from 'node:fs';
import path from 'node:path';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { readPins } from '../multi-security-d1-pool/doors.ts';
import { type PoolCandidate, type PoolEvalOptions, candidateId } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { topologyId } from '../d1-pools/topology.ts';
import type { CapConfigOf } from '../d1-hold-cap/config.ts';
import { capLabel } from '../d1-hold-cap/config.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import { type FoldCandidate, poolCandidateOf } from '../multi-security-d1-pool-a03/candidates.ts';
import {
  type FamilyDraws,
  a03Families,
  blockOf,
  familyNames,
  poolFamily,
  unitsA03
} from '../multi-security-d1-pool-a03/instrument.ts';
import { type PRec, evidenceOf, instrumentItems, participationOf } from '../multi-security-d1-pool-a03/evidence.ts';
import { jobNameOf as a03JobNameOf } from '../multi-security-d1-pool-a03/jobs.ts';
import { recordFile as a03RecordFile } from '../multi-security-d1-pool-a03/stages.ts';
import { readSealedA03 } from '../multi-security-d1-pool-a03/records.ts';
import { type A04Door } from './doors.ts';
import { type StartRow, armsOf, withCap } from './population.ts';
import { type DRec, armFigures, centreRiskQualified, versusOff } from './metrics.ts';
import { SMOKE, poolDomainOf, withA04Job } from './jobs.ts';
import {
  CENTRE_CHUNK,
  GRID,
  INSTRUMENT_CHUNK,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a04Results,
  baseOptions,
  ceiling,
  closeChunk,
  folds,
  secondaryCeiling
} from './context.ts';
import { appendLedger, codeDigestA04, headCommit, rel, sealA04, textOf } from './records.ts';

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
  codeDigest: codeDigestA04(),
  head: headCommit()
});

export const recordFile = (stage: string, job: string) => path.join(a04Results, stage, `${job}.json`);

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

// ----- the instrument of a capped arm (A03's families; every draw carries the arm's fixed cap) -----

export const cappedFamilies = (fams: readonly FamilyDraws[], cap: CapConfigOf | null): FamilyDraws[] =>
  cap
    ? fams.map((f) => ({
        ...f,
        draws: f.draws.map((d) => {
          const c = withCap(d.candidate, cap);

          return { ...d, candidate: c, id: candidateId(c) };
        })
      }))
    : [...fams];

const familiesOfRow = (r: StartRow) => a03Families(r.topology, r.members, r.id);
export const instrumentSize = (r: StartRow) => instrumentItems(r.candidate, familiesOfRow(r)).length;
export const instrumentedUpperBound = (r: StartRow) => 1 + GRID.length + (r.size > 1 ? r.size : 0);
export const poolJobPlanned = (rows: readonly StartRow[]) =>
  rows.reduce((a, r) => a + armsOf(r).length + instrumentedUpperBound(r) * instrumentSize(r), 0);

// ----- the frozen two-stage rule (brief §4.3) -----

export interface RuleCandidate {
  days: number;
  id: string;
  net: number;
  dd: number;
  qualified: boolean;
}

export const singleRule = (cands: readonly RuleCandidate[]) => {
  const q = cands.filter((c) => c.qualified);
  const sorted = [...q].sort(
    (a, b) => b.net - a.net || a.dd - b.dd || a.days - b.days || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );

  return {
    chosen: sorted[0] ?? null,
    qualifiedDurations: q.map((c) => c.days),
    shortfall:
      q.length === 0
        ? 'no centre-risk-qualified duration for this book: no single-book arm instrumented (no backfill)'
        : null
  };
};

// ----- A03's sealed evidence of a configuration (the OFF identity) -----

const a03Cache = new Map<string, Map<string, Record<string, unknown>>>();
const a03EvidenceOf = (r: StartRow): Record<string, unknown> => {
  const files =
    r.role === 'reference'
      ? [a03RecordFile('S3-REF', a03JobNameOf('S3REF', r.pool, 'D24'))]
      : [
          a03RecordFile('S3', a03JobNameOf('S3', r.pool, 'D24')),
          a03RecordFile('S4', a03JobNameOf('S4', r.pool, 'D24'))
        ];
  const key = files.join('|');
  let m = a03Cache.get(key);

  if (!m) {
    m = new Map();
    for (const f of files)
      for (const c of readSealedA03<{ configurations: Record<string, unknown>[] }>(f).configurations)
        m.set(c.id as string, c);
    a03Cache.set(key, m);
  }

  const e = m.get(r.id);

  if (!e) throw new Error(`${r.row}: no sealed A03 evidence for ${r.id}`);
  return e;
};

export const offIdentity = (r: StartRow, e: Record<string, unknown>) => {
  const a = a03EvidenceOf(r);
  const keys = Object.keys(e);
  const differing = keys.filter((k) => textOf(e[k] ?? null) !== textOf(a[k] ?? null));

  return { configuration: r.id, fields: keys.length, differing, identical: differing.length === 0 };
};

// ----- the pool job -----

export interface PoolJobA04 {
  stage: string; // S1 | S1-REF | P0-DET
  key: string; // pool key (or the symbol of the references)
  topology: PoolTopology;
  rows: StartRow[];
  job: string;
  resume: boolean;
  stopAfterFresh?: number;
  batchSize?: number;
  definition?: Record<string, unknown>;
}

// the evidence without its compact centre (the arm's figures carry the centre; the instrument's centre = the detail
// centre is checked before sealing)
const withoutCentre = (e: ReturnType<typeof evidenceOf>) => {
  const x: Record<string, unknown> = { ...e };

  delete x.centre;
  return x;
};

const sameCentre = (x: DRec, y: PRec) =>
  x.net === y.net &&
  x.signature === y.signature &&
  x.dd === y.dd &&
  x.lots === y.lots &&
  textOf(x.envelope ?? null) === textOf(y.envelope ?? null);

export const runPoolJob = async (j: PoolJobA04) => {
  const out = recordFile(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const planned = poolJobPlanned(j.rows);
  const domain = poolDomainOf(
    j.topology,
    j.rows.flatMap((r) => r.members),
    true
  );
  const arms = j.rows.map((r) => armsOf(r));

  return withA04Job({
    stage: j.stage,
    job: j.job,
    resume: j.resume,
    definition: {
      key: j.key,
      topology: topologyId(j.topology),
      tieOrder: j.topology.tieOrder,
      rows: j.rows.map((r) => ({ row: r.row, id: r.id })),
      arms: arms.map((a) => a.map((x) => x.id)),
      grid: GRID,
      rule: 'single-book: centre-risk-qualified, max centre net, then lower centre marked DD, then shorter duration, then identity',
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

      // A: every arm's centre (detail + risk)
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
          centres.set(`${g.ri}|${g.x.id}`, r);
        });
      }

      // R: the two-stage rule per row and capped book
      const rules = j.rows.map((r, ri) =>
        r.size > 1
          ? Object.fromEntries(
              r.bookIds.map((b) => {
                const cands = arms[ri]!.filter((x) => x.kind === 'single' && x.book === b).map((x) => {
                  const c = centres.get(`${ri}|${x.id}`)!;

                  return {
                    days: x.days!,
                    id: x.id,
                    net: c.error ? -Infinity : c.net,
                    dd: c.error ? Infinity : c.dd,
                    qualified: centreRiskQualified(c)
                  };
                });

                return [b, singleRule(cands)];
              })
            )
          : {}
      );
      const instrumented = j.rows.map((_r, ri) =>
        arms[ri]!.filter(
          (x) =>
            x.kind !== 'single' ||
            (rules[ri] as Record<string, ReturnType<typeof singleRule>>)[x.book!]!.chosen?.id === x.id
        )
      );

      // B: the instrument
      const fams = j.rows.map((r) => familiesOfRow(r));
      const plans = instrumented.flatMap((xs, ri) =>
        xs.map((x) => {
          const cf = cappedFamilies(fams[ri]!, x.cap);

          return { ri, x, cf, items: instrumentItems(x.candidate, cf) };
        })
      );
      const evidence = new Map<string, ReturnType<typeof evidenceOf>>();

      for (const group of chunked(plans, INSTRUMENT_CHUNK)) {
        lab.stage = `${j.stage} ${j.key}: instrument ${evidence.size}/${plans.length}`;

        const recs = (await lab.evalMany(
          group.flatMap((p) => p.items) as never,
          `${j.stage} ${j.key} instrument`
        )) as unknown as PRec[];
        let at = 0;

        for (const p of group) {
          const rs = recs.slice(at, at + p.items.length);

          at += p.items.length;
          requested += p.items.length;

          const c = centres.get(`${p.ri}|${p.x.id}`)!;

          if (c.error) throw new Error(`${j.key} ${p.x.arm}: an instrumented arm's centre failed`);
          if (!sameCentre(c, rs[0]!))
            throw new Error(`${j.rows[p.ri]!.row} ${p.x.arm}: the instrument's centre differs from the detail centre`);
          evidence.set(`${p.ri}|${p.x.id}`, evidenceOf(p.x.candidate, p.cf, rs));
        }
      }

      // the OFF identity against A03's sealed evidence (fail closed)
      const identity = j.rows.map((r, ri) => offIdentity(r, evidence.get(`${ri}|${r.id}`)!));
      const bad = identity.filter((x) => !x.identical);

      if (bad.length)
        throw new Error(
          `OFF ≠ A03 sealed evidence: ${bad.map((b) => `${b.configuration} [${b.differing.join(', ')}]`).join('; ')}`
        );

      const rowsOut = j.rows.map((r, ri) => {
        const off = centres.get(`${ri}|${r.id}`)!;

        return {
          row: r.row,
          pool: r.pool,
          role: r.role,
          size: r.size,
          category: r.category,
          copx: r.copx,
          key: r.key,
          id: r.id,
          a03: r.a03,
          offIdentity: identity[ri],
          singleRule: rules[ri],
          arms: arms[ri]!.map((x) => {
            const c = centres.get(`${ri}|${x.id}`)!;
            const e = evidence.get(`${ri}|${x.id}`);
            const ev = e ? withoutCentre(e) : null;

            return {
              arm: x.arm,
              kind: x.kind,
              book: x.book,
              days: x.days,
              cap: capLabel(x.cap),
              id: x.id,
              figures: armFigures(x, c, sessionIndex),
              versusOff: x.kind === 'off' ? null : versusOff(off, c),
              participation: c.error ? null : participationOf(c as unknown as PRec),
              instrumented: !!e,
              evidence: ev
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
        rows: rowsOut,
        compute: c,
        finished: new Date().toISOString()
      };

      sealA04(out, rec, `${j.stage} ${j.key}`);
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

// ----- the fold job (chronology) -----

export interface FoldJobA04 {
  stage: string; // S2-CH | S2-RM
  key: string;
  topology: PoolTopology;
  cut: CutoffKey;
  members: FoldCandidate[];
  label: string; // A03's label: 'fold primaries' or the role-matched configuration key
  a03Stage: 'S5-CH' | 'S5-RM'; // the sealed A03 record of the OFF arm
  a03Job: string;
  job: string;
  resume: boolean;
}

const sessionsAfter = (dates: readonly string[], boundary: string) => dates.filter((d) => d > boundary);

export const sliceSessionsOf = (cut: CutoffKey) => {
  const pins = readPins();
  const prev = { C19: 'D19', C21: 'D21', C23: 'D23' } as const;
  const next = { C19: 'D21', C21: 'D23', C23: 'D24' } as const;
  const k = cut as 'C19' | 'C21' | 'C23';

  return pins.symbols.COPX.doors[next[k]].sessions - pins.symbols.COPX.doors[prev[k]].sessions;
};

// A03's foldItems with the arm's cap on the centre and on every draw
export const foldItemsCapped = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  boundary: string,
  dates: readonly string[] | null,
  cap: CapConfigOf | null
) => {
  const base = poolCandidateOf(topology, members);
  const candidate = withCap(base, cap);
  const id = candidateId(candidate);
  const opts: PoolEvalOptions = { ...baseOptions, boundaries: [boundary] };
  const fams = familyNames()
    .filter((f) => f.role === 'select')
    .map((f) => poolFamily(topology, members, candidateId(base), unitsA03(f.role, f.rep), blockOf, f));
  const seen = new Set<string>();
  const unique = cappedFamilies(fams, cap)
    .flatMap((f) => f.draws)
    .filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
  const chunks = dates ? chunked(dates, closeChunk) : [];
  const items: { pool: PoolCandidate; options: PoolEvalOptions; risk?: true; detail?: boolean }[] = [
    { pool: candidate, options: opts, detail: true, risk: true },
    { pool: candidate, options: opts, risk: true },
    ...unique.map((d) => ({ pool: d.candidate, options: opts, risk: true as const })),
    ...chunks.map((ch) => ({ pool: candidate, options: { ...baseOptions, boundaries: ch } }))
  ];

  return { candidate, id, unique, chunks, items };
};

export const foldArms = (topology: PoolTopology): { arm: string; days: number | null; cap: CapConfigOf | null }[] => {
  const ids = topology.books.map((b) => b.id);

  return [
    { arm: 'OFF', days: null, cap: null },
    ...GRID.map((n) => ({
      arm: `common:${n}`,
      days: n,
      cap: { version: 1 as const, books: Object.fromEntries(ids.map((b) => [b, { mode: 'on' as const, days: n }])) }
    }))
  ];
};

export const foldJobPlanned = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  cut: CutoffKey
) => {
  const fold = folds.find((f) => f.cut === cut)!;

  return (
    foldArms(topology).length *
    (foldItemsCapped(topology, members, fold.boundary, null, null).items.length +
      Math.ceil(sliceSessionsOf(cut) / closeChunk))
  );
};

export const runFoldJob = async (j: FoldJobA04) => {
  const fold = folds.find((f) => f.cut === j.cut)!;
  const out = recordFile(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const members = symbols.map((s) => {
    const m = j.members.find((x) => x.symbol === s);

    if (!m) throw new Error(`${j.key} ${j.cut}: no fold candidate for ${s}`);
    return { symbol: s, cfg: m.cfg };
  });
  const domain = poolDomainOf(j.topology, members, true);
  const armsF = foldArms(j.topology);
  const planned = foldJobPlanned(j.topology, members, j.cut);
  const sliceSessions = sliceSessionsOf(j.cut);
  const a03 = readSealedA03<Record<string, unknown> & { row: Record<string, unknown> }>(
    a03RecordFile(j.a03Stage, j.a03Job)
  );

  return withA04Job({
    stage: j.stage,
    job: j.job,
    resume: j.resume,
    definition: {
      key: j.key,
      cut: j.cut,
      door: fold.door,
      boundary: fold.boundary,
      label: j.label,
      members: j.members.map((m) => ({ symbol: m.symbol, role: m.role, id: m.id, label: m.label })),
      arms: armsF.map((a) => foldItemsCapped(j.topology, members, fold.boundary, null, a.cap).id),
      planned
    },
    symbols,
    door: fold.door as A04Door,
    domain,
    planned,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dates = sessionsAfter(ctx.door.sym[symbols[0]!]!.ds.dates, fold.boundary);
      const dateIndex = new Map(ctx.door.dates.map((d, i) => [d, i]));
      const sessionIndex = (d: string) => dateIndex.get(d)!;

      if (dates[0] !== fold.slice[0] || dates.at(-1) !== fold.slice[1] || dates.length !== sliceSessions)
        throw new Error(`${j.cut}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${fold.slice.join('…')}`);

      let requested = 0;
      const armsOut = [];

      for (const a of armsF) {
        lab.stage = `${j.stage} ${j.key} ${j.cut}: ${a.arm}`;

        const p = foldItemsCapped(j.topology, members, fold.boundary, dates, a.cap);
        const recs = (await lab.evalMany(
          p.items as never,
          `${j.stage} ${j.key} ${j.cut} ${a.arm}`
        )) as unknown as PRec[];
        let at = 0;
        const detail = recs[at++] as unknown as DRec & PRec;
        const centre = recs[at++]!;
        const nb = p.unique.map(() => recs[at++]!);
        const closeEquity: number[] = [];
        const closeDates: string[] = [];

        requested += p.items.length;
        if (detail.error || centre.error) throw new Error(`${j.key} ${j.cut} ${a.arm}: the centre failed`);
        for (const ch of p.chunks) {
          const r = recs[at++]!;

          if (r.periods.length !== ch.length)
            throw new Error(`${j.key}: ${r.periods.length} periods for ${ch.length} boundaries`);
          r.periods.forEach((x, i) => {
            if (x.boundary !== ch[i]) throw new Error(`${j.key}: period ${x.boundary} ≠ ${ch[i]}`);
            closeDates.push(x.boundary);
            closeEquity.push(x.equity);
          });
          if (r.net !== centre.net || r.signature !== centre.signature)
            throw new Error(`${j.key}: a close-series run differs from the centre`);
        }
        if (centre.net !== detail.net || centre.signature !== detail.signature)
          throw new Error(`${j.key}: the detailed centre differs`);

        const period = centre.periods[0]!;
        const lots = detail.risk.rows;
        const after = (d: string) => d > fold.boundary;
        const sliceLots = lots.filter((x) => after(x.entry) || x.exit === null || after(x.exit));
        const sliceDds = nb.map((r) => (r.error ? Infinity : r.periods[0]!.dd)).sort((u, v) => u - v);
        const sliceNets = nb.map((r) => (r.error ? -Infinity : r.periods[0]!.after)).sort((u, v) => u - v);
        const k40 = sliceDds.filter((d) => d > ceiling).length;
        const k35 = sliceDds.filter((d) => d > secondaryCeiling).length;
        const q = (xs: number[], f: number) => quantile(xs.filter(Number.isFinite), f);
        const row = {
          label: `${j.cut}:${j.label}`,
          id: p.id,
          boundary: fold.boundary,
          boundaryEquity: period.equity,
          sliceNet: period.after,
          sliceDd: period.dd,
          closes: closeDates.map((d, i) => ({ date: d, equity: closeEquity[i]! })),
          lots: lots.map((x) => ({
            book: x.book,
            entry: x.entry,
            exit: x.exit,
            net: x.net,
            mae: x.mae,
            maeAt: x.maeAt,
            reason: x.reason,
            days: x.days
          }))
        };
        const wholeRun = {
          net: centre.net,
          dd: centre.dd,
          lots: centre.lots,
          envelope: checkEnvelope(centre.envelope, `${j.key} ${j.cut} centre`),
          years: centre.years
        };
        const sliceLotsOut = {
          count: sliceLots.length,
          worstMae: sliceLots.length ? Math.min(...sliceLots.map((x) => x.mae)) : null,
          worstPrincipalLossMarked: sliceLots.length ? Math.max(0, ...sliceLots.map((x) => -x.mae)) : 0,
          participation: participationOf(centre)
        };
        const neighbourhood = {
          note: 'report-only (standard §5.9): the A03 selection draws of this fold configuration replayed over the slice, DD reset at the cutoff close',
          n: nb.length,
          failed: nb.filter((r) => r.error).length,
          breaches40: k40,
          share40: nb.length ? k40 / nb.length : 0,
          wilson40: wilson(k40, nb.length),
          breaches35: k35,
          medianSliceDd: q(sliceDds, 0.5),
          worstSliceDd: sliceDds.at(-1) ?? null,
          medianSliceNet: q(sliceNets, 0.5),
          p10SliceNet: q(sliceNets, 0.1)
        };
        const capSlice = sliceLots.filter(
          (x) => x.exit !== null && after(x.exit) && x.reason === 'unconditional maximum hold'
        );

        armsOut.push({
          arm: a.arm,
          days: a.days,
          cap: capLabel(a.cap),
          id: p.id,
          row,
          wholeRun,
          sliceLots: sliceLotsOut,
          nextSliceNeighbourhood: neighbourhood,
          sliceCapExits: { n: capSlice.length, net: capSlice.reduce((s, x) => s + x.net, 0) },
          figures: armFigures(
            {
              arm: a.arm,
              kind: a.cap ? 'common' : 'off',
              book: null,
              days: a.days,
              cap: a.cap,
              candidate: p.candidate,
              id: p.id
            },
            detail,
            sessionIndex
          ),
          requested: p.items.length
        });
      }

      // the OFF arm = A03's sealed fold record (row, whole run, slice lots, neighbourhood)
      const off = armsOut[0]!;
      const cmp = {
        row: textOf(off.row) === textOf({ ...a03.row }),
        wholeRun: textOf(off.wholeRun) === textOf(a03.wholeRun),
        sliceLots: textOf(off.sliceLots) === textOf(a03.sliceLots),
        neighbourhood: textOf(off.nextSliceNeighbourhood) === textOf(a03.nextSliceNeighbourhood)
      };

      if (!Object.values(cmp).every(Boolean))
        throw new Error(`${j.key} ${j.cut} OFF ≠ A03 ${j.a03Job}: ${JSON.stringify(cmp)}`);

      const c = computeOf(lab, fresh0, hits0, t0);
      const rec = {
        ...headerOf(j.stage, j.job, ctx),
        key: j.key,
        cut: j.cut,
        slice: fold.slice,
        boundary: fold.boundary,
        basis:
          'continuous run from 2016-01-04 on the fold door; slice net = marked net at the slice end − marked net at the cutoff close; slice DD = the minute drawdown reset at the cutoff close; the cap applied identically at every cutoff',
        configuration: j.label,
        members: j.members.map((m) => ({
          symbol: m.symbol,
          role: m.role,
          primary: m.primary,
          label: m.label,
          id: m.id
        })),
        offIdentity: { a03Record: rel(a03RecordFile(j.a03Stage, j.a03Job)), ...cmp },
        arms: armsOut,
        planned,
        requested,
        compute: c,
        finished: new Date().toISOString()
      };

      sealA04(out, rec, `${j.stage} ${j.key} ${j.cut}`);
      ledgerOf({
        stage: j.stage,
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: armsF.length,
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
