// MSD1-A02 S5 folds (assignment02/PROTOCOL.md §5 "Annual and folds") — NON-OFFICIAL CPU diagnostic replays of the
// THEN-SELECTED fold primaries (C19 → 2020–21 on D21, C21 → 2022–23 on D23, C23 → 2024 on D24; the exact cfg of the sealed
// selection records), continuous from 2016-01-04 with the cutoff as the period boundary — exactly A01's slice runs. Each
// replay must reproduce the sealed slice record (slice net and DD, whole-run net and DD, lot count, every lot's dates,
// reason and net) or the fold is marked unavailable. Output: timestamped traces in A01's trade/signal CSV columns.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a02/folds.ts
import path from 'node:path';
import { replay, toLedger, reconcile } from '../../../src/vg-l0-risk-metrics/engine.ts';
import { tradeRisk } from '../../../src/vg-l0-risk-metrics/metrics.ts';
import { quadOf } from '../../../src/vg-l0-full-joint/space.ts';
import { armOptions } from '../../../src/multi-security-d1-pool/context.ts';
import type { CutoffKey } from '../../../src/multi-security-d1-pool/context.ts';
import { symSelectionFile, symSliceFile } from '../../../src/multi-security-d1-pool/doors.ts';
import { readSealed } from '../../../src/multi-security-d1-pool/records.ts';
import * as S from '../../../src/multi-security-d1-pool/space.ts';
import type { Cfg } from '../../../src/multi-security-d1-pool/space.ts';
import { type DoorName, type Sym, SYMBOLS, a02Results, openDoorA02, r2, rel, requireDiagnostic, sha256FileOf, utc, writeCsv, writeJson } from './common.ts';

requireDiagnostic('tools/multi-security-d1-pool/a02/folds.ts');

const outDir = path.join(a02Results, 'folds');
const CUTS: CutoffKey[] = ['C19', 'C21', 'C23'] as CutoffKey[];
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const out: unknown[] = [];

for (const cut of CUTS)
  for (const sym of SYMBOLS as readonly Sym[]) {
    const sliceFile = symSliceFile(cut, sym);
    const slice = readSealed<{ door: DoorName; boundary: string; slice: [string, string]; rows: { label: string; id: string; roles: string[]; cell: string; sliceNet: number; sliceDd: number; wholeNet: number; wholeDd: number; lotsCount: number; lots: { entry: string; exit: string | null; net: number; reason: string; days: number }[] }[] }>(sliceFile);
    const row = slice.rows.find((r) => r.roles.includes('primary D'));

    if (!row) {
      out.push({ cut, sym, available: false, reason: 'no arm-D primary row in the sealed slice record' });
      continue;
    }

    const sel = readSealed<{ subjects: { label: string; id: string; cfg: Cfg }[] }>(symSelectionFile(cut, sym));
    const ev = sel.subjects.find((e) => e.label === row.label);

    if (!ev || ev.id !== row.id) {
      out.push({ cut, sym, available: false, reason: 'the primary is not in the sealed selection subjects' });
      continue;
    }

    const cfg = S.canonicalCfg(ev.cfg);
    const door = await openDoorA02(sym, slice.door, `S5 fold trace: ${cut} primary ${row.id} replayed through its slice ${slice.slice.join('…')} (CPU diagnostic)`);
    const rp = replay(door, { quad: quadOf(cfg as never), controls: cfg.controls }, armOptions.D, [slice.boundary]);
    const L = toLedger(rp);

    reconcile(rp, L);

    const rec = rp.rec as unknown as { net: number; dd: number; lots: number; periods: { boundary: string; after: number; dd: number; equity: number }[] };
    const lots = L.lots;
    const risks = lots.map((l) => tradeRisk(l, L.endT));
    const lotChecks = lots.map((l, i) => {
      const s = row.lots[i];
      const exit = l.open ? null : l.fills.at(-1)!.date;

      return !!s && s.entry === l.entryDate && s.exit === exit && close(s.net, l.net) && s.reason === (l.open ? s.reason : l.fills.at(-1)!.reason) && s.days === risks[i]!.days;
    });
    const checks = {
      sliceNet: rec.periods[0]?.after === row.sliceNet,
      sliceDd: rec.periods[0]?.dd === row.sliceDd,
      wholeNet: rec.net === row.wholeNet,
      wholeDd: rec.dd === row.wholeDd,
      lots: rec.lots === row.lotsCount && lots.length === row.lots.length,
      lotRows: lotChecks.every(Boolean)
    };
    const ok = Object.values(checks).every(Boolean);
    const role = `F${cut}`;
    const tag = `${cut}-${sym}`;
    const book = rp.books.find((b) => b.book === 'D1:VGT')!;

    writeCsv(
      path.join(outDir, 'traces', `${tag}-trades.csv`),
      lots.map((l, i) => {
        const last = l.fills.at(-1);

        return {
          symbol: sym,
          candidate_role: role,
          phenotype_id: row.id,
          lot: l.id,
          kind: l.kind,
          status: l.open ? 'open_at_window_end_marked' : 'closed',
          decision_utc: utc(rp.result.lots[i]!.trade.dT),
          entry_utc: utc(l.entryT),
          exit_utc: l.open ? '' : utc(last!.t),
          exit_reason: l.open ? 'open (marked at the door end)' : last!.reason,
          entry_date: l.entryDate,
          exit_date: l.open ? '' : last!.date,
          hold_calendar_days: risks[i]!.days,
          net_pnl_usd: r2(l.net),
          carried_into_slice: l.entryDate <= slice.boundary && (l.open || last!.date > slice.boundary) ? 1 : 0,
          in_slice: !(l.entryDate <= slice.boundary && !l.open && last!.date <= slice.boundary) ? 1 : 0
        };
      })
    );
    writeCsv(
      path.join(outDir, 'traces', `${tag}-signals.csv`),
      book.trades.map((v) => ({ symbol: sym, candidate_role: role, phenotype_id: row.id, trade: v.id, kind: v.kind, event: 'decision', utc: utc(v.dT) }))
    );
    out.push({ cut, sym, available: ok, door: slice.door, boundary: slice.boundary, slice: slice.slice, primary: { label: row.label, id: row.id, cell: row.cell }, checks, sealedSlice: { file: rel(sliceFile), sha256: sha256FileOf(sliceFile) }, lots: lots.length });
    console.log(`${tag} ${ok ? 'REPRODUCED' : 'DIFFERS'} ${JSON.stringify(checks)}`);
  }

writeJson(path.join(outDir, 'folds.json'), {
  kind: 'MSD1-A02 fold traces: CPU diagnostic replays of the then-selected fold primaries (NON-OFFICIAL)',
  finished: new Date().toISOString(),
  purpose: process.env.GPU_POLICY_PURPOSE,
  rule: 'a fold is available only if the replay reproduces the sealed slice record exactly (slice and whole-run net/DD, lots, every lot row)',
  available: out.filter((x) => (x as { available: boolean }).available).length,
  of: out.length,
  folds: out
});
console.log('DONE');
