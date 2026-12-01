# Assignment 3 — pre-launch report (brief §1: confirmed / changed / gates)

Written 2026-12-01 before the launch authorization; facts verified from files and commands (UTC).

## Confirmed (unchanged since Assignment 2)

| Item | State |
|---|---|
| Branch / HEAD at start | `research/d1-downside-protection` `54e2bf2e` = `origin` (ls-remote); main checkout; the only other worktree is the Strategy Lab release checkout (locked, not ours) |
| Running work at start | none (only `strategy-lab.service`); GPU RTX 5090 `GPU-ae5f222c…` idle; 243 GB free |
| GPU acceptance | `config/gpu-backend/acceptance.json` `9dbf0962…` ACCEPTED (GPU Phase 10); `verify-acceptance.sh` VERIFIED at start and after revision 2; binary gb10 `1d517e6e…` present; out-of-band pin `acceptance-gpu-phase10-9dbf0962.json` = the record |
| Sealed records | campaign seals 5/5 (revision-1 freeze and design records, 0444); program seals 11 verified; Assignment 1/2 records unchanged |
| Revision-1 identities | PROTOCOL.md `68ac8b33…`, freeze `0992427c…`, code digest `f00f66d7…` (203 files), adoption `ad5c9dca…` — all kept byte-identical |
| Reference figures | N/original and New L0 development figures are read from their sealed records, never hardcoded as outcomes |

## Changed (revision 2; AMENDMENTS.md AM1; PROTOCOL_R2.md)

| Item | Change |
|---|---|
| T0 (correction A) | three overlapping / incomplete strata → four disjoint stop-presence strata (`T0/r2-neither`, `-VGT-stop`, `-GDX-stop`, `-both-stops`), gates free and protected, ×3 every count; exact partition of the 196 legal existing architectures proved; the 12 missing asymmetric no-gate architectures covered |
| T7V (correction B) | decision hook inside the selection → executable conditional track (4 strata), sealed fold-local trigger before T7V work and the selection, T0 mirrored / matching rounds, pre-trigger and final T0 references |
| R11 | slice, sequential, catalog runners, validation interface (Assignment 4 only), stage planner, orchestrator — implemented and tested before launch |
| Freeze | revision-2 superseding freeze `results/protocol-freeze-r2.json` `c7ae5054…` (PROTOCOL_R2.md `fe182493…`, code `9fbde500…`), revision 1 untouched |
| Budget | base 111,027,000 → 117,558,000 requested at caps (T0 26,124,000); T7V conditional 8,708,000; escalation 61,596,000; hard ceiling 170 M → 200 M |
| Code closure | `src/d1dp-campaign/**` and `tools/d1dp-campaign/**` only; **no GPU-pinned file changed** (acceptance stays valid) |

## Gates (all passed before the authorization)

| Gate | Result |
|---|---|
| Unit tests (campaign + RC 3) | 204 / 204 |
| Full `npm test` (contained unit; pass/fail only) | 2,138 tests: 2,134 pass, 0 fail, 4 skipped |
| Type check / lint | `tsc` 0 errors; ESLint 0 errors on the campaign code |
| T0 coverage proof, T7V, rounds, freeze/authorization, orchestration tests | pass (`src/d1dp-campaign/tests/`) |
| Device domain | every T0 r2 / T7V configuration inside `d1dpCampaignDomain` |
| Targeted CPU/GPU parity (accepted binary) | D19 384/384, D24 768/768 identical |
| Official-path engineering pilot (revision 2) | P2-D19-new, P2-D24-new, P2-D24-informed, SL-D24: all pass; gate parity 37/37 |
| Study preflights | 35 / 35 PASS |
| Storage | 260 GB free; worst-case peak ≈ 165 GB; per-job admission + watchdog |
| Data boundaries | no FULL or post-2024 row opened; slice doors only after committed selections; FULL refused before any byte |

Next: seal and commit `results/authorization/campaign-launch.json` (schema 1, bound to revision 2, ceiling 200,000,000; never
FULL / post-validation / Assignment 4), push, then start the orchestrator at C19.
