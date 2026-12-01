# D1 downside protection — Assignment 3 report: corrected campaign (revision 2), C19 → C24, frozen catalog

Status: **DRAFT — the campaign is running** (sections 1–5 final; 6–11 are filled from sealed records as the cutoffs
complete). Brief: `brief/ASSIGNMENT_03.md` (sha256 `8d59ba3f…`, 234 lines, read in full). Branch
`research/d1-downside-protection` (never merged into `main`; no deployment).

## 0. Executive summary

(To be written from the sealed results.)

## 1. State verified at the start (2026-12-01 17:52–17:57Z)

| Item | Verified |
|---|---|
| Branch / HEAD | `research/d1-downside-protection` `54e2bf2e` = `origin` (`git ls-remote`); main checkout; the only other worktree is the Strategy Lab release checkout (locked, not ours); two unrelated untracked directories never staged |
| Running work | none (only `strategy-lab.service`); GPU idle; 243 GB free |
| GPU acceptance | `config/gpu-backend/acceptance.json` `9dbf0962…` ACCEPTED (Phase 10); `verify-acceptance.sh` VERIFIED; binary gb10 `1d517e6e…`; out-of-band pin = the record |
| Frozen campaign (rev 1) | PROTOCOL.md `68ac8b33…`, freeze `0992427c…`, code digest `f00f66d7…` (203 files), adoption `ad5c9dca…`; campaign seals 5/5, program seals 11; preflight PASS |
| Plan (rev 1) | 867 lanes / 111,027,000 requested at caps; escalation 510 lanes / 54,162,000 |

## 2. Correction A — the complete, matched T0 control

- **Defect (verified against the code).** Revision 1's T0 strata were (a) both books family A, gates free; (b) both books a
  stop family B/C/D; (c) families free with a decline gate ON on at least one book. The legal asymmetric architectures
  with both gates OFF — VGT-only stop (GDX A, VGT B/C/D) and GDX-only stop — were in **no** T0 stratum (12 of the 196
  legal discrete architectures), while (A, A) with a gate ON sat in both (a) and (c) and (B/C/D, B/C/D) with a gate ON in
  both (b) and (c). Family A = no protective stop (legacy hold); B = stop + legacy hold; C = stop + disabled hold (its D1
  hold and buffer inert); D = stop + adaptive hold (`src/vg-l0-full-joint/space.ts`, `d1dp-campaign/space.ts`).
- **Resolution.** Four mutually exclusive, collectively exhaustive stop-presence strata `T0/r2-neither`, `T0/r2-VGT-stop`,
  `T0/r2-GDX-stop`, `T0/r2-both-stops`; both decline gates free and protected (all four combinations in every screen);
  each stop book's family B/C/D and activation protected; legacy / disabled / adaptive hold, thresholds and hold
  parameters free where legal; on a family-A book only the inactive activation and stop / adaptive-hold controls are
  pinned at their dormant values; all RC 3 / T1V OFF. Revision 1's strata stay in `structures()` (Assignment 2's pilot and
  GPU Phase 10's sealed subject sets depend on it) and are never run.
- **Proof** (`src/d1dp-campaign/tests/t0coverage.test.ts`, effective-genome level): 196 architectures × 5 random legal
  ordinal settings = 980 canonical genomes, each in exactly one revision-2 stratum, the one its stop pattern names
  (20 / 120 / 120 / 720); the 12 asymmetric no-gate architectures in no revision-1 stratum and exactly one revision-2
  stratum; revision 1's overlap shown; 512-genome screens of each stratum legal, RC 3-free, round-tripping, every protected
  combination covered ≥ ⌊512 / P⌋ times; inactive parameters invariant (A-book activation and stop / hold controls, OFF
  gate's K / r / c, C book's hold and buffer, every RC 3 gene); the adaptive bound repaired; a hold without a stop refused;
  informed projections legal and round-tripping (N/original native to `T0/r2-both-stops`, identity `rc1-f1a8b57cb02455c3`);
  every configuration's device feature bits ⊆ the accepted domain.
- **Budget.** Multiplier 3 kept on every count → 12 stratum-equivalents vs T1's / T5's 9; T0 base 26,124,000 requested at
  caps (rev 1: 19,593,000); challenger budgets unchanged. Actual matched effort: `reports/A3/matching.md`.

## 3. Correction B — T7V executable and ordered

- **Defect.** Revision 1's code computed the T7V decision inside the (sealed) selection — after the fact, with no track,
  budget, lanes, qualification or ordering.
