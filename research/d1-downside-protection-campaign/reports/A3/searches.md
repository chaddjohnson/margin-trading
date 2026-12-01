# Assignment 3 — searches (sealed search records)

Requested = archive hits + device evaluations; cap = the jobs’ deterministic lane caps; a cap share near 100 % is budget-bound, not convergence.

| Job | Lanes | Requested | Cap | Share | Fresh | Hits | Wall s | Req/s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| C19-T0-broad-base | 24 | 719,537 | 2,160,000 | 33.3 % | 716,696 | 2,689 | 599 | 1,202 |
| C19-T0-broad-r1 | 12 | 347,955 | 1,080,000 | 32.2 % | 346,527 | 1,385 | 420 | 828 |
| C19-T0-broad-r2 | 12 | 365,086 | 1,080,000 | 33.8 % | 363,545 | 1,456 | 462 | 791 |
| C19-T0-refine-base | 12 | 911,750 | 2,244,000 | 40.6 % | 861,083 | 50,612 | 1,048 | 870 |
| C19-T1-broad-base | 18 | 548,836 | 1,620,000 | 33.9 % | 546,780 | 1,975 | 563 | 975 |
| C19-T1-broad-r1 | 7 | 214,335 | 630,000 | 34.0 % | 213,539 | 761 | 401 | 535 |
| C19-T1-broad-r2 | 5 | 149,781 | 450,000 | 33.3 % | 149,216 | 549 | 347 | 431 |
| C19-T1-refine-base | 9 | 624,271 | 1,683,000 | 37.1 % | 617,689 | 6,212 | 883 | 707 |
| C19-T1V-broad-base | 16 | 483,426 | 1,440,000 | 33.6 % | 481,590 | 1,735 | 534 | 904 |
| C19-T1V-broad-r1 | 8 | 243,150 | 720,000 | 33.8 % | 242,109 | 935 | 401 | 607 |
| C19-T1V-broad-r2 | 7 | 218,865 | 630,000 | 34.7 % | 218,017 | 804 | 438 | 499 |
| C19-T1V-refine-base | 8 | 575,388 | 1,496,000 | 38.5 % | 570,306 | 4,860 | 930 | 619 |
| C19-T3-broad-base | 6 | 178,604 | 540,000 | 33.1 % | 177,907 | 669 | 343 | 521 |
| C19-T3-broad-r1 | 2 | 59,400 | 180,000 | 33.0 % | 59,169 | 217 | 331 | 179 |
| C19-T3-broad-r2 | 2 | 59,429 | 180,000 | 33.0 % | 59,206 | 218 | 301 | 197 |
| C19-T3-refine-base | 3 | 208,584 | 561,000 | 37.2 % | 206,431 | 2,097 | 722 | 289 |
| C19-T4-broad-base | 6 | 178,037 | 540,000 | 33.0 % | 177,327 | 691 | 335 | 532 |
| C19-T4-broad-r1 | 3 | 89,253 | 270,000 | 33.1 % | 88,888 | 345 | 325 | 274 |
| C19-T4-broad-r2 | 3 | 94,629 | 270,000 | 35.0 % | 94,285 | 328 | 363 | 261 |
| C19-T4-refine-base | 3 | 221,375 | 561,000 | 39.5 % | 219,356 | 1,957 | 758 | 292 |
| C19-T5-broad-base | 18 | 542,202 | 1,620,000 | 33.5 % | 540,013 | 2,119 | 540 | 1,004 |
| C19-T5-broad-r1 | 8 | 245,058 | 720,000 | 34.0 % | 244,056 | 964 | 424 | 578 |
| C19-T5-broad-r2 | 5 | 151,500 | 450,000 | 33.7 % | 150,920 | 557 | 358 | 423 |
| C19-T5-refine-base | 9 | 626,239 | 1,683,000 | 37.2 % | 620,919 | 5,087 | 931 | 673 |
| C19-T6-broad-base | 6 | 179,417 | 540,000 | 33.2 % | 178,742 | 644 | 342 | 525 |
| C19-T6-broad-r1 | 3 | 89,059 | 270,000 | 33.0 % | 88,686 | 353 | 308 | 289 |
| C19-T6-broad-r2 | 1 | 29,388 | 90,000 | 32.7 % | 29,246 | 142 | 296 | 99 |
| C19-T6-refine-base | 3 | 196,920 | 561,000 | 35.1 % | 195,632 | 1,240 | 649 | 304 |
| C19-T7-broad-base | 14 | 422,178 | 1,260,000 | 33.5 % | 420,524 | 1,570 | 339 | 1,246 |
| C19-T7-broad-r1 | 7 | 213,469 | 630,000 | 33.9 % | 212,569 | 861 | 350 | 610 |
| C19-T7-broad-r2 | 5 | 158,502 | 450,000 | 35.2 % | 157,880 | 599 | 351 | 451 |
| C19-T7-refine-base | 7 | 499,414 | 1,309,000 | 38.2 % | 495,362 | 3,914 | 844 | 592 |

