# MSD1-A04 analysis tables (generated from sealed records; development data 2016-01-04 → 2024-12-31)

## Common cap: Δ centre net and Δ selection robust vs OFF per duration (all 208 rows)

| N | rows | improved | degraded | median Δnet | best | worst | instr. qualified | median Δrobust | funded cap exits |
|---|---|---|---|---|---|---|---|---|---|
| 5 | 208 | 0 | 208 | -162,319 | -74,142 | -317,493 | 34 | -133,715 | 15432 |
| 10 | 208 | 1 | 207 | -111,763 | 1,829 | -292,035 | 66 | -85,360 | 8922 |
| 15 | 208 | 17 | 191 | -86,941 | 28,301 | -312,324 | 79 | -63,463 | 5767 |
| 20 | 208 | 17 | 191 | -71,447 | 35,132 | -249,730 | 76 | -49,089 | 4308 |
| 30 | 208 | 22 | 186 | -63,276 | 59,796 | -192,506 | 70 | -45,152 | 2340 |
| 45 | 208 | 55 | 153 | -31,123 | 69,893 | -158,512 | 69 | -13,874 | 1436 |
| 60 | 208 | 83 | 122 | -12,312 | 88,597 | -129,345 | 82 | -5,089 | 1245 |
| 90 | 208 | 53 | 142 | -23,923 | 66,667 | -131,315 | 104 | -15,672 | 671 |
| 120 | 208 | 38 | 140 | -14,664 | 60,580 | -108,903 | 91 | -12,091 | 529 |
| 180 | 208 | 30 | 137 | -18,126 | 31,464 | -99,814 | 67 | -15,017 | 257 |

## Groups (common and single arms)

| group | rows | OFF qualified | common: improved / degraded (median Δnet) | common qualified (gained / lost) | single: improved / degraded (median Δnet) | single instr. qualified (gained / lost) |
|---|---|---|---|---|---|---|
| all | 208 | 105 | 316 / 1677 (-53,447) | 738 (53 / 365) | 1754 / 3594 (0) | 313 (10 / 44) |
| primary | 112 | 9 | 216 / 868 (-46,776) | 122 (53 / 21) | 1073 / 1835 (0) | 27 (10 / 3) |
| selected | 96 | 96 | 100 / 809 (-59,962) | 616 (0 / 344) | 681 / 1759 (-3,639) | 286 (0 / 41) |
| copx | 96 | 40 | 266 / 638 (-16,689) | 259 (9 / 150) | 1078 / 1459 (0) | 129 (0 / 18) |
| copxFree | 112 | 65 | 50 / 1039 (-76,187) | 479 (44 / 215) | 676 / 2135 (-7,823) | 184 (10 / 26) |
| size2 | 41 | 27 | 39 / 333 (-59,276) | 232 (12 / 50) | 127 / 500 (-14,401) | 54 (2 / 2) |
| size3 | 67 | 34 | 88 / 555 (-58,476) | 267 (33 / 106) | 424 / 1094 (-3,582) | 99 (6 / 9) |
| size4 | 64 | 29 | 109 / 515 (-50,888) | 159 (8 / 139) | 682 / 1229 (0) | 96 (2 / 22) |
| size5 | 36 | 15 | 80 / 274 (-38,079) | 80 (0 / 70) | 521 / 771 (0) | 64 (0 / 11) |
| neither | 50 | 26 | 34 / 433 (-56,161) | 203 (7 / 64) | 242 / 798 (-5,701) | 66 (0 / 4) |
| vgtOnly | 49 | 24 | 92 / 398 (-50,562) | 168 (17 / 89) | 432 / 841 (-111.46) | 66 (4 / 13) |
| gdxOnly | 60 | 31 | 76 / 470 (-61,471) | 241 (11 / 80) | 441 / 1063 (-686.93) | 103 (2 / 6) |
| both | 49 | 24 | 114 / 376 (-40,175) | 126 (18 / 132) | 639 / 892 (0) | 78 (4 / 21) |

