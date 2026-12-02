# Assignment 4 — report-only ablations (FINAL_EVALUATION_PLAN.md §4): differences from the parent member

Report-only manual post-validation evaluation on the pinned vintage 2016-01-04 → 2026-12-01 (results/final/vintage.json 9ff74a2a…). 2025–2026 and the November 2026 episode were previously examined (the episode motivated this study): descriptive, never selection, qualification or chronological evidence; no member is deployment-qualified.

Each row: the parent member with one new mechanism OFF on one book (or all new mechanisms OFF = its T0-equivalent), every other parameter unchanged. Differences are ablation − parent (marked window change; all history worst D1 liquidation loss). Never ranked, selected or promoted.

## Summary by ablation kind

| ablation | rows | identical to parent (whole run) | different entries (median) | median Δ full net | median Δ post-val net | median Δ full D1 worst liq. |
|---|---|---:|---:|---:|---:|---:|
| GDX A1 OFF | 67 | 24 | 2 | 0.00 | 0.00 | 0.00 |
| GDX A3 OFF | 39 | 2 | 12 | −3,728 | 0.00 | 1,889 |
| GDX T1V OFF | 37 | 25 | 0.00 | 0.00 | 0.00 | 0.00 |
| GDX restriction OFF | 121 | 35 | 7 | 0.00 | 0.00 | 0.00 |
| VGT A1 OFF | 67 | 19 | 1 | 0.00 | 0.00 | 0.00 |
| VGT A3 OFF | 47 | 3 | 4 | 3,446 | 0.00 | 0.00 |
| VGT T1V OFF | 33 | 17 | 0.00 | 0.00 | 0.00 | 0.00 |
| VGT restriction OFF | 100 | 76 | 0.00 | 0.00 | 0.00 | 0.00 |
| all new mechanisms OFF (T0-equivalent) | 329 | 93 | 4 | 0.00 | 0.00 | 0.00 |

## Named members: every ablation

