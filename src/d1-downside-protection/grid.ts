// The frozen screening design (research/d1-downside-protection/PROTOCOL.md §5): every arm's exact configurations as
// overlays on a fixed incumbent's controls. Each configuration has a stable id, its family, target book(s), subject and the
// complete RC 3 configuration; canonical duplicates (riskId3 + the D1 grids) are dropped, keeping the first occurrence.
import type { Quad } from '../vg-d1-growth-joint/space.ts';
import type { D1RiskControls2, RiskConfig2 } from '../d1-risk-controls-rc2/config.ts';
import { type D1RiskControls3, type RiskConfig3, riskId3 } from '../d1-risk-controls-rc3/config.ts';
import { type BenchmarkKey, benchmarks } from './subjects.ts';

export type Target = 'GDX' | 'VGT' | 'BOTH';
export const targets: readonly Target[] = ['GDX', 'VGT', 'BOTH'];
export type Family = 'benchmark' | 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'B3' | 'B4' | 'B-replacement' | 'combination';

export interface ScreenConfig {
  id: string;
  subject: BenchmarkKey;
  family: Family;
  target: Target | 'none';
  label: string; // the overlay in words
  controls: RiskConfig3 | RiskConfig2 | null;
  canonicalId: string;
}

type Overlay = Partial<D1RiskControls3> & { removeStop?: boolean; removeGate?: boolean };

const booksOf = (t: Target) => (t === 'BOTH' ? (['D1:GDX', 'D1:VGT'] as const) : ([`D1:${t}`] as const));

// The subject's controls with the overlay merged into the target book(s) (version 3 when an RC 3 control is present).
export const apply = (base: RiskConfig2 | null, t: Target, o: Overlay): RiskConfig3 => {
  const books: RiskConfig3['books'] = {};

  for (const b of ['D1:GDX', 'D1:VGT'] as const) {
    const c = base?.books[b] ? (JSON.parse(JSON.stringify(base.books[b])) as D1RiskControls3) : undefined;

    if (c) books[b] = c;
  }
  for (const b of booksOf(t)) {
    const { removeStop, removeGate, ...rest } = o;
    const c: D1RiskControls3 = { ...(books[b] ?? {}), ...rest };

    if (removeStop) delete c.protectiveStop;
    if (removeGate) delete c.declineGate;
    books[b] = c;
  }
  return { version: 3, books };
};

// ----- the grids (tenths of a percentage point; sessions) -----

export const A1Grid = {
  L: [20, 30, 40, 50, 60, 80, 100],
  Q: [20, 30, 40, 50, 60, 80, 100, 120, 150],
  k: [1, 2, 3, 4, 5],
  reference: ['clamp', 'full', 'market'] as const,
  activation: ['next-session', 'entry-day'] as const
};
export const A2Grid = { d: [30, 40, 50, 60, 80, 100, 120, 150, 159, 200, 250], activation: ['next-session', 'entry-day'] as const };
export const A3Grid = { e: [20, 30, 40, 50, 60, 70, 80, 100], N: [1, 2, 3, 5, 7, 10], activation: ['next-session', 'entry-day'] as const };
export const B1Grid = { K: [1, 2, 3, 4], r: [300, 500, 700, 900], c: [20, 60, 120, 240] };
export const severity = [5, 10, 20, 30, 50, 80, 120];
export const B2Grid = { D: [10, 20, 30, 50, 70, 100], U: [10, 20, 30, 50, 80], M: [null, 60] as (number | null)[] };
export const B3Grid = { upCloses: [1, 2, 3, 4, 5], sma: [3, 5, 10, 15, 20, 30], rebound: [10, 20, 30, 50, 80] };
export const B4Grid = { n: [1, 2, 3, 5, 7, 10, 15] };

// Representative points (fixed a priori as mid-range or tight settings of each family; never chosen from results).
export const rep = {
  A1m: { declineExit: { mode: 'on', lossTenths: 50, declineTenths: 50, lookbackSessions: 2, reference: 'clamp' } },
  A1t: { declineExit: { mode: 'on', lossTenths: 30, declineTenths: 40, lookbackSessions: 1, reference: 'clamp', activation: 'entry-day' } },
  A1w: { declineExit: { mode: 'on', lossTenths: 80, declineTenths: 80, lookbackSessions: 3, reference: 'clamp' } },
  A3m: { earlyStop: { mode: 'on', stopTenths: 50, sessions: 3 } },
  A3t: { earlyStop: { mode: 'on', stopTenths: 30, sessions: 2, activation: 'entry-day' } },
  A2t: { protectiveStop: { mode: 'on', stopDistanceTenths: 60 } },
  B2m: { reentry: { mode: 'on', severityTenths: 20, method: 'adaptive', deeperTenths: 30, reboundTenths: 30 } },
  B3m: { reentry: { mode: 'on', severityTenths: 20, method: 'rebound', reboundTenths: 30 } },
  B3s: { reentry: { mode: 'on', severityTenths: 20, method: 'sma', smaSessions: 10 } },
  B4m: { reentry: { mode: 'on', severityTenths: 20, method: 'cooldown', cooldownSessions: 5 } }
} as const satisfies Record<string, Overlay>;

