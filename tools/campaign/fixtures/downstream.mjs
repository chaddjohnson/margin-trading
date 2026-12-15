// SD04-inspired synthetic downstream fixture (OPS01): a "chains" analysis over gzip'd JSON "replay" files.
//
// SD04's chains stage cached every parsed replay file for the whole run (≈1.04 heap bytes per JSON byte) and died with
// exit 134 under a fixed 12 GB heap (evidence/am4/chains/memory-probe.txt on the research branch). This fixture
// reproduces that SHAPE with small synthetic data only (no market data, no strategy code):
//   gen     write --files deterministic gzip'd JSON files (seeded; identical bytes on every run)
//   chains  walk every subject's chain across folds plus overlapping cross-chains (files are revisited), and write the
//           aggregate. --mode cache-all keeps every parsed file (the SD04 pattern: heap grows with the data);
//           --mode bounded keeps at most --cache parsed files (LRU) and re-parses evicted ones. Both modes write
//           byte-identical output (same sha256) — a memory-only helper change proven not to change results.
// Metrics (peak heapUsed / RSS, parses, cache hits) go to --metrics, never into the output.
// Run only as `node --no-maglev …` (repository policy for every Node process).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

if (!process.execArgv.includes('--no-maglev')) {
  console.error('downstream.mjs: run as node --no-maglev (docs/gpu/README.md §3a)');
  process.exit(2);
}
const args = Object.fromEntries(process.argv.slice(3).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
  return acc;
}, []));
const cmd = process.argv[2];
const dir = args.dir;
const FOLDS = 3;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function atomicWrite(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, data);
  const fd = fs.openSync(tmp, 'r');
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  fs.renameSync(tmp, file);
}

function gen() {
  const files = Number(args.files || 36);
  const records = Number(args.records || 6000);
  const seed = Number(args.seed || 7);
  fs.mkdirSync(dir, { recursive: true });
  const subjects = Math.ceil(files / FOLDS);
  let n = 0;
  for (let s = 0; s < subjects; s++) {
    for (let f = 0; f < FOLDS && n < files; f++, n++) {
      const rnd = mulberry32(seed * 1000003 + s * 101 + f);
      let v = 100000;
      const equity = [];
      for (let i = 0; i < records; i++) {
        v *= 1 + (rnd() - 0.4985) * 0.02;
        equity.push({ d: i, v: Math.round(v * 100) / 100, x: Math.round(rnd() * 1e6), tag: `s${s}f${f}i${i}` });
      }
      const body = JSON.stringify({ subject: s, fold: f, equity });
      atomicWrite(path.join(dir, `s${String(s).padStart(3, '0')}-f${f}.json.gz`), zlib.gzipSync(body, { level: 6 }));
    }
  }
  console.log(`gen: ${n} files, ${records} records each, seed ${seed} → ${dir}`);
}

function chains() {
  const mode = args.mode || 'cache-all';
  const cap = Number(args.cache || 4);
  const files = fs.readdirSync(dir).filter((x) => x.endsWith('.json.gz')).sort();
  const subjects = [...new Set(files.map((x) => x.slice(0, 4)))];
  const cache = new Map();
  let parses = 0;
  let hits = 0;
  let peakHeap = 0;
  let peakRss = 0;
  const sample = () => {
    const m = process.memoryUsage();
    peakHeap = Math.max(peakHeap, m.heapUsed);
    peakRss = Math.max(peakRss, m.rss);
  };
  const load = (name) => {
    if (cache.has(name)) {
      hits++;
      const v = cache.get(name);
      if (mode === 'bounded') { cache.delete(name); cache.set(name, v); }
      return v;
    }
    const v = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, name))).toString('utf8'));
    parses++;
    cache.set(name, v);
    if (mode === 'bounded') while (cache.size > cap) cache.delete(cache.keys().next().value);
    sample();
    return v;
  };
  const stats = (seq) => {
    let peak = -Infinity, mdd = 0, sum = 0, n = 0;
    for (const name of seq) {
      for (const r of load(name).equity) {
        peak = Math.max(peak, r.v);
        mdd = Math.max(mdd, (peak - r.v) / peak);
        sum += r.v;
        n++;
      }
    }
    return { n, mean: Math.round((sum / n) * 1e4) / 1e4, maxDrawdown: Math.round(mdd * 1e8) / 1e8 };
  };
  const out = { schema: 'mt-campaign-downstream-fixture/1', chains: [], cross: [] };
  for (const s of subjects) {
    const seq = files.filter((x) => x.startsWith(s));
    out.chains.push({ subject: s, files: seq.length, ...stats(seq) });
  }
  for (let i = 0; i + 1 < subjects.length; i++) { // overlapping cross-chains revisit files (like SD04's later passes)
    const seq = files.filter((x) => x.startsWith(subjects[i]) || x.startsWith(subjects[i + 1]));
    out.cross.push({ subjects: [subjects[i], subjects[i + 1]], ...stats(seq) });
  }
  const body = JSON.stringify(out) + '\n';
  const sha = crypto.createHash('sha256').update(body).digest('hex');
  atomicWrite(args.out, body);
  sample();
  const metrics = { mode, cache: mode === 'bounded' ? cap : null, files: files.length, parses, hits,
    peakHeapUsedBytes: peakHeap, peakRssBytes: peakRss, outputSha256: sha,
    maxOldSpaceSizeMiB: (process.execArgv.find((a) => a.startsWith('--max-old-space-size=')) || '').split('=')[1] || null };
  if (args.metrics) atomicWrite(args.metrics, JSON.stringify(metrics, null, 1) + '\n');
  console.log(`chains ${mode}: ${files.length} files, ${parses} parses, ${hits} hits, peak heap ${(peakHeap / 2 ** 20).toFixed(1)} MiB, ` +
    `peak RSS ${(peakRss / 2 ** 20).toFixed(1)} MiB, output sha256 ${sha}`);
}

if (cmd === 'gen') gen();
else if (cmd === 'chains') chains();
else { console.error('usage: node --no-maglev downstream.mjs gen|chains --dir D …'); process.exit(2); }
