// gpu-phase13 (PROTOCOL.md gate PO): the OVERLAP of the two execution paths. On a real development door, every seeded
// legacy D1-only configuration (Assignment 3 genomes' D1 books with their RC 2 controls; emergency OFF, mixed or on both
// books) at the overlapping sizes — one book (D1·GDX alone, D1·VGT alone) and two books (D1·GDX + D1·VGT) — is evaluated
// three ways: the LEGACY GPU path (GbCandIn on the v2 dataset, Growth disabled), the D1-POOL GPU path (GbPoolIn on the v3
// pool dataset of the same symbols; topology in Priority 3's order D1:GDX, D1:VGT, its tie order) and the CPU reference.
// Required: the pool path's books, pooled replay (lots, fills, funding log, daily marks and series, drawdowns, marks,
// peaks; the per-book decision counters) and record figures (every field the two records share: net … signature,
// virtual, rc, em; per-book compact stats) equal the legacy GPU path's and the CPU's. The identities differ by design
// (dp1- vs rc2-/em1-/quadId). No production routing is involved: the legacy interface keeps routing legacy tasks.
//   GPU_POLICY_PURPOSE=parity-test node --no-maglev --experimental-transform-types tools/gpu-phase13/pool-overlap.ts \
//     --door D19 --subjects 600 --out <json>
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { canonHash, bookView, poolView } from '../../src/gpu-backend/canon.ts';
import { exportDataset, exportPoolDataset } from '../../src/gpu-backend/dataset.ts';
import { GpuServer, type PoolTask, type Task } from '../../src/gpu-backend/client.ts';
import { serverBinary, toolkitLib } from '../../src/gpu-backend/toolchain.ts';
import { engineRuntime } from '../../src/gpu-backend/runtime.ts';
import { cacheDir, openDoor, repoRoot, writeJson } from '../../src/gpu-phase13/context.ts';
import { openPoolDoor } from '../../src/gpu-phase13/poolDoors.ts';
import { type EmergencyMode, emergencyOf, randomSubjects } from '../../src/gpu-phase13/subjects.ts';
import { evaluateEm } from '../../src/d1-emergency/evaluate.ts';
import { canonicalCandidate } from '../../src/d1-pools/config.ts';
import { evaluatePool } from '../../src/d1-pools/evaluate.ts';
import { topologyOf } from '../../src/d1-pools/topology.ts';
import type { EvalOptions } from '../../src/vg-d1-growth-joint/evaluate.ts';

if (process.env.GPU_POLICY_PURPOSE !== 'parity-test') throw new Error('pool-overlap: GPU_POLICY_PURPOSE=parity-test is required');

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1]! : d);
const doorName = opt('door', 'D19') as 'D19' | 'D21' | 'D23' | 'D24';
const n = Number(opt('subjects', '600'));
const out = opt('out', 'research/gpu-phase13/results/overlap/overlap.json');
const legacyDoor = await openDoor(doorName, 'gpu-phase13 overlap');
const dir = path.join(cacheDir, 'overlap');
const server = GpuServer.start({ binary: serverBinary, libDir: toolkitLib });
const info = await server.info();
const SHARED = ['net', 'realized', 'unrealized', 'dd', 'ddPeakT', 'ddTroughT', 'ddRecoveryT', 'ddDaily', 'lots', 'wins', 'losses', 'partials', 'lossSum', 'worstLoss', 'largestWin', 'interest', 'costs', 'sessionsHeld', 'peakPrincipal', 'peakValue', 'years', 'periods', 'topEpisode', 'topEpisodeShare', 'episodes', 'signature', 'virtual', 'sessions', 'rc'];
const shapes = [
  { name: 'GDX', syms: ['GDX'] as const, enabled: { 'D1:VGT': false, 'G:GDX': false, 'G:VGT': false } },
  { name: 'VGT', syms: ['VGT'] as const, enabled: { 'D1:GDX': false, 'G:GDX': false, 'G:VGT': false } },
  { name: 'GDX+VGT', syms: ['GDX', 'VGT'] as const, enabled: { 'G:GDX': false, 'G:VGT': false } }
];
const frictions: { name: string; f: EvalOptions['friction'] | undefined }[] = [
  { name: 'base', f: undefined },
  { name: 'nextopen-slip25', f: { stopFill: 'next-open', stopSlippageBps: 25 } }
];
const runs: Record<string, unknown>[] = [];
let bad = 0;
let total = 0;

