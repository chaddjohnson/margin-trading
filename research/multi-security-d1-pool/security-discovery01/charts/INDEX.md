# MSD1-SD01 — chart index (static SVG; captions inside each file; tables in RANKINGS.md and results/)

| File | Caption |
|---|---|
| `prices-p1.svg` | Normalized closes, ranks 1–16, common log scale (small multiples). |
| `prices-p2.svg` | Normalized closes, ranks 17–32, common log scale (small multiples). |
| `prices-p3.svg` | Normalized closes, ranks 33–48, common log scale (small multiples). |
| `prices-p4.svg` | Normalized closes, ranks 49–64, common log scale (small multiples). |
| `prices-p5.svg` | Normalized closes, ranks 65–67, common log scale (small multiples). |
| `overlay-top8.svg` | Top 8 by score, normalized closes on one log scale. |
| `overlay-reference6.svg` | The six reference securities, normalized closes on one log scale. |
| `episodes-IYT.svg` | IYT: deterministic representative episodes (3 panels). |
| `episodes-IBB.svg` | IBB: deterministic representative episodes (3 panels). |
| `episodes-IGV.svg` | IGV: deterministic representative episodes (3 panels). |
| `episodes-DE.svg` | DE: deterministic representative episodes (4 panels). |
| `episodes-MSFT.svg` | MSFT: deterministic representative episodes (4 panels). |
| `episodes-QQQ.svg` | QQQ: deterministic representative episodes (4 panels). |
| `episodes-XLY.svg` | XLY: deterministic representative episodes (4 panels). |
| `episodes-SLV.svg` | SLV: deterministic representative episodes (3 panels). |
| `episodes-GDX.svg` | GDX: deterministic representative episodes (3 panels). |
| `episodes-SMH.svg` | SMH: deterministic representative episodes (4 panels). |
| `episodes-DIS.svg` | DIS: deterministic representative episodes (3 panels). |
| `episodes-ITB.svg` | ITB: deterministic representative episodes (4 panels). |
| `episodes-VGT.svg` | VGT: deterministic representative episodes (4 panels). |
| `heatmaps-tau3.svg` | Recovery-probability heatmaps (θ × h) at target 3 % for the top 20 and the reference six, with counts and censoring. |
| `heatmaps-tau5.svg` | Recovery-probability heatmaps (θ × h) at target 5 % for the top 20 and the reference six, with counts and censoring. |
| `frequency.svg` | C1 opportunity frequency for all 67 in rank order. |
| `productivity.svg` | C3 net per occupied day for all 67 in rank order (diverging around zero). |
| `overlap-theta5-w1.svg` | 67 × 67 pairwise overlap of θ 5 % triggers (±1 session), lift vs independence. |
| `overlap-theta10-w1.svg` | 67 × 67 pairwise overlap of θ 10 % triggers (±1 session), lift vs independence. |

Episode selections (deterministic rules, PROTOCOL.md §9):

- IYT: R1 hit with the median time to target → trigger 2016-04-07; R1 complete event with the worst adverse path → trigger 2018-10-09; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-27
- IBB: R1 hit with the median time to target → trigger 2020-06-11; R1 complete event with the worst adverse path → trigger 2021-02-22; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-03-09
- IGV: R1 hit with the median time to target → trigger 2016-12-01; R1 complete event with the worst adverse path → trigger 2020-02-24; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-27
- DE: R1 hit with the median time to target → trigger 2021-01-27; R1 complete event with the worst adverse path → trigger 2022-04-22; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-01-29; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-02-22
- MSFT: R1 hit with the median time to target → trigger 2017-06-29; R1 complete event with the worst adverse path → trigger 2020-02-21; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-25; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-13
- QQQ: R1 hit with the median time to target → trigger 2021-05-12; R1 complete event with the worst adverse path → trigger 2020-02-24; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-27; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-20
- XLY: R1 hit with the median time to target → trigger 2018-02-05; R1 complete event with the worst adverse path → trigger 2020-02-25; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-27; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-19
- SLV: R1 hit with the median time to target → trigger 2016-04-01; R1 complete event with the worst adverse path → trigger 2024-10-31; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-08-11
- GDX: R1 hit with the median time to target → trigger 2016-04-14; R1 complete event with the worst adverse path → trigger 2016-08-22; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-06-03
- SMH: R1 hit with the median time to target → trigger 2016-06-24; R1 complete event with the worst adverse path → trigger 2020-02-24; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-25; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-20
- DIS: R1 hit with the median time to target → trigger 2021-01-15; R1 complete event with the worst adverse path → trigger 2019-08-05; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-01-27
- ITB: R1 hit with the median time to target → trigger 2024-09-05; R1 complete event with the worst adverse path → trigger 2020-02-25; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-27; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-18
- VGT: R1 hit with the median time to target → trigger 2018-06-27; R1 complete event with the worst adverse path → trigger 2020-02-24; first 10 % event triggered in 2020 (τ 5 %, h 30 d) → trigger 2020-02-25; first 10 % event triggered in 2022 (τ 5 %, h 30 d) → trigger 2022-01-19
