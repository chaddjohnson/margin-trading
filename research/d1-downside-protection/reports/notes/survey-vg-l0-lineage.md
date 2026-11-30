# Working note: survey of the VG L0 risk-control lineage (read-only, delegated 2026-11-30; key claims re-checked before use)

Tags: NS-* = research/vg-l0-n-successor/{PROTOCOL,REPORT,SEARCH_AND_CONVERGENCE_REPORT,METHOD_AND_BUDGET_RECONSTRUCTION,
ROBUSTNESS_AND_RISK,FINAL_CANDIDATES,DECISION_REGISTER}.md; RF-P/R = vg-l0-risk-families PROTOCOL/REPORT; RC2 = its
SPECIFICATION_RC2.md; RC1 = vg-l0-risk-controls-foundation/SPECIFICATION.md; FJ-P/R = vg-l0-full-joint PROTOCOL/REPORT;
WF = vg-l0-walk-forward-diagnostic/REPORT.md; RM-S/R = vg-l0-risk-metrics METRIC_SPECIFICATION/REPORT; PI-* =
vg-l0-risk-envelope-pilot; SA/SB/SBD = envelope sensitivity / stage-b / stage-b-diagnostics READ_FIRST; TSA =
vg-l0-trailing-stop-audit/READ_FIRST.md; SSD = docs/data-updates/2026-11-27-assignment-2/STAGED_STOP_DISPOSITION.md.

## Studies (git dates)
- Session hold (2026-11-12): sessions hurt (B − A −$41,864 dev); calendar days stay. Branch not in main.
- Shadow eligibility (2026-11-12/13): every D1 toggle harmful (−$50.8k..−$137.6k); keep New L0.
- Walk-forward diagnostic (2026-11-13): breaches all in 2020 crash / 2022 bear (WF:23-30); D1 has no loss exit before the
  maximum hold: 62/64 losing D1 lots in failing slices exited at the hold or buffer (WF:150-154); a D1·GDX 2020-03-06 →
  03-17 crash dip-buy MAE −$44,579.74 (WF:107); median 6 maximum-hold losses per breaching 2022–23 winner (WF:25, 242);
  removing both D1 books fixes 7/8 failing slices (WF:139); recommendation 8: "a D1 loss protection before the maximum
  hold" (WF:242).
- Risk-controls foundation "Assignment 1" (2026-11-14): RC 1 (protective stop, hold modes, decline gate) + standard 2.2.0.
- Risk families "Assignment 2" (2026-11-14/15, CPU): RC 2 entry-day activation; 196 cells × 2 reps × 4 cutoffs, Growth·VGT
  frozen at New L0's; no qualifying successor; all 9 procedures chronologically unsupported (RF-R:11-36).
- Full joint "Assignment 3" (2026-11-15/17, CPU): 64 cells, 92-gene genome (Growth·VGT free), Track I + Track N; 18.27M
  evaluations, 44h24m (FJ-R:73-79); Track N produced N/original C24/informed/GD.VB/R2#1, cell GD1.VB0, $388,031.02 dev.
- Risk metrics (2026-11-18): New L0 dev DD = $9,124 giveback + $10,336 principal loss; worst trade principal loss
  $11,113.57 (RM-R:11-16); N/original "essentially New L0" under these metrics (RM-R:17-21); no-go for a large search;
  proposed a bounded envelope pilot (RM-R:32-35, 114-123).
- Risk-envelope pilot (2026-11-21/22): LAUNCHED AND COMPLETE (PI-RF:3). CTRL (P0: marked DD ≤ $35k) vs EXP (marked DD ≤
  $40k, trade principal loss ≤ $25k, banked DD ≤ $25k, liquidation basis); cells GA0.VA0, GB0.VD1; R1/R2; C21, C24.
  Outcome "worse" (C21 −$4,456, C24 −$21,830); the 25% banked-DD gate bound most. Stage A: BD 30% recovers control; Stage B
  (40/25/30): non-inferior/superior only via the 40% DD allowance; recommendation do not adopt; diagnostics: close the
  envelope investigation. (Assignment 1 of 2026-11-30 must not launch or alter it, nor substitute its thresholds.)
- Trailing-stop audit (2026-11-23): the shared trailing stop activates only once profitable (TSA:10-16); losing lots peak
  below activation and exit at the maximum hold; they drive 53% of New L0's D24 DD window (TSA:31-33); N/original's
  protective stops "inert on its history" (TSA:17-19).
- Staged trailing stop "Priority 4" (branch research/vg-l0-staged-trailing-stop, 2026-11-23): S1 profit-locking (A 50–500,
  τ₂ 15–145 tenths); INCONCLUSIVE (48.4% EXP lanes budget-bound), +$2.3k..+$8.8k; keep S1 OFF (SS-RF:7-14); EXCLUDED from
  the 2026-11-27 integration (no independent review; Growth 1.5.0 breaks 5A pins; stale branch) (SSD:1-30). Unmerged.
- P5-NS (2026-11-24/25, GPU): NO MATERIAL IMPROVEMENT — keep N/original preferred research incumbent, New L0 frozen
  benchmark (NS-R:3-4); 44.6M evaluations, 0 budget-bound lanes; Track F best $289,141 C24, chronologically failed
  (sequential −$35,959, DD $90,946); Track N best +$3,821 centre / +$8,265 robust / −$997 p90 DD, below bands (+$10k/+$5k
  or −$2.5k p90 DD) (NS-R:18-31, 115-120); near miss −$2,492.31 p90 DD single replicate; user decisions F1–F5 outstanding.

