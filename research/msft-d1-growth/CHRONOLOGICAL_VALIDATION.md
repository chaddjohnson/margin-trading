# Chronological validation (brief Phase 5F and Phase 6; PROTOCOL.md §11–§12)

**Every window here is retrospective, previously examined market history.** MSFT itself was never optimized by the
program. But its 2016–2026 history is public, and the broad-market episodes of 2020, 2022 and 2025–2026 were examined by
many earlier studies of other instruments (VGT, GDX, TSLA) (PROTOCOL.md §2). The folds and the 2025–2026 validation test
this study's *procedure* on later data. They are not a pristine holdout and give no prospective evidence.

## 1. Design (frozen before any official evaluation)

| Fold | Training door (development through) | Next slice (evaluated once, after the fold's selection was sealed and committed) |
|---|---|---|
| C19 | D19 (2019-12-31; 1,006 sessions) | 2020-01-02 → 2021-12-31 (on D21, 1,511 sessions) |
| C21 | D21 (2021-12-31; 1,511) | 2022-01-03 → 2023-12-29 (on D23, 2,012) |
| C23 | D23 (2023-12-29; 2,012) | 2024-01-02 → 2024-12-31 (on D24, 2,264) |
| C24 | D24 (2024-12-31; 2,264) | **validation** 2025-01-02 → 2026-10-30 (on FULL, 2,723 sessions, once) |

Each slice is evaluated as **one continuous run from 2016-01-04**. State, open lots and marks carry across the boundary,
and nothing is retuned. Slice P&L is the change of marked net from the boundary close. Slice DD is the strict minute
tracker restarted at the boundary close; the whole-run DD is reported beside it. The ceiling is **$35,000 marked drawdown
= 35 % of the initial $100,000 trading allocation**. It is a research criterion on historical paths, never an enforceable
loss limit.

An arm's **sequential procedure** chains each fold's primary over its own next slice, from 2020-01-02 to 2024-12-31. A
switch costs 5 bps of $100,000 per open lot closed or adopted, and the drawdown is exact. The procedure is **supported**
iff every fold produced a primary, the chained net is > 0 and the chained DD is ≤ $35,000. Outcome condition (b) requires
this for the arm's primary. The five arm procedures are the independent tests. The sub-populations (D-A, G-P, G-U, J-P,
J-U, S-P, S-U) are report-only; the roles and the external controls are descriptive.

## 2. Fold primaries on their next slice (sealed `results/slices/C19.json`, `C21.json`, `C23.json`)

| Arm | C19 → 2020–2021: P&L / reset DD | C21 → 2022–2023 | C23 → 2024 |
|---|---|---|---|
| D | `C19/D/refine/D.D1/R104#1` +$19,779.44 / $30,031.83 | `C21/D/refine/D.C1/R108#1` **−$50,778.28 / $67,539.44 ✗** | `C23/D/refine/D.B1/R102#1` +$5,003.47 / $19,431.26 |
| G | `C19/G/refine/G.h1.s1/R104#1` **−$2,994.66 / $47,429.55 ✗** | `C21/G/refine/G.h0.s0/R105#1` **−$1,687.94 / $44,377.84 ✗** | `C23/G/refine/G.h2.s1/R103#1` +$7,374.33 / $16,567.57 |
| C | `DF1×GF1` +$3,954.91 / **$47,429.55 ✗** | `DF3×GF1` **−$31,718.99 / $62,054.40 ✗** | `DF1×GF3` +$5,003.47 / $19,431.26 |
| J | `J.A0.h2.s0/R104#1` +$89,478.96 / **$38,988.36 ✗** | `J.C0.h0.s0/R104#1` +$1,690.26 / **$51,681.74 ✗** | `J.D0.h1.s1/R102#1` −$1,220.71 / $16,659.60 |
| S | `S.C19F1.h1.s0/R108#1` +$39,674.32 / $33,514.14 | `S.C21F3.h2.s0/R104#1` **−$52,204.97 / $82,729.00 ✗** | `S.C23F1.h2.s0/R101#1` +$5,003.47 / $19,431.26 |

**$35,000 breaches, reported as such (brief Phase 6):** 8 of the 15 independent fold-primary slices breach the ceiling:
G, C and J in 2020–2021, and **all five arms in 2022–2023**. None breaches in 2024. The whole-run DDs through 2023 are
larger still: D $73,307, G $51,179, C $68,855, J $58,957, S $91,836.

**The breach belongs to the region, not only to the centre.** Each slice row carries its primary's training selection
family (256 draws, regenerated exactly) replayed on the slice. In 2022–2023 the share of draws that breach $35,000 is D
95.7 %, G 60.5 %, C 100 %, J 100 % and S 100 %. The same draws breached in 2.7–7.4 % of cases on the training window. In
2020–2021 the shares are D 24.2 %, G 68.0 %, C 59.0 %, J 78.9 % and S 32.8 %, against 0–0.4 % on training. In 2024 the
shares are 0 % for every arm.

