# MSD1 A05A preparation — SD04 continuous-risk reconstruction and reconciliation

Authority: owner authorization of 2026-12-18 §3 ("Resolve the claim that SD04 paths are unavailable … independently
reconstruct … Escalate substantive discrepancies"). Evidence category: formal historical research records, read only
(sealed SD04/SD05 development records; no replay, no market data, no strategy code, no evaluation).

Tool: `tools/multi-security-d1-pool/a05a/risk_reconstruct.py` (sha256 recorded in the result's `scriptSha256`).
Self-test: 14 fixtures PASS (`../evidence/risk/risk-reconstruct.selftest.json`): peak carry across a boundary, switch
charge counted once, the A04D phantom drawdown for a carried profitable lot, the gap-aware variant without it, a
positive gap at the boundary point, gap recovery from a sealed reset value (g = 3, −4, 0), JavaScript rounding
(r2(0.125) = 0.13, r2(−0.125) = −0.12, r2(1.005) = 1.00), and a case where the continuous DD (120) differs from
the maximum of the slice values (80).
Run: 2026-12-18T18:06:22Z → 18:08:09Z, transient scope `mtca05aprep-risk-*` in `mtca05aprep.slice` (MemoryHigh 3G,
MemoryMax 4G, MemorySwapMax 0, nice 10, idle I/O); one record file in memory at a time.
Outputs: `../evidence/risk/continuous-risk-reconstruction.{json,csv}`, `c24-nominal-exceedances.json`.

## 1. Inputs verified before use

- 1,390 SD04 files hashed against `security-discovery04/CHECKSUMS.sha256` before parsing (chains, the three replay
  summaries, 1,386 per-door replay records): all match. `chains.json.gz` sha256 `4da7e75b…`.
- SD05 `continuous-risk-exposure.json` sha256 `04a2f18a…` (comparison only).

## 2. "Paths unavailable" — resolved

| Fold | Replay files | Legacy subjects | with `path` + `end` | Flat-start subjects | with `path` |
|---|---:|---:|---:|---:|---:|
| C19 | 462 | 854 | 854 | 854 | 0 |
| C21 | 462 | 370 | 370 | 370 | 0 |
| C23 | 462 | 485 | 485 | 485 | 0 |

- **Legacy slice paths are retained for every legacy subject (1,709 / 1,709).** SD04 `replay.ts` `replaySubject`
  stores `path` and `end` for the legacy run only (`...(p ? { path, end } : {})`; the flat run is called with `null`).
- **Flat-start paths were never retained (0 / 1,709).** Flat-start continuous DD is therefore not reconstructable after
  C19 (through C19 it equals the C19 reset value: zero offset, zero gap); only bounds exist afterwards.
- SD05's statement that SD04 paths were not retained is a documentation error, not missing data: SD05 `risk.py`
  read only `chronology/chains.json.gz` (whose `continuousBankedDdLiq` SD04 had computed from these paths) and
  `C24-tested.json.gz`. SD05's continuous classification is reproduced exactly (§3). No scientific SD05 result changes.
- Not stored anywhere: path timestamps (the continuous peak and trough cannot be dated), marked-basis path values,
  the boundary gap g itself, and full lot state at the boundary (only `figures.carried` lists carried lots).

## 3. Independent reconstruction (204 complete chains)

| Check | Result |
|---|---|
| Complete chains (status strict / legacy / unsupported; three folds; no abstention or block) | 204 of 1,023 |
| A04D rule recomputed from the paths vs sealed `continuousBankedDdLiq` | **204 / 204 equal to the cent** |
| Duplicate (subset, id) path records in a fold | 0 (each counted once) |
| Per-slice reset banked DD recomputed with the recovered gap vs sealed `figures.bankedDdLiq` | 575 / 575 equal; 37 slices bound-only (sealed reset 0) |
| Strict three-cap chains | 8: DE, DE+SLV, DE+XBI, DE+XLB, DE+XLB+SLV, EWA, EWA+SLV, IBB+KBE |
| Strict chains with continuous banked DD (A04D) ≤ $25,000, i.e. all three caps continuously | **2: EWA ($19,647.11), IBB+KBE ($22,559.31)** |
| DE+XBI continuous banked DD (A04D) | **$54,510.86** (through C19 $41,692.24; reached in C21) |
| Chains with A04D continuous ≤ $25,000 through C19 / through C21 | 26 / 2 |

All of SD05's reported figures (eight strict, two continuous passes, DE+XBI ≈ $54,510.86) are reproduced. The
continuous value is never inferred from slice maxima: it is recomputed point by point (self-test fixture 7 shows why
the maximum of slice values is not a valid shortcut).

## 4. Substantive discrepancy — escalated (owner decision D-R1)

**The A04D continuous rule ignores the boundary gap g** (g = realized − liquidation level of the adopted
configuration at the boundary point; `replay_core.ts` `slicePathFrom` returns it, `continuousBankedDd` never uses
it, while the per-slice reset rule `bankedDdResetOf` does). Each slice path is relative to its boundary point, so a
lot carried profitably into a slice (unrealized gain G = −g in the liquidation level but not yet in the realized
level) raises the realized level by its whole net when it closes, and the rule counts the pre-boundary gain G as a
drawdown of the banked peak. The reset rule, applied to the same path with its gap, does not.

| Chain (strict) | Sealed / A04D | Gap-aware (illustrative) | Boundary gaps C19 / C21 / C23 |
|---|---:|---:|---|
| DE | 30,013.14 | 27,457.82 (bound) | −2,555.32 / 0 / 0 |
| DE+SLV | 25,854.58 | **23,299.26** (bound) | −2,555.32 / −2,043.33 / 0 |
| DE+XBI | 54,510.86 | **32,124.03** (exact) | −22,386.83 / 0 / 0 |
| DE+XLB | 28,010.38 | 25,455.06 (bound) | −2,555.32 / 0 / 0 |
| DE+XLB+SLV | 31,350.09 | 28,794.77 (bound) | −2,555.32 / −2,043.33 / 0 |
| EWA | 19,647.11 | 19,647.11 (exact) | 0 / 0 / 0 |
| EWA+SLV | 25,637.51 | 25,637.51 (bound) | 0 / −2,043.33 / 0 |
| IBB+KBE | 22,559.31 | 22,559.31 (bound) | 0 / −446.77 / 0 |

- The gap-aware variant changes 116 of the 204 complete chains. Under it, DE+SLV would also pass all three caps
  continuously (3 instead of 2). "Bound" means at least one slice's gap is recovered only as an upper bound (sealed
  reset value 0); a larger gap can only raise the gap-aware value, so a bound value is an upper bound of it.
- **What does not change:** every sealed SD04/SD05 record and label; strict three-cap support (it uses the reset rule,
  which includes the gap); the frozen 60; G4 (strict chronology primary, continuous supplementary).
- **Decision requested (D-R1):** which continuous definition A05A reports as its supplementary continuous banked DD.
  Proposal (no retroactive change): report both, labelled — "A04D rule (sealed SD04/SD05 definition)" and
  "gap-consistent continuous banked DD" — computed in A05A from complete pooled replays that retain the gap, path
  timestamps and boundary lot state for the legacy and the flat-start chains. The gap-aware column above is an
  illustration from incomplete inputs, never a sealed figure, and gates nothing.
- Smallest recovery if the owner wants exact gap-consistent values for SD04's chains: a CPU diagnostic replay of the
  612 legacy slice subjects of the 204 chains with gap and timestamps retained (SD04 measured ≈ 3 engine runs per
  subject); not authorized here, costed in `../pilot/` only as an option.

## 5. Other reconciliations

- **22 nominal C24 exceedances** (`../evidence/risk/c24-nominal-exceedances.json`): from sealed SD05
  `results/tables/sixty.csv` (sha256 `004c2b34…`), 22 of the 60 selected C24 centres have a nominal centre net above
  N/original = N/emergency ($388,031, SD05 REPORT §9): slots B 12, G1 5, G3 3, G4 2; sizes 3/4/5 = 4/6/12; chain
  status legacy 2, incomplete 15, unsupported 5 — **none has strict support**. Five of the 60 have no C24 centre
  (abstentions). They are in-sample selections from ≈1.15 M configurations of the same window: no claim that any pool
  beats N; they seed nothing earlier than C24 and are never promoted (A05A protocol §6).
- **The review's six retrospective alternatives:** the review that lists them is not in the repository or this
  conversation's uploads, so they cannot be identified here. SD05's own record of excluded alternatives is
  `security-discovery05/results/tables/alternatives.csv` (40 rows: the five nearest excluded alternatives per group
  and source). Pending the owner's list (NEXT.md, decision table); nothing is promoted or used as a seed meanwhile.