- **Track.** `T7V/V`, `T7V/V+B`, `T7V/V+A3`, `T7V/V+A3+B`: T7's raw-A1 patterns with T1V (reference clamp) in place of raw
  A1; raw A1 unreachable (`a1 ∈ {off, vol}`); each present mechanism ON on ≥ 1 book; switches and families protected;
  T1V methods free per book with a protected asymmetric quarter (i ≡ 0 mod 4), restriction methods with their own quarter
  (i ≡ 2 mod 4); activations free; T7's seven raw patterns unchanged; T7's per-stratum budgets (8,708,000 if triggered at
  every cutoff), escalation (+4,248,000), informed lanes at C24 (projection: the product of the present mechanisms'
  points, V = T1V's).
- **Trigger** (`t7v.ts`, revision 1 §5's rule unchanged): sealed `results/t7v/<C>.json` after T0, T1 and T1V are qualified
  and committed and **before** any T7V job, T0 matching round or the selection; the pre-trigger T0 reference frozen in it;
  equality passes at 95 % and Q7, a tie with the best qualified T1 member does not fire; no T0 reference → fail closed.
- **Order and references.** T7V-phase rounds with T0 **matching** rounds for any round T0 had not run (≤ 2 per cutoff and
  stage); matching lanes qualified separately; the final T0 reference = the frozen rule over main ∪ matching members;
  both recorded; the selection refuses if the pre-trigger reference it recomputes differs from the sealed one.
- **Tests:** `tests/t7v.test.ts` (18), `rounds.test.ts` (10), `orchestration.test.ts` (16: both trigger branches, restart,
  commit gates, absent references, a mock C19 → C24 run in which neither the selection nor a next door opens while T7V
  work is pending).

## 4. R11 and the stage chain (before any campaign job)

Slice runner (`slice.ts`), sequential verdict (`sequential.ts`, P5-NS's chain imported unchanged), catalog freeze
(`catalog.ts`: members, informed nominees, roles, dedup, ablations, evaluation plan), validation interface
(`validation.ts`: consumes the catalog; refuses without an Assignment 4 FULL authorization; FULL refused before any byte
is read), stage planner (`plan.ts`), orchestrator (`tools/d1dp-campaign/orchestrate.ts`), sealed search records and round
decisions. Engineering check on real GPU rows (`pilot-SL-D24`, D24 pilot use, C23 boundary): every consistency check true
(closes = sessions, boundary + slice = whole-run net, last close = net, Σ lots = net).

## 5. Freeze, acceptance impact and verification

| Item | Result |
|---|---|
| Amendment | campaign `AMENDMENTS.md` AM1; program AM2; `DECISION_REGISTER.md` §A3 |
| Revision-2 freeze | `results/protocol-freeze-r2.json` `c7ae5054…` (18:35:27Z) supersedes `0992427c…`; PROTOCOL_R2.md `fe182493…`; code digest `9fbde500…`; design `results/design-r2/`; revision 1 untouched |
| Acceptance impact | no pinned file changed (diff over every pinned path since Assignment 2: empty); record `9dbf0962…` VERIFIED → **no renewal**; device domain covers every new configuration |
| Targeted CPU/GPU parity (non-official, accepted gb10) | D19 384/384, D24 768/768 identical (trades, pool, record, envelope, per-book d1Risk) |
| Official-path engineering pilot | P2-D19-new, P2-D24-new, P2-D24-informed, SL-D24 pass; the live gate's 37 parity subjects (8 new) identical |
| Tests | campaign + RC 3 204/204; full `npm test` 2,138 / 2,134 pass / **0 fail** / 4 skipped; tsc 0 errors; 35/35 study preflights PASS |
| Authorization | `results/authorization/campaign-launch.json` (schema 1, bound to revision 2, ceiling 200,000,000; never FULL / post-validation / Assignment 4), committed and pushed `fb2cdbd5` |

## 6. The campaign — compute, convergence, escalation

(From `reports/A3/searches.md`, `rounds.md`, `matching.md`.)

## 7. Qualification, triggers and selections per cutoff

(From `reports/A3/qualification.md`, `triggers.md`, `selections.md`, `views.md`.)

## 8. Chronological slices and the sequential verdict

(From `reports/A3/slices.md`, `sequential.md`.)

## 9. C24 and the frozen catalog

(From `reports/A3/catalog.md`.)

## 10. Diagnostics (report-only)

(§9.4 participation and anti-avoidance, three D1 loss notions, §5.9 tail stress: `results/diagnostics/`.)

## 11. Resources, storage, integrity, Git, limitations and Assignment 4 readiness

(Filled at completion.)
