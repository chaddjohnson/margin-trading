// MSD1-A03 stage runners (PROTOCOL.md §8–§10). Each official job evaluates through jobs.ts withA03Job and seals ONE
// record under assignment03/results/<stage>/<job>.json; the ledger (assignment03/results/ledger.jsonl) accounts every
// requested evaluation, fresh evaluation, archive hit and parity subject. A job whose record exists is never rerun; an
// interrupted job is resumed by name (--resume) and reads its archive back (no evaluation is lost or duplicated).
import fs from 'node:fs';
import path from 'node:path';
import type { EvalLab } from '../gpu-backend/lab.ts';
import { checkEnvelope } from '../gpu-backend/lab.ts';
import { wilson } from '../vg-d1-growth-diagnostic/risk.ts';
import { quantile } from '../vg-d1-growth-joint/fitness.ts';
import { readPins } from '../multi-security-d1-pool/doors.ts';
import { chain } from '../vg-l0-n-successor/sequential.ts';
import type { PoolCandidate, PoolEvalOptions } from '../d1-pools/config.ts';
import { candidateId } from '../d1-pools/config.ts';
import type { PoolTopology } from '../d1-pools/topology.ts';
import { topologyId } from '../d1-pools/topology.ts';
import type { PoolDRec } from '../d1-pools/evaluate.ts';
import type { Cfg } from '../multi-security-d1-pool/space.ts';
import type { CutoffKey } from '../multi-security-d1-pool/context.ts';
import {
  type Configuration,
  type FoldCandidate,
  type FoldRole,
  type Role,
  assertWithinCap,
  foldCandidate,
  foldPrimary,
  frozenOf,
  poolCandidateOf
} from './candidates.ts';
import {
  type FamilyDraws,
  a01Families,
  a03Families,
  familyNames,
  poolFamily,
  unitsA03,
  blockOf
} from './instrument.ts';
import { type ConfigEvidence, type Item, type PRec, evidenceOf, instrumentItems, participationOf } from './evidence.ts';
import { PARITY_SUBJECTS, SMOKE, jobNameOf, poolDomainOf, withA03Job } from './jobs.ts';
import {
  type A03Door,
  PROTOCOL_ID,
  PROTOCOL_VERSION,
  a03Results,
  baseOptions,
  ceiling,
  closeChunk,
  copxCosts,
  folds,
  reportStresses,
  secondaryCeiling,
  stress10
} from './context.ts';
import { appendLedger, codeDigestA03, headCommit, rel, sealA03 } from './records.ts';

export const membersOf = (symbols: readonly string[], roles: Record<string, Role>) =>
  symbols.map((s) => ({ symbol: s, cfg: frozenOf(s, roles[s]!).cfg }));

export interface ConfigPlan {
  key: string;
  roles: Record<string, string>;
  topology: PoolTopology;
  members: { symbol: string; cfg: Cfg }[];
  candidate: PoolCandidate;
  id: string;
  fams: FamilyDraws[];
  items: Item[];
  meta: Record<string, unknown>;
}

export const planConfiguration = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  key: string,
  roles: Record<string, string>,
  mode: 'a03' | 'a01',
  meta: Record<string, unknown> = {}
): ConfigPlan => {
  const candidate = poolCandidateOf(topology, members);
  const id = candidateId(candidate);
  const fams = mode === 'a03' ? a03Families(topology, members, id) : a01Families(topology, members[0]!, id);

  if (mode === 'a01' && members.length !== 1) throw new Error('the A01 equivalence mode is one-book only');
  return {
    key,
    roles,
    topology,
    members: [...members],
    candidate,
    id,
    fams,
    items: instrumentItems(candidate, fams),
    meta
  };
};

const chunked = <T>(xs: readonly T[], n: number) =>
  Array.from({ length: Math.ceil(xs.length / n) }, (_v, i) => xs.slice(i * n, i * n + n));

