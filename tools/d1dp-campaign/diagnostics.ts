// REPORT-ONLY DIAGNOSTICS of the frozen catalog (PROTOCOL_R2.md §9.4, §11; standard §2.9, §5.9; the user's Assignment 3
// brief §7.2 "perform every required per-book participation / anti-avoidance diagnostic"). NON-OFFICIAL CPU (purpose
// `diagnostic`; the canonical TypeScript engine, the authoritative reference): never a selection, ranking, gate, catalog
// or stopping input — it runs AFTER the catalog is sealed and changes nothing. Development data only: the D24 door
// through the campaign's door guard (use 'diagnostic': only after the sealed, committed C23 slice), never FULL or later.
//
//   catalog      every catalog member, its report-only ablations (each new mechanism OFF per book; all new OFF = its
//                T0-equivalent) and the controls, replayed on D24 (replay3 → risk-metrics ledger, A1's lotRows /
//                summarize): per book (D1·GDX, D1·VGT, Growth·VGT) funded lots, wins, losses, booked net, principal-days,
//                decisions / grants / refusals; the three D1 loss notions per lot (signed canonical MAE, marked and
//                liquidation principal loss, realized loss) and their tails; the RC 3 restriction's armings, blocked
//                sessions, releases by reason and refused armings, and the virtual (possibly unfunded) trades that armed
//                it; the MATCHED comparison with the member's T0-equivalent (the same configuration with every new
//                mechanism OFF) and with N/original by (book, entry instant): matched entries with smaller / larger
//                losses, skipped entries, added entries, Growth lots gained or lost; a descriptive attribution of the
//                worst D1 loss change (improved exit / skipped or restriction-blocked entry / displacement by Growth or
//                the other D1 book / mixed / unchanged) — ambiguous cases are labelled, never forced.
//   tail         the D1 maximum-hold-window tail stress (§5.9; P5-NS's daily-bar approximation) for every catalog member:
//                in-sample (D24) and on proxies (XLK for D1·VGT, GDXJ for D1·GDX) read ONLY as their verified byte prefix
//                through 2024-12-31 (src/lib/canonicalPrefix.ts prefixThroughDate: nothing after it is read); labelled
//                in-sample / proxy, not unseen history.
//   engineering  the same code on D19 (pilot use) for N/original and two seeded genomes, booleans only (a self-test).
// Outputs: results/diagnostics/catalog-d24.json, tail-stress.json (+ reports/A3/diagnostics.md via summarize.ts).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/d1dp-campaign/diagnostics.ts catalog|tail|engineering
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { declaredPurpose } from '../../src/gpu-backend/purpose.ts';
import { replay3 } from '../../src/d1-risk-controls-rc3/run.ts';
import type { RcLog3 } from '../../src/d1-risk-controls-rc3/book.ts';
import { toLedger } from '../../src/vg-l0-risk-metrics/engine.ts';
import { lotRows, summarize, type LotRow } from '../../src/d1-downside-protection/analysis.ts';
import { prefixThroughDate } from '../../src/lib/canonicalPrefix.ts';
import { loadSessions } from '../../src/four-family/data.ts';
import { quantile } from '../../src/vg-d1-growth-joint/fitness.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import type { Door } from '../../src/vg-d1-growth-joint/data.ts';
import { benchmarks } from '../../src/d1-downside-protection/subjects.ts';
import { openCampaignDoor } from '../../src/d1dp-campaign/doors.ts';
import { cacheRoot, repoRoot, resultsDir, seedOf } from '../../src/d1dp-campaign/context.ts';
import { type Cfg, canonicalCfg, cfgId, controlValuesOf, decode, genomeOfPhenotype, levelsOf, pinStratum, quadOf, setFixedGrowth } from '../../src/d1dp-campaign/space.ts';
import { readJson } from '../../src/d1dp-campaign/records.ts';
import { structureOf } from '../../src/d1dp-campaign/tracks.ts';
import { Rng } from '../../src/optimizer/rng.ts';

const r2 = (x: number) => Math.round(x * 100) / 100;
const BOOKS = ['D1:GDX', 'D1:VGT', 'G:VGT'] as const;
const STUDY = path.join(repoRoot, 'research/d1-downside-protection-campaign');
const OUT = path.join(resultsDir, 'diagnostics');

interface Item {
  key: string;
  kind: 'member' | 'ablation' | 'control';
  of?: string;
  which?: string;
  cfg: Cfg;
}

