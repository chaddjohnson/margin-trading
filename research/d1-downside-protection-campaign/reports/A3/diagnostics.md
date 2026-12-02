# Assignment 3 — report-only diagnostics of the frozen catalog (D24, development; NON-OFFICIAL CPU, purpose `diagnostic`)

Source: `results/diagnostics/catalog-d24.json` (FROZEN_CATALOG.json sha256 `a0f39c7645fa746f…`; 418 members + their ablations + N/original, 104 s) and `results/diagnostics/tail-stress.json`. These figures never enter a selection, ranking, gate or the catalog (sealed before they were computed). No participation threshold is applied: the tables describe participation, they do not grade it. Whole-period replays 2016-01-04 → 2024-12-31 (all of it examined development history; at C24 it is also the training window).

## 1. Per-book participation and the three D1 loss notions — named subjects

D1 lots / principal-days / grants are summed over D1·GDX and D1·VGT; "vs N/o" = the ratio to N/original (fixed Growth·VGT in both). Loss notions (per lot of $100,000 funded principal, worst over the D1 lots): MAE = canonical adverse excursion floored at 0; marked / liquidation = principal loss marked / after the exit cost of the open shares; realized = the worst closed-lot P&L.

| Subject (roles) | Net | DD | D1 lots (GDX / VGT) | D1 lots vs N/o | D1 principal-days vs N/o | Grants / decisions | D1 lots entered 2024 | Growth lots | Worst MAE | Worst marked | Worst liquidation | Worst realized |
|---|---:|---:|---|---:|---:|---|---:|---:|---:|---:|---:|---:|
| `rc1-04075c8f8b76e874` C24/informed/T0/r2-both-stops/R212#robust (C24 primary T0; informed nominee T0/primary) | 337,005 | 20,043 | 36 (33 / 3) | 144.0 % | 96.7 % | 36 / 72 | 1 | 7 | 7,660 | 7,660 | 7,706 | -6,639 |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced (C24 primary T1; informed nominee T1/primary) | 352,925 | 22,271 | 23 (17 / 6) | 92.0 % | 96.1 % | 23 / 52 | 1 | 7 | 7,114 | 7,114 | 7,131 | -7,114 |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust (C24 primary T1V; informed nominee T1V/primary) | 303,731 | 21,610 | 35 (30 / 5) | 140.0 % | 102.0 % | 35 / 70 | 1 | 7 | 9,321 | 9,321 | 9,321 | -9,321 |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust (C24 primary T3; informed nominee T3/primary) | 363,443 | 23,777 | 30 (26 / 4) | 120.0 % | 112.8 % | 30 / 55 | 1 | 6 | 8,005 | 8,005 | 8,051 | -7,114 |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced (C24 primary T4; informed nominee T4/primary) | 327,517 | 18,214 | 30 (27 / 3) | 120.0 % | 84.2 % | 30 / 57 | 1 | 9 | 6,695 | 6,695 | 6,695 | -6,695 |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust (C24 primary T5; informed nominee T5/primary) | 341,541 | 20,088 | 29 (26 / 3) | 116.0 % | 96.6 % | 29 / 59 | 1 | 7 | 6,346 | 6,346 | 6,392 | -5,624 |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust (C24 primary T6; informed nominee T6/primary) | 340,716 | 20,666 | 35 (31 / 4) | 140.0 % | 97.2 % | 35 / 73 | 1 | 7 | 6,541 | 6,541 | 6,587 | -3,187 |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust (C24 primary T7; informed nominee T7/primary) | 352,402 | 19,325 | 35 (31 / 4) | 140.0 % | 107.9 % | 35 / 72 | 1 | 6 | 8,047 | 8,047 | 8,093 | -7,516 |
| `rc1-f7d3f2dd6218990a` C24/informed/T0/r2-VGT-stop/R203#robust (control: C24 T0 reference (final); control: C24 T0 reference (pre-trigger)) | 325,387 | 22,883 | 31 (27 / 4) | 124.0 % | 89.0 % | 31 / 63 | 1 | 8 | 8,985 | 8,985 | 9,030 | -5,839 |
| `rc1-f1a8b57cb02455c3` control N/original (control: N/original) | 388,031 | 19,460 | 25 (18 / 7) | 100.0 % | 100.0 % | 25 / 48 | 1 | 7 | 8,047 | 8,047 | 8,093 | -6,455 |
| `a2e385640ca61012` control New L0 (literal, its own Growth) (control: New L0 literal (its own Growth)) | 382,721 | 19,460 | 27 (22 / 5) | 108.0 % | 102.2 % | 27 / 55 | 1 | 7 | 8,047 | 8,047 | 8,093 | -6,455 |
| `rc2-65abcadaf45bea71` C19/refine/T0/r2-GDX-stop/R202#robust (fold primary C19 T0; fold T0 reference C19) | 186,734 | 65,342 | 61 (58 / 3) | 244.0 % | 222.1 % | 61 / 102 | 5 | 5 | 21,836 | 21,836 | 21,836 | -21,836 |
| `rc2-49b2204d4e132fda` C21/refine/T0/r2-GDX-stop/R201#robust (fold T0 reference C21) | 236,395 | 53,089 | 22 (15 / 7) | 88.0 % | 86.9 % | 22 / 38 | 0 | 8 | 10,266 | 10,266 | 10,311 | -9,169 |
| `rc2-6251919d3967e29d` C23/refine/T0/r2-VGT-stop/R201#robust (fold T0 reference C23) | 290,691 | 21,994 | 19 (15 / 4) | 76.0 % | 88.6 % | 19 / 34 | 0 | 7 | 12,763 | 12,763 | 12,807 | -5,014 |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust (fold primary C19 T1V) | 187,770 | 70,203 | 72 (70 / 2) | 288.0 % | 202.7 % | 72 / 93 | 10 | 4 | 26,897 | 26,897 | 26,897 | -26,897 |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust (fold primary C19 T5) | 241,706 | 66,357 | 51 (44 / 7) | 204.0 % | 212.1 % | 51 / 95 | 10 | 4 | 27,496 | 27,496 | 27,496 | -27,496 |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust (fold primary C19 T7) | 146,617 | 91,054 | 69 (65 / 4) | 276.0 % | 211.7 % | 69 / 92 | 9 | 5 | 28,924 | 28,924 | 28,924 | -28,924 |
| `rc1-c110b7d88aa079be` C21/refine/T0/r2-neither/R202#balanced (fold primary C21 T0) | 225,872 | 84,107 | 18 (14 / 4) | 72.0 % | 147.7 % | 18 / 31 | 1 | 6 | 13,429 | 13,429 | 13,429 | -13,429 |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust (fold primary C21 T1) | 229,454 | 75,551 | 18 (12 / 6) | 72.0 % | 201.4 % | 18 / 41 | 0 | 3 | 11,715 | 11,715 | 11,760 | -10,044 |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust (fold primary C21 T1V) | 230,848 | 69,580 | 15 (9 / 6) | 60.0 % | 143.0 % | 15 / 28 | 0 | 5 | 10,922 | 10,922 | 10,966 | -8,554 |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced (fold primary C21 T5) | 199,502 | 86,685 | 18 (13 / 5) | 72.0 % | 204.3 % | 18 / 32 | 1 | 3 | 11,448 | 11,448 | 11,492 | -9,388 |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust (fold primary C21 T7) | 221,944 | 86,562 | 13 (8 / 5) | 52.0 % | 197.5 % | 13 / 26 | 0 | 3 | 16,349 | 16,349 | 16,391 | -11,300 |
| `rc1-3c615021ac89c5b8` C23/refine/T0/r2-both-stops/R201#robust (fold primary C23 T0) | 255,342 | 25,105 | 33 (28 / 5) | 132.0 % | 65.8 % | 33 / 59 | 0 | 9 | 7,211 | 7,211 | 7,257 | -6,183 |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust (fold primary C23 T1) | 279,059 | 19,893 | 45 (43 / 2) | 180.0 % | 86.0 % | 45 / 84 | 0 | 8 | 5,591 | 5,591 | 5,638 | -4,572 |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust (fold primary C23 T1V) | 288,770 | 21,475 | 46 (33 / 13) | 184.0 % | 101.3 % | 46 / 80 | 0 | 8 | 5,729 | 5,729 | 5,729 | -5,729 |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust (fold primary C23 T3) | 302,452 | 24,690 | 30 (20 / 10) | 120.0 % | 131.5 % | 30 / 56 | 0 | 6 | 6,541 | 6,541 | 6,587 | -4,857 |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust (fold primary C23 T5) | 301,749 | 19,667 | 28 (16 / 12) | 112.0 % | 123.7 % | 28 / 62 | 0 | 6 | 5,503 | 5,503 | 5,550 | -4,857 |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust (fold primary C23 T6) | 282,413 | 19,882 | 29 (24 / 5) | 116.0 % | 72.6 % | 29 / 45 | 1 | 8 | 11,326 | 11,326 | 11,370 | -4,694 |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust (fold primary C23 T7) | 294,321 | 21,950 | 38 (33 / 5) | 152.0 % | 99.2 % | 38 / 59 | 0 | 6 | 5,937 | 5,937 | 5,949 | -5,937 |