| parent | ablation | identical | Δ dev | Δ val | Δ post-val | Δ full | Δ full D1 worst liq. | Δ episode |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `rc3-00e3fc24…` | GDX restriction OFF | no | −4,291 | −4,945 | 4,713 | −4,523 | 0.00 | −7,081 |
| `rc3-00e3fc24…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-00e3fc24…` | all new mechanisms OFF (T0-equivalent) | no | −4,291 | −4,945 | 4,713 | −4,523 | 0.00 | −7,081 |
| `rc3-03dfaced…` | GDX restriction OFF | no | −1,338 | 12,780 | −554 | 10,888 | 0.00 | 0.00 |
| `rc3-03dfaced…` | all new mechanisms OFF (T0-equivalent) | no | −1,338 | 12,780 | −554 | 10,888 | 0.00 | 0.00 |
| `rc3-076b3771…` | GDX restriction OFF | no | −9,097 | −320 | −22,875 | −32,292 | 0.00 | −5,112 |
| `rc3-076b3771…` | all new mechanisms OFF (T0-equivalent) | no | −9,097 | −320 | −22,875 | −32,292 | 0.00 | −5,112 |
| `rc3-0f6a3bfa…` | VGT A1 OFF | no | 17,660 | −1,141 | 0.00 | 16,520 | 1,666 | 0.00 |
| `rc3-0f6a3bfa…` | all new mechanisms OFF (T0-equivalent) | no | 17,660 | −1,141 | 0.00 | 16,520 | 1,666 | 0.00 |
| `rc3-1009112e…` | GDX A1 OFF | no | 19,216 | 0.00 | 0.00 | 19,216 | 0.00 | 0.00 |
| `rc3-1009112e…` | all new mechanisms OFF (T0-equivalent) | no | 19,216 | 0.00 | 0.00 | 19,216 | 0.00 | 0.00 |
| `rc3-17d8aa56…` | VGT A3 OFF | no | −79,217 | 1,065 | 0.00 | −78,152 | 1,502 | 0.00 |
| `rc3-17d8aa56…` | all new mechanisms OFF (T0-equivalent) | no | −79,217 | 1,065 | 0.00 | −78,152 | 1,502 | 0.00 |
| `rc3-1c1b11c3…` | GDX A3 OFF | no | 3,836 | 26,688 | 2,372 | 32,896 | 5,257 | 0.00 |
| `rc3-1c1b11c3…` | all new mechanisms OFF (T0-equivalent) | no | 3,836 | 26,688 | 2,372 | 32,896 | 5,257 | 0.00 |
| `rc3-1e9f6830…` | GDX restriction OFF | no | 6,445 | 26,519 | 0.00 | 32,964 | 0.00 | 0.00 |
| `rc3-1e9f6830…` | VGT A1 OFF | no | 2,851 | 0.00 | 0.00 | 2,851 | 5,986 | 0.00 |
| `rc3-1e9f6830…` | VGT A3 OFF | no | −54,677 | −4,846 | 0.00 | −59,524 | 0.00 | 0.00 |
| `rc3-1e9f6830…` | VGT restriction OFF | no | −54,117 | −7,078 | 0.00 | −61,195 | 0.00 | 0.00 |
| `rc3-1e9f6830…` | all new mechanisms OFF (T0-equivalent) | no | −40,606 | 21,672 | 0.00 | −18,934 | 6,814 | 0.00 |
| `rc3-24ac75e7…` | GDX restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-24ac75e7…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-277b3b72…` | GDX T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-277b3b72…` | VGT T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-277b3b72…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-28797066…` | GDX T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-28797066…` | VGT T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-28797066…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-2931e19d…` | GDX A1 OFF | no | −15,320 | 13,534 | 15,855 | 14,069 | 8,704 | 124 |
| `rc3-2931e19d…` | VGT A1 OFF | no | −22,211 | 0.00 | 0.00 | −22,211 | 0.00 | 0.00 |
| `rc3-2931e19d…` | all new mechanisms OFF (T0-equivalent) | no | −37,530 | 13,534 | 15,855 | −8,142 | 8,704 | 124 |
| `rc3-2d85a58b…` | GDX restriction OFF | no | 539 | 36,136 | 0.00 | 36,675 | 0.00 | 0.00 |
| `rc3-2d85a58b…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-2d85a58b…` | all new mechanisms OFF (T0-equivalent) | no | 539 | 36,136 | 0.00 | 36,675 | 0.00 | 0.00 |
| `rc3-2fbcbadb…` | GDX restriction OFF | no | −25,204 | 4,322 | −15,531 | −36,413 | 287 | −5,539 |
| `rc3-2fbcbadb…` | all new mechanisms OFF (T0-equivalent) | no | −25,204 | 4,322 | −15,531 | −36,413 | 287 | −5,539 |
| `rc3-325a380f…` | VGT A1 OFF | no | −9,860 | 0.00 | 0.00 | −9,860 | 0.00 | 0.00 |
| `rc3-325a380f…` | all new mechanisms OFF (T0-equivalent) | no | −9,860 | 0.00 | 0.00 | −9,860 | 0.00 | 0.00 |
| `rc3-3393c453…` | GDX restriction OFF | no | −22,399 | 4,853 | −13,726 | −31,272 | 0.00 | −9,021 |
| `rc3-3393c453…` | all new mechanisms OFF (T0-equivalent) | no | −22,399 | 4,853 | −13,726 | −31,272 | 0.00 | −9,021 |
| `rc3-4a0c7986…` | VGT restriction OFF | no | 0.00 | 910 | 0.00 | 910 | 0.00 | 0.00 |
| `rc3-4a0c7986…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | 910 | 0.00 | 910 | 0.00 | 0.00 |
| `rc3-4a8a8275…` | VGT A1 OFF | no | 0.00 | 7,913 | 0.00 | 7,913 | 676 | 0.00 |
| `rc3-4a8a8275…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | 7,913 | 0.00 | 7,913 | 676 | 0.00 |
| `rc3-4c578941…` | VGT T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-4c578941…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-4fd40912…` | GDX restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-4fd40912…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-509ba507…` | GDX restriction OFF | no | −5,004 | 0.00 | 0.00 | −5,004 | 0.00 | 0.00 |
| `rc3-509ba507…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-509ba507…` | all new mechanisms OFF (T0-equivalent) | no | −5,004 | 0.00 | 0.00 | −5,004 | 0.00 | 0.00 |
| `rc3-61a1c792…` | GDX A1 OFF | no | 0.00 | −5,440 | 0.00 | −5,440 | 5,168 | 0.00 |
| `rc3-61a1c792…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | −5,440 | 0.00 | −5,440 | 5,168 | 0.00 |
| `rc3-66591395…` | GDX restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-66591395…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-71b735d8…` | VGT restriction OFF | no | 0.00 | −2,140 | 0.00 | −2,140 | 0.00 | 0.00 |
| `rc3-71b735d8…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | −2,140 | 0.00 | −2,140 | 0.00 | 0.00 |
| `rc3-71e22fdd…` | GDX A3 OFF | no | 31,455 | −2,880 | −8,068 | 20,506 | 10,629 | −17,258 |
| `rc3-71e22fdd…` | all new mechanisms OFF (T0-equivalent) | no | 31,455 | −2,880 | −8,068 | 20,506 | 10,629 | −17,258 |
| `rc3-74e80c6a…` | GDX A3 OFF | no | −14,220 | −1,595 | 10,232 | −5,583 | 10,758 | −2,711 |
| `rc3-74e80c6a…` | all new mechanisms OFF (T0-equivalent) | no | −14,220 | −1,595 | 10,232 | −5,583 | 10,758 | −2,711 |
| `rc3-80a47332…` | GDX A3 OFF | no | −65,216 | 8,285 | 10,010 | −46,921 | 24,986 | −3,398 |
| `rc3-80a47332…` | all new mechanisms OFF (T0-equivalent) | no | −65,216 | 8,285 | 10,010 | −46,921 | 24,986 | −3,398 |
| `rc3-8122bbd7…` | GDX A1 OFF | no | 22,373 | 2,651 | −2,354 | 22,670 | 2,491 | −15,557 |
| `rc3-8122bbd7…` | all new mechanisms OFF (T0-equivalent) | no | 22,373 | 2,651 | −2,354 | 22,670 | 2,491 | −15,557 |
| `rc3-834a8981…` | GDX T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-834a8981…` | VGT T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-834a8981…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-9d13b8fb…` | GDX T1V OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-9d13b8fb…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-a4d6f67d…` | GDX restriction OFF | no | 0.00 | 36,136 | 0.00 | 36,136 | 0.00 | 0.00 |
| `rc3-a4d6f67d…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | 36,136 | 0.00 | 36,136 | 0.00 | 0.00 |
| `rc3-a6b36ba8…` | GDX restriction OFF | no | 6,388 | −21,752 | 12,905 | −2,459 | −561 | −132 |
| `rc3-a6b36ba8…` | all new mechanisms OFF (T0-equivalent) | no | 6,388 | −21,752 | 12,905 | −2,459 | −561 | −132 |
| `rc3-a76a2ce5…` | GDX restriction OFF | no | 8,367 | −6,276 | 1,703 | 3,794 | 0.00 | 0.00 |
| `rc3-a76a2ce5…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-a76a2ce5…` | all new mechanisms OFF (T0-equivalent) | no | 8,367 | −6,276 | 1,703 | 3,794 | 0.00 | 0.00 |
| `rc3-b07d8d2f…` | VGT T1V OFF | no | 24,610 | 0.00 | 0.00 | 24,610 | 0.00 | 0.00 |
| `rc3-b07d8d2f…` | all new mechanisms OFF (T0-equivalent) | no | 24,610 | 0.00 | 0.00 | 24,610 | 0.00 | 0.00 |
| `rc3-b53d297c…` | GDX A1 OFF | no | 0.00 | 14,905 | 2,469 | 17,374 | 154 | −154 |
| `rc3-b53d297c…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | 14,905 | 2,469 | 17,374 | 154 | −154 |
| `rc3-c14341bf…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-c14341bf…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-c74c0028…` | GDX A3 OFF | no | −7,850 | −7,187 | −15,634 | −30,671 | 990 | 2,035 |
| `rc3-c74c0028…` | VGT A3 OFF | no | 0.00 | 435 | 0.00 | 435 | 431 | 0.00 |
| `rc3-c74c0028…` | all new mechanisms OFF (T0-equivalent) | no | −7,850 | −6,752 | −15,634 | −30,236 | 990 | 2,035 |
| `rc3-c7d4b521…` | GDX A3 OFF | no | 2,657 | −14,737 | −17,015 | −29,095 | 1,615 | 757 |
| `rc3-c7d4b521…` | all new mechanisms OFF (T0-equivalent) | no | 2,657 | −14,737 | −17,015 | −29,095 | 1,615 | 757 |
| `rc3-d10bdd76…` | GDX A1 OFF | no | −12,088 | −1,375 | −1,075 | −14,537 | 2,628 | 248 |
| `rc3-d10bdd76…` | GDX A3 OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-d10bdd76…` | VGT A3 OFF | no | −67,200 | 11,338 | 6,721 | −49,142 | 0.00 | 0.00 |
| `rc3-d10bdd76…` | all new mechanisms OFF (T0-equivalent) | no | −61,234 | 9,963 | 6,969 | −44,302 | 2,628 | 248 |
| `rc3-dcad58d4…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-dcad58d4…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-ddc9d909…` | GDX A1 OFF | no | −8,680 | −5,699 | −489 | −14,868 | 7,314 | 848 |
| `rc3-ddc9d909…` | VGT A1 OFF | no | 0.00 | 8,306 | 0.00 | 8,306 | 0.00 | 0.00 |
| `rc3-ddc9d909…` | all new mechanisms OFF (T0-equivalent) | no | −8,680 | 2,607 | −489 | −6,562 | 7,314 | 848 |
| `rc3-ebbfa215…` | VGT restriction OFF | no | 0.00 | 336 | 0.00 | 336 | 0.00 | 0.00 |
| `rc3-ebbfa215…` | all new mechanisms OFF (T0-equivalent) | no | 0.00 | 336 | 0.00 | 336 | 0.00 | 0.00 |
| `rc3-ec1a721b…` | VGT restriction OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-ec1a721b…` | all new mechanisms OFF (T0-equivalent) | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-f64efac4…` | GDX T1V OFF | no | −3,138 | 28,440 | 3,274 | 28,575 | 13,121 | −16,591 |
| `rc3-f64efac4…` | VGT T1V OFF | no | 0.00 | 1,750 | 0.00 | 1,750 | 0.00 | 0.00 |
| `rc3-f64efac4…` | all new mechanisms OFF (T0-equivalent) | no | −3,138 | 30,190 | 3,274 | 30,325 | 13,121 | −16,591 |
| `rc3-feaab4e8…` | GDX A1 OFF | no | −310 | 0.00 | 0.00 | −310 | 0.00 | 0.00 |
| `rc3-feaab4e8…` | GDX A3 OFF | no | −2,579 | −6,912 | −6,822 | −16,313 | 1,419 | −6,747 |
| `rc3-feaab4e8…` | VGT A1 OFF | yes | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| `rc3-feaab4e8…` | VGT A3 OFF | no | −18,500 | 428 | 0.00 | −18,071 | 389 | 0.00 |
| `rc3-feaab4e8…` | all new mechanisms OFF (T0-equivalent) | no | −21,389 | 5,933 | 17,513 | 2,057 | 9,828 | −7,495 |

