# MSD1-SD05 — report: evidence-only freeze of 60 D1 pool compositions

Brief `brief/BRIEF.md` (owner authorization 17 Dec 2026), protocol 1.0.0 (`PROTOCOL.md`), rules 1.0.0 (`RULES.json`),
standard 5.0.0 adopted for a diagnostic, non-official CPU scope (`STANDARD_ADOPTION.json`). Numbered tables
T1–T12 are in `TABLES.md`; machine-readable results are in `results/`. All dollar figures are report-only
development-window figures:

- C24: 2016-01-04 → 2024-12-31.
- Chronology: test slices C19 (2020–21), C21 (2022–23) and C23 (2024).

## 1. Question, scope and evidence class

The question is which 60 distinct security sets merit later joint optimization (A05A). The answer is a membership
list, not phenotypes. A protected exploration slot is a research opportunity, never a qualification.

- **Evidence.** Nine pinned SD04 records, each verified against SD04's sealed `CHECKSUMS.sha256` before use
  (`PROTOCOL.md` §3).
  - The independent verifier additionally reads the 988 raw C24 round records.
  - No market data, replay, evaluation, GPU job or new cutoff was used. Nothing after 2024-12-31 was read.
- **Retrospective design.** The rules were written after reading SD04's final REPORT, RANKINGS and NEXT, so they are
  evidence-informed and retrospective.
  - The 20 additions were computed only after `PROTOCOL.md` (sha256 `da42126f…`) and `RULES.json` (`c7c11630…`) were
    frozen and committed (`e9d82184`).
  - No rule, ranking or quota was changed after that.
  - `AMENDMENTS.md` records no amendment to the selection rules.
- **Conditional chronology.** The 60 were informed by the full SD04 development results and the SD01–SD03 discovery
  history. Their chronology is conditional on that retrospective selection.

## 2. Reconciliation (T1)

Every check passed before selection:

- **R1 identity.** 1,023 subsets (11 / 55 / 165 / 330 / 462), each once under its canonical name in every input that
  lists subsets. There are no aliases, duplicates or unknown tickers.
- **R2 C24.** 606 selections and 417 abstentions, with identical selected-centre keys in `rankings.json` and the raw
  selection file.
- **R3 chains.** Legacy classes 8 strict / 12 legacy-only / 184 unsupported / 819 incomplete / 0 blocked; 204
  complete chains.
  - RANKINGS labels the 12 + 184 complete non-strict chains together as "unsupported" (196).
  - Its 775 incomplete + 44 nominal-only make up the 819 incomplete.
  - These are labels of one partition, not discrepancies.
- **R4 Shortlist B.** 40 distinct names parsed from SD04 NEXT §2 (11 / 12 / 8 / 6 / 3), containing all 8 strict
  chains.
- Missing data are never read as zero return, and an abstention is never read as a proven failure of joint
  optimization.

## 3. Shortlist B retained (SD05-01 … SD05-40)

B is kept in full, in SD04 NEXT §2 order (T2). Its source table was reconstructed and verified: sizes, canonical
names and the strict chains. Membership is frozen. No old feature setting, cutoff rank or phenotype becomes an A05
parameter.

What B covers:

- 39 of 40 have a C24 selection. GDX+EWA+SLV+ITB is a C24 abstention retained for its legacy chain.
- 30 have complete chains, 8 strict and 13 legacy-supported.
- C24 R ranges from $59,522 (XLV) to $466,763 (DE+GDX+IBB+XME+KBE).

## 4. The 20 additions (T3–T5)

Candidate pool P = the 983 subsets outside B. Groups are processed G1 → G5 under the feasibility guard (`PROTOCOL.md`
§5); every log is in `results/SD05_FREEZE.json` `logs` and `results/tables/group-log.csv`.

