// MSD1-A05A E3 in-job safeguards (brief 2026-12-19 §3.3, §6; THRESHOLDS-v2.json): a check at every job and batch
// boundary (a SAFE POINT: the job state is durably checkpointed before each evaluation call) that decides whether the
// next batch may be dispatched. Verdicts:
//   continue  — dispatch;
//   stop      — an immediate dispatch stop at this safe point (operator/campaign stop request, the first reading below
//               the memory runtime floor): the state is checkpointed, the attempt ends, a resume needs an authorized
//               resume (never automatic);
//   hold      — a LATCHED hold (persisted floor breach, near-limit memory, paging with degradation, slow checkpoints,
//               storage warning that threatens operation, an explicit platform-interference hold): no dispatch, durable
//               cause, local alert, no automatic retry; cleared only by review;
//   critical  — fail closed (missing/invalid/stale essential telemetry, an OOM event, imminent OOM by projection,
//               threatened hard disk or VRAM reserve): as hold, never cleared by timer, retry or progress.
// The guard reads telemetry through an injectable source; the Linux source reads /proc, the job's cgroup, statvfs and
// (GPU stages only) nvidia-smi. Tests use disposable fake trees and mocks only. The platform is observed passively.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const GUARD_SCHEMA = 'msd1-a05a-guard/1';
const GiB = 2 ** 30;

export interface GuardThresholds {
  runtimeFloorBytes: number; // memory.runtimeFloorGiB (8)
  holdBelowFloorMs: number; // hold.persisted below floor (15 s)
  memoryHighBytes: number; // slice MemoryHigh (44 G)
  memoryMaxBytes: number; // slice MemoryMax (48 G)
  nearLimitFraction: number; // 0.85
  telemetryMaxAgeMs: number; // 15 s
  pagingPagesPerSecond: number; // frozen 256
  memoryPsiSomeAvg10: number; // frozen 5.0
  diskAwaitMs: number; // frozen 40.16
  throughputFraction: number; // 0.5 of the warm rolling median
  degradationMs: number; // 30 s (paging AND degradation sustained)
  slowCheckpointMs: number; // 30 s
  diskReserveBytes: number; // 100 GiB
  diskWarnBytes: number; // 120 GiB
  vramHeadroomMiB: number; // 3,072
  warmupSafePoints: number; // throughput median excludes the first safe points
}

const num = (x: unknown, what: string) => {
  if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) throw new Error(`THRESHOLDS: ${what} invalid (${String(x)})`);
  return x;
};
const gib = (s: unknown, what: string) => {
  const m = /^(\d+)G$/.exec(String(s));

  if (!m) throw new Error(`THRESHOLDS: ${what} not "<n>G" (${String(s)})`);
  return Number(m[1]) * GiB;
};

// the frozen file → guard thresholds (the frozen baseline-derived value where one exists; the stricter rule applies)
export const thresholdsOf = (doc: Record<string, any>): GuardThresholds => {
  const f = doc.hold?.frozenTriggerValues ?? {};
  const b = doc.hold?.baselineRelativeTriggers ?? {};

  return {
    runtimeFloorBytes: num(doc.memory?.runtimeFloorGiB, 'memory.runtimeFloorGiB') * GiB,
    holdBelowFloorMs: num(doc.memory?.holdBelowFloorSeconds, 'memory.holdBelowFloorSeconds') * 1000,
    memoryHighBytes: gib(doc.memory?.slice?.MemoryHigh, 'memory.slice.MemoryHigh'),
    memoryMaxBytes: gib(doc.memory?.slice?.MemoryMax, 'memory.slice.MemoryMax'),
    nearLimitFraction: num(doc.memory?.nearLimitFraction, 'memory.nearLimitFraction'),
    telemetryMaxAgeMs: num(doc.sampling?.telemetryMaxAgeSeconds, 'sampling.telemetryMaxAgeSeconds') * 1000,
    pagingPagesPerSecond: num(f.pagingPagesPerSecond?.value, 'frozen pagingPagesPerSecond'),
    memoryPsiSomeAvg10: num(f.memoryPsiSomeAvg10?.value, 'frozen memoryPsiSomeAvg10'),
    diskAwaitMs: num(f.diskAwaitMs?.value, 'frozen diskAwaitMs'),
    throughputFraction: 0.5,
    degradationMs: num((doc.hold?.persisted ?? []).find((h: any) => /paging/.test(h.trigger))?.forSeconds, 'hold paging') * 1000,
    slowCheckpointMs: num(b.slowCheckpointSeconds?.absoluteFloor, 'slowCheckpointSeconds') * 1000,
    diskReserveBytes: num(doc.storage?.reserveGiB, 'storage.reserveGiB') * GiB,
    diskWarnBytes: num(doc.storage?.warnGiB, 'storage.warnGiB') * GiB,
    vramHeadroomMiB: num(doc.gpu?.headroomMiB, 'gpu.headroomMiB'),
    warmupSafePoints: 3
  };
};