### 1b. Per-book contribution, exposure and refused signals (pooled run; standalone per-book runs are Assignment 4 report-only work)

| Subject | Exposure | D1·GDX booked | D1·VGT booked | Growth·VGT booked | Interest | Costs | Refused / decisions GDX | Refused / decisions VGT | Refused / decisions Growth |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| `rc1-04075c8f8b76e874` C24/informed/T0/r2-both-stops/R212#robust | 56.4 % | 220,526 | 45,541 | 70,939 | 54,096 | 4,496 | 30 / 63 | 6 / 9 | 3 / 10 |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced | 62.3 % | 169,290 | 94,147 | 89,488 | 60,334 | 3,207 | 24 / 41 | 5 / 11 | 3 / 10 |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust | 60.1 % | 170,378 | 57,078 | 76,274 | 58,195 | 4,381 | 29 / 59 | 6 / 11 | 3 / 10 |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust | 61.0 % | 189,562 | 98,417 | 75,464 | 58,767 | 3,811 | 20 / 46 | 5 / 9 | 4 / 10 |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced | 59.3 % | 198,072 | 47,031 | 82,414 | 57,140 | 4,092 | 22 / 49 | 5 / 8 | 1 / 10 |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust | 56.3 % | 223,896 | 46,707 | 70,939 | 54,066 | 3,798 | 23 / 49 | 7 / 10 | 3 / 10 |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust | 56.4 % | 220,821 | 48,957 | 70,939 | 54,247 | 4,398 | 32 / 63 | 6 / 10 | 3 / 10 |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust | 59.6 % | 189,314 | 87,624 | 75,464 | 57,321 | 4,305 | 32 / 63 | 5 / 9 | 4 / 10 |
| `rc1-f7d3f2dd6218990a` C24/informed/T0/r2-VGT-stop/R203#robust | 60.4 % | 193,127 | 47,297 | 84,963 | 58,315 | 4,092 | 25 / 52 | 7 / 11 | 2 / 10 |
| `rc1-f1a8b57cb02455c3` control N/original | 63.4 % | 195,842 | 102,701 | 89,488 | 61,479 | 3,425 | 19 / 37 | 4 / 11 | 3 / 10 |
| `a2e385640ca61012` control New L0 | 64.1 % | 193,865 | 99,368 | 89,488 | 62,112 | 3,623 | 22 / 44 | 6 / 11 | 3 / 10 |
| `rc2-65abcadaf45bea71` C19/refine/T0/r2-GDX-stop/R202#robust | 87.1 % | 99,503 | 55,571 | 31,661 | 83,419 | 6,693 | 30 / 88 | 11 / 14 | 5 / 10 |
| `rc2-49b2204d4e132fda` C21/refine/T0/r2-GDX-stop/R201#robust | 59.6 % | 77,855 | 71,224 | 87,316 | 57,682 | 3,147 | 13 / 28 | 3 / 10 | 2 / 10 |
| `rc2-6251919d3967e29d` C23/refine/T0/r2-VGT-stop/R201#robust | 56.0 % | 128,411 | 83,652 | 78,628 | 54,307 | 2,773 | 10 / 25 | 5 / 9 | 3 / 10 |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust | 82.2 % | 125,171 | 26,413 | 36,186 | 77,723 | 7,691 | 18 / 88 | 3 / 5 | 6 / 10 |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust | 84.0 % | 117,813 | 87,707 | 36,186 | 80,466 | 5,619 | 42 / 86 | 2 / 9 | 6 / 10 |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust | 84.8 % | 95,252 | 19,705 | 31,661 | 80,375 | 7,472 | 22 / 87 | 1 / 5 | 5 / 10 |
| `rc1-c110b7d88aa079be` C21/refine/T0/r2-neither/R202#balanced | 69.1 % | 75,539 | 85,322 | 65,011 | 67,386 | 2,547 | 10 / 24 | 3 / 7 | 4 / 10 |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust | 78.8 % | 67,372 | 123,348 | 38,735 | 77,121 | 2,253 | 20 / 32 | 3 / 9 | 7 / 10 |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust | 67.6 % | 82,342 | 81,323 | 67,183 | 66,000 | 2,148 | 12 / 21 | 1 / 7 | 5 / 10 |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced | 79.6 % | 30,955 | 129,813 | 38,735 | 77,964 | 2,239 | 12 / 25 | 2 / 7 | 7 / 10 |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust | 77.5 % | 55,823 | 127,386 | 38,735 | 75,975 | 1,749 | 11 / 19 | 2 / 7 | 7 / 10 |
| `rc1-3c615021ac89c5b8` C23/refine/T0/r2-both-stops/R201#robust | 54.0 % | 143,593 | 29,335 | 82,414 | 51,775 | 4,354 | 23 / 51 | 3 / 8 | 1 / 10 |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust | 54.1 % | 177,535 | 33,134 | 68,390 | 51,233 | 5,465 | 33 / 76 | 6 / 8 | 2 / 10 |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust | 64.6 % | 142,245 | 61,562 | 84,963 | 61,901 | 5,575 | 23 / 56 | 11 / 24 | 2 / 10 |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust | 62.1 % | 139,562 | 103,215 | 59,676 | 60,123 | 3,781 | 20 / 40 | 6 / 16 | 4 / 10 |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust | 62.5 % | 129,008 | 107,731 | 65,011 | 60,395 | 3,581 | 29 / 45 | 5 / 17 | 4 / 10 |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust | 55.6 % | 161,293 | 36,158 | 84,963 | 53,523 | 3,868 | 13 / 37 | 3 / 8 | 2 / 10 |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust | 53.4 % | 155,092 | 74,625 | 64,603 | 50,932 | 4,573 | 18 / 51 | 3 / 8 | 4 / 10 |