Total requested: 9,845,037 over 252 lanes.

## Strata (union of every lane of the stratum at the cutoff and kind)

| Cutoff | Kind | Stratum | Lanes | Union points | Union HV | Best robust | Best centre net | Replicate disagreement | Stops |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| C19 | broad | T0/r2-neither | 12 | 82 | 2,586,554,908 | 110,046 | 135,355 | 14.5 % (> 10 %) | 8× triggers not met; 4× class trigger only beyond NL0's cap |
| C19 | broad | T0/r2-VGT-stop | 12 | 88 | 2,812,432,454 | 124,311 | 156,939 | 26.5 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C19 | broad | T0/r2-GDX-stop | 12 | 89 | 3,017,359,956 | 141,812 | 170,682 | 36.8 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C19 | broad | T0/r2-both-stops | 12 | 80 | 2,511,028,678 | 109,224 | 139,470 | 16.2 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C19 | refine | T0/r2-neither | 3 | 31 | 2,950,277,574 | 131,645 | 165,767 | 3.4 % | 2× triggers not met; 1× class trigger only beyond NL0's cap |
| C19 | refine | T0/r2-VGT-stop | 3 | 30 | 3,231,918,374 | 147,577 | 170,455 | 5.5 % | 3× class trigger only beyond NL0's cap |
| C19 | refine | T0/r2-GDX-stop | 3 | 29 | 3,336,427,539 | 158,316 | 178,156 | 3.1 % | 3× class trigger only beyond NL0's cap |
| C19 | refine | T0/r2-both-stops | 3 | 32 | 3,307,535,752 | 152,697 | 181,972 | 3.5 % | 3× class trigger only beyond NL0's cap |
| C19 | broad | T1/GDX/clamp | 4 | 27 | 2,413,507,009 | 114,221 | 125,936 | 12.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1/VGT/clamp | 2 | 14 | 2,036,230,880 | 101,978 | 108,692 | 11.8 % (> 10 %) | 2× class trigger only beyond NL0's cap |
| C19 | broad | T1/both/clamp | 2 | 12 | 2,030,920,839 | 91,556 | 106,254 | 3.3 % | 2× class trigger only beyond NL0's cap |
| C19 | broad | T1/GDX/full | 3 | 22 | 2,689,078,148 | 126,149 | 143,319 | 21.0 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T1/VGT/full | 4 | 28 | 2,602,570,243 | 116,946 | 145,545 | 17.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1/both/full | 4 | 30 | 2,788,648,421 | 127,402 | 141,841 | 30.2 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1/GDX/market | 4 | 29 | 2,260,762,875 | 98,384 | 116,648 | 5.7 % | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1/VGT/market | 4 | 27 | 2,554,916,500 | 114,269 | 156,550 | 22.7 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1/both/market | 3 | 21 | 1,870,358,271 | 104,682 | 116,557 | 9.4 % | 3× class trigger only beyond NL0's cap |
| C19 | refine | T1/GDX/clamp | 1 | 8 | 2,572,574,665 | 121,222 | 144,150 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/VGT/clamp | 1 | 8 | 2,721,853,636 | 125,993 | 143,864 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/both/clamp | 1 | 10 | 2,619,161,353 | 125,921 | 153,536 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/GDX/full | 1 | 9 | 2,894,924,240 | 135,502 | 166,326 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/VGT/full | 1 | 8 | 2,763,227,546 | 144,825 | 171,570 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/both/full | 1 | 10 | 3,166,589,286 | 152,563 | 177,105 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/GDX/market | 1 | 10 | 2,409,959,788 | 106,926 | 125,339 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/VGT/market | 1 | 9 | 2,900,517,948 | 146,385 | 172,656 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1/both/market | 1 | 8 | 2,422,366,876 | 111,352 | 126,865 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T1V/GDX/ret | 3 | 20 | 2,150,046,801 | 101,403 | 111,126 | 9.8 % | 3× class trigger only beyond NL0's cap |
| C19 | broad | T1V/GDX/atr | 4 | 27 | 2,687,557,758 | 122,855 | 136,934 | 21.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/VGT/ret | 4 | 29 | 2,354,688,842 | 117,627 | 139,575 | 7.2 % | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/VGT/atr | 4 | 27 | 2,322,840,453 | 105,498 | 121,568 | 14.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/both/ret | 4 | 28 | 2,466,508,836 | 107,612 | 134,789 | 16.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/both/atr | 4 | 28 | 2,433,177,178 | 131,267 | 167,767 | 25.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/both/GDXret-VGTatr | 4 | 27 | 2,590,372,732 | 122,502 | 129,889 | 19.4 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T1V/both/GDXatr-VGTret | 4 | 29 | 2,625,990,364 | 124,560 | 141,839 | 23.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | refine | T1V/GDX/ret | 1 | 8 | 2,284,263,200 | 103,233 | 116,762 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/GDX/atr | 1 | 9 | 2,694,942,279 | 139,098 | 170,141 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/VGT/ret | 1 | 10 | 3,305,618,073 | 153,999 | 169,501 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/VGT/atr | 1 | 9 | 2,875,834,191 | 142,150 | 160,284 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/both/ret | 1 | 8 | 2,827,883,829 | 129,890 | 143,840 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/both/atr | 1 | 9 | 3,108,663,153 | 151,562 | 184,854 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/both/GDXret-VGTatr | 1 | 8 | 3,060,987,247 | 134,277 | 150,403 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T1V/both/GDXatr-VGTret | 1 | 9 | 2,686,939,905 | 149,475 | 170,783 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T3/GDX | 4 | 27 | 2,439,974,789 | 116,567 | 147,163 | 18.8 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T3/VGT | 2 | 13 | 2,021,153,984 | 96,939 | 112,983 | 3.6 % | 2× class trigger only beyond NL0's cap |
| C19 | broad | T3/both | 4 | 28 | 2,608,806,860 | 119,306 | 122,050 | 17.7 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | refine | T3/GDX | 1 | 9 | 3,229,618,388 | 150,926 | 167,866 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T3/VGT | 1 | 7 | 2,376,635,220 | 106,912 | 117,006 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T3/both | 1 | 10 | 3,042,431,872 | 134,987 | 159,330 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T4/adaptive/GDX | 4 | 31 | 2,289,756,630 | 114,711 | 137,722 | 13.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T4/adaptive/VGT | 4 | 25 | 2,483,499,348 | 119,637 | 161,634 | 24.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T4/adaptive/both | 4 | 27 | 2,714,409,926 | 130,928 | 168,984 | 29.2 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | refine | T4/adaptive/GDX | 1 | 9 | 3,030,602,072 | 148,761 | 173,983 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T4/adaptive/VGT | 1 | 8 | 2,969,448,715 | 150,947 | 176,928 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T4/adaptive/both | 1 | 8 | 3,263,553,477 | 154,337 | 173,456 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T5/upCloses/GDX | 3 | 22 | 2,528,244,189 | 116,708 | 137,760 | 18.1 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T5/upCloses/VGT | 4 | 30 | 2,742,268,831 | 129,397 | 155,752 | 26.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T5/upCloses/both | 4 | 28 | 2,448,165,583 | 111,710 | 133,991 | 13.5 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T5/sma/GDX | 3 | 19 | 2,172,337,422 | 96,122 | 121,939 | 9.1 % | 3× class trigger only beyond NL0's cap |
| C19 | broad | T5/sma/VGT | 2 | 15 | 2,162,287,918 | 125,148 | 142,042 | 3.8 % | 2× class trigger only beyond NL0's cap |
| C19 | broad | T5/sma/both | 4 | 28 | 2,385,594,687 | 121,914 | 139,328 | 21.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T5/rebound/GDX | 4 | 29 | 2,202,426,219 | 110,168 | 136,823 | 14.0 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T5/rebound/VGT | 3 | 20 | 2,534,550,449 | 110,512 | 131,754 | 19.8 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T5/rebound/both | 4 | 30 | 2,956,628,147 | 134,720 | 142,304 | 27.5 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | refine | T5/upCloses/GDX | 1 | 10 | 2,930,879,792 | 143,908 | 179,556 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/upCloses/VGT | 1 | 9 | 3,159,799,612 | 151,615 | 170,636 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/upCloses/both | 1 | 8 | 2,800,738,827 | 126,881 | 143,221 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/sma/GDX | 1 | 11 | 3,047,508,244 | 137,330 | 167,787 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/sma/VGT | 1 | 8 | 3,074,524,312 | 153,705 | 175,004 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/sma/both | 1 | 10 | 3,130,425,276 | 149,955 | 171,247 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/rebound/GDX | 1 | 11 | 3,159,765,295 | 146,064 | 161,441 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/rebound/VGT | 1 | 11 | 2,997,503,927 | 142,676 | 163,608 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T5/rebound/both | 1 | 11 | 3,292,361,573 | 152,359 | 173,404 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T6/cooldown/GDX | 4 | 31 | 2,901,305,531 | 127,416 | 143,656 | 21.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T6/cooldown/VGT | 3 | 21 | 2,659,306,670 | 120,103 | 135,207 | 22.3 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T6/cooldown/both | 3 | 21 | 2,661,048,889 | 121,943 | 133,796 | 14.6 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | refine | T6/cooldown/GDX | 1 | 10 | 2,914,473,898 | 129,629 | 148,489 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T6/cooldown/VGT | 1 | 9 | 2,980,235,899 | 142,260 | 161,543 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T6/cooldown/both | 1 | 9 | 2,939,364,047 | 137,415 | 152,539 | — | 1× class trigger only beyond NL0's cap |
| C19 | broad | T7/A1 | 3 | 20 | 2,200,137,110 | 121,395 | 148,640 | 20.4 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T7/A3 | 4 | 26 | 2,314,328,633 | 99,218 | 119,425 | 12.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T7/B | 4 | 29 | 2,222,306,197 | 104,377 | 135,489 | 4.8 % | 4× class trigger only beyond NL0's cap |
| C19 | broad | T7/A1+B | 4 | 29 | 2,303,346,581 | 97,700 | 116,441 | 8.6 % | 4× class trigger only beyond NL0's cap |
| C19 | broad | T7/A3+B | 4 | 26 | 2,474,068,581 | 109,754 | 131,771 | 10.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | broad | T7/A1+A3+B | 3 | 20 | 2,599,641,057 | 128,955 | 151,860 | 19.6 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C19 | broad | T7/A1+A3 | 4 | 28 | 2,901,914,636 | 131,244 | 155,790 | 28.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C19 | refine | T7/A1 | 1 | 8 | 3,119,114,773 | 154,666 | 173,537 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/A3 | 1 | 8 | 2,372,407,298 | 108,152 | 125,057 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/B | 1 | 11 | 2,864,317,330 | 136,120 | 169,005 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/A1+B | 1 | 9 | 2,372,787,078 | 104,016 | 117,596 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/A3+B | 1 | 10 | 3,166,715,098 | 153,177 | 183,520 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/A1+A3+B | 1 | 11 | 3,072,302,968 | 153,390 | 173,662 | — | 1× class trigger only beyond NL0's cap |
| C19 | refine | T7/A1+A3 | 1 | 8 | 3,055,253,054 | 146,505 | 169,381 | — | 1× class trigger only beyond NL0's cap |
