# MSD1-A05A composition report (pooled primaries and chains)

**Evidence category: FIXTURE (synthetic doors, fixture evaluator). Not research evidence: no trading, performance or benchmark claim follows from any number here.**

Generated from seals alone by `tools/multi-security-d1-pool/a05a/report.py`. Seals: C19 `348a0b859de5…`, C21 `56b7c8e9317f…`, C23 `e9e5e36500ff…`, C24 `6e27ba4ddd23…`.

## C19: composition primaries (§8.3; robust order, confirmation qualifies only)

| Composition | Size | Primary | Arm | Confirmed | Plain in pooled | Qualified | Failed gates | Centre net | Confirm P10 | Confirm P50 | Stresses passed | Worst stress net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SD05-01 | 1 | dp1-0123fc02cef09a09 | seeded | 4 | yes | 4 | — | 13,414.92 | 12,141.98 | 13,414.92 | 8 | 12,379.31 |
| SD05-12 | 2 | ABSTAINED | — | 4 | yes | 0 | Q4×3, Q6×1 | — | — | — | — | — |
| SD05-23 | 2 | dp1-10612cda922e1eeb | seeded | 4 | yes | 2 | Q6×2 | 16,217.39 | 6,307.31 | 16,217.39 | 8 | 14,680.40 |
| SD05-24 | 3 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-32 | 4 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-38 | 5 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |

## C21: composition primaries (§8.3; robust order, confirmation qualifies only)

| Composition | Size | Primary | Arm | Confirmed | Plain in pooled | Qualified | Failed gates | Centre net | Confirm P10 | Confirm P50 | Stresses passed | Worst stress net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SD05-01 | 1 | dp1-150a58dec62a9b8c | seeded | 4 | yes | 3 | Q4×1 | 13,094.90 | 12,969.50 | 13,138.82 | 8 | 12,305.48 |
| SD05-12 | 2 | ABSTAINED | — | 4 | yes | 0 | Q4×3, Q6×1 | — | — | — | — | — |
| SD05-23 | 2 | dp1-5e1d74f32fb45417 | unseeded | 4 | yes | 3 | Q6×1 | 26,377.47 | 15,196.02 | 26,377.47 | 8 | 24,380.21 |
| SD05-24 | 3 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-32 | 4 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-38 | 5 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |

## C23: composition primaries (§8.3; robust order, confirmation qualifies only)

| Composition | Size | Primary | Arm | Confirmed | Plain in pooled | Qualified | Failed gates | Centre net | Confirm P10 | Confirm P50 | Stresses passed | Worst stress net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SD05-01 | 1 | dp1-05065cb12963a3c1 | plain | 4 | yes | 4 | — | 29,473.11 | 18,652.09 | 23,276.63 | 8 | 27,442.97 |
| SD05-12 | 2 | dp1-e22b35847d409916 | seeded | 4 | yes | 3 | Q6×1 | 23,925.95 | 21,468.69 | 23,300.16 | 8 | 23,325.95 |
| SD05-23 | 2 | dp1-90618a21dc26c866 | unseeded | 4 | yes | 4 | — | 17,791.11 | 17,805.21 | 23,159.59 | 8 | 16,995.37 |
| SD05-24 | 3 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-32 | 4 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-38 | 5 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |

## C24: composition primaries (§8.3; robust order, confirmation qualifies only)

| Composition | Size | Primary | Arm | Confirmed | Plain in pooled | Qualified | Failed gates | Centre net | Confirm P10 | Confirm P50 | Stresses passed | Worst stress net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| SD05-01 | 1 | dp1-c073da4bb0280ddc | unseeded | 4 | yes | 4 | — | 36,297.89 | 29,583.98 | 34,751.58 | 8 | 33,955.43 |
| SD05-12 | 2 | dp1-007b2efa85bede6e | seeded | 4 | yes | 2 | Q6×2 | 20,877.41 | 16,535.33 | 20,877.41 | 8 | 19,274.67 |
| SD05-23 | 2 | dp1-4295740e7ce327b6 | unseeded | 4 | yes | 4 | — | 27,965.55 | 22,528.04 | 27,339.71 | 8 | 23,699.80 |
| SD05-24 | 3 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-32 | 4 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |
| SD05-38 | 5 | ABSTAINED | — | 4 | yes | 0 | Q6×4 | — | — | — | — | — |