## Single-book rule by capped symbol

| symbol | row-books | shortfall | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 96 | 0 | 0 | 8 | 32 | 6 | 46 | 4 | 0 | 0 | 0 | 0 |
| DE | 104 | 12 | 11 | 2 | 3 | 3 | 3 | 13 | 26 | 0 | 1 | 30 |
| DIS | 100 | 13 | 21 | 0 | 0 | 1 | 5 | 39 | 7 | 0 | 14 | 0 |
| GDX | 109 | 13 | 6 | 2 | 7 | 3 | 1 | 7 | 56 | 9 | 5 | 0 |
| ITB | 105 | 17 | 3 | 11 | 12 | 14 | 13 | 1 | 6 | 2 | 14 | 12 |
| IYT | 107 | 13 | 31 | 22 | 4 | 0 | 2 | 4 | 19 | 10 | 2 | 0 |
| VGT | 98 | 9 | 4 | 5 | 28 | 21 | 5 | 4 | 13 | 3 | 3 | 3 |

## Cap firing (funded / virtual exits summed over the capped arms of each book and N)

| symbol | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 9931 / 15012 | 5627 / 8024 | 2783 / 3796 | 1375 / 1840 | 441 / 532 | 20 / 24 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| DE | 1490 / 3044 | 1091 / 2356 | 649 / 1492 | 310 / 684 | 202 / 464 | 191 / 452 | 253 / 608 | 187 / 428 | 158 / 388 | 82 / 180 |
| DIS | 2192 / 4896 | 1486 / 3390 | 1092 / 2548 | 895 / 1990 | 277 / 642 | 53 / 242 | 35 / 42 | 35 / 42 | 35 / 42 | 0 / 0 |
| GDX | 4344 / 6118 | 2645 / 3648 | 2415 / 3282 | 2493 / 3270 | 1400 / 1924 | 764 / 1052 | 484 / 674 | 152 / 152 | 0 / 0 | 0 / 0 |
| ITB | 3574 / 5304 | 2299 / 3502 | 1345 / 2230 | 1018 / 1890 | 645 / 1566 | 445 / 1210 | 543 / 1218 | 379 / 522 | 355 / 522 | 264 / 348 |
| IYT | 2153 / 4602 | 1133 / 2706 | 668 / 1376 | 497 / 1246 | 346 / 818 | 423 / 856 | 260 / 474 | 76 / 84 | 0 / 0 | 0 / 0 |
| VGT | 1290 / 2202 | 1000 / 1790 | 1065 / 1666 | 990 / 1594 | 686 / 1092 | 701 / 1340 | 681 / 1196 | 432 / 758 | 472 / 758 | 168 / 222 |

## Common cap: risk and resources vs OFF per duration (all 208 rows; risk Δ = arm − OFF, negative = lower risk)

OFF baseline: 182 of 208 centres risk-qualified; closed lots held > 90 days 727, > 60 days 1137; median per-row hold p90 63.1 days, median max 329 days.