export const loadThresholds = (file: string) => thresholdsOf(JSON.parse(fs.readFileSync(file, 'utf8')));

export interface Sample {
  mono: number; // ms (monotonic) when read
  memAvailable: number | null; // bytes
  pagesInOut: number | null; // cumulative pswpin + pswpout
  psiMemorySome: number | null; // avg10 %
  diskAwaitMs?: number | null; // optional (not essential)
  // high: the EFFECTIVE MemoryHigh of the job's cgroup — the smallest numeric memory.high of the cgroup and its ancestors
  // ("max" = no limit at that level, inherited from above); null when the job's own file is missing or invalid, or no
  // level sets a limit (lost telemetry: never the planning value). max / swapCurrent: the same for memory.max and the
  // job cgroup's memory.swap.current (optional readings; absent = not reported).
  slice: {
    current: number | null;
    peak: number | null;
    high: number | null;
    oom: number | null;
    oomKill: number | null;
    max?: number | null;
    swapCurrent?: number | null;
  } | null;
  disks: { path: string; freeBytes: number }[] | null;
  vramFreeMiB: number | null;
}

export interface TelemetrySource {
  read(o: { slice: boolean; gpu: boolean }): Sample;
}

export interface SafePoint {
  where: 'job-start' | 'batch' | 'stage' | 'job-end';
  items: number; // the next batch's item count (0 at job end)
  evalsDone: number; // evaluations completed by this attempt so far
  remainingWriteBytes: number; // conservative remaining peak writes of this job before its next safe point
  checkpointMs: number | null; // the latency of the last durable checkpoint write
  stopRequest: string | null; // an operator/campaign dispatch-stop request (its reason), null if none
  interference: string | null; // an explicit platform-interference hold (its reason), null if none
}

export type Action = 'continue' | 'stop' | 'hold' | 'critical';
export interface Verdict {
  action: Action;
  cause: string;
  why: string;
  warnings: string[];
  latched: boolean;
}

export interface GuardContext {
  sliceExpected: boolean; // the job runs inside its D1 slice: the slice telemetry is essential
  gpuStage: boolean; // VRAM telemetry essential, reserve checked
  declaredVramPeakMiB: number;
  bytesPerItemFloor?: number; // the memory projection's per-item floor (default 64 KiB)
}

const ok = (warnings: string[]): Verdict => ({ action: 'continue', cause: 'ok', why: '', warnings, latched: false });

export class JobGuard {
  private history: { s: Sample; sp: SafePoint }[] = [];
  private latchedVerdict: Verdict | null = null;
  private firstOom: { oom: number; oomKill: number } | null = null;
  private bytesPerItem: number;
  private belowFloorSince: number | null = null;
  private degradedSince: number | null = null;
  readonly log: { at: number; where: string; verdict: Verdict }[] = [];

  constructor(
    readonly T: GuardThresholds,
    readonly source: TelemetrySource,
    readonly ctx: GuardContext,
    readonly now: () => number = () => performance.now()
  ) {
    this.bytesPerItem = ctx.bytesPerItemFloor ?? 64 * 1024;
  }

  get latched() {
    return this.latchedVerdict;
  }

