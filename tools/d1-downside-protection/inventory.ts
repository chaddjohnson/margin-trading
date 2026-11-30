// Writes reports/inventory.json: the exact D1 mechanism inventory (genes, units, ranges, resolution, activity rule,
// source, CPU/GPU support, endorsed usage, decision) and the genome dimensions / level counts of the existing space and of
// each proposed track, computed from the live boxes (src/vg-d1-growth-joint/space.ts d1Box, src/vg-l0-full-joint/space.ts
// controlBox) and PROTOCOL.md Appendix A. No market data is read.
//   node --no-maglev --experimental-transform-types tools/d1-downside-protection/inventory.ts
import fs from 'node:fs';
import path from 'node:path';
import { d1Box } from '../../src/vg-d1-growth-joint/space.ts';
import { controlBox } from '../../src/vg-l0-full-joint/space.ts';
import { numericGenes, structuralGenes } from '../../src/growth140-vgt-stable/space.ts';
import { researchDir } from '../../src/d1-downside-protection/context.ts';

const lv = (min: number, max: number, step = 1) => Math.round((max - min) / step) + 1;
const log10 = (x: number) => Math.log10(x);

const candidates = {
  confirmed: ['VG #2 Balanced (S8-VG-F24-3)', 'C4', 'C4-refined', 'A / B (Priority 3 four-component, user-directed consideration)', 'New L0', 'N/original'],
  probable: ['VGT D1 primary d1-ebc9f639b3 (catalog pairs #4/#5)', 'I1 (New L0 + S1 staged stops; fixed external benchmark)'],
  uncertain: ['IJ1', '3B E / C85 / D controls', 'Assignment 3 / P5-NS finalists (N/RA1, L/RA1, F/RA1, F/original, U/original, …)']
};
const allD1 = 'all D1 candidates (VG #2, C4, C4-refined, A, B, New L0, N/original, VGT D1 primary, I1, IJ1)';

const d1Genes = d1Box.map((b) => ({
  gene: b.key,
  unit: ['maximumHoldDays'].includes(b.key) ? 'calendar days' : ['tickWindowSize', 'continuationWindow'].includes(b.key) ? 'sessions' : 'tenths of a percentage point',
  min: b.min,
  max: b.max,
  step: 1,
  levels: lv(b.min, b.max)
}));