## Chains C19 → C21 → C23 (§9.1; legacy and flat start kept distinct; never requalified)

| Composition | Basis | Class | Chained net | Chained marked DD | Switch charges | Abstained folds | ≤ $35,000 flag (report-only) |
|---|---|---|---|---|---|---|---|
| SD05-01 | flat | unsupported | 0.00 | 0.00 | 0.00 | 0 | yes |
| SD05-01 | legacy | strict three-cap support | 1,287.53 | 11,417.69 | 200.00 | 0 | yes |
| SD05-12 | flat | incomplete | 0.00 | 0.00 | 0.00 | 2 | no |
| SD05-12 | legacy | incomplete | 2,722.28 | 8,547.46 | 0.00 | 2 | no |
| SD05-23 | flat | strict three-cap support | 19,255.36 | 5,735.36 | 100.00 | 0 | yes |
| SD05-23 | legacy | unsupported | -7,329.86 | 14,616.16 | 200.00 | 0 | yes |
| SD05-24 | flat | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |
| SD05-24 | legacy | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |
| SD05-32 | flat | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |
| SD05-32 | legacy | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |
| SD05-38 | flat | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |
| SD05-38 | legacy | incomplete | 0.00 | 0.00 | 0.00 | 3 | no |

The C24 primary has no forward slice (no later door); none is produced or reported.

## Slice rows (§9.2; CPU detail identity against the sealed GPU row)