// ----- one replay (a worker or the main thread) -----

const tail = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const k = Math.max(1, Math.ceil(0.1 * s.length));

  return s.length
    ? { n: s.length, median: r2(quantile(s, 0.5)), p90: r2(quantile(s, 0.9)), p95: r2(quantile(s, 0.95)), worst: r2(s.at(-1)!), worst10Mean: r2(s.slice(s.length - k).reduce((a, x) => a + x, 0) / k) }
    : { n: 0, median: null, p90: null, p95: null, worst: null, worst10Mean: null };
};

export const replayOne = (door: Door, it: Item) => {
  const subject = { quad: quadOf(it.cfg), controls: it.cfg.controls };
  const r = replay3(door, subject as never, vOptions);
  const L = toLedger(r);
  const rows = lotRows(door, L, r);
  const s = summarize(door, r, L);
  const rc = Object.fromEntries(r.books.filter((b) => (b as unknown as { rc?: RcLog3 }).rc).map((b) => [b.book, (b as unknown as { rc: RcLog3 }).rc]));
  const books = Object.fromEntries(
    BOOKS.map((b) => {
      const mine = rows.filter((x) => x.book === b);
      const closed = mine.filter((x) => !x.open);
      const dec = (r.result.decisions as Record<string, { decisions?: number; granted?: number; refused?: number }>)[b] ?? {};
      const log = rc[b];

      return [
        b,
        {
          lots: mine.length,
          wins: closed.filter((x) => x.net > 0).length,
          losses: closed.filter((x) => x.net < 0).length,
          booked: r2(mine.reduce((a, x) => a + x.net, 0)),
          principalDays: r2(mine.reduce((a, x) => a + x.principal * x.holdDays, 0)),
          decisions: dec,
          maeFloored: tail(mine.map((x) => x.maeFloored)),
          principalLossMarked: tail(mine.map((x) => x.principalLossMarked)),
          principalLossLiq: tail(mine.map((x) => x.principalLossLiq)),
          worstRealized: closed.length ? r2(Math.min(...closed.map((x) => x.net))) : null,
          worstCanonicalMae: mine.length ? r2(Math.min(...mine.map((x) => x.canonicalMae))) : null,
          rc3: log
            ? {
                summary: log.summary,
                armings: (log.events3 ?? []).filter((e) => e.type === 'reentry armed').length,
                refusals: (log.events3 ?? []).filter((e) => e.type === 'arming refused (reentry)').length,
                releases: (log.events3 ?? []).filter((e) => e.type === 'reentry released').reduce<Record<string, number>>((a, e) => ((a[String(e.reason ?? '?')] = (a[String(e.reason ?? '?')] ?? 0) + 1), a), {}),
                // the virtual trades that armed the restriction, and whether a funded lot of the book exited then
                armingTrades: (log.events3 ?? [])
                  .filter((e) => e.type === 'reentry armed')
                  .map((e) => {
                    const detail: Record<string, unknown> = Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'type' && k !== 't'));
                    // the arming trade exits on the arming date; it was the book's FUNDED lot iff a funded lot of the book
                    // exited that day with the trade's net (otherwise a virtual, unfunded trade armed the restriction)
                    const funded = mine.some((l) => l.exitDate === e.date && Math.abs(l.net - Number(detail.net)) < 0.01);

                    return { date: e.date, tradeNet: detail.net, reason: detail.reason, funded, detail };
                  }),
                virtualTrades: log.trades?.length ?? null
              }
            : null
        }
      ];
    })
  );

  return {
    key: it.key,
    id: cfgId(it.cfg),
    summary: { net: s.net, dd: s.dd, ddLiq: s.ddLiq, bankedDdMarked: s.bankedDdMarked, principalLossMarked: s.principalLossMarked, principalLossLiq: s.principalLossLiq, principalLossBook: s.principalLossBook, worstRealized: s.worstRealized, worstRealizedBook: s.worstRealizedBook, lots: s.lots, exposure: s.exposure, interest: s.interest, costs: s.costs, perYear: s.perYear, maeD1: s.maeD1, losingStreaks: s.losingStreaks },
    books,
    lots: rows.map((x: LotRow) => ({ book: x.book, entryTime: x.entryTime, entryDate: x.entryDate, exitDate: x.exitDate, reason: x.reason, open: x.open, net: r2(x.net), principal: x.principal, holdDays: x.holdDays, canonicalMae: r2(x.canonicalMae), maeFloored: r2(x.maeFloored), principalLossMarked: r2(x.principalLossMarked), principalLossLiq: r2(x.principalLossLiq), realizedLoss: x.realizedLoss === null ? null : r2(x.realizedLoss) }))
  };
};
type Out = ReturnType<typeof replayOne>;

