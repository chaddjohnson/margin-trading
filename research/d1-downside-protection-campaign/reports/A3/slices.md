# Assignment 3 — fold slices (sealed; development, retrospective, previously examined history)

## C19 → 2020-01-02 … 2021-12-31

| Subject | Roles | Slice net | Slice DD | Worst D1 loss in slice (marked) | Worst realized D1 | D1 lots | Nbhd median slice net | Nbhd breach share |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| C19/refine/T1/GDX/full/R201#profit | role T1/actual-profit | -797 | 30,787 | 8,245 | -7,148 | 35 | -25,445 | 86.3 % |
| C19/refine/T1/VGT/clamp/R201#profit order | role T1/robust-profit | 17,683 | 48,230 | 23,402 | -23,402 | 22 | 16,714 | 100.0 % |
| C19/broad/T1/both/full/R203#balanced | role T1/balanced | 66,703 | 22,277 | 12,916 | -12,916 | 7 | 79,791 | 0.0 % |
| C19/refine/T1V/VGT/ret/R201#robust | primary T1V; role T1V/robust-profit; role T1V/lower-D1-loss | -11,443 | 55,271 | 26,023 | -26,023 | 21 | 11,733 | 100.0 % |
| C19/refine/T1V/GDX/atr/R201#profit | role T1V/actual-profit | 86,994 | 24,755 | 9,343 | -9,343 | 38 | 72,611 | 30.1 % |
| C19/refine/T1V/VGT/atr/R201#balanced | role T1V/balanced | 107,726 | 24,376 | 11,601 | -863 | 2 | 107,043 | 9.8 % |
| C19/refine/T3/GDX/R201#profit order | role T3/actual-profit | 996 | 47,717 | 19,521 | -7,017 | 49 | 6,845 | 87.5 % |
| C19/refine/T3/both/R201#profit order | role T3/robust-profit | -40,919 | 65,743 | 22,267 | -7,748 | 20 | -29,232 | 99.6 % |
| C19/refine/T3/both/R201#balanced | role T3/balanced | 123,642 | 17,744 | 4,896 | 971 | 6 | 120,809 | 0.0 % |
| C19/refine/T4/adaptive/GDX/R201#mechanism pattern alternative | role T4/actual-profit; role T4/robust-profit | 28,845 | 49,008 | 45,603 | -18,046 | 24 | 27,660 | 100.0 % |
| C19/refine/T4/adaptive/VGT/R201#balanced | role T4/balanced | 64,827 | 17,744 | 6,519 | -4,916 | 11 | 64,080 | 0.0 % |
| C19/refine/T5/rebound/both/R201#robust | primary T5; role T5/robust-profit; role T5/lower-D1-loss | 87,796 | 44,407 | 12,993 | -1,048 | 3 | 70,664 | 100.0 % |
| C19/refine/T5/sma/both/R201#mechanism pattern alternative | role T5/actual-profit | -40,888 | 70,260 | 24,437 | -22,136 | 15 | -21,350 | 100.0 % |
| C19/refine/T5/sma/GDX/R201#balanced | role T5/balanced | 84,735 | 26,708 | 8,503 | -8,503 | 12 | 84,082 | 5.1 % |
| C19/refine/T6/cooldown/GDX/R201#robust | role T6/actual-profit; role T6/robust-profit | 22,330 | 46,005 | 21,798 | -21,798 | 11 | 21,409 | 100.0 % |
| C19/broad/T6/cooldown/GDX/R201#balanced | role T6/balanced | -12,171 | 37,844 | 14,616 | -14,616 | 5 | -6,171 | 60.5 % |
| C19/refine/T7/A1/R201#robust | primary T7; role T7/robust-profit; role T7/lower-D1-loss | -22,718 | 60,713 | 28,924 | -28,924 | 23 | 9,089 | 100.0 % |
| C19/refine/T7/B/R201#profit | role T7/actual-profit | 1,377 | 50,841 | 11,047 | -10,315 | 46 | 18,293 | 96.1 % |
| C19/refine/T7/A1+B/R201#balanced | role T7/balanced | 35,827 | 28,718 | 15,083 | -15,083 | 5 | 78,755 | 0.0 % |
| C19/refine/T0/r2-GDX-stop/R202#robust | primary T0; role T0/robust-profit; role T0/lower-D1-loss; T0 reference (final); T0 reference (pre-trigger) | -12,053 | 46,283 | 21,836 | -21,836 | 20 | 6,718 | 100.0 % |
| C19/refine/T0/r2-both-stops/R203#profit | role T0/actual-profit | -5,180 | 57,567 | 29,962 | -29,962 | 23 | 10,023 | 100.0 % |
| C19/broad/T0/r2-GDX-stop/R210#balanced | role T0/balanced | 71,627 | 24,553 | 9,231 | -308 | 4 | 58,837 | 26.6 % |
| control N/original | control N/original | 171,402 | 17,281 | 5,591 | 1,749 | 10 | 113,667 | 0.0 % |
| control New L0 (literal, its own Growth; descriptive) | control New L0 | 171,403 | 17,281 | 5,591 | 1,749 | 10 | 121,239 | 0.0 % |