| Fold | Composition | Role | Basis | Blocked | Slice net | Marked DD | PL (liq.) | Banked DD (liq.) | Three caps | Gap | Carried lots | Lots | Occupancy | Net per held session |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| C19 | SD05-01 | composition | legacy | — | -2,391.58 | 11,417.69 | 218.29 | 0 | yes | -13,356.32 | 1 | 1 | 1 | -39.86 |
| C19 | SD05-01 | composition | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C19 | SD05-01 | seeded | legacy | — | -2,391.58 | 11,417.69 | 218.29 | 0 | yes | -13,356.32 | 1 | 1 | 1 | -39.86 |
| C19 | SD05-01 | seeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C19 | SD05-01 | unseeded | legacy | — | -2,398.67 | 11,113.74 | 261.12 | 0 | yes | -10,381.26 | 1 | 1 | 1 | -39.98 |
| C19 | SD05-01 | unseeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C19 | SD05-01 | plain | legacy | — | 8,785.96 | 5,484.28 | 78.42 | 78.42 | yes | 0 | 0 | 2 | 0.5500 | 266.24 |
| C19 | SD05-01 | plain | flat | — | 8,785.96 | 5,484.28 | 78.42 | 78.42 | yes | 0 | 0 | 2 | 0.5500 | 266.24 |
| C19 | SD05-23 | composition | legacy | — | -1,841.62 | 14,616.16 | 88.24 | 78.24 | yes | -12,553.27 | 1 | 2 | 0.9667 | -31.75 |
| C19 | SD05-23 | composition | flat | — | 10,494.93 | 5,735.36 | 78.24 | 78.24 | yes | 0 | 0 | 1 | 0.7500 | 233.22 |
| C19 | SD05-23 | seeded | legacy | — | -1,841.62 | 14,616.16 | 88.24 | 78.24 | yes | -12,553.27 | 1 | 2 | 0.9667 | -31.75 |
| C19 | SD05-23 | seeded | flat | — | 10,494.93 | 5,735.36 | 78.24 | 78.24 | yes | 0 | 0 | 1 | 0.7500 | 233.22 |
| C21 | SD05-01 | composition | legacy | — | 9,988.61 | 2,053.70 | 204.91 | 0 | yes | -3,748.62 | 1 | 1 | 1 | 166.48 |
| C21 | SD05-01 | composition | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C21 | SD05-01 | seeded | legacy | — | 9,988.61 | 2,053.70 | 204.91 | 0 | yes | -3,748.62 | 1 | 1 | 1 | 166.48 |
| C21 | SD05-01 | seeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C21 | SD05-01 | plain | legacy | — | 11,592.08 | 2,273.20 | 218.29 | 0 | yes | -10,964.60 | 1 | 1 | 1 | 193.20 |
| C21 | SD05-01 | plain | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C21 | SD05-23 | composition | legacy | — | -1,468.51 | 10,230.45 | 78.24 | 0 | yes | -10,438.73 | 1 | 1 | 1 | -24.48 |
| C21 | SD05-23 | composition | flat | — | 8,860.43 | 1,212.24 | 200.98 | 200.98 | yes | 0 | 0 | 1 | 0.3333 | 443.02 |
| C21 | SD05-23 | seeded | legacy | — | 11,182.23 | 1,236.85 | 223.92 | 223.92 | yes | 0 | 0 | 1 | 0.3833 | 486.18 |
| C21 | SD05-23 | seeded | flat | — | 11,182.23 | 1,236.85 | 223.92 | 223.92 | yes | 0 | 0 | 1 | 0.3833 | 486.18 |
| C21 | SD05-23 | unseeded | legacy | — | -1,468.51 | 10,230.45 | 78.24 | 0 | yes | -10,438.73 | 1 | 1 | 1 | -24.48 |
| C21 | SD05-23 | unseeded | flat | — | 8,860.43 | 1,212.24 | 200.98 | 200.98 | yes | 0 | 0 | 1 | 0.3333 | 443.02 |
| C23 | SD05-01 | composition | legacy | — | -6,109.50 | 8,947.68 | 57.15 | 0 | yes | -15,945.94 | 1 | 1 | 0.4167 | -244.38 |
| C23 | SD05-01 | composition | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-01 | seeded | legacy | — | -6,166.10 | 9,047.46 | 99.95 | 0 | yes | -17,165.83 | 1 | 1 | 0.4167 | -246.64 |
| C23 | SD05-01 | seeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-01 | unseeded | legacy | — | 2,645.56 | 9,651.66 | 309.73 | 0 | yes | -20,734.75 | 1 | 1 | 1 | 44.09 |
| C23 | SD05-01 | unseeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-01 | plain | legacy | — | -6,109.50 | 8,947.68 | 57.15 | 0 | yes | -15,945.94 | 1 | 1 | 0.4167 | -244.38 |
| C23 | SD05-01 | plain | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-12 | composition | legacy | — | 2,722.28 | 8,547.46 | 57.05 | 0 | yes | -16,536.64 | 1 | 1 | 0.7833 | 57.92 |
| C23 | SD05-12 | composition | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-12 | seeded | legacy | — | 2,722.28 | 8,547.46 | 57.05 | 0 | yes | -16,536.64 | 1 | 1 | 0.7833 | 57.92 |
| C23 | SD05-12 | seeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-12 | plain | legacy | — | 2,803.39 | 8,540.46 | 57.08 | 0 | yes | -16,435.26 | 1 | 1 | 1 | 46.72 |
| C23 | SD05-12 | plain | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-23 | composition | legacy | — | -3,819.73 | 5,744.37 | 99.95 | 0 | yes | -8,460.09 | 1 | 1 | 0.0833 | -763.95 |
| C23 | SD05-23 | composition | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-23 | unseeded | legacy | — | -3,819.73 | 5,744.37 | 99.95 | 0 | yes | -8,460.09 | 1 | 1 | 0.0833 | -763.95 |
| C23 | SD05-23 | unseeded | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |
| C23 | SD05-23 | plain | legacy | — | 2,885.66 | 5,996.68 | 99.95 | 0 | yes | -12,125.45 | 1 | 1 | 1 | 48.09 |
| C23 | SD05-23 | plain | flat | — | 0 | 0 | 0 | 0 | yes | 0 | 0 | 0 | 0 | — |

## Continuous risk (§9.3; supplementary, never a gate)

From the segregated option (b) diagnostic (`diagnostics/`; report-only, no feedback to selection).

