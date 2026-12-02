// Assignment 4 S6: continuous full runs of every unique effective configuration of the frozen catalog (418 members + 840
// ablation rows; FINAL_EVALUATION_EXECUTION.md §4) on ONE door — REPORT-ONLY, non-official CPU (purpose `diagnostic`).
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/d1dp-campaign/final/replay.ts \
//     --door vintage|D24 --out <file.jsonl.gz> [--only id,id] [--limit n] [--workers n] \
//     [--dev-end D --val-end D --episode-before D --episode-to D]   (D24 analogue calendars for the engineering tests)
// The vintage door opens only after the sealed, committed validation and vintage (door.ts); D24 is the development door
// (campaign door guard, use 'diagnostic'). Deterministic: a rerun reproduces the same output (it is written to <out>.part
// and renamed at the end; an interrupted run is simply rerun).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { declaredPurpose } from '../../../src/gpu-backend/purpose.ts';
import { benchmarks } from '../../../src/d1-downside-protection/subjects.ts';
import { openCampaignDoor } from '../../../src/d1dp-campaign/doors.ts';
import { frozenCatalogFile } from '../../../src/d1dp-campaign/doors.ts';
import { type Cfg, canonicalCfg, cfgId, setFixedGrowth } from '../../../src/d1dp-campaign/space.ts';
import { readJson } from '../../../src/d1dp-campaign/records.ts';
import type { Door } from '../../../src/vg-d1-growth-joint/data.ts';
import { type Calendar, A4_CALENDAR, analyzeRun } from './lib.ts';
import { openVintageDoor } from './door.ts';

export interface Declared {
  kind: 'control' | 'candidate' | 'ablation';
  id: string; // the declared identity (= the executed identity: every row executes its own riskId3)
  index: number; // the catalog order (members 0…417, ablations 0…839)
  label: string;
  roles?: string[];
  of?: string;
  which?: string;
  equalsCatalogMember?: string | null;
}
export interface Item {
  id: string;
  key: string; // id, or id~v<k> for a second serialization of one identity (an inert setting the identity drops)
  cfg: Cfg;
  declared: Declared[];
}

// the frozen subject set: every member and every ablation row, grouped by effective identity (pure)
export const itemsOf = (catalog: {
  members: { id: string; label: string; roles: string[]; cfg: Cfg }[];
  ablations: { rows: { of: string; which: string; id: string; cfg: Cfg; equalsCatalogMember: string | null }[] };
}): Item[] => {
  const map = new Map<string, Item>();
  const add = (cfg: Cfg, d: Declared) => {
    const c = canonicalCfg(cfg);

    if (cfgId(c) !== d.id) throw new Error(`${d.kind} ${d.index} ${d.id}: its configuration does not reproduce its identity`);

    // one execution per (identity, exact serialization): where the identity canonicalizes an inert setting away but the
    // executable configurations differ, BOTH are executed and their outcomes must be identical (checked by assemble)
    const variants = [...map.values()].filter((x) => x.id === d.id);
    const same = variants.find((x) => JSON.stringify(x.cfg) === JSON.stringify(c));

    if (same) same.declared.push(d);
    else {
      const key = variants.length ? `${d.id}~v${variants.length + 1}` : d.id;

      map.set(key, { id: d.id, key, cfg: c, declared: [d] });
    }
  };

  catalog.members.forEach((m, i) =>
    add(m.cfg, { kind: m.roles.some((r) => r.startsWith('control')) ? 'control' : 'candidate', id: m.id, index: i, label: m.label, roles: m.roles })
  );
  catalog.ablations.rows.forEach((a, i) =>
    add(a.cfg, { kind: 'ablation', id: a.id, index: i, label: `${a.which} of ${a.of}`, of: a.of, which: a.which, equalsCatalogMember: a.equalsCatalogMember })
  );
  return [...map.values()];
};

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);

const calendarOf = (door: Door, o: { devEnd?: string; valEnd?: string; episodeBefore?: string; episodeTo?: string }, name: string): Calendar => {
  const end = door.dates.at(-1)!;

  if (name === 'vintage') return A4_CALENDAR(end);
  if (!o.devEnd || !o.valEnd || !o.episodeBefore || !o.episodeTo) throw new Error('a development-door analogue needs --dev-end --val-end --episode-before --episode-to');
  return { devEnd: o.devEnd, valEnd: o.valEnd, end, episodeBefore: o.episodeBefore, episodeTo: o.episodeTo };
};