const computeOf = (lab: EvalLab, fresh0: number, hits0: number, t0: number) => ({
  fresh: lab.fresh - fresh0,
  archiveHits: lab.hits - hits0,
  wallSeconds: Math.round((Date.now() - t0) / 100) / 10,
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
  codeDigest: codeDigestA03(),
  head: headCommit()
});

const ledgerOf = (o: {
  stage: string;
  job: string;
  door: string;
  books: number;
  configurations: number;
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
    requested: o.requested,
    fresh: o.c.fresh,
    archiveHits: o.c.archiveHits,
    paritySubjects: o.paritySubjects,
    smoke: SMOKE,
    wallSeconds: o.c.wallSeconds,
    evalSeconds: Math.round(((o.c.lab as { evalMs?: number }).evalMs ?? 0) / 100) / 10,
    resumed: o.resumed,
    attestation: o.attestation,
    record: o.record
  });

export const recordFile = (stage: string, job: string) => path.join(a03Results, stage, `${job}.json`);

// ----- the screen job: every configuration of one topology through the full instrument (and the P0-EQ comparison) -----

export interface ScreenJob {
  stage: string; // P0-EQ | P0-PL | P0-DET | S3 | S3-REF | S4 | S5-TIE
  key: string; // pool key (or the symbol of a reference)
  topology: PoolTopology;
  plans: ConfigPlan[];
  job: string;
  resume: boolean;
  stopAfterFresh?: number;
  batchSize?: number;
  extra?: (plan: ConfigPlan, e: ConfigEvidence) => Record<string, unknown>;
  definition?: Record<string, unknown>;
}

export const screenRequested = (plans: readonly ConfigPlan[]) => plans.reduce((a, p) => a + p.items.length, 0);