| Composition | Basis | A04D continuous (sealed rule) | Measure B | Boundaries | Limitations |
|---|---|---|---|---|---|
| SD05-01 | flat | 0.00 | 0.00 | start, close-adopt, close-adopt | — |
| SD05-01 | legacy | 15,945.94 | 10,268.37 | start, close-adopt, close-adopt | C19: adopted carried lot at its boundary mark (gap -13356.32; still open at the slice end); C21: adopted carried lot at its boundary mark (gap -3748.62; still open at the slice end); C23: adopted carried lot at its boundary mark (gap -15945.94; closed in the slice) |
| SD05-12 | flat | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-12 | legacy | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-23 | flat | 250.98 | 200.98 | start, close-adopt, close-adopt | — |
| SD05-23 | legacy | 12,631.52 | 12,355.90 | start, close-adopt, close-adopt | C19: adopted carried lot at its boundary mark (gap -12553.27; closed in the slice); C21: adopted carried lot at its boundary mark (gap -10438.73; still open at the slice end); C23: adopted carried lot at its boundary mark (gap -8460.09; closed in the slice) |
| SD05-24 | flat | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-24 | legacy | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-32 | flat | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-32 | legacy | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-38 | flat | — | — | — | incomplete (an abstained fold): no continuous figure |
| SD05-38 | legacy | — | — | — | incomplete (an abstained fold): no continuous figure |

## Concentration and causal removals (§9.4; report-only)

| Cutoff | Composition | Primary | Centre net | Variant | Variant net | Share of net removed | Lots |
|---|---|---|---|---|---|---|---|
| C19 | SD05-01 | dp1-0123fc02cef09a09 | 13,414.92 | without DE | 0 | 1.0000 | 0 |
| C19 | SD05-01 | dp1-0123fc02cef09a09 | 13,414.92 | top episode 2016-11-18…2017-03-24 blacked out | 0 | 1.0000 | 0 |
| C19 | SD05-23 | dp1-10612cda922e1eeb | 16,217.39 | without IBB | 12,612.17 | 0.2223 | 1 |
| C19 | SD05-23 | dp1-10612cda922e1eeb | 16,217.39 | without EWA | 3,605.22 | 0.7777 | 1 |
| C19 | SD05-23 | dp1-10612cda922e1eeb | 16,217.39 | top episode 2016-09-19…2017-03-10 blacked out | 3,605.22 | 0.7777 | 1 |
| C21 | SD05-01 | dp1-150a58dec62a9b8c | 13,094.90 | without DE | 0 | 1.0000 | 0 |
| C21 | SD05-01 | dp1-150a58dec62a9b8c | 13,094.90 | top episode 2016-11-25…2017-01-06 blacked out | 5,780.65 | 0.5586 | 2 |
| C21 | SD05-23 | dp1-5e1d74f32fb45417 | 26,377.47 | without IBB | 10,770.55 | 0.5917 | 2 |
| C21 | SD05-23 | dp1-5e1d74f32fb45417 | 26,377.47 | without EWA | 25,100.81 | 0.0484 | 2 |
| C21 | SD05-23 | dp1-5e1d74f32fb45417 | 26,377.47 | top episode 2016-04-15…2016-10-12 blacked out | 10,494.93 | 0.6021 | 1 |
| C23 | SD05-01 | dp1-05065cb12963a3c1 | 29,473.11 | without DE | 0 | 1.0000 | 0 |
| C23 | SD05-01 | dp1-05065cb12963a3c1 | 29,473.11 | top episode 2017-04-25…2017-09-14 blacked out | 10,453.29 | 0.6453 | 1 |
| C23 | SD05-12 | dp1-e22b35847d409916 | 23,925.95 | without DE | 7,330.21 | 0.6936 | 1 |
| C23 | SD05-12 | dp1-e22b35847d409916 | 23,925.95 | without SLV | 16,595.74 | 0.3064 | 1 |
| C23 | SD05-12 | dp1-e22b35847d409916 | 23,925.95 | top episode 2017-07-14…2017-09-05 blacked out | 7,330.21 | 0.6936 | 1 |
| C23 | SD05-23 | dp1-90618a21dc26c866 | 17,791.11 | without IBB | 6,136.16 | 0.6551 | 1 |
| C23 | SD05-23 | dp1-90618a21dc26c866 | 17,791.11 | without EWA | 10,075.10 | 0.4337 | 3 |
| C23 | SD05-23 | dp1-90618a21dc26c866 | 17,791.11 | top episode 2017-08-09…2017-09-04 blacked out | 9,276.37 | 0.4786 | 2 |
| C24 | SD05-01 | dp1-c073da4bb0280ddc | 36,297.89 | without DE | 0 | 1.0000 | 0 |
| C24 | SD05-01 | dp1-c073da4bb0280ddc | 36,297.89 | top episode 2017-03-21…2017-09-04 blacked out | 20,509.70 | 0.4350 | 2 |
| C24 | SD05-12 | dp1-007b2efa85bede6e | 20,877.41 | without DE | 5,671.33 | 0.7284 | 1 |
| C24 | SD05-12 | dp1-007b2efa85bede6e | 20,877.41 | without SLV | 15,206.08 | 0.2716 | 1 |
| C24 | SD05-12 | dp1-007b2efa85bede6e | 20,877.41 | top episode 2017-07-20…2017-12-01 blacked out | 5,671.33 | 0.7284 | 1 |
| C24 | SD05-23 | dp1-4295740e7ce327b6 | 27,965.55 | without IBB | 19,499.53 | 0.3027 | 1 |
| C24 | SD05-23 | dp1-4295740e7ce327b6 | 27,965.55 | without EWA | 18,583.81 | 0.3355 | 4 |
| C24 | SD05-23 | dp1-4295740e7ce327b6 | 27,965.55 | top episode 2017-04-06…2017-11-30 blacked out | 8,466.02 | 0.6973 | 1 |

