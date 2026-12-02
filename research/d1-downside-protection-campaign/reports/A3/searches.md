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
| C21-T0-broad-base | 24 | 687,803 | 2,160,000 | 31.8 % | 685,095 | 2,592 | 794 | 866 |
| C21-T0-broad-r1 | 12 | 331,264 | 1,080,000 | 30.7 % | 329,819 | 1,394 | 566 | 585 |
| C21-T0-broad-r2 | 12 | 344,486 | 1,080,000 | 31.9 % | 343,097 | 1,341 | 557 | 618 |
| C21-T0-refine-base | 12 | 890,074 | 2,244,000 | 39.7 % | 836,941 | 53,018 | 1,170 | 761 |
| C21-T1-broad-base | 18 | 515,890 | 1,620,000 | 31.8 % | 513,983 | 1,811 | 672 | 767 |
| C21-T1-broad-r1 | 6 | 176,793 | 540,000 | 32.7 % | 176,148 | 604 | 551 | 321 |
| C21-T1-broad-r2 | 3 | 87,395 | 270,000 | 32.4 % | 87,087 | 299 | 452 | 193 |
| C21-T1-refine-base | 9 | 626,962 | 1,683,000 | 37.3 % | 621,803 | 4,921 | 1,100 | 570 |
| C21-T1V-broad-base | 16 | 467,954 | 1,440,000 | 32.5 % | 466,164 | 1,713 | 658 | 711 |
| C21-T1V-broad-r1 | 8 | 235,181 | 720,000 | 32.7 % | 234,299 | 841 | 592 | 397 |
| C21-T1V-broad-r2 | 5 | 143,480 | 450,000 | 31.9 % | 142,891 | 563 | 505 | 284 |
| C21-T1V-refine-base | 8 | 560,068 | 1,496,000 | 37.4 % | 554,873 | 4,931 | 1,112 | 504 |
| C21-T3-broad-base | 6 | 173,188 | 540,000 | 32.1 % | 172,507 | 667 | 489 | 354 |
| C21-T3-broad-r1 | 3 | 85,744 | 270,000 | 31.8 % | 85,385 | 346 | 464 | 185 |
| C21-T3-broad-r2 | 2 | 61,118 | 180,000 | 34.0 % | 60,851 | 262 | 520 | 117 |
| C21-T3-refine-base | 3 | 212,743 | 561,000 | 37.9 % | 208,799 | 3,910 | 921 | 231 |
| C21-T4-broad-base | 6 | 172,514 | 540,000 | 31.9 % | 171,829 | 654 | 460 | 375 |
| C21-T4-broad-r1 | 2 | 57,967 | 180,000 | 32.2 % | 57,742 | 220 | 433 | 134 |
| C21-T4-broad-r2 | 2 | 56,342 | 180,000 | 31.3 % | 56,127 | 210 | 471 | 120 |
| C21-T4-refine-base | 3 | 213,819 | 561,000 | 38.1 % | 212,034 | 1,701 | 897 | 238 |
| C21-T5-broad-base | 18 | 519,213 | 1,620,000 | 32.1 % | 517,258 | 1,909 | 736 | 705 |
| C21-T5-broad-r1 | 7 | 205,538 | 630,000 | 32.6 % | 204,696 | 800 | 592 | 347 |
| C21-T5-broad-r2 | 1 | 29,186 | 90,000 | 32.4 % | 29,080 | 100 | 424 | 69 |
| C21-T5-refine-base | 9 | 626,278 | 1,683,000 | 37.2 % | 620,702 | 5,173 | 1,158 | 541 |
| C21-T6-broad-base | 6 | 171,698 | 540,000 | 31.8 % | 171,010 | 670 | 465 | 369 |
| C21-T6-broad-r1 | 2 | 56,665 | 180,000 | 31.5 % | 56,447 | 213 | 440 | 129 |
| C21-T6-refine-base | 3 | 210,078 | 561,000 | 37.4 % | 208,277 | 1,719 | 905 | 232 |
| C21-T7-broad-base | 14 | 407,181 | 1,260,000 | 32.3 % | 405,518 | 1,601 | 477 | 854 |
| C21-T7-broad-r1 | 5 | 148,158 | 450,000 | 32.9 % | 147,612 | 512 | 392 | 378 |
| C21-T7-broad-r2 | 3 | 92,042 | 270,000 | 34.1 % | 91,666 | 333 | 316 | 291 |
| C21-T7-refine-base | 7 | 503,495 | 1,309,000 | 38.5 % | 499,202 | 4,111 | 1,015 | 496 |
| C23-T0-broad-base | 24 | 602,308 | 2,160,000 | 27.9 % | 599,279 | 2,867 | 925 | 651 |
| C23-T0-broad-r1 | 12 | 297,939 | 1,080,000 | 27.6 % | 296,516 | 1,366 | 767 | 389 |
| C23-T0-broad-r2 | 12 | 307,672 | 1,080,000 | 28.5 % | 306,221 | 1,395 | 749 | 411 |
| C23-T0-refine-base | 12 | 866,702 | 2,244,000 | 38.6 % | 805,799 | 60,669 | 1,504 | 576 |
| C23-T1-broad-base | 18 | 459,674 | 1,620,000 | 28.4 % | 457,625 | 1,939 | 845 | 544 |
| C23-T1-broad-r1 | 7 | 184,207 | 630,000 | 29.2 % | 183,368 | 810 | 710 | 259 |
| C23-T1-broad-r2 | 4 | 101,042 | 360,000 | 28.1 % | 100,572 | 452 | 598 | 169 |
| C23-T1-refine-base | 9 | 607,525 | 1,683,000 | 36.1 % | 599,537 | 7,769 | 1,356 | 448 |
| C23-T1V-broad-base | 16 | 408,549 | 1,440,000 | 28.4 % | 406,654 | 1,810 | 741 | 551 |
| C23-T1V-broad-r1 | 7 | 179,217 | 630,000 | 28.4 % | 178,408 | 751 | 640 | 280 |
| C23-T1V-broad-r2 | 4 | 105,541 | 360,000 | 29.3 % | 105,080 | 442 | 691 | 153 |
| C23-T1V-refine-base | 8 | 565,702 | 1,496,000 | 37.8 % | 560,163 | 5,329 | 1,448 | 391 |
| C23-T3-broad-base | 6 | 155,239 | 540,000 | 28.7 % | 154,408 | 802 | 599 | 259 |
| C23-T3-broad-r1 | 2 | 50,064 | 180,000 | 27.8 % | 49,848 | 205 | 581 | 86 |
| C23-T3-broad-r2 | 1 | 26,814 | 90,000 | 29.8 % | 26,622 | 182 | 560 | 48 |
| C23-T3-refine-base | 3 | 199,835 | 561,000 | 35.6 % | 195,209 | 4,569 | 1,162 | 172 |
| C23-T4-broad-base | 6 | 152,071 | 540,000 | 28.2 % | 151,339 | 674 | 577 | 264 |
| C23-T4-broad-r1 | 1 | 25,616 | 90,000 | 28.5 % | 25,515 | 96 | 532 | 48 |
| C23-T4-refine-base | 3 | 203,864 | 561,000 | 36.3 % | 201,265 | 2,490 | 1,133 | 180 |
| C23-T5-broad-base | 18 | 465,574 | 1,620,000 | 28.7 % | 463,366 | 2,081 | 859 | 542 |
| C23-T5-broad-r1 | 6 | 157,169 | 540,000 | 29.1 % | 156,464 | 674 | 724 | 217 |
| C23-T5-broad-r2 | 4 | 104,600 | 360,000 | 29.1 % | 104,082 | 487 | 679 | 154 |
| C23-T5-refine-base | 9 | 606,977 | 1,683,000 | 36.1 % | 599,197 | 7,511 | 1,421 | 427 |
| C23-T6-broad-base | 6 | 152,144 | 540,000 | 28.2 % | 151,387 | 729 | 572 | 266 |
| C23-T6-broad-r1 | 3 | 73,544 | 270,000 | 27.2 % | 73,158 | 377 | 569 | 129 |
| C23-T6-broad-r2 | 1 | 27,355 | 90,000 | 30.4 % | 27,204 | 144 | 585 | 47 |
| C23-T6-refine-base | 3 | 204,864 | 561,000 | 36.5 % | 201,090 | 3,692 | 1,193 | 172 |
| C23-T7-broad-base | 14 | 372,315 | 1,260,000 | 29.5 % | 370,520 | 1,692 | 576 | 646 |
| C23-T7-broad-r1 | 7 | 188,002 | 630,000 | 29.8 % | 187,193 | 774 | 574 | 327 |
| C23-T7-broad-r2 | 4 | 115,033 | 360,000 | 32.0 % | 114,499 | 507 | 408 | 282 |
| C23-T7-refine-base | 7 | 500,562 | 1,309,000 | 38.2 % | 491,843 | 8,569 | 1,407 | 356 |
| C24-T0-broad-base | 48 | 1,178,031 | 4,320,000 | 27.3 % | 1,172,201 | 5,564 | 1,395 | 844 |
| C24-T0-broad-r1 | 12 | 304,374 | 1,080,000 | 28.2 % | 302,865 | 1,398 | 798 | 381 |
| C24-T0-broad-r2 | 12 | 298,788 | 1,080,000 | 27.7 % | 297,360 | 1,368 | 845 | 354 |
| C24-T0-informed-base | 24 | 1,567,584 | 4,104,000 | 38.2 % | 1,424,105 | 142,901 | 1,843 | 851 |
| C24-T0-informed-r1 | 12 | 765,217 | 2,052,000 | 37.3 % | 700,247 | 64,415 | 1,607 | 476 |
| C24-T0-informed-r2 | 12 | 747,106 | 2,052,000 | 36.4 % | 682,191 | 64,344 | 1,362 | 549 |
| C24-T0-refine-base | 24 | 1,881,269 | 4,488,000 | 41.9 % | 1,732,961 | 147,979 | 2,445 | 769 |
| C24-T1-broad-base | 36 | 940,461 | 3,240,000 | 29.0 % | 936,184 | 4,059 | 1,215 | 774 |
| C24-T1-broad-r1 | 2 | 53,893 | 180,000 | 29.9 % | 53,655 | 226 | 622 | 87 |
| C24-T1-broad-r2 | 1 | 31,926 | 90,000 | 35.5 % | 31,754 | 152 | 673 | 47 |
| C24-T1-informed-base | 18 | 1,320,078 | 3,078,000 | 42.9 % | 1,267,888 | 52,096 | 1,717 | 769 |
| C24-T1-informed-r1 | 5 | 362,302 | 855,000 | 42.4 % | 354,921 | 7,372 | 1,352 | 268 |
| C24-T1-informed-r2 | 3 | 217,749 | 513,000 | 42.4 % | 215,438 | 2,305 | 1,304 | 167 |
| C24-T1-refine-base | 18 | 1,236,328 | 3,366,000 | 36.7 % | 1,156,174 | 79,831 | 1,837 | 673 |
| C24-T1V-broad-base | 32 | 846,608 | 2,880,000 | 29.4 % | 842,645 | 3,701 | 1,190 | 711 |
| C24-T1V-broad-r1 | 3 | 81,748 | 270,000 | 30.3 % | 81,397 | 322 | 752 | 109 |
| C24-T1V-broad-r2 | 1 | 25,199 | 90,000 | 28.0 % | 25,085 | 98 | 642 | 39 |
| C24-T1V-informed-base | 16 | 1,190,595 | 2,736,000 | 43.5 % | 1,141,266 | 49,153 | 1,657 | 718 |
| C24-T1V-informed-r1 | 3 | 220,416 | 513,000 | 43.0 % | 217,867 | 2,495 | 1,264 | 174 |
| C24-T1V-refine-base | 16 | 1,125,436 | 2,992,000 | 37.6 % | 1,051,078 | 74,029 | 1,806 | 623 |
| C24-T3-broad-base | 12 | 312,571 | 1,080,000 | 28.9 % | 311,065 | 1,449 | 793 | 394 |
| C24-T3-broad-r1 | 1 | 25,549 | 90,000 | 28.4 % | 25,429 | 117 | 599 | 43 |
| C24-T3-broad-r2 | 1 | 24,361 | 90,000 | 27.1 % | 24,238 | 117 | 615 | 40 |
| C24-T3-informed-base | 6 | 434,139 | 1,026,000 | 42.3 % | 419,084 | 15,006 | 1,288 | 337 |
| C24-T3-informed-r1 | 1 | 72,016 | 171,000 | 42.1 % | 71,295 | 721 | 1,237 | 58 |
| C24-T3-refine-base | 6 | 410,565 | 1,122,000 | 36.6 % | 376,502 | 33,988 | 1,351 | 304 |
| C24-T4-broad-base | 12 | 307,995 | 1,080,000 | 28.5 % | 306,480 | 1,421 | 741 | 416 |
| C24-T4-broad-r1 | 1 | 23,957 | 90,000 | 26.6 % | 23,848 | 109 | 597 | 40 |
| C24-T4-informed-base | 6 | 443,083 | 1,026,000 | 43.2 % | 427,612 | 15,447 | 1,287 | 344 |
| C24-T4-informed-r1 | 2 | 149,460 | 342,000 | 43.7 % | 148,109 | 1,345 | 1,283 | 116 |
| C24-T4-informed-r2 | 1 | 75,646 | 171,000 | 44.2 % | 75,019 | 626 | 1,249 | 61 |
| C24-T4-refine-base | 6 | 405,633 | 1,122,000 | 36.2 % | 375,960 | 29,542 | 1,338 | 303 |
| C24-T5-broad-base | 36 | 926,914 | 3,240,000 | 28.6 % | 922,444 | 4,227 | 1,292 | 717 |
| C24-T5-broad-r1 | 4 | 101,149 | 360,000 | 28.1 % | 100,683 | 435 | 660 | 153 |
| C24-T5-broad-r2 | 2 | 52,298 | 180,000 | 29.1 % | 52,060 | 233 | 630 | 83 |
| C24-T5-informed-base | 18 | 1,328,918 | 3,078,000 | 43.2 % | 1,275,952 | 52,925 | 1,792 | 742 |
| C24-T5-informed-r1 | 3 | 221,856 | 513,000 | 43.2 % | 219,384 | 2,454 | 1,319 | 168 |
| C24-T5-refine-base | 18 | 1,261,180 | 3,366,000 | 37.5 % | 1,166,402 | 94,522 | 1,866 | 676 |
| C24-T6-broad-base | 12 | 306,733 | 1,080,000 | 28.4 % | 305,229 | 1,410 | 784 | 391 |
| C24-T6-broad-r1 | 3 | 74,434 | 270,000 | 27.6 % | 74,065 | 361 | 630 | 118 |
| C24-T6-broad-r2 | 1 | 25,378 | 90,000 | 28.2 % | 25,258 | 113 | 574 | 44 |
| C24-T6-informed-base | 6 | 442,029 | 1,026,000 | 43.1 % | 413,682 | 28,330 | 1,253 | 353 |
| C24-T6-informed-r1 | 1 | 72,853 | 171,000 | 42.6 % | 71,755 | 1,098 | 1,195 | 61 |
| C24-T6-informed-r2 | 1 | 72,155 | 171,000 | 42.2 % | 71,605 | 550 | 1,096 | 66 |
| C24-T6-refine-base | 6 | 411,178 | 1,122,000 | 36.6 % | 388,623 | 22,408 | 1,354 | 304 |
| C24-T7-broad-base | 28 | 740,593 | 2,520,000 | 29.4 % | 737,098 | 3,335 | 1,146 | 646 |
| C24-T7-broad-r1 | 3 | 78,967 | 270,000 | 29.2 % | 78,633 | 323 | 595 | 133 |
| C24-T7-broad-r2 | 1 | 28,317 | 90,000 | 31.5 % | 28,189 | 122 | 573 | 49 |
| C24-T7-informed-base | 14 | 1,068,661 | 2,394,000 | 44.6 % | 1,018,077 | 50,500 | 1,647 | 649 |
| C24-T7-informed-r1 | 5 | 385,497 | 855,000 | 45.1 % | 379,587 | 5,898 | 1,261 | 306 |
| C24-T7-refine-base | 14 | 974,865 | 2,618,000 | 37.2 % | 911,076 | 63,538 | 1,627 | 599 |