  // sanitized telemetry of this job (host counters only: ranges over the samples, verdict counts); kept beside the job's
  // state, never inside its result (results are byte-compared on rerun)
  summary() {
    const xs = this.history.map((h) => h.s);
    const range = (f: (s: Sample) => number | null | undefined) => {
      const v = xs.map(f).filter((x): x is number => typeof x === 'number' && Number.isFinite(x));

      return v.length ? { min: v.reduce((a, b) => Math.min(a, b)), max: v.reduce((a, b) => Math.max(a, b)), n: v.length } : null;
    };
    const actions: Record<string, number> = {};

    for (const l of this.log) actions[l.verdict.action] = (actions[l.verdict.action] ?? 0) + 1;
    return {
      schema: 'msd1-a05a-guard-summary/1',
      checks: this.log.length,
      actions,
      warnings: this.log.reduce((a, l) => a + l.verdict.warnings.length, 0),
      sliceExpected: this.ctx.sliceExpected,
      gpuStage: this.ctx.gpuStage,
      memAvailableBytes: range((s) => s.memAvailable),
      sliceCurrentBytes: range((s) => s.slice?.current),
      slicePeakBytes: range((s) => s.slice?.peak),
      sliceHighBytes: range((s) => s.slice?.high),
      sliceOomKill: range((s) => s.slice?.oomKill),
      psiMemorySomeAvg10: range((s) => s.psiMemorySome),
      diskFreeMinBytes: range((s) => (s.disks?.length ? Math.min(...s.disks.map((d) => d.freeBytes)) : null)),
      vramFreeMiB: range((s) => s.vramFreeMiB),
      learnedBytesPerItem: this.bytesPerItem,
      latched: this.latchedVerdict?.cause ?? null
    };
  }

  check(sp: SafePoint): Verdict {
    if (this.latchedVerdict) return this.latchedVerdict; // a latched hold is never cleared by progress or retry
    let s: Sample | null = null;
    let v: Verdict;

    try {
      s = this.source.read({ slice: this.ctx.sliceExpected, gpu: this.ctx.gpuStage });
      v = this.decide(s, sp);
    } catch (e) {
      v = { action: 'critical', cause: 'telemetry-lost', why: `telemetry read failed: ${(e as Error).message}`, warnings: [], latched: true };
    }
    if (s) this.history.push({ s, sp });
    if (v.action === 'hold' || v.action === 'critical') this.latchedVerdict = { ...v, latched: true };
    this.log.push({ at: this.now(), where: sp.where, verdict: v });
    return v.action === 'hold' || v.action === 'critical' ? this.latchedVerdict! : v;
  }

  private bad(x: number | null | undefined) {
    return x === null || x === undefined || !Number.isFinite(x) || x < 0;
  }