// ----- the matched comparison (pure) -----

export const compare = (m: Out, base: Out) => {
  const key = (l: Out['lots'][number]) => `${l.book}@${l.entryTime}`;
  const b = new Map(base.lots.map((l) => [key(l), l]));
  const v = new Map(m.lots.map((l) => [key(l), l]));
  const d1 = (l: { book: string }) => l.book.startsWith('D1');
  const matched = m.lots.filter((l) => d1(l) && b.has(key(l))).map((l) => ({ l, o: b.get(key(l))! }));
  const missed = base.lots.filter((l) => !v.has(key(l)));
  const added = m.lots.filter((l) => !b.has(key(l)));
  const overlaps = (a: { entryDate: string; exitDate: string | null }, x: { entryDate: string; exitDate: string | null }) =>
    a.entryDate <= (x.exitDate ?? '9999') && x.entryDate <= (a.exitDate ?? '9999');
  // the base's worst D1 lot (liquidation principal loss) and what became of it
  const worstBase = base.lots.filter(d1).reduce<Out['lots'][number] | null>((a, l) => (!a || l.principalLossLiq > a.principalLossLiq ? l : a), null);
  let attribution = 'no funded D1 lot in the T0-equivalent';

  if (worstBase) {
    const same = v.get(key(worstBase));

    if (same) attribution = same.principalLossLiq < worstBase.principalLossLiq ? 'improved exit (same entry, smaller loss)' : same.principalLossLiq > worstBase.principalLossLiq ? 'worse exit (same entry, larger loss)' : 'unchanged (same entry, same loss)';
    else {
      const occupant = m.lots.filter((l) => overlaps(l, worstBase));
      const books = [...new Set(occupant.map((l) => l.book))];

      attribution =
        books.length === 0
          ? 'skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup)'
          : books.length > 1
            ? `skipped entry; the slot held by several books (${books.join(', ')}) — mixed / ambiguous`
            : books[0]!.startsWith('G')
              ? 'skipped entry; displacement by Growth (the slot funded Growth·VGT)'
              : books[0] === worstBase.book
                ? 'skipped entry; another entry of the same book held the slot (timing shift)'
                : `skipped entry; displacement by the other D1 book (${books[0]})`;
    }
  }

  return {
    netChange: r2(m.summary.net - base.summary.net),
    worstD1LiqChange: r2((m.summary.principalLossLiq ?? 0) - (base.summary.principalLossLiq ?? 0)),
    matchedD1: {
      n: matched.length,
      smaller: matched.filter((x) => x.l.principalLossLiq < x.o.principalLossLiq).length,
      larger: matched.filter((x) => x.l.principalLossLiq > x.o.principalLossLiq).length,
      lossReduction: r2(matched.reduce((a, x) => a + Math.max(0, x.o.principalLossLiq - x.l.principalLossLiq), 0)),
      netChange: r2(matched.reduce((a, x) => a + x.l.net - x.o.net, 0))
    },
    missed: { d1: missed.filter(d1).length, growth: missed.filter((l) => !d1(l)).length, d1Net: r2(missed.filter(d1).reduce((a, l) => a + l.net, 0)), d1WorstLoss: r2(Math.max(0, ...missed.filter(d1).map((l) => l.principalLossLiq))) },
    added: { d1: added.filter(d1).length, growth: added.filter((l) => !d1(l)).length, d1Net: r2(added.filter(d1).reduce((a, l) => a + l.net, 0)), growthNet: r2(added.filter((l) => !d1(l)).reduce((a, l) => a + l.net, 0)) },
    worstBaseD1: worstBase ? { book: worstBase.book, entry: worstBase.entryDate, loss: worstBase.principalLossLiq } : null,
    attribution
  };
};

// ----- worker pool -----

if (!isMainThread) {
  const { doorName, use } = workerData as { doorName: 'D24' | 'D19'; use: 'diagnostic' | 'pilot' };

  setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

  const door = await openCampaignDoor(doorName, use, `report-only §9.4 diagnostics worker (non-official CPU)`);

  parentPort!.on('message', (it: Item | null) => {
    if (it === null) return parentPort!.close();
    try {
      parentPort!.postMessage({ ok: true, out: replayOne(door, { ...it, cfg: canonicalCfg(it.cfg) }) });
    } catch (e) {
      parentPort!.postMessage({ ok: false, key: it.key, error: (e as Error).stack });
    }
  });
}