const openDoor = (name: string, purpose: string) =>
  name === 'vintage' ? openVintageDoor(purpose) : name === 'D24' ? openCampaignDoor('D24', 'diagnostic', purpose) : Promise.reject(new Error(`--door vintage|D24 (not ${name})`));

if (!isMainThread) {
  const { doorName, cal } = workerData as { doorName: string; cal: Omit<Calendar, 'end'> & { end?: string } };

  setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

  const door = await openDoor(doorName, 'Assignment 4 report-only continuous run worker (non-official CPU)');
  const calendar = calendarOf(door, cal, doorName);

  parentPort!.on('message', (it: Item | null) => {
    if (it === null) return parentPort!.close();
    try {
      const t0 = Date.now();
      const out = analyzeRun(door, canonicalCfg(it.cfg), calendar);

      if (out.id !== it.id) throw new Error(`executed ${out.id} for ${it.id}`);
      parentPort!.postMessage({ ok: true, key: it.key, ms: Date.now() - t0, line: JSON.stringify({ key: it.key, ...out, declared: it.declared }) });
    } catch (e) {
      parentPort!.postMessage({ ok: false, id: it.id, error: (e as Error).stack });
    }
  });
} else if (import.meta.url === `file://${process.argv[1]}`) {
  if (declaredPurpose() !== 'diagnostic') throw new Error('the report-only replay runs only with GPU_POLICY_PURPOSE=diagnostic (non-official CPU)');

  const doorName = opt('door') ?? '';
  const outFile = opt('out');

  if (!outFile) throw new Error('--out <file.jsonl.gz>');

  setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

  let items = itemsOf(readJson(frozenCatalogFile));

  if (opt('only')) {
    const only = new Set(opt('only')!.split(','));

    items = items.filter((x) => only.has(x.id) || only.has(x.key));
  }
  if (opt('limit')) items = items.slice(0, Number(opt('limit')));

  const cal = { devEnd: opt('dev-end'), valEnd: opt('val-end'), episodeBefore: opt('episode-before'), episodeTo: opt('episode-to') };
  const n = Math.min(Number(opt('workers') ?? 10), os.cpus().length, items.length);
  const part = `${outFile}.part`;

  fs.mkdirSync(path.dirname(outFile), { recursive: true });

  // outputs are kept and written in the catalog's execution order at the end (deterministic bytes; timings in a sidecar)
  const lines = new Map<string, string>();
  const timing: Record<string, number> = {};
  const t0 = Date.now();
  let next = 0;
  let done = 0;

  console.error(`[final] ${items.length} unique configurations on ${doorName}, ${n} workers`);
  await Promise.all(
    Array.from({ length: n }, () => {
      const w = new Worker(new URL(import.meta.url), { workerData: { doorName, cal } });

      return new Promise<void>((resolve, reject) => {
        const feed = () => (next < items.length ? w.postMessage(items[next++]) : (w.postMessage(null), resolve()));

        w.on('message', (m: { ok: boolean; key?: string; ms?: number; line?: string; id?: string; error?: string }) => {
          if (!m.ok) return reject(new Error(`${m.id}: ${m.error}`));
          lines.set(m.key!, m.line!);
          timing[m.key!] = m.ms!;
          done++;
          if (done % 50 === 0) console.error(`[final] ${done}/${items.length} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
          feed();
        });
        w.on('error', reject);
        w.on('online', feed);
      });
    })
  );
  if (lines.size !== items.length) throw new Error(`${lines.size} outputs for ${items.length} configurations`);
  fs.writeFileSync(part, zlib.gzipSync(items.map((it) => `${lines.get(it.key)}\n`).join(''), { level: 6 }));
  fs.writeFileSync(`${outFile}.timing.json`, `${JSON.stringify({ wallSeconds: (Date.now() - t0) / 1000, workers: n, ms: timing })}\n`);
  fs.renameSync(part, outFile);
  console.error(`[final] ${done} runs in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${outFile}`);
}