**What happened in each slice** (lot ledgers in the slice rows; "D1" and "Growth" are D1·MSFT and Growth·MSFT, the two
books in the engine's VGT-named slot):

- **2020–2021.** G's and C's breach is **marked-equity giveback, not principal loss**. G's equity was $146,413 at the
  2019 boundary and rose to $173,361 by the 2020-02-10 close, carried by a Growth lot opened 2018-12-20. It fell to
  $127,506 by 2020-03-12. The lot closed on its trend exit on 2020-03-13, still +$33,100. J's breach is likewise mostly giveback. Its D1
  lot entered 2018-12-26 closed +$62,453 on 2020-02-24. The next D1 lot, entered 2020-02-28, reached −$15,003 marked
  before its maximum-hold exit at −$2,672. J then gained in the rebound: one open lot was +$54,421 at the 2021 boundary.
- **2022–2023.** This is the decisive slice, and here the losses are mostly realized principal losses:
  - **D** (`D.C1`: D1 with a protective stop) entered 16 lots in the slice, and 12 of them lost. Ten exited on the
    protective stop at −$5,076 to −$5,528, and two gapped through it (−$5,348, and −$7,091 on 2022-10-25). A lot
    carried in from 2021-12-02 also gapped through (−$6,345). Three trailing-stop winners (+$8,264, +$1,547, +$9,829)
    and one lot open at the end (+$1,888) came back.
  - **C and S**, on the C21 slice, share the same frozen D1 finalist (DF3). Its three 2022 D1 lots lost −$15,070,
    −$15,799 (gap) and −$12,659.
  - **J**'s one 2022 D1 lot was held from 2022-01-24 to 2022-10-11 and lost −$29,214 on its protective stop.
  - **G**'s Growth lot entered 2022-02-25 was still open at the 2023 boundary. It was marked −$35,231 at its worst.
- **2024.** Each primary's slice net comes from the lot it carried across the boundary from late 2023. For D, C and S
  that lot is D1 2023-10-02 → 2024-07-31, +$20,025 in total, part of it earned before the boundary. Each primary then
  opened one new lot in August 2024, and every one of them lost (−$329 to −$1,794).

## 3. The sequential procedures (sealed `results/sequential.json` `a22242d6…`, commit `d4117aed`)

| Procedure | Net 2020–2024 (charges incl.) | Sequential DD | Worst DD | Verdict |
|---|---:|---:|---|---|
| **D** | **−$26,145.37** | **$76,766.42** | C21, from the 2021 peak across the boundary | **unsupported** |
| **G** | +$2,541.73 | **$74,056.53** | C21, from the 2021 peak | **unsupported** |
| **C** | **−$22,910.61** | **$84,783.53** | C21, from the 2021 peak | **unsupported** |
| **J** | +$89,748.51 | **$56,076.30** | C21, from the 2021 peak | **unsupported** |
| **S** | **−$7,727.18** | **$85,175.60** | C21, from the 2021 peak | **unsupported** |
| D-A (report-only) | +$35,788.57 | $70,873.33 | | unsupported |
| G-P (report-only) | −$22,354.98 | $68,881.58 | | unsupported |
| G-U (report-only) | −$8,095.77 | $84,968.45 | | unsupported |
| J-P (report-only) | +$85,675.70 | $50,454.48 | | unsupported |
| J-U (report-only) | +$44,214.94 | $70,261.78 | | unsupported |
| S-P (report-only) | −$7,727.18 | $85,175.60 | | unsupported |
| S-U (report-only) | +$11,203.21 | $64,913.49 | | unsupported |

**No independent procedure is supported, so no finalist can satisfy (b) and no research candidate is possible.** This
was sealed and committed (`d4117aed`, 2026-11-29T22:11:28Z) before the D24 training door opened (22:21:03Z), and so before
any C24 selection or any look at 2025–2026. Every arm's sequential drawdown is set in 2022–2023 and exceeds the ceiling
by 60 % (J) to 143 % (S). D, C and S also lose money over the five years. J's positive net (+$89,749) is almost all the
2020–2021 rebound (+$89,479).

**Descriptive paths (never nominations).** Of the 15 role paths (robust-profit, balanced, lower-drawdown per arm), three
stay under the ceiling: D's lower-drawdown role (+$7,872 / $29,581), G's (+$36,995 / $31,321) and J's (+$20,395 /
$21,508). The frozen rule nominates only the primary.
Picking one of them now would be selection on the folds. They are reported only as descriptive evidence about the
lower-drawdown region.

**External controls, labelled.** New L0's and N/original's VGT D1 and VGT Growth books, projected unchanged onto MSFT,
stay under the ceiling on every slice:

| Control (fixed, never re-selected) | Arm | Net 2020–2024 | DD |
|---|---|---:|---:|
| New L0 on MSFT | D | +$30,917 | $19,078 |
| N/original on MSFT | D | +$34,666 | $13,257 |
| New L0 on MSFT | G | +$19,857 | $10,608 |
| N/original on MSFT | G | +$20,642 | $10,179 |
| New L0 on MSFT | J | +$50,775 | $19,078 |
| N/original on MSFT | J | +$55,309 | $13,257 |

**These are not an independent test.** Both incumbents were chosen on VGT/GDX with 2016–2026 in view, and VGT is a
technology-sector fund that holds MSFT. Each is a single fixed vector, not a search-and-selection procedure re-run at
every cutoff, and none is ever a member, seed, finalist or primary (PROTOCOL.md §4, AD11). With that caveat, the
contrast is stark in 2022–2023, the slice where every primary breached. New L0's MSFT D1 book earned +$26,692 with an
$11,145 drawdown there, and N/original's +$26,041 / $12,865.

## 4. The validation: C24 → 2025-01-02 → 2026-10-30 on FULL, once

The C24 selection (`results/selection/C24.json` `173d9b5e…`, sealed 2026-11-30T05:07:47.910Z) was frozen with its
finalists, their labels and their (a), (b) and (d) flags in `FROZEN_SELECTION.json` (`190a8b62…`, 05:15:32.812Z, commit
`2e983d14`). The FULL door was authorized (05:15:34.059Z, `6755fefa`) and then opened **once** for the official validation
(05:15:41.313Z; job `C24-validation`, 10,640 requested GPU evaluations; sealed 05:16:12.924Z, `cd74600e`). The outcome
followed at 05:16:13.691Z (`b7bbf3db`). Each subject is one continuous run from 2016-01-04. Its validation P&L is the
change in marked net from the 2024-12-31 close, and its reset DD is the strict minute tracker restarted at that close.
The 2025–2026 sessions are **retrospective, previously examined broader-market history, never a pristine holdout**.

| Arm primary (C24) | Validation P&L | Reset DD | Whole-run net / DD | V1 / V2 / V3 | 2025 / 2026 | Validation neighbourhood (256 draws): median P&L, p10, breach share |
|---|---:|---:|---:|:---:|---:|---|
| D `D.D1/R108#1` | −$4,907.62 | $11,937.44 | $160,349.19 / $28,924.10 | ✗ ✓ ✓ | −$4,228 / −$679 | −$679, −$4,230, 0 % |
| G `G.h0.s1/R103#1` | −$8,970.73 | $21,226.98 | $199,034.80 / $31,532.29 | ✗ ✓ ✓ | −$14,843 / +$5,872 | −$9,206, −$14,811, 0 % |
| C `DF1×GF1` | −$3,036.89 | $21,906.22 | $237,458.06 / $28,924.10 | ✗ ✓ ✓ | −$8,230 / +$5,193 | −$9,043, −$14,896, 0 % |
| J `J.D1.h0.s1/R104#1` | **+$41,698.65** | $22,567.77 | $309,329.45 / $30,471.52 | ✓ ✓ ✓ | −$3,846 / +$45,545 | +$41,624, +$36,254, 0 % |
| S `S.C24F1.h2.s0/R105#1` | **+$5,076.64** | $23,660.94 | $296,032.83 / $32,760.96 | ✓ ✓ ✓ | −$260 / +$5,336 | +$2,206, −$10,229, 1.6 % |

- **No primary breached the ceiling in the validation**, but three of the five lost money (V1 fails for D, G and C). All
  five whole-run DDs stay between $28,924 and $32,761, inside the $35,000 ceiling. These maxima were set in
  development, not in the validation.
- **J's validation gain is concentrated in one open lot.** It made −$3,846 in 2025 and +$45,545 in 2026. A D1·MSFT lot
  entered 2026-06-18 was still open at 2026-10-30, marked +$33,635, so about 81 % of the validation P&L is unrealized at
  the last close. The validation neighbourhood is consistent with that (p10 +$36,254, no breach), because nearby vectors
  hold the same lot.
- **S's gain is thin.** It is +$5,077 at 5 bps, +$4,665 at 10 bps and **−$2,854 at 20 bps**. Its neighbourhood median is
  +$2,206, its p10 is −$10,229, and 4 of 256 draws breach.
- **Role holders:** only **5 of the 14** C24 role-holder finalists pass V1–V3: D/balanced (+$35,627 / $23,445),
  D/lower-drawdown (+$6,820 / $16,002), J/balanced (+$40,603 / $22,774), S/robust-profit (+$1,398 / $28,209) and
  S/lower-drawdown (+$35,627 / $23,445).
  - **Seven breach the ceiling** in 2025–2026, with reset DDs of $51,291 to $54,061: G/robust-profit, G/balanced,
    G/lower-drawdown, C/robust-profit, C/balanced (also C/lower-drawdown), J/robust-profit and S/balanced. G/balanced and
    both C pairs report the identical −$795.77 / $54,061.40.
  - **Two lose money** without breaching: D/robust-profit (−$1,573) and J/lower-drawdown (−$15,942).