  private decide(s: Sample, sp: SafePoint): Verdict {
    const T = this.T;
    const now = this.now();
    const warnings: string[] = [];
    const crit = (cause: string, why: string): Verdict => ({ action: 'critical', cause, why, warnings, latched: true });
    const hold = (cause: string, why: string): Verdict => ({ action: 'hold', cause, why, warnings, latched: true });

    // 1. essential telemetry: present, valid, fresh (missing while active never reads as healthy)
    const missing: string[] = [];

    if (this.bad(s.memAvailable)) missing.push('MemAvailable');
    if (this.bad(s.pagesInOut)) missing.push('pswpin/pswpout');
    if (this.bad(s.psiMemorySome)) missing.push('memory PSI');
    if (!s.disks || s.disks.length === 0 || s.disks.some((d) => this.bad(d.freeBytes))) missing.push('statvfs');
    if (this.ctx.sliceExpected) {
      const c = s.slice;

      if (!c) missing.push('the D1 slice cgroup (absent: memory.current, memory.peak, memory.events)');
      else {
        if (this.bad(c.current)) missing.push('memory.current');
        if (this.bad(c.peak)) missing.push('memory.peak');
        if (this.bad(c.oom) || this.bad(c.oomKill)) missing.push('memory.events');
        if (this.bad(c.high)) missing.push('memory.high (no effective MemoryHigh: the job cgroup\'s file is missing or invalid, or no level sets one)');
      }
    }
    if (this.ctx.gpuStage && this.bad(s.vramFreeMiB)) missing.push('nvidia-smi VRAM');
    if (missing.length) return crit('telemetry-lost', `missing or invalid essential telemetry: ${missing.join(', ')}`);
    if (now - s.mono > T.telemetryMaxAgeMs)
      return crit('telemetry-stale', `the reading is ${Math.round(now - s.mono)} ms old (> ${T.telemetryMaxAgeMs} ms)`);

    // every triggered rule is collected; the most severe wins (critical > hold > stop), so no condition masks another
    const found: Verdict[] = [];
    const stop = (cause: string, why: string): Verdict => ({ action: 'stop', cause, why, warnings, latched: false });

    // 2. OOM events since the job started
    if (s.slice) {
      const oom = s.slice.oom!;
      const oomKill = s.slice.oomKill!;

      if (!this.firstOom) this.firstOom = { oom, oomKill };
      else if (oom > this.firstOom.oom || oomKill > this.firstOom.oomKill)
        found.push(crit('oom-event', `memory.events oom ${this.firstOom.oom}→${oom}, oom_kill ${this.firstOom.oomKill}→${oomKill}`));
    }

    // 3. the memory runtime floor: the first reading below it stops dispatch (nothing is dispatched, so nothing grows);
    //    a breach persisting holdBelowFloorMs is a latched hold
    const belowFloor = s.memAvailable! < T.runtimeFloorBytes;

    if (belowFloor) {
      this.belowFloorSince ??= s.mono;
      if (s.mono - this.belowFloorSince >= T.holdBelowFloorMs)
        found.push(hold('below-floor', `MemAvailable < ${T.runtimeFloorBytes} B for ${Math.round(s.mono - this.belowFloorSince)} ms`));
      else found.push(stop('below-floor', `MemAvailable ${s.memAvailable} B < runtime floor ${T.runtimeFloorBytes} B: dispatch stop`));
    } else this.belowFloorSince = null;

    // 4. projected memory before the next safe point (per-item growth learned from this job, never below the floor
    //    value); above the runtime floor only — below it the floor rule already stops every dispatch
    const prev = this.history.at(-1);

    if (prev && s.slice && prev.s.slice && sp.evalsDone > prev.sp.evalsDone) {
      const per = (s.slice.current! - prev.s.slice.current!) / (sp.evalsDone - prev.sp.evalsDone);

      if (per > this.bytesPerItem) this.bytesPerItem = per;
    }
    const growth = sp.items * this.bytesPerItem;

    if (!belowFloor && growth > s.memAvailable! - T.runtimeFloorBytes)
      found.push(crit('imminent-oom', `projected growth ${growth} B before the next safe point > MemAvailable ${s.memAvailable} B − floor ${T.runtimeFloorBytes} B`));
    if (s.slice) {
      // the stricter of the effective limit and the frozen planning value; a missing limit never reaches here unnoticed
      // (it is lost telemetry above when the slice is expected; an unexpected slice reading without one uses the frozen
      // value only for its warning projection)
      const high = s.slice.high === null ? T.memoryHighBytes : Math.min(s.slice.high, T.memoryHighBytes);
      const projected = s.slice.current! + growth;

      if (projected >= high) found.push(crit('imminent-oom', `projected slice memory ${projected} B ≥ MemoryHigh ${high} B`));
      else if (projected >= T.nearLimitFraction * high)
        found.push(hold('near-limit', `projected slice memory ${projected} B ≥ ${T.nearLimitFraction} × MemoryHigh ${high} B`));
      if (typeof s.slice.max === 'number' && projected >= s.slice.max)
        found.push(crit('imminent-oom', `projected slice memory ${projected} B ≥ MemoryMax ${s.slice.max} B`));
      if (typeof s.slice.swapCurrent === 'number' && s.slice.swapCurrent > 0)
        found.push(hold('swap-in-use', `memory.swap.current ${s.slice.swapCurrent} B > 0 (the D1 slice runs with zero swap)`));
    }

    // 5. storage and GPU reserves (projected after this job's remaining writes)
    for (const d of s.disks!) {
      const after = d.freeBytes - sp.remainingWriteBytes;

      if (after < T.diskReserveBytes) found.push(crit('disk-reserve', `${d.path}: ${after} B after remaining writes < hard reserve ${T.diskReserveBytes} B`));
      else if (after < T.diskWarnBytes) found.push(hold('disk-warning', `${d.path}: ${after} B after remaining writes < warning ${T.diskWarnBytes} B`));
    }
    if (this.ctx.gpuStage && s.vramFreeMiB! < this.ctx.declaredVramPeakMiB + T.vramHeadroomMiB)
      found.push(crit('vram-reserve', `free VRAM ${s.vramFreeMiB} MiB < declared peak ${this.ctx.declaredVramPeakMiB} + headroom ${T.vramHeadroomMiB} MiB`));

    // 6. explicit holds and stops
    if (sp.interference) found.push(hold('platform-interference', sp.interference));
    if (sp.stopRequest) found.push(stop('dispatch-stop', sp.stopRequest));

    // 7. slow durable checkpoints
    if (sp.checkpointMs !== null && sp.checkpointMs > T.slowCheckpointMs)
      found.push(hold('slow-checkpoint', `the last durable checkpoint took ${Math.round(sp.checkpointMs)} ms (> ${T.slowCheckpointMs} ms)`));

    // 8. paging AND degradation, sustained
    const paging = this.pagingRate(s);
    const degraded = this.degradation(s, sp);

    if (paging !== null && paging > T.pagingPagesPerSecond && degraded) {
      this.degradedSince ??= s.mono;
      if (s.mono - this.degradedSince >= T.degradationMs)
        found.push(hold('paging-degradation', `paging ${paging.toFixed(1)} pages/s and ${degraded} for ${Math.round(s.mono - this.degradedSince)} ms`));
      else warnings.push(`paging ${paging.toFixed(1)} pages/s with ${degraded} (not yet sustained)`);
    } else this.degradedSince = null;

    const rank = { critical: 3, hold: 2, stop: 1, continue: 0 } as const;
    const worst = found.reduce<Verdict | null>((a, v) => (a === null || rank[v.action] > rank[a.action] ? v : a), null);

    if (!worst) return ok(warnings);
    const others = found.filter((v) => v !== worst).map((v) => `${v.action} ${v.cause}`);

    return { ...worst, warnings: [...warnings, ...(others.length ? [`also: ${others.join('; ')}`] : [])] };
  }

