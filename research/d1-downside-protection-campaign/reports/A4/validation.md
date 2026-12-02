# Assignment 4 — the formal validation (once): V1–V3 for every frozen catalog member

Formal validation (Assignment 4, once). Previously examined history (2025–2026 were examined by many earlier studies; the November 2026 episode motivated this study): descriptive V1–V3, not an untouched holdout and not chronological support.

Record: `research/d1-downside-protection-campaign/results/validation/validation.json` (sealed). Door FULL 2016-01-04 → 2026-10-30 (Priority 3's verified byte prefix); validation interval 2025-01-02 → 2026-10-30, attribution from the 2024-12-31 close; 459 sessions after the boundary; 418 members in catalog order; requested 111,188 official GPU evaluations. Label: validation on previously examined history (2025–2026): not an untouched holdout; no re-ranking, no new search.

V1 = validation P&L > 0; V2 = reset validation DD ≤ $35,000; V3 = whole-run DD (2016-01-04 → 2026-10-30) ≤ $35,000. Descriptive outcomes only: no re-ranking, re-selection, threshold, promotion or search.

## Counts

| V1 | V2 | V3 | members |
|---|---|---:|---:|
| yes | yes | yes | 402 |
| yes | yes | no | 9 |
| yes | no | no | 7 |

## By track (descriptive; catalog membership, not a ranking)

| track | members | V1 pass | V2 pass | V3 pass | all three | median validation net | min / max validation net |
|---|---|---:|---:|---:|---:|---:|---:|
| T0 | 87 | 87 | 87 | 84 | 84 | 86,766 | 41,632 / 99,710 |
| T1 | 66 | 66 | 66 | 65 | 65 | 74,406 | 30,568 / 96,775 |
| T1V | 45 | 45 | 45 | 43 | 43 | 67,773 | 36,666 / 96,775 |
| T3 | 32 | 32 | 32 | 32 | 32 | 72,439 | 36,907 / 98,542 |
| T4 | 37 | 37 | 35 | 35 | 35 | 65,103 | 44,016 / 102,146 |
| T5 | 50 | 50 | 48 | 46 | 46 | 70,711 | 34,797 / 95,164 |
| T6 | 42 | 42 | 42 | 42 | 42 | 79,600 | 30,238 / 96,775 |
| T7 | 57 | 57 | 54 | 53 | 53 | 66,478 | 19,288 / 99,755 |
| control | 2 | 2 | 2 | 2 | 2 | 96,884 | 94,670 / 96,884 |

## Named subjects (controls, C24 primaries, role holders, informed nominees, fold primaries and references)

| order | identity | roles | validation net | reset val. DD | whole net | whole DD | V1 | V2 | V3 | nbhd median val. net | nbhd p90 val. DD | D1 lots in val. | worst D1 marked loss (val.) | worst D1 realized (val.) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| M005 | `6fad423435f0…` | C24 role T0/balanced | 52,353 | 13,897 | 251,555 | 17,451 | yes | yes | yes | 53,640 | 20,016 | 3 | 5,445 | −2,008 |
| M006 | `a2e385640ca6…` | control: New L0 literal (its own Growth) | 96,884 | 20,386 | 479,605 | 20,386 | yes | yes | yes | 90,907 | 23,604 | 11 | 11,069 | −9,114 |
| M009 | `rc1-04075c8f…` | C24 primary T0; C24 role T0/lower-D1-loss; informed nominee T0/primary; informed nominee T0/lower-D1-loss | 82,381 | 23,686 | 419,386 | 23,686 | yes | yes | yes | 82,279 | 30,532 | 16 | 9,041 | −9,041 |
| M016 | `rc1-208fed63…` | C24 role T0/actual-profit; informed nominee T0/actual-profit | 86,950 | 20,386 | 478,802 | 21,695 | yes | yes | yes | 83,506 | 24,910 | 12 | 11,069 | −9,114 |
| M024 | `rc1-3c615021…` | fold primary C23 T0 | 86,869 | 17,353 | 342,211 | 25,105 | yes | yes | yes | 88,050 | 29,027 | 14 | 8,771 | −4,867 |
| M046 | `rc1-9d3c403f…` | informed nominee T0/balanced | 62,325 | 17,178 | 354,583 | 19,996 | yes | yes | yes | 61,586 | 24,396 | 9 | 8,709 | −4,691 |
| M050 | `rc1-c110b7d8…` | fold primary C21 T0 | 71,385 | 28,804 | 297,257 | 84,107 | yes | yes | no | 72,385 | 29,240 | 7 | 16,952 | −6,365 |
| M060 | `rc1-f1a8b57c…` | control: N/original | 94,670 | 20,386 | 482,701 | 20,386 | yes | yes | yes | 88,751 | 25,805 | 11 | 11,069 | −9,114 |
| M062 | `rc1-f7d3f2dd…` | C24 role T0/robust-profit; informed nominee T0/robust-profit; control: C24 T0 reference (final); control: C24 T0 reference (pre-trigger) | 80,932 | 25,486 | 406,319 | 25,486 | yes | yes | yes | 73,437 | 28,057 | 12 | 14,164 | −11,879 |
| M070 | `rc2-49b2204d…` | fold T0 reference C21 | 62,204 | 24,100 | 298,598 | 53,089 | yes | yes | no | 77,523 | 25,865 | 7 | 8,913 | −8,913 |
| M072 | `rc2-6251919d…` | fold T0 reference C23 | 74,267 | 24,146 | 364,958 | 24,146 | yes | yes | yes | 74,531 | 27,769 | 10 | 15,021 | −15,021 |
| M073 | `rc2-65abcada…` | fold primary C19 T0; fold T0 reference C19 | 64,989 | 34,014 | 251,723 | 65,342 | yes | yes | no | 69,075 | 56,102 | 10 | 19,998 | −19,998 |
| M089 | `rc3-00e3fc24…` | fold primary C19 T5 | 75,697 | 29,486 | 317,404 | 66,357 | yes | yes | no | 68,309 | 47,788 | 22 | 24,196 | −23,759 |
| M097 | `rc3-03dfaced…` | C24 primary T4; C24 role T4/lower-D1-loss; informed nominee T4/primary; informed nominee T4/lower-D1-loss | 74,032 | 30,514 | 401,549 | 30,514 | yes | yes | yes | 76,086 | 32,843 | 12 | 9,041 | −9,041 |
| M100 | `rc3-076b3771…` | C24 primary T5; C24 role T5/lower-D1-loss; informed nominee T5/primary; informed nominee T5/lower-D1-loss | 84,462 | 26,032 | 426,003 | 26,032 | yes | yes | yes | 78,363 | 32,450 | 12 | 9,041 | −9,041 |
| M112 | `rc3-0f6a3bfa…` | C24 primary T1; C24 role T1/lower-D1-loss; informed nominee T1/primary; informed nominee T1/lower-D1-loss | 78,855 | 26,458 | 431,780 | 26,458 | yes | yes | yes | 77,668 | 35,482 | 13 | 9,041 | −9,041 |
| M113 | `rc3-1009112e…` | fold primary C21 T1 | 52,425 | 27,582 | 281,880 | 75,551 | yes | yes | no | 52,493 | 29,553 | 8 | 17,297 | −9,319 |
| M126 | `rc3-17d8aa56…` | fold primary C23 T3 | 67,064 | 20,603 | 369,516 | 24,690 | yes | yes | yes | 65,236 | 25,975 | 12 | 9,554 | −7,390 |
| M131 | `rc3-1c1b11c3…` | C24 role T3/balanced | 36,907 | 28,243 | 234,212 | 28,243 | yes | yes | yes | 35,950 | 32,676 | 10 | 4,118 | −4,118 |
| M138 | `rc3-1e9f6830…` | fold primary C21 T7 | 42,985 | 24,134 | 264,929 | 86,562 | yes | yes | no | 45,809 | 26,336 | 5 | 14,978 | −11,603 |
| M145 | `rc3-24ac75e7…` | informed nominee T7/balanced | 55,086 | 26,188 | 329,320 | 26,188 | yes | yes | yes | 64,260 | 28,789 | 14 | 7,139 | −7,139 |
| M149 | `rc3-277b3b72…` | C24 primary T1V; C24 role T1V/lower-D1-loss; informed nominee T1V/primary; informed nominee T1V/lower-D1-loss | 66,318 | 25,453 | 370,048 | 25,453 | yes | yes | yes | 73,285 | 28,422 | 11 | 10,438 | −9,041 |
| M151 | `rc3-28797066…` | C24 role T1V/actual-profit; informed nominee T1V/actual-profit | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes | 84,215 | 28,634 | 11 | 11,069 | −9,114 |
| M153 | `rc3-2931e19d…` | C24 role T1/actual-profit; informed nominee T1/actual-profit | 72,612 | 28,863 | 467,112 | 28,863 | yes | yes | yes | 84,501 | 27,206 | 13 | 9,581 | −9,581 |
| M158 | `rc3-2d85a58b…` | C24 role T5/actual-profit; informed nominee T5/actual-profit | 58,534 | 30,734 | 449,847 | 30,734 | yes | yes | yes | 60,782 | 34,318 | 10 | 11,069 | −9,114 |
| M160 | `rc3-2fbcbadb…` | C24 role T6/actual-profit; informed nominee T6/actual-profit | 52,232 | 32,144 | 443,235 | 32,144 | yes | yes | yes | 55,325 | 35,702 | 8 | 8,709 | −8,326 |
| M166 | `rc3-325a380f…` | fold primary C19 T7 | 51,126 | 41,534 | 197,743 | 91,054 | yes | no | no | 65,886 | 46,574 | 22 | 25,759 | −25,759 |
| M169 | `rc3-3393c453…` | informed nominee T6/balanced | 57,865 | 25,212 | 383,113 | 25,212 | yes | yes | yes | 62,776 | 31,240 | 8 | 8,709 | −5,778 |
| M197 | `rc3-4a0c7986…` | C24 role T5/robust-profit; informed nominee T5/robust-profit | 86,088 | 20,048 | 411,833 | 22,851 | yes | yes | yes | 77,329 | 28,359 | 11 | 11,069 | −9,114 |
| M198 | `rc3-4a8a8275…` | fold primary C23 T1 | 76,840 | 15,789 | 355,899 | 22,939 | yes | yes | yes | 82,256 | 18,841 | 15 | 8,095 | −7,593 |
| M201 | `rc3-4c578941…` | fold primary C21 T1V | 36,666 | 29,376 | 267,514 | 69,580 | yes | yes | no | 39,881 | 32,543 | 6 | 8,913 | −8,913 |
| M208 | `rc3-4fd40912…` | C24 role T5/balanced | 60,521 | 23,419 | 331,079 | 23,419 | yes | yes | yes | 65,099 | 25,578 | 7 | 6,036 | −6,036 |
| M213 | `rc3-509ba507…` | informed nominee T4/balanced | 102,146 | 17,687 | 386,544 | 22,644 | yes | yes | yes | 76,263 | 29,316 | 14 | 8,323 | −4,620 |
| M237 | `rc3-61a1c792…` | C24 role T1/balanced | 56,603 | 14,671 | 257,176 | 17,744 | yes | yes | yes | 64,469 | 20,874 | 4 | 8,080 | −8,080 |
| M248 | `rc3-66591395…` | fold primary C23 T5 | 74,748 | 21,477 | 376,497 | 21,477 | yes | yes | yes | 77,913 | 21,717 | 15 | 6,894 | −6,894 |
| M256 | `rc3-71b735d8…` | informed nominee T5/balanced | 56,965 | 28,443 | 357,706 | 28,443 | yes | yes | yes | 58,493 | 32,732 | 13 | 7,390 | −7,390 |
| M257 | `rc3-71e22fdd…` | informed nominee T3/balanced | 54,246 | 15,753 | 322,789 | 17,281 | yes | yes | yes | 62,002 | 21,655 | 8 | 6,966 | −2,309 |
| M259 | `rc3-74e80c6a…` | C24 role T3/actual-profit; informed nominee T3/actual-profit | 89,778 | 18,453 | 482,992 | 21,646 | yes | yes | yes | 63,918 | 28,366 | 15 | 7,530 | −7,530 |
| M274 | `rc3-80a47332…` | C24 role T7/balanced | 19,288 | 23,764 | 198,411 | 23,764 | yes | yes | yes | 19,622 | 28,669 | 9 | 4,177 | −3,837 |
| M275 | `rc3-8122bbd7…` | informed nominee T1/balanced | 92,668 | 22,910 | 362,451 | 22,910 | yes | yes | yes | 80,494 | 28,344 | 18 | 7,108 | −7,108 |
| M277 | `rc3-834a8981…` | fold primary C23 T1V | 50,171 | 31,814 | 338,941 | 31,814 | yes | yes | yes | 51,026 | 35,768 | 16 | 6,659 | −6,659 |
| M310 | `rc3-9d13b8fb…` | C24 role T1V/robust-profit; informed nominee T1V/robust-profit | 91,643 | 20,921 | 430,755 | 20,921 | yes | yes | yes | 84,577 | 28,695 | 11 | 11,527 | −9,114 |
| M318 | `rc3-a4d6f67d…` | C24 role T4/actual-profit; informed nominee T4/actual-profit | 60,895 | 30,734 | 450,226 | 30,734 | yes | yes | yes | 75,005 | 34,085 | 10 | 11,069 | −9,114 |
| M319 | `rc3-a6b36ba8…` | fold primary C23 T6 | 96,179 | 18,251 | 378,593 | 19,882 | yes | yes | yes | 83,926 | 20,656 | 8 | 9,291 | −7,671 |
| M322 | `rc3-a76a2ce5…` | C24 role T4/robust-profit; informed nominee T4/robust-profit | 61,032 | 41,024 | 375,823 | 41,024 | yes | no | no | 68,815 | 38,246 | 9 | 14,164 | −12,838 |
| M336 | `rc3-b07d8d2f…` | fold primary C19 T1V | 71,933 | 32,528 | 259,704 | 70,203 | yes | yes | no | 71,556 | 46,869 | 16 | 24,154 | −24,154 |
| M339 | `rc3-b53d297c…` | C24 role T1/robust-profit; informed nominee T1/robust-profit | 79,981 | 27,804 | 389,433 | 27,804 | yes | yes | yes | 83,481 | 28,378 | 13 | 10,121 | −10,121 |
| M349 | `rc3-c14341bf…` | C24 role T6/balanced | 72,390 | 17,146 | 311,409 | 17,744 | yes | yes | yes | 68,363 | 19,547 | 4 | 7,418 | −2,732 |
| M358 | `rc3-c74c0028…` | C24 primary T3; C24 role T3/lower-D1-loss; informed nominee T3/primary; informed nominee T3/lower-D1-loss | 83,686 | 20,903 | 447,129 | 23,777 | yes | yes | yes | 79,356 | 25,975 | 15 | 7,390 | −7,390 |
| M359 | `rc3-c7d4b521…` | C24 role T3/robust-profit; informed nominee T3/robust-profit | 98,542 | 18,453 | 407,736 | 24,697 | yes | yes | yes | 91,052 | 23,891 | 14 | 8,771 | −4,620 |
| M364 | `rc3-d10bdd76…` | fold primary C23 T7 | 76,675 | 25,356 | 370,996 | 25,356 | yes | yes | yes | 71,880 | 27,513 | 17 | 8,747 | −8,747 |
| M374 | `rc3-dcad58d4…` | fold primary C21 T5 | 79,170 | 28,508 | 278,672 | 86,685 | yes | yes | no | 78,040 | 29,240 | 5 | 8,755 | −8,755 |
| M375 | `rc3-ddc9d909…` | C24 role T7/actual-profit; informed nominee T7/actual-profit | 76,924 | 29,518 | 474,378 | 29,518 | yes | yes | yes | 82,019 | 29,114 | 12 | 9,510 | −9,510 |
| M389 | `rc3-ebbfa215…` | C24 primary T6; C24 role T6/robust-profit; C24 role T6/lower-D1-loss; informed nominee T6/primary; informed nominee T6/robust-profit; informed nominee T6/lower-D1-loss | 87,300 | 20,181 | 428,016 | 20,666 | yes | yes | yes | 84,134 | 25,336 | 13 | 9,554 | −8,182 |
| M390 | `rc3-ec1a721b…` | C24 role T4/balanced | 44,016 | 28,094 | 397,674 | 28,094 | yes | yes | yes | 50,780 | 28,023 | 12 | 6,036 | −6,036 |
| M400 | `rc3-f64efac4…` | C24 role T1V/balanced; informed nominee T1V/balanced | 50,077 | 25,422 | 358,200 | 25,422 | yes | yes | yes | 51,175 | 28,739 | 16 | 7,530 | −7,530 |
| M413 | `rc3-feaab4e8…` | C24 primary T7; C24 role T7/robust-profit; C24 role T7/lower-D1-loss; informed nominee T7/primary; informed nominee T7/robust-profit; informed nominee T7/lower-D1-loss | 77,431 | 20,958 | 429,833 | 20,958 | yes | yes | yes | 73,894 | 23,803 | 21 | 7,579 | −7,579 |

## Every member (catalog order)

| order | identity | track | validation net | reset val. DD | whole net | whole DD | V1 | V2 | V3 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| M000 | `03f59b741f8533c3` | T0 | 92,394 | 20,386 | 435,826 | 20,386 | yes | yes | yes |
| M001 | `14d4cd6678722e07` | T0 | 95,446 | 20,386 | 467,524 | 20,386 | yes | yes | yes |
| M002 | `28bbd5df84b4324a` | T0 | 86,766 | 18,451 | 319,800 | 20,401 | yes | yes | yes |
| M003 | `3728adeca533b176` | T0 | 66,059 | 12,474 | 264,933 | 17,281 | yes | yes | yes |
| M004 | `6d7590192c3896ec` | T0 | 93,212 | 20,528 | 458,428 | 24,314 | yes | yes | yes |
| M005 | `6fad423435f0bf6a` | T0 | 52,353 | 13,897 | 251,555 | 17,451 | yes | yes | yes |
| M006 | `a2e385640ca61012` | control | 96,884 | 20,386 | 479,605 | 20,386 | yes | yes | yes |
| M007 | `d52321ee481c3854` | T0 | 93,800 | 20,775 | 412,201 | 22,685 | yes | yes | yes |
| M008 | `efc27d945f5f4500` | T0 | 67,927 | 12,474 | 250,664 | 17,281 | yes | yes | yes |
| M009 | `rc1-04075c8f8b76e874` | T0 | 82,381 | 23,686 | 419,386 | 23,686 | yes | yes | yes |
| M010 | `rc1-09717f5ad026a3e1` | T0 | 79,829 | 18,451 | 320,849 | 18,451 | yes | yes | yes |
| M011 | `rc1-183550275d184f86` | T0 | 94,670 | 20,386 | 485,969 | 20,386 | yes | yes | yes |
| M012 | `rc1-1efb0dd60dd066a9` | T0 | 62,194 | 11,246 | 265,041 | 17,744 | yes | yes | yes |
| M013 | `rc1-1fced4daa8843fbd` | T0 | 89,089 | 21,890 | 382,926 | 21,890 | yes | yes | yes |
| M014 | `rc1-1ffdd1d85edc7252` | T0 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M015 | `rc1-206b1196fb4e2fa3` | T0 | 96,432 | 20,386 | 488,288 | 20,386 | yes | yes | yes |
| M016 | `rc1-208fed63738d0b1f` | T0 | 86,950 | 20,386 | 478,802 | 21,695 | yes | yes | yes |
| M017 | `rc1-24c2aec6529ac348` | T0 | 96,775 | 20,386 | 488,545 | 20,386 | yes | yes | yes |
| M018 | `rc1-272344274c7f47b2` | T0 | 78,276 | 19,861 | 381,515 | 23,315 | yes | yes | yes |
| M019 | `rc1-2b390872bfe96028` | T0 | 50,155 | 17,279 | 378,043 | 23,058 | yes | yes | yes |
| M020 | `rc1-32a433b9344ef2ba` | T0 | 68,439 | 15,875 | 310,018 | 17,744 | yes | yes | yes |
| M021 | `rc1-36ce5f1dc3a5e28f` | T0 | 89,079 | 20,386 | 479,267 | 21,032 | yes | yes | yes |
| M022 | `rc1-37311405e1b6aa3b` | T0 | 94,670 | 20,386 | 485,969 | 20,386 | yes | yes | yes |
| M023 | `rc1-391824b2edf6c63b` | T0 | 99,710 | 17,620 | 470,494 | 21,116 | yes | yes | yes |
| M024 | `rc1-3c615021ac89c5b8` | T0 | 86,869 | 17,353 | 342,211 | 25,105 | yes | yes | yes |
| M025 | `rc1-3f1f3e2ecaf433e2` | T0 | 75,844 | 18,225 | 288,182 | 18,225 | yes | yes | yes |
| M026 | `rc1-42f26eb13f3eb598` | T0 | 74,705 | 27,505 | 290,845 | 27,505 | yes | yes | yes |
| M027 | `rc1-4bd01ec5aab2b774` | T0 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M028 | `rc1-4fa8e11e4a4a6b4e` | T0 | 94,670 | 20,386 | 486,161 | 20,386 | yes | yes | yes |
| M029 | `rc1-5005acf81a596c95` | T0 | 51,791 | 16,921 | 263,421 | 17,744 | yes | yes | yes |
| M030 | `rc1-5166868fe5b96b83` | T0 | 84,128 | 20,161 | 419,115 | 23,661 | yes | yes | yes |
| M031 | `rc1-52d216006142bbfa` | T0 | 94,392 | 19,245 | 405,469 | 19,245 | yes | yes | yes |
| M032 | `rc1-5d293c1f8ac68ab8` | T0 | 61,804 | 12,474 | 342,173 | 20,676 | yes | yes | yes |
| M033 | `rc1-6252b0d10c516c75` | T0 | 90,803 | 16,345 | 426,704 | 23,084 | yes | yes | yes |
| M034 | `rc1-630a9d5768273612` | T0 | 73,324 | 17,627 | 355,566 | 17,744 | yes | yes | yes |
| M035 | `rc1-66fbeca568dedfd2` | T0 | 75,855 | 14,190 | 286,282 | 17,281 | yes | yes | yes |
| M036 | `rc1-69a1e53f14e4b8a3` | T0 | 61,804 | 12,474 | 348,728 | 20,676 | yes | yes | yes |
| M037 | `rc1-6a4c5cd92e8ce598` | T0 | 96,455 | 20,386 | 488,580 | 20,386 | yes | yes | yes |
| M038 | `rc1-6cc09f5fcd433394` | T0 | 94,670 | 20,386 | 485,483 | 20,386 | yes | yes | yes |
| M039 | `rc1-6e48b7cd52332511` | T0 | 96,545 | 20,386 | 488,041 | 20,386 | yes | yes | yes |
| M040 | `rc1-72f3863624d2d014` | T0 | 65,327 | 18,649 | 297,230 | 18,649 | yes | yes | yes |
| M041 | `rc1-762bcabcae1df988` | T0 | 96,775 | 20,386 | 488,537 | 20,386 | yes | yes | yes |
| M042 | `rc1-87cdac822c82df2f` | T0 | 94,670 | 20,386 | 485,929 | 20,386 | yes | yes | yes |
| M043 | `rc1-88d377c5542f6e97` | T0 | 60,051 | 18,124 | 271,623 | 18,124 | yes | yes | yes |
| M044 | `rc1-971c718c9104f11a` | T0 | 58,988 | 16,202 | 303,417 | 21,550 | yes | yes | yes |
| M045 | `rc1-9cecc2058d6d47b4` | T0 | 96,620 | 20,386 | 488,039 | 20,386 | yes | yes | yes |
| M046 | `rc1-9d3c403f932b5c4d` | T0 | 62,325 | 17,178 | 354,583 | 19,996 | yes | yes | yes |
| M047 | `rc1-aa07a1aed48c50b5` | T0 | 79,614 | 18,595 | 306,380 | 18,595 | yes | yes | yes |
| M048 | `rc1-b6aab86ec063708c` | T0 | 97,032 | 20,386 | 484,647 | 20,386 | yes | yes | yes |
| M049 | `rc1-b8207b6bc10dd369` | T0 | 55,617 | 15,991 | 319,819 | 21,796 | yes | yes | yes |
| M050 | `rc1-c110b7d88aa079be` | T0 | 71,385 | 28,804 | 297,257 | 84,107 | yes | yes | no |
| M051 | `rc1-c5615bb9cdef89be` | T0 | 89,924 | 20,846 | 426,313 | 20,846 | yes | yes | yes |
| M052 | `rc1-c71bd37253eb02d9` | T0 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M053 | `rc1-c8d4056b4ecba54e` | T0 | 95,703 | 20,273 | 408,184 | 21,663 | yes | yes | yes |
| M054 | `rc1-ce6599289aaf2988` | T0 | 96,775 | 20,386 | 488,952 | 20,386 | yes | yes | yes |
| M055 | `rc1-d2710abfb1d3df8a` | T0 | 67,845 | 16,649 | 347,784 | 17,281 | yes | yes | yes |
| M056 | `rc1-d79a24ae93c0f3d7` | T0 | 89,926 | 27,897 | 469,434 | 27,897 | yes | yes | yes |
| M057 | `rc1-d7bdcf8da156aefe` | T0 | 53,807 | 24,238 | 416,185 | 24,238 | yes | yes | yes |
| M058 | `rc1-efae33e63f3c271e` | T0 | 89,342 | 20,386 | 480,559 | 21,006 | yes | yes | yes |
| M059 | `rc1-f006bca91e54e845` | T0 | 70,213 | 19,730 | 395,139 | 23,845 | yes | yes | yes |
| M060 | `rc1-f1a8b57cb02455c3` | control | 94,670 | 20,386 | 482,701 | 20,386 | yes | yes | yes |
| M061 | `rc1-f6a1468b648fccb9` | T0 | 94,670 | 20,386 | 486,161 | 20,386 | yes | yes | yes |
| M062 | `rc1-f7d3f2dd6218990a` | T0 | 80,932 | 25,486 | 406,319 | 25,486 | yes | yes | yes |
| M063 | `rc1-f851dc1a8e682739` | T0 | 89,681 | 24,778 | 426,036 | 24,778 | yes | yes | yes |
| M064 | `rc1-fd6d2da9dbba8570` | T0 | 92,394 | 20,386 | 475,274 | 20,386 | yes | yes | yes |
| M065 | `rc2-0dcb228c5f8d0166` | T0 | 96,336 | 20,273 | 425,567 | 22,851 | yes | yes | yes |
| M066 | `rc2-192c1af4903d7e7c` | T0 | 91,062 | 21,139 | 431,344 | 21,139 | yes | yes | yes |
| M067 | `rc2-1d3c8d7cd8db2d48` | T0 | 89,342 | 20,386 | 481,112 | 21,006 | yes | yes | yes |
| M068 | `rc2-2f3e45589adc6717` | T0 | 58,388 | 19,924 | 262,404 | 22,703 | yes | yes | yes |
| M069 | `rc2-4055e8604f66228b` | T0 | 62,972 | 20,846 | 447,138 | 23,184 | yes | yes | yes |
| M070 | `rc2-49b2204d4e132fda` | T0 | 62,204 | 24,100 | 298,598 | 53,089 | yes | yes | no |
| M071 | `rc2-57bb8500b188135c` | T0 | 63,903 | 16,316 | 358,577 | 17,744 | yes | yes | yes |
| M072 | `rc2-6251919d3967e29d` | T0 | 74,267 | 24,146 | 364,958 | 24,146 | yes | yes | yes |
| M073 | `rc2-65abcadaf45bea71` | T0 | 64,989 | 34,014 | 251,723 | 65,342 | yes | yes | no |
| M074 | `rc2-7db00a0bc82a825c` | T0 | 91,737 | 22,229 | 412,639 | 22,229 | yes | yes | yes |
| M075 | `rc2-89d34eadb11c45dd` | T0 | 95,241 | 20,386 | 434,326 | 20,386 | yes | yes | yes |
| M076 | `rc2-a3e0547b027388fe` | T0 | 50,081 | 15,000 | 272,424 | 17,744 | yes | yes | yes |
| M077 | `rc2-ad9a64b322ff1a6d` | T0 | 96,687 | 20,386 | 436,218 | 20,386 | yes | yes | yes |
| M078 | `rc2-b37110ef8a7a419f` | T0 | 41,632 | 22,618 | 312,607 | 22,618 | yes | yes | yes |
| M079 | `rc2-b3d5efe18ce9b28d` | T0 | 53,477 | 16,345 | 332,046 | 21,943 | yes | yes | yes |
| M080 | `rc2-be00f0c9bf3e0f04` | T0 | 66,741 | 12,474 | 267,000 | 17,281 | yes | yes | yes |
| M081 | `rc2-be20b1a0a4b3f00b` | T0 | 86,057 | 24,549 | 410,858 | 24,549 | yes | yes | yes |
| M082 | `rc2-c33d33434661ebe3` | T0 | 82,258 | 20,386 | 430,871 | 23,084 | yes | yes | yes |
| M083 | `rc2-c54f70340918d5f7` | T0 | 42,064 | 17,836 | 289,255 | 17,836 | yes | yes | yes |
| M084 | `rc2-d5685d307cd4d937` | T0 | 97,500 | 20,273 | 422,127 | 20,273 | yes | yes | yes |
| M085 | `rc2-dc74d87102d742a9` | T0 | 70,948 | 31,525 | 392,802 | 32,325 | yes | yes | yes |
| M086 | `rc2-e6b58492932ee064` | T0 | 94,670 | 20,386 | 485,929 | 20,386 | yes | yes | yes |
| M087 | `rc2-eb76e91306777f38` | T0 | 68,935 | 15,489 | 300,775 | 17,744 | yes | yes | yes |
| M088 | `rc2-f5010ba993d1f22b` | T0 | 89,548 | 20,528 | 429,910 | 20,528 | yes | yes | yes |
| M089 | `rc3-00e3fc24afe62735` | T5 | 75,697 | 29,486 | 317,404 | 66,357 | yes | yes | no |
| M090 | `rc3-0106e6a1aab2b66d` | T3 | 66,635 | 20,386 | 458,487 | 21,695 | yes | yes | yes |
| M091 | `rc3-0164f7d4b35312f4` | T5 | 88,611 | 20,273 | 421,105 | 22,040 | yes | yes | yes |
| M092 | `rc3-01d6ce76fa89afc0` | T3 | 63,120 | 23,354 | 384,977 | 23,354 | yes | yes | yes |
| M093 | `rc3-020e455de520ac47` | T1 | 63,068 | 16,343 | 291,958 | 20,682 | yes | yes | yes |
| M094 | `rc3-031e3210468f617d` | T7 | 47,825 | 31,030 | 434,100 | 31,030 | yes | yes | yes |
| M095 | `rc3-0337953c627daa13` | T1V | 96,775 | 20,386 | 488,184 | 20,386 | yes | yes | yes |
| M096 | `rc3-03ca811fcbe495ff` | T4 | 51,167 | 33,647 | 442,034 | 33,647 | yes | yes | yes |
| M097 | `rc3-03dfacedf8a4ab13` | T4 | 74,032 | 30,514 | 401,549 | 30,514 | yes | yes | yes |
| M098 | `rc3-0428a63278ebcbe6` | T4 | 69,637 | 15,455 | 280,000 | 17,860 | yes | yes | yes |
| M099 | `rc3-05286557f9a9f687` | T1 | 86,139 | 20,386 | 477,991 | 20,483 | yes | yes | yes |
| M100 | `rc3-076b3771559f1897` | T5 | 84,462 | 26,032 | 426,003 | 26,032 | yes | yes | yes |
| M101 | `rc3-07cefa432f9b25db` | T5 | 87,730 | 24,469 | 416,931 | 24,469 | yes | yes | yes |
| M102 | `rc3-0812485406fd42e5` | T7 | 50,448 | 30,734 | 438,976 | 30,734 | yes | yes | yes |
| M103 | `rc3-089a1e00b6519e48` | T1 | 49,460 | 33,418 | 436,302 | 33,418 | yes | yes | yes |
| M104 | `rc3-08c87fa15235f7f4` | T6 | 95,128 | 22,401 | 483,223 | 22,401 | yes | yes | yes |
| M105 | `rc3-0969c3be14a9a632` | T1 | 94,670 | 20,386 | 485,969 | 20,386 | yes | yes | yes |
| M106 | `rc3-09ad9d49f33a7f5e` | T3 | 75,666 | 21,403 | 464,541 | 21,695 | yes | yes | yes |
| M107 | `rc3-0ab12647d0eea52f` | T3 | 67,217 | 18,453 | 459,259 | 21,695 | yes | yes | yes |
| M108 | `rc3-0afbccc3fb5b868b` | T4 | 58,534 | 30,734 | 450,301 | 30,734 | yes | yes | yes |
| M109 | `rc3-0ba59cca28e9e87f` | T1 | 74,880 | 20,315 | 419,390 | 23,129 | yes | yes | yes |
| M110 | `rc3-0bd034da164d8740` | T1 | 76,813 | 16,472 | 335,149 | 19,059 | yes | yes | yes |
| M111 | `rc3-0d1a764d3497cf7c` | T5 | 51,646 | 38,121 | 377,170 | 38,121 | yes | no | no |
| M112 | `rc3-0f6a3bfa84ce6336` | T1 | 78,855 | 26,458 | 431,780 | 26,458 | yes | yes | yes |
| M113 | `rc3-1009112e6db92bed` | T1 | 52,425 | 27,582 | 281,880 | 75,551 | yes | yes | no |
| M114 | `rc3-116484c2bc0baa2c` | T1V | 94,670 | 20,386 | 485,969 | 20,386 | yes | yes | yes |
| M115 | `rc3-117647712b9dffb2` | T1 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M116 | `rc3-13325ca48b0a4a8b` | T6 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M117 | `rc3-13a1f875b534c6ab` | T1V | 78,296 | 20,846 | 464,627 | 21,900 | yes | yes | yes |
| M118 | `rc3-14ba5e2274cac355` | T1 | 77,271 | 15,659 | 292,436 | 17,744 | yes | yes | yes |
| M119 | `rc3-14d68d4041bdffc0` | T1 | 64,784 | 12,474 | 321,813 | 17,281 | yes | yes | yes |
| M120 | `rc3-14f4a43d97f9866b` | T4 | 60,409 | 30,734 | 451,559 | 30,734 | yes | yes | yes |
| M121 | `rc3-15e82dd6f36c5316` | T7 | 84,907 | 20,386 | 476,760 | 21,714 | yes | yes | yes |
| M122 | `rc3-16933f684f1389d7` | T3 | 58,737 | 20,846 | 450,861 | 21,695 | yes | yes | yes |
| M123 | `rc3-172aba6c9bd5f82f` | T7 | 59,028 | 30,734 | 449,821 | 30,734 | yes | yes | yes |
| M124 | `rc3-1746c21cd03f0b28` | T4 | 93,246 | 24,469 | 485,566 | 24,469 | yes | yes | yes |
| M125 | `rc3-1791a1e88956d3aa` | T1 | 90,679 | 20,386 | 483,331 | 20,386 | yes | yes | yes |
| M126 | `rc3-17d8aa5609943d31` | T3 | 67,064 | 20,603 | 369,516 | 24,690 | yes | yes | yes |
| M127 | `rc3-17e55228af2f33b1` | T1 | 69,254 | 20,846 | 442,091 | 20,846 | yes | yes | yes |
| M128 | `rc3-187168ff6458d6d5` | T3 | 66,598 | 20,386 | 458,115 | 21,695 | yes | yes | yes |
| M129 | `rc3-1a5d130927cee464` | T5 | 52,026 | 31,157 | 440,080 | 31,157 | yes | yes | yes |
| M130 | `rc3-1bd2195764c4bfa3` | T7 | 76,466 | 16,036 | 260,414 | 17,451 | yes | yes | yes |
| M131 | `rc3-1c1b11c37c8ae6b1` | T3 | 36,907 | 28,243 | 234,212 | 28,243 | yes | yes | yes |
| M132 | `rc3-1c2ce26b926039c2` | T7 | 66,598 | 20,386 | 456,174 | 21,695 | yes | yes | yes |
| M133 | `rc3-1c92269f00671f2d` | T1V | 39,176 | 22,651 | 381,662 | 22,651 | yes | yes | yes |
| M134 | `rc3-1d44a7af751d27ad` | T4 | 72,721 | 12,474 | 289,500 | 17,281 | yes | yes | yes |
| M135 | `rc3-1d86baa3d46eacc2` | T6 | 70,009 | 17,238 | 330,562 | 17,934 | yes | yes | yes |
| M136 | `rc3-1dd3f0584418ec26` | T7 | 69,411 | 15,820 | 359,645 | 23,737 | yes | yes | yes |
| M137 | `rc3-1e8dcc3d58ca5b94` | T1V | 73,403 | 11,978 | 219,256 | 17,871 | yes | yes | yes |
| M138 | `rc3-1e9f6830fa59cb0d` | T7 | 42,985 | 24,134 | 264,929 | 86,562 | yes | yes | no |
| M139 | `rc3-1ec659fab9382479` | T7 | 78,111 | 29,214 | 471,077 | 29,214 | yes | yes | yes |
| M140 | `rc3-22cf96dbb9e2c84c` | T4 | 89,387 | 25,123 | 416,282 | 25,123 | yes | yes | yes |
| M141 | `rc3-22e8b0953c29be56` | T7 | 67,173 | 20,997 | 454,127 | 21,992 | yes | yes | yes |
| M142 | `rc3-231bf800ca156e6e` | T3 | 68,364 | 14,856 | 335,652 | 18,362 | yes | yes | yes |
| M143 | `rc3-23e5df28f49a5409` | T7 | 66,917 | 21,197 | 457,836 | 21,695 | yes | yes | yes |
| M144 | `rc3-24a03f752ba05e0f` | T3 | 72,439 | 27,046 | 311,213 | 27,046 | yes | yes | yes |
| M145 | `rc3-24ac75e758f6cc96` | T7 | 55,086 | 26,188 | 329,320 | 26,188 | yes | yes | yes |
| M146 | `rc3-258678803d48e462` | T1V | 65,010 | 16,120 | 318,689 | 17,744 | yes | yes | yes |
| M147 | `rc3-260cfca7d55111b6` | T6 | 95,796 | 21,687 | 463,455 | 21,687 | yes | yes | yes |
| M148 | `rc3-270c5eeeed024780` | T6 | 96,775 | 20,386 | 487,992 | 20,386 | yes | yes | yes |
| M149 | `rc3-277b3b7222e6c16f` | T1V | 66,318 | 25,453 | 370,048 | 25,453 | yes | yes | yes |
| M150 | `rc3-27fa569a5191f147` | T6 | 88,352 | 23,449 | 427,288 | 23,449 | yes | yes | yes |
| M151 | `rc3-28797066c954fd2b` | T1V | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M152 | `rc3-28b5dcb77ddbcbce` | T3 | 68,578 | 24,713 | 337,480 | 24,713 | yes | yes | yes |
| M153 | `rc3-2931e19d80b8a03a` | T1 | 72,612 | 28,863 | 467,112 | 28,863 | yes | yes | yes |
| M154 | `rc3-297fee909af38878` | T7 | 47,207 | 31,807 | 435,875 | 31,807 | yes | yes | yes |
| M155 | `rc3-298399ca73b45b4f` | T6 | 87,890 | 20,386 | 477,059 | 20,386 | yes | yes | yes |
| M156 | `rc3-2c242f5d67574f52` | T1 | 86,364 | 20,386 | 477,854 | 22,281 | yes | yes | yes |
| M157 | `rc3-2d249af2501f379a` | T6 | 69,570 | 21,759 | 365,464 | 21,759 | yes | yes | yes |
| M158 | `rc3-2d85a58b57834295` | T5 | 58,534 | 30,734 | 449,847 | 30,734 | yes | yes | yes |
| M159 | `rc3-2f13a48236f3b901` | T1 | 64,558 | 16,662 | 300,069 | 17,281 | yes | yes | yes |
| M160 | `rc3-2fbcbadbb18545bb` | T6 | 52,232 | 32,144 | 443,235 | 32,144 | yes | yes | yes |
| M161 | `rc3-3084d7254775ff99` | T3 | 89,931 | 21,364 | 465,760 | 21,364 | yes | yes | yes |
| M162 | `rc3-309094982da813a2` | T5 | 75,640 | 26,975 | 460,076 | 26,975 | yes | yes | yes |
| M163 | `rc3-319a4dacc7329789` | T1 | 79,385 | 20,499 | 457,619 | 23,587 | yes | yes | yes |
| M164 | `rc3-31d82c73288c13bf` | T5 | 57,618 | 31,825 | 374,934 | 32,625 | yes | yes | yes |
| M165 | `rc3-322ef3fbae3e7c25` | T3 | 86,187 | 20,386 | 478,039 | 20,435 | yes | yes | yes |
| M166 | `rc3-325a380ff2eaa542` | T7 | 51,126 | 41,534 | 197,743 | 91,054 | yes | no | no |
| M167 | `rc3-32a8c28ef9b4a7fb` | T4 | 82,919 | 19,858 | 339,001 | 23,568 | yes | yes | yes |
| M168 | `rc3-32e6a58da29b51a5` | T6 | 69,618 | 17,735 | 311,228 | 17,735 | yes | yes | yes |
| M169 | `rc3-3393c453f854b77c` | T6 | 57,865 | 25,212 | 383,113 | 25,212 | yes | yes | yes |
| M170 | `rc3-36d1780d39c267e7` | T4 | 60,334 | 13,304 | 214,766 | 17,744 | yes | yes | yes |
| M171 | `rc3-3818a8be1b00e8b7` | T7 | 84,512 | 24,357 | 458,341 | 24,357 | yes | yes | yes |
| M172 | `rc3-38d2bf784c8edef8` | T1V | 83,714 | 20,386 | 462,109 | 23,737 | yes | yes | yes |
| M173 | `rc3-39381414522a64e9` | T1V | 46,765 | 26,627 | 368,627 | 26,627 | yes | yes | yes |
| M174 | `rc3-393bc0a18569ace3` | T1V | 96,775 | 20,386 | 488,952 | 20,386 | yes | yes | yes |
| M175 | `rc3-39e12c28f8540470` | T1 | 74,689 | 17,831 | 389,429 | 17,831 | yes | yes | yes |
| M176 | `rc3-3a70acb68306afa4` | T6 | 66,799 | 11,169 | 291,326 | 15,758 | yes | yes | yes |
| M177 | `rc3-3bc09de2a0f34f55` | T1 | 78,734 | 25,819 | 410,669 | 25,819 | yes | yes | yes |
| M178 | `rc3-3cbd93734b07a4f2` | T6 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M179 | `rc3-3da3deeced679c07` | T1 | 75,456 | 25,486 | 392,114 | 25,486 | yes | yes | yes |
| M180 | `rc3-3e0094c3f48c23ce` | T6 | 66,899 | 23,416 | 328,247 | 23,416 | yes | yes | yes |
| M181 | `rc3-3f3bdf233a4148d2` | T7 | 48,086 | 20,517 | 218,406 | 21,244 | yes | yes | yes |
| M182 | `rc3-3f492d12e2961a31` | T3 | 87,791 | 20,386 | 479,498 | 20,510 | yes | yes | yes |
| M183 | `rc3-410a9b800d5e6ab6` | T6 | 42,882 | 12,311 | 300,880 | 17,704 | yes | yes | yes |
| M184 | `rc3-41b9dcf9a5dcd4c6` | T4 | 77,063 | 25,993 | 378,771 | 25,993 | yes | yes | yes |
| M185 | `rc3-43b08b655a97c0d7` | T4 | 85,576 | 26,613 | 398,079 | 26,613 | yes | yes | yes |
| M186 | `rc3-44f7b77111200698` | T3 | 50,440 | 12,561 | 292,697 | 17,744 | yes | yes | yes |
| M187 | `rc3-454959b4befe68d3` | T1 | 64,436 | 19,366 | 383,589 | 19,366 | yes | yes | yes |
| M188 | `rc3-455444b47ccc4644` | T7 | 90,357 | 18,851 | 422,514 | 20,410 | yes | yes | yes |
| M189 | `rc3-4667d466f55ceacf` | T7 | 82,860 | 18,559 | 387,047 | 24,381 | yes | yes | yes |
| M190 | `rc3-46680dc76c2e138f` | T1 | 96,687 | 20,386 | 443,799 | 20,386 | yes | yes | yes |
| M191 | `rc3-47422600c6d76bcc` | T4 | 60,295 | 30,734 | 451,875 | 30,734 | yes | yes | yes |
| M192 | `rc3-479667eac3fd3f02` | T1V | 49,405 | 23,584 | 380,685 | 23,584 | yes | yes | yes |
| M193 | `rc3-47eeb3c8fb3949e9` | T7 | 89,048 | 18,459 | 473,249 | 22,301 | yes | yes | yes |
| M194 | `rc3-492f1ef633cb9b6f` | T6 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M195 | `rc3-49a9826ef6d7fee6` | T1 | 32,277 | 33,133 | 384,080 | 33,133 | yes | yes | yes |
| M196 | `rc3-49ee0054ce5774a9` | T5 | 73,128 | 32,219 | 379,399 | 32,219 | yes | yes | yes |
| M197 | `rc3-4a0c798666d0b14a` | T5 | 86,088 | 20,048 | 411,833 | 22,851 | yes | yes | yes |
| M198 | `rc3-4a8a8275d05e6578` | T1 | 76,840 | 15,789 | 355,899 | 22,939 | yes | yes | yes |
| M199 | `rc3-4a9232a9ad5f35e0` | T6 | 30,238 | 21,138 | 216,528 | 21,946 | yes | yes | yes |
| M200 | `rc3-4bd732ad735424a1` | T1 | 77,188 | 20,887 | 441,840 | 24,042 | yes | yes | yes |
| M201 | `rc3-4c578941b5b88dc5` | T1V | 36,666 | 29,376 | 267,514 | 69,580 | yes | yes | no |
| M202 | `rc3-4c70e8e46a3bb436` | T4 | 71,583 | 18,652 | 313,145 | 18,652 | yes | yes | yes |
| M203 | `rc3-4c7742cd5cb36052` | T6 | 71,748 | 20,820 | 306,845 | 20,820 | yes | yes | yes |
| M204 | `rc3-4cd69eaffd75c01e` | T1V | 90,626 | 20,386 | 473,432 | 20,386 | yes | yes | yes |
| M205 | `rc3-4d47bd199dd12531` | T1V | 66,286 | 16,455 | 382,706 | 20,023 | yes | yes | yes |
| M206 | `rc3-4e059522ddfa1171` | T3 | 68,103 | 16,787 | 360,830 | 17,281 | yes | yes | yes |
| M207 | `rc3-4ebeb952bf442bf7` | T1 | 64,405 | 11,756 | 184,154 | 21,156 | yes | yes | yes |
| M208 | `rc3-4fd40912a2707913` | T5 | 60,521 | 23,419 | 331,079 | 23,419 | yes | yes | yes |
| M209 | `rc3-50121a9d80b31a0a` | T1 | 54,359 | 21,617 | 267,986 | 21,617 | yes | yes | yes |
| M210 | `rc3-50233e595d1c0c5c` | T5 | 34,797 | 30,734 | 424,484 | 30,734 | yes | yes | yes |
| M211 | `rc3-502abfb40906762b` | T4 | 47,303 | 12,474 | 271,060 | 17,534 | yes | yes | yes |
| M212 | `rc3-5078e5b3422de5b6` | T1V | 80,417 | 22,385 | 293,781 | 22,385 | yes | yes | yes |
| M213 | `rc3-509ba50790ba6911` | T4 | 102,146 | 17,687 | 386,544 | 22,644 | yes | yes | yes |
| M214 | `rc3-517170ff59ff2baa` | T6 | 93,849 | 23,350 | 470,665 | 23,350 | yes | yes | yes |
| M215 | `rc3-51a39255fd662f64` | T5 | 35,906 | 15,381 | 299,722 | 22,007 | yes | yes | yes |
| M216 | `rc3-5462a8286d6f2f0f` | T4 | 60,714 | 11,211 | 277,803 | 17,744 | yes | yes | yes |
| M217 | `rc3-555b6a9c40ac41c3` | T1 | 65,565 | 19,207 | 294,108 | 19,207 | yes | yes | yes |
| M218 | `rc3-55a24ca352f31994` | T5 | 69,720 | 27,711 | 368,628 | 27,711 | yes | yes | yes |
| M219 | `rc3-55d0b07b5b333b3e` | T5 | 76,558 | 26,862 | 424,235 | 26,862 | yes | yes | yes |
| M220 | `rc3-56e8703458644dd3` | T1 | 86,200 | 20,386 | 473,147 | 22,281 | yes | yes | yes |
| M221 | `rc3-57d49c9c71097dfc` | T5 | 58,534 | 30,734 | 445,152 | 30,734 | yes | yes | yes |
| M222 | `rc3-58075a0afd955d7d` | T6 | 70,395 | 22,181 | 349,750 | 22,181 | yes | yes | yes |
| M223 | `rc3-582bb7b3308c63aa` | T1V | 46,545 | 16,790 | 219,390 | 20,539 | yes | yes | yes |
| M224 | `rc3-59250ceabfe370ee` | T7 | 86,950 | 20,386 | 478,249 | 21,695 | yes | yes | yes |
| M225 | `rc3-59969bfec8778877` | T7 | 64,576 | 25,478 | 352,886 | 25,478 | yes | yes | yes |
| M226 | `rc3-59e7a30d0d68ad21` | T7 | 58,534 | 30,734 | 449,649 | 30,734 | yes | yes | yes |
| M227 | `rc3-5a1ca8aa50cb78aa` | T5 | 82,767 | 17,146 | 368,319 | 17,744 | yes | yes | yes |
| M228 | `rc3-5acfa85216800b2e` | T5 | 58,314 | 30,846 | 446,946 | 30,846 | yes | yes | yes |
| M229 | `rc3-5b6e7a8d62e00ba4` | T7 | 84,670 | 21,430 | 465,615 | 23,461 | yes | yes | yes |
| M230 | `rc3-5c0389e79864a709` | T1V | 73,912 | 20,921 | 401,293 | 24,687 | yes | yes | yes |
| M231 | `rc3-5c5c0b90eb108222` | T1 | 80,711 | 25,570 | 409,017 | 25,570 | yes | yes | yes |
| M232 | `rc3-5d1937bf6e1d92ee` | T4 | 50,672 | 33,647 | 440,207 | 33,647 | yes | yes | yes |
| M233 | `rc3-5d5ebcec11dc2f93` | T7 | 47,486 | 39,922 | 388,710 | 39,922 | yes | no | no |
| M234 | `rc3-5d7c8f8da8b8c300` | T1V | 65,503 | 18,687 | 297,104 | 18,687 | yes | yes | yes |
| M235 | `rc3-5e12b1c8f976357e` | T4 | 58,534 | 30,734 | 448,622 | 30,734 | yes | yes | yes |
| M236 | `rc3-61531c40de3bf432` | T1 | 88,145 | 21,169 | 440,985 | 22,030 | yes | yes | yes |
| M237 | `rc3-61a1c792a7ce463a` | T1 | 56,603 | 14,671 | 257,176 | 17,744 | yes | yes | yes |
| M238 | `rc3-61c5808fcdd709ff` | T6 | 58,264 | 31,004 | 443,393 | 31,004 | yes | yes | yes |
| M239 | `rc3-61d3af594373c904` | T5 | 81,345 | 17,094 | 313,334 | 18,865 | yes | yes | yes |
| M240 | `rc3-61ed3775c04a54c4` | T6 | 89,873 | 23,810 | 474,555 | 23,810 | yes | yes | yes |
| M241 | `rc3-61fcccb0ce53cd44` | T7 | 82,424 | 30,346 | 474,359 | 30,346 | yes | yes | yes |
| M242 | `rc3-6249570ba1f95505` | T1V | 89,328 | 16,805 | 373,779 | 20,432 | yes | yes | yes |
| M243 | `rc3-62c7363d6bb212bf` | T6 | 64,673 | 19,646 | 454,721 | 19,646 | yes | yes | yes |
| M244 | `rc3-63632fa880a5e385` | T1 | 74,406 | 23,236 | 410,559 | 23,236 | yes | yes | yes |
| M245 | `rc3-65156b63259d4f0c` | T6 | 96,775 | 20,386 | 486,269 | 20,386 | yes | yes | yes |
| M246 | `rc3-6547ce06a1720a49` | T7 | 35,626 | 19,007 | 280,508 | 20,128 | yes | yes | yes |
| M247 | `rc3-656e528334f4490a` | T7 | 44,789 | 21,527 | 404,067 | 21,889 | yes | yes | yes |
| M248 | `rc3-66591395cba83396` | T5 | 74,748 | 21,477 | 376,497 | 21,477 | yes | yes | yes |
| M249 | `rc3-673239cdd5fcfdfa` | T4 | 91,006 | 27,082 | 458,673 | 27,082 | yes | yes | yes |
| M250 | `rc3-6741c28312120c98` | T7 | 33,427 | 18,411 | 379,424 | 21,359 | yes | yes | yes |
| M251 | `rc3-6bc5cf563f25cfab` | T7 | 66,478 | 16,902 | 297,683 | 17,281 | yes | yes | yes |
| M252 | `rc3-6bfb023928ff7f48` | T5 | 58,969 | 30,277 | 451,177 | 30,277 | yes | yes | yes |
| M253 | `rc3-6cc43424040eca79` | T3 | 90,824 | 21,297 | 477,234 | 21,297 | yes | yes | yes |
| M254 | `rc3-6e5b5c6e5c1f0030` | T5 | 86,550 | 15,821 | 343,346 | 17,744 | yes | yes | yes |
| M255 | `rc3-70561b2455d58234` | T5 | 92,378 | 24,469 | 480,248 | 24,469 | yes | yes | yes |
| M256 | `rc3-71b735d8005dfbfb` | T5 | 56,965 | 28,443 | 357,706 | 28,443 | yes | yes | yes |
| M257 | `rc3-71e22fdd4302f7fc` | T3 | 54,246 | 15,753 | 322,789 | 17,281 | yes | yes | yes |
| M258 | `rc3-74a71358bbbdad07` | T5 | 70,711 | 21,644 | 413,141 | 21,644 | yes | yes | yes |
| M259 | `rc3-74e80c6acd4099ef` | T3 | 89,778 | 18,453 | 482,992 | 21,646 | yes | yes | yes |
| M260 | `rc3-769d83bb1deeadde` | T5 | 61,066 | 23,129 | 400,283 | 23,129 | yes | yes | yes |
| M261 | `rc3-7820036506b01287` | T1 | 96,255 | 16,238 | 365,231 | 25,023 | yes | yes | yes |
| M262 | `rc3-78e51443adde872b` | T1 | 61,175 | 23,415 | 384,891 | 23,415 | yes | yes | yes |
| M263 | `rc3-79703ac1dc3e28ce` | T6 | 89,873 | 23,810 | 474,804 | 23,810 | yes | yes | yes |
| M264 | `rc3-7a0893b29811c5e9` | T4 | 85,429 | 21,430 | 432,119 | 22,796 | yes | yes | yes |
| M265 | `rc3-7a574c670001e125` | T1V | 67,773 | 21,182 | 382,877 | 23,315 | yes | yes | yes |
| M266 | `rc3-7aefb48fc9198dff` | T1 | 51,436 | 34,898 | 356,332 | 34,898 | yes | yes | yes |
| M267 | `rc3-7ccff607b138f548` | T7 | 58,950 | 21,551 | 363,882 | 21,551 | yes | yes | yes |
| M268 | `rc3-7f9a297eedad99f6` | T1 | 73,332 | 16,943 | 351,486 | 17,281 | yes | yes | yes |
| M269 | `rc3-7fda3347038dcef4` | T1V | 64,255 | 18,908 | 398,649 | 19,138 | yes | yes | yes |
| M270 | `rc3-801fb3f0fbf7873b` | T3 | 89,931 | 21,364 | 463,897 | 21,364 | yes | yes | yes |
| M271 | `rc3-80321600bd4e2a90` | T5 | 58,534 | 30,734 | 450,380 | 30,734 | yes | yes | yes |
| M272 | `rc3-80417376fe21ebc9` | T4 | 61,020 | 11,464 | 235,096 | 17,756 | yes | yes | yes |
| M273 | `rc3-808e49439c6cb7f3` | T1V | 85,887 | 20,846 | 421,692 | 20,846 | yes | yes | yes |
| M274 | `rc3-80a4733294ab57bc` | T7 | 19,288 | 23,764 | 198,411 | 23,764 | yes | yes | yes |
| M275 | `rc3-8122bbd7c1de97b5` | T1 | 92,668 | 22,910 | 362,451 | 22,910 | yes | yes | yes |
| M276 | `rc3-82f8ea501fcccf44` | T7 | 57,618 | 31,825 | 380,336 | 32,625 | yes | yes | yes |
| M277 | `rc3-834a89813474eed6` | T1V | 50,171 | 31,814 | 338,941 | 31,814 | yes | yes | yes |
| M278 | `rc3-848e9162c51f0175` | T6 | 63,946 | 22,867 | 305,131 | 22,867 | yes | yes | yes |
| M279 | `rc3-849c947a2883e1b6` | T4 | 51,568 | 12,899 | 259,122 | 20,050 | yes | yes | yes |
| M280 | `rc3-858d942a3385f3f8` | T6 | 66,752 | 17,238 | 336,356 | 17,934 | yes | yes | yes |
| M281 | `rc3-85d66aa52cbc64db` | T5 | 86,695 | 24,469 | 474,318 | 24,469 | yes | yes | yes |
| M282 | `rc3-8723fb5b7e44dd2f` | T5 | 75,674 | 30,011 | 456,692 | 30,011 | yes | yes | yes |
| M283 | `rc3-8769a83fef9a20ce` | T7 | 53,926 | 35,007 | 439,357 | 35,007 | yes | no | no |
| M284 | `rc3-8793b8ab6c7e54e7` | T5 | 60,639 | 30,734 | 450,519 | 30,734 | yes | yes | yes |
| M285 | `rc3-881b09b183d209b9` | T1 | 89,393 | 20,386 | 481,155 | 20,955 | yes | yes | yes |
| M286 | `rc3-88c37a6dc45ab5e4` | T1 | 92,396 | 26,057 | 465,580 | 26,057 | yes | yes | yes |
| M287 | `rc3-89388294ef69bba0` | T5 | 60,319 | 30,734 | 448,146 | 30,734 | yes | yes | yes |
| M288 | `rc3-8a3942a8801ce5c6` | T3 | 87,726 | 20,747 | 454,058 | 20,747 | yes | yes | yes |
| M289 | `rc3-8b2864cd6fd9ff80` | T3 | 74,820 | 14,741 | 365,004 | 17,281 | yes | yes | yes |
| M290 | `rc3-8b94268063e2df88` | T7 | 83,561 | 20,747 | 421,429 | 22,482 | yes | yes | yes |
| M291 | `rc3-8c06483573cfbf9f` | T1 | 71,811 | 18,633 | 335,507 | 18,633 | yes | yes | yes |
| M292 | `rc3-8c341e0839d01de6` | T7 | 84,434 | 20,386 | 469,826 | 22,887 | yes | yes | yes |
| M293 | `rc3-8c5b03df77c08591` | T1V | 66,612 | 16,455 | 377,010 | 19,569 | yes | yes | yes |
| M294 | `rc3-8c7da5606b67c84c` | T1 | 70,759 | 28,415 | 450,477 | 28,415 | yes | yes | yes |
| M295 | `rc3-8cabb862b60daa67` | T7 | 82,840 | 25,683 | 413,259 | 26,480 | yes | yes | yes |
| M296 | `rc3-8d3f74bc59cbf555` | T1 | 58,529 | 20,940 | 336,188 | 20,940 | yes | yes | yes |
| M297 | `rc3-8e1fe51d41bc722b` | T1 | 39,851 | 15,699 | 260,934 | 22,677 | yes | yes | yes |
| M298 | `rc3-8ecac35874a47356` | T5 | 77,702 | 26,855 | 374,035 | 26,855 | yes | yes | yes |
| M299 | `rc3-8f43f845ab00827c` | T7 | 44,963 | 15,957 | 187,324 | 17,744 | yes | yes | yes |
| M300 | `rc3-8f8a4697e0c70eed` | T7 | 44,263 | 22,459 | 303,900 | 22,765 | yes | yes | yes |
| M301 | `rc3-8fa6b78301c71a16` | T4 | 50,672 | 33,647 | 440,760 | 33,647 | yes | yes | yes |
| M302 | `rc3-8fe1b0d9bf5b8502` | T3 | 76,598 | 23,127 | 374,345 | 23,127 | yes | yes | yes |
| M303 | `rc3-9002c0361ffbe13f` | T1 | 79,800 | 26,505 | 460,245 | 26,505 | yes | yes | yes |
| M304 | `rc3-9297385b5437838c` | T5 | 80,364 | 17,146 | 359,008 | 17,744 | yes | yes | yes |
| M305 | `rc3-95edecf9a9168f92` | T3 | 61,747 | 16,632 | 285,550 | 17,744 | yes | yes | yes |
| M306 | `rc3-9a302055cc32c51c` | T1 | 80,547 | 29,214 | 472,521 | 29,214 | yes | yes | yes |
| M307 | `rc3-9ad3b28e9a195601` | T4 | 70,962 | 28,892 | 446,160 | 28,892 | yes | yes | yes |
| M308 | `rc3-9cc5071723a99d2e` | T6 | 54,294 | 34,973 | 444,282 | 34,973 | yes | yes | yes |
| M309 | `rc3-9ce4645930b8cb6b` | T6 | 33,988 | 24,646 | 310,490 | 24,646 | yes | yes | yes |
| M310 | `rc3-9d13b8fb5210d4d0` | T1V | 91,643 | 20,921 | 430,755 | 20,921 | yes | yes | yes |
| M311 | `rc3-9f745b1e69d12665` | T1 | 67,138 | 17,447 | 348,655 | 23,845 | yes | yes | yes |
| M312 | `rc3-a06810207fb3e4a1` | T1V | 38,465 | 16,005 | 342,336 | 23,964 | yes | yes | yes |
| M313 | `rc3-a104e7fde6cb7f21` | T5 | 70,170 | 15,809 | 305,742 | 17,744 | yes | yes | yes |
| M314 | `rc3-a165134808edef2d` | T3 | 69,823 | 18,759 | 462,236 | 21,695 | yes | yes | yes |
| M315 | `rc3-a2bca94950075067` | T3 | 76,628 | 23,097 | 377,750 | 23,097 | yes | yes | yes |
| M316 | `rc3-a2bcd1343d21695f` | T6 | 90,504 | 22,861 | 457,013 | 22,861 | yes | yes | yes |
| M317 | `rc3-a416e7ec9f633384` | T1V | 46,884 | 26,508 | 369,791 | 26,508 | yes | yes | yes |
| M318 | `rc3-a4d6f67d3cdf17fa` | T4 | 60,895 | 30,734 | 450,226 | 30,734 | yes | yes | yes |
| M319 | `rc3-a6b36ba8089edc66` | T6 | 96,179 | 18,251 | 378,593 | 19,882 | yes | yes | yes |
| M320 | `rc3-a7140acb457f1ff6` | T5 | 60,633 | 38,543 | 344,031 | 38,543 | yes | no | no |
| M321 | `rc3-a74275df7ad4c380` | T4 | 63,679 | 17,369 | 271,091 | 22,939 | yes | yes | yes |
| M322 | `rc3-a76a2ce51a830267` | T4 | 61,032 | 41,024 | 375,823 | 41,024 | yes | no | no |
| M323 | `rc3-a792bdedc6ad6d07` | T1 | 57,179 | 22,670 | 365,699 | 23,461 | yes | yes | yes |
| M324 | `rc3-a8f871dcdb9966cd` | T7 | 71,785 | 18,136 | 386,051 | 18,136 | yes | yes | yes |
| M325 | `rc3-a9e9f33f0102dd74` | T5 | 85,659 | 24,469 | 410,831 | 24,469 | yes | yes | yes |
| M326 | `rc3-aa09ab13cf43c243` | T1V | 96,775 | 20,386 | 486,458 | 20,386 | yes | yes | yes |
| M327 | `rc3-aa1b0407228d10c1` | T4 | 87,730 | 24,469 | 476,265 | 24,469 | yes | yes | yes |
| M328 | `rc3-ab31cf76c4ace9e5` | T3 | 91,357 | 22,721 | 427,273 | 22,721 | yes | yes | yes |
| M329 | `rc3-abd843a7fd5d62b3` | T7 | 66,218 | 17,903 | 369,726 | 17,903 | yes | yes | yes |
| M330 | `rc3-abe4dbe4dd360b44` | T5 | 75,495 | 23,034 | 317,822 | 23,034 | yes | yes | yes |
| M331 | `rc3-ac38c5f2e4e33a2e` | T6 | 94,670 | 20,386 | 485,969 | 20,386 | yes | yes | yes |
| M332 | `rc3-acd90f36092cfb9c` | T7 | 96,775 | 20,386 | 487,992 | 20,386 | yes | yes | yes |
| M333 | `rc3-ad86c9d679a9ab4c` | T7 | 56,575 | 17,837 | 239,778 | 17,837 | yes | yes | yes |
| M334 | `rc3-aeea9ecb3309acd5` | T6 | 93,178 | 22,401 | 478,098 | 22,401 | yes | yes | yes |
| M335 | `rc3-afa3d5f58615d632` | T1V | 67,695 | 17,890 | 268,739 | 17,890 | yes | yes | yes |
| M336 | `rc3-b07d8d2f684594cf` | T1V | 71,933 | 32,528 | 259,704 | 70,203 | yes | yes | no |
| M337 | `rc3-b384b3450451974e` | T6 | 61,533 | 26,960 | 351,303 | 26,960 | yes | yes | yes |
| M338 | `rc3-b3f2445e794f3f34` | T1 | 66,517 | 12,474 | 242,383 | 16,013 | yes | yes | yes |
| M339 | `rc3-b53d297c9ed0803a` | T1 | 79,981 | 27,804 | 389,433 | 27,804 | yes | yes | yes |
| M340 | `rc3-b680d435f4154270` | T1V | 57,041 | 23,318 | 335,663 | 23,318 | yes | yes | yes |
| M341 | `rc3-b9cc92c538c1cb3c` | T1 | 74,011 | 18,002 | 357,034 | 25,777 | yes | yes | yes |
| M342 | `rc3-ba57727a49d454b0` | T5 | 66,822 | 17,134 | 319,778 | 17,744 | yes | yes | yes |
| M343 | `rc3-bb67d6e9b6e76c0c` | T7 | 64,444 | 18,327 | 371,507 | 18,327 | yes | yes | yes |
| M344 | `rc3-bb98864c47553dc1` | T7 | 52,148 | 28,236 | 373,825 | 28,236 | yes | yes | yes |
| M345 | `rc3-bc7d08c6bfe38842` | T7 | 94,348 | 27,522 | 453,368 | 27,522 | yes | yes | yes |
| M346 | `rc3-bd15999d30eeb2c8` | T3 | 86,187 | 20,386 | 476,824 | 20,435 | yes | yes | yes |
| M347 | `rc3-be2eafd296524877` | T3 | 63,658 | 16,072 | 380,796 | 21,695 | yes | yes | yes |
| M348 | `rc3-be892c98fc78fb9e` | T4 | 52,802 | 36,515 | 394,335 | 36,515 | yes | no | no |
| M349 | `rc3-c14341bf44585fab` | T6 | 72,390 | 17,146 | 311,409 | 17,744 | yes | yes | yes |
| M350 | `rc3-c25664819f4165a9` | T7 | 68,112 | 14,632 | 305,089 | 17,744 | yes | yes | yes |
| M351 | `rc3-c2d4058e03856745` | T1 | 55,830 | 18,931 | 280,860 | 19,313 | yes | yes | yes |
| M352 | `rc3-c3b9db2cf0c52805` | T7 | 57,366 | 14,993 | 314,838 | 20,163 | yes | yes | yes |
| M353 | `rc3-c3bb0be0c419bdb1` | T5 | 55,817 | 29,242 | 400,127 | 29,242 | yes | yes | yes |
| M354 | `rc3-c45da863f91526ef` | T1 | 83,885 | 15,803 | 389,477 | 20,535 | yes | yes | yes |
| M355 | `rc3-c463140c6d147295` | T7 | 81,325 | 21,364 | 454,936 | 23,296 | yes | yes | yes |
| M356 | `rc3-c4813bb681dcee5a` | T5 | 58,751 | 34,774 | 393,616 | 34,774 | yes | yes | yes |
| M357 | `rc3-c6987e8bac8790f4` | T6 | 89,464 | 23,449 | 437,962 | 23,449 | yes | yes | yes |
| M358 | `rc3-c74c0028458f5bd6` | T3 | 83,686 | 20,903 | 447,129 | 23,777 | yes | yes | yes |
| M359 | `rc3-c7d4b5212aa40f22` | T3 | 98,542 | 18,453 | 407,736 | 24,697 | yes | yes | yes |
| M360 | `rc3-c867dcdd3aaefa2e` | T7 | 58,534 | 30,734 | 450,742 | 30,734 | yes | yes | yes |
| M361 | `rc3-c8b8f0fdab4bcfe8` | T1 | 96,775 | 20,386 | 487,603 | 20,386 | yes | yes | yes |
| M362 | `rc3-cb8a6151e9a985f2` | T1 | 83,688 | 20,528 | 454,262 | 22,061 | yes | yes | yes |
| M363 | `rc3-ce7d031d03eeba42` | T1V | 59,406 | 21,389 | 294,319 | 21,389 | yes | yes | yes |
| M364 | `rc3-d10bdd76b9234304` | T7 | 76,675 | 25,356 | 370,996 | 25,356 | yes | yes | yes |
| M365 | `rc3-d11f8233fd8749ed` | T7 | 99,755 | 15,807 | 398,517 | 20,023 | yes | yes | yes |
| M366 | `rc3-d1ca79fc0172a3f3` | T1V | 94,668 | 20,386 | 483,607 | 20,386 | yes | yes | yes |
| M367 | `rc3-d5b11c57042866a4` | T1 | 57,891 | 18,714 | 406,365 | 19,520 | yes | yes | yes |
| M368 | `rc3-d79598dde051c5ed` | T7 | 70,907 | 23,368 | 379,885 | 23,389 | yes | yes | yes |
| M369 | `rc3-d7ccf374ec65df32` | T4 | 65,103 | 18,436 | 360,147 | 21,100 | yes | yes | yes |
| M370 | `rc3-d9424a7d7bb17bac` | T6 | 79,600 | 13,043 | 367,617 | 17,281 | yes | yes | yes |
| M371 | `rc3-d9f8c7c1b057aa76` | T5 | 95,164 | 20,386 | 486,142 | 20,386 | yes | yes | yes |
| M372 | `rc3-dba72bc08e1325c5` | T5 | 78,172 | 24,469 | 407,235 | 24,469 | yes | yes | yes |
| M373 | `rc3-dbd5f980ad6d2ae7` | T1V | 61,000 | 16,163 | 299,092 | 19,249 | yes | yes | yes |
| M374 | `rc3-dcad58d469cd8c64` | T5 | 79,170 | 28,508 | 278,672 | 86,685 | yes | yes | no |
| M375 | `rc3-ddc9d909317cbf84` | T7 | 76,924 | 29,518 | 474,378 | 29,518 | yes | yes | yes |
| M376 | `rc3-deea39749a032dae` | T1 | 68,406 | 18,994 | 282,212 | 18,994 | yes | yes | yes |
| M377 | `rc3-df1ea024e070a3dc` | T5 | 67,147 | 21,546 | 407,633 | 23,845 | yes | yes | yes |
| M378 | `rc3-e181d41d0dd5da00` | T1V | 62,838 | 25,853 | 386,001 | 25,853 | yes | yes | yes |
| M379 | `rc3-e2453fd51df5f14c` | T6 | 58,766 | 26,222 | 374,556 | 26,222 | yes | yes | yes |
| M380 | `rc3-e2f0f115a6d5cc9d` | T7 | 64,726 | 21,693 | 327,553 | 21,693 | yes | yes | yes |
| M381 | `rc3-e391fdd1d03ecfbc` | T4 | 94,670 | 20,386 | 486,522 | 20,386 | yes | yes | yes |
| M382 | `rc3-e4b1c69ae1562863` | T1 | 95,164 | 20,386 | 486,142 | 20,386 | yes | yes | yes |
| M383 | `rc3-e59c53ac92dfb0f9` | T1V | 82,830 | 20,386 | 457,308 | 23,561 | yes | yes | yes |
| M384 | `rc3-e670735d48c5a685` | T7 | 73,110 | 16,303 | 341,985 | 21,385 | yes | yes | yes |
| M385 | `rc3-e72a071f36813439` | T1 | 75,204 | 17,670 | 391,075 | 17,744 | yes | yes | yes |
| M386 | `rc3-e766a795b1d8d96d` | T1V | 86,487 | 20,921 | 400,145 | 21,222 | yes | yes | yes |
| M387 | `rc3-ea88fc4bfe101d3a` | T5 | 63,609 | 18,451 | 295,098 | 18,451 | yes | yes | yes |
| M388 | `rc3-eb4fd5388913101d` | T1V | 83,575 | 24,085 | 391,376 | 24,085 | yes | yes | yes |
| M389 | `rc3-ebbfa2155b518ddb` | T6 | 87,300 | 20,181 | 428,016 | 20,666 | yes | yes | yes |
| M390 | `rc3-ec1a721bb45a480c` | T4 | 44,016 | 28,094 | 397,674 | 28,094 | yes | yes | yes |
| M391 | `rc3-ed676d9306778d95` | T6 | 85,561 | 20,161 | 423,024 | 20,161 | yes | yes | yes |
| M392 | `rc3-ee5ef02d2593e5a0` | T4 | 78,096 | 30,316 | 404,701 | 30,316 | yes | yes | yes |
| M393 | `rc3-ef8fd1a4980a277e` | T1V | 64,777 | 20,386 | 400,798 | 23,074 | yes | yes | yes |
| M394 | `rc3-f11a7c622874b221` | T3 | 60,003 | 12,474 | 287,209 | 21,148 | yes | yes | yes |
| M395 | `rc3-f18d530b6e005d61` | T1V | 93,181 | 20,386 | 484,480 | 20,386 | yes | yes | yes |
| M396 | `rc3-f315fdcdf62bdd88` | T4 | 59,837 | 12,474 | 317,062 | 17,281 | yes | yes | yes |
| M397 | `rc3-f4009831931f7b63` | T5 | 69,931 | 17,681 | 316,557 | 23,166 | yes | yes | yes |
| M398 | `rc3-f40a2c2dc54d17e0` | T5 | 80,018 | 29,321 | 358,433 | 29,321 | yes | yes | yes |
| M399 | `rc3-f4fd1833675128f8` | T1 | 79,689 | 26,730 | 445,463 | 26,730 | yes | yes | yes |
| M400 | `rc3-f64efac4b05a1a5a` | T1V | 50,077 | 25,422 | 358,200 | 25,422 | yes | yes | yes |
| M401 | `rc3-f6d049237f50da9c` | T1V | 84,989 | 24,595 | 453,894 | 24,595 | yes | yes | yes |
| M402 | `rc3-f80446d2fdf4d0de` | T4 | 83,034 | 24,469 | 422,555 | 24,469 | yes | yes | yes |
| M403 | `rc3-f810283541e5a7a1` | T1 | 30,568 | 22,710 | 288,734 | 22,710 | yes | yes | yes |
| M404 | `rc3-f858592e3f354ef7` | T1 | 66,340 | 29,726 | 353,659 | 29,726 | yes | yes | yes |
| M405 | `rc3-f8b612de03e4dc7f` | T6 | 96,455 | 20,386 | 487,939 | 20,386 | yes | yes | yes |
| M406 | `rc3-fa006b07a84fcd68` | T7 | 55,470 | 15,467 | 312,942 | 20,163 | yes | yes | yes |
| M407 | `rc3-fab7567d7e5e1ff0` | T1 | 61,224 | 16,964 | 321,102 | 17,281 | yes | yes | yes |
| M408 | `rc3-fadd4dbbb70a5633` | T1V | 96,775 | 20,386 | 488,760 | 20,386 | yes | yes | yes |
| M409 | `rc3-fb06388112eeadba` | T1 | 70,962 | 21,250 | 404,346 | 23,129 | yes | yes | yes |
| M410 | `rc3-fb27f18d5e742011` | T4 | 82,623 | 24,666 | 394,148 | 24,666 | yes | yes | yes |
| M411 | `rc3-fc3f3af0c33ccf62` | T6 | 73,271 | 15,617 | 376,398 | 17,281 | yes | yes | yes |
| M412 | `rc3-fc4cbd03c8c2bb7f` | T1 | 64,256 | 14,856 | 324,736 | 21,549 | yes | yes | yes |
| M413 | `rc3-feaab4e8c3b49dee` | T7 | 77,431 | 20,958 | 429,833 | 20,958 | yes | yes | yes |
| M414 | `rc3-ff97a4602004290a` | T1V | 40,052 | 25,258 | 404,257 | 25,258 | yes | yes | yes |
| M415 | `rc3-ffc5d6265b219cae` | T5 | 59,583 | 34,332 | 408,975 | 34,332 | yes | yes | yes |
| M416 | `rc3-ffcd669679aaa7b7` | T5 | 81,930 | 27,091 | 445,226 | 27,091 | yes | yes | yes |
| M417 | `rc3-ffd874d89ab256b4` | T1 | 56,625 | 18,593 | 254,694 | 18,593 | yes | yes | yes |

