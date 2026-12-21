// MSD1 A05A offline continuation §3C: regenerate the cutoff-specific seed manifests of all 240 seeded search jobs
// (60 compositions × C19/C21/C23/C24) through the production builder (src/multi-security-d1-pool-a05a/seeds.ts) and
// verify each through verifySeedManifest. It reads only sealed SD03/SD04 selection records, never market data.
// It writes one file per cutoff with the full manifests, and a summary with the counts and the source hashes that
// explain the reported 10,696 seeds.
//   node --no-maglev --experimental-transform-types tools/multi-security-d1-pool/a05a/eng2/seeds_all.ts --out DIR
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..');
const S = await import(path.join(repoRoot, 'src/multi-security-d1-pool-a05a/seeds.ts'));
const D = await import(path.join(repoRoot, 'src/multi-security-d1-pool-a05a/domain.ts'));
const out = process.argv[process.argv.indexOf('--out') + 1]!;
const matrix = JSON.parse(fs.readFileSync(path.join(repoRoot, 'research/multi-security-d1-pool/assignment05a/preparation/plan/job-matrix.json'), 'utf8'));
const canon = (x: unknown): string =>
  JSON.stringify(x, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const jobs = (matrix.search as { job: string; cutoff: string; composition: string; books: string[]; arm: string; size: number }[]).filter((j) => j.arm === 'seeded');
const byCutoff: Record<string, unknown[]> = {};
const rows: Record<string, unknown>[] = [];
const sources = new Map<string, string>();

fs.mkdirSync(out, { recursive: true });
for (const j of jobs) {
  const space = new D.Space(D.armDomain(j.books, 'seeded'), 'seeded');
  const { manifest, candidates } = S.buildSeedManifest({ repoRoot, cutoff: j.cutoff, composition: j.composition, books: j.books, job: j.job, space });
  const back = S.verifySeedManifest(manifest, j, space, (_e: unknown) => candidates[manifest.seeds.indexOf(_e)], repoRoot);

  if (back.length !== manifest.seeds.length) throw new Error(`${j.job}: verification returned ${back.length}`);
  for (const s of manifest.sources) {
    const prev = sources.get(s.file);

    if (prev && prev !== s.sha256) throw new Error(`${s.file}: two hashes`);
    sources.set(s.file, s.sha256);
  }
  (byCutoff[j.cutoff] ??= []).push(manifest);
  rows.push({
    job: j.job,
    cutoff: j.cutoff,
    composition: j.composition,
    size: j.size,
    seeds: manifest.seeds.length,
    considered: manifest.considered,
    rejected: manifest.rejected.length,
    firstIsSd04Selection: manifest.seeds[0]?.source === 'SD04-selection',
    manifestSha256: sha(canon(manifest))
  });
}
const files: Record<string, string> = {};

for (const [c, ms] of Object.entries(byCutoff)) {
  const f = path.join(out, `seed-manifests-${c}.json`);
  const text = JSON.stringify({ schema: 'msd1-a05a-seed-manifests/1', cutoff: c, manifests: ms }) + '\n';

  fs.writeFileSync(f, text);
  files[c] = sha(text);
}
const total = rows.reduce((t, r) => t + (r.seeds as number), 0);
const per = (k: string) =>
  Object.fromEntries([...new Set(rows.map((r) => r[k] as string | number))].sort().map((v) => [v, rows.filter((r) => r[k] === v).reduce((t, r) => t + (r.seeds as number), 0)]));
const summary = {
  schema: 'msd1-a05a-seed-summary/1',
  jobs: rows.length,
  seeds: total,
  reported: 10_696,
  equalToReported: total === 10_696,
  rejected: rows.reduce((t, r) => t + (r.rejected as number), 0),
  minPerJob: Math.min(...rows.map((r) => r.seeds as number)),
  maxPerJob: Math.max(...rows.map((r) => r.seeds as number)),
  firstIsSd04Selection: rows.filter((r) => r.firstIsSd04Selection).length,
  byCutoff: per('cutoff'),
  bySize: per('size'),
  files,
  sources: Object.fromEntries([...sources.entries()].sort()),
  rows
};

fs.writeFileSync(path.join(out, 'SEED_SUMMARY.json'), JSON.stringify(summary, null, 1) + '\n');
console.log(JSON.stringify({ jobs: summary.jobs, seeds: total, equalToReported: summary.equalToReported, rejected: summary.rejected, first: summary.firstIsSd04Selection, byCutoff: summary.byCutoff, bySize: summary.bySize }));