  // pages/s over the trailing window of at least degradationMs (null until the window is covered)
  private pagingRate(s: Sample) {
    const start = [...this.history].reverse().find((h) => s.mono - h.s.mono >= Math.min(this.T.degradationMs, 30_000));
    const first = start ?? this.history[0];

    if (!first || s.mono <= first.s.mono) return null;
    return ((s.pagesInOut! - first.s.pagesInOut!) * 1000) / (s.mono - first.s.mono);
  }

  private degradation(s: Sample, sp: SafePoint): string | null {
    if (s.psiMemorySome! > this.T.memoryPsiSomeAvg10) return `memory PSI some ${s.psiMemorySome} > ${this.T.memoryPsiSomeAvg10}`;
    if (s.diskAwaitMs != null && s.diskAwaitMs > this.T.diskAwaitMs) return `disk await ${s.diskAwaitMs} ms > ${this.T.diskAwaitMs}`;
    const rates: number[] = [];

    for (let i = 1; i < this.history.length; i++) {
      const a = this.history[i - 1]!;
      const b = this.history[i]!;

      if (b.s.mono > a.s.mono && b.sp.evalsDone > a.sp.evalsDone)
        rates.push(((b.sp.evalsDone - a.sp.evalsDone) * 1000) / (b.s.mono - a.s.mono));
    }
    const last = this.history.at(-1);
    const warm = rates.slice(this.T.warmupSafePoints);

    if (!last || warm.length < 3 || s.mono <= last.s.mono) return null;
    const cur = ((sp.evalsDone - last.sp.evalsDone) * 1000) / (s.mono - last.s.mono);
    const sorted = [...warm].sort((x, y) => x - y);
    const median = sorted[Math.floor(sorted.length / 2)]!;

    return cur < this.T.throughputFraction * median ? `throughput ${cur.toFixed(1)}/s < ${this.T.throughputFraction} × warm median ${median.toFixed(1)}/s` : null;
  }
}

// ------------------------------------------------------------------------------------------------ Linux telemetry --

const kv = (text: string) => {
  const m = new Map<string, number>();

  for (const line of text.split('\n')) {
    const [k, v] = line.split(/[:\s]+/);

    if (k && v !== undefined && /^\d+$/.test(v)) m.set(k, Number(v));
  }
  return m;
};
const strictInt = (text: string, what: string) => {
  const t = text.trim();

  if (!/^\d+$/.test(t)) throw new Error(`${what}: not a non-negative integer (${t.slice(0, 20)})`);
  return Number(t);
};

