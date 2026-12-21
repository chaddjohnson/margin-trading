// MSD1-A05A §9.2 CPU detail of every sealed forward-slice row (NON-OFFICIAL; GPU_POLICY_PURPOSE=diagnostic or, on
// fixtures, parity-test). It runs AFTER the cutoff seals and feeds only the report (report.py) and the segregated
// option (b) diagnostic (diag_b.py). It never feeds selection.
//
// For every fold primary at cutoff P (P = C19, C21, C23) and every arm primary, in both bases (legacy: the
// configuration's own continuous run with the cutoff close as boundary; flat: funded from the slice's first session),
// on the NEXT cutoff's door (which holds P's slice), it records:
//   row      A03's SliceRow for chain() (A04C outer(), unchanged: boundary, boundary equity, slice net/DD, session
//            closes, every funded lot)
//   figures  the slice figures (A04C outer() slice: three-cap inputs, carried lots at the boundary, by-book, by-year,
//            occupancy msd1-occupancy@1.0.0 via SD04 sliceOccupancyOf, net per occupied session, holds, largest lot)
//   path     the slice path relative to the boundary point, with timestamps (SD04 slicePathFrom over portfolioPath),
//            its end and the boundary gap g = realized − liquidation
//   identity the CPU slice net and DD against the SEALED GPU slice row of the same role and basis (|Δ| ≤ $0.005); a
//            mismatch, a missing row or an error blocks the row (never silently replaced)
// and the TypeScript reference chains (A04C chainOfRows) per composition and basis, beside which report.py recomputes
// them independently. The C24 primary has no forward slice (no later door): none is ever produced.
//
// Backends: `fixture` (the synthetic doors of main.ts fixtureDoorOf, the same ones the fixture campaign used). `real`
// is REFUSED in this tool version (exit 6, before any door is opened): real CPU detail rows need the sealed real
// campaign and a separately approved diagnostic allowance (brief 2026-12-20 D1/D3).
//
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a05a/detail.ts \
//     --results RESULTS --out DETAILS --backend fixture
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { PoolCandidate, PoolEvalOptions } from '../../../src/d1-pools/config.ts';
import type { PoolDoor } from '../../../src/d1-pools/door.ts';
import { ledgerDoorOf, runPoolCandidate } from '../../../src/d1-pools/evaluate.ts';
import { toLedger } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { portfolioPath } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { outer } from '../../../src/multi-security-d1-pool-a04c/replay.ts';
import { chainOfRows } from '../../../src/multi-security-d1-pool-a04c/chains.ts';
import type { FoldSpec } from '../../../src/multi-security-d1-pool-a04c/context.ts';
import { sliceOccupancyOf, slicePathFrom } from '../sd04/replay_core.ts';
import { DOOR_OF, type Cutoff, prevCutoff } from '../../../src/multi-security-d1-pool-a05a/context.ts';
import { fixtureDoorOf } from '../../../src/multi-security-d1-pool-a05a/main.ts';

export const DETAIL_SCHEMA = 'msd1-a05a-slice-detail/1';
const ROLES = ['composition', 'seeded', 'unseeded', 'plain'] as const;
const BASES = ['legacy', 'flat'] as const;
const TOL = 0.005;

const sha = (b: string | Buffer) => createHash('sha256').update(b).digest('hex');
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v
  );

export class DetailError extends Error {
  constructor(
    readonly exitCode: number,
    msg: string
  ) {
    super(msg);
  }
}