Net and funded lots by book and by calendar year per slice: `REPORT.json` `slices[].byBook`, `slices[].yearsRealized`.

## §5.9 exposure of every fold primary (next-slice neighbourhood)

| Fold | Slice door cutoff | Composition | n | Failed | P10 | P50 | Robust | P90 marked DD |
|---|---|---|---|---|---|---|---|---|
| C19 | C21 | SD05-01 | 16 | 0 | -2,391.58 | -2,391.58 | -2,391.58 | 11,417.69 |
| C19 | C21 | SD05-23 | 16 | 0 | -1,841.62 | -1,841.62 | -1,841.62 | 14,616.16 |
| C21 | C23 | SD05-01 | 16 | 0 | 9,988.61 | 9,988.61 | 9,988.61 | 2,060.26 |
| C21 | C23 | SD05-23 | 16 | 0 | -1,468.51 | -1,463.91 | -1,466.21 | 10,347.98 |
| C23 | C24 | SD05-01 | 16 | 0 | -6,109.50 | -6,109.50 | -6,109.50 | 8,947.68 |
| C23 | C24 | SD05-12 | 16 | 0 | 2,703.20 | 2,722.28 | 2,712.74 | 8,547.46 |
| C23 | C24 | SD05-23 | 16 | 0 | -3,821.90 | -1,895.56 | -2,858.73 | 5,988.81 |

## Coverage per structural class (§13)

