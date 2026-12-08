# MSD1-A04D — summary (optional per-book post-cap reentry cooldown: implementation, GPU Phase 14 acceptance, `main` integration, matched pilot over the 56 COPX-free pools)

Development window 2016-01-04 → 2024-12-31 only; the validation window 2025-01-01 → 2026-10-23 stayed sealed. COPX
excluded (0 COPX door openings); A04E cancelled; ≤ 5 books. Official evaluations on the attested GPU only (GPU Phase 14,
record `76ff80fd…`, gb14 `3bdfc8bd…`, `GPU-ae5f222c…`; CPU-scored 0). **Nothing is selected, adopted or
deployment-qualified.** Details: `REPORT.md`; verification: `VERIFY.md`; decisions: `NEXT.md`.

## What ran

- **Engineering:** the cooldown (after a FUNDED unconditional-maximum-hold exit on session S, the book's decisions before
  S + N are refused as `'post-cap cooldown'`; N 1–252 sessions; requires the book's cap; never queued; virtual books
  unchanged; OFF byte-identical), CPU reference + shared CUDA `poolCore` (protocol v8, bit 43), per-book OFF / fixed /
  searchable domains and conditional genes. **GPU Phase 14 ACCEPTED** 2026-12-08T02:39:11Z (92 gates, one attempt; record
  `76ff80fd…`, pinned out of band; supersedes Phase 13). Merged into `main` (`9b97ae1b`, evidence `1081c4d4` =
  `origin/main`), verified there and on the study branch (`d607926e`).
- **Frozen protocol** (`03fbcd51…`): 112 starting rows (56 pools × primary + A03-selected), 11,440 arms (A OFF; B common or
  single-book caps 5/15/30/60 days; C each B + cooldown 1/2/3/5/10 sessions), 1,120 instrumented arms, S1-SEL extremes,
  fixed-policy chronology (8,520 chains), a predeclared non-official CPU diagnostic.
- **Pilot PASS** after AM1 (the first check's fold-anchor constant was wrong; failed check preserved; re-check 14/14:
  A = A03, B = A04, fold anchors, cooldown detail, determinism under stop / unit kill / server kill).
- **Official evaluations:** 1,543,973 (ledger; 1,544,462 including the interrupted pilot attempts) of 2,000,000; 291 jobs,
  0 failed; job wall 9.7 h. CPU diagnostic 1,882 of 5,000 replays, 0 mismatches. Archives compressed 6.68 GB → 315 MB.

## What we found

| | Result |
|---|---|
| Net vs the cap-only arm | **No general improvement.** 9,440 C/B pairs: median Δ $0; mean −$1,023 / −$1,159 / −$576 / −$146 at 2 / 3 / 5 / 10 sessions; improved vs degraded 174/363, 294/426, 427/428, 592/447. The 1-session cooldown never fired. |
| By cap | Short caps hurt (5 days: 591 / 982, common:5 median −$6.3k to −$13.6k); long caps help a little where it binds (30 days 268 / 125, 60 days 154 / 2). The cap itself still loses to OFF (B vs A median −$23.8k); the cooldown rescues it in 52 of 6,960 losing cases. |
| Risk | Two-sided and small: centre qualification gained/lost 7/11, 11/12, 21/10, 22/9; principal loss lower 285 / higher 19 pairs; instrumented Q1–Q6 gained 17 / lost 25; selection robust C vs B mean −$1,082. |
| Capital | Idle more often: 83 % of refusals met a free slot; the median idle gap after a cooled cap exit rises 10 → 16 sessions; fewer lots, less interest and cost. |
| Mechanism | Forgone winning reentries ($32.0M summed) outweigh avoided losing ones ($14.6M); losses shifted to other books are small; refused trades were 1,391 winners / 1,162 losers. |
| Episodes | 2020: helps (768 / 530 pairs); 2022: does not (1,093 / 1,219). |
| Books | Single-book cooldowns: IYT, DE, ITB, DIS positive sums; GDX, VGT negative. |
| Chronology | common:5 + cooldown raises fold-primary support 11 → 14–24 of 56 (plain-D1 19 → 25–30) via the 2020–21 slice; 15- and 30-day caps + cooldown lower it. Stronger criterion: 77 of 8,520 chains pass, all 5- or 15-day common caps. Fixed-policy labels on one path; the best-looking policy is the worst on the 2016–2024 window. |

## Bottom line

On 2016–2024 with frozen phenotypes the cooldown is not an improvement beyond the cap: it mostly turns a winning cap exit
into idle capital, helping in the 2020 crash and with long caps and costing elsewhere. **Recommendation: defer** — keep the
accepted capability; consider it in A05 only as a jointly searched per-book option with matched arms and the causal
chronology; no common cooldown; drop the 1-session value. Next per the roadmap: SD01 (owner brief). Decisions: `NEXT.md` §2.
