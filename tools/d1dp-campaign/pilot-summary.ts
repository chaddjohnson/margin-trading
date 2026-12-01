// The engineering pilot's summary (PROTOCOL.md §12): per pilot job — lanes, requested / fresh / archive-hit evaluations,
// wall time, requested and fresh evaluations per second, device batches, GPU utilization and VRAM (telemetry), the main
// process's peak RSS, the archive's bytes and bytes per fresh evaluation, distinct configurations; the recovery and
// concurrency comparisons; the compression record. ENGINEERING ONLY: no net, risk value or identity outcome is read.
// Writes results/pilot/summary.json and summary.md.
//   node --no-maglev --experimental-transform-types tools/d1dp-campaign/pilot-summary.ts
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const study = path.join(repoRoot, 'research/d1-downside-protection-campaign');
const jobsDir = path.join(study, 'results/jobs');
const jl = (f: string) =>
  fs.existsSync(f)
    ? fs
        .readFileSync(f, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as Record<string, number | string | boolean>)
    : [];
const size = (f: string) => (fs.existsSync(f) ? fs.statSync(f).size : null);
const jobs = fs
  .readdirSync(jobsDir)
  .filter((j) => j.startsWith('pilot-'))
  .sort();
const storage = jl(path.join(study, 'results/storage/ARCHIVE_MANIFEST.jsonl'));
const rows = jobs.map((job) => {
  const p = JSON.parse(fs.readFileSync(path.join(jobsDir, job, 'pilot.json'), 'utf8')) as {
    shape?: { id: string; door: string; kind: string; strata: string[]; schedule?: string };
    lanes?: { requested: number; classes: number; islands: number }[];
    compute: {
      fresh: number;
      archiveHits: number;
      unique: number;
      freshAllRuns: number;
      priorRuns: string[];
      wallSeconds: number;
    };
    peaks?: { rss: number };
    wallSeconds: number;
    requested?: number;
    members?: number;
  };
  const tel = jl(path.join(jobsDir, job, 'telemetry.jsonl'));
  const rec = jl(path.join(jobsDir, job, 'receipts.jsonl'));
  // the uncompressed archive's bytes (after the D3 compression: the manifest's original size; the .zst size separately)
  const compressed = storage.find((x) => x.job === job) as
    { original?: { bytes: number }; zst?: { bytes: number } } | undefined;
  const archive = size(path.join(study, 'cache/jobs', job, 'archive.sqlite')) ?? compressed?.original?.bytes ?? null;
  const requested = p.lanes ? p.lanes.reduce((a, l) => a + l.requested, 0) : (p.requested ?? 0);
  const busy = tel.filter((t) => Number(t.utilizationPct) > 0);

  return {
    job,
    shape: p.shape?.id ?? 'Q-D19',
    door: p.shape?.door ?? 'D19',
    kind: p.shape?.kind ?? 'qualify',
    schedule: p.shape?.schedule ?? (p.shape ? 'pilot' : 'qualification'),
    lanes: p.lanes?.length ?? 0,
    members: p.members ?? null,
    requested,
    fresh: p.compute.fresh,
    freshAllRuns: p.compute.freshAllRuns,
    archiveHits: p.compute.archiveHits,
    unique: p.compute.unique,
    priorRuns: p.compute.priorRuns,
    wallSeconds: Math.round(p.wallSeconds),
    requestedPerSecond: Math.round(requested / Math.max(1, p.wallSeconds)),
    freshPerSecond: Math.round(p.compute.fresh / Math.max(1, p.wallSeconds)),
    batches: rec.length,
    cpuScored: rec.reduce((a, r) => a + Number(r.cpuScored ?? 0), 0),
    gpuUtilizationMeanPct: busy.length
      ? Math.round(busy.reduce((a, t) => a + Number(t.utilizationPct), 0) / busy.length)
      : null,
    vramPeakMiB: tel.length ? Math.max(...tel.map((t) => Number(t.memoryUsedMiB))) : null,
    rssPeakGiB: p.peaks ? Math.round((p.peaks.rss / 1024 ** 3) * 100) / 100 : null,
    archiveBytes: archive,
    archiveZstBytes: compressed?.zst?.bytes ?? null,
    bytesPerFresh: archive && p.compute.unique ? Math.round(archive / p.compute.unique) : null,
    classes: p.lanes ? p.lanes.reduce((a, l) => a + l.classes, 0) : null
  };
});
const compares = fs.existsSync(path.join(study, 'results/pilot'))
  ? fs
      .readdirSync(path.join(study, 'results/pilot'))
      .filter((f) => f.startsWith('compare-'))
      .map(
        (f) =>
          JSON.parse(fs.readFileSync(path.join(study, 'results/pilot', f), 'utf8')) as {
            other: { job: string; events: string[] };
            identical: boolean;
            rowsDiffering: number;
            lanesIdentical: boolean;
            reference: { rows: number };
          }
      )
  : [];
const fsStat = fs.statfsSync(study);
const duBytes = (d: string): number =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d, { withFileTypes: true })
        .reduce(
          (a, e) =>
            a +
            (e.isDirectory() ? duBytes(path.join(d, e.name)) : e.isFile() ? fs.statSync(path.join(d, e.name)).size : 0),
          0
        )
    : 0;
const resources = {
  diskFreeBytes: Number(fsStat.bavail) * Number(fsStat.bsize),
  diskTotalBytes: Number(fsStat.blocks) * Number(fsStat.bsize),
  campaignCacheBytes: duBytes(path.join(study, 'cache')),
  guardFreeBytes: 40 * 1024 ** 3
};
const out = {
  kind: 'd1dp-campaign engineering pilot summary (engineering only)',
  t: new Date().toISOString(),
  resources,
  jobs: rows,
  recovery: compares.map((c) => ({
    job: c.other.job,
    identical: c.identical,
    rows: c.reference.rows,
    rowsDiffering: c.rowsDiffering,
    lanesIdentical: c.lanesIdentical
  })),
  compression: storage,
  pass: compares.length > 0 && compares.every((c) => c.identical) && rows.every((r) => r.cpuScored === 0)
};

fs.mkdirSync(path.join(study, 'results/pilot'), { recursive: true });
fs.writeFileSync(path.join(study, 'results/pilot/summary.json'), `${JSON.stringify(out, null, 1)}\n`);

const md = [
  '| Job | Door | Kind / schedule | Lanes | Requested | Fresh | Hits | Wall s | Requested/s | Fresh/s | Batches | GPU util % | VRAM MiB | RSS GiB | Archive MB | Bytes/fresh |',
  '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...rows
    .map((r) =>
      [
        r.job,
        r.door,
        `${r.kind} / ${r.schedule}`,
        r.lanes || r.members,
        r.requested,
        r.fresh,
        r.archiveHits,
        r.wallSeconds,
        r.requestedPerSecond,
        r.freshPerSecond,
        r.batches,
        r.gpuUtilizationMeanPct,
        r.vramPeakMiB,
        r.rssPeakGiB,
        r.archiveBytes ? Math.round(r.archiveBytes / 1e6) : null,
        r.bytesPerFresh
      ].join(' | ')
    )
    .map((l) => `| ${l} |`)
].join('\n');

fs.writeFileSync(path.join(study, 'results/pilot/summary.md'), `${md}\n`);
console.log(JSON.stringify({ jobs: rows.length, recovery: out.recovery, pass: out.pass }));