const mechanisms = [
  { mechanism: 'Deep entry (X below the L-session high)', genes: ['targetPercentChange', 'tickWindowSize'], source: 'src/shared-margin-portfolio/strategy.ts EntryMachine', gpu: 'GPU (D1_BOOK)', usedBy: allD1, triggers: 'every D1 trade', decision: 'retain (core)' },
  { mechanism: 'Trailing-buy rebound', genes: ['trailingBuyPercentage'], source: 'EntryMachine.processBar', gpu: 'GPU', usedBy: allD1, triggers: 'every D1 entry', decision: 'retain (core)' },
  { mechanism: 'Post-exit continuation (window W, pullback P)', genes: ['continuationWindow', 'pullback'], source: 'EntryMachine (postExit true; W ≥ 10 in the box, no OFF state)', gpu: 'GPU', usedBy: allD1, triggers: 'continuation entries in both benchmarks', decision: 'retain' },
  { mechanism: 'Net-profit trailing stop (stopPolicy net)', genes: ['trailingStopPercentage'], source: 'ExitManager', gpu: 'GPU', usedBy: allD1, triggers: 'most winning exits', decision: 'retain (core)' },
  { mechanism: 'Calendar maximum hold, loss-only', genes: ['maximumHoldDays'], source: 'ExitManager.evaluate', gpu: 'GPU', usedBy: allD1, triggers: 'every funded D1 loss in development', decision: 'retain (core; calendar semantics fixed)' },
  { mechanism: 'Buffered intraday loss', genes: ['intradayLossBuffer'], source: 'ExitManager.evaluate', gpu: 'GPU', usedBy: allD1, triggers: 'yes (book level)', decision: 'retain' },
  { mechanism: 'RC 1 protective stop (A2)', genes: ['d (30–250 tenths)'], source: 'src/d1-risk-controls/exit.ts', gpu: 'GPU (RC_CONTROLS)', usedBy: 'N/original (GDX 15.9%, VGT 12.0%)', triggers: 'one D1·VGT virtual exit (2020-03-12, unfunded); inert on N/original funded lots', decision: 'retain on both books (T2 consolidated with T0)' },
  { mechanism: 'RC 2 activation (next-session / entry-day)', genes: ['activation'], source: 'src/d1-risk-controls-rc2/', gpu: 'GPU', usedBy: 'none of the endorsed candidates uses entry-day (N/original: next-session)', triggers: 'n/a', decision: 'retain (a categorical value of a used mechanism; the catalog is not provably complete; the same structural alternative is tested for every new mechanism) — user review requested' },
  { mechanism: 'Hold policy: adaptive (progress-extended)', genes: ['hx (6–60 d, ≥ hold + 3)', 'g (10–150 tenths)'], source: 'RiskExitManager.holdAt', gpu: 'GPU', usedBy: 'N/original D1·GDX', triggers: 'yes (extensions in development)', decision: 'retain on both books' },
  { mechanism: 'Hold policy: disabled (family C, requires the stop)', genes: ['(categorical)'], source: 'RiskExitManager.holdAt', gpu: 'GPU', usedBy: 'none of the endorsed candidates', triggers: 'n/a', decision: 'prune-eligible under the brief\'s rule but RECOMMENDED RETAIN (catalog completeness uncertain; mattered by $32.8k–$64.5k in Assignment 2 finalists; a natural structural partner of loss-protection exits) — user decision requested' },
  { mechanism: 'Decline gate (B1)', genes: ['K (1–4)', 'r (100–1000 step 10)', 'c (5–250 sessions)'], source: 'src/d1-risk-controls/book.ts DeclineGate', gpu: 'GPU', usedBy: 'N/original D1·GDX (K 3, r 70%, c 60)', triggers: 'yes (blocks in development)', decision: 'retain on both books' },
  { mechanism: 'Swing-low entry mode', genes: ['swingLookback', 'swingProximity'], source: 'strategy.ts entryMode swing', gpu: 'refused (D1_SWING)', usedBy: 'none', triggers: 'n/a', decision: 'remains excluded (already outside the existing genome; no change by this study)' },
  { mechanism: 'Gross-breakeven stop policy', genes: ['stopPolicy'], source: 'strategy.ts breakeven', gpu: 'refused (D1_BREAKEVEN)', usedBy: 'none', triggers: 'n/a', decision: 'remains excluded (already outside the genome)' },
  { mechanism: 'Trading-session hold unit', genes: ['holdUnit'], source: 'branch research/vg-l0-session-hold only', gpu: 'refused (SESSION_HOLD_UNIT)', usedBy: 'none', triggers: 'n/a', decision: 'remains excluded (not on this branch; calendar days are the brief\'s fixed semantics)' },
  { mechanism: 'S1 staged trailing stop', genes: ['A', 'τ₂'], source: 'branch research/vg-l0-staged-trailing-stop only (EXCLUDED from the 2026-11-27 integration)', gpu: 'Phase 8 record on that branch only', usedBy: 'I1 (probable; the P5-NS brief: "do not optimize around it", "Do not reopen S1 development")', triggers: 'n/a', decision: 'freeze OFF (user instruction; not present on this branch) — confirmation requested' },
  { mechanism: 'Shadow / delayed-entry eligibility, L1/L2 lifecycles, preemption, sizing', genes: ['allocator options'], source: 'experimental namespaces', gpu: 'refused', usedBy: 'none', triggers: 'n/a', decision: 'fixed OFF (allocator outside the study scope; not "useless")' },
  { mechanism: 'NEW A1 rate-of-decline exit', genes: ['on/off', 'L 20–100', 'Q 20–150', 'k 1–5', 'reference {clamp, full, market}', 'activation'], source: 'src/d1-risk-controls-rc3/', gpu: 'CPU reference; CUDA port pending (ENGINEERING_VERIFICATION.md)', usedBy: 'new (exempt)', triggers: 'see SCREENING_RESULTS.md', decision: 'add (T1, T7)' },
  { mechanism: 'NEW A3 early-deterioration stop', genes: ['on/off', 'e 20–100', 'N 1–10', 'activation'], source: 'src/d1-risk-controls-rc3/', gpu: 'CPU reference; CUDA port pending', usedBy: 'new (exempt)', triggers: 'see SCREENING_RESULTS.md', decision: 'add (T3, T7)' },
  { mechanism: 'NEW post-loss restriction (B2 adaptive, B3 upCloses/sma/rebound, B4 cooldown)', genes: ['on/off', 'method (5)', 'S 5–120', 'D 10–100', 'U 10–80', 'upCloses 1–5', 'sma 3–30', 'cooldown 1–15', 'expiry on/off', 'M 5–250'], source: 'src/d1-risk-controls-rc3/', gpu: 'CPU reference; CUDA port pending', usedBy: 'new (exempt)', triggers: 'see SCREENING_RESULTS.md', decision: 'add (T4–T6 as method-pinned tracks, T7)' }
];

