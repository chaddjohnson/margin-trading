# N/emergency: MANUAL POST-VALIDATION EVALUATION (not an extension of the formal validation dataset)

Window 2016-01-04 → 2026-12-01 (custom; 2744 sessions; common complete endpoint 2026-12-01, limited by GDX, VGT). Research date range R1: validation ends 2026-10-30.

Execution: continuous — one run from 2016-01-04; the reporting window 2026-11-02 → 2026-12-01 is period R (state carried in).

- **R** — reporting window 2026-11-02 → 2026-12-01 of the continuous run from 2016-01-04 (state carried in)
- **A** — historical research window 2016-01-04 → 2026-10-30
- **A1** — development 2016-01-04 → 2024-12-31
- **A2** — formal validation window (after the 2024-12-31 close) → 2026-10-30
- **B** — newly available period (after the 2026-10-30 close) → 2026-12-01: MANUAL POST-VALIDATION EVALUATION (not an extension of the formal validation dataset)
- **C** — entire window 2016-01-04 → 2026-12-01

| Item | R | A | A1 | A2 | B | C |
|---|---:|---:|---:|---:|---:|---:|
| Net profit (Δ marked net) | $777.25 | $481,378.60 | $388,031.02 | $93,347.58 | $777.25 | $482,155.86 |
| Gross trading P&L (net + interest + costs) | $1,688.33 | $558,427.47 | $452,935.34 | $105,492.13 | $1,688.33 | $560,115.81 |
| Margin interest | $663.01 | $72,419.18 | $61,479.45 | $10,939.73 | $663.01 | $73,082.19 |
| Transaction costs | $248.07 | $4,629.69 | $3,424.87 | $1,204.82 | $248.07 | $4,877.76 |
| Realized P&L in the period | $-4,787.50 | $486,943.36 | $388,031.02 | $98,912.34 | $-4,787.50 | $482,155.86 |
| Unrealized at the start / end | $-5,564.76 / $0.00 | $0.00 / $-5,564.76 | $0.00 / $0.00 | $0.00 / $-5,564.76 | $-5,564.76 / $0.00 | $0.00 / $0.00 |
| Max marked DD, reset at the period start | $19,319.41 (2026-11-09 15:28 ET → 2026-11-20 15:55 ET) | $21,550.66 (2026-06-17 13:42 ET → 2026-07-31 10:10 ET) | $19,459.83 (2023-01-25 15:49 ET → 2023-02-24 09:30 ET) | $21,550.66 (2026-06-17 13:42 ET → 2026-07-31 10:10 ET) | $19,319.41 (2026-11-09 15:28 ET → 2026-11-20 15:55 ET) | $21,550.66 (2026-06-17 13:42 ET → 2026-07-31 10:10 ET) |
| Max marked DD from the continuous peak | $19,319.41 | $21,550.66 | $19,459.83 | $21,550.66 | $19,319.41 | $21,550.66 |
| Max banked-capital DD | $12,369.60 | $14,644.56 | $10,335.73 | $14,644.56 | $12,369.60 | $14,644.56 |
| Max trade-principal loss | $9,750.00 (lot 45 D1:GDX) | $10,436.07 (lot 40 D1:GDX) | $8,092.81 (lot 26 D1:GDX) | $10,436.07 (lot 40 D1:GDX) | $9,750.00 (lot 45 D1:GDX) | $10,436.07 (lot 40 D1:GDX) |
| Lots: active / entered / closed / carried in | 3 / 2 / 3 / 1 | 44 / 44 / 43 / 0 | 32 / 32 / 32 / 0 | 12 / 12 / 11 / 0 | 3 / 2 / 3 / 1 | 46 / 46 / 46 / 0 |
| Win rate (closed lots) | 33.33% (1 of 3) | 83.72% (36 of 43) | 87.5% (28 of 32) | 72.73% (8 of 11) | 33.33% (1 of 3) | 80.43% (37 of 46) |
| Open positions at the end | none | lot 44 D1:GDX $-5,564.76 | none | lot 44 D1:GDX $-5,564.76 | none | none |

## D1·GDX emergency overlay (E-T0975-AND-n01-r0100: {"family":"AND","tBps":975,"n":1,"rBps":100})

**USER-SELECTED CAPITAL PROTECTION (configuration A, adopted by the user 2026-12-03) — not statistically qualified, not deployment-qualified, not prospectively proven; N/original remains the immutable reference.**

Whole run: 3 emergency exits (2 FUNDED, 1 VIRTUAL ONLY; 1 at a gap), 3 restrictions (2 from funded, 1 from virtual-only exits), 6 sessions of refused D1·GDX arming (2340 minutes), 3 releases, open at the end: no. Reporting window 2026-11-02 → 2026-12-01: 1 exits, 3 refused sessions, 1 releases.

| Exit session | Scope | Lot | Trade | Kind | Fill (ET) | Fill | Level | Loss at fill | Funded net | Virtual net |
|---|---|---:|---:|---|---|---:|---:|---:|---:|---:|
| 2022-07-05 | VIRTUAL ONLY | — | 27 | low | 2022-07-05 10:31:00 | 26.8213 | 26.8213 | 9.75% | — | $-9,750.00 |
| 2026-07-17 | FUNDED | 40 | 43 | gap | 2026-07-17 09:30:00 | 70.3000 | 70.8367 | 10.44% | $-10,436.07 | $-10,436.07 |
| 2026-11-18 | FUNDED | 45 | 48 | low | 2026-11-18 09:36:00 | 75.0784 | 75.0784 | 9.75% | $-9,750.00 | $-9,750.00 |

| Restriction armed | Source | Refused sessions (minutes) | New lows | Released (reason) | Eligible from | Open at end |
|---|---|---|---:|---|---|---|
| 2022-07-05 (trade 27) | VIRTUAL ONLY | 2022-07-06 (390), 2022-07-07 (390) | 31 | 2022-07-07 (stability and recovery; S 1, R 4.30%) | 2022-07-08 | no |
| 2026-07-17 (trade 43) | FUNDED lot 40 | 2026-07-20 (390) | 4 | 2026-07-20 (stability and recovery; S 1, R 1.43%) | 2026-07-21 | no |
| 2026-11-18 (trade 48) | FUNDED lot 45 | 2026-11-19 (390), 2026-11-20 (390), 2026-11-23 (390) | 80 | 2026-11-23 (stability and recovery; S 1, R 7.04%) | 2026-11-24 | no |

Trajectory through 2026-10-30 equal to FULL: yes (decision for decision)
FULL replay = sealed N/emergency figures: yes
written: /home/chad/.local/share/margin-trading-worktrees/n-emergency/docs/integrations/2026-12-03-n-emergency/evidence/cli/n-emergency-2026-11-02-2026-12-01-continuous