### 1c. Risk-control activity per D1 book (existing stop / hold / gate controls and the new mechanisms): exits, restrictions, releases and the (virtual) trades that armed them

Arming trades are the closed trades of the book's signal stream that armed a post-loss restriction; "unfunded" ones are virtual (the setup fired while the book held no funded lot). Refusals = entry decisions blocked by a post-loss restriction; blocked sessions include the existing decline-gate episodes (e.g. N/original's GDX gate).

| Subject | Book | Protective / gap exits | Decline / early exits | Max-hold exits | Adaptive extensions | Armings (unfunded) | Refusals | Blocked sessions | Releases | Arming-trade net sum / worst |
|---|---|---:|---:|---:|---:|---|---:|---:|---|---|
| `rc1-04075c8f8b76e874` C24/informed/T0/r2-both-stops/R212#robust | D1:GDX | 1 / 0 | 0 / 0 | 33 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc1-04075c8f8b76e874` C24/informed/T0/r2-both-stops/R212#robust | D1:VGT | 1 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced | D1:GDX | 6 / 2 | 0 / 0 | 13 | 0 | 0 (0) | 0 | 50 | — | — / — |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced | D1:VGT | 0 / 0 | 2 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust | D1:GDX | 6 / 2 | 0 / 0 | 17 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust | D1:VGT | 0 / 0 | 1 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust | D1:GDX | 1 / 0 | 0 / 10 | 11 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust | D1:VGT | 1 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced | D1:GDX | 12 / 2 | 0 / 0 | 6 | 25 | 13 (9) | 28 | 28 | deeper 3, rebound 10 | -86,877 / -7,672 |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced | D1:VGT | 1 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust | D1:GDX | 2 / 1 | 0 / 0 | 20 | 27 | 6 (5) | 26 | 26 | rebound 6 | -40,925 / -10,114 |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust | D1:VGT | 1 / 0 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust | D1:GDX | 0 / 0 | 0 / 0 | 35 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 2 | 8 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust | D1:GDX | 0 / 0 | 2 / 34 | 10 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust | D1:VGT | 1 / 1 | 0 / 4 | 0 | 0 | 0 (0) | 0 | 3 | — | — / — |
| `rc1-f7d3f2dd6218990a` C24/informed/T0/r2-VGT-stop/R203#robust | D1:GDX | 0 / 0 | 0 / 0 | 22 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc1-f7d3f2dd6218990a` C24/informed/T0/r2-VGT-stop/R203#robust | D1:VGT | 0 / 0 | 0 / 0 | 3 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc1-f1a8b57cb02455c3` control N/original | D1:GDX | 0 / 0 | 0 / 0 | 16 | 21 | 0 (0) | 0 | 68 | — | — / — |
| `rc1-f1a8b57cb02455c3` control N/original | D1:VGT | 1 / 0 | 0 / 0 | 3 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `a2e385640ca61012` control New L0 | D1:GDX | 0 / 0 | 0 / 0 | 19 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `a2e385640ca61012` control New L0 | D1:VGT | 0 / 0 | 0 / 0 | 3 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-65abcadaf45bea71` C19/refine/T0/r2-GDX-stop/R202#robust | D1:GDX | 9 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-65abcadaf45bea71` C19/refine/T0/r2-GDX-stop/R202#robust | D1:VGT | 0 / 0 | 0 / 0 | 11 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-49b2204d4e132fda` C21/refine/T0/r2-GDX-stop/R201#robust | D1:GDX | 6 / 2 | 0 / 0 | 5 | 22 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-49b2204d4e132fda` C21/refine/T0/r2-GDX-stop/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 5 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-6251919d3967e29d` C23/refine/T0/r2-VGT-stop/R201#robust | D1:GDX | 0 / 0 | 0 / 0 | 11 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc2-6251919d3967e29d` C23/refine/T0/r2-VGT-stop/R201#robust | D1:VGT | 2 / 0 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust | D1:GDX | 9 / 2 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust | D1:VGT | 0 / 0 | 2 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust | D1:GDX | 8 / 1 | 0 / 0 | 0 | 0 | 10 (8) | 64 | 64 | rebound 10 | -235,856 / -33,222 |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 5 | 4 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust | D1:GDX | 9 / 2 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust | D1:VGT | 0 / 0 | 1 / 0 | 3 | 0 | 0 (0) | 0 | 133 | — | — / — |
| `rc1-c110b7d88aa079be` C21/refine/T0/r2-neither/R202#balanced | D1:GDX | 0 / 0 | 0 / 0 | 7 | 0 | 0 (0) | 0 | 4 | — | — / — |
| `rc1-c110b7d88aa079be` C21/refine/T0/r2-neither/R202#balanced | D1:VGT | 0 / 0 | 0 / 0 | 4 | 0 | 0 (0) | 0 | 29 | — | — / — |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust | D1:GDX | 3 / 2 | 3 / 0 | 2 | 27 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 6 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust | D1:GDX | 2 / 0 | 0 / 0 | 3 | 0 | 0 (0) | 0 | 97 | — | — / — |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 5 | 0 | 0 (0) | 0 | 27 | — | — / — |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced | D1:GDX | 8 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced | D1:VGT | 0 / 0 | 0 / 0 | 4 | 0 | 0 (0) | 0 | 27 | — | — / — |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust | D1:GDX | 0 / 0 | 0 / 0 | 6 | 0 | 3 (0) | 32 | 32 | upCloses 3 | -24,119 / -11,300 |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust | D1:VGT | 0 / 0 | 1 / 3 | 0 | 0 | 4 (2) | 46 | 67 | cooldown 4 | -30,995 / -10,865 |
| `rc1-3c615021ac89c5b8` C23/refine/T0/r2-both-stops/R201#robust | D1:GDX | 17 / 6 | 0 / 0 | 1 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc1-3c615021ac89c5b8` C23/refine/T0/r2-both-stops/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 2 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust | D1:GDX | 35 / 5 | 0 / 0 | 3 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust | D1:VGT | 0 / 0 | 1 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust | D1:GDX | 22 / 7 | 0 / 0 | 10 | 0 | 0 (0) | 0 | 63 | — | — / — |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust | D1:VGT | 2 / 1 | 0 / 0 | 10 | 10 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust | D1:GDX | 0 / 0 | 0 / 0 | 22 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust | D1:VGT | 2 / 0 | 0 / 5 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust | D1:GDX | 26 / 8 | 0 / 0 | 0 | 12 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust | D1:VGT | 6 / 1 | 0 / 0 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust | D1:GDX | 0 / 0 | 0 / 0 | 13 | 0 | 4 (3) | 32 | 32 | cooldown 4 | -30,553 / -11,140 |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust | D1:VGT | 0 / 0 | 0 / 0 | 2 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust | D1:GDX | 0 / 0 | 3 / 0 | 21 | 0 | 0 (0) | 0 | 0 | — | — / — |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust | D1:VGT | 0 / 0 | 0 / 3 | 0 | 0 | 0 (0) | 0 | 0 | — | — / — |