| N | centre risk-qualified | marked DD lower / higher | median Δ marked DD | lots Δ | refusals Δ | interest Δ | costs Δ | median occupancy Δ | lots > 90 days | median hold p90 | cap exits: wins / losses |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 5 | 121 | 131 / 76 | -1,950 | 9,786 | -3,183 | -7,117,723 | 962,872 | -0.34 | 0 | 7 | 10556 / 4876 |
| 10 | 152 | 156 / 50 | -3,512 | 5,743 | -3,108 | -6,136,282 | 564,920 | -0.29 | 0 | 12 | 7247 / 1675 |
| 15 | 169 | 167 / 24 | -3,732 | 3,952 | -3,193 | -5,557,953 | 385,240 | -0.27 | 0 | 15 | 4865 / 902 |
| 20 | 178 | 156 / 38 | -3,146 | 3,808 | -3,332 | -5,007,562 | 372,857 | -0.23 | 0 | 20 | 3756 / 552 |
| 30 | 176 | 137 / 35 | -2,802 | 3,005 | -3,322 | -4,367,693 | 294,137 | -0.2 | 0 | 30 | 2199 / 141 |
| 45 | 168 | 129 / 26 | -1,441 | 2,404 | -2,203 | -3,401,230 | 237,518 | -0.16 | 0 | 45 | 1436 / 0 |
| 60 | 181 | 136 / 12 | -3,146 | 2,093 | -1,974 | -2,798,129 | 208,620 | -0.13 | 0 | 47.15 | 1159 / 86 |
| 90 | 183 | 129 / 14 | -1,197 | 1,658 | -1,592 | -2,100,277 | 164,371 | -0.1 | 171 | 54.6 | 611 / 60 |
| 120 | 184 | 126 / 8 | -1,197 | 1,195 | -1,250 | -1,863,400 | 118,396 | -0.08 | 663 | 56.8 | 469 / 60 |
| 180 | 165 | 93 / 20 | 0 | 612 | -835 | -1,545,636 | 60,379 | -0.08 | 670 | 57.6 | 257 / 0 |

## Single-book cap: Δ centre net by capped symbol and N (improved of n; median)

| symbol | 5 | 10 | 15 | 20 | 30 | 45 | 60 | 90 | 120 | 180 |
|---|---|---|---|---|---|---|---|---|---|---|
| COPX | 0/96 (-66,753) | 19/96 (-15,813) | 45/96 (-2,511) | 42/96 (-705.78) | 78/96 (2,141) | 6/96 (0) | 0/96 (0) | 0/96 (0) | 0/96 (0) | 0/96 (0) |
| DE | 24/104 (-17,094) | 25/104 (-17,690) | 19/104 (-22,506) | 21/104 (-23,179) | 22/104 (-5,523) | 33/104 (-5,523) | 28/104 (-146.88) | 27/104 (-572.86) | 22/104 (-146.88) | 7/104 (-146.88) |
| DIS | 29/100 (-11,537) | 2/100 (-22,367) | 0/100 (-15,754) | 5/100 (-10,385) | 7/100 (-8,370) | 48/100 (0) | 0/100 (0) | 0/100 (0) | 14/100 (0) | 0/100 (0) |
| GDX | 19/109 (-42,780) | 21/109 (-33,116) | 26/109 (-30,998) | 10/109 (-34,560) | 1/109 (-30,018) | 35/109 (-3,639) | 94/109 (3,454) | 57/109 (398.91) | 0/109 (0) | 0/109 (0) |
| ITB | 11/105 (-35,457) | 15/105 (-28,070) | 11/105 (-29,750) | 16/105 (-21,047) | 14/105 (-15,833) | 8/105 (-16,907) | 8/105 (-15,288) | 0/105 (-27,050) | 0/105 (-12,601) | 4/105 (-10,366) |
| IYT | 66/107 (3,032) | 45/107 (0) | 27/107 (-3,153) | 18/107 (-9,360) | 20/107 (-9,320) | 43/107 (0) | 41/107 (0) | 36/107 (0) | 0/107 (0) | 0/107 (0) |
| VGT | 57/98 (15,769) | 64/98 (18,940) | 67/98 (23,887) | 66/98 (15,940) | 66/98 (13,403) | 56/98 (9,837) | 65/98 (7,752) | 58/98 (5,670) | 41/98 (-5,754) | 45/98 (-2,825) |

## Per row: the best capped arm vs OFF (descriptive; nothing selected)