## C21 → 2022-01-03 … 2023-12-29

| Subject | Roles | Slice net | Slice DD | Worst D1 loss in slice (marked) | Worst realized D1 | D1 lots | Nbhd median slice net | Nbhd breach share |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| C21/refine/T1/GDX/full/R201#robust | primary T1; role T1/robust-profit; role T1/lower-D1-loss | -18,807 | 73,672 | 11,715 | -10,044 | 12 | -2,200 | 95.7 % |
| C21/refine/T1/GDX/full/R201#profit order | role T1/actual-profit | -11,681 | 62,659 | 11,715 | -8,371 | 7 | -11,706 | 78.5 % |
| C21/refine/T1/GDX/market/R201#balanced | role T1/balanced | -11,993 | 31,942 | 11,448 | -8,349 | 7 | -7,187 | 17.2 % |
| C21/refine/T1V/VGT/atr/R201#robust | primary T1V; role T1V/actual-profit; role T1V/robust-profit; role T1V/lower-D1-loss | -38,756 | 67,680 | 10,922 | -8,553 | 9 | -34,645 | 93.8 % |
| C21/refine/T1V/VGT/atr/R201#balanced | role T1V/balanced | 1,157 | 64,952 | 13,974 | -10,963 | 13 | 4,766 | 88.3 % |
| C21/refine/T3/GDX/R201#profit | role T3/actual-profit; role T3/robust-profit; role T3/balanced | 5,290 | 46,200 | 7,553 | -7,553 | 5 | 5,128 | 74.6 % |
| C21/refine/T4/adaptive/both/R201#balanced | role T4/actual-profit; role T4/robust-profit; role T4/balanced | -7,757 | 43,181 | 11,715 | -8,258 | 14 | -521 | 71.9 % |
| C21/refine/T5/rebound/VGT/R201#balanced | primary T5; role T5/lower-D1-loss | -35,042 | 84,801 | 11,448 | -9,388 | 11 | -24,163 | 98.4 % |
| C21/refine/T5/rebound/VGT/R201#profit | role T5/actual-profit | -43,542 | 78,858 | 14,811 | -11,717 | 10 | -20,649 | 85.9 % |
| C21/refine/T5/rebound/VGT/R201#robust | role T5/robust-profit | -39,818 | 66,691 | 11,764 | -7,536 | 9 | -15,448 | 91.0 % |
| C21/refine/T5/sma/GDX/R201#balanced | role T5/balanced | -1,680 | 44,406 | 8,619 | -5,967 | 6 | 3,112 | 88.3 % |
| C21/refine/T6/cooldown/both/R201#profit order | role T6/actual-profit; role T6/robust-profit | -33,225 | 81,323 | 9,612 | -9,612 | 10 | -14,780 | 96.5 % |
| C21/refine/T6/cooldown/VGT/R201#balanced | role T6/balanced | -37,019 | 62,979 | 7,367 | -5,802 | 15 | -32,542 | 94.1 % |
| C21/refine/T7/A1+A3+B/R201#robust | primary T7; role T7/robust-profit; role T7/lower-D1-loss | -25,580 | 84,672 | 16,349 | -11,300 | 7 | -18,618 | 93.4 % |
| C21/refine/T7/A1+A3+B/R201#mechanism pattern alternative | role T7/actual-profit | -20,932 | 73,619 | 14,698 | -11,589 | 10 | -7,272 | 91.0 % |
| C21/refine/T7/A3+B/R201#balanced | role T7/balanced | 3,490 | 39,268 | 8,103 | -8,103 | 21 | 839 | 54.7 % |
| C21/refine/T0/r2-neither/R202#balanced | primary T0; role T0/balanced; role T0/lower-D1-loss | -36,979 | 82,223 | 13,429 | -13,429 | 11 | -25,945 | 99.2 % |
| C21/refine/T0/r2-neither/R201#robust | role T0/actual-profit | -11,456 | 64,239 | 11,191 | -8,083 | 10 | -8,517 | 81.6 % |
| C21/refine/T0/r2-GDX-stop/R201#robust | role T0/robust-profit; T0 reference (final); T0 reference (pre-trigger) | -21,769 | 52,953 | 10,266 | -9,169 | 12 | 5,919 | 90.2 % |
| control N/original | control N/original | 92,082 | 19,460 | 8,047 | -6,455 | 13 | 61,606 | 1.2 % |
| control New L0 (literal, its own Growth; descriptive) | control New L0 | 87,238 | 19,460 | 8,047 | -6,455 | 15 | 72,809 | 3.9 % |