## 2. Catalog-wide participation distribution (all members, descriptive)

N/original: 25 D1 lots (18 GDX / 7 VGT), 1 entered in 2024. Members: 418.

| Statistic | Value |
|---|---:|
| D1 lots vs N/original — minimum / 10th pct / median / 90th pct / maximum | 20.0 % / 56.0 % / 100.0 % / 128.0 % / 288.0 % |
| members with no D1:GDX lot | 0 |
| members with no D1:VGT lot | 10 |
| members with no D1 lot entered in 2024 | 126 |

**Lowest D1 participation (the 12 members with the fewest funded D1 lots) and every member with a D1 book that never funds a lot** — reported explicitly; any lower D1 loss of these members is at least partly avoidance:

| Id | Label | Roles | D1 lots (GDX / VGT) | Net | Worst liquidation D1 loss |
|---|---|---|---|---:|---:|
| `3728adeca533b176` | C24/broad/T0/r2-neither/R209#balanced | C24 Pareto (conventional) T0 | 5 (4 / 1) | 198,874 | 5,638 |
| `6fad423435f0bf6a` | C24/refine/T0/r2-neither/R203#balanced | C24 role T0/balanced; C24 Pareto (conventional) T0 | 5 (4 / 1) | 199,202 | 3,582 |
| `rc3-36d1780d39c267e7` | C24/refine/T4/adaptive/both/R202#balanced | C24 Pareto (conventional) T4; C24 Pareto (risk) T4 | 5 (4 / 1) | 154,431 | 3,582 |
| `rc3-ffd874d89ab256b4` | C24/broad/T1/VGT/clamp/R201#balanced | C24 Pareto (conventional) T1 | 5 (4 / 1) | 198,069 | 5,638 |
| `rc1-5005acf81a596c95` | C24/refine/T0/r2-GDX-stop/R206#profit order | C24 Pareto (conventional) T0 | 6 (4 / 2) | 211,630 | 3,582 |
| `rc3-61a1c792a7ce463a` | C24/refine/T1/GDX/market/R202#balanced | C24 role T1/balanced; C24 Pareto (conventional) T1; C24 Pareto (risk) T1 | 6 (4 / 2) | 200,573 | 3,582 |
| `rc1-1efb0dd60dd066a9` | C24/refine/T0/r2-neither/R201#balanced | C24 Pareto (conventional) T0 | 7 (4 / 3) | 202,847 | 4,943 |
| `rc1-3f1f3e2ecaf433e2` | C24/refine/T0/r2-neither/R204#balanced | C24 Pareto (conventional) T0 | 7 (4 / 3) | 212,339 | 4,943 |
| `rc3-14ba5e2274cac355` | C24/refine/T1/both/full/R201#balanced | C24 Pareto (conventional) T1 | 7 (4 / 3) | 215,165 | 4,943 |
| `rc3-80417376fe21ebc9` | C24/refine/T4/adaptive/both/R201#balanced | C24 Pareto (conventional) T4 | 7 (7 / 0) | 174,075 | 4,943 |
| `rc3-8f43f845ab00827c` | C24/refine/T7/A1+A3/R201#balanced | C24 Pareto (risk) T7 | 7 (7 / 0) | 142,362 | 2,328 |
| `efc27d945f5f4500` | C24/broad/T0/r2-neither/R207#balanced | C24 Pareto (conventional) T0 | 8 (7 / 1) | 182,737 | 5,638 |
| `rc2-be00f0c9bf3e0f04` | C24/broad/T0/r2-both-stops/R213#balanced | C24 Pareto (conventional) T0 | 11 (11 / 0) | 200,259 | 5,638 |
| `rc2-c54f70340918d5f7` | C24/refine/T0/r2-GDX-stop/R204#balanced | C24 Pareto (risk) T0 | 37 (37 / 0) | 247,191 | 3,260 |
| `rc3-1c1b11c37c8ae6b1` | C24/refine/T3/GDX/R202#balanced | C24 role T3/balanced; C24 Pareto (risk) T3 | 23 (23 / 0) | 197,305 | 2,409 |
| `rc3-1d44a7af751d27ad` | C24/broad/T4/adaptive/VGT/R204#mechanism pattern alternative | C24 Pareto (conventional) T4 | 14 (14 / 0) | 216,780 | 5,853 |
| `rc3-4ebeb952bf442bf7` | C24/broad/T1/both/full/R204#balanced | C24 Pareto (risk) T1 | 8 (8 / 0) | 119,749 | 3,577 |
| `rc3-582bb7b3308c63aa` | C24/refine/T1V/both/atr/R202#balanced | C24 Pareto (risk) T1V | 14 (14 / 0) | 172,845 | 4,022 |
| `rc3-8e1fe51d41bc722b` | C24/broad/T1/both/clamp/R202#robust | C24 Pareto (risk) T1 | 15 (15 / 0) | 221,083 | 3,987 |
| `rc3-f11a7c622874b221` | C24/broad/T3/VGT/R202#robust | C24 Pareto (conventional) T3 | 15 (15 / 0) | 227,206 | 6,212 |