| group | rows | best common Δnet > 0 | best common Δrobust > 0 | best single Δnet > 0 | best instrumented single Δrobust > 0 | OFF qualified | any capped arm qualified | capped qualified, OFF not | best common N (rows with Δnet > 0) |
|---|---|---|---|---|---|---|---|---|---|
| all | 208 | 101 | 96 | 199 | 170 | 105 | 130 | 25 | 15: 3, 20: 1, 30: 4, 45: 11, 60: 59, 90: 10, 120: 12, 180: 1 |
| primary | 112 | 57 | 57 | 109 | 85 | 9 | 34 | 25 | 30: 4, 45: 7, 60: 44, 120: 2 |
| selected | 96 | 44 | 39 | 90 | 85 | 96 | 96 | 0 | 15: 3, 20: 1, 45: 4, 60: 15, 90: 10, 120: 10, 180: 1 |
| copx | 96 | 73 | 68 | 96 | 86 | 40 | 47 | 7 | 15: 3, 20: 1, 30: 4, 45: 11, 60: 43, 90: 9, 120: 2 |
| copxFree | 112 | 28 | 28 | 103 | 84 | 65 | 83 | 18 | 60: 16, 90: 1, 120: 10, 180: 1 |
| size2 | 41 | 17 | 16 | 35 | 27 | 27 | 35 | 8 | 15: 1, 45: 2, 60: 10, 90: 1, 120: 3 |
| size3 | 67 | 30 | 27 | 65 | 55 | 34 | 46 | 12 | 15: 1, 30: 1, 45: 1, 60: 19, 90: 3, 120: 5 |
| size4 | 64 | 32 | 32 | 63 | 56 | 29 | 34 | 5 | 15: 1, 20: 1, 30: 2, 45: 4, 60: 18, 90: 3, 120: 3 |
| size5 | 36 | 22 | 21 | 36 | 32 | 15 | 15 | 0 | 30: 1, 45: 4, 60: 12, 90: 3, 120: 1, 180: 1 |
| neither | 50 | 17 | 17 | 45 | 31 | 26 | 31 | 5 | 15: 2, 45: 2, 60: 8, 90: 2, 120: 3 |
| vgtOnly | 49 | 18 | 18 | 45 | 39 | 24 | 29 | 5 | 15: 1, 30: 4, 45: 2, 60: 7, 90: 1, 120: 3 |
| gdxOnly | 60 | 38 | 35 | 60 | 54 | 31 | 39 | 8 | 45: 2, 60: 27, 90: 5, 120: 4 |
| both | 49 | 28 | 26 | 49 | 46 | 24 | 31 | 7 | 20: 1, 45: 5, 60: 17, 90: 2, 120: 2, 180: 1 |

## Matched-lot attribution vs OFF (sums over the arms; reconciliation, not causal profit)

| kind | arms | Δnet | matched changed Δ | OFF-only lots net | arm-only lots net | capped matched: truncated (foregone) | capped matched: improved (gain) | residual (max abs) | interest Δ | costs Δ | lots Δ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| common | 2080 | -130,747,392 | -116,524,774 | 117,470,107 | 103,247,488 | 10316 (142,421,254) | 8966 (25,896,480) | -0.21 (0.01) | -39,895,885 | 3,369,310 | 34,256 |
| single | 7190 | -83,707,745 | -118,250,731 | 135,671,837 | 170,214,822 | 10435 (144,800,841) | 9293 (26,550,109) | 0.7 (0.01) | -30,670,411 | 2,658,042 | 26,946 |

## Redeployment after a funded cap exit (69495 cap exits over every capped arm; 36896 repeated capped episodes): the next funded lot

| sessions after the exit | same book | another book |
|---|---|---|
| same session | 0 | 3151 |
| ≤ 1 | 5682 | 2379 |
| ≤ 5 | 9401 | 5796 |
| ≤ 10 | 4734 | 3312 |
| > 10 | 21194 | 13002 |
| none | 0 | 0 |

### Next same-book virtual decision after a funded cap exit (CPU diagnostic)