for (const shape of shapes) {
  const pdoor = await openPoolDoor(doorName, [...shape.syms], 'gpu-phase13 overlap');
  const pds = exportPoolDataset(pdoor, dir);
  const lds = exportDataset(legacyDoor, dir);

  for (const fr of frictions)
    for (const mode of ['off', 'mixed', 'both'] as EmergencyMode[]) {
      const subjects = randomSubjects(n / 6, `OVERLAP-${doorName}-${shape.name}-${fr.name}-${mode}`);
      const o: EvalOptions = { enabled: shape.enabled as never, ...(fr.f ? { friction: fr.f } : {}) };
      const items = subjects.map((s) => {
        let em = emergencyOf(mode, s.key, 'OVERLAP');

        if (em) {
          const books = Object.fromEntries(Object.entries(em.books).filter(([b]) => shape.syms.includes(b.slice(3) as never)));

          em = Object.keys(books).length ? { version: 1, books } : null;
        }

        const cand = canonicalCandidate({
          topology: topologyOf([...shape.syms]),
          d1: Object.fromEntries(shape.syms.map((x) => [`D1:${x}`, s.quad.d1[x]])),
          controls: s.controls ? Object.fromEntries(Object.entries(s.controls.books).filter(([b, c]) => c !== undefined && shape.syms.includes(b.slice(3) as never))) : null,
          emergency: em
        });
        const legacy: Task = { k: s.key, quad: s.quad, controls: s.controls, options: o, detail: true, ...(em ? { emergency: em } : {}) };
        const pool: PoolTask = { k: s.key, pool: cand, options: fr.f ? { friction: fr.f } : {}, detail: true };

        return { s, em, legacy, pool };
      });

      await server.load(lds.file);

      const gl = await server.evaluate(legacyDoor, items.map((x) => x.legacy), { returnTrades: true, returnSeries: true }, info.uuid);

      await server.load(pds.file);

      const gp = await server.evaluate(pdoor, items.map((x) => x.pool), { returnTrades: true, returnSeries: true }, info.uuid);
      let ok = 0;
      const first: unknown[] = [];

      items.forEach((x, i) => {
        const L = gl.results[i]!;
        const P = gp.results[i]!;
        let cpuL: Record<string, unknown> | null = null;
        let cpuP: Record<string, unknown> | null = null;

        try {
          cpuL = evaluateEm(legacyDoor, x.legacy.quad, x.legacy.controls, x.legacy.emergency ?? null, o, { cache: false }) as never;
          cpuP = evaluatePool(pdoor, x.pool.pool, x.pool.options, { cache: false }) as never;
        } catch {
          if (L.status !== 0 && P.status !== 0) ok++;
          else first.push({ k: x.s.key, why: 'the CPU refused; a GPU path did not' });
          return;
        }
        if (L.status !== 0 || P.status !== 0) {
          first.push({ k: x.s.key, why: `status legacy ${L.statusText}, pool ${P.statusText}` });
          return;
        }

        const books = canonHash(P.books.map((b) => bookView(b as never))) === canonHash(L.books.map(bookView));
        // the per-book decision counters are keyed by the book ids (compared below); heldAtClose names the held book by
        // its INDEX — Priority 3's four-book order on the legacy path (D1:GDX 0, D1:VGT 1), the topology's book order on
        // the pool path — so the legacy index is mapped through the book ids before the comparison
        const legacyOrder = ['D1:GDX', 'D1:VGT', 'G:GDX', 'G:VGT'];
        const poolOrder = shape.syms.map((sy) => `D1:${sy}`);
        const strip = (r: object, remap: boolean) => {
          const rest: Record<string, unknown> = { ...(poolView(r as never) as Record<string, unknown>) };

          delete rest.decisions;

          if (remap) rest.heldAtClose = Int8Array.from(rest.heldAtClose as Int8Array, (i) => (i < 0 ? i : poolOrder.indexOf(legacyOrder[i]!)));
          return rest;
        };
        const pool = canonHash(strip(P.pool!, false)) === canonHash(strip(L.pool!, true));
        const decisions = shape.syms.every((sy) => canonHash(P.pool!.decisions[`D1:${sy}`]) === canonHash(L.pool!.decisions[`D1:${sy}` as 'D1:GDX']));
        const lr = L.record as unknown as Record<string, unknown>;
        const pr = P.record as unknown as Record<string, unknown>;
        const recs = SHARED.every((k) => canonHash(pr[k]) === canonHash(lr[k])) && canonHash(pr.em) === canonHash(lr.em ?? {}) && shape.syms.every((sy) => canonHash((pr.books as Record<string, unknown>)[`D1:${sy}`]) === canonHash((lr.books as Record<string, unknown>)[`D1:${sy}`])) && canonHash((pr as { risk?: unknown }).risk) === canonHash((lr as { risk?: unknown }).risk);
        const cpu = canonHash(cpuP) === canonHash({ ...pr, risk: undefined }) || canonHash(cpuP) === canonHash(Object.fromEntries(Object.entries(pr).filter(([k]) => k !== 'risk')));
        const cpuLegacy = SHARED.every((k) => canonHash((cpuL as Record<string, unknown>)[k]) === canonHash(lr[k]));

        if (books && pool && decisions && recs && cpu && cpuLegacy) ok++;
        else if (first.length < 5) first.push({ k: x.s.key, books, pool, decisions, recs, cpu, cpuLegacy });
      });
      total += items.length;
      bad += items.length - ok;
      runs.push({ shape: shape.name, friction: fr.name, mode, n: items.length, identical: ok, first, policies: items.filter((x) => x.em).length });
      console.log(`${shape.name} ${fr.name} ${mode}: ${ok}/${items.length}`);
    }
}
await server.close();

writeJson(path.resolve(repoRoot, out), {
  kind: 'gpu-phase13 PO overlap of the legacy and D1-pool execution paths (sizes 1, 2)',
  t: new Date().toISOString(),
  runtime: engineRuntime(),
  binary: { path: path.relative(repoRoot, serverBinary), sha256: createHash('sha256').update(fs.readFileSync(serverBinary)).digest('hex') },
  device: info.uuid,
  door: doorName,
  total,
  mismatches: bad,
  runs,
  pass: bad === 0
});
console.log(`${bad === 0 ? 'PASS' : 'FAIL'}: ${total - bad}/${total}`);
process.exitCode = bad === 0 ? 0 : 2;
