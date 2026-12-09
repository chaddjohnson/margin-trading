# MSD1-SD03 — summary

**Status: STOPPED at the frozen sizing gate, with a proposal for the owner. Nothing was cut; no ceiling was exceeded; no job is running.**

## Done

- **Readiness.** GPU Phase 14 acceptance VERIFIED; study preflight PASS (standard 5.0.0); `main` merged; seals unchanged.
- **Universe.** All 11 approved non-technology names (DE GDX IBB XME XLB EWA SLV XLV KBE XBI ITB) are eligible.
  - The door pins pass 88/88 (data through 2024-12-31 only).
  - Prior-only liquidity is CLEAR PASS for every name at C19, C21, C23 and C24.
  - EWA's minute data was imported for 2016–2024 only.
- **Design.** The full equal-effort campaign was implemented, tested (13/13) and frozen before any official evaluation (protocol `e40d0fb8…`, freeze `22674214…`). It covers:
  - one-book D1 with every parameter searched, an optional cap of 5–180 days and an optional fixed emergency;
  - a protected plain-D1 lane;
  - band-rule selection, a bank of 3–5 roles and matched references;
  - four causal folds with slices, CPU-identity replays and three-cap chains.
- **Pilot.** A balanced pilot ran on the official GPU: DE and ITB × 2016–2019 and 2016–2024, timing only.
  - Measured 1,133 → 705 requested evaluations per second.
  - Cost 0.214 GPU-job hours and 648,031 requested evaluations, which counts against the ceilings.

## Why it stopped

The sealed sizing rule projects the lightest frozen allocation (L = 3) at **34.4 GPU-job hours** (104.8 M evaluations). That is above the frozen 30-hour planning bound, though under the brief's 40-hour ceiling.

The brief's estimate of ≈ 19.8 h assumed A01's faster legacy evaluator and one search per symbol. The design needs four chronological searches per symbol on the slower one-book pool path.

## The owner's decision (`NEXT.md`)

| Option | Projected GPU-job hours | Fits |
|---|---:|---|
| **P1 (recommended):** 6 instead of 8 broad replicates per cell, L = 3 | 29.8–32.1 | current 40 h / 220 M authority, ≥ 7.9 h reserve |
| P2: keep 8 replicates, L = 3 | 34.4–36.7 | thin margin |
| P3: raise the ceiling to 50 h, L = 4 | 38.8–41.1 | needs a new ceiling |
| P4: stop | — | — |

On approval, the chain resumes from the C19 fold. The code is already in place: only allocation constants change, recorded as amendment AM1.

## Not yet available

- D1 metrics, banks, fold selections, chronology, the ranked D1 table, per-trade and yearly exports, and the N/original / N/emergency comparison. N/original and N/emergency: $388,031.02 marked net each; N/emergency DD $19,459.83.
- Gate D2 counts from actual banks. For 11 names with 3 phenotypes each: 1,023 / 143,979.

All future SD03 results are *conditional, discovery-informed chronological tests* inside 2016–2024.