| sessions · outcome | count |
|---|---|
| > 10 granted | 32281 |
| > 10 refused | 8216 |
| none none | 3328 |
| ≤ 1 granted | 5798 |
| ≤ 1 refused | 1284 |
| ≤ 10 granted | 5351 |
| ≤ 10 refused | 1318 |
| ≤ 5 granted | 9822 |
| ≤ 5 refused | 2097 |

## Chronology: fold-primary chains of the 112 pools per fixed policy (governance label; never validation)

| policy | supported | supported COPX-free | chained DD ≤ $40k | median chained net | median chained DD | median 2020–21 slice DD | 2020–21 slice DD lower than OFF | chained net above OFF |
|---|---|---|---|---|---|---|---|---|
| OFF | 0 | 0 | 0 | 7,771 | 66,262 | 58,933 | 0 | 0 |
| common:5 | 19 | 11 | 20 | 22,067 | 53,591 | 53,591 | 106 | 80 |
| common:10 | 16 | 7 | 17 | 5,284 | 56,750 | 53,429 | 72 | 54 |
| common:15 | 18 | 8 | 18 | 31,571 | 56,627 | 49,014 | 87 | 86 |
| common:20 | 13 | 5 | 14 | 27,497 | 58,859 | 55,937 | 67 | 77 |
| common:30 | 13 | 6 | 13 | 16,791 | 59,508 | 56,374 | 59 | 60 |
| common:45 | 10 | 6 | 10 | 40,475 | 59,154 | 56,374 | 59 | 99 |
| common:60 | 19 | 11 | 19 | 36,354 | 55,692 | 49,923 | 73 | 90 |
| common:90 | 17 | 9 | 17 | 34,826 | 55,373 | 49,923 | 71 | 91 |
| common:120 | 13 | 5 | 13 | 30,616 | 57,013 | 49,923 | 71 | 82 |
| common:180 | 9 | 5 | 9 | 32,125 | 59,747 | 56,374 | 52 | 78 |

Role-matched chains: 12 pools; supported chains: 10 of 132.

## Reference rows: OFF and the best common arm by Δ centre net (descriptive)