## C23 → 2024-01-02 … 2024-12-31

| Subject | Roles | Slice net | Slice DD | Worst D1 loss in slice (marked) | Worst realized D1 | D1 lots | Nbhd median slice net | Nbhd breach share |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| C23/refine/T1/VGT/full/R201#robust | primary T1; role T1/robust-profit; role T1/balanced; role T1/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T1/VGT/full/R201#profit | role T1/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T1V/both/ret/R201#robust | primary T1V; role T1V/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T1V/both/GDXatr-VGTret/R201#profit | role T1V/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T1V/GDX/ret/R201#robust | role T1V/robust-profit | 18,561 | 7,939 | 529 | 3,100 | 1 | 18,119 | 0.0 % |
| C23/refine/T1V/GDX/ret/R201#balanced | role T1V/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T3/VGT/R201#robust | primary T3; role T3/robust-profit; role T3/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 10,419 | 0.0 % |
| C23/refine/T3/VGT/R201#control alternative | role T3/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T3/VGT/R201#balanced | role T3/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T4/adaptive/GDX/R201#profit | role T4/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T4/adaptive/GDX/R201#robust | role T4/robust-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T4/adaptive/VGT/R201#balanced | role T4/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T5/rebound/GDX/R201#robust | primary T5; role T5/balanced; role T5/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T5/sma/both/R201#control alternative | role T5/actual-profit | 6,133 | 14,994 | 7,742 | -7,742 | 2 | 15,461 | 0.0 % |
| C23/refine/T5/sma/both/R201#robust | role T5/robust-profit | 5,993 | 16,719 | 9,467 | -9,467 | 1 | 13,069 | 0.0 % |
| C23/refine/T6/cooldown/GDX/R201#robust | primary T6; role T6/robust-profit; role T6/lower-D1-loss | 18,561 | 7,939 | 529 | 3,100 | 1 | 17,899 | 0.0 % |
| C23/refine/T6/cooldown/GDX/R201#control alternative | role T6/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/broad/T6/cooldown/both/R201#robust | role T6/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 32.4 % |
| C23/refine/T7/A1+A3/R201#robust | primary T7; role T7/robust-profit; role T7/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T7/A1/R201#profit | role T7/actual-profit | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T7/A3/R201#balanced | role T7/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T0/r2-both-stops/R201#robust | primary T0; role T0/lower-D1-loss | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T0/r2-VGT-stop/R203#profit | role T0/actual-profit | 8,136 | 12,153 | 5,036 | -5,036 | 3 | 15,461 | 0.0 % |
| C23/refine/T0/r2-VGT-stop/R201#robust | role T0/robust-profit; T0 reference (final); T0 reference (pre-trigger) | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| C23/refine/T0/r2-neither/R201#balanced | role T0/balanced | 15,461 | 7,939 | — | — | 0 | 15,461 | 0.0 % |
| control N/original | control N/original | 44,110 | 9,106 | 438 | 28,650 | 1 | 40,286 | 0.0 % |
| control New L0 (literal, its own Growth; descriptive) | control New L0 | 44,110 | 9,106 | 438 | 28,650 | 1 | 40,392 | 0.0 % |

