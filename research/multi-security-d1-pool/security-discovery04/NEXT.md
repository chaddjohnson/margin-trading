# MSD1-SD04 — next: owner review at Gate D3 (SD05 candidate proposals; A05 / A06 budget alternatives)

> **Status:** SD04 is **complete** (REPORT.md). Nothing below is authorized or started: no SD05, A05, A06, validation,
> deployment, new GPU capability, new security or feature. All 11 securities stay potentially eligible. Every figure is
> in-sample, discovery-informed development evidence (2016-01-04 → 2024-12-31), not validation.
>
> The earlier option documents are preserved: `stop-original/NEXT.md`, `continuation-o1/NEXT.md`,
> `continuation-am4/NEXT.md`.

## 1. What SD04 implies for the next step

- **Shared-capital D1 pools look strong in-sample but weak causally.**
  - In-sample, the C24 robust-profit pool `DE+GDX+IBB+XME+KBE` reaches R $466,763 with a centre of $496,701 / $31,344.
  - Causally, only 8 small subsets have strict chain support. Most pools selected before 2020 and 2022 breached the $40k
    drawdown cap in the following slice (REPORT §6).
  - A05 should therefore treat chronology as the primary filter and robust profit as secondary.
- **Composition evidence.**
  - GDX, DE, XME and KBE dominate the in-sample leaders.
  - DE, SLV, XLB, IBB, KBE and EWA dominate the strict and legacy chains.
  - All-plain pools rarely qualify after C19 (1 of 109 tested at C24).
- **The nominal top misses qualifiable pools.** The rescue sample qualifies at 0.44–0.81 of the nominal top's rate, so
  A05 should keep from-scratch arms that are not seeded from SD03 banks or SD04 leaders.
- **Throughput is better than modelled.** The SD04 campaign used 23.2 GPU-job hours against a 40.4 h expected forecast
  (evaluation drift 0.54), so A05 budgets below are given as a range.

## 2. SD05 candidate selection: proposed composition shortlists (proposals only)

Every row cites its SD04 evidence. The overall number is in RANKINGS.md, and C24 is the final development selection.

**Recommended: Shortlist B, balanced, 40 compositions**

| Size | Compositions | Why |
|---:|---|---|
| 1 (11) | DE, GDX, IBB, XME, XLB, EWA, SLV, XLV, KBE, XBI, ITB | all singles kept (brief); DE and EWA have strict chains; the others are SD03's standalone leaders |
| 2 (12) | DE+SLV, DE+XLB, DE+XBI, IBB+KBE, EWA+SLV | strict chains |
| | DE+GDX, XME+XBI, GDX+ITB, GDX+XME, GDX+KBE | C24 robust top 5 of size 2; GDX+XME also the highest net per held session ($655) |
| | IBB+XLV, IBB+EWA | legacy-only chains; IBB+XLV is strict from a flat start |
| 3 (8) | DE+XLB+SLV | strict chain |
| | GDX+KBE+ITB | best legacy-only chain, $90,223 |
| | DE+GDX+KBE, DE+GDX+XME, DE+GDX+IBB, GDX+XME+ITB | C24 robust top of size 3 |
| | GDX+XME+SLV | the C24 lower-drawdown role |
| | GDX+IBB+XME | productivity, $544 per held session |
| 4 (6) | DE+GDX+XME+KBE, DE+GDX+IBB+XME, DE+GDX+IBB+KBE, GDX+XME+KBE+ITB | C24 robust top of size 4 |
| | GDX+EWA+SLV+ITB | legacy-only chain |
| | DE+GDX+KBE+ITB | a C24 rescue qualifier |
| 5 (3) | DE+GDX+IBB+XME+KBE | robust-profit and balanced roles |
| | DE+GDX+IBB+XME+XLV | actual-profit role |
| | GDX+EWA+SLV+KBE+ITB | legacy-only chain, $86,820, overall #89 |

**Alternatives:**

| Shortlist | Compositions | Content | Trade-off |
|---|---:|---|---|
| **A — chronology-first** | 24 | 11 singles; the 6 strict subsets of size 2–3; the 4 best legacy-only chains (GDX+KBE+ITB, GDX+EWA+SLV+KBE+ITB, DE+XLB+EWA+SLV+XLV, GDX+EWA+SLV+ITB); the 3 C24 role subsets (DE+GDX+IBB+XME+KBE, DE+GDX+IBB+XME+XLV, GDX+XME+SLV) | cheapest; leans on the conditional chain evidence; few large pools |
| **B — balanced (recommended)** | 40 | the table above | covers every size, role, chain label and a rescue case |
| **C — broad** | 60 | B, plus the rest of the C24 robust top 20 not yet listed, the top 5 rescue and top 5 control qualifiers, 3 Q6 near-misses (`DE+GDX+XME+EWA+KBE`, `DE+GDX+XME+XLV+KBE`, `DE+GDX+IBB+XME+SLV`) and one median representative per size | widest false-negative protection; about 1.5 × B's cost |

The brief asks for weaker and representative pools for from-scratch search. They are in RANKINGS.md (all 1,023 numbered)
and in the export list (`analysis/exports.json`: role holders, top 20, top 5 per size, strata, Pareto, chronology
leaders, rescue/control/plain, near-misses, median representatives).

## 3. A05 design (as the brief requires; unchanged by SD04)

- **Search.**
  - Causal per-cutoff joint search: C19, C21, C23 and C24, each frozen before the next slice.
  - Every canonical core D1 gene independently searchable per book.
  - Unconditional hold cap searchable; emergency ON/OFF with the fixed numeric policy AND 975/1/100; **cooldown OFF**.
