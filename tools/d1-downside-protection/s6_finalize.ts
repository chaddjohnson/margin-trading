// Seals stage S6's outputs (PROTOCOL.md §8): verifies the completed run against the freeze (design, count, no failure,
// output hashes), then writes once and seals
//   results/screening/summaries.jsonl.gz      every configuration's summary and comparison (committed);
//   results/screening/ledgers-subset.jsonl.gz the complete ledgers of every configuration except the A1 and B2 grids,
//                                             plus A1 and B2 points on the representative values (committed);
//   results/screening/screening-record.json   counts, timing, hashes of the full cache ledgers (cache/screening/
//                                             ledgers.jsonl and its .gz), the design hash and the code digest.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/d1-downside-protection/s6_finalize.ts
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { cacheDir, resultsDir, sealsLog } from '../../src/d1-downside-protection/context.ts';
import { design } from '../../src/d1-downside-protection/grid.ts';
import { codeDigest, designHash } from '../../src/d1-downside-protection/freezeLib.ts';
import { rel, sealJson, sha256File, sha256Text } from '../../src/d1-downside-protection/records.ts';

const dir = path.join(cacheDir, 'screening');
const complete = JSON.parse(fs.readFileSync(path.join(dir, 'complete.json'), 'utf8')) as Record<string, unknown> & { summariesSha256: string; ledgersSha256: string };
const freeze = JSON.parse(fs.readFileSync(path.join(resultsDir, 'protocol-freeze.json'), 'utf8')) as { design: { sha256: string; configurations: number }; code: { digest: string } };
const d = design();

if (designHash(d) !== freeze.design.sha256 || d.length !== freeze.design.configurations) throw new Error('the design differs from its freeze');
if (codeDigest() !== freeze.code.digest) throw new Error('the screening code differs from its freeze');

const sumFile = path.join(dir, 'summaries.jsonl');
const ledFile = path.join(dir, 'ledgers.jsonl');

if (sha256File(sumFile) !== complete.summariesSha256 || sha256File(ledFile) !== complete.ledgersSha256) throw new Error('the outputs differ from the completion record');

const summaries = fs.readFileSync(sumFile, 'utf8').split('\n').filter(Boolean);
const ids = new Set(summaries.map((l) => (JSON.parse(l) as { id: string }).id));

if (summaries.length !== d.length || d.some((c) => !ids.has(c.id))) throw new Error('not every configuration of the design is present exactly once');
if (summaries.some((l) => !(JSON.parse(l) as { ok: boolean }).ok)) throw new Error('a configuration failed');

const sealBuffer = (file: string, buf: Buffer, label: string) => {
  if (fs.existsSync(file)) throw new Error(`${rel(file)} exists: write-once`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, buf);
  fs.renameSync(`${file}.tmp`, file);
  fs.chmodSync(file, 0o444);

  const sha256 = sha256Text(buf);

  fs.appendFileSync(sealsLog, `${JSON.stringify({ t: new Date().toISOString(), file: rel(file), sha256, label })}\n`);
  return sha256;
};

// the committed ledger subset
const repA1 = new Set(['L5.0% Q5.0% k2', 'L3.0% Q4.0% k1', 'L8.0% Q8.0% k3']);
const keep = (id: string) => {
  const c = d.find((x) => x.id === id)!;

  if (c.family === 'A1') return [...repA1].some((p) => c.label.startsWith(p));
  if (c.family === 'B2') return c.label.startsWith('S2.0% D3.0% U3.0%');
  return true;
};
const subset: string[] = [];

for (const line of fs.readFileSync(ledFile, 'utf8').split('\n').filter(Boolean)) {
  const id = (JSON.parse(line) as { id: string }).id;

  if (keep(id)) subset.push(line);
}

const outDir = path.join(resultsDir, 'screening');
const sumSha = sealBuffer(path.join(outDir, 'summaries.jsonl.gz'), gzipSync(Buffer.from(`${summaries.join('\n')}\n`), { level: 9 }), 'S6 screening summaries (all 7,125 configurations)');
const subSha = sealBuffer(path.join(outDir, 'ledgers-subset.jsonl.gz'), gzipSync(Buffer.from(`${subset.join('\n')}\n`), { level: 9 }), 'S6 complete ledgers, committed subset');
const fullGz = path.join(dir, 'ledgers.jsonl.gz');

if (!fs.existsSync(fullGz)) fs.writeFileSync(fullGz, gzipSync(fs.readFileSync(ledFile), { level: 9 }));

sealJson(path.join(outDir, 'screening-record.json'), {
  kind: 'd1-downside-protection S6 screening record',
  evidence: 'development diagnostic (non-official CPU), fixed incumbents, D24 only (previously examined development history)',
  design: freeze.design,
  codeDigest: freeze.code.digest,
  run: complete,
  committed: {
    summaries: { file: 'research/d1-downside-protection/results/screening/summaries.jsonl.gz', sha256: sumSha, lines: summaries.length },
    ledgersSubset: { file: 'research/d1-downside-protection/results/screening/ledgers-subset.jsonl.gz', sha256: subSha, lines: subset.length, rule: 'every configuration except the A1 and B2 grids; A1 points with (L, Q, k) = (5.0, 5.0, 2), (3.0, 4.0, 1), (8.0, 8.0, 3) in every reference and activation; B2 points with (S, D, U) = (2.0, 3.0, 3.0)' }
  },
  cacheOnly: {
    ledgers: { file: rel(ledFile), sha256: sha256File(ledFile), bytes: fs.statSync(ledFile).size },
    ledgersGz: { file: rel(fullGz), sha256: sha256File(fullGz), bytes: fs.statSync(fullGz).size },
    reproduce: 'the same frozen command on the same commit reproduces both files byte for byte (deterministic engine; ledger lines in completion order, so compare by id)'
  }
}, 'S6 screening record');
console.log(JSON.stringify({ summaries: summaries.length, subset: subset.length, sumSha, subSha }));
