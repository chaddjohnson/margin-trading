# MSD1-SD03 — summary (P1 continuation complete; stopped at Gate D2)

**Status:**

- **Complete.** The owner-approved P1 campaign (AM1) ran in full: 11 securities × 4 cutoffs, with no fold skipped and no
  selection made from incomplete work.
- **Reporting is complete** and verified against the sealed evidence.
- **No ceiling was approached.** The campaign used 13.61 of 40 GPU-job hours and 87.4 M of 220 M evaluations.
- **Stopped at Gate D2.** Nothing is running. SD04 is not authorized.

**Evidence category:** formal historical research, development window 2016-01-04 → 2024-12-31; **conditional,
discovery-informed chronological evidence.** No validation or deployment claim. The stop-time summary is at commit `dcc5e16e`.

## Owner decision implemented

- **The owner's words:** "I’ll go with your recommendations", which approves **P1 only** (AMENDMENTS AM1).
- **What P1 means:**
  - 6 broad replicates per cell, at most 2 rounds, L = 3;
  - hard ceilings 40 h / 220 M, pilot included;
  - planning bound 165 M and 32.1 h.
- **Reserve:** the actual worst-case reserve was 7.88 h (19.7 %), not 25 %.
- **Records:** the original protocol and every earlier sealed record are byte-identical. The code amendment A1 was
  sealed through the guarded runner. The new sizing record `sizing-AM1.json` sits beside the unchanged original STOP record.

## Execution

- **Jobs:** 81 official GPU jobs (pilot 4, symbol 44, slice 33), all complete. 0 failed, retried or cancelled. One job
  ran at a time, inside `msd1.slice`.
- **Integrity:** 458/458 seals verify. All 33 slice CPU replays are identical to the GPU detail hashes. Each cutoff's
  selection was committed before its slice door opened.
- **Data:** no read beyond 2024-12-31 (`DATA_BOUNDARY_AUDIT.md`).
- **Budget:** reprojected at every fold boundary (worst case 28.7 → 24.2 → 19.1 h). Throughput was ≈ 2.2× the pilot
  projection.
- **Replicate rounds:** fired for 11 symbol-cutoffs. No name abstained anywhere.
- **Disclosures** (AMENDMENTS AM2):
  - `chains` and `fold C24` ran in one fail-fast unit;
  - a 19-hour idle gap after the C23 chain, while no session was watching;
  - two report-only errata, E1 (slice occupancy is the flat share) and E2 (`analyze.ts` cap-exit count), corrected in
    reporting. No sealed value changed.

## Results (`RANKINGS.md`, `REPORT.md`)

| # | Symbol | Robust-net rank (C24 R) | Nominal net (C24 centre) | Chronological rank | Fold-leader chain (2020–2024) | Risk-qualified ($35k) | SD02 |
|---|---|---|---|---|---|---|---|
| 1 | DE | 1 ($180,071) | $187,294 | 1 | **supported, three-cap** (+$64,330; DD $34,241) | fails | 1 |
| 2 | XBI | 2 ($173,069) | $181,870 | 8 | no (−$21,523) | 1 | 52 |
| 3 | GDX | 3 ($172,055) | $180,059 | 5 | no (+$29,042; DD $64,702) | 2 | 5 |
| 4 | XME | 4 ($169,815) | $173,153 | 3 | no (+$60,174; DD $46,552) | 3 | 15 |
| 5 | SLV | 5 ($148,472) | $169,339 | 6 | no (+$76; DD $59,527) | 4 | 22 |
| 6 | KBE | 6 ($139,707) | $155,164 | 4 | no (+$46,007; DD $53,431) | 5 | 29 |
| 7 | ITB | 7 ($133,684) | $155,072 | 10 | no (−$26,366) | fails | 60 |
| 8 | IBB | 8 ($105,341) | $122,092 | 7 | no (−$684) | 6 | 8 |
| 9 | XLB | 9 ($97,781) | $102,345 | 11 | no (−$31,916) | 7 | 11 |
| 10 | EWA | 10 ($81,610) | $85,091 | 2 | **supported, three-cap** but marginal (+$116; DD $20,623) | 8 | 10 |
| 11 | XLV | 11 ($59,674) | $61,221 | 9 | no (−$25,110) | 9 | 23 |

**Training banks:**

- Every name has a qualified C24 bank of 4–5 distinct members, including a plain-D1 member.
- The hold cap carries most of the risk control: with the cap OFF, 7 of 10 capped leaders fail qualification. The fixed
  emergency matters only for XME.
- The training profits lean on the 2020 crash and rebound.

**Chronology** (the causal fold chain; never attributed to a C24 phenotype):

- **Strict support:** only DE and EWA, and EWA's is marginal.
- **2020–21:** the leaders were mostly profitable (7/11) but breached the risk caps: marked DD up to $53k, principal loss
  up to $43k.
- **2022–23:** mostly losing (7/11), through giveback of 2020–21 positions carried over the boundary and through new
  lots losing in the decline.
- **2024:** mostly idle.

**Benchmark:** no single-security C24 leader reaches half of N/original's or N/emergency's $388,031.02 development net
(the best is DE at 48 %). Only four leaders have a marked DD below the references' $19,459.83. Those are multi-book
informed references, not validation.

**SD02 correspondence:** the discovery screen predicted training rank poorly (ρ = 0.16) and chronology moderately (ρ = 0.52).

## Gate D2 (`NEXT.md`)

- **Eligible:** all 11 names; bank sizes DE 4, GDX 5, IBB 5, XME 4, XLB 5, EWA 5, SLV 5, XLV 5, KBE 4, XBI 4, ITB 5.
- **Counts:** 1,023 security subsets (11 singles). **1,148,099 frozen-phenotype configurations** (Σ_S Π b_i), against
  143,979 if every bank had three. Over the strictly supported names only: 29.
- **Recommendation:**
  - screen all 11 names, with strata (A: DE, EWA protected; B; C flagged) and a protected plain-D1 stratum, plus
    rescue and control samples;
  - start with a full nominal census on all four doors;
  - measured-cost estimate ≈ 14.6 M evaluations, ≈ 4.4–8.8 GPU-job hours, ≈ 6–13 h wall time, ≈ 3 GB compressed storage.
- **Decisions G1–G6** are for the owner. The 24–48 h indicative figure is not authorization for SD04.

## Delivery

See `../RESEARCH_RECOVERY.md` (top screen) for the final commit, the push verification and the handoff ZIP
(`bundle/multi-security-d1-pool-sd03-continuation-p1-handoff.zip`). The stop-time ZIP
`bundle/multi-security-d1-pool-sd03-handoff.zip` is preserved unchanged.