| row | set | OFF net | OFF robust | OFF qualified | best common | Δnet | Δrobust | qualified | best single (Δnet) |
|---|---|---|---|---|---|---|---|---|---|
| GDX+VGT · primary | named | 185,005 | 158,546 | yes | common:60 | -15,229 | -33,295 | yes | single:D1:GDX:60 (12,295) |
| GDX+VGT · selected | named | 265,260 | 220,389 | yes | common:60 | -11,600 | -16,609 | yes | single:D1:GDX:60 (12,295) |
| COPX+DE+GDX+ITB · primary | named | 381,985 | 338,488 | no | common:60 | 27,747 | 6,386 | no | single:D1:GDX:5 (25,600) |
| COPX+DE+GDX+ITB · selected | named | 527,732 | 427,081 | yes | common:180 | -8,660 | -38,650 | yes | single:D1:COPX:45 (5,990) |
| COPX+DE+GDX · primary | shortlist | 373,175 | 328,216 | no | common:60 | 36,129 | 24,554 | no | single:D1:GDX:15 (25,284) |
| COPX+DE+GDX · selected | shortlist | 468,369 | 409,344 | yes | common:60 | -55,462 | -45,957 | yes | single:D1:COPX:30 (2,819) |
| COPX+DE+DIS · primary | shortlist | 322,576 | 303,349 | no | common:60 | -5,488 | -8,229 | no | single:D1:DIS:5 (15,106) |
| COPX+DE+DIS · selected | shortlist | 321,291 | 312,035 | yes | common:60 | -48,188 | -17,072 | yes | single:D1:DIS:5 (5,366) |
| COPX+DE+ITB · primary | shortlist | 363,441 | 298,779 | no | common:180 | -18,192 | -18,052 | no | single:D1:COPX:15 (5,007) |
| COPX+DE+ITB · selected | shortlist | 374,573 | 335,086 | yes | common:180 | -45,349 | -30,293 | no | single:D1:COPX:15 (4,835) |
| COPX+GDX+VGT · primary | shortlist | 274,389 | 217,169 | no | common:60 | 56,015 | 38,899 | no | single:D1:VGT:15 (71,045) |
| COPX+GDX+VGT · selected | shortlist | 353,109 | 277,801 | yes | common:60 | 60,374 | 35,441 | no | single:D1:VGT:20 (53,519) |
| COPX+IYT+VGT · primary | shortlist | 223,040 | 183,829 | no | common:60 | 50,271 | 61,067 | no | single:D1:VGT:15 (48,239) |
| COPX+IYT+VGT · selected | shortlist | 264,310 | 222,269 | yes | common:90 | 141.37 | 11,717 | yes | single:D1:COPX:15 (11,035) |
| COPX+DE+DIS+ITB · primary | shortlist | 360,285 | 311,262 | no | common:60 | -12,314 | -15,918 | no | single:D1:DIS:5 (15,106) |
| COPX+DE+DIS+ITB · selected | shortlist | 361,244 | 324,333 | yes | common:60 | -27,856 | -26,518 | no | single:D1:DIS:5 (5,366) |
| COPX+DE+GDX+VGT · primary | shortlist | 260,423 | 209,417 | no | common:60 | 74,133 | 71,828 | no | single:D1:VGT:15 (71,045) |
| COPX+DE+GDX+VGT · selected | shortlist | 364,056 | 311,958 | yes | common:45 | 54,272 | 8,510 | no | single:D1:VGT:20 (65,300) |
| COPX+ITB+IYT+VGT · primary | shortlist | 244,199 | 214,948 | no | common:60 | 21,042 | 14,419 | no | single:D1:VGT:15 (29,429) |
| COPX+ITB+IYT+VGT · selected | shortlist | 312,459 | 250,876 | yes | common:120 | -15,726 | -3,269 | no | single:D1:IYT:10 (3,433) |
| COPX+DE+DIS+GDX+ITB · primary | shortlist | 414,698 | 343,976 | no | common:60 | 23,247 | 3,447 | no | single:D1:DE:60 (21,081) |
| COPX+DE+DIS+GDX+ITB · selected | shortlist | 483,972 | 420,225 | yes | common:60 | -55,778 | -46,231 | yes | single:D1:DIS:5 (12,681) |
| COPX+DE+ITB+IYT+VGT · primary | shortlist | 240,580 | 214,657 | no | common:60 | 40,620 | 22,606 | no | single:D1:VGT:15 (103,652) |
| COPX+DE+ITB+IYT+VGT · selected | shortlist | 301,808 | 247,377 | yes | common:60 | -6,465 | 2,165 | no | single:D1:IYT:10 (86,817) |
| COPX+GDX+ITB+IYT+VGT · primary | shortlist | 245,234 | 225,993 | no | common:60 | 62,559 | 22,931 | no | single:D1:VGT:15 (60,623) |
| COPX+GDX+ITB+IYT+VGT · selected | shortlist | 360,964 | 280,815 | yes | common:60 | 15,428 | 8,723 | no | single:D1:ITB:20 (34,785) |
| DE+DIS+GDX+ITB+VGT · primary | COPX-free | 228,143 | 179,114 | no | common:180 | -33,092 | -18,588 | no | single:D1:VGT:15 (59,708) |
| DE+DIS+GDX+ITB+VGT · selected | COPX-free | 321,320 | 264,000 | yes | common:60 | -36,332 | -57,989 | no | single:D1:DIS:5 (38,044) |
| DE+GDX · primary | COPX-free | 231,409 | 215,239 | yes | common:60 | 31,695 | 15,499 | yes | single:D1:GDX:15 (61,980) |
| DE+GDX · selected | COPX-free | 358,212 | 317,484 | yes | common:180 | -60,681 | -54,514 | yes | single:D1:GDX:60 (2,047) |
| DE+ITB · primary | COPX-free | 311,569 | 236,796 | no | common:180 | -85,204 | -62,142 | no | single:D1:DE:180 (-37,447) |
| DE+ITB · selected | COPX-free | 204,016 | 192,079 | yes | common:180 | -57,271 | -49,307 | yes | single:D1:ITB:10 (12,451) |
| DE+DIS+ITB · primary | COPX-free | 301,310 | 248,871 | no | common:60 | -80,159 | -71,628 | no | single:D1:DIS:20 (3,391) |
| DE+DIS+ITB · selected | COPX-free | 207,988 | 198,242 | yes | common:60 | -36,969 | -42,689 | yes | single:D1:ITB:15 (0) |
| DE+DIS+VGT · primary | COPX-free | 220,627 | 186,471 | no | common:90 | -94,185 | -55,599 | yes | single:D1:DIS:5 (2,991) |
| DE+DIS+VGT · selected | COPX-free | 220,237 | 209,903 | yes | common:90 | -84,121 | -83,803 | yes | single:D1:DIS:5 (927.65) |
| DE+GDX+ITB · primary | COPX-free | 306,839 | 270,918 | no | common:180 | -39,653 | -30,354 | yes | single:D1:GDX:15 (74,997) |
| DE+GDX+ITB · selected | COPX-free | 387,251 | 339,131 | yes | common:180 | -60,681 | -55,137 | yes | single:D1:ITB:10 (12,451) |
| DE+ITB+IYT · primary | COPX-free | 264,366 | 192,121 | no | common:180 | -85,204 | -53,958 | no | single:D1:IYT:30 (31,216) |
| DE+ITB+IYT · selected | COPX-free | 259,893 | 195,299 | yes | common:180 | -40,344 | -38,678 | yes | single:D1:IYT:10 (89,157) |
| DE+DIS+GDX+ITB · primary | COPX-free | 268,643 | 227,604 | no | common:180 | -39,653 | -31,717 | no | single:D1:GDX:15 (49,398) |
| DE+DIS+GDX+ITB · selected | COPX-free | 465,066 | 298,098 | yes | common:180 | -60,681 | -33,088 | yes | single:D1:DIS:120 (6,840) |
| DE+DIS+GDX+VGT · primary | COPX-free | 194,994 | 175,867 | no | common:90 | -24,023 | -17,900 | no | single:D1:GDX:15 (77,299) |
| DE+DIS+GDX+VGT · selected | COPX-free | 271,932 | 252,189 | yes | common:60 | -36,332 | -60,429 | no | single:D1:DIS:5 (44,538) |
| DE+DIS+ITB+VGT · primary | COPX-free | 269,537 | 179,491 | no | common:180 | -69,371 | -22,437 | no | single:D1:VGT:15 (55,984) |
| DE+DIS+ITB+VGT · selected | COPX-free | 248,966 | 218,586 | yes | common:90 | -84,121 | -80,054 | yes | single:D1:ITB:15 (0) |
| DE+GDX+ITB+VGT · primary | COPX-free | 216,694 | 171,417 | no | common:60 | -18,373 | -3,204 | no | single:D1:VGT:10 (39,694) |
| DE+GDX+ITB+VGT · selected | COPX-free | 283,689 | 272,073 | yes | common:60 | 2,021 | -29,191 | no | single:D1:GDX:15 (85,626) |
| DE+ITB+IYT+VGT · primary | COPX-free | 186,995 | 152,932 | no | common:60 | -35,587 | -25,823 | yes | single:D1:VGT:60 (92,410) |
| DE+ITB+IYT+VGT · selected | COPX-free | 275,684 | 189,724 | yes | common:180 | -29,203 | -30,401 | no | single:D1:VGT:180 (3,765) |