## (a) Genome (Assignment 2 → 3 → P5-NS; src/vg-l0-full-joint/space.ts)
D1 per book (Study 8 box, integer step 1, same grid coarse/fine; N1 radius): X 80–300 tenths (r10); Y 1–50 (r2); trailing
stop 30–150 (r10); hold 3–30 days (r2; inactive under C); L 20–250 sessions (r10); buffer 0–60 tenths (r10; inactive under
C); P 30–200 (r10); W 10–200 sessions (r20).
Controls per book: d 30–250 tenths (step 1, r10; families B/C/D); hx 6–60 days repaired ≥ hold+3 (r2; D); g 10–150 (r10;
D); K 1–4 (r0; refinement ±1; gate ON); r 100–1000 step 10 (r5 units; gate ON); c 5–250 sessions (r10; gate ON).
Activation next-session/entry-day: per-book categorical on B/C/D, fixed in neighbourhoods (A3, P5-NS).
Cells: families A (no stop, legacy hold) / B (stop, legacy) / C (stop, disabled hold) / D (stop, adaptive) × gate 0/1 →
8 per book → 64 cells G<fam><gate>.V<fam><gate>. Track N: 16 family-pair lanes per replicate, gates/activations/Growth
free. A3 projection grid for N/original seeds: d 80/120/160/200; hx h+3/9/15/21; g 20/40/70/100; K 1–4; r 300/500/700/900;
c 20/60/120/240; gate switched on in refinement uses K 2, r 500, c 60 (FJ-P:243-270).
Canonicalization: inactive genes pinned at index 0, masked in identity; C masks hold and buffer; Track N keeps gate-OFF
K/r/c dormant (crossover only); canonical controls drop defaults; all-default = Priority 3 quadId; rc1-/rc2- ids;
behavioural equivalence = funded-lot ledger signature.
N/original: D1·GDX [277,2,61,13,232,24,152,10] stop d159, adaptive hx28/g70, gate K3/r700/c60; D1·VGT
[237,2,73,15,70,42,103,41] stop d120; both next-session.
P5-NS schedule: Track F broad = NL0 V-cell schedule (screen 512 → promotion 64 → rung1 16 → 2 NSGA-II islands × 256 → rung2
12×64 → rung3 6×128 → refinement → shortlist 3), 64 cells × R101–R104; refinement ≤ 17 cells × 4 lanes; tiers of
islands/replicate rounds; Track N R_N = 8 (128 lanes). Per-lane caps broad 90,000 / refinement 174,000 / informed 171,000;
qualification 655 evaluations per member.

## (b) Objective and instrument (P5-NS)
P0: development net s.t. marked minute DD ≤ $35,000 (35% of the fixed $100k). Principal loss, banked DD, giveback
report-only (NS-P:123-124). Gates Q1 centre net > 0; Q2 centre DD ≤ $35k; Q3 confirmation p90 DD ≤ $35k; Q4 confirmation
p10 > 0; Q5 at 10 bps net > 0 and DD ≤ $35k; Q6 a D1 book and Growth both funded (NS-P:287-289). Neighbourhood: one Latin
hypercube u ∈ [−1,1] over 78 numeric columns (CRN); radii as above, Growth 10% of box; K and categoricals fixed; rung1/
refinement 16, rung2 64, rung3 128; selection 2×128; confirmation 3×128 = 384; robust = ½ median + ½ p10. Selection: NL0's
actual-profit rule.

## (c) Throughput
Risk families (CPU) 200–205/s bench; full joint (CPU) 86–210/s; envelope pilot (GPU) 291,392 evals ≈ 29 min; Stage B (GPU)
64 lanes/job 1,808/s D19, 1,339 D21, 884 D24 (SB-R:113-121); Priority 4 (GPU) 128 lanes 2,197/1,671/1,140 req/s; P5-NS
(GPU) 44,569,440 requested in a 9h10m chain (Track F 32.5M in 6.17 h ≈ 1,460/s; Track N 8.53M in 1.83 h ≈ 1,295/s); D24 4
lanes 126/s vs 128 lanes 1,140/s (NS-MB:119): throughput scales with lanes in flight.

## (d) Usefulness of existing controls
- Protective stops essentially inert: A2 removal changed results in 2/21, activation flip 1/31; 9–25% stops "almost never
  reached" (RF-R:200-208, 20-24); entry-day no detectable effect (RF-R:127-141); A3 "did no work at any C24 primary"
  (FJ-R:32-35, 165-168); gaps up to 7.4 points beyond the level (RF-R:68-70).
- Hold policies did the work: disabled→legacy cost $32.8k–$64.5k in 10/10; adaptive up to $60.4k (from losing lots that
  later recovered) (RF-R:203-208).
- Decline gate mattered: removal −$40.3k..+$12.5k; K±1 up to −$80.2k (RF-R:205-206); N/original's edge over New L0 mostly
  its GDX gate (removal −$4,956) (FJ-R:169-170); +$4,931 from a late-2022 GDX gate sequence (RM-R:17-19).
- Severe D1·GDX losses: 2020 SES path −$44.6k MAE (WF:107); N/original GDX hold-window tail stress −$33,864 unprotected /
  −$23,515 with the stop / −$47,260 GDXJ proxy; worst gap 6.87 points through the level (NS-RR:90-99); Stage B
  diagnostics: losses below principal come mainly from D1 lots held to maximum hold (SBD:41-44).