// the sealed selection of a cutoff, verified against the results' seals.jsonl (the last entry for its path wins)
const sealedSelection = (root: string, c: Cutoff) => {
  const seals = fs.existsSync(path.join(root, 'seals.jsonl'))
    ? fs.readFileSync(path.join(root, 'seals.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    : [];
  const e = seals.filter((s: { cutoff: string }) => s.cutoff === c).at(-1);

  if (!e) return null;
  const f = path.join(root, e.path);

  if (sha(fs.readFileSync(f)) !== e.sha256) throw new DetailError(5, `${e.path}: differs from its seal`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
};

// the job spec of the cutoff's confirmation job: the try that completed (its result equals the sealed input hash)
const confirmSpecOf = (root: string, c: Cutoff, comp: string, sel: { inputs: Record<string, string> }) => {
  const job = `a05a-${c}-${comp}-confirm`;
  const dir = path.join(root, c, 'jobs', job);
  const want = sel.inputs[job];

  if (!want) throw new DetailError(5, `${job}: not an input of the sealed ${c} selection`);
  if (sha(fs.readFileSync(path.join(dir, 'result.json'))) !== want) throw new DetailError(5, `${job}: result differs from the seal`);
  const tries = fs.readdirSync(dir).filter((d) => d.startsWith('try-')).sort();

  for (const t of tries.reverse()) {
    const r = path.join(dir, t, 'result.json');

    if (fs.existsSync(r) && sha(fs.readFileSync(r)) === want)
      return { spec: JSON.parse(fs.readFileSync(path.join(dir, t, 'job.json'), 'utf8')), result: JSON.parse(fs.readFileSync(r, 'utf8')) };
  }
  throw new DetailError(5, `${job}: no try produced the sealed result`);
};

const pathOf = (door: PoolDoor, cand: PoolCandidate, boundary: string, o: PoolEvalOptions) => {
  const opts: PoolEvalOptions = { ...o, boundaries: [boundary] };
  const x = runPoolCandidate(door, cand, opts, true, false);
  const L = toLedger({ door: ledgerDoorOf(door), subject: null as never, options: opts as never, books: x.books as never, result: x.result as never, rec: null as never });
  const pts = portfolioPath(L);
  const bT = door.sym[door.symbols[0]!]!.ds.sCloseTime[door.dates.indexOf(boundary)]!;
  const sp = slicePathFrom(pts, bT);
  let start = pts[0]!;

  for (const q of pts) if (q.t <= bT) start = q;
  const tail = pts.filter((q) => q.t > bT);

  // timestamps and lot indices beside SD04's relative path (same points, same order). One exclusive slot: at most ONE
  // lot is open at the boundary point (carriedLot, null when flat); it has closed at the first later point whose lot
  // index differs (the engine's close point carries lot null)
  return {
    boundaryT: start.t,
    closeT: bT, // the cutoff close: the economic boundary time (every earlier slice's points are at or before it)
    gap: sp.gap,
    carriedLot: start.lot,
    path: sp.path.map((p, i) => ({ t: tail[i]!.t, liq: p.liq, r: p.r, lot: tail[i]!.lot })),
    end: { t: tail.at(-1)?.t ?? start.t, liq: sp.end.liq, r: sp.end.r }
  };
};

export const detailOf = (root: string, out: string, backend: string) => {
  if (backend !== 'fixture')
    throw new DetailError(6, `backend ${backend}: refused (real CPU detail needs the sealed real campaign and a separately approved diagnostic allowance)`);
  const written: { path: string; sha256: string }[] = [];
  const chains: Record<string, unknown> = {};
  const cells: Record<string, Record<string, (Record<string, unknown> | null)[]>> = {};

  for (const c of ['C21', 'C23', 'C24'] as Cutoff[]) {
    const pc = prevCutoff(c)!;
    const sel = sealedSelection(root, c);
    const prevSel = sealedSelection(root, pc);

    if (!sel || !prevSel) continue; // a cutoff not sealed yet: nothing after its seal exists
    for (const comp of Object.keys(sel.compositions).sort()) {
      const { spec, result } = confirmSpecOf(root, c, comp, sel);
      const j = spec.job;
      const books: string[] = j.books;
      const entry = prevSel.compositions[comp];
      const door = fixtureDoorOf(books, DOOR_OF[c]);
      const prevDoor = fixtureDoorOf(books, DOOR_OF[pc]);
      const boundary = prevDoor.dates.at(-1)!;
      const sliceFirst = door.dates[prevDoor.dates.length]!;
      const fold = { cut: pc, boundary, slice: [sliceFirst, door.dates.at(-1)!] } as unknown as FoldSpec;
      const byId = new Map((j.previousPooled as { id: string; cand: PoolCandidate }[]).map((p) => [p.id, p.cand]));
      const sealedRows = ((result.previousFold?.rows ?? []) as { role: string; mode: string; id: string; error: unknown; period: { after: number; dd: number } | null }[]);
      const rows: Record<string, unknown>[] = [];
      const ids: Record<string, string | null> = {
        composition: entry.primary?.id ?? null,
        seeded: entry.armPrimaries?.seeded ?? null,
        unseeded: entry.armPrimaries?.unseeded ?? null,
        plain: entry.armPrimaries?.plain ?? null
      };

      for (const role of ROLES) {
        const id = ids[role];

        if (!id) continue;
        const cand = byId.get(id);

        for (const basis of BASES) {
          const label = `${pc}-${comp}-${role}-${basis}`;
          const g = sealedRows.find((r) => r.role === role && r.mode === basis);
          let blocked: string | null = null;
          let o: ReturnType<typeof outer> | null = null;
          let p: ReturnType<typeof pathOf> | null = null;

          if (!cand) blocked = `the sealed ${c} job spec carries no candidate ${id}`;
          else {
            const opts: PoolEvalOptions = basis === 'flat' ? { fundFrom: sliceFirst } : {};

            o = outer(door, cand, fold, label, opts);
            p = pathOf(door, cand, boundary, opts);
            if (!g || g.error || !g.period) blocked = `no sealed GPU slice row for ${role}/${basis}`;
            else if (g.id !== o.row.id) blocked = `identity: sealed row ${g.id} ≠ CPU ${o.row.id}`;
            else if (Math.abs(g.period.after - o.slice.net) > TOL || Math.abs(g.period.dd - o.slice.markedDd) > TOL)
              blocked = `identity: sealed slice ${g.period.after}/${g.period.dd} ≠ CPU ${o.slice.net}/${o.slice.markedDd}`;
          }
          const lots = (o?.row.lots ?? []) as { book: string; entry: string; exit: string | null; reason: string | null; net: number }[];

          rows.push({
            role,
            basis,
            id,
            fold: pc,
            sliceDoor: DOOR_OF[c],
            boundary,
            sliceFirst,
            blocked,
            row: o?.row ?? null,
            figures: o
              ? {
                  ...o.slice,
                  occupancyV1: sliceOccupancyOf(door.dates, boundary, lots, o.slice.net).occupancy,
                  exitsV1: sliceOccupancyOf(door.dates, boundary, lots, o.slice.net).exits
                }
              : null,
            path: p,
            sealedGpu: g ? { id: g.id, after: g.period?.after ?? null, dd: g.period?.dd ?? null } : null
          });
        }
      }
      const rec = { schema: DETAIL_SCHEMA, purpose: 'diagnostic (non-official, report-only)', backend, fold: pc, cutoffJob: c, composition: comp, books, rows };
      const rel = path.join(pc, `${comp}.json`);
      const text = canon(rec) + '\n';

      fs.mkdirSync(path.join(out, pc), { recursive: true });
      fs.writeFileSync(path.join(out, rel), text);
      written.push({ path: rel, sha256: sha(text) });
      for (const basis of BASES) {
        const cell = rows.find((r) => r.role === 'composition' && r.basis === basis) ?? null;

        ((cells[comp] ??= {})[basis] ??= []).push(cell);
      }
    }
  }
  // the TypeScript reference chains: C19 → C21 → C23 (an abstained fold = null; a blocked row = blocked chain)
  for (const [comp, byBasis] of Object.entries(cells))
    for (const [basis, cs] of Object.entries(byBasis)) {
      if (cs.length !== 3) continue; // C19, C21 and C23 slices all sealed
      const blocked = cs.filter((x) => x && x.blocked).map((x) => x!.blocked);

      chains[`${comp}/${basis}`] = blocked.length
        ? { blocked }
        : chainOfRows(cs.map((x) => (x ? { row: x.row as never, slice: { principalLossLiq: (x.figures as { principalLossLiq: number }).principalLossLiq, bankedDdLiq: (x.figures as { bankedDdLiq: number }).bankedDdLiq } } : null)));
    }
  const chainText = canon({ schema: 'msd1-a05a-reference-chains/1', rule: 'A04C chainOfRows (unchanged)', chains }) + '\n';

  fs.writeFileSync(path.join(out, 'chains.ts-reference.json'), chainText);
  written.push({ path: 'chains.ts-reference.json', sha256: sha(chainText) });
  fs.writeFileSync(path.join(out, 'seals.jsonl'), written.map((w) => JSON.stringify(w)).join('\n') + '\n');
  return written;
};

if (import.meta.main) {
  const argv = process.argv.slice(2);
  const opt = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const purpose = process.env.GPU_POLICY_PURPOSE;

  try {
    if (purpose !== 'diagnostic' && purpose !== 'parity-test') throw new DetailError(6, 'run with GPU_POLICY_PURPOSE=diagnostic (non-official)');
    const results = opt('--results');
    const out = opt('--out');

    if (!results || !out) throw new DetailError(2, 'usage: --results RESULTS --out DETAILS --backend fixture');
    if (fs.existsSync(out)) throw new DetailError(5, `${out} exists: detail records are written once`);
    const w = detailOf(path.resolve(results), path.resolve(out), opt('--backend') ?? 'fixture');

    console.log(JSON.stringify({ files: w.length }));
  } catch (e) {
    const code = e instanceof DetailError ? e.exitCode : 5;

    console.error(`detail: ${(e as Error).message}`);
    process.exit(code);
  }
}