| Group | Eligible in P | Quota | Overlaps | Deferred for coverage | Shortfall |
|---|---|---:|---|---|---|
| G1 omitted leaders (robust or nominal top 20) | 22 | 5 | none | none | none |
| G2 profitable chronological near-misses | 115 | 5 | none | none | none |
| G3 legacy-supported or incomplete, promising | 445 | 3 | 3 (taken by G1) | none | none |
| G4 rescue (S6) / control (S7) probes | 86 (44 / 42) | 4 (2 + 2) | none | none | none |
| G5 weaker representatives (median per stratum) | W1 606, W2 373, W3 44 | 3 | none | none | none |

- **G1 (SD05-41 … 45).** Every leader is a five-security DE/GDX/XME/KBE-centred pool and all five are labelled
  neighbourhood-supported (robust position ≤ 20; T4). Qualification and risk are shown separately:
  - C24 qualified; R $412,507–$443,279.
  - Centre − R $29,965–$70,365, the largest for DE+GDX+IBB+XME+SLV.
  - 10–28 qualified of 48–103 tested centres.
  - P90 marked DD $34,874–$36,593.
  - Chains: four incomplete (an abstention at C19 or C21) and one unsupported (DE+GDX+XME+XLV+KBE, chained marked DD
    $61,212).
  - DE+GDX+IBB+XME+ITB is the nominal leader (best census $552,305). Its robust position 16 and its centre − R gap
    of $42,488 show a strong neighbourhood rather than an exceptional single centre.
- **G2 (SD05-46 … 50).** Profitable complete legacy chains failing at least one cap, ordered by the smallest worst
  excess. Excesses are measured in dollars on the legacy (continuing) basis.
  - Four are repairable single-cap near-misses with worst excess $1,217–$6,021, all on the C19 banked DD
    (liq., slice reset) except DE+SLV+XBI (C19 and C21).
  - DE+XLV+XBI exceeds three caps (worst $5,178, total $10,836) but has the largest chained net ($84,789).
  - None is promoted to passing. Two (XLB+EWA+SLV+XLV, DE+SLV+XBI) have no C24 selection: a C24 abstention, not a
    proven failure.
- **G3 (SD05-51 … 53).** The G3 order (overall rank) first met three sets already taken by G1 (overlaps logged). The
  next three are incomplete chains with qualified C24 selections at overall ranks 9, 10 and 12. T3 states their parts
  exactly:
  - DE+GDX+XME+EWA+KBE: C19 +$90,254, but its C19 slice caps fail; C21 and C23 abstained.
  - DE+GDX+XME+XLB+KBE: C19 and C21 positive with failed slice caps; C23 abstained.
  - DE+GDX+IBB+XLV+KBE: slice caps pass at C19 and C23 (C23 −$8,107); C21 abstained.
  - The independent reason for a joint fit is a strong, qualified C24 neighbourhood whose chronology is missing
    rather than failed.