const runPool = async (items: Item[], doorName: 'D24' | 'D19', use: 'diagnostic' | 'pilot') => {
  const n = Math.min(Number(process.env.D1DP_DIAG_WORKERS ?? 12), os.cpus().length, items.length);
  const out = new Map<string, Out>();
  let next = 0;

  await Promise.all(
    Array.from({ length: n }, () => {
      const w = new Worker(new URL(import.meta.url), { workerData: { doorName, use } });

      return new Promise<void>((resolve, reject) => {
        const feed = () => (next < items.length ? w.postMessage(items[next++]) : (w.postMessage(null), resolve()));

        w.on('message', (m: { ok: boolean; out?: Out; key?: string; error?: string }) => {
          if (!m.ok) return reject(new Error(`${m.key}: ${m.error}`));
          out.set(m.out!.key, m.out!);
          feed();
        });
        w.on('error', reject);
        w.on('online', feed);
      });
    })
  );
  return out;
};

// ----- the tail stress (§5.9; daily-bar approximation) -----

interface Daily {
  dates: string[];
  open: number[];
  low: number[];
  close: number[];
}
const day = 86_400_000;
const stress = (d: Daily, holdDays: number, stopTenths: number | null) => {
  const cost = 0.0005;
  const losses: { loss: number; date: string }[] = [];
  let worstGap = { beyond: 0, date: '' };

  for (let i = 0; i < d.close.length; i++) {
    const entry = d.close[i]! * (1 + cost);
    const shares = 100_000 / entry;
    const endT = Date.parse(`${d.dates[i]}T00:00:00Z`) + holdDays * day;
    let j = i;

    while (j + 1 < d.close.length && Date.parse(`${d.dates[j + 1]}T00:00:00Z`) <= endT) j++;
    if (j === i) continue;

    let exit = d.close[j]!;
    let exitIdx = j;

    if (stopTenths !== null) {
      const level = d.close[i]! * (1 - stopTenths / 1000);

      for (let k = i + 1; k <= j; k++) {
        if (d.open[k]! <= level) {
          exit = d.open[k]!;
          exitIdx = k;
          if ((level - exit) / d.close[i]! > worstGap.beyond) worstGap = { beyond: (level - exit) / d.close[i]!, date: d.dates[k]! };
          break;
        }
        if (d.low[k]! <= level) {
          exit = level;
          exitIdx = k;
          break;
        }
      }
    }

    const days = (Date.parse(`${d.dates[exitIdx]}T00:00:00Z`) - Date.parse(`${d.dates[i]}T00:00:00Z`)) / day;

    losses.push({ loss: shares * exit * (1 - cost) - 100_000 - (100_000 * 0.11 * days) / 365, date: d.dates[i]! });
  }

  const sorted = [...losses].sort((a, b) => a.loss - b.loss);

  return sorted.length
    ? { windows: losses.length, worstLoss: r2(sorted[0]!.loss), worstEntry: sorted[0]!.date, p95Loss: r2(quantile(sorted.map((x) => x.loss), 0.05)), shareBelowMinus10k: r2(losses.filter((x) => x.loss < -10_000).length / losses.length), worstGapThroughStopPct: stopTenths === null ? null : { beyondStopPct: r2(100 * worstGap.beyond), date: worstGap.date || null } }
    : null;
};
const holdOf = (cfg: Cfg, s: 'GDX' | 'VGT') => {
  const h = (cfg.controls?.books[`D1:${s}`] as { hold?: { mode: string; extendedHoldDays?: number } } | undefined)?.hold;

  return h?.mode === 'disabled' ? { days: 60, basis: 'disabled: 60-day declared bound' } : h?.mode === 'adaptive' ? { days: h.extendedHoldDays!, basis: 'adaptive: the extended bound' } : { days: cfg.d1[s].maximumHoldDays, basis: 'legacy calendar hold' };
};
// a proxy's daily bars from ONLY its verified byte prefix through 2024-12-31 (nothing after it is read)
const loadProxy = async (symbol: string): Promise<Daily & { pin: { bytes: number; sha256: string; lastDate: string | null }; jumps: string[] }> => {
  const file = path.join(repoRoot, 'data', symbol, 'data.csv');
  const pin = prefixThroughDate(file, '2024-12-31');
  const dir = path.join(cacheRoot, 'diagnostics-proxies');
  const tmp = path.join(dir, `${symbol}-through-2024-12-31.csv`);
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(pin.bytes);

  fs.readSync(fd, buf, 0, pin.bytes, 0);
  fs.closeSync(fd);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(tmp, buf);

  const sessions = (await loadSessions(tmp, symbol)).filter((s) => s.date >= '2016-01-04');
  const d: Daily = { dates: sessions.map((s) => s.date), open: sessions.map((s) => s.open), low: sessions.map((s) => s.low), close: sessions.map((s) => s.close) };
  const jumps: string[] = [];

  for (let i = 1; i < d.close.length; i++) if (Math.abs(d.open[i]! / d.close[i - 1]! - 1) > 0.25) jumps.push(d.dates[i]!);
  if (d.dates.at(-1)! > '2024-12-31') throw new Error(`${symbol}: a row after 2024-12-31 was read`);
  return { ...d, pin: { bytes: pin.bytes, sha256: pin.sha256, lastDate: pin.lastDate }, jumps };
};
const dailyOfDoor = (door: Door, s: 'GDX' | 'VGT'): Daily => {
  const ds = door.sym[s].ds as unknown as { dates: string[]; sOpen: Float64Array; sLow: Float64Array; sClose: Float64Array; sessionCount: number };

  return { dates: ds.dates.slice(0, ds.sessionCount), open: Array.from(ds.sOpen.slice(0, ds.sessionCount)), low: Array.from(ds.sLow.slice(0, ds.sessionCount)), close: Array.from(ds.sClose.slice(0, ds.sessionCount)) };
};