export const runScreenJob = async (j: ScreenJob) => {
  const out = recordFile(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const requested = screenRequested(j.plans);
  const centres = j.plans.flatMap((p) => p.members);
  const domain = poolDomainOf(j.topology, centres);

  assertWithinCap({ symbols });
  return withA03Job({
    stage: j.stage,
    job: j.job,
    resume: j.resume,
    definition: {
      key: j.key,
      topology: topologyId(j.topology),
      tieOrder: j.topology.tieOrder,
      configurations: j.plans.map((p) => p.id),
      requested,
      ...(j.definition ?? {})
    },
    symbols,
    door: 'D24',
    domain,
    requested,
    stopAfterFresh: j.stopAfterFresh,
    batchSize: j.batchSize,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const rows: Record<string, unknown>[] = [];

      for (const group of chunked(j.plans, 32)) {
        const items = group.flatMap((p) => p.items);

        lab.stage = `${j.stage} ${j.key}: ${rows.length}/${j.plans.length} configurations`;

        const recs = (await lab.evalMany(items as never, `${j.stage} ${j.key}`)) as unknown as PRec[];
        let at = 0;

        for (const p of group) {
          const r = recs.slice(at, at + p.items.length) as PRec[];

          at += p.items.length;

          const e = evidenceOf(p.candidate, p.fams, r);

          rows.push({ key: p.key, id: p.id, roles: p.roles, ...p.meta, ...e, ...(j.extra ? j.extra(p, e) : {}) });
        }
      }

      const c = computeOf(lab, fresh0, hits0, t0);
      const rec = {
        ...headerOf(j.stage, j.job, ctx),
        key: j.key,
        topology: topologyId(j.topology),
        tieOrder: j.topology.tieOrder,
        requested,
        configurations: rows,
        compute: c,
        finished: new Date().toISOString()
      };

      sealA03(out, rec, `${j.stage} ${j.key}`);
      ledgerOf({
        stage: j.stage,
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: rows.length,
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

// ----- fold slices (chronology): a pool of then-selected fold candidates on the next slice -----

export interface FoldJob {
  stage: 'S5-CH' | 'S5-RM';
  key: string; // pool key
  topology: PoolTopology;
  cut: CutoffKey;
  members: FoldCandidate[];
  label: string; // the configuration's role map (e.g. "COPX:robust-profit+DE:actual-profit")
  job: string;
  resume: boolean;
}

const sessionsAfter = (dates: readonly string[], boundary: string) => dates.filter((d) => d > boundary);

// the slice's sessions from A01's pinned doors (every symbol shares the calendar): C19 → D21 − D19, C21 → D23 − D21, C23 → D24 − D23
export const sliceSessionsOf = (cut: CutoffKey) => {
  const pins = readPins();
  const prev = { C19: 'D19', C21: 'D21', C23: 'D23' } as const;
  const next = { C19: 'D21', C21: 'D23', C23: 'D24' } as const;
  const k = cut as 'C19' | 'C21' | 'C23';

  return pins.symbols.COPX.doors[next[k]].sessions - pins.symbols.COPX.doors[prev[k]].sessions;
};

export const foldItems = (
  topology: PoolTopology,
  members: readonly { symbol: string; cfg: Cfg }[],
  boundary: string,
  dates: readonly string[] | null
) => {
  const candidate = poolCandidateOf(topology, members);
  const id = candidateId(candidate);
  const opts: PoolEvalOptions = { ...baseOptions, boundaries: [boundary] };
  const fams = familyNames()
    .filter((f) => f.role === 'select')
    .map((f) => poolFamily(topology, members, id, unitsA03(f.role, f.rep), blockOf, f));
  const seen = new Set<string>();
  const unique = fams.flatMap((f) => f.draws).filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)));
  const chunks = dates ? chunked(dates, closeChunk) : [];
  const items: { pool: PoolCandidate; options: PoolEvalOptions; risk?: true; detail?: boolean }[] = [
    { pool: candidate, options: opts, detail: true, risk: true },
    { pool: candidate, options: opts, risk: true },
    ...unique.map((d) => ({ pool: d.candidate, options: opts, risk: true as const })),
    ...chunks.map((ch) => ({ pool: candidate, options: { ...baseOptions, boundaries: ch } }))
  ];

  return { candidate, id, unique, chunks, items };
};

export const foldRequested = (sessions: number) => 2 + 2 * 128 + Math.ceil(sessions / closeChunk); // upper bound

export const runFoldJob = async (j: FoldJob) => {
  const fold = folds.find((f) => f.cut === j.cut)!;
  const out = recordFile(j.stage, j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const members = symbols.map((s) => {
    const m = j.members.find((x) => x.symbol === s);

    if (!m) throw new Error(`${j.key} ${j.cut}: no fold candidate for ${s}`);
    return { symbol: s, cfg: m.cfg };
  });
  const domain = poolDomainOf(j.topology, members);
  const plan0 = foldItems(j.topology, members, fold.boundary, null);
  const sliceSessions = sliceSessionsOf(j.cut); // from the pinned door sessions; the door's own count is checked below

  return withA03Job({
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
      id: plan0.id
    },
    symbols,
    door: fold.door as A03Door,
    domain,
    requested: plan0.items.length + Math.ceil(sliceSessions / closeChunk),
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const dates = sessionsAfter(ctx.door.sym[symbols[0]!]!.ds.dates, fold.boundary);

      if (dates[0] !== fold.slice[0] || dates.at(-1) !== fold.slice[1] || dates.length !== sliceSessions)
        throw new Error(`${j.cut}: the slice door spans ${dates[0]}…${dates.at(-1)}, not ${fold.slice.join('…')}`);

      const p = foldItems(j.topology, members, fold.boundary, dates);
      const recs = (await lab.evalMany(p.items as never, `${j.stage} ${j.key} ${j.cut}`)) as unknown as PRec[];
      let at = 0;
      const detail = recs[at++] as unknown as PoolDRec & PRec;
      const centre = recs[at++]!;
      const nb = p.unique.map(() => recs[at++]!);
      const closes: { date: string; equity: number }[] = [];

      for (const ch of p.chunks) {
        const r = recs[at++]!;

        if (r.periods.length !== ch.length)
          throw new Error(`${j.key}: ${r.periods.length} periods for ${ch.length} boundaries`);
        r.periods.forEach((x, i) => {
          if (x.boundary !== ch[i]) throw new Error(`${j.key}: period ${x.boundary} ≠ ${ch[i]}`);
          closes.push({ date: x.boundary, equity: x.equity });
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
      const sliceDds = nb.map((r) => (r.error ? Infinity : r.periods[0]!.dd)).sort((a, b) => a - b);
      const sliceNets = nb.map((r) => (r.error ? -Infinity : r.periods[0]!.after)).sort((a, b) => a - b);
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
        closes,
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
      const rec = {
        ...headerOf(j.stage, j.job, ctx),
        key: j.key,
        cut: j.cut,
        slice: fold.slice,
        boundary: fold.boundary,
        basis:
          'continuous run from 2016-01-04 on the fold door; slice net = marked net at the slice end − marked net at the cutoff close; slice DD = the minute drawdown reset at the cutoff close',
        configuration: j.label,
        members: j.members.map((m) => ({
          symbol: m.symbol,
          role: m.role,
          primary: m.primary,
          label: m.label,
          id: m.id
        })),
        row,
        wholeRun: {
          net: centre.net,
          dd: centre.dd,
          lots: centre.lots,
          envelope: checkEnvelope(centre.envelope, `${j.key} ${j.cut} centre`),
          years: centre.years
        },
        sliceLots: {
          count: sliceLots.length,
          worstMae: sliceLots.length ? Math.min(...sliceLots.map((x) => x.mae)) : null,
          worstPrincipalLossMarked: sliceLots.length ? Math.max(0, ...sliceLots.map((x) => -x.mae)) : 0,
          participation: participationOf(centre)
        },
        nextSliceNeighbourhood: {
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
        },
        requested: p.items.length,
        compute: computeOf(lab, fresh0, hits0, t0),
        finished: new Date().toISOString()
      };

      sealA03(out, rec, `${j.stage} ${j.key} ${j.cut}`);
      ledgerOf({
        stage: j.stage,
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: 1,
        requested: p.items.length,
        c: rec.compute,
        paritySubjects: ctx.paritySubjects,
        resumed: j.resume,
        attestation: ctx.attestation,
        record: rel(out)
      });
      return rec;
    }
  });
};

// the chained verdict of a pool's fold rows (A01 §11; the brief: supported iff chained net > 0 and chained marked DD ≤
// $40,000). vg-l0-n-successor/sequential.ts chain: 5 bps of $100,000 per open lot closed or adopted at a switch, the
// strict drawdown over every exactly observed GPU mark (session closes and the lots' minute minima).
export const chainOf = (rows: readonly ({ cut: string; row: Parameters<typeof chain>[1][number] } | null)[]) => {
  const c = chain(
    folds.map((f) => f.cut),
    rows.map((r) => r?.row ?? null)
  );
  const complete = rows.every(Boolean);

  return {
    ...c,
    withinCeiling: c.drawdown <= ceiling,
    within35: c.drawdown <= secondaryCeiling,
    supported: complete && c.net > 0 && c.drawdown <= ceiling,
    verdict: !complete
      ? 'chronologically incomplete: a fold configuration is unavailable — no chronological support'
      : c.net > 0 && c.drawdown <= ceiling
        ? 'supported (chained net > 0 and chained marked drawdown ≤ $40,000)'
        : 'unsupported (chained net ≤ 0 or chained marked drawdown > $40,000)'
  };
};

export const foldMembers = (symbols: readonly string[], cut: CutoffKey, roles: Record<string, FoldRole> | null) =>
  symbols.map((s) => (roles ? foldCandidate(cut, s, roles[s]!) : foldPrimary(cut, s)));

// ----- sensitivity of a shortlisted configuration on the baseline topology: detail, stresses, removals, COPX costs -----

export interface SensitivityJob {
  key: string;
  topology: PoolTopology;
  conf: Configuration;
  job: string;
  resume: boolean;
  copx: boolean;
}

export const sensitivityItems = (conf: Configuration, copx: boolean) => {
  const ids = conf.candidate.topology.books.map((b) => b.id);
  const items: { name: string; pool: PoolCandidate; options: PoolEvalOptions; risk: true; detail?: boolean }[] = [
    { name: 'detail', pool: conf.candidate, options: baseOptions, risk: true, detail: true },
    ...Object.entries(reportStresses).map(([name, f]) => ({
      name: `stress:${name}`,
      pool: conf.candidate,
      options: { friction: { ...f } },
      risk: true as const
    })),
    ...(ids.length > 1
      ? ids.flatMap((b) => [
          { name: `removal:${b}`, pool: conf.candidate, options: { enabled: { [b]: false } }, risk: true as const },
          {
            name: `removal:${b}|10 bps`,
            pool: conf.candidate,
            options: { ...stress10, enabled: { [b]: false } },
            risk: true as const
          }
        ])
      : []),
    ...(copx
      ? Object.entries(copxCosts).map(([name, f]) => ({
          name: `copx:${name}`,
          pool: conf.candidate,
          options: { friction: { ...f } },
          risk: true as const
        }))
      : [])
  ];

  return items;
};

export const runSensitivityJob = async (j: SensitivityJob) => {
  const out = recordFile('S5-SENS', j.job);

  if (fs.existsSync(out)) throw new Error(`${rel(out)} exists: the job is complete (never rerun)`);

  const symbols = j.topology.books.map((b) => b.symbol);
  const members = membersOf(symbols, j.conf.roles);
  const items = sensitivityItems(j.conf, j.copx);

  return withA03Job({
    stage: 'S5-SENS',
    job: j.job,
    resume: j.resume,
    definition: { key: j.key, configuration: j.conf.key, id: j.conf.id, items: items.map((x) => x.name) },
    symbols,
    door: 'D24',
    domain: poolDomainOf(j.topology, members),
    requested: items.length,
    body: async (lab, ctx) => {
      const t0 = Date.now();
      const fresh0 = lab.fresh;
      const hits0 = lab.hits;
      const recs = (await lab.evalMany(
        items.map((x) => ({ pool: x.pool, options: x.options, risk: x.risk, detail: x.detail })) as never,
        `S5-SENS ${j.conf.key}`
      )) as unknown as PRec[];
      const byName: Record<string, unknown> = {};

      items.forEach((x, i) => {
        const r = recs[i]!;

        byName[x.name] =
          x.name === 'detail'
            ? {
                net: r.net,
                dd: r.dd,
                lots: r.lots,
                envelope: checkEnvelope(r.envelope, 'detail'),
                risk: {
                  ...(r as unknown as PoolDRec).risk,
                  rows: undefined,
                  rowsKept: (r as unknown as PoolDRec).risk.rows.length
                },
                years: r.years,
                books: r.books,
                sessionsHeld: r.sessionsHeld
              }
            : {
                net: r.net,
                realized: r.realized,
                unrealized: r.unrealized,
                dd: r.dd,
                lots: r.lots,
                envelope: checkEnvelope(r.envelope, x.name),
                books: r.books,
                sessionsHeld: r.sessionsHeld,
                timeInMarket: r.sessions ? r.sessionsHeld / r.sessions : null,
                funded: r.funded
              };
      });

      const rec = {
        ...headerOf('S5-SENS', j.job, ctx),
        key: j.key,
        configuration: j.conf.key,
        id: j.conf.id,
        roles: j.conf.roles,
        results: byName,
        requested: items.length,
        compute: computeOf(lab, fresh0, hits0, t0),
        finished: new Date().toISOString()
      };

      sealA03(out, rec, `S5-SENS ${j.conf.key}`);
      ledgerOf({
        stage: 'S5-SENS',
        job: j.job,
        door: ctx.door.name,
        books: symbols.length,
        configurations: 1,
        requested: items.length,
        c: rec.compute,
        paritySubjects: ctx.paritySubjects,
        resumed: j.resume,
        attestation: ctx.attestation,
        record: rel(out)
      });
      return rec;
    }
  });
};

export { PARITY_SUBJECTS, jobNameOf };