| Cutoff | Arm / size | Search jobs | Requested | Distinct ids | Behavioural groups | Plausible |
|---|---|---|---|---|---|---|
| C19 | plain/size1 | 1 | 399 | 396 | 8 | 88 |
| C19 | plain/size2 | 2 | 830 | 829 | 17 | 34 |
| C19 | plain/size3 | 1 | 416 | 416 | 9 | 0 |
| C19 | plain/size4 | 1 | 416 | 415 | 30 | 0 |
| C19 | plain/size5 | 1 | 416 | 416 | 7 | 0 |
| C19 | seeded/size1 | 1 | 416 | 412 | 12 | 109 |
| C19 | seeded/size2 | 2 | 832 | 832 | 45 | 95 |
| C19 | seeded/size3 | 1 | 416 | 416 | 12 | 0 |
| C19 | seeded/size4 | 1 | 416 | 416 | 47 | 0 |
| C19 | seeded/size5 | 1 | 416 | 416 | 13 | 0 |
| C19 | unseeded/size1 | 1 | 409 | 409 | 11 | 107 |
| C19 | unseeded/size2 | 2 | 832 | 831 | 17 | 60 |
| C19 | unseeded/size3 | 1 | 416 | 416 | 23 | 0 |
| C19 | unseeded/size4 | 1 | 416 | 416 | 37 | 0 |
| C19 | unseeded/size5 | 1 | 416 | 416 | 17 | 0 |
| C21 | plain/size1 | 1 | 400 | 399 | 10 | 57 |
| C21 | plain/size2 | 2 | 831 | 828 | 32 | 37 |
| C21 | plain/size3 | 1 | 416 | 416 | 20 | 0 |
| C21 | plain/size4 | 1 | 416 | 415 | 26 | 0 |
| C21 | plain/size5 | 1 | 416 | 416 | 14 | 0 |
| C21 | seeded/size1 | 1 | 412 | 410 | 19 | 109 |
| C21 | seeded/size2 | 2 | 832 | 824 | 56 | 105 |
| C21 | seeded/size3 | 1 | 416 | 416 | 23 | 0 |
| C21 | seeded/size4 | 1 | 416 | 416 | 30 | 0 |
| C21 | seeded/size5 | 1 | 416 | 414 | 15 | 0 |
| C21 | unseeded/size1 | 1 | 407 | 407 | 22 | 86 |
| C21 | unseeded/size2 | 2 | 832 | 828 | 55 | 84 |
| C21 | unseeded/size3 | 1 | 416 | 416 | 23 | 0 |
| C21 | unseeded/size4 | 1 | 416 | 416 | 37 | 0 |
| C21 | unseeded/size5 | 1 | 416 | 416 | 16 | 0 |
| C23 | plain/size1 | 1 | 400 | 399 | 14 | 78 |
| C23 | plain/size2 | 2 | 830 | 828 | 63 | 106 |
| C23 | plain/size3 | 1 | 416 | 415 | 22 | 0 |
| C23 | plain/size4 | 1 | 416 | 416 | 30 | 0 |
| C23 | plain/size5 | 1 | 416 | 416 | 10 | 0 |
| C23 | seeded/size1 | 1 | 415 | 414 | 26 | 100 |
| C23 | seeded/size2 | 2 | 832 | 830 | 86 | 118 |
| C23 | seeded/size3 | 1 | 416 | 416 | 28 | 0 |
| C23 | seeded/size4 | 1 | 416 | 416 | 44 | 0 |
| C23 | seeded/size5 | 1 | 416 | 416 | 25 | 0 |
| C23 | unseeded/size1 | 1 | 404 | 404 | 20 | 96 |
| C23 | unseeded/size2 | 2 | 832 | 832 | 81 | 113 |
| C23 | unseeded/size3 | 1 | 416 | 416 | 27 | 0 |
| C23 | unseeded/size4 | 1 | 416 | 416 | 33 | 0 |
| C23 | unseeded/size5 | 1 | 416 | 416 | 12 | 0 |
| C24 | plain/size1 | 1 | 400 | 397 | 16 | 106 |
| C24 | plain/size2 | 2 | 829 | 828 | 65 | 82 |
| C24 | plain/size3 | 1 | 416 | 416 | 23 | 0 |
| C24 | plain/size4 | 1 | 416 | 416 | 24 | 0 |
| C24 | plain/size5 | 1 | 416 | 416 | 31 | 0 |
| C24 | seeded/size1 | 1 | 408 | 407 | 25 | 112 |
| C24 | seeded/size2 | 2 | 832 | 831 | 93 | 161 |
| C24 | seeded/size3 | 1 | 416 | 416 | 23 | 0 |
| C24 | seeded/size4 | 1 | 416 | 416 | 39 | 0 |
| C24 | seeded/size5 | 1 | 416 | 416 | 39 | 0 |
| C24 | unseeded/size1 | 1 | 412 | 410 | 24 | 105 |
| C24 | unseeded/size2 | 2 | 832 | 830 | 82 | 84 |
| C24 | unseeded/size3 | 1 | 416 | 416 | 30 | 0 |
| C24 | unseeded/size4 | 1 | 416 | 416 | 32 | 0 |
| C24 | unseeded/size5 | 1 | 416 | 416 | 40 | 0 |

## Budget (both units; quantities kept separate) — SIMULATED

| Backend | Tries | Requested | Gate | Executed | Hits | In-call duplicates | Reserved | Settled | Outstanding | GPU-job s settled | CPU wall s |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all | 96 | 33,650 | 2,784 | 33,570 | 50 | 30 | 38,972 | 36,434 | 0 | 120 | 0 |
| gpu | 96 | 33,650 | 2,784 | 33,570 | 50 | 30 | 38,972 | 36,434 | 0 | 120 | 0 |
| cpu | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## Benchmarks and context

Prior benchmark comparability (N/original, N/emergency, ALT6): **not applicable** to fixture evidence (synthetic doors). ALT6 and SD05 alternatives are context only, never promoted.

Incidents recorded by the runner: 0.