- **G4 (SD05-54 … 57).** Actual S6/S7 probe provenance, two per source, ordered by the probe's position in the C24
  robust order:
  - Rescue: DE+IBB+SLV+XBI+ITB (#356) and DE+GDX+IBB+SLV+ITB (#409).
  - Control: DE+GDX+IBB+SLV+KBE (#345) and DE+GDX+XME+SLV (#352).
  - What ordinary nominal filtering missed: these probes qualify although they come from rescue or control strata.
  - The probe's own R differs from the subset's selected centre where the selection is another centre. Example:
    DE+GDX+IBB+SLV+KBE probe R $351,192 vs selected centre R $425,951.
- **G5 (SD05-58 … 60).** One lower-median representative per stratum, by overall rank. The target was eligible in
  every stratum, so no nearest substitute was needed:
  - W1 C24-selected: GDX+IBB+EWA+SLV+XBI.
  - W2 C24 abstention selected earlier: DE+XME+EWA+KBE+XBI.
  - W3 never selected: DE+IBB+EWA+SLV+KBE, which has no chain part at all.
  - These are contrasts for from-scratch search, not winners.

The five nearest excluded alternatives of every group and source are in T5 and `results/tables/alternatives.csv`.
The registry (`results/registry.json`, CSV `results/tables/registry.csv`) gives every one of the 1,023 subsets its
eligibility, positions, disposition and exclusion reason.

## 5. Audit examples (T6)

| Example | Disposition | Reason |
|---|---|---|
| DE+GDX+XME+SLV+KBE | selected, G1 (SD05-42) | robust position 2 |
| DE+GDX+XME+XLV+KBE | selected, G1 (SD05-43) | robust 3 |
| DE+GDX+XME+KBE+ITB | selected, G1 (SD05-44) | robust and nominal 4 |
| DE+GDX+IBB+XME+ITB | selected, G1 (SD05-41) | nominal 1 |
| DE+GDX+XME+KBE+XBI | not selected | eligible G1 (position 6, the first G1 alternative), G2 (50), G5/W1; every group filled with better-ordered candidates |
| GDX+XME+SLV+KBE+XBI | not selected | eligible G2 (position 14), G5/W1 |
| GDX+XME+SLV+XLV+XBI | not selected | eligible G2 (71), G5/W1 |
| DE+XLB+EWA+SLV+XLV | not selected | eligible G2 (position 6, the first G2 alternative; legacy chain $65,886, marked DD $37,492), G3 (416), G5/W1 |

## 6. Continuous-risk classification (supplementary; T7)

This classification is computed from SD04's sealed chain records with SD04's definitions (`PROTOCOL.md` §7). It never
requalifies a composition.

| Legacy basis, 204 complete chains | Count |
|---|---:|
| continuous marked DD ≤ $40,000 | 22 |
| continuous principal loss ≤ $25,000 | 184 |
| continuous banked DD ≤ $25,000 (no reset at boundaries) | 2 |
| all three caps | **2 of 204** (IBB+KBE, EWA) |
| all three and positive chained net | 2 |
| banked DD above the $35,000 report-only flag | 184 |

- **Previously strict chains that fail.** DE ($30,013), DE+SLV ($25,855), DE+XBI ($54,511), DE+XLB ($28,010),
  DE+XLB+SLV ($31,350) and EWA+SLV ($25,638) each exceed $25,000 of continuous banked DD.
  - Each still passes marked DD and principal loss.
  - The diagnostic DE+XBI = $54,510.86 matches the published ≈ $54,511 within $1.
- **Cumulative values through each slice:**
  - Marked DD and principal loss are exact for every complete chain, on both bases (the same formulas truncated; the
    full-chain values equal the sealed ones).
  - Banked DD through C19 and C21 is **unavailable**, because SD04 did not retain the slice paths.
  - Flat-start continuous banked DD is **unavailable**, because SD04 did not compute it.
  - None of these is inferred from per-slice maxima. Flat-start marked DD and principal loss pass both caps for 30
    chains.
- **Among the 60.** 38 sets have complete chains. Only EWA and IBB+KBE pass all three continuous caps. The additions
  contribute 8 complete chains, none passing.

## 7. Evidence kept distinct; activity, stability and reliance (T9, T10)

- **Measures.** Nominal census net, selected-centre net, neighbourhood R and forward-slice nets are reported in
  separate columns.
  - R = ½ P50 + ½ P10 of 2 × 128 selection draws.
  - Confirmation P10 / P50 / P90 (384 draws) decides qualification and never ranks.
  - Example: DE+XBI nominal $284,878, centre $282,563, R $230,835, confirmation P10 $211,174, slices
    +$42,926 / +$9,686 / +$11,596.
- **Activity (T10).**
  - Many B singles and pairs book few lots: 18 of the 55 selected centres have fewer than 20 lots ("low n"), and XLV
    has 4.
  - Occupancy rises with pool size. Median occupancy is 23.1 % for singles, 30.6 % for pairs, 32.4 % for triples,
    50.0 % for four-security pools and 54.6 % for five-security pools (range 32.6–62.6 %).
  - Net per held session is lowest for singles (median $298) and similar from triples up (medians $380–$405).
  - The 10 bps/side stress net is positive for every selected centre (SD04's Q5 gate).
- **Parameter stability.** Centre − R and the qualified share of tested centres are the neighbourhood evidence:
  - DE+GDX+IBB+XME+KBE: 55 of 121 tested centres qualified, centre − R $29,938.
  - Several singles had only one tested centre, so their stability is untested rather than demonstrated.
- **Over-reliance.** 27 of the 55 selected centres book ≥ 50 % of their net in one book (every single by
  construction), and 9 in one exit year (e.g. DE 2021 68.1 %, ITB 2020 68.7 %). None of the 20 additions has a
  year flag.
- **Correlation.** Correlated pools are not independent tests (§8).

## 8. Exposure: B versus the 20 additions (T8)

| | B (40) | Additions (20) | All 60 |
|---|---|---|---|
| Sizes 1 / 2 / 3 / 4 / 5 | 11 / 12 / 8 / 6 / 3 | 0 / 0 / 3 / 3 / 14 | 11 / 12 / 11 / 9 / 17 |
| C24 selected | 39 | 16 | 55 |
| Strict chains (Wilson 95 %) | 8 (10.5–34.8 %) | 0 (0.0–16.1 %) | 8 |
| Legacy-supported | 13 | 4 | 17 |
| Complete chains | 30 | 8 | 38 |
| Continuous all-three pass | 2 | 0 | 2 |
| C24 R median | $256,282 | $414,071 | $303,439 |
| Centre net above N | 12 | 10 | 22 |

- **What the additions add:** larger, higher-R pools from the C24 neighbourhood top (G1, G3, G4), five repairable
  chronological near-misses (G2) and three weak contrasts (G5).
- **What they do not add:** chronological support. None is strict, and none of their 8 complete chains passes the
  continuous test.
- **Symbols.** GDX 33 of 60 (55.0 %), DE 31 (51.7 %), XME 21, IBB and KBE 20 each; XLB 6 and XBI 8 are the least
  represented.
- **Overlap.** The most frequent pair is DE+GDX (21). One single-linkage cluster at Jaccard ≥ 0.6 holds 31 sets (16
  from B, 15 additions); a second holds the three G2 XLV/EWA pools.
- These are weaknesses reported as they are. No post-hoc quota was added.

## 9. Comparator (T11)

N/original = N/emergency, nominal, one continuous development run 2016-01-04 → 2024-12-31, same economics: net
$388,031, marked DD $19,460, banked DD $10,336, principal loss $8,093, 32 lots.

- 22 of the 60 selected C24 centres have a nominal net above N's.
- They were selected in-sample from about 1.15 M configurations of the same window, so **no claim** that any pool
  beats N is made.
- Neighbourhood R is not compared with N's nominal figure.

## 10. Verification (detail in `VERIFY.md`)

- **Independent verifier.** Separate code with no shared module reads the raw sealed records (988 files, all matching
  SD04 CHECKSUMS) and passes **59 of 59** checks.
  - It recomputes the census best values, the P2 qualifications, SD04's overall rank and positions.
  - It rebuilds B and the additions under its own feasibility guard, and recomputes the continuous risk.
  - Its reconstruction equals the freeze.
- **Determinism and tests.** Five permuted input orders give identical freeze, registry and risk hashes; 39
  synthetic-fixture tests pass.
- **Reproducibility.** The handoff ZIP encloses the code, the nine pinned SD04 inputs and SD04 CHECKSUMS. The packaging
  stage reran the selection and the risk analysis from a fresh extraction and compared the hashes
  (`bundle/package.json`).

## 11. Operations

- **Preliminary phase (brief §3).** PASS; F1–F3 and R1–R7 corrected and verified. See `preliminary/RESULTS.md`.
- **Campaign.** The supervised campaign `msd1-sd05` runs on the installed watchdog (60 s, snapshot `ad6d5ffc…`), unit
  prefix `mtcsd`, budget caps evaluations 0 / GPU-job seconds 0. Its stages:
  - preflight (with a data-boundary precondition), selection, risk, verification, reports (the prose must quote this
    run's hashes);
  - seal (sidecars, `CHECKSUMS.sha256`, read-only), storage accounting with disk admission (100 GiB reserve / 120 GiB
    warning);
  - commit and push (verified by `ls-remote`, never forced), packaging, then Gate SD05.
  - Every stage is short, atomic and deterministic and uses the safe restart contract (`resume: restart`). Commit and
    packaging detect their own earlier result and never duplicate it.
- **Rehearsal (`rehearsal/`).** Run on synthetic fixtures with real systemd user units, a temporary campaign root, the
  prefix `mtcsdr` and a transient watchdog. Scenarios:
  - R1 ordinary completion and verified downstream delivery;
  - R2 a worker killed after its commit and after its ZIP, recovered without duplicate work;
  - R3 a truncated trailing record rejected as integrity;
  - R4 a completed stage's output altered before the gate, rejected by the gate;
  - R5 storage refusal (blocked, nothing written);
  - in every scenario, zero accounting and strictly increasing progress.
- **Rehearsal findings.**
  - **RF1:** a stage reservation of `gpuJobSeconds: 0` becomes a 1-second `RuntimeMaxSec` (the supervisor's budget
    runtime guard). The production manifest therefore holds no stage reservation. Its zero caps still refuse any
    evaluating job, and the tool was not changed (proposal in NEXT).
  - **RF2:** the rehearsal manifest omitted a flag on its data-boundary precondition, and the precondition's
    production guard correctly refused the rehearsal variable (fixed).
  - Earlier failed rehearsal runs are kept.
- **Delivery record.** Campaign health, the source commit, the ZIP's bytes and SHA-256, and the conversation delivery
  are written after the gate in `bundle/DELIVERY.md` (outside the ZIP; no circular checksum).

## 12. Limitations and disclosures

- The selection is retrospective and evidence-informed, and the chronology is conditional. No validation was done,
  no holdout was opened, and no deployment readiness is claimed.
- The additions are dominated by DE/GDX-heavy five-security pools. G1 and G3 overlap strongly (cluster 1).
- Continuous banked DD is unavailable on the flat basis and through C19 and C21.
- Five of the 60 have no C24 selection: GDX+EWA+SLV+ITB, XLB+EWA+SLV+XLV, DE+SLV+XBI, DE+XME+EWA+KBE+XBI and
  DE+IBB+EWA+SLV+KBE.
- Host-restart recovery is simulated only. Notifications are local only.

## 13. Status

| Item | Status |
|---|---|
| Reconciliation R1–R4; freeze; registry; continuous risk and exposure | verified (independent reconstruction, determinism) |
| Seals, `CHECKSUMS.sha256`, push, ZIP integrity and offline reproduction | verified by the campaign stages (records in `results/`, `bundle/`) |
| Rehearsal R1–R5 | verified on synthetic fixtures with real user units |
| Host-restart recovery | simulated (not authorized) |
| Flat-start and per-slice continuous banked DD | unavailable (not retained by SD04) |
| A05 runner, pilot and sizing | untested (not in scope) |
| Freeze acceptance; RF1 tool follow-up; A05A | pending owner decision (Gate SD05; `NEXT.md`) |

Content hashes:

- freeze `ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7`
- registry `384dacf238279f5d7233f4ab9f311eabe6761e072688806991e8e71da04f41f0`
- continuous risk `0fdc23ccfb32e39fb33960344062019e4526ff3a1ac87ee45478171b5eb3fcbd`

The 20 additions:

- DE+GDX+IBB+XME+ITB, DE+GDX+XME+SLV+KBE, DE+GDX+XME+XLV+KBE, DE+GDX+XME+KBE+ITB, DE+GDX+IBB+XME+SLV,
- IBB+XLB+EWA+XLV, XLB+EWA+SLV+XLV, IBB+EWA+XLV, DE+XLV+XBI, DE+SLV+XBI,
- DE+GDX+XME+EWA+KBE, DE+GDX+XME+XLB+KBE, DE+GDX+IBB+XLV+KBE,
- DE+IBB+SLV+XBI+ITB, DE+GDX+IBB+SLV+ITB, DE+GDX+IBB+SLV+KBE, DE+GDX+XME+SLV,
- GDX+IBB+EWA+SLV+XBI, DE+XME+EWA+KBE+XBI, DE+IBB+EWA+SLV+KBE.