## 3. Matched comparison by (book, entry instant) — attribution of the worst D1 loss change (descriptive)

**vs N/original** — matched D1 entries 3,676 (smaller loss 78, larger 1); skipped entries 6,774; added entries 6,687.

| Attribution | Members |
|---|---:|
| unchanged (same entry, same loss) | 120 |
| skipped entry; another entry of the same book held the slot (timing shift) | 117 |
| skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) | 113 |
| improved exit (same entry, smaller loss) | 41 |
| skipped entry; displacement by the other D1 book (D1:VGT) | 27 |

**vs the member's T0-equivalent (every new mechanism OFF)** — matched D1 entries 7,613 (smaller loss 185, larger 2); skipped entries 542; added entries 634.

| Attribution | Members |
|---|---:|
| unchanged (same entry, same loss) | 252 |
| (no new mechanism: own T0-equivalent) | 89 |
| improved exit (same entry, smaller loss) | 49 |
| skipped entry; another entry of the same book held the slot (timing shift) | 15 |
| skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) | 5 |
| skipped entry; displacement by the other D1 book (D1:VGT) | 3 |
| skipped entry; displacement by the other D1 book (D1:GDX) | 2 |
| skipped entry; the slot held by several books (D1:VGT, D1:GDX) — mixed / ambiguous | 2 |
| skipped entry; the slot held by several books (D1:GDX, D1:VGT) — mixed / ambiguous | 1 |

