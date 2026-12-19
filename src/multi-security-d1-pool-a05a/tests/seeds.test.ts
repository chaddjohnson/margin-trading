// MSD1-A05A job matrix validation and the seeded-arm import, on the SEALED development research records (SD03 banks,
// SD04 selections; no market data). Cutoff-specific manifests; future/foreign seed, changed-source and out-of-domain
// rejection; malformed, incomplete or wrong-door matrices refused.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { MATRIX_FILE, MatrixError, readMatrix, validateMatrix } from '../matrix.ts';
import { Space, armDomain } from '../domain.ts';
import { MAX_SEEDS, SeedError, buildSeedManifest, comboOrder, rebuildFromBanks, verifySeedManifest } from '../seeds.ts';
import type { Cutoff } from '../context.ts';

const root = path.resolve(import.meta.dirname, '../../..');
const raw = JSON.parse(fs.readFileSync(path.join(root, MATRIX_FILE), 'utf8'));
const clone = () => structuredClone(raw);

test('the frozen job matrix validates in full (720 + 240, 60 compositions 11/12/11/9/17, derived seeds)', () => {
  const m = readMatrix(root);

  assert.equal(m.search.length, 720);
  assert.equal(m.confirmation.length, 240);
  assert.equal(m.compositions.size, 60);
});

