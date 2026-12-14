# MSD1-SD04 — summary (COMPLETE; stopped at Gate D3 for owner review)

**Status.** SD04 is complete. Every 1–5-security subset of the 11-security universe (1,023 subsets) was screened at
every cutoff (C19, C21, C23, C24). That covered 4,621,056 exact pool configurations built from SD03's sealed banks,
86,217 robustness centres and 9,733 independently confirmed P2 centres, with the fixed-subset chronology sealed.

- **Method.** Every official evaluation ran on the attested GPU; there was no CPU fallback.
- **Reconciliation and seals.** Every real-data CPU/GPU reconciliation is bit-identical, and every seal verifies.
- **Data.** Nothing after 2024-12-31 was read.
- **Evidence class.** All results are **in-sample, discovery-informed development evidence**: not validation and not
  deployment-qualified.
- **Earlier stop summaries** are preserved in `stop-original/`, `continuation-o1/` and `continuation-am4/`.

Written 2026-12-14 (UTC).

## Results

**The final development selection (C24).** 606 subsets have an independently qualified selection; 417 abstained (no
tested centre passed Q1–Q6). The role holders:

| Role | Pool centre | Robust R | Centre net / marked DD | Confirmation P10 / P50 / P90 |
|---|---|---:|---:|---:|
| robust-profit | `DE+GDX+IBB+XME+KBE#3.3.3.2.0` | $466,763 | $496,701 / $31,344 | $449,435 / $481,892 / $508,281 |
| balanced | `DE+GDX+IBB+XME+KBE#1.3.3.2.0` | $440,925 | $482,950 / $22,276 | $424,305 / $460,070 / $485,881 |
| actual-profit | `DE+GDX+IBB+XME+XLV#0.2.0.2.4` | $415,005 | $528,806 / $31,010 | $395,501 / $444,990 / $488,339 |
| lower-drawdown | `GDX+XME+SLV#3.0.0` | $306,417 | $327,792 / $18,016 | $293,916 / $323,878 / $350,734 |

**Nominal versus robust.** The best nominal census net is `DE+GDX+IBB+XME+ITB` at $552,305. It is not the robust leader.
The robust order (R = ½ P50 + ½ P10 of 256 joint-neighbourhood draws) is confirmed by fresh draws: Spearman ρ with the
confirmation P10 is 0.97–0.99.

**Chronology: the decisive caveat.** Only **8 subsets** have strict three-cap support for their fixed-subset chain
C19 → C21 → C23 (2020–2024). All are small:

| Subset | Chained net / marked DD |
|---|---:|
| DE+SLV | $93,912 / $28,617 |
| DE+XLB | $67,617 / $30,745 |
| DE+XLB+SLV | $67,030 / $34,113 |
| DE | $64,330 / $34,241 |
| DE+XBI | $64,207 / $37,392 |
| IBB+KBE | $28,930 / $30,747 |
| EWA+SLV | $18,923 / $28,399 |
| EWA | $14,551 / $20,623 |

- **12 more are legacy-only.** The best are GDX+KBE+ITB ($90,223) and GDX+EWA+SLV+KBE+ITB ($86,820).
- **184 complete chains are unsupported**, mostly because pools selected before 2020 and 2022 drew down more than $40k
  in the following slice. Median slice DD was $43,787 in 2020–2021 and $46,653 in 2022–2023, and 70–81 % of slice
  neighbourhood draws breached $40k.
- **819 subsets are incomplete** (abstained at a fold).
- **The top C24 pools are unsupported or incomplete.** For 6 of the 8 strict chains the 2024 slice held no trade.

**Mechanics** (C24 selections):

- Median occupancy is 46 %, and net per held session is $310 at the median.
- 56 % of exits are unconditional-hold-cap exits; 92 % of them are followed by a re-entry (cooldown OFF).
- Shared capital refuses many signals. The most frequent qualification failures are the confirmation risk tail (Q3;
  most frequent at C23 and C24) and a member that is never funded (Q6; most frequent at C19 and C21).

**False negatives.** The rescue sample beyond the nominal top 5,000 per size still qualifies at 0.44–0.81 of the top's
rate. Roughly 35,000–218,000 qualifiable C24 configurations lie outside the nominal top (REPORT §7).

**Comparators** (like with like; no superiority claim):

- N/original = N/emergency is $388,031 / marked DD $19,460 (one continuous development run, same economics).
- SD04's C24 centres are in-sample selections from 1.15 M configurations. Their nominal net is higher at a higher marked
  DD; the balanced centre is close to N on net ÷ DD.
- SD03's best standalone centre is DE, $187,294.

## Spend, checks, state

- **Spend.** 23.223 GPU-job hours (planning bound 53.0 h, hard ceiling 55 h) and 30,892,582 requested (36 M / 40 M), in
  4,005 jobs. The AM4 forecast had been 40.4 h expected, 50.5 h binding.
- **CPU.** 2,009 of 5,000 CPU replay subjects and 6,066 engine runs.
- **Storage.** 4,005 archives, 120.4 GiB → 8.2 GiB zstd, all restore-verified; minimum free disk 225.7 GiB.
- **Checks** (`VERIFY.md`):
  - seals 5,414/5,414; AMENDMENTS append-only; code digest equal to the AM4 freeze;
  - door openings 5,482/5,482 ≤ 2024-12-31;
  - tests 68 + 11 + 109 pass; preflight PASS; acceptance VERIFIED;
  - no units running; `main` unchanged.
- **Disclosed incidents** (`AMENDMENTS.md`, REPORT §12):
  - the AM4 one-job reprojection stop (resolved by owner decision S6-1, no rule changed);
  - a heap exhaustion of the CPU chain tool (rerun unchanged with a larger heap);
  - three report-renderer fixes and two post-campaign check fixes, all outside the evaluation code.

## Gate D3 (owner review)

`NEXT.md` proposes SD05 candidate selection and A05/A06 budget alternatives. **Nothing is authorized or started:** no SD05,
A05, A06, validation or deployment.
