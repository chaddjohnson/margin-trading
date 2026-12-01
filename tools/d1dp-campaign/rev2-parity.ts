// TARGETED CPU/GPU PARITY of revision 2's new strata (the user's Assignment 3 brief §6.3; PROTOCOL_R2.md §17) — NON-OFFICIAL
// (purpose parity-test), on the ACCEPTED binary (research/gpu-phase10/build/gb10, verified by its sha256 against the
// acceptance record), through the campaign's own door guard (pilot use: D19 / D24 only, logged in the campaign's
// results/doors.jsonl). Subjects fixed before any result: N genomes of each of T0's four stop-presence strata and T7V's four
// strata (screenGenomes + pinStratum with this tool's labels), under the option sets base, cost 20 bps, stop slippage
// +25 bps with next-open stops, and native D1 arm — every task with the risk envelope and the per-book (D1-only) risk
// outputs and returned trades. The comparison is the official gate's (src/gpu-backend/official.ts step 8) exactly: every
// book trade by trade (bookView), the pooled replay (poolView), the record, the envelope and d1Risk, zero tolerance, against
// the canonical CPU engine (runWithControls3 / evaluate3 / riskOf3). Output: results/parity-r2/<door>.json (counts and
// the keys of any mismatch; no net or risk value).
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/d1dp-campaign/rev2-parity.ts --door D19 --n 48
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { runWithControls3 } from '../../src/d1-risk-controls-rc3/run.ts';
import { evaluate3 } from '../../src/d1-risk-controls-rc3/evaluate.ts';
import { riskOf3 } from '../../src/d1-risk-controls-rc3/risk.ts';
import { vOptions } from '../../src/vg-l0-full-joint/nl0.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';
import { exportDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type Task } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { bookView, canonHash, poolView } from '../../src/gpu-backend/canon.ts';
import { declaredPurpose } from '../../src/gpu-backend/purpose.ts';
import { benchmarks } from '../../src/d1-downside-protection/subjects.ts';
import { cacheRoot, resultsDir } from '../../src/d1dp-campaign/context.ts';
import { decode, pinStratum, quadOf, screenGenomes, setFixedGrowth } from '../../src/d1dp-campaign/space.ts';
import { campaignStructures } from '../../src/d1dp-campaign/tracks.ts';
import { openCampaignDoor } from '../../src/d1dp-campaign/doors.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D19') as 'D19' | 'D24';
const N = Number(opt('n', '48'));

if (declaredPurpose() !== 'parity-test') throw new Error('run with GPU_POLICY_PURPOSE=parity-test (non-official)');

const accepted = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../config/gpu-backend/acceptance.json'), 'utf8')) as { binary: { sha256: string }; status: string };
const binarySha = createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex');

if (accepted.status !== 'ACCEPTED' || binarySha !== accepted.binary.sha256) throw new Error(`the binary ${binarySha.slice(0, 12)} is not the accepted ${accepted.binary.sha256.slice(0, 12)}`);

setFixedGrowth(benchmarks()['N/original'].subject.quad.g.VGT);

const door = await openCampaignDoor(doorName, 'pilot', 'revision-2 targeted CPU/GPU parity (non-official, engineering only; T0 r2 and T7V strata)');
const optionSets: Record<string, EvalOptions> = {
  base: vOptions,
  cost20: { ...vOptions, friction: { costBps: 20 } },
  slip25nextOpen: { ...vOptions, friction: { stopSlippageBps: 25, stopFill: 'next-open' } },
  native: { ...vOptions, d1Arm: 'native' }
};
const strata = campaignStructures().filter((s) => s.track === 'T0' || s.track === 'T7V');
const tasks: (Task & { stratum: string; set: string })[] = [];

for (const st of strata) {
  const gs = screenGenomes(N, 'fine', 'rev2-parity', st.id, doorName).map((g, i) => pinStratum(g, st, i, N));

  gs.forEach((g, i) => {
    const c = decode(g);
    const set = Object.keys(optionSets)[i % 4]!;

    tasks.push({ k: `${st.id}#${i}`, quad: quadOf(c), controls: c.controls, options: optionSets[set]!, detail: false, risk: true, d1Risk: true, stratum: st.id, set });
  });
}

const t0 = Date.now();
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const smoke = await server.smoke();

if (!smoke.ok) throw new Error('smoke failed');
await server.load(exportDataset(door, path.join(cacheRoot, 'parity-r2-datasets')).file);

const gpu: Awaited<ReturnType<typeof server.evaluate>>['results'] = [];

for (let i = 0; i < tasks.length; i += 256) gpu.push(...(await server.evaluate(door, tasks.slice(i, i + 256), { returnTrades: true }, info.uuid)).results);
server.close();

const gpuSeconds = (Date.now() - t0) / 1000;
const rows: { k: string; stratum: string; set: string; identical: boolean; status: number; part?: string }[] = [];

for (const [i, t] of tasks.entries()) {
  const g = gpu[i]!;
  const x = runWithControls3(door, t.quad, t.controls, t.options, false, false, { cache: false });
  const rec = evaluate3(door, t.quad, t.controls, t.options);
  const risk = riskOf3(door, x, t.options);
  const parts = {
    status: g.status === 0,
    books: g.status === 0 && canonHash(x.books.map(bookView)) === canonHash(g.books.map(bookView)),
    pool:
      g.status === 0 &&
      canonHash({ ...poolView(x.result), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }) ===
        canonHash({ ...poolView(g.pool!), principalAtClose: 0, valueAtClose: 0, heldAtClose: 0 }),
    record: g.status === 0 && canonHash(rec) === canonHash(g.record),
    envelope: JSON.stringify(g.envelope) === JSON.stringify(risk.envelope),
    d1Risk: JSON.stringify(g.d1Risk) === JSON.stringify(risk.d1Risk)
  };
  const bad = Object.entries(parts).find(([, ok]) => !ok)?.[0];

  rows.push({ k: t.k, stratum: t.stratum, set: t.set, identical: !bad, status: g.status, ...(bad ? { part: bad } : {}) });
}

const by = (f: (r: (typeof rows)[number]) => string) => {
  const out: Record<string, { n: number; identical: number }> = {};

  for (const r of rows) {
    const o = (out[f(r)] ??= { n: 0, identical: 0 });

    o.n++;
    if (r.identical) o.identical++;
  }
  return out;
};
const out = {
  kind: 'd1dp-campaign revision-2 targeted CPU/GPU parity (non-official, parity-test; engineering only)',
  door: doorName,
  binary: binarySha,
  device: info.uuid,
  subjects: tasks.length,
  identical: rows.filter((r) => r.identical).length,
  differing: rows.filter((r) => !r.identical).map((r) => ({ k: r.k, set: r.set, firstDifferingPart: r.part, status: r.status })),
  byStratum: by((r) => r.stratum),
  byOptionSet: by((r) => r.set),
  compared: 'books trade by trade (bookView), pooled replay (poolView), record, risk envelope, per-book d1Risk — the official gate step 8 comparison, zero tolerance',
  gpuSeconds,
  totalSeconds: (Date.now() - t0) / 1000,
  t: new Date().toISOString()
};

fs.mkdirSync(path.join(resultsDir, 'parity-r2'), { recursive: true });
fs.writeFileSync(path.join(resultsDir, 'parity-r2', `${doorName}.json`), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify({ door: doorName, subjects: out.subjects, identical: out.identical, differing: out.differing.length, seconds: out.totalSeconds }));
process.exitCode = out.differing.length ? 1 : 0;