### 3b. Named subjects — matched comparison detail

| Subject | Comparison | Net change | Worst D1 liquidation loss change | Matched D1 (smaller / larger) | Skipped D1 (their worst loss) | Added D1 (net) | Growth lots added / lost | Attribution |
|---|---|---:|---:|---|---|---|---|---|
| `rc1-04075c8f8b76e874` C24/informed/T0/r2-both-stops/R212#robust | vs N/original | -51,026 | -387 | 10 (1 / 0) | 15 (8,093) | 26 (164,302) | 1 / 1 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced | vs N/original | -35,106 | -962 | 8 (1 / 0) | 17 (6,094) | 15 (162,492) | 0 / 0 | improved exit (same entry, smaller loss) |
| `rc3-0f6a3bfa84ce6336` C24/informed/T1/VGT/market/R201#balanced | vs T0-equivalent | -17,660 | -3,576 | 22 (1 / 0) | 2 (3,335) | 1 (1,508) | 0 / 0 | improved exit (same entry, smaller loss) |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust | vs N/original | -84,300 | 1,228 | 5 (0 / 0) | 20 (8,093) | 30 (157,539) | 1 / 1 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-277b3b7222e6c16f` C24/informed/T1V/both/GDXatr-VGTret/R202#robust | vs T0-equivalent | 0 | 0 | 35 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust | vs N/original | -24,588 | -41 | 8 (1 / 0) | 17 (6,094) | 22 (188,078) | 0 / 1 | improved exit (same entry, smaller loss) |
| `rc3-c74c0028458f5bd6` C24/informed/T3/both/R201#robust | vs T0-equivalent | 7,850 | -312 | 24 (3 / 0) | 5 (8,363) | 6 (51,787) | 0 / 0 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced | vs N/original | -60,514 | -1,398 | 7 (0 / 0) | 18 (8,093) | 23 (142,600) | 2 / 0 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-03dfacedf8a4ab13` C24/informed/T4/adaptive/GDX/R203#balanced | vs T0-equivalent | 1,338 | 0 | 24 (0 / 0) | 6 (5,261) | 6 (39,670) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust | vs N/original | -46,490 | -1,700 | 9 (0 / 0) | 16 (8,093) | 20 (155,373) | 1 / 1 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-076b3771559f1897` C24/informed/T5/rebound/GDX/R202#robust | vs T0-equivalent | 9,097 | -1,880 | 25 (0 / 0) | 6 (8,273) | 4 (10,538) | 0 / 0 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust | vs N/original | -47,315 | -1,506 | 7 (0 / 0) | 18 (8,093) | 28 (172,133) | 1 / 1 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-ebbfa2155b518ddb` C24/informed/T6/cooldown/VGT/R201#robust | vs T0-equivalent | 0 | 0 | 35 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust | vs N/original | -35,629 | 0 | 10 (1 / 0) | 15 (6,094) | 25 (154,177) | 0 / 1 | unchanged (same entry, same loss) |
| `rc3-feaab4e8c3b49dee` C24/informed/T7/A1+A3/R201#robust | vs T0-equivalent | 21,389 | -360 | 20 (6 / 0) | 6 (6,865) | 15 (133,013) | 0 / 1 | improved exit (same entry, smaller loss) |
| `rc1-f7d3f2dd6218990a` C24/informed/T0/r2-VGT-stop/R203#robust | vs N/original | -62,644 | 937 | 5 (0 / 0) | 20 (8,093) | 26 (172,049) | 1 / 0 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc1-f1a8b57cb02455c3` control N/original | vs N/original | 0 | 0 | 25 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `a2e385640ca61012` control New L0 | vs N/original | -5,310 | 0 | 12 (0 / 0) | 13 (6,094) | 15 (158,732) | 0 / 0 | unchanged (same entry, same loss) |
| `rc2-65abcadaf45bea71` C19/refine/T0/r2-GDX-stop/R202#robust | vs N/original | -201,297 | 13,743 | 0 (0 / 0) | 25 (8,093) | 61 (155,073) | 2 / 4 | skipped entry; displacement by the other D1 book (D1:VGT) |
| `rc2-49b2204d4e132fda` C21/refine/T0/r2-GDX-stop/R201#robust | vs N/original | -151,636 | 2,218 | 1 (0 / 0) | 24 (8,093) | 21 (109,739) | 1 / 0 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc2-6251919d3967e29d` C23/refine/T0/r2-VGT-stop/R201#robust | vs N/original | -97,340 | 4,714 | 4 (0 / 0) | 21 (8,093) | 15 (139,864) | 1 / 1 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust | vs N/original | -200,261 | 18,804 | 0 (0 / 0) | 25 (8,093) | 72 (151,584) | 1 / 4 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-b07d8d2f684594cf` C19/refine/T1V/VGT/ret/R201#robust | vs T0-equivalent | -24,610 | 0 | 60 (1 / 0) | 1 (1,965) | 12 (11,468) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust | vs N/original | -146,325 | 19,403 | 0 (0 / 0) | 25 (8,093) | 51 (205,521) | 1 / 4 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-00e3fc24afe62735` C19/refine/T5/rebound/both/R201#robust | vs T0-equivalent | 4,291 | 0 | 47 (0 / 0) | 7 (25,627) | 4 (-1,718) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust | vs N/original | -241,414 | 20,831 | 1 (0 / 0) | 24 (8,093) | 68 (85,969) | 2 / 4 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-325a380ff2eaa542` C19/refine/T7/A1/R201#robust | vs T0-equivalent | 9,860 | 0 | 64 (1 / 0) | 0 (0) | 5 (8,334) | 0 / 0 | unchanged (same entry, same loss) |
| `rc1-c110b7d88aa079be` C21/refine/T0/r2-neither/R202#balanced | vs N/original | -162,159 | 5,336 | 0 (0 / 0) | 25 (8,093) | 18 (160,861) | 1 / 2 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust | vs N/original | -158,577 | 3,667 | 1 (0 / 0) | 24 (8,093) | 17 (151,528) | 0 / 4 | skipped entry; displacement by the other D1 book (D1:VGT) |
| `rc3-1009112e6db92bed` C21/refine/T1/GDX/full/R201#robust | vs T0-equivalent | -19,216 | 0 | 14 (3 / 0) | 9 (9,980) | 4 (44,007) | 0 / 2 | unchanged (same entry, same loss) |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust | vs N/original | -157,183 | 2,874 | 1 (0 / 0) | 24 (8,093) | 14 (124,769) | 0 / 2 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-4c578941b5b88dc5` C21/refine/T1V/VGT/atr/R201#robust | vs T0-equivalent | 0 | 0 | 15 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced | vs N/original | -188,529 | 3,399 | 0 (0 / 0) | 25 (8,093) | 18 (160,768) | 0 / 4 | skipped entry; displacement by the other D1 book (D1:VGT) |
| `rc3-dcad58d469cd8c64` C21/refine/T5/rebound/VGT/R201#balanced | vs T0-equivalent | 0 | 0 | 18 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust | vs N/original | -166,087 | 8,298 | 1 (0 / 0) | 24 (8,093) | 12 (145,054) | 0 / 4 | skipped entry; displacement by the other D1 book (D1:VGT) |
| `rc3-1e9f6830fa59cb0d` C21/refine/T7/A1+A3+B/R201#robust | vs T0-equivalent | 40,606 | -8,625 | 7 (1 / 0) | 4 (2,525) | 6 (81,449) | 0 / 2 | improved exit (same entry, smaller loss) |
| `rc1-3c615021ac89c5b8` C23/refine/T0/r2-both-stops/R201#robust | vs N/original | -132,689 | -836 | 3 (0 / 0) | 22 (8,093) | 30 (107,641) | 2 / 0 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust | vs N/original | -108,972 | -2,455 | 3 (0 / 0) | 22 (8,093) | 42 (145,383) | 2 / 1 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-4a8a8275d05e6578` C23/refine/T1/VGT/full/R201#robust | vs T0-equivalent | 0 | 0 | 45 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust | vs N/original | -99,261 | -2,364 | 1 (0 / 0) | 24 (8,093) | 45 (164,320) | 1 / 0 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-834a89813474eed6` C23/refine/T1V/both/ret/R201#robust | vs T0-equivalent | 0 | 0 | 46 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust | vs N/original | -85,579 | -1,506 | 6 (0 / 0) | 19 (8,093) | 24 (148,342) | 1 / 2 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-17d8aa5609943d31` C23/refine/T3/VGT/R201#robust | vs T0-equivalent | 79,217 | -2,623 | 27 (2 / 0) | 2 (7,244) | 3 (66,057) | 0 / 0 | improved exit (same entry, smaller loss) |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust | vs N/original | -86,282 | -2,543 | 0 (0 / 0) | 25 (8,093) | 28 (236,738) | 1 / 2 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-66591395cba83396` C23/refine/T5/rebound/GDX/R201#robust | vs T0-equivalent | 0 | 0 | 28 (0 / 0) | 0 (0) | 0 (0) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust | vs N/original | -105,618 | 3,278 | 3 (0 / 0) | 22 (8,093) | 26 (133,506) | 1 / 0 | skipped entry with the slot idle (reduced exposure or a restriction-blocked / un-armed setup) |
| `rc3-a6b36ba8089edc66` C23/refine/T6/cooldown/GDX/R201#robust | vs T0-equivalent | -6,388 | 0 | 28 (0 / 0) | 3 (8,051) | 1 (7,318) | 0 / 0 | unchanged (same entry, same loss) |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust | vs N/original | -93,710 | -2,143 | 5 (0 / 0) | 20 (8,093) | 33 (166,367) | 1 / 2 | skipped entry; another entry of the same book held the slot (timing shift) |
| `rc3-d10bdd76b9234304` C23/refine/T7/A1+A3/R201#robust | vs T0-equivalent | 61,234 | -711 | 32 (2 / 0) | 1 (207) | 6 (71,608) | 0 / 1 | improved exit (same entry, smaller loss) |