export interface LinuxOptions {
  proc?: string; // '/proc'
  cgroupDir: string | null; // the job's D1 slice/unit cgroup directory (memory.current, memory.peak, memory.events)
  disks: string[]; // the filesystems this job writes (scratch, logs, checkpoints)
  vram?: () => number; // free MiB of the job's device (nvidia-smi); only called in GPU stages
  now?: () => number;
}

export class LinuxTelemetry implements TelemetrySource {
  constructor(readonly o: LinuxOptions) {}

  read(q: { slice: boolean; gpu: boolean }): Sample {
    const proc = this.o.proc ?? '/proc';
    const mono = (this.o.now ?? (() => performance.now()))();
    const tryRead = (f: string) => {
      try {
        return fs.readFileSync(f, 'utf8');
      } catch {
        return null;
      }
    };
    const mi = tryRead(path.join(proc, 'meminfo'));
    const vm = tryRead(path.join(proc, 'vmstat'));
    const psi = tryRead(path.join(proc, 'pressure', 'memory'));
    const memAvailable = mi ? (kv(mi).get('MemAvailable') ?? null) : null;
    const vmk = vm ? kv(vm) : null;
    const pages = vmk && vmk.has('pswpin') && vmk.has('pswpout') ? vmk.get('pswpin')! + vmk.get('pswpout')! : null;
    const psiSome = psi ? Number(/^some avg10=([\d.]+)/m.exec(psi)?.[1] ?? NaN) : null;
    let slice: Sample['slice'] = null;

    if (q.slice && this.o.cgroupDir && fs.existsSync(this.o.cgroupDir)) {
      // each file separately: an absent, unreadable or invalid one is null and named by the guard (never healthy)
      const d = this.o.cgroupDir;
      const int = (name: string) => {
        const t = tryRead(path.join(d, name));

        try {
          return t === null ? null : strictInt(t, name);
        } catch {
          return null;
        }
      };
      const evText = tryRead(path.join(d, 'memory.events'));
      const ev = evText === null ? null : kv(evText);
      const lim = effectiveLimits(d);

      slice = {
        current: int('memory.current'),
        peak: int('memory.peak'),
        high: lim.high ?? null,
        oom: ev?.get('oom') ?? null,
        oomKill: ev?.get('oom_kill') ?? null,
        max: lim.max ?? null,
        ...(fs.existsSync(path.join(d, 'memory.swap.current')) ? { swapCurrent: int('memory.swap.current') } : {})
      };
    }
    let disks: Sample['disks'] = [];

    try {
      for (const p of this.o.disks) {
        const st = fs.statfsSync(p);

        disks.push({ path: p, freeBytes: Number(st.bavail) * Number(st.bsize) });
      }
    } catch {
      disks = null;
    }
    let vram: number | null = null;

    if (q.gpu) {
      try {
        vram = this.o.vram ? this.o.vram() : null;
      } catch {
        vram = null;
      }
    }
    return {
      mono,
      memAvailable: memAvailable === null ? null : memAvailable * 1024,
      pagesInOut: pages,
      psiMemorySome: psiSome === null || Number.isNaN(psiSome) ? null : psiSome,
      slice,
      disks,
      vramFreeMiB: vram
    };
  }
}

// the cgroup and its ancestors that carry the memory controller files (cgroup v2: the root has no memory.high)
export const cgroupChain = (dir: string) => {
  const out = [dir];

  for (let p = path.dirname(dir); p !== path.dirname(p) && fs.existsSync(path.join(p, 'memory.high')); p = path.dirname(p))
    out.push(p);
  return out;
};

// one limit file over the chain: the smallest numeric value ("max" = no limit at that level). undefined = the job's own
// file is missing, or any level's file is unreadable/invalid (lost telemetry); null = no level sets a limit.
export const effectiveLimit = (chain: readonly string[], name: string): number | null | undefined => {
  let eff: number | null = null;

  for (const dir of chain) {
    let t: string;

    try {
      t = fs.readFileSync(path.join(dir, name), 'utf8').trim();
    } catch {
      return undefined; // the job's own file, or an ancestor's, is missing or unreadable
    }
    if (t === 'max') continue;
    if (!/^\d+$/.test(t)) return undefined;
    eff = eff === null ? Number(t) : Math.min(eff, Number(t));
  }
  return eff;
};