// ----- commands -----

if (isMainThread) {
  const cmd = process.argv[2];

  if (declaredPurpose() !== 'diagnostic') throw new Error('run with GPU_POLICY_PURPOSE=diagnostic (non-official CPU diagnostics)');
  setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

  const nOrig = (): Cfg => {
    const n = benchmarks()['N/original'].subject;

    return decode(genomeOfPhenotype(n.quad, n.controls as never));
  };

  if (cmd === 'catalog' || cmd === 'engineering') {
    const t0 = Date.now();
    let items: Item[];
    let catalogSha: string | null = null;

    if (cmd === 'catalog') {
      const f = path.join(STUDY, 'FROZEN_CATALOG.json');
      const cat = readJson<{ members: { id: string; label: string; roles: string[]; cfg: Cfg }[]; ablations: { rows: { of: string; which: string; id: string; cfg: Cfg }[] } }>(f);

      catalogSha = (await import('../../src/d1dp-campaign/records.ts')).sha256File(f);
      items = [
        ...cat.members.map((m) => ({ key: `member ${m.id}`, kind: 'member' as const, cfg: m.cfg })),
        ...cat.ablations.rows.map((a) => ({ key: `ablation ${a.of} ${a.which}`, kind: 'ablation' as const, of: a.of, which: a.which, cfg: a.cfg })),
        { key: 'control N/original', kind: 'control' as const, cfg: nOrig() }
      ];
    } else {
      const seeded = (id: string) => {
        const rng = new Rng(seedOf('diagnostics-engineering', id));

        return decode(pinStratum(levelsOf().map((l) => rng.int(l)), structureOf(id), 0, 1));
      };
      const a = seeded('T7V/V+A3+B');
      const b = seeded('T5/sma/both');

      items = [
        { key: 'control N/original', kind: 'control', cfg: nOrig() },
        { key: `member ${cfgId(a)}`, kind: 'member', cfg: a },
        { key: `member ${cfgId(b)}`, kind: 'member', cfg: b }
      ];
      for (const m of [a, b]) {
        const { ablationsOf } = await import('../../src/d1dp-campaign/catalog.ts');

        for (const x of ablationsOf(m)) items.push({ key: `ablation ${cfgId(m)} ${x.which}`, kind: 'ablation', of: cfgId(m), which: x.which, cfg: x.cfg });
      }
    }

    const out = await runPool(items, cmd === 'catalog' ? 'D24' : 'D19', cmd === 'catalog' ? 'diagnostic' : 'pilot');
    const base = out.get('control N/original')!;
    const members = items
      .filter((i) => i.kind === 'member')
      .map((i) => {
        const m = out.get(i.key)!;
        const t0eq = out.get(`ablation ${m.id} all new mechanisms OFF (T0-equivalent)`) ?? null;

        return {
          ...m,
          ablations: items.filter((x) => x.kind === 'ablation' && x.of === m.id).map((x) => ({ which: x.which, id: out.get(x.key)!.id, vsMember: compare(out.get(x.key)!, m) })),
          vsT0Equivalent: t0eq ? compare(m, t0eq) : 'no new mechanism: the member is its own T0-equivalent',
          vsNOriginal: compare(m, base)
        };
      });

    if (cmd === 'engineering') {
      const ok = {
        kind: 'diagnostics engineering self-test (D19 pilot use; booleans only)',
        replays: out.size,
        everyReplay: out.size === items.length,
        ledgersReconcile: [...out.values()].every((o) => Math.abs(o.lots.reduce((a, l) => a + l.net, 0) - o.summary.net) < 0.05 * Math.max(1, o.lots.length)),
        comparisons: members.every((m) => typeof m.vsNOriginal.attribution === 'string'),
        rc3Logs: members.some((m) => Object.values(m.books).some((b) => b.rc3 !== null)),
        seconds: (Date.now() - t0) / 1000
      };

      console.log(JSON.stringify(ok));
      process.exitCode = ok.everyReplay && ok.ledgersReconcile && ok.comparisons ? 0 : 1;
    } else {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(
        path.join(OUT, 'catalog-d24.json'),
        `${JSON.stringify(
          {
            kind: 'report-only §9.4 diagnostics of the frozen catalog (NON-OFFICIAL CPU, purpose diagnostic; development D24; never a selection, ranking or gate input)',
            catalog: { file: 'research/d1-downside-protection-campaign/FROZEN_CATALOG.json', sha256: catalogSha },
            conventions: 'A1 analysis.ts: canonicalMae signed (may be positive); maeFloored = max(0, −MAE); principal loss marked / liquidation (exit cost of the open shares) floored at zero; realized loss of closed lots; per lot of the $100,000 funded principal. Matching by (book, entry instant); attribution descriptive',
            members,
            controls: { 'N/original': base },
            seconds: (Date.now() - t0) / 1000,
            finished: new Date().toISOString()
          },
          null,
          0
        )}\n`
      );
      console.log(`diagnostics: ${members.length} members, ${out.size} replays, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  } else if (cmd === 'tail') {
    const cat = readJson<{ members: { id: string; label: string; roles: string[]; cfg: Cfg }[] }>(path.join(STUDY, 'FROZEN_CATALOG.json'));
    const door = await openCampaignDoor('D24', 'diagnostic', 'report-only §5.9 tail stress (in-sample 2016-2024, daily-bar approximation)');
    const own = { GDX: dailyOfDoor(door, 'GDX'), VGT: dailyOfDoor(door, 'VGT') };
    const proxies = { VGT: await loadProxy('XLK'), GDX: await loadProxy('GDXJ') };
    const rows = cat.members.map((m) => {
      const cfg = canonicalCfg(m.cfg);

      return {
        id: m.id,
        label: m.label,
        books: Object.fromEntries(
          (['GDX', 'VGT'] as const).map((s) => {
            const h = holdOf(cfg, s);
            const d = controlValuesOf(cfg, s).d ?? null;

            return [`D1:${s}`, { holdDays: h.days, holdBasis: h.basis, stopDistancePct: d === null ? null : d / 10, inSample: { unprotected: stress(own[s], h.days, null), protected: d === null ? null : stress(own[s], h.days, d) }, proxy: { symbol: s === 'VGT' ? 'XLK' : 'GDXJ', unprotected: stress(proxies[s], h.days, null), protected: d === null ? null : stress(proxies[s], h.days, d) } }];
          })
        )
      };
    });

    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(
      path.join(OUT, 'tail-stress.json'),
      `${JSON.stringify({ labels: { inSample: 'in-sample stress (examined history 2016–2024; not evidence from unseen history)', proxy: 'proxy, same period, not disjoint; read only through 2024-12-31 (verified byte prefix)', precision: 'daily-bar approximation (no minute precision is claimed); the RC 3 mechanisms are not modelled (hold window and protective stop only)' }, proxies: { XLK: { pin: proxies.VGT.pin, jumpsOver25pct: proxies.VGT.jumps }, GDXJ: { pin: proxies.GDX.pin, jumpsOver25pct: proxies.GDX.jumps } }, rows, finished: new Date().toISOString() }, null, 1)}\n`
    );
    console.log(`tail stress: ${rows.length} rows`);
  } else throw new Error('catalog | tail | engineering');
}