- **Arms per composition and cutoff.**
  - **seeded**, from the SD03 banks and SD04 selections;
  - **from-scratch**, not constrained to SD03 banks;
  - **protected plain-D1**: family A, no gate, cap OFF, emergency OFF; protected, never a risk exemption.
- **Qualification.**
  - Independent confirmation (Q1–Q6 style; confirmation never ranks).
  - Fixed-composition chains with strict three-cap support as the primary chronological criterion.
- **Limits.** 1–5 securities; `re-40-25-25@1.0.0`; no new feature, no post-cap cooldown, no COPX or technology-heavy
  candidates, no A04E.

## 4. Throughput measured in SD04 (official GPU, RTX 5090; 5-symbol superset doors)

| Mode (per evaluation) | D19 | D21 | D23 | D24 |
|---|---:|---:|---:|---:|
| P1 joint-neighbourhood draws (batched, mixed 1–5 books) | 0.66 ms | 0.86 ms | 0.98 ms | 1.08 ms |
| P2 (detail, centre, stresses, confirmation) | 1.53 ms | 2.07 ms | 2.31 ms | 2.45 ms |
| Census (nominal) | 0.75 ms | 1.19 ms | 1.30 ms | 1.38 ms |
| Pilot draw mode, 5 books, small calls (conservative) | 1.77 ms | 2.08 ms | 2.39 ms | 2.55 ms |
| Per-job overhead (gate, session, door) | 6.6 s | 10.4 s | 14.2 s | 15.6 s |

## 5. A05A budget alternatives (preliminary search; proposals only)

**Assumptions:**

- 4 cutoffs × 3 arms; one job per composition, cutoff and arm, with E evaluations each.
- Confirmation of the top 10 centres per composition and cutoff at 394 requested each; 29 requested gate charge per job;
  +1 %.
- The GPU-hour range runs from the batched rate (SD04 measured) to the small-call rate (pilot draw mode, 5 books).
- A real A05 protocol sizes from its own pilot.

| Option | Compositions | E per job | Jobs | Requested | GPU-job hours |
|---|---:|---:|---:|---:|---:|
| A05A-S (shortlist A) | 24 | 25,000 | 288 | 7.7 M | 3.0 – 5.9 |
| A05A-S | 24 | 50,000 | 288 | 14.9 M | 4.8 – 10.4 |
| A05A-S | 24 | 100,000 | 288 | 29.5 M | 8.4 – 19.2 |
| **A05A-M (shortlist B, recommended)** | 40 | 25,000 | 480 | 12.8 M | 5.0 – 9.9 |
| **A05A-M (recommended size)** | 40 | **50,000** | 480 | **24.9 M** | **8.0 – 17.3** |
| A05A-M | 40 | 100,000 | 480 | 49.1 M | 14.0 – 32.1 |
| A05A-L (shortlist C) | 60 | 25,000 | 720 | 19.2 M | 7.4 – 14.8 |
| A05A-L | 60 | 50,000 | 720 | 37.3 M | 12.0 – 25.9 |
| A05A-L | 60 | 100,000 | 720 | 73.7 M | 21.0 – 48.1 |

**Recommendation (for the owner's decision):** A05A-M at 50,000 evaluations per job.

- **Budget:** about 25 M requested and 8–17 GPU-job hours. Proposed ceilings: 30 M requested and 20 GPU-job hours, with
  a pilot-based sizing gate before the campaign.
- **Pre-registered stop:** the study stops if the sizing exceeds the ceilings.
- **Staging:** A05B–D follow only for compositions whose causal per-cutoff chains improve.

## 6. A06 budget alternatives (extensive finalist search; only if A05 improves the chronological evidence)

**Assumptions:** 2 arms (seeded, from-scratch); top 20 confirmed per composition and cutoff; same rates.

| Option | Finalists | E per job | Jobs | Requested | GPU-job hours |
|---|---:|---:|---:|---:|---:|
| A06-S | 6 | 250,000 | 48 | 12.3 M | 3.3 – 7.8 |
| A06-S | 6 | 500,000 | 48 | 24.4 M | 6.3 – 15.2 |
| A06-S | 6 | 1,000,000 | 48 | 48.7 M | 12.3 – 30.0 |
| A06-M | 10 | 250,000 | 80 | 20.5 M | 5.5 – 13.0 |
| A06-M | 10 | 500,000 | 80 | 40.7 M | 10.5 – 25.4 |
| A06-M | 10 | 1,000,000 | 80 | 81.1 M | 20.5 – 50.0 |

Options above 40 M requested would exceed the ceiling used in SD04. They need an explicit owner decision on a new budget.

## 7. Owner decisions requested at Gate D3

1. **Accept SD04 as complete**, with its stated limitations: no validation, the chronology is conditional, and the
   disclosed incidents (REPORT §12).
2. **Choose the SD05 candidate shortlist:** A, B (recommended) or C, or another.
3. **Decide whether to authorize A05A** and at which budget option. Recommended: A05A-M at 50,000 per job, ceilings
   30 M / 20 h, a pilot and sizing gate first.
4. Whether the A05 chronology criterion should stay `re-40-25-25@1.0.0` strict three-cap support, or add the report-only
   $35k flag as a secondary role filter. **Recommendation:** keep it unchanged.

## 8. Not authorized (unchanged)

- SD05, A05, A06, A07–A12;
- validation (the former validation window stays closed and the former holdout is never relabelled independent);
- deployment;
- a new GPU capability or acceptance phase;
- new securities or features;
- COPX, technology-heavy candidates or A04E;
- post-cap cooldown;
- more than five or fewer than one security per configuration.
