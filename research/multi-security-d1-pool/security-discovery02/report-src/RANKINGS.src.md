# MSD1-SD02 — complete rankings (every analyzed name; Gate D1 input)

Data snapshot: **2016-01-04 → 2026-12-08** (latest completed NYSE session; daily-only names from their first session).
108 analyzed: **MAIN 102** (comparable, ranked below), **SHORT 4** (GDXJ, OIH, PAVE, XLC) and **NONCOMPARABLE 2** (QUAL,
MTUM: QBLOCK) placed separately (§5). Sortable machine-readable version with every per-detector value:
`results/scores/rankings.csv`; full per-symbol records: `results/scores/scores.json`.

**How to read.** Each detector score is SD01's frozen equal-weight mean of five percentiles over MAIN (C1 frequency,
C2 recovery success incl. failures, C3 proxy net $ per occupied day, C4 P10 path MAE, C5 worst-fold mean net; medians
over 36 central cells; unavailable = 0). **Consolidated = 1/3 R-H + 1/3 HYS + 1/3 APR** (predeclared starting
hypothesis). Liquidity is a separate gate (PASS = CLEAR PASS; "min-verified" = daily-only name checked on first-hour
minute data; DAILY-PASS (pending) = daily floors met, minute check not yet done). Confidence: median of the three
detector levels (5 % local cycles ≥ 20 = HIGH). Instability = consolidated rank range over 17 sensitivity variants.
Raw-price ranks are not D1 results; dollar figures are the frozen proxy on a $100k slot. Bold = the six reference names.

## 1. Consolidated ranking (MAIN, 102)

{{frag:consolidated}}

## 2. Detector-specific rankings (MAIN, 102 each)

### 2.1 R-H — full recovery (component value and percentile)

{{frag:det-RH}}

### 2.2 HYS — hysteresis

{{frag:det-HYS}}

### 2.3 APR — actual partial recovery

{{frag:det-APR}}

## 3. Sensitivity: consolidated rank under each variant (top 40 and watched names)

{{frag:variants}}

## 4. Alternative rankings (per detector, top 30; full lists in `rankings.csv`)

### 4.1 R-H

{{frag:alt-RH}}

### 4.2 HYS

{{frag:alt-HYS}}

### 4.3 APR

{{frag:alt-APR}}

## 5. SHORT and NONCOMPARABLE names (scored identically; would-be rank among MAIN)

{{frag:nonmain}}

AM3 (exploratory, not part of the frozen ranking): with the vendor-confirmed 4-for-1 split of 2026-11-05 applied, QUAL
would place ≈ #41 and MTUM ≈ #30 (`results/exploratory/am3-qual-mtum.json`).

## 6. Common-period view (all 108 names, 2019-01-02 → 2026-12-08; descriptive)

{{frag:common-period}}

## 7. Liquidity of every analyzed name

{{frag:liquidity}}
