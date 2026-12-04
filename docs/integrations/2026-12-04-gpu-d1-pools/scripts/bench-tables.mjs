// GPU Phase 12 integration (report-only): prints the REPORT's benchmark tables as Markdown from the raw JSON records.
// Reads only; evaluates nothing. From the repository root:
//   node --no-maglev docs/integrations/2026-12-04-gpu-d1-pools/scripts/bench-tables.mjs [--cpu <cpu-pool-throughput.json>]
import fs from 'node:fs';

const R = 'research/gpu-phase12/results';
const E = 'docs/integrations/2026-12-04-gpu-d1-pools/evidence';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const args = process.argv.slice(2);
const cpuFile = args.includes('--cpu') ? args[args.indexOf('--cpu') + 1] : null;
const n0 = (x) => Math.round(x).toLocaleString('en-US');
const n1 = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(1)} %`;
const before = read(`${E}/baseline/bench-legacy-before.json`);
const after = read(`${R}/throughput/legacy.json`);
const pool = read(`${R}/throughput/pool.json`);
const out = [];
const p = (s = '') => out.push(s);

p('### Legacy path before / after (D24, 8,192 candidates × 3 after warm-up, 8 host workers; medians)');
p();
p(`Before: ${before.binary.path} \`${before.binary.sha256.slice(0, 16)}…\` (Phase 11 host path, head ${String(before.head).slice(0, 8)}). After: ${after.binary.path} \`${after.binary.sha256.slice(0, 16)}…\` (head ${String(after.head).slice(0, 8)}).`);
p();
p('| Topology / emergency | Eval/s before | Eval/s after | Change | Device kernel ms before | after | Change | Wall rel. range before / after |');
p('|---|---|---|---|---|---|---|---|');
for (const k of Object.keys(before.summary)) {
  const b = before.summary[k];
  const a = after.summary[k];
  if (!a) continue;
  p(`| ${k} | ${n0(b.medianEvaluationsPerSecond)} | ${n0(a.medianEvaluationsPerSecond)} | ${pct(a.medianEvaluationsPerSecond / b.medianEvaluationsPerSecond - 1)} | ${n0(b.medianTotalKernelMs)} | ${n0(a.medianTotalKernelMs)} | ${pct(a.medianTotalKernelMs / b.medianTotalKernelMs - 1)} | ${(b.wallRelativeRange * 100).toFixed(1)} % / ${(a.wallRelativeRange * 100).toFixed(1)} % |`);
}
p();

p(`### D1-only pool by size (${pool.door}: the first N of ${pool.symbols.join(', ')}; ${n0(pool.n)} candidates × ${pool.reps}; ${pool.hostWorkers} host workers; medians)`);
p();
p('| Size / emergency | Eval/s | Book-eval/s | Wall s | Encode s | Device round trip s | Decode s | D1 kernel ms | Pool phase ms | Device total ms | Wall rel. range | Peak VRAM MiB | Host RSS MiB |');
p('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const [k, s] of Object.entries(pool.summary)) {
  const rows = pool.rows.filter((r) => `${r.size}/${r.mode}` === k);
  const med = (f) => {
    const v = rows.map(f).sort((x, y) => x - y);
    return v[Math.floor(v.length / 2)];
  };
  p(`| ${k} | ${n0(s.medianEvaluationsPerSecond)} | ${n0(s.medianBookEvaluationsPerSecond)} | ${s.medianWallSeconds.toFixed(3)} | ${med((r) => r.encodeSeconds).toFixed(3)} | ${med((r) => r.deviceRoundTripSeconds).toFixed(3)} | ${med((r) => r.decodeSeconds).toFixed(3)} | ${n0(s.medianD1KernelMs)} | ${n0(s.medianPoolPhaseMs)} | ${n0(s.medianTotalKernelMs)} | ${(s.wallRelativeRange * 100).toFixed(1)} % | ${n0(s.peakVramMiB)} | ${n0(Math.max(...rows.map((r) => r.rssMiB)))} |`);
}
p();
const sz = (k) => pool.summary[k].medianEvaluationsPerSecond;
p('Five versus four books: ' + ['off', 'all', 'mixed'].map((m) => `${m} ${(sz(`5/${m}`) / sz(`4/${m}`)).toFixed(2)} of the evaluations/s, ${((sz(`5/${m}`) * 5) / (sz(`4/${m}`) * 4)).toFixed(2)} of the book-evaluations/s`).join('; ') + '.');
p();
const temps = pool.rows.flatMap((r) => [r.smiBefore?.tempC, r.smiAfter?.tempC]).filter((x) => x != null);
const clocks = pool.rows.flatMap((r) => [r.smiBefore?.smMHz, r.smiAfter?.smMHz]).filter((x) => x != null);
const power = pool.rows.flatMap((r) => [r.smiBefore?.powerW, r.smiAfter?.powerW]).filter((x) => x != null);
p(`Device state across the pool benchmark (nvidia-smi before and after each repetition): temperature ${Math.min(...temps)}–${Math.max(...temps)} °C, SM clock ${Math.min(...clocks)}–${Math.max(...clocks)} MHz, power ${n0(Math.min(...power))}–${n0(Math.max(...power))} W; device ${pool.device.name} \`${pool.device.uuid}\`.`);
p();

