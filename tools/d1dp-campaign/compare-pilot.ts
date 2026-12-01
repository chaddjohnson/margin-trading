// The campaign pilot's recovery comparison (PROTOCOL.md §12): an interrupted-and-resumed pilot job against its
// uninterrupted twin — identical archived evaluations (key → canonical record), identical archived configurations and
// identical full lane results (lanes-full.json: every lane's counts, rungs, refinements, shortlist and frontier).
// Engineering identity only: no outcome is printed. Read-only on both jobs.
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/compare-pilot.ts <reference job> <other job> [--out <json>]
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const study = path.join(repoRoot, 'research/d1-downside-protection-campaign');
const [a, b] = process.argv.slice(2);
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1]! : null;

if (!a || !b) throw new Error('usage: compare-pilot.ts <reference job> <other job> [--out <json>]');

const h = (s: string) => createHash('sha256').update(s).digest('hex');
const load = (job: string) => {
  const f = path.join(study, 'cache/jobs', job, 'archive.sqlite');

  if (!fs.existsSync(f)) throw new Error(`no archive for job ${job}`);

  const db = new DatabaseSync(f, { readOnly: true });
  const rows = new Map((db.prepare('SELECT key, json FROM points').all() as { key: string; json: string }[]).map((r) => [r.key, h(r.json)]));
  const configs = new Map((db.prepare('SELECT key, json FROM configs').all() as { key: string; json: string }[]).map((r) => [r.key, h(r.json)]));

  db.close();

  const lf = path.join(study, 'results/jobs', job, 'lanes-full.json');
  const lanes = fs.existsSync(lf) ? h(fs.readFileSync(lf, 'utf8')) : null;
  const complete = fs.existsSync(path.join(study, 'results/jobs', job, 'complete.json'));
  const events = fs.existsSync(path.join(study, 'results/jobs', job, 'events.jsonl'))
    ? fs
        .readFileSync(path.join(study, 'results/jobs', job, 'events.jsonl'), 'utf8')
        .trim()
        .split('\n')
        .map((l) => (JSON.parse(l) as { kind?: string; event?: string }).kind ?? (JSON.parse(l) as { event?: string }).event)
    : [];

  return { rows, configs, lanes, complete, events };
};
const A = load(a);
const B = load(b);
const diff = (x: Map<string, string>, y: Map<string, string>) => [...x].filter(([k, v]) => y.get(k) !== v).length + [...y.keys()].filter((k) => !x.has(k)).length;
const rec = {
  kind: 'd1dp-campaign pilot recovery comparison (engineering identity)',
  t: new Date().toISOString(),
  reference: { job: a, rows: A.rows.size, configs: A.configs.size, complete: A.complete },
  other: { job: b, rows: B.rows.size, configs: B.configs.size, complete: B.complete, events: B.events },
  rowsDiffering: diff(A.rows, B.rows),
  configsDiffering: diff(A.configs, B.configs),
  lanesIdentical: A.lanes !== null && A.lanes === B.lanes,
  identical: A.complete && B.complete && diff(A.rows, B.rows) === 0 && diff(A.configs, B.configs) === 0 && A.lanes !== null && A.lanes === B.lanes
};

if (out) fs.writeFileSync(path.resolve(repoRoot, out), `${JSON.stringify(rec, null, 1)}\n`);
console.log(JSON.stringify({ identical: rec.identical, rows: A.rows.size, rowsDiffering: rec.rowsDiffering, configsDiffering: rec.configsDiffering, lanesIdentical: rec.lanesIdentical }));
process.exitCode = rec.identical ? 0 : 2;
