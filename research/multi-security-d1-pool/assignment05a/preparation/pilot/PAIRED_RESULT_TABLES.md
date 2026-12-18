# MSD1-A05A pilot — paired result tables (TEMPLATES; nothing measured)

Generated from `PILOT_SPEC.json` (inert; allowance 0 / 0). Every "—" is a measurement a separately approved pilot
would fill. **No measured A/B claim and no concurrent clearance exist at Gate A05A-PREP.**

## 1. Pilot components (planned MODEL vs measured)

| Component | Jobs | Requested normal / worst (MODEL) | GPU-job s normal / worst (MODEL) | Requested (measured) | GPU-job s (measured) |
|---|---:|---:|---:|---:|---:|
| P0 smoke and attestation | 4 | 116 / 232 | 47 / 152 | — | — |
| P1 sizing by size × door | 10 | 164,130 / 196,956 | 260 / 732 | — | — |
| P2 worker/batch sweep | 4 | 65,652 / 82,065 | 135 / 377 | — | — |
| P3 determinism repeat | 1 | 16,413 / 32,826 | 34 / 151 | — | — |
| P4 recovery (graceful, unit kill, worker kill) | 3 | 49,239 / 98,478 | 102 / 452 | — | — |
| P5 confirmation job sizing | 1 | 4,239 / 8,478 | 30 / 95 | — | — |
| P6 causal prefix invariance (G2) | 1 | 16,413 / 32,826 | 26 / 117 | — | — |
| P7 identity checks (G4, G5) | 1 | 67 / 134 | 17 / 53 | — | — |
| PA paired A/B (two pairs, A→B then B→A) | 4 | 210,356 / 315,534 | 325 / 1,281 | — | — |

## 2. Paired runs (representative component SD05-38, C24, unseeded; one full job per run)

| Pair | Order | Condition | Class (A quiet / B active / mixed / not observable) | Guest overlap % | Completed comparable evals | Wall s (matched) | Rate evals/s | End-to-end rate | GPU-job s charged | Min MemAvailable GiB | Records identical |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | first | A | — | — | — | — | — | — | — | — | — |
| 1 | second | B | — | — | — | — | — | — | — | — | — |
| 2 | first | B | — | — | — | — | — | — | — | — | — |
| 2 | second | A | — | — | — | — | — | — | — | — | — |

## 3. Paired losses

| Pair | Loss % = 100 × (1 − B/A) | Valid (both classes confirmed) | Notes |
|---|---:|---|---|
| 1 | — | — | — |
| 2 | — | — | — |
| **Median / range / n** | — | — | uncertainty: — |

## 4. Platform-side impact (reverse direction)

| Observation | During B | Similar tasks without heavy D1 | Attributable? |
|---|---|---|---|
| platform evaluation timings | — | — | — |
| timeouts / failures / retries | — | — | — |

## 5. All-60 projections under A and B (measured rates by size × cutoff × job kind)

| Scenario | GPU-job h | CPU/downstream h | Setup + checkpoint/recovery h | Elapsed wall h | Margin to 144,000 s | Requested | Margin to 50 M |
|---|---:|---:|---:|---:|---:|---:|---:|
| A central | — | — | — | — | — | — | — |
| A conservative | — | — | — | — | — | — | — |
| B central | — | — | — | — | — | — | — |
| B conservative | — | — | — | — | — | — | — |

Planning context (MODEL, not measured): central 15.35 h, conservative
39.0 h; SD04's historical 12.0–25.9 GPU-job h estimate is context only.