// ----- dimensions -----
const ctl = Object.fromEntries(Object.entries(controlBox).map(([k, b]) => [k, lv(b.min, b.max, b.step)]));
const d1Levels = d1Genes.reduce((a, g) => a * g.levels, 1);
const perBookExisting = {
  genes: 8 + 6 + 3, // 8 D1 + 6 control numerics + family (4), gate (2), activation (2)
  categorical: { family: 4, gate: 2, activation: 2 },
  numericLevels: { d1: d1Genes.map((g) => [g.gene, g.levels]), controls: ctl },
  log10Bound: log10(d1Levels) + Object.values(ctl).reduce((a, n) => a + log10(n), 0) + log10(16),
  effectiveNumericDims: { 'A0': 8, 'A1': 11, 'B0': 9, 'B1': 12, 'C0': 7, 'C1': 10, 'D0': 11, 'D1': 14 }
};
const A1 = { L: lv(20, 100), Q: lv(20, 150), k: 5, reference: 3, activation: 2 };
const A3 = { e: lv(20, 100), N: 10, activation: 2 };
const B = { S: lv(5, 120), D: lv(10, 100), U: lv(10, 80), upCloses: 5, sma: lv(3, 30), cooldown: 15, M: lv(5, 250) };
const a1Configs = A1.L * A1.Q * A1.k * (2 * 2 + 1); // clamp/market × 2 activations + full
const a3Configs = A3.e * A3.N * A3.activation;
const bConfigs = B.S * (B.D * B.U + B.upCloses + B.sma + B.U) * (1 + B.M) + B.S * B.cooldown;
const perBookNew = { genes: { A1: 6, A3: 4, B: 10 }, configsPerBook: { A1: a1Configs + 1, A3: a3Configs + 1, B: bConfigs + 1 }, log10: { A1: log10(a1Configs + 1), A3: log10(a3Configs + 1), B: log10(bConfigs + 1) } };
const growthGenes = structuralGenes.length + numericGenes.length;
const tracks = {
  'existing A3/P5-NS genome (both D1 books + Growth·VGT searched)': { genes: 2 * perBookExisting.genes + growthGenes, note: '92 genes in src/vg-l0-full-joint/space.ts (14 categorical + 78 ordinal), Growth·VGT 58 of them' },
  T0: { genes: 2 * perBookExisting.genes, log10Bound: 2 * perBookExisting.log10Bound, note: 'Growth·VGT frozen by the brief (a scope decision, not pruning): 92 → 34 genes' },
  T1: { genes: 2 * (perBookExisting.genes + perBookNew.genes.A1), log10Bound: 2 * (perBookExisting.log10Bound + perBookNew.log10.A1) },
  T2: { genes: 'consolidated with T0 (the protective stop d 3–25% and its activation are T0 genes)' },
  T3: { genes: 2 * (perBookExisting.genes + perBookNew.genes.A3), log10Bound: 2 * (perBookExisting.log10Bound + perBookNew.log10.A3) },
  'T4–T6': { genes: 2 * (perBookExisting.genes + perBookNew.genes.B), log10Bound: 2 * (perBookExisting.log10Bound + perBookNew.log10.B), note: 'the unified restriction with its method pinned per track (T4 adaptive; T5 upCloses / sma / rebound as protected method strata; T6 cooldown); inactive method parameters masked' },
  T7: { genes: 2 * (perBookExisting.genes + perBookNew.genes.A1 + perBookNew.genes.A3 + perBookNew.genes.B), log10Bound: 2 * (perBookExisting.log10Bound + perBookNew.log10.A1 + perBookNew.log10.A3 + perBookNew.log10.B) }
};
const out = {
  kind: 'd1-downside-protection mechanism inventory and genome dimensions',
  candidates,
  d1Genes,
  controlBox,
  mechanisms,
  prunedByThisStudy: [],
  perBookExisting,
  perBookNew,
  tracks,
  canonicalization: [
    'inactive genes are masked in the identity and never perturbed (existing rule): the D1 hold and buffer under family C; d on family A; hx, g except family D; K, r, c with the gate OFF; activation on family A',
    'RC 3: A1 activation under reference full (inert); every A1/A3/B parameter when the switch is OFF; B parameters foreign to the method (D, U, upCloses, sma, cooldown); M when expiry is OFF or the method is cooldown',
    'RC 3: an early stop with e ≥ an always-on protective d whose activation it does not extend is inert (dropped)',
    'behavioural duplicates (identical funded-lot ledger signature) are grouped in the coverage reports (standard §4.3), never merged in identity'
  ]
};

fs.writeFileSync(path.join(researchDir, 'reports', 'inventory.json'), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify({ perBookExisting: { genes: perBookExisting.genes, log10Bound: perBookExisting.log10Bound.toFixed(2) }, perBookNew, tracks: Object.fromEntries(Object.entries(tracks).map(([k, v]) => [k, typeof v.genes === 'number' ? { genes: v.genes, log10: 'log10Bound' in v ? (v.log10Bound as number).toFixed(1) : null } : v.genes])) }, null, 1));