p('### CPU reference beside the GPU (the same subjects; mode mixed)');
p();
const cpuPool = cpuFile ? read(cpuFile) : null;
const cpuW = cpuPool?.rows[0]?.pool.workers;
const head = ['Size', 'CPU one process eval/s (P2)', `CPU ${pool.cpu[0]?.pool.workers}-process reference pool eval/s (P2: replay twice + hashes)`];
if (cpuPool) head.push(`CPU ${cpuW}-process evaluation-only pool eval/s (after the campaign)`);
head.push('GPU eval/s (mixed)', 'GPU / one process');
if (cpuPool) head.push(`GPU / ${cpuW}-process evaluation-only pool`);
p(`| ${head.join(' | ')} |`);
p(`|${head.map(() => '---').join('|')}|`);
for (const c of pool.cpu) {
  const g = sz(`${c.size}/mixed`);
  const cp = cpuPool?.rows.find((r) => r.size === c.size);
  const cells = [c.size, n1(c.oneProcess.evaluationsPerSecond), n1(c.pool.evaluationsPerSecond)];
  if (cpuPool) cells.push(cp ? n1(cp.pool.evaluationsPerSecond) : '—');
  cells.push(n0(g), `${n0(g / c.oneProcess.evaluationsPerSecond)}×`);
  if (cpuPool) cells.push(cp ? `${n0(g / cp.pool.evaluationsPerSecond)}×` : '—');
  p(`| ${cells.join(' | ')} |`);
}
p();

p('### Sensitivity (five books, D24, mixed policies; medians of 3 repetitions)');
p();
p('| Run | Batch | Host workers | Concurrent processes | Eval/s | Book-eval/s | Wall s | Device total ms | Peak VRAM MiB | Host RSS MiB |');
p('|---|---|---|---|---|---|---|---|---|---|');
const sens = [
  ['reference (P2 pool)', `${R}/throughput/pool.json`, 1],
  ['batch 2,048', `${R}/throughput/pool-batch-2048.json`, 1],
  ['batch 32,768', `${R}/throughput/pool-batch-32768.json`, 1],
  ['host workers 1', `${R}/throughput/pool-hw-1.json`, 1],
  ['host workers 4', `${R}/throughput/pool-hw-4.json`, 1],
  ['host workers 12', `${R}/throughput/pool-hw-12.json`, 1],
  ['two processes: a', `${R}/throughput/pool-conc-a.json`, 2],
  ['two processes: b', `${R}/throughput/pool-conc-b.json`, 2]
];
let concSum = 0;
for (const [name, f, c] of sens) {
  const j = read(f);
  const s = j.summary['5/mixed'];
  const rows = j.rows.filter((r) => r.size === 5 && r.mode === 'mixed');
  if (c === 2) concSum += s.medianEvaluationsPerSecond;
  p(`| ${name} | ${n0(j.n)} | ${j.hostWorkers} | ${c} | ${n0(s.medianEvaluationsPerSecond)} | ${n0(s.medianBookEvaluationsPerSecond)} | ${s.medianWallSeconds.toFixed(3)} | ${n0(s.medianTotalKernelMs)} | ${n0(s.peakVramMiB)} | ${n0(Math.max(...rows.map((r) => r.rssMiB)))} |`);
}
p();
p(`Two concurrent processes together: ${n0(concSum)} evaluations/s (one process alone: ${n0(sz('5/mixed'))}).`);
p();

