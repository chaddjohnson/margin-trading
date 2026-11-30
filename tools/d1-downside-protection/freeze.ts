// Writes and seals results/protocol-freeze.json (PROTOCOL.md status line): the protocol, brief and adoption hashes, the
// design hash and size, the screening code digest, the door pins, HEAD and the resource contract. Write-once.
//   GPU_POLICY_PURPOSE=diagnostic node --no-maglev --experimental-transform-types tools/d1-downside-protection/freeze.ts
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { doorSpecs } from '../../src/vg-d1-growth-joint/context.ts';
import { researchDir, resultsDir, repoRoot } from '../../src/d1-downside-protection/context.ts';
import { design } from '../../src/d1-downside-protection/grid.ts';
import { designHash, screeningCode, codeDigest } from '../../src/d1-downside-protection/freezeLib.ts';
import { sealJson, sha256File } from '../../src/d1-downside-protection/records.ts';

const d = design();
const rec = {
  kind: 'd1-downside-protection protocol freeze (S5)',
  t: new Date().toISOString(),
  head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repoRoot, encoding: 'utf8' }).trim(),
  protocol: { path: 'research/d1-downside-protection/PROTOCOL.md', sha256: sha256File(path.join(researchDir, 'PROTOCOL.md')) },
  brief: { path: 'research/d1-downside-protection/brief/BRIEF.md', sha256: sha256File(path.join(researchDir, 'brief', 'BRIEF.md')) },
  adoption: { path: 'research/d1-downside-protection/STANDARD_ADOPTION.json', sha256: sha256File(path.join(researchDir, 'STANDARD_ADOPTION.json')) },
  design: { sha256: designHash(d), configurations: d.length },
  code: { files: screeningCode, digest: codeDigest() },
  door: { name: 'D24', ...doorSpecs.D24 },
  resources: { workers: 12, batch: 6, unit: 'transient systemd user unit in d1dp.slice: MemoryHigh 44G, MemoryMax 48G, MemorySwapMax 0' }
};

sealJson(path.join(resultsDir, 'protocol-freeze.json'), rec, 'S5 protocol freeze (protocol, design, code digest, door)');
console.log(JSON.stringify({ protocol: rec.protocol.sha256, design: rec.design, code: rec.code.digest, head: rec.head }));