export const effectiveLimits = (dir: string) => {
  const chain = cgroupChain(dir);

  return {
    chain,
    high: effectiveLimit(chain, 'memory.high'),
    max: effectiveLimit(chain, 'memory.max'),
    swapMax: fs.existsSync(path.join(dir, 'memory.swap.max')) ? effectiveLimit(chain, 'memory.swap.max') : undefined
  };
};

// the admission identity of a real job's cgroup (review 2 §3D: checked BEFORE any door, dataset or evaluator opens): a
// systemd unit (.service/.scope) inside a slice (.slice), with effective MemoryHigh ≤ the frozen 44 G, MemoryMax ≤ 48 G
// and zero swap. Returns problems (empty = admitted).
export const cgroupAdmission = (dir: string | null, T: GuardThresholds): string[] => {
  if (!dir || !fs.existsSync(path.join(dir, 'memory.current'))) return ['no readable cgroup v2 directory with memory.current'];
  const P: string[] = [];
  const child = path.basename(dir);
  const parent = path.basename(path.dirname(dir));

  if (!/\.(service|scope)$/.test(child)) P.push(`the job cgroup ${child} is not a systemd unit (.service/.scope)`);
  if (!/\.slice$/.test(parent)) P.push(`the job's parent cgroup ${parent} is not a slice`);
  const L = effectiveLimits(dir);

  if (typeof L.high !== 'number') P.push(`effective MemoryHigh ${L.high === undefined ? 'missing or invalid' : 'unlimited'}`);
  else if (L.high > T.memoryHighBytes) P.push(`effective MemoryHigh ${L.high} B > the frozen ${T.memoryHighBytes} B`);
  if (typeof L.max !== 'number') P.push(`effective MemoryMax ${L.max === undefined ? 'missing or invalid' : 'unlimited'}`);
  else if (L.max > T.memoryMaxBytes) P.push(`effective MemoryMax ${L.max} B > the frozen ${T.memoryMaxBytes} B`);
  if (L.swapMax !== 0) P.push(`effective MemorySwapMax ${String(L.swapMax)} ≠ 0`);
  return P;
};

// the job's own cgroup directory (cgroup v2): /proc/self/cgroup "0::/user.slice/…" → /sys/fs/cgroup/…
export const ownCgroupDir = (proc = '/proc', root = '/sys/fs/cgroup') => {
  const t = fs.readFileSync(path.join(proc, 'self', 'cgroup'), 'utf8');
  const m = /^0::(\/.*)$/m.exec(t);

  return m ? path.join(root, m[1]!) : null;
};

export const nvidiaFreeMiB = (uuid: string) => () => {
  const out = execFileSync('nvidia-smi', ['--query-gpu=memory.free', '--format=csv,noheader,nounits', '-i', uuid], {
    encoding: 'utf8',
    timeout: 5000
  });

  return strictInt(out.split('\n')[0] ?? '', 'nvidia-smi memory.free');
};

// --------------------------------------------------------------------------------------- the durable cause record --

export class GuardStop extends Error {
  readonly exitCode: number;
  constructor(readonly verdict: Verdict) {
    super(`A05A-GUARD ${verdict.action}: ${verdict.cause}: ${verdict.why}`);
    this.exitCode = verdict.action === 'stop' ? 75 : verdict.action === 'hold' ? 76 : 77;
  }
}

export const writeGuardCause = (file: string, job: string, v: Verdict, log: JobGuard['log']) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = {
    schema: GUARD_SCHEMA,
    job,
    at: new Date().toISOString(),
    verdict: v,
    noAutomaticRetry: true,
    resume: v.action === 'stop' ? 'authorized resume at the checkpoint (never automatic)' : 'latched: review, then an authorized resume',
    recent: log.slice(-20)
  };
  const tmp = `${file}.tmp-${process.pid}`;

  fs.writeFileSync(tmp, JSON.stringify(body, null, 1) + '\n');
  fs.renameSync(tmp, file);
  return body;
};