p('### Sustained (A6, Mode A: the two processes concurrently, about 32 minutes each)');
p();
p('| Process | Rounds | Evaluations | Round seconds by door | Evaluations/s by door (round wall time, sharing the GPU with the other process) | CPU parity samples / mismatches | Repeat checks / mismatches | Peak temperature °C | Peak power W | Peak VRAM MiB | Peak host RSS MiB |');
p('|---|---|---|---|---|---|---|---|---|---|---|');
for (const proc of ['p0', 'p1']) {
  const s = read(`${R}/sustained/${proc}/summary.json`);
  const doors = Object.entries(s.byDoor);
  const tel = s.telemetry ?? [];
  const peaks = s.peaks ?? {
    tempC: Math.max(...tel.map((t) => t.tempC)),
    powerW: Math.max(...tel.map((t) => t.powerW)),
    vramMiB: Math.max(...tel.map((t) => t.vramMiB)),
    hostRssMiB: Math.max(...tel.map((t) => t.rssMiB))
  };
  p(`| ${proc === 'p0' ? 'p0 legacy (joint, GDX/VGT)' : 'p1 five-book pool'} | ${s.rounds} | ${n0(s.evaluations)} | ${doors.map(([d, v]) => `${d} ${n0(v.seconds)}`).join(', ')} | ${doors.map(([d, v]) => `${d} ${n0(v.evaluations / v.seconds)}`).join(', ')} | ${n0(s.parity.samples)} / ${s.parity.mismatches} | ${s.repeat.checks} / ${s.repeat.mismatches} | ${peaks.tempC} | ${n0(peaks.powerW)} | ${n0(peaks.vramMiB)} | ${n0(peaks.hostRssMiB)} |`);
}
p();

p('### Engineering estimate of research duration (evaluation time only; NOT an authorization of any run)');
p();
p('Measured: the P2 single-process throughput on D24 (8,192-candidate batches, 8 host workers) by size and emergency mode. Excluded: the official gate (seconds to minutes per job: build/device checks and the precommitted parity subjects), dataset export (once per door, write-once), qualification and validation replays, archive writes, cache hits (an optimizer\'s duplicate candidates cost nothing), and the CPU-side search logic. Longer doors cost proportionally more device time (A6 p1: D19 fastest, D24 slowest of the four).');
p();
p('| Books | Emergency | Eval/s (measured) | 1M evaluations | 10M evaluations |');
p('|---|---|---|---|---|');
const dur = (s) => (s < 3600 ? `${(s / 60).toFixed(0)} min` : `${(s / 3600).toFixed(1)} h`);
for (const nb of [2, 3, 4, 5])
  for (const m of ['off', 'all', 'mixed']) {
    const e = sz(`${nb}/${m}`);
    p(`| ${nb} | ${m} | ${n0(e)} | ${dur(1e6 / e)} | ${dur(1e7 / e)} |`);
  }
{
  const big = read(`${R}/throughput/pool-batch-32768.json`).summary['5/mixed'].medianEvaluationsPerSecond;
  p(`| 5 | mixed, batch 32,768 | ${n0(big)} | ${dur(1e6 / big)} | ${dur(1e7 / big)} |`);
}
p();
console.log(out.join('\n'));