## 4. §5.9 tail stress (daily-bar approximation; in-sample 2016–2024 and proxies XLK / GDXJ read only through 2024-12-31)

Labels: in-sample stress (examined history 2016–2024; not evidence from unseen history); proxy, same period, not disjoint; read only through 2024-12-31 (verified byte prefix); daily-bar approximation (no minute precision is claimed); the RC 3 mechanisms are not modelled (hold window and protective stop only). Proxy pins: XLK `3b4802ed339e…` through 2024-12-31, GDXJ `0031b6cf1d12…` through 2024-12-31.

| Subject | Book | Hold (basis) | Stop % | In-sample worst unprotected / protected | Proxy worst unprotected / protected | Worst gap through stop |
|---|---|---|---:|---|---|---|
| `rc1-04075c8f8b76e874` (C24 primary T0) | D1:GDX | 5 (legacy calendar hold) | 8.2 | -31,030 / -11,974 | -41,406 / -12,021 | 3.6 % (2020-03-16) |
| `rc1-04075c8f8b76e874` (C24 primary T0) | D1:VGT | 60 (disabled: 60-day declared bound) | 7.9 | -30,976 / -15,091 | -29,985 / -14,987 | 5.48 % (2024-08-05) |
| `rc3-0f6a3bfa84ce6336` (C24 primary T1) | D1:GDX | 11 (legacy calendar hold) | 7.5 | -35,146 / -11,974 | -45,661 / -12,021 | 4.3 % (2020-03-16) |
| `rc3-0f6a3bfa84ce6336` (C24 primary T1) | D1:VGT | 60 (disabled: 60-day declared bound) | 8.3 | -30,976 / -15,091 | -29,985 / -14,987 | 5.27 % (2024-08-05) |
| `rc3-277b3b7222e6c16f` (C24 primary T1V) | D1:GDX | 13 (legacy calendar hold) | 8 | -30,988 / -12,765 | -42,725 / -12,021 | 4.29 % (2020-03-12) |
| `rc3-277b3b7222e6c16f` (C24 primary T1V) | D1:VGT | 60 (disabled: 60-day declared bound) | 9.6 | -30,976 / -16,225 | -29,985 / -15,072 | 5.5 % (2024-08-05) |
| `rc3-c74c0028458f5bd6` (C24 primary T3) | D1:GDX | 11 (legacy calendar hold) | 8 | -35,146 / -11,974 | -45,661 / -12,021 | 3.8 % (2020-03-16) |
| `rc3-c74c0028458f5bd6` (C24 primary T3) | D1:VGT | 60 (disabled: 60-day declared bound) | 8.3 | -30,976 / -15,091 | -29,985 / -14,987 | 5.27 % (2024-08-05) |
| `rc3-03dfacedf8a4ab13` (C24 primary T4) | D1:GDX | 29 (adaptive: the extended bound) | 6.3 | -33,886 / -12,765 | -47,368 / -11,977 | 5.99 % (2020-03-12) |
| `rc3-03dfacedf8a4ab13` (C24 primary T4) | D1:VGT | 60 (disabled: 60-day declared bound) | 8 | -30,976 / -15,091 | -29,985 / -14,987 | 5.57 % (2024-08-05) |
| `rc3-076b3771559f1897` (C24 primary T5) | D1:GDX | 22 (adaptive: the extended bound) | 8 | -38,737 / -12,765 | -51,827 / -13,283 | 4.29 % (2020-03-12) |
| `rc3-076b3771559f1897` (C24 primary T5) | D1:VGT | 60 (disabled: 60-day declared bound) | 8 | -30,976 / -15,091 | -29,985 / -14,987 | 5.57 % (2024-08-05) |
| `rc3-ebbfa2155b518ddb` (C24 primary T6) | D1:GDX | 6 (legacy calendar hold) | 16.1 | -30,655 / -22,035 | -40,898 / -19,392 | 5.68 % (2020-03-12) |
| `rc3-ebbfa2155b518ddb` (C24 primary T6) | D1:VGT | 37 (adaptive: the extended bound) | 8 | -32,111 / -14,172 | -31,071 / -14,987 | 5.57 % (2024-08-05) |
| `rc3-feaab4e8c3b49dee` (C24 primary T7) | D1:GDX | 12 (legacy calendar hold) | — | -34,154 / — | -45,031 / — | — |
| `rc3-feaab4e8c3b49dee` (C24 primary T7) | D1:VGT | 60 (disabled: 60-day declared bound) | 8.3 | -30,976 / -15,091 | -29,985 / -14,987 | 5.27 % (2024-08-05) |
| `rc1-f7d3f2dd6218990a` (control: C24 T0 reference (final); control: C24 T0 reference (pre-trigger)) | D1:GDX | 12 (legacy calendar hold) | — | -34,154 / — | -45,031 / — | — |
| `rc1-f7d3f2dd6218990a` (control: C24 T0 reference (final); control: C24 T0 reference (pre-trigger)) | D1:VGT | 15 (legacy calendar hold) | 8.1 | -22,855 / -13,495 | -21,840 / -14,987 | 4.89 % (2020-03-12) |
| `rc1-f1a8b57cb02455c3` (control: N/original) | D1:GDX | 28 (adaptive: the extended bound) | 15.9 | -33,864 / -23,515 | -47,260 / -21,116 | 6.87 % (2020-03-12) |
| `rc1-f1a8b57cb02455c3` (control: N/original) | D1:VGT | 15 (legacy calendar hold) | 12 | -22,855 / -15,917 | -21,840 / -15,631 | 3.62 % (2020-03-12) |
| `a2e385640ca61012` (control: New L0 literal (its own Growth)) | D1:GDX | 13 (legacy calendar hold) | — | -30,988 / — | -42,725 / — | — |
| `a2e385640ca61012` (control: New L0 literal (its own Growth)) | D1:VGT | 15 (legacy calendar hold) | — | -22,855 / — | -21,840 / — | — |

Across all 418 members and both D1 books: worst in-sample unprotected hold-window loss -39,444 (D1:GDX, entry 2020-02-24); the month of each (member, book) worst window: 2020-03 512, 2020-02 193, 2020-01 131.