- **External controls** (fixed VGT phenotypes, chosen with this history in view): validation +$11,755 to +$44,682 with
  reset DDs of $6,292 to $21,021. They pass V1–V3 in every arm, at a fraction of the development nets.

**The determination** (`results/outcome.json` `ebc48c2e…`): **NO QUALIFYING MSFT CANDIDATE.** No arm's sequential procedure
is supported (§3), so condition (b) fails for every primary whatever the validation shows. J's and S's primaries are
**development-qualified without chronological support**: (a), (c) and (d) hold, and (b) fails. By standard §1.8 they are not
deployment-qualified candidates without an explicit user decision. D's, G's and C's primaries also fail V1. The
independent reconciler re-derives all of it (`OUTCOME_IDENTITY_RECONCILIATION.md`: 473/473 checks, 20/20 mutation cases).

## 5. Data-door timeline (`results/doors.jsonl`; all times UTC)

| Event | Time | Record |
|---|---|---|
| Engineering gates before the freeze: the D19–D24 doors opened for CPU/GPU parity, determinism and identities (equality only; E4–E6, 80 entries) and the E9 pilot (D21, 1; counts, timings and stop reasons only); the D24 parity-test door of E3 (1); New L0's and N/original's own VGT/GDX FULL known-target door for the E3 reproduction (1, non-official; not MSFT) | 2026-11-28T08:46:06Z – 08:58:01Z | `results/engineering/E3`–`E6` |
| **Protocol frozen** | 2026-11-28T09:31:30.784Z | commit `2799dc78` (09:31:38Z) |
| First official job (C19 D broad) opens D19 | 09:32:17Z | attestation 16/16 |
| C19 selection sealed and committed → D21 opened for the C19 slice | 13:11:52Z → 13:11:55.8Z | `86a3c922` → `fd98592c` |
| C21 selection sealed and committed → D23 opened for the C21 slice | 18:07:06Z → 18:07:10.9Z | `5a1ec689` → `4b9ecde5` |
| Diagnostics tool engineering test (D19 only, labelled, non-official; D19 was already open to every arm) | 2026-11-29T16:06:38Z – 16:06:46Z (7 entries) | `ec543753` |
| C23 selection sealed and committed → D24 opened for the C23 slice | 22:10:50Z → 22:10:56.0Z | `366a036b` → `3e288886` |
| Sequential verdicts sealed, before D24 training | 22:11:28Z | `d4117aed` |
| D24 training opened (C24 D broad) | 22:21:03.5Z | |
| C24 selection sealed and committed (no further training door) | 2026-11-30T05:07:47.910Z | `b62322a3` |
| `freeze-selection` stopped fail-fast on the A1 defect; nothing sealed, no door opened | 05:07:48Z | `cache/logs/chain-C24.log` |
| Code amendment A1 sealed and committed | 05:14:42.708Z | `483acb8d`, `3571e28a` |
| `FROZEN_SELECTION.json` sealed and committed | 05:15:32.812Z | `2e983d14` |
| FULL authorization sealed and committed | 05:15:34.059Z | `6755fefa` |
| **FULL opened once: the official validation** | 05:15:41.313Z | job `C24-validation`; `cd74600e` (05:16:12.9Z) |
| Outcome sealed and committed | 05:16:13.691Z | `b7bbf3db` |
| Report-only diagnostics on FULL after the sealed outcome (buy-and-hold control, lot-level CPU replays) | 05:17:29Z, 05:17:37Z | `reports/diagnostics/` |

**Disclosure: the pre-freeze integrity reads of MSFT's FULL file are recorded in their gate records, not in the door
log.** The data audit (Phase 1) counted MSFT FULL's rows, sessions and gaps (counts only: no 2025–2026 return was
computed). Gate E2 loaded every MSFT door, FULL included, and compared it bar by bar with the canonical partition path
(equality hashes and split-sized gap counts only). E2 used the door builder directly, not the logging opener, so those
reads appear in `MSFT_DATA_AUDIT.json` and `results/engineering/E2-data.json` (sealed in `gates.json` 2026-11-28T09:31:22Z)
and not in `results/doors.jsonl`. **No strategy was evaluated on MSFT FULL before the validation, and no box,
threshold, budget, cell or rule was derived from any MSFT profit or drawdown** (PROTOCOL.md §2). The door log's only
pre-freeze FULL entry is the E3 reproduction of the incumbents on their own VGT/GDX data.
