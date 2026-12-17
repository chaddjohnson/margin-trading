# MSD1-SD05 — next: Gate SD05 decisions and the A05A proposal (proposal only)

SD05 stops at **Gate SD05**. Nothing below is authorized or started.

- No A05A runner, search, pilot, validation or deployment exists or was built in this assignment.
- The frozen membership is `results/SD05_FREEZE.json`, content hash
  `ea06a20838ff39e27b17b68bebafb6c7405fa02a9e6998b19f33424fa6b047a7`.

## 1. Owner decisions requested at Gate SD05

1. **Accept the 60-composition freeze** as the A05A membership: all 40 of Shortlist B plus the 20 additions 5/5/3/4/3,
   with the limitations in `REPORT.md` §12.
   - A substitution after the freeze needs an explicit decision recorded in `AMENDMENTS.md`. No substitution is
     proposed.
2. **RF1, a campaign-tool follow-up (engineering; not SD05 research).** The supervisor turns a stage's
   `gpuJobSeconds` reservation into its runtime guard (`RuntimeMaxSec = max(1, reserve)`). A CPU-only stage that
   reserves 0 GPU seconds is therefore killed after 1 s.
   - SD05 avoided this by reserving nothing under zero caps.
   - Proposed: apply the GPU-time guard only to stages that declare a GPU resource, or refuse such a manifest at
     validation with a clear message.
   - Either way this needs its own small brief, regression test and acceptance rerun, because the tool digest is
     pinned.
   - A05A's GPU jobs are unaffected (they declare GPU and reserve positive seconds).
3. **Authorize an A05A brief** (separately), with its own frozen protocol, pilot and sizing gate, under the design
   below. Alternatively, defer it.
4. **Continuous risk in A05A.** Recommended: keep `re-40-25-25@1.0.0` strict three-cap support as the chronological
   criterion. Report the continuous classification beside it as supplementary, as SD05 did. Only 2 of 204 complete
   legacy chains pass all three continuous caps, so making it a gate would be a substantive policy change and is the
   owner's decision.

## 2. A05A proposal (sizing and design to carry forward; proposal only)

**Assumptions** (SD04 `NEXT.md` §5, option A05A-L, unchanged):

- one search job per composition, cutoff and arm, with E = 50,000 requested evaluations;
- 4 cutoffs (C19, C21, C23, C24) × 3 arms;
- confirmation of the top 10 centres per composition and cutoff at 394 requested each (detail centre, centre, 8
  stresses, 3 × 128 draws);
- a gate charge of 29 requested per job;
- +1 % contingency.

| Component | Calculation | Requested evaluations |
|---|---|---:|
| Core search | 60 × 4 × 3 = 720 jobs × 50,000 | 36,000,000 |
| Confirmation | 60 × 4 × 10 centres × 394 | 945,600 |
| Job gate charges | 720 × 29 | 20,880 |
| Subtotal | | 36,966,480 |
| Total with +1 % contingency | × 1.01 | **37,336,145** (≈ 37.3 M) |

- **GPU time.** SD04 estimated 12.0–25.9 GPU-job hours for this option. The low end uses SD04's measured batched rate;
  the high end uses the pilot small-call rate (5 books) plus per-job overhead of 6.6–15.6 s (gate, session, door).
- **Planning ceilings:** 50,000,000 requested evaluations and 40 GPU-job hours, binding in the A05A manifest's budget
  caps.
- **Pilot and sizing gate.** A05A sizes from its own pilot and stops before the campaign if the sizing exceeds either
  ceiling. Neither the pilot nor any of these budgets was used here.
- **Overhead not in the table:** dataset loads (one-time per job batch; the SD04 forecast defect of counting them as
  recurring is fixed in `tools/campaign/campaignops/forecast.py`), the official GPU session's smoke and parity checks,
  and retries charged by the ledger.

**Design to carry forward (unchanged decisions):**

- **Three arms at every cutoff for every composition.**
  - Seeded: seeds only from that cutoff's own or earlier SD04 evidence.
  - Genuinely from scratch: no seed.
  - Protected plain D1: the baseline, never displaced by the search.
- **Search space.** Independent per-book joint parameter search over all eligible core D1 genes. The existing
  unconditional hold-cap decision and the fixed emergency policy (ON/OFF; AND 975/1/100) are kept. Cooldown is OFF.
  No new feature, allocator search, Growth, COPX or new security.
- **Membership vs training inputs.** Membership is fixed: the 60 above. They were chosen with full development
  results, which is disclosed and conditional.
  - Training inputs stay cutoff-eligible. A search at cutoff Ck reads only data and seeds available at Ck.
  - Later C24 winners, later ranks, feature values and forward outcomes never seed or tune an earlier search. No
    forward result enters a training objective.
  - The A05A protocol must state this distinction explicitly.
- **Qualification and chronology.** Training qualification (SD03/SD04 Q1–Q6), stability (neighbourhood R; confirmation
  decides qualification and never ranks), `re-40-25-25@1.0.0` and SD04's chain definitions. Legacy and flat-start
  bases are kept separate, and nothing is requalified retroactively.
- **Official execution.** The attested GPU evaluator only (standard §9; no CPU fallback), as a supervised campaign
  (policy 2.1.1).
  - Before launch, the real A05A runner passes its own checks:
    - checkpoint and recovery;
    - reservation and settlement binding;
    - strictly increasing progress;
    - disk admission;
    - downstream delivery.
  - The SD05 rehearsal does not cover a GPU runner.

## 3. Housekeeping after the gate

- The scratch directories `~/.local/share/margin-trading-worktrees/sd05-work/` and the pushed engineering worktree
  `sd05-f1f3` are removed after delivery. Only SD05's own scratch is removed.
- Nothing else is scheduled. No storage-maintenance or cleanup authority is used beyond SD05's own scratch.