const pct = (t: number) => `${(t / 10).toFixed(1)}%`;

export const design = (): ScreenConfig[] => {
  const bm = benchmarks();
  const out: ScreenConfig[] = [];
  const seen = new Set<string>();
  const add = (subject: BenchmarkKey, family: Family, target: Target | 'none', label: string, controls: RiskConfig3 | RiskConfig2 | null) => {
    const q: Quad = bm[subject].subject.quad;
    const canonicalId = riskId3(q, controls);
    const dedupe = `${subject}|${canonicalId}`;

    if (seen.has(dedupe)) return;
    seen.add(dedupe);
    out.push({ id: `${subject === 'N/original' ? 'N' : 'L'}/${family}/${target}/${label}`, subject, family, target, label, controls, canonicalId });
  };

  for (const s of ['N/original', 'New L0'] as const) add(s, 'benchmark', 'none', 'unchanged', bm[s].subject.controls);

  const N = bm['N/original'].subject.controls as RiskConfig2;

  for (const t of targets) {
    // A1: decline exit, existing exits retained
    for (const reference of A1Grid.reference)
      for (const activation of A1Grid.activation)
        for (const L of A1Grid.L)
          for (const Q of A1Grid.Q)
            for (const k of A1Grid.k) {
              if (reference === 'full' && activation === 'entry-day') continue; // canonically next-session
              add('N/original', 'A1', t, `L${pct(L)} Q${pct(Q)} k${k} ${reference} ${activation}`, apply(N, t, {
                declineExit: { mode: 'on', lossTenths: L, declineTenths: Q, lookbackSessions: k, reference, ...(activation === 'entry-day' ? { activation } : {}) }
              }));
            }
    // A2: the existing protective stop, tighter / broader / off
    for (const d of A2Grid.d)
      for (const activation of A2Grid.activation)
        add('N/original', 'A2', t, `stop ${pct(d)} ${activation}`, apply(N, t, { protectiveStop: { mode: 'on', stopDistanceTenths: d, ...(activation === 'entry-day' ? { activation } : {}) } }));
    add('N/original', 'A2', t, 'stop off', apply(N, t, { removeStop: true }));
    // A3: early stop, existing exits retained
    for (const e of A3Grid.e)
      for (const n of A3Grid.N)
        for (const activation of A3Grid.activation)
          add('N/original', 'A3', t, `early ${pct(e)} ${n}s ${activation}`, apply(N, t, { earlyStop: { mode: 'on', stopTenths: e, sessions: n, ...(activation === 'entry-day' ? { activation } : {}) } }));
    // B1: the existing decline gate (off; the A3-projection grid)
    add('N/original', 'B1', t, 'gate off', apply(N, t, { removeGate: true }));
    for (const K of B1Grid.K)
      for (const r of B1Grid.r)
        for (const c of B1Grid.c) add('N/original', 'B1', t, `gate K${K} r${r} c${c}`, apply(N, t, { declineGate: { mode: 'on', losses: K, recoveryTenths: r, maxBlockSessions: c } }));
    // B2: adaptive restriction (extension: existing gate kept)
    for (const S of severity)
      for (const D of B2Grid.D)
        for (const U of B2Grid.U)
          for (const M of B2Grid.M)
            add('N/original', 'B2', t, `S${pct(S)} D${pct(D)} U${pct(U)} M${M ?? 'none'}`, apply(N, t, {
              reentry: { mode: 'on', severityTenths: S, method: 'adaptive', deeperTenths: D, reboundTenths: U, ...(M === null ? {} : { maxSessions: M }) }
            }));
    // B3: recovery-confirmed methods
    for (const S of severity) {
      for (const n of B3Grid.upCloses) add('N/original', 'B3', t, `upCloses S${pct(S)} n${n}`, apply(N, t, { reentry: { mode: 'on', severityTenths: S, method: 'upCloses', upCloses: n } }));
      for (const n of B3Grid.sma) add('N/original', 'B3', t, `sma S${pct(S)} n${n}`, apply(N, t, { reentry: { mode: 'on', severityTenths: S, method: 'sma', smaSessions: n } }));
      for (const U of B3Grid.rebound) add('N/original', 'B3', t, `rebound S${pct(S)} U${pct(U)}`, apply(N, t, { reentry: { mode: 'on', severityTenths: S, method: 'rebound', reboundTenths: U } }));
      // B4: fixed cooldown
      for (const n of B4Grid.n) add('N/original', 'B4', t, `cooldown S${pct(S)} n${n}`, apply(N, t, { reentry: { mode: 'on', severityTenths: S, method: 'cooldown', cooldownSessions: n } }));
    }
    // combinations of representative points
    const combos: [string, Overlay][] = [
      ['A1m+B2m', { ...rep.A1m, ...rep.B2m }],
      ['A1m+B3m', { ...rep.A1m, ...rep.B3m }],
      ['A1m+B3s', { ...rep.A1m, ...rep.B3s }],
      ['A1m+B4m', { ...rep.A1m, ...rep.B4m }],
      ['A1t+B2m', { ...rep.A1t, ...rep.B2m }],
      ['A1t+B4m', { ...rep.A1t, ...rep.B4m }],
      ['A1w+B2m', { ...rep.A1w, ...rep.B2m }],
      ['A3m+B2m', { ...rep.A3m, ...rep.B2m }],
      ['A3m+B4m', { ...rep.A3m, ...rep.B4m }],
      ['A3t+B2m', { ...rep.A3t, ...rep.B2m }],
      ['A2t+B2m', { ...rep.A2t, ...rep.B2m }],
      ['A2t+B4m', { ...rep.A2t, ...rep.B4m }],
      ['A1m+A3m', { ...rep.A1m, ...rep.A3m }],
      ['A1m+A3m+B2m', { ...rep.A1m, ...rep.A3m, ...rep.B2m }]
    ];

    for (const [label, o] of combos) add('N/original', 'combination', t, label, apply(N, t, o));
  }

  // B replacement on D1·GDX: the existing gate OFF, the restriction ON
  for (const S of [5, 20, 50]) {
    for (const D of [20, 50]) for (const U of [20, 50]) add('N/original', 'B-replacement', 'GDX', `adaptive S${pct(S)} D${pct(D)} U${pct(U)}`, apply(N, 'GDX', { removeGate: true, reentry: { mode: 'on', severityTenths: S, method: 'adaptive', deeperTenths: D, reboundTenths: U } }));
    add('N/original', 'B-replacement', 'GDX', `upCloses S${pct(S)} n2`, apply(N, 'GDX', { removeGate: true, reentry: { mode: 'on', severityTenths: S, method: 'upCloses', upCloses: 2 } }));
    add('N/original', 'B-replacement', 'GDX', `sma S${pct(S)} n10`, apply(N, 'GDX', { removeGate: true, reentry: { mode: 'on', severityTenths: S, method: 'sma', smaSessions: 10 } }));
    add('N/original', 'B-replacement', 'GDX', `rebound S${pct(S)} U3.0%`, apply(N, 'GDX', { removeGate: true, reentry: { mode: 'on', severityTenths: S, method: 'rebound', reboundTenths: 30 } }));
    for (const n of [3, 7]) add('N/original', 'B-replacement', 'GDX', `cooldown S${pct(S)} n${n}`, apply(N, 'GDX', { removeGate: true, reentry: { mode: 'on', severityTenths: S, method: 'cooldown', cooldownSessions: n } }));
  }

  // secondary subject: New L0 (legacy D1 books) at the representative points
  for (const t of targets) {
    const points: [string, Overlay][] = [
      ['A1m', rep.A1m], ['A1t', rep.A1t], ['A1w', rep.A1w],
      ['A2 stop 6.0%', { protectiveStop: { mode: 'on', stopDistanceTenths: 60 } }],
      ['A2 stop 10.0%', { protectiveStop: { mode: 'on', stopDistanceTenths: 100 } }],
      ['A2 stop 15.0%', { protectiveStop: { mode: 'on', stopDistanceTenths: 150 } }],
      ['A3m', rep.A3m], ['A3t', rep.A3t],
      ['B2m', rep.B2m], ['B3m', rep.B3m], ['B3s', rep.B3s], ['B4m', rep.B4m],
      ['A1m+B2m', { ...rep.A1m, ...rep.B2m }], ['A3m+B2m', { ...rep.A3m, ...rep.B2m }]
    ];
    const family = (label: string): Family => (label.includes('+') ? 'combination' : (label.slice(0, 2) as Family));

    for (const [label, o] of points) add('New L0', family(label), t, label, apply(null, t, o));
  }

  return out;
};