Total requested: 53,037,132 over 1253 lanes.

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
| C21 | broad | T0/r2-neither | 12 | 91 | 4,537,455,614 | 212,827 | 249,964 | 10.9 % (> 10 %) | 5× triggers not met; 7× class trigger only beyond NL0's cap |
| C21 | broad | T0/r2-VGT-stop | 12 | 88 | 4,385,757,854 | 211,710 | 247,593 | 14.3 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C21 | broad | T0/r2-GDX-stop | 12 | 86 | 4,644,319,432 | 219,690 | 254,673 | 15.6 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C21 | broad | T0/r2-both-stops | 12 | 90 | 4,509,486,427 | 214,553 | 243,216 | 12.4 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C21 | refine | T0/r2-neither | 3 | 25 | 4,924,135,494 | 230,223 | 253,641 | 1.0 % | 3× triggers not met |
| C21 | refine | T0/r2-VGT-stop | 3 | 30 | 4,843,408,758 | 227,857 | 266,450 | 1.6 % | 3× class trigger only beyond NL0's cap |
| C21 | refine | T0/r2-GDX-stop | 3 | 25 | 4,973,408,573 | 232,709 | 258,191 | 0.6 % | 3× class trigger only beyond NL0's cap |
| C21 | refine | T0/r2-both-stops | 3 | 26 | 4,892,983,762 | 230,226 | 263,223 | 2.9 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1/GDX/clamp | 4 | 31 | 3,937,367,511 | 203,353 | 244,768 | 5.3 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1/VGT/clamp | 3 | 24 | 3,770,559,671 | 194,901 | 236,075 | 2.3 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1/both/clamp | 2 | 14 | 4,132,908,928 | 211,401 | 230,604 | 5.9 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T1/GDX/full | 2 | 15 | 4,270,790,536 | 213,887 | 233,515 | 10.9 % (> 10 %) | 2× class trigger only beyond NL0's cap |
| C21 | broad | T1/VGT/full | 4 | 30 | 4,297,013,878 | 213,938 | 260,998 | 10.8 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1/both/full | 3 | 23 | 4,219,712,119 | 200,699 | 248,537 | 5.2 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1/GDX/market | 2 | 16 | 3,857,413,029 | 201,818 | 231,321 | 3.3 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T1/VGT/market | 4 | 30 | 3,948,576,113 | 202,738 | 252,467 | 4.1 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1/both/market | 3 | 23 | 3,741,544,336 | 206,240 | 237,442 | 7.0 % | 3× class trigger only beyond NL0's cap |
| C21 | refine | T1/GDX/clamp | 1 | 10 | 4,239,001,444 | 211,072 | 263,045 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/VGT/clamp | 1 | 11 | 4,141,172,473 | 213,114 | 250,515 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/both/clamp | 1 | 9 | 4,462,919,761 | 222,286 | 246,663 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/GDX/full | 1 | 8 | 4,526,156,971 | 225,667 | 252,537 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/VGT/full | 1 | 11 | 4,606,244,003 | 219,983 | 263,233 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/both/full | 1 | 10 | 4,763,110,083 | 224,939 | 259,893 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/GDX/market | 1 | 9 | 4,711,289,709 | 221,600 | 248,331 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/VGT/market | 1 | 10 | 4,261,712,572 | 215,084 | 261,680 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1/both/market | 1 | 10 | 4,519,986,708 | 225,360 | 248,790 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T1V/GDX/ret | 4 | 30 | 4,006,981,106 | 208,442 | 247,295 | 9.1 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1V/GDX/atr | 3 | 23 | 3,628,913,440 | 200,059 | 238,601 | 3.3 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1V/VGT/ret | 4 | 28 | 3,676,705,895 | 201,181 | 240,595 | 7.3 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1V/VGT/atr | 4 | 29 | 3,854,933,567 | 202,146 | 241,483 | 7.3 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1V/both/ret | 4 | 29 | 3,831,274,439 | 200,411 | 237,003 | 4.4 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T1V/both/atr | 3 | 23 | 4,076,926,245 | 215,109 | 243,091 | 7.4 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1V/both/GDXret-VGTatr | 3 | 20 | 3,731,775,858 | 203,859 | 239,762 | 4.4 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T1V/both/GDXatr-VGTret | 4 | 29 | 3,833,426,005 | 199,272 | 237,346 | 6.2 % | 4× class trigger only beyond NL0's cap |
| C21 | refine | T1V/GDX/ret | 1 | 9 | 4,274,686,457 | 213,129 | 261,212 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/GDX/atr | 1 | 9 | 3,999,782,848 | 206,573 | 250,661 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/VGT/ret | 1 | 9 | 4,493,089,488 | 218,215 | 254,389 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/VGT/atr | 1 | 8 | 4,856,723,875 | 228,136 | 255,835 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/both/ret | 1 | 10 | 4,183,272,357 | 212,881 | 252,909 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/both/atr | 1 | 9 | 4,480,068,570 | 223,894 | 259,602 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/both/GDXret-VGTatr | 1 | 9 | 4,221,798,082 | 215,902 | 268,053 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T1V/both/GDXatr-VGTret | 1 | 10 | 4,288,036,844 | 220,672 | 249,224 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T3/GDX | 4 | 28 | 4,027,853,001 | 200,825 | 240,446 | 5.0 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T3/VGT | 3 | 23 | 3,566,086,318 | 199,309 | 244,249 | 6.7 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T3/both | 4 | 32 | 3,956,900,146 | 205,024 | 237,495 | 12.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C21 | refine | T3/GDX | 1 | 10 | 4,589,625,617 | 220,038 | 250,131 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T3/VGT | 1 | 11 | 4,171,370,005 | 208,458 | 253,874 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T3/both | 1 | 8 | 4,327,147,323 | 217,454 | 244,170 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T4/adaptive/GDX | 2 | 16 | 3,933,005,128 | 207,072 | 237,908 | 2.9 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T4/adaptive/VGT | 4 | 29 | 3,822,627,105 | 198,222 | 241,641 | 7.6 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T4/adaptive/both | 4 | 29 | 3,835,560,589 | 209,573 | 251,324 | 6.5 % | 4× class trigger only beyond NL0's cap |
| C21 | refine | T4/adaptive/GDX | 1 | 9 | 4,532,761,466 | 228,163 | 254,413 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T4/adaptive/VGT | 1 | 8 | 4,592,389,673 | 218,454 | 253,947 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T4/adaptive/both | 1 | 8 | 4,568,856,085 | 214,102 | 257,445 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T5/upCloses/GDX | 2 | 16 | 4,042,687,050 | 201,562 | 231,799 | 5.5 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T5/upCloses/VGT | 3 | 20 | 3,636,762,698 | 195,824 | 227,665 | 4.3 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/upCloses/both | 3 | 22 | 3,618,527,876 | 200,022 | 242,496 | 2.8 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/sma/GDX | 3 | 22 | 4,076,843,264 | 210,568 | 233,113 | 8.2 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/sma/VGT | 3 | 24 | 4,219,539,652 | 217,063 | 238,194 | 3.4 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/sma/both | 4 | 28 | 4,086,749,923 | 204,223 | 249,957 | 4.0 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T5/rebound/GDX | 3 | 23 | 4,339,723,726 | 216,372 | 241,256 | 7.4 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/rebound/VGT | 3 | 23 | 4,199,563,854 | 199,689 | 242,813 | 7.7 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T5/rebound/both | 2 | 16 | 3,888,512,187 | 201,114 | 234,669 | 1.5 % | 2× class trigger only beyond NL0's cap |
| C21 | refine | T5/upCloses/GDX | 1 | 9 | 4,108,749,180 | 205,116 | 265,487 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/upCloses/VGT | 1 | 8 | 4,552,475,771 | 223,294 | 252,536 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/upCloses/both | 1 | 9 | 4,014,388,213 | 212,563 | 267,730 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/sma/GDX | 1 | 10 | 4,805,518,446 | 225,181 | 251,995 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/sma/VGT | 1 | 10 | 4,814,065,207 | 226,792 | 252,288 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/sma/both | 1 | 8 | 4,647,679,219 | 217,779 | 264,448 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/rebound/GDX | 1 | 9 | 4,519,176,216 | 225,167 | 256,139 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/rebound/VGT | 1 | 8 | 4,778,813,785 | 224,981 | 252,723 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T5/rebound/both | 1 | 10 | 4,139,552,731 | 212,716 | 251,966 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T6/cooldown/GDX | 3 | 21 | 3,959,906,890 | 196,938 | 229,171 | 4.4 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T6/cooldown/VGT | 2 | 15 | 4,319,878,462 | 201,697 | 241,371 | 3.5 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T6/cooldown/both | 3 | 23 | 4,392,300,396 | 208,860 | 234,707 | 7.9 % | 3× class trigger only beyond NL0's cap |
| C21 | refine | T6/cooldown/GDX | 1 | 10 | 4,359,019,189 | 205,084 | 249,062 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T6/cooldown/VGT | 1 | 8 | 4,455,278,131 | 208,266 | 244,129 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T6/cooldown/both | 1 | 10 | 4,711,260,071 | 223,844 | 249,289 | — | 1× class trigger only beyond NL0's cap |
| C21 | broad | T7/A1 | 4 | 29 | 3,855,626,470 | 202,125 | 250,634 | 9.1 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T7/A3 | 3 | 22 | 3,941,200,655 | 203,551 | 243,001 | 6.5 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T7/B | 2 | 16 | 4,002,555,492 | 205,788 | 240,953 | 6.2 % | 2× class trigger only beyond NL0's cap |
| C21 | broad | T7/A1+B | 3 | 21 | 3,760,313,182 | 196,176 | 222,825 | 1.0 % | 3× class trigger only beyond NL0's cap |
| C21 | broad | T7/A3+B | 4 | 31 | 4,203,917,358 | 207,478 | 237,684 | 2.9 % | 4× class trigger only beyond NL0's cap |
| C21 | broad | T7/A1+A3+B | 4 | 31 | 4,106,184,921 | 219,163 | 249,100 | 15.0 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C21 | broad | T7/A1+A3 | 2 | 15 | 3,629,204,239 | 196,163 | 246,843 | 1.8 % | 2× class trigger only beyond NL0's cap |
| C21 | refine | T7/A1 | 1 | 10 | 4,332,242,659 | 218,361 | 251,274 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/A3 | 1 | 10 | 4,654,995,166 | 227,342 | 258,491 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/B | 1 | 9 | 4,786,899,350 | 224,029 | 253,886 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/A1+B | 1 | 8 | 4,236,095,334 | 209,603 | 251,441 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/A3+B | 1 | 11 | 4,835,931,429 | 228,207 | 258,055 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/A1+A3+B | 1 | 8 | 4,641,911,200 | 227,034 | 254,523 | — | 1× class trigger only beyond NL0's cap |
| C21 | refine | T7/A1+A3 | 1 | 8 | 4,211,049,388 | 217,532 | 259,883 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T0/r2-neither | 12 | 89 | 4,192,958,675 | 212,993 | 254,961 | 15.6 % (> 10 %) | 5× triggers not met; 7× class trigger only beyond NL0's cap |
| C23 | broad | T0/r2-VGT-stop | 12 | 93 | 4,014,717,502 | 205,056 | 258,709 | 7.8 % | 11× class trigger only beyond NL0's cap; 1× triggers not met |
| C23 | broad | T0/r2-GDX-stop | 12 | 88 | 4,272,638,508 | 223,424 | 294,172 | 19.4 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C23 | broad | T0/r2-both-stops | 12 | 88 | 4,032,177,824 | 200,450 | 282,242 | 10.5 % (> 10 %) | 12× class trigger only beyond NL0's cap |
| C23 | refine | T0/r2-neither | 3 | 30 | 4,764,995,024 | 225,573 | 295,528 | 3.7 % | 3× triggers not met |
| C23 | refine | T0/r2-VGT-stop | 3 | 33 | 4,580,759,603 | 247,274 | 313,080 | 6.5 % | 3× class trigger only beyond NL0's cap |
| C23 | refine | T0/r2-GDX-stop | 3 | 27 | 4,321,426,928 | 230,379 | 299,725 | 2.7 % | 3× class trigger only beyond NL0's cap |
| C23 | refine | T0/r2-both-stops | 3 | 34 | 4,610,367,427 | 244,713 | 312,544 | 7.9 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1/GDX/clamp | 2 | 14 | 3,291,262,583 | 186,964 | 220,875 | 3.5 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T1/VGT/clamp | 4 | 29 | 3,839,209,861 | 198,312 | 253,164 | 4.8 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1/both/clamp | 4 | 32 | 3,712,676,196 | 215,638 | 281,535 | 10.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1/GDX/full | 4 | 31 | 3,949,221,663 | 200,753 | 247,538 | 10.4 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1/VGT/full | 3 | 20 | 4,015,945,681 | 221,529 | 259,871 | 14.5 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1/both/full | 4 | 29 | 3,931,303,475 | 194,668 | 240,930 | 7.0 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1/GDX/market | 2 | 14 | 3,521,595,918 | 185,374 | 240,958 | 2.4 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T1/VGT/market | 3 | 20 | 3,694,350,105 | 188,466 | 271,338 | 3.1 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1/both/market | 3 | 24 | 3,341,964,912 | 211,492 | 263,946 | 4.5 % | 3× class trigger only beyond NL0's cap |
| C23 | refine | T1/GDX/clamp | 1 | 10 | 4,161,038,781 | 224,599 | 291,553 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/VGT/clamp | 1 | 11 | 4,377,138,798 | 228,288 | 294,822 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/both/clamp | 1 | 12 | 4,688,445,712 | 251,058 | 316,812 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/GDX/full | 1 | 9 | 4,721,294,904 | 244,032 | 299,267 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/VGT/full | 1 | 12 | 5,334,937,784 | 262,259 | 334,467 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/both/full | 1 | 11 | 4,546,209,598 | 238,635 | 293,056 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/GDX/market | 1 | 9 | 4,225,395,526 | 210,850 | 274,346 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/VGT/market | 1 | 10 | 4,437,642,457 | 234,083 | 320,228 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1/both/market | 1 | 8 | 4,458,210,750 | 236,074 | 317,012 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T1V/GDX/ret | 4 | 29 | 3,672,457,611 | 207,573 | 255,767 | 16.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1V/GDX/atr | 4 | 30 | 3,545,042,505 | 195,733 | 270,748 | 5.8 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1V/VGT/ret | 3 | 23 | 3,205,935,244 | 207,014 | 261,475 | 9.0 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1V/VGT/atr | 4 | 27 | 3,723,104,970 | 214,759 | 265,540 | 16.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T1V/both/ret | 2 | 15 | 3,449,346,600 | 190,629 | 255,626 | 0.3 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T1V/both/atr | 3 | 20 | 3,617,815,677 | 197,901 | 246,072 | 7.0 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1V/both/GDXret-VGTatr | 3 | 23 | 3,547,210,492 | 208,862 | 251,199 | 6.7 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T1V/both/GDXatr-VGTret | 4 | 27 | 3,323,535,534 | 196,140 | 254,487 | 7.6 % | 4× class trigger only beyond NL0's cap |
| C23 | refine | T1V/GDX/ret | 1 | 10 | 4,643,292,783 | 246,904 | 296,493 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/GDX/atr | 1 | 11 | 4,236,713,443 | 235,858 | 295,365 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/VGT/ret | 1 | 10 | 4,209,878,696 | 226,933 | 299,866 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/VGT/atr | 1 | 12 | 4,582,156,355 | 246,414 | 323,837 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/both/ret | 1 | 11 | 4,714,088,700 | 237,083 | 292,780 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/both/atr | 1 | 12 | 4,148,232,600 | 208,281 | 284,675 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/both/GDXret-VGTatr | 1 | 10 | 4,723,553,968 | 247,803 | 295,066 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T1V/both/GDXatr-VGTret | 1 | 9 | 4,442,885,308 | 242,833 | 315,728 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T3/GDX | 2 | 16 | 3,706,748,635 | 196,209 | 243,703 | 3.8 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T3/VGT | 3 | 22 | 4,376,590,778 | 230,466 | 270,563 | 11.5 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C23 | broad | T3/both | 4 | 29 | 3,887,916,683 | 211,664 | 258,253 | 14.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | refine | T3/GDX | 1 | 11 | 4,042,621,521 | 207,557 | 273,093 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T3/VGT | 1 | 9 | 4,884,654,599 | 256,833 | 307,084 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T3/both | 1 | 8 | 4,720,574,418 | 251,582 | 296,583 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T4/adaptive/GDX | 2 | 16 | 3,335,284,907 | 191,287 | 257,943 | 0.4 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T4/adaptive/VGT | 3 | 23 | 3,638,309,632 | 192,530 | 266,619 | 3.1 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T4/adaptive/both | 2 | 15 | 2,881,029,212 | 190,509 | 225,333 | 1.2 % | 2× class trigger only beyond NL0's cap |
| C23 | refine | T4/adaptive/GDX | 1 | 10 | 4,223,300,858 | 222,139 | 294,300 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T4/adaptive/VGT | 1 | 10 | 4,325,986,105 | 230,174 | 289,217 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T4/adaptive/both | 1 | 10 | 3,809,741,429 | 218,199 | 289,242 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T5/upCloses/GDX | 4 | 30 | 3,788,472,969 | 199,250 | 262,986 | 7.6 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T5/upCloses/VGT | 2 | 14 | 3,508,946,266 | 197,887 | 257,437 | 3.2 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T5/upCloses/both | 4 | 32 | 3,537,229,788 | 202,936 | 262,918 | 10.2 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T5/sma/GDX | 4 | 30 | 3,803,536,416 | 198,217 | 259,662 | 11.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T5/sma/VGT | 2 | 13 | 3,682,406,786 | 196,616 | 248,003 | 1.0 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T5/sma/both | 4 | 29 | 3,979,923,934 | 227,315 | 279,015 | 15.8 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T5/rebound/GDX | 2 | 15 | 3,638,011,535 | 192,547 | 258,354 | 0.9 % | 2× class trigger only beyond NL0's cap |
| C23 | broad | T5/rebound/VGT | 3 | 21 | 3,279,418,377 | 195,594 | 246,355 | 9.9 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T5/rebound/both | 3 | 24 | 3,497,881,557 | 196,826 | 238,400 | 4.2 % | 3× class trigger only beyond NL0's cap |
| C23 | refine | T5/upCloses/GDX | 1 | 10 | 3,913,717,390 | 203,872 | 280,813 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/upCloses/VGT | 1 | 10 | 4,378,888,039 | 236,967 | 308,091 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/upCloses/both | 1 | 10 | 4,085,781,972 | 233,280 | 308,968 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/sma/GDX | 1 | 10 | 4,129,221,863 | 220,325 | 289,991 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/sma/VGT | 1 | 11 | 4,373,927,754 | 236,884 | 272,508 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/sma/both | 1 | 12 | 4,431,233,479 | 255,977 | 316,138 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/rebound/GDX | 1 | 12 | 4,868,192,943 | 244,561 | 288,487 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/rebound/VGT | 1 | 10 | 4,167,661,244 | 221,235 | 286,691 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T5/rebound/both | 1 | 11 | 4,511,418,890 | 228,037 | 282,349 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T6/cooldown/GDX | 3 | 22 | 3,840,601,504 | 206,620 | 246,309 | 9.9 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T6/cooldown/VGT | 3 | 23 | 4,103,014,724 | 210,130 | 253,724 | 12.1 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C23 | broad | T6/cooldown/both | 4 | 27 | 4,150,370,473 | 212,008 | 248,792 | 14.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | refine | T6/cooldown/GDX | 1 | 11 | 4,065,248,325 | 235,552 | 300,076 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T6/cooldown/VGT | 1 | 11 | 4,375,815,255 | 226,038 | 276,705 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T6/cooldown/both | 1 | 12 | 3,924,442,433 | 237,503 | 285,329 | — | 1× class trigger only beyond NL0's cap |
| C23 | broad | T7/A1 | 4 | 27 | 3,637,724,366 | 207,193 | 266,979 | 14.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T7/A3 | 3 | 22 | 3,366,405,380 | 189,727 | 256,373 | 4.5 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T7/B | 4 | 29 | 3,598,301,661 | 194,114 | 243,410 | 7.2 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T7/A1+B | 4 | 29 | 4,009,157,098 | 204,020 | 255,814 | 10.0 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C23 | broad | T7/A3+B | 3 | 21 | 3,713,791,808 | 186,618 | 223,650 | 5.2 % | 3× class trigger only beyond NL0's cap |
| C23 | broad | T7/A1+A3+B | 4 | 32 | 3,898,768,191 | 201,395 | 276,239 | 8.5 % | 4× class trigger only beyond NL0's cap |
| C23 | broad | T7/A1+A3 | 3 | 21 | 3,646,751,381 | 207,899 | 259,799 | 13.9 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C23 | refine | T7/A1 | 1 | 10 | 4,721,441,684 | 245,642 | 315,256 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/A3 | 1 | 10 | 4,729,454,556 | 232,358 | 296,072 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/B | 1 | 11 | 4,265,383,470 | 229,588 | 281,079 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/A1+B | 1 | 10 | 4,436,909,815 | 224,747 | 293,424 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/A3+B | 1 | 12 | 4,335,257,138 | 221,031 | 297,322 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/A1+A3+B | 1 | 11 | 4,226,607,720 | 212,832 | 284,624 | — | 1× class trigger only beyond NL0's cap |
| C23 | refine | T7/A1+A3 | 1 | 11 | 4,836,346,168 | 249,402 | 291,229 | — | 1× class trigger only beyond NL0's cap |
| C24 | broad | T0/r2-neither | 18 | 131 | 4,636,016,502 | 241,702 | 276,792 | 18.7 % (> 10 %) | 9× triggers not met; 9× class trigger only beyond NL0's cap |
| C24 | broad | T0/r2-VGT-stop | 18 | 132 | 4,967,733,809 | 251,661 | 285,207 | 19.2 % (> 10 %) | 18× class trigger only beyond NL0's cap |
| C24 | broad | T0/r2-GDX-stop | 18 | 131 | 4,646,242,320 | 237,802 | 285,681 | 20.7 % (> 10 %) | 18× class trigger only beyond NL0's cap |
| C24 | broad | T0/r2-both-stops | 18 | 133 | 5,069,301,330 | 251,047 | 306,211 | 16.1 % (> 10 %) | 18× class trigger only beyond NL0's cap |
| C24 | informed | T0/r2-neither | 12 | 98 | 5,296,716,092 | 297,041 | 392,126 | 11.7 % (> 10 %) | 12× triggers not met |
| C24 | informed | T0/r2-VGT-stop | 12 | 98 | 5,359,416,941 | 296,597 | 392,177 | 15.8 % (> 10 %) | 6× triggers not met; 6× class trigger only beyond NL0's cap |
| C24 | informed | T0/r2-GDX-stop | 12 | 96 | 5,601,974,527 | 295,144 | 391,852 | 16.8 % (> 10 %) | 6× triggers not met; 6× class trigger only beyond NL0's cap |
| C24 | informed | T0/r2-both-stops | 12 | 91 | 5,584,014,724 | 295,183 | 391,852 | 7.0 % | 12× class trigger only beyond NL0's cap |
| C24 | refine | T0/r2-neither | 6 | 57 | 5,244,484,057 | 260,390 | 333,237 | 5.3 % | 5× triggers not met; 1× class trigger only beyond NL0's cap |
| C24 | refine | T0/r2-VGT-stop | 6 | 64 | 5,575,647,382 | 279,799 | 335,462 | 9.3 % | 6× class trigger only beyond NL0's cap |
| C24 | refine | T0/r2-GDX-stop | 6 | 59 | 5,843,693,047 | 288,855 | 343,231 | 13.9 % (> 10 %) | 6× class trigger only beyond NL0's cap |
| C24 | refine | T0/r2-both-stops | 6 | 62 | 5,722,130,733 | 277,506 | 334,929 | 4.9 % | 6× class trigger only beyond NL0's cap |
| C24 | broad | T1/GDX/clamp | 4 | 30 | 3,858,439,447 | 225,664 | 267,868 | 8.9 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/VGT/clamp | 4 | 30 | 3,865,262,611 | 210,061 | 266,283 | 9.8 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/both/clamp | 4 | 27 | 3,989,788,642 | 205,911 | 258,712 | 1.8 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/GDX/full | 4 | 27 | 4,248,527,702 | 218,576 | 264,217 | 7.9 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/VGT/full | 4 | 29 | 4,545,538,312 | 233,331 | 295,582 | 14.3 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/both/full | 4 | 30 | 4,140,220,651 | 210,391 | 293,088 | 5.7 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/GDX/market | 6 | 44 | 4,030,751,753 | 213,768 | 278,018 | 10.1 % (> 10 %) | 6× class trigger only beyond NL0's cap |
| C24 | broad | T1/VGT/market | 4 | 27 | 4,225,475,847 | 210,312 | 267,533 | 2.9 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1/both/market | 5 | 37 | 4,253,862,469 | 229,390 | 297,340 | 8.3 % | 5× class trigger only beyond NL0's cap |
| C24 | informed | T1/GDX/clamp | 3 | 26 | 5,459,158,190 | 295,710 | 391,852 | 15.2 % (> 10 %) | 3× class trigger only beyond NL0's cap |
| C24 | informed | T1/VGT/clamp | 4 | 36 | 5,498,159,814 | 298,728 | 391,852 | 3.5 % | 4× class trigger only beyond NL0's cap |
| C24 | informed | T1/both/clamp | 3 | 23 | 5,388,156,545 | 290,466 | 391,974 | 3.4 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T1/GDX/full | 4 | 36 | 5,581,481,118 | 295,676 | 394,414 | 15.9 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | informed | T1/VGT/full | 2 | 19 | 5,072,696,085 | 290,728 | 392,455 | 1.8 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1/both/full | 2 | 18 | 5,177,389,473 | 290,709 | 392,652 | 0.4 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1/GDX/market | 4 | 32 | 5,493,719,925 | 294,574 | 391,852 | 1.7 % | 4× class trigger only beyond NL0's cap |
| C24 | informed | T1/VGT/market | 2 | 18 | 5,254,453,943 | 287,641 | 392,177 | 0.1 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1/both/market | 2 | 18 | 5,161,955,010 | 288,444 | 394,500 | 0.1 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/GDX/clamp | 2 | 22 | 5,159,985,394 | 257,250 | 322,351 | 5.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/VGT/clamp | 2 | 20 | 5,094,486,657 | 258,652 | 328,572 | 0.1 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/both/clamp | 2 | 22 | 5,086,165,633 | 253,192 | 315,871 | 2.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/GDX/full | 2 | 21 | 4,676,650,072 | 238,802 | 296,526 | 3.9 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/VGT/full | 2 | 23 | 5,120,606,587 | 266,016 | 314,834 | 8.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/both/full | 2 | 20 | 4,755,280,533 | 231,482 | 305,149 | 1.7 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/GDX/market | 2 | 21 | 5,294,666,650 | 255,207 | 330,569 | 1.4 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/VGT/market | 2 | 19 | 4,834,445,752 | 241,760 | 324,336 | 2.8 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1/both/market | 2 | 22 | 5,370,270,826 | 274,937 | 348,473 | 5.0 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T1V/GDX/ret | 4 | 31 | 4,069,923,442 | 210,949 | 284,276 | 4.7 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1V/GDX/atr | 4 | 31 | 4,163,841,787 | 219,685 | 287,865 | 6.9 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1V/VGT/ret | 4 | 27 | 4,376,510,210 | 234,933 | 263,992 | 16.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1V/VGT/atr | 6 | 46 | 4,174,583,026 | 225,663 | 302,792 | 9.0 % | 6× class trigger only beyond NL0's cap |
| C24 | broad | T1V/both/ret | 5 | 36 | 3,910,074,563 | 222,966 | 280,614 | 10.9 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T1V/both/atr | 5 | 39 | 4,140,950,307 | 221,989 | 276,188 | 11.3 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T1V/both/GDXret-VGTatr | 4 | 31 | 3,855,328,988 | 208,271 | 262,775 | 7.6 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T1V/both/GDXatr-VGTret | 4 | 31 | 3,987,479,701 | 227,365 | 281,744 | 14.1 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | informed | T1V/GDX/ret | 3 | 26 | 5,382,324,471 | 287,967 | 391,985 | 1.7 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T1V/GDX/atr | 2 | 19 | 5,026,806,768 | 295,647 | 391,852 | 1.1 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1V/VGT/ret | 2 | 17 | 5,084,102,356 | 291,404 | 391,852 | 0.6 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1V/VGT/atr | 3 | 26 | 5,369,160,894 | 291,190 | 391,852 | 3.4 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T1V/both/ret | 2 | 18 | 5,112,305,474 | 289,567 | 391,852 | 3.4 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1V/both/atr | 2 | 19 | 5,162,362,732 | 285,248 | 391,852 | 1.2 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T1V/both/GDXret-VGTatr | 3 | 27 | 5,455,020,418 | 289,591 | 392,177 | 5.8 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T1V/both/GDXatr-VGTret | 2 | 19 | 5,496,984,266 | 292,906 | 391,852 | 1.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/GDX/ret | 2 | 17 | 5,133,373,666 | 260,704 | 333,276 | 3.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/GDX/atr | 2 | 21 | 4,957,637,033 | 255,991 | 322,840 | 1.8 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/VGT/ret | 2 | 22 | 5,171,707,382 | 271,801 | 316,647 | 4.7 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/VGT/atr | 2 | 22 | 5,249,623,858 | 267,186 | 342,486 | 3.6 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/both/ret | 2 | 19 | 5,411,241,644 | 273,069 | 334,394 | 0.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/both/atr | 2 | 21 | 5,243,148,777 | 258,874 | 307,129 | 7.3 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/both/GDXret-VGTatr | 2 | 22 | 4,906,968,887 | 251,638 | 313,847 | 3.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T1V/both/GDXatr-VGTret | 2 | 22 | 5,186,515,047 | 261,352 | 322,907 | 3.5 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T3/GDX | 4 | 31 | 4,497,439,311 | 229,695 | 286,572 | 13.2 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T3/VGT | 6 | 41 | 4,027,058,720 | 209,211 | 257,922 | 7.7 % | 6× class trigger only beyond NL0's cap |
| C24 | broad | T3/both | 4 | 31 | 3,903,597,047 | 204,904 | 243,571 | 9.5 % | 4× class trigger only beyond NL0's cap |
| C24 | informed | T3/GDX | 3 | 25 | 5,469,678,511 | 293,073 | 393,214 | 2.6 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T3/VGT | 2 | 16 | 5,351,105,921 | 288,433 | 392,125 | 2.2 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T3/both | 2 | 18 | 5,317,097,306 | 293,153 | 392,414 | 1.6 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T3/GDX | 2 | 23 | 5,288,679,922 | 250,225 | 335,185 | 1.2 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T3/VGT | 2 | 19 | 4,983,723,661 | 256,558 | 317,961 | 2.8 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T3/both | 2 | 22 | 4,892,358,300 | 239,654 | 301,122 | 2.3 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T4/adaptive/GDX | 4 | 28 | 3,681,936,826 | 237,980 | 273,253 | 15.0 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T4/adaptive/VGT | 5 | 33 | 4,268,440,516 | 242,126 | 295,924 | 15.2 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T4/adaptive/both | 4 | 29 | 3,660,240,648 | 206,344 | 257,225 | 3.1 % | 4× class trigger only beyond NL0's cap |
| C24 | informed | T4/adaptive/GDX | 3 | 27 | 5,110,209,351 | 292,875 | 392,319 | 1.1 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T4/adaptive/VGT | 2 | 17 | 4,933,914,023 | 295,664 | 391,852 | 0.3 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T4/adaptive/both | 4 | 36 | 5,587,308,364 | 293,225 | 391,767 | 4.3 % | 4× class trigger only beyond NL0's cap |
| C24 | refine | T4/adaptive/GDX | 2 | 21 | 4,644,593,916 | 263,293 | 328,104 | 1.1 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T4/adaptive/VGT | 2 | 19 | 4,990,086,784 | 255,054 | 359,235 | 2.9 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T4/adaptive/both | 2 | 22 | 5,185,859,547 | 262,424 | 334,335 | 2.0 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T5/upCloses/GDX | 4 | 30 | 4,233,764,742 | 252,029 | 299,240 | 21.7 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T5/upCloses/VGT | 5 | 36 | 4,082,305,323 | 212,516 | 258,607 | 8.5 % | 5× class trigger only beyond NL0's cap |
| C24 | broad | T5/upCloses/both | 4 | 30 | 3,668,009,350 | 229,374 | 273,036 | 15.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T5/sma/GDX | 5 | 38 | 4,573,763,003 | 234,804 | 263,653 | 10.7 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T5/sma/VGT | 4 | 29 | 3,953,285,144 | 208,875 | 260,361 | 7.8 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T5/sma/both | 6 | 44 | 3,976,788,042 | 214,668 | 284,546 | 4.5 % | 6× class trigger only beyond NL0's cap |
| C24 | broad | T5/rebound/GDX | 6 | 45 | 4,296,511,536 | 230,768 | 279,432 | 13.4 % (> 10 %) | 6× class trigger only beyond NL0's cap |
| C24 | broad | T5/rebound/VGT | 4 | 30 | 3,934,542,153 | 227,050 | 267,432 | 10.4 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T5/rebound/both | 4 | 30 | 4,037,746,614 | 224,084 | 290,185 | 12.6 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | informed | T5/upCloses/GDX | 3 | 27 | 5,229,135,142 | 293,399 | 389,880 | 1.8 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T5/upCloses/VGT | 2 | 18 | 5,386,749,006 | 294,157 | 391,852 | 2.3 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T5/upCloses/both | 3 | 27 | 5,221,892,317 | 294,153 | 389,281 | 1.0 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T5/sma/GDX | 3 | 29 | 5,005,364,437 | 286,094 | 386,526 | 1.7 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T5/sma/VGT | 2 | 16 | 5,329,637,923 | 285,766 | 391,852 | 2.2 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T5/sma/both | 2 | 19 | 5,206,120,698 | 294,945 | 385,124 | 0.6 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T5/rebound/GDX | 2 | 21 | 5,205,729,275 | 286,366 | 392,208 | 0.5 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T5/rebound/VGT | 2 | 16 | 4,956,266,999 | 285,443 | 391,852 | 4.4 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T5/rebound/both | 2 | 21 | 4,895,300,530 | 285,005 | 391,314 | 1.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/upCloses/GDX | 2 | 18 | 5,157,669,954 | 273,965 | 356,209 | 1.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/upCloses/VGT | 2 | 20 | 4,620,827,393 | 232,803 | 328,365 | 2.3 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/upCloses/both | 2 | 19 | 4,815,382,064 | 251,050 | 328,715 | 0.8 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/sma/GDX | 2 | 22 | 5,401,387,748 | 276,250 | 346,418 | 10.4 % (> 10 %) | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/sma/VGT | 2 | 20 | 4,788,744,552 | 254,091 | 326,410 | 2.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/sma/both | 2 | 20 | 4,860,436,667 | 257,031 | 308,709 | 6.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/rebound/GDX | 2 | 19 | 5,350,172,152 | 270,156 | 342,430 | 7.4 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/rebound/VGT | 2 | 19 | 4,767,737,970 | 248,382 | 312,958 | 1.8 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T5/rebound/both | 2 | 21 | 4,694,562,238 | 238,664 | 312,169 | 0.8 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T6/cooldown/GDX | 5 | 36 | 4,671,978,316 | 243,740 | 291,381 | 20.9 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T6/cooldown/VGT | 6 | 44 | 4,662,816,972 | 235,452 | 269,820 | 18.5 % (> 10 %) | 6× class trigger only beyond NL0's cap |
| C24 | broad | T6/cooldown/both | 5 | 36 | 4,501,571,268 | 220,275 | 288,084 | 9.0 % | 5× class trigger only beyond NL0's cap |
| C24 | informed | T6/cooldown/GDX | 2 | 21 | 5,317,287,453 | 281,743 | 391,003 | 1.6 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T6/cooldown/VGT | 4 | 36 | 5,293,243,737 | 298,470 | 391,852 | 13.8 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | informed | T6/cooldown/both | 2 | 19 | 5,067,059,113 | 288,847 | 389,988 | 4.7 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T6/cooldown/GDX | 2 | 22 | 5,051,370,975 | 254,760 | 356,306 | 2.4 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T6/cooldown/VGT | 2 | 22 | 5,382,066,919 | 266,589 | 297,023 | 8.3 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T6/cooldown/both | 2 | 22 | 4,950,771,363 | 253,704 | 336,293 | 5.4 % | 2× class trigger only beyond NL0's cap |
| C24 | broad | T7/A1 | 4 | 29 | 4,305,292,921 | 252,730 | 294,972 | 14.5 % (> 10 %) | 4× class trigger only beyond NL0's cap |
| C24 | broad | T7/A3 | 5 | 36 | 4,194,917,634 | 229,185 | 295,779 | 13.4 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T7/B | 4 | 32 | 4,226,516,530 | 227,915 | 273,611 | 9.0 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T7/A1+B | 5 | 39 | 4,177,983,949 | 231,844 | 272,473 | 11.2 % (> 10 %) | 5× class trigger only beyond NL0's cap |
| C24 | broad | T7/A3+B | 4 | 32 | 3,978,230,881 | 207,530 | 288,223 | 5.2 % | 4× class trigger only beyond NL0's cap |
| C24 | broad | T7/A1+A3+B | 6 | 44 | 3,994,041,479 | 213,582 | 278,685 | 7.8 % | 6× class trigger only beyond NL0's cap |
| C24 | broad | T7/A1+A3 | 4 | 32 | 4,365,491,057 | 226,719 | 287,735 | 7.7 % | 4× class trigger only beyond NL0's cap |
| C24 | informed | T7/A1 | 2 | 18 | 5,240,196,811 | 289,278 | 397,453 | 0.8 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T7/A3 | 3 | 28 | 5,602,339,522 | 295,545 | 391,447 | 3.8 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T7/B | 3 | 26 | 5,537,234,492 | 293,657 | 392,208 | 1.8 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T7/A1+B | 3 | 28 | 5,431,711,217 | 287,747 | 391,935 | 3.0 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T7/A3+B | 2 | 19 | 5,367,878,107 | 285,504 | 390,958 | 2.9 % | 2× class trigger only beyond NL0's cap |
| C24 | informed | T7/A1+A3+B | 3 | 29 | 5,396,431,073 | 281,804 | 390,654 | 2.4 % | 3× class trigger only beyond NL0's cap |
| C24 | informed | T7/A1+A3 | 3 | 26 | 5,675,210,065 | 293,278 | 391,536 | 3.4 % | 3× class trigger only beyond NL0's cap |
| C24 | refine | T7/A1 | 2 | 20 | 5,298,388,158 | 269,739 | 359,021 | 1.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/A3 | 2 | 23 | 5,586,966,040 | 273,118 | 332,858 | 4.9 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/B | 2 | 18 | 5,038,041,330 | 261,327 | 328,493 | 3.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/A1+B | 2 | 19 | 5,221,716,306 | 270,228 | 332,412 | 7.5 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/A3+B | 2 | 20 | 4,698,369,057 | 231,079 | 308,978 | 1.6 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/A1+A3+B | 2 | 22 | 5,077,602,487 | 249,961 | 318,611 | 2.0 % | 2× class trigger only beyond NL0's cap |
| C24 | refine | T7/A1+A3 | 2 | 24 | 5,377,104,346 | 259,857 | 336,977 | 3.9 % | 2× class trigger only beyond NL0's cap |