test('malformed, incomplete, wrong-door or tampered matrices are refused', () => {
  const cases: [string, (m: typeof raw) => void, RegExp][] = [
    ['missing job', (m) => m.search.pop(), /720 required|missing job/],
    ['duplicate job', (m) => (m.search[1].job = m.search[0].job), /duplicate job/],
    ['wrong door', (m) => (m.search[0].door = 'D24'), /wrong door/],
    ['FULL door', (m) => (m.confirmation[0].door = 'FULL'), /wrong door/],
    ['seed tampered', (m) => (m.search[3].seed.hex = '00000000-00000000-00000000-00000000'), /search seed/],
    ['selection seed', (m) => (m.search[3].selectionSeeds[1] = m.search[3].selectionSeeds[0]), /selection seed 2/],
    ['confirmation seed', (m) => (m.confirmation[5].confirmationSeeds.reverse()), /confirmation seed/],
    ['budget line', (m) => (m.search[7].requested.search = 60_000), /frozen schedule/],
    ['planned bound', (m) => (m.confirmation[2].plannedBound += 1), /plannedBound/],
    ['book order', (m) => m.search.find((j: { size: number }) => j.size > 1).books.reverse(), /canonical order|books differ/],
    ['empty', (m) => ((m.search = []), (m.confirmation = [])), /720 required/],
    ['dependency', (m) => (m.confirmation[0].dependsOn = m.confirmation[0].dependsOn.slice(1)), /dependsOn/]
  ];

  for (const [name, mut, re] of cases) {
    const m = clone();

    mut(m);
    assert.throws(() => validateMatrix(m), (e: Error) => e instanceof MatrixError && re.test(e.message), name);
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a05a-matrix-'));

  try {
    fs.mkdirSync(path.join(dir, path.dirname(MATRIX_FILE)), { recursive: true });
    fs.writeFileSync(path.join(dir, MATRIX_FILE), JSON.stringify(raw).slice(0, 5000));
    assert.throws(() => readMatrix(dir), /unreadable/, 'a truncated matrix');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('combination order: sum of indices, then lexicographic', () => {
  assert.deepEqual(comboOrder([2, 3]), [[0, 0], [0, 1], [1, 0], [0, 2], [1, 1], [1, 2]]);
  assert.equal(comboOrder([3, 3, 3]).length, 27);
});

const m = readMatrix(root);
const jobOf = (c: Cutoff, comp: string) => m.search.find((j) => j.cutoff === c && j.composition === comp && j.arm === 'seeded')!;

test('seed manifests: SD04 selection first, SD03 combinations, ≤64 distinct, inside the seeded domain; verified at use', () => {
  for (const [c, comp] of [['C19', 'SD05-38'], ['C21', 'SD05-38'], ['C24', 'SD05-01'], ['C23', 'SD05-12']] as const) {
    const j = jobOf(c, comp);
    const space = new Space(armDomain(j.books, 'seeded'), 'seeded');
    const { manifest, candidates } = buildSeedManifest({ repoRoot: root, cutoff: c, composition: comp, books: j.books, job: j.job, space });

    assert.ok(manifest.seeds.length >= 1 && manifest.seeds.length <= MAX_SEEDS, `${c} ${comp}`);
    assert.equal(new Set(manifest.seeds.map((s) => s.candidateId)).size, manifest.seeds.length);
    assert.ok(manifest.sources.every((s) => s.cutoff === c && s.file.includes(`/${c}`)));
    if (manifest.seeds[0]!.source === 'SD04-selection') assert.equal(manifest.seeds.filter((s) => s.source === 'SD04-selection').length, 1);

    const again = verifySeedManifest(manifest, { ...j }, space, rebuildFromBanks(c), root);

    assert.deepEqual(again, candidates);
    // the same build twice is identical (deterministic)
    assert.deepEqual(buildSeedManifest({ repoRoot: root, cutoff: c, composition: comp, books: j.books, job: j.job, space }).manifest, manifest);
  }
});

test('a multi-book composition with an SD04 selection at its cutoff gets it as its FIRST seed (SD04 subset naming)', () => {
  // SD05-12 = DE+SLV: SD04 selected DE+SLV#0.3 at C19 (sealed record); SD05-38 = DE+GDX+IBB+XME+KBE
  const counts = { sd04: 0, jobs: 0 };

  for (const j of m.search.filter((x) => x.arm === 'seeded' && x.cutoff === 'C19')) {
    const space = new Space(armDomain(j.books, 'seeded'), 'seeded');
    const mf = buildSeedManifest({ repoRoot: root, cutoff: 'C19', composition: j.composition, books: j.books, job: j.job, space }).manifest;

    counts.jobs++;
    if (mf.seeds[0]?.source === 'SD04-selection') counts.sd04++;
    if (j.composition === 'SD05-12') {
      assert.equal(mf.seeds[0]!.source, 'SD04-selection');
      assert.equal(mf.seeds[0]!.key, 'DE+SLV#0.3');
    }
  }
  assert.deepEqual(counts, { sd04: 58, jobs: 60 }, '58 of 60 compositions have an SD04 C19 selection');
});

test('future, foreign, changed and out-of-domain seeds are refused', () => {
  const j19 = jobOf('C19', 'SD05-38');
  const j21 = jobOf('C21', 'SD05-38');
  const space = new Space(armDomain(j19.books, 'seeded'), 'seeded');
  const m21 = buildSeedManifest({ repoRoot: root, cutoff: 'C21', composition: 'SD05-38', books: j21.books, job: j21.job, space }).manifest;
  const m19 = buildSeedManifest({ repoRoot: root, cutoff: 'C19', composition: 'SD05-38', books: j19.books, job: j19.job, space }).manifest;
  const v = (mm: typeof m19, j = j19) => () => verifySeedManifest(mm, j, space, rebuildFromBanks(j.cutoff), root);

  assert.throws(v(m21), (e: Error) => e instanceof SeedError, 'a C21 manifest for a C19 job');
  assert.throws(v({ ...m21, job: j19.job, cutoff: 'C19' }), /future or foreign seed refused/, 'a C21 source relabelled C19');
  assert.throws(v({ ...m19, sources: [...m19.sources, { ...m21.sources[0]!, cutoff: 'C19' }] }), /future or foreign/);
  assert.throws(v({ ...m19, sources: [{ ...m19.sources[0]!, sha256: '0'.repeat(64) }] }), /changed since/);
  assert.throws(v({ ...m19, seeds: [{ ...m19.seeds[0]!, candidateId: 'dp1-0000000000000000' }] }), /rebuilds to/);
  assert.throws(v({ ...m19, max: 65 }), /more than 64/);

  // the plain arm's domain has no emergency / cap genes: a seed carrying either is out of that domain
  const plain = new Space(armDomain(j19.books, 'plain'), 'plain');
  const built = buildSeedManifest({ repoRoot: root, cutoff: 'C19', composition: 'SD05-38', books: j19.books, job: j19.job, space: plain });

  assert.ok(built.manifest.rejected.every((r) => /outside the seeded domain/.test(r.reason)));
  assert.equal(built.manifest.seeds.length + built.manifest.rejected.length <= built.manifest.considered, true);
});
