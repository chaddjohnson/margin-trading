# Working note: endorsed-candidate evidence survey (read-only, delegated 2026-11-30; key items re-verified before the report)

Grid order: X, Y, stop, hold, L, buffer, P, W (tenths of a % except hold = calendar days, L/W = sessions). Every D1 book:
entryMode deep, postExit true, stopPolicy net, no swing; 5 bps/side; 11%; one exclusive $100,000 slot.
No repository record shows any candidate adopted, deployed or traded (catalog note; ROADMAP.md:102 "no candidate is an
adopted favourite", inclusion = "permission to inspect").

## CONFIRMED (explicit user words in user-authored briefs)
- VG #2 Balanced S8-VG-F24-3 (config/research-pools/study8-expanded-regime-d1/S8-VG-F24-3.json): VGT d1-bd80e32ee4
  235,9,74,15,78,44,110,55; GDX d1-7b99d2833d 276,1,57,12,243,29,152,12; legacy D1 (no RC). Evidence:
  research/study9-phase-b/brief/ASSIGNMENT.md:5 (2026-11-03) "the user's current favorite"; :153; research/study9-etf-pool-
  discovery/brief/ASSIGNMENT.md:57 "user's current preferred candidate". Status: research only; later anchors moved to New L0
  / N/original; no retraction found.
- C4 = VG #2 D1 pair + VGT Growth #4 (quad f324035d15f69610): research/vg-d1-growth-expanded/brief/BRIEF.md:7 (2026-11-09)
  "The user's current preferred configuration is C4 … preferred benchmark and no-improvement fallback … authorizes research,
  not deployment"; ROADMAP.md:153-154, 166-168. No revocation recorded.
- C4-refined = VG #2 D1 pair + refined Growth c3c1c0d56c4ee3b0 (3B C24/informed-fixed#1 profit, quad 07443ffaeef41e85):
  research/c4-gdx-growth-partner/brief/BRIEF.md:7 "considering … as a new favorite"; no final preference.
- A and B (Priority 3 four-component, VG #2 D1 pair + Growth #4 / 08500a60 + GDX Growth Appendix A): user-directed
  consideration, research/vg-d1-growth-diagnostic/brief/BRIEF.md:14 (2026-11-09); Q3 verdict stays "fail".
- New L0 (5B C24/L0/informed/R1#1 profit; cfg 67cfdd9b62d1e16f; quad a2e385640ca61012): VGT 237,9,73,15,72,42,103,41;
  GDX 277,1,61,13,232,25,152,10; legacy D1. research/vg-l0-session-hold/brief/BRIEF.md:11 "discovered through a highly
  successful optimization process", :431 "Preserve the original as a frozen benchmark"; vg-l0-risk-metrics brief :140
  "Frozen New L0 (official baseline)"; vg-l0-n-successor brief :32 "Immutable original benchmark".
- N/original (A3 Track N C24/informed/GD.VB/R2#1 profit; rc1-f1a8b57cb02455c3; cell GD1.VB0; Growth 134e40dc8739b464):
  VGT 237,2,73,15,70,42,103,41 + protective stop 12.0% (next-session), legacy hold, gate OFF; GDX 277,2,61,13,232,24,152,10
  + protective stop 15.9% (next-session), adaptive hold 13 → 28 days at +7.0%, decline gate K3/r700/c60. Evidence:
  vg-l0-risk-metrics brief :141 "the provisionally favored research finalist; not adopted"; envelope-sensitivity brief :9
  "preferred research challenger"; trailing-stop-audit brief :27; vg-l0-n-successor brief :31,35,285 "retain N/original as
  the preferred research incumbent"; gdx-d1-growth brief :5; docs/data-updates/2026-11-27-assignment-1/BRIEF.md:52,274.
  P5-NS R3 keep N/original (DECISION_REGISTER.md:57); user review F1 open (:63).

## PROBABLE (a user brief treats it as a control/benchmark/candidate)
- Shipped VGT D1 primary d1-ebc9f639b3 216,3,73,8,74,29,90,60 (config/phenotypes/D1/VGT.json primary; legacy D1), in
  catalog pairs #4 (Growth #4) and #5 (Growth 08500a60): docs/strategy-lab/brief/2026-11-11-pooled-candidate-viewing-brief.md:7
  "the four candidates in the user's screenshot"; d1-standalone-etf-opportunity-audit brief :28.
- I1 (New L0 + S1 staged stops, st1-268048c1b4692283): vg-l0-n-successor brief :33 "Secondary research comparison …
  fixed, explicitly S1-enabled external benchmark; do not optimize around it"; :68 "Do not reopen S1 development".
  S1 is a profit-locking staged trailing stop on an EXCLUDED, unmerged branch.

## UNCERTAIN / not endorsed
IJ1 (3B formal primary; VGT 238,9,74,15,72,42,103,52; GDX 277,1,61,13,232,25,157,12; legacy) — named only as a lineage seed;
E, C85, D (3B controls/seeds); A3/P5-NS finalists (N/RA1, L/RA1, F/RA1, F/original, U/original, …) comparison rows only;
risk-envelope control winner (regression example); session-hold C, shadow A1/A2, staged-stop I2–I4 (not nominated).

## Out of scope
B4/B5 multi-ETF D1 pools (B4 "existing default", B5 "leading existing candidate", d1-ranked-preemption brief :36; prospective
shadow protocol); TSLA/MSFT/GDX D1+Growth studies (no qualifying candidate); Growth-only Appendix A / 4A export set.

## Effective D1 mechanism usage
| Mechanism | VG#2/C4/C4R/A/B | New L0 | IJ1 | VGT D1 primary | I1 | N/original |
| Deep entry | on | on | on | on | on | on |
| Trailing buy (Y) | on | on | on | on | on | on |
| Continuation (W,P) | on | on | on | on | on | on |
| Intraday loss buffer | on | on | on | on | on | on |
| Legacy calendar max hold | both | both | both | VGT | both | VGT only (GDX adaptive) |
| Protective stop | off | off | off | off | off | GDX 15.9%, VGT 12.0%, next-session |
| Adaptive hold | off | off | off | off | off | GDX |
| Disabled hold | off | off | off | off | off | off |
| Decline gate | off | off | off | off | off | GDX |
| Swing entry / breakeven stop / session hold / shadow eligibility | off | off | off | off | off | off |
| S1 staged stops | off | off | off | off | on (both) | off |

## What the repository cannot establish
ChatGPT discussions not copied into briefs; the Priority 6 screenshot beyond its description; any formal withdrawal of the
C4/VG #2 preference; the user's review of P5-NS (F1 open); any live/deployed status.
