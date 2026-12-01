# DECISION_REGISTER — D1 downside protection (Assignment 2)

Recorded 2026-12-01 from the user's Assignment 2 brief (`brief/ASSIGNMENT_02.md`, sha256 `96b84de0…`, §2). The user
accepted the Assignment 1 review and every recommendation. Assignment 1's records are unchanged: `PROTOCOL.md`
(`08297987…`, frozen), the sealed screening and its classification, `OPTIMIZATION_PROTOCOL_PROPOSED.md` (kept as the
proposal of record; the campaign protocol `research/d1-downside-protection-campaign/PROTOCOL.md` supersedes it as a new
document, not an edit) and `ENDORSED_CANDIDATES_AND_PRUNING.md` (Assignment 1's audit, kept; §2 below reconciles it).

## 1. Resolutions

| ID | Resolution (user) | How it is implemented |
|---|---|---|
| U1 | "Candidate" = a phenotype or portfolio explicitly discussed and regarded as promising. Keep N/original, New L0, VG #2 Balanced, C4, C4-refined, VGT D1 primary; Priority 3 A/B previously considered; I1 a secondary research benchmark; RA1 variants and IJ1 not automatically endorsed; **no current supported D1 mechanism is pruned**. | §2 reconciles each against its repository identity. No mechanism is pruned; nothing is invented. |
| U2 | Entry-day and next-session activation searchable for every applicable protective mechanism; original behaviour when disabled. | Genes: the RC 2 stop activation (`act.GDX/VGT`), A1 / T1V activation (`a1act`), A3 activation (`a3act`), each per book; T1/T1V/T3 strata protect a balanced entry-day share in every screen (≥ ¼). Disabled = the next-session default (identities unchanged). |
| U3 | Retain the disabled maximum hold (family C, with its required stop) and every existing D1 family and control. | Families A–D, the decline gate, adaptive hold and both activations are free genes of every track (T0 restricts them only in its protected strata). |
| U4 | Staged stops S1 fixed OFF, out of scope, not classified as unused or pruned. | S1 is not in this branch's engine (as in P5-NS); the campaign genome has no S1 gene; nothing about S1 is concluded. |
| U5 | VG #2 / C4 / C4-refined retained; identical D1 pairs deduplicated in informed seed lists. | One informed seed for the shared VG #2 D1 pair (C4 and C4-refined differ only in Growth, which is fixed at N/original's). |
| D1 | Earlier CPU screening accepted as a non-official development diagnostic; replay all 7,125 on the newly accepted GPU with identical identities, pins and conventions; never overwrite or reclassify the CPU evidence. | A2-S10: `tools/d1-downside-protection/screening-replay.ts` against the sealed summaries (results under `results/screening-replay/`, the sealed S6 files untouched). |
| D2 | Complete official acceptance incl. the fixed-seed mini-optimization and interrupted/resumed comparison; acceptance and experiment on the long-lived research branch; no merge into `main`. | GPU Phase 10 (`research/gpu-phase10/`): full §2 cycle, the Assignment 3 mini and the campaign mini (graceful stop, unit SIGKILL, GPU-server SIGKILL, host-worker exit, each resumed); record committed on this branch only. |
| D3 | Approve the proposed objectives, Q7, the 95% rule, material-improvement bands, base budget and development-driven escalation, with the expanded/matched controls and additional strata; approve lossless compression of completed sealed job archives (no unrelated cleanup assumed). | Campaign protocol §6–§8; T0 matched ×3 and mirrored escalation; T7 A1+A3; zstd only of completed, sealed, closed job archives (campaign protocol §9). The pending `cleanup/storage-2026-11-30` package is NOT assumed approved. |
| D4 | A separately budgeted volatility-normalized A1 track, implemented and tested before final acceptance if feasible; never replaces T1. | T1V: spec `MECHANISM_SPEC_T1V.md` (after sealed development evidence `t1v-volatility.json`), CPU + CUDA (bit 39), 8 protected strata with their own budget; covered by the Phase 10 acceptance. |
| D5 | Growth·VGT exactly N/original's `134e40dc8739b464` (Growth 1.4.0); Growth·GDX absent; no Growth optimization, pruning, new filter or portfolio-wide lockout. | `src/d1dp-campaign/space.ts`: no Growth gene; `setFixedGrowth` from the pinned subject; the gate's identity check reproduces N/original's `rc1-f1a8b57cb02455c3`. |

## 2. Candidate reconciliation (U1) — repository identities

| Candidate | Status (user, 2026-12-01) | Repository identity | D1 pair | Role in the campaign |
|---|---|---|---|---|
| N/original | endorsed | `rc1-f1a8b57cb02455c3` (Assignment 3 `C24/informed/GD.VB/R2#1 profit`; P5-NS's preferred incumbent) | VGT 237,2,73,15,70,42,103,41 stop 12.0% n-s; GDX 277,2,61,13,232,24,152,10 stop 15.9% n-s, adaptive hold 13→28 d at +7.0%, gate K3/r70%/c60 | immutable control; informed seed (native) |
| New L0 | endorsed | `a2e385640ca61012` (5B `C24/L0/informed/R1#1 profit`) | legacy pair (VGT 237,9,73,15,72,42,103,41; GDX 277,1,61,13,232,25,152,10) | immutable literal benchmark with its own Growth `6b5f909b`; in the campaign a **mapped seed** with N/original's Growth (labelled) |
| VG #2 Balanced | endorsed | `S8-VG-F24-3` (config sha256 `27cbadf9…`) | legacy pair VGT 235,9,74,15,78,44,110,55; GDX 276,1,57,12,243,29,152,12 | informed seed (one, deduplicated with C4 / C4-refined) |
| C4 | endorsed | quad `f324035d15f69610` | VG #2's pair | deduplicated into VG #2's seed |
| C4-refined | endorsed | quad `07443ffaeef41e85` | VG #2's pair | deduplicated into VG #2's seed |
| VGT D1 primary | endorsed | `d1-ebc9f639b3` (catalog pairs #4/#5) | VGT only (216,3,73,8,74,29,90,60, legacy); **no GDX book** | catalog reference; not an informed pair seed (it has no GDX book: a hybrid would be an invented phenotype) |
| Priority 3 A / B | previously considered | Priority 3 user-directed consideration (Q3 fail stands) | VG #2's pair | covered by VG #2's seed; no separate entry |
| I1 (staged stops) | secondary research benchmark | `st1-268048c1b4692283` | New L0's grids + S1 | reported benchmark only (S1 OFF in scope, U4); not a seed |
| IJ1 | not automatically endorsed (previously considered) | `940fdaf770eedc9d` (3B informed-joint#1) | legacy pair | **informed but not user-endorsed** seed, included because the approved proposal names it; labelled |
| P5-NS Track N C24 finalists (19) | not endorsed (study finalists) | P5-NS sealed `results/selection/C24.json` (sha256 `015f8c82…`) | their own pairs (RC 1 / RC 2 controls) | **informed but not user-endorsed** seeds, included because the approved proposal names them; deduplicated; labelled |
| RA1 experimental variants | not endorsed | P5-NS / Assignment 3 records | — | not seeds |
| Older promising alternatives: gross-breakeven stop policy, swing-low entry, session-hold unit | documented, outside the existing genome | `stopPolicy`, swing K/Z, `holdUnit` (not on this branch) | — | not added (no unrelated legacy feature, brief §2.1); remain documented in ENDORSED_CANDIDATES_AND_PRUNING.md §2 |

**No current supported D1 mechanism is pruned.** Every mechanism Assignment 1 inventoried as "retain" is searchable on both
books; family C (the disabled hold) is retained (U3); every RC 3 mechanism and T1V is added.

## 3. Scope freezes (not pruning)

S1 staged stops, shadow eligibility, L1/L2, preemption, sizing changes, Growth genes, Growth·GDX — fixed by the user
(D5, U4) or outside the study's allocator scope; their implementations are untouched.

## 4. Seed provenance rules

- Independent lanes (every cutoff): no seed, no incumbent, no screening result, no later-selected value.
- Informed lanes (C24 only, labelled "informed"): the deduplicated pairs of §2 mapped legally into each stratum (the
  stratum's pins and allowed sets applied; mechanisms switched ON at the precommitted projection points); a pair appears
  once per stratum list (no duplicate weighting). Never used by an earlier fold or as chronological evidence.
- Earlier folds never see a later-selected vector, the endorsement list's later-period choices or any validation outcome.

## §A3. Assignment 3 decisions (the user's brief `brief/ASSIGNMENT_03.md`, sha256 `8d59ba3f…`, 2026-12-01)

| ID | Decision (user) | Implementation |
|---|---|---|
| A3-1 | Proceed with the full D1 campaign (C19 → C24, slices, sequential verdict, C24, catalog freeze) after the mandatory corrections and gates; approve the base budget, escalation, the extra T0 and conditional T7V compute and per-job lossless compression; no new numerical participation gate, no Growth optimization, no deployment, no merge into `main` | campaign `PROTOCOL_R2.md`; the launch authorization `results/authorization/campaign-launch.json` (schema 1, bound to revision 2, ceiling 200 M requested; never FULL / post-validation / Assignment 4) |
| A3-2 | Correction A: T0 = four disjoint stop-presence strata, gates free, multiplier 3 on every count; coverage proved at the effective-genome level | `tracks.ts` T0/r2-*; `tests/t0coverage.test.ts`; budget T0 26,124,000 base |
| A3-3 | Correction B: T7V executable (V, V+B, V+A3, V+A3+B), trigger sealed before T7V work and the selection, pre-trigger and final T0 references, matching control rounds, no retroactive cancellation | `tracks.ts` T7V/*; `t7v.ts`; `rounds.ts`; `fold.ts` runTrigger / selectionOf |
| A3-4 | R11 before launch: slice, sequential, catalog, validation interface, orchestration with sealed stage records | `slice.ts`, `sequential.ts`, `catalog.ts`, `validation.ts`, `plan.ts`, `tools/d1dp-campaign/orchestrate.ts`; `tests/orchestration.test.ts` |
| A3-5 | Informed nominees (undefined in revision 1) = per track the primary and role holders by the same rules over its C24 informed-lane members only | `catalog.ts` (precommitted in revision 2 §11, before any result) |
| A3-6 | The repository is private; the earlier email fragment in history is not a concern; no history rewrite | nothing changed |
