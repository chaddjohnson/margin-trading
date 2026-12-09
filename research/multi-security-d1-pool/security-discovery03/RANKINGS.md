# MSD1-SD03 — ranked table of the approved universe (stopped before the campaign)

**Status:** the study stopped at its frozen sizing gate before any study search (`AMENDMENTS.md` I1). **No D1 training,
chronological or risk-qualified rank exists yet**; nothing below is a strategy result. The table lists every approved
name with its SD02 discovery ranks (unchanged, not retuned), its SD03 eligibility (prior-only liquidity per cutoff) and
its data. The D1 columns the brief requires (nominal/robust net, selection and confirmation statistics, interest/costs,
drawdowns, MAE, trades, holds, occupied days, annual net, concentration, cap/emergency, plain/full, three-cap chronology)
are produced by `tools/multi-security-d1-pool/sd03/analyze.ts` (`exports`, `tables`) once the continued campaign's C24
banks and chains exist.

## 1. Universe, discovery ranks and eligibility

Order: the brief's research-priority order. Discovery ranks: `security-discovery02/results/scores/rankings.csv`
(consolidated `cons_rank` of 108; R-H / HYS / APR detector ranks). Eligibility: `results/data/liquidity.json` (SD02 §8 rules
on the cohorts ending on or before each cutoff; first-hour MINFLAG on every prior session).

| # | Symbol | SD02 consolidated (score) | SD02 R-H / HYS / APR | SD02 source | SD03 liquidity C19 / C21 / C23 / C24 | Cohort medians, $M (C24) | Lowest cohort P10, $M | First-hour ratio p90 | SD03 status |
|---:|---|---|---|---|---|---|---:|---:|---|
| 1 | DE | 1 (0.829) | 5 / 1 / 1 | minute (local) | PASS / PASS / PASS / PASS | 235.2–485.0 | 151.8 | 0.34 % | eligible; not yet searched |
| 2 | GDX | 5 (0.710) | 3 / 24 / 11 | minute (local) | PASS / PASS / PASS / PASS | 569.4–797.5 | 331.8 | 0.11 % | eligible; not yet searched |
| 3 | IBB | 8 (0.701) | 16 / 10 / 5 | minute (local) | PASS / PASS / PASS / PASS | 174.9–364.9 | 108.1 | 0.35 % | eligible; not yet searched |
| 4 | XME | 15 (0.664) | 30 / 5 / 12 | minute (local) | PASS / PASS / PASS / PASS | 79.9–177.2 | 37.5 | 1.24 % | eligible; not yet searched |
| 5 | XLB | 11 (0.690) | 21 / 6 / 8 | minute (local) | PASS / PASS / PASS / PASS | 260.3–456.3 | 154.9 | 0.26 % | eligible; not yet searched |
| 6 | EWA | 10 (0.693) | 1 / 12 / 39 | daily (SIP) in SD02; minute imported for SD03 | PASS / PASS / PASS / PASS | 36.4–62.1 | 22.4 | 2.28 % | eligible; not yet searched |
| 7 | SLV | 22 (0.585) | 17 / 20 / 50 | minute (local) | PASS / PASS / PASS / PASS | 115.9–481.1 | 67.4 | 0.47 % | eligible; not yet searched |
| 8 | XLV | 23 (0.575) | 47 / 18 / 20 | minute (local) | PASS / PASS / PASS / PASS | 600.6–1,141.4 | 360.1 | 0.11 % | eligible; not yet searched |
| 9 | KBE | 29 (0.546) | 52 / 43 / 16 | minute (local) | PASS / PASS / PASS / PASS | 83.0–105.4 | 48.1 | 1.04 % | eligible; not yet searched |
| 10 | XBI | 52 (0.472) | 66 / 27 / 59 | minute (local) | PASS / PASS / PASS / PASS | 329.5–779.9 | 205.1 | 0.18 % | eligible; not yet searched |
| 11 | ITB | 60 (0.450) | 55 / 86 / 27 | minute (local) | PASS / PASS / PASS / PASS | 78.8–195.1 | 42.3 | 0.98 % | eligible; not yet searched |

Skipped or failed names: none (11 of 11 eligible at every cutoff). Excluded by the brief (not evaluated): NVDA, AMD, SMH,
SOXX, EWT, QQQ, VGT, IGV (technology); VIG (deferred); COPX (permanent exclusion).

## 2. D1 ranks (pending the owner's continuation decision)

| Rank kind | Definition (frozen, PROTOCOL.md §10–§11, §15) | Status |
|---|---|---|
| Training | C24 robust leader R = ½ P50 + ½ P10 of the selection draws | not produced |
| Risk-qualified | training rank among names whose leader also passes the $35,000 marked-DD flag | not produced |
| Chronological | strict three-cap support first, then the legacy chained net of the fold leaders C19 → C21 → C23 | not produced |
| Uncertainty | selection P10 / P50 / P90 net; confirmation P10; breach shares with Wilson 95 % | not produced |

The pilot's members (DE and ITB, replicate R901) are timing evidence only and are never ranked or reported as results
(PROTOCOL.md §8.2).
