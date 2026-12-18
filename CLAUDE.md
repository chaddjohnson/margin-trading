# Margin trading — project instructions for Claude Code

## GPU-only official optimization and CPU/GPU parity (MANDATORY — standard 3.0.0 §9)

> Every historical strategy evaluation that affects an official optimization — fitness, qualification, promotion,
> refinement, robustness/perturbation tests, optimization validation — MUST run on the attested NVIDIA GPU evaluator.
> **There is no CPU fallback, ever**: no GPU, an unsupported reachable feature, a stale build or source digest, a failed
> smoke kernel or parity mini-set, lost device/server, bad receipts or exhausted VRAM stop the run (checkpointed) with an
> explicit error. Every change to D1, Growth, the allocator, entries/exits/risk controls, fills, costs/interest or any
> evaluation dependency needs its CUDA counterpart and fresh Apollo parity evidence BEFORE it is merged or used for
> official research. The TypeScript/CPU engine stays the authoritative reference and Strategy Lab's evaluator.

- Normative text: [docs/research/OPTIMIZATION_STANDARD.md](docs/research/OPTIMIZATION_STANDARD.md) §9 (3.0.0). Engineering
  procedure and merge gate: [docs/gpu/PARITY_CHECKLIST.md](docs/gpu/PARITY_CHECKLIST.md); feature matrix:
  [docs/gpu/FEATURE_MATRIX.md](docs/gpu/FEATURE_MATRIX.md); operations: [docs/gpu/README.md](docs/gpu/README.md).
- Official runs go only through `openOfficialGpuSession` (src/gpu-backend/official.ts) → `GpuPool` (the parallel host
  path: 8 worker threads by default) → `EvalLab` (src/gpu-backend/); an official study's npm script starts its runner
  through `src/gpu-backend/officialRunner.ts`. The preflight (`npm run research-preflight`) refuses an official study
  until `config/gpu-backend/acceptance.json` (schema 2) is ACCEPTED and matches the tree. Status: **ACCEPTED
  2026-12-08 by research/gpu-phase14/** (the optional post-cap reentry cooldown per D1-pool book as an explicit
  capability, `poolCapability.capCooldown`: per book OFF / fixed / searchable, 1–252 exchange trading sessions, armed by a
  funded unconditional-maximum-hold exit, an allocator rule that requires the book's cap, D1-only pools only; protocol v8
  `F_D1_CAP_COOLDOWN`, docs/gpu/D1_POOLS.md §9; beside Phase 13's per-book unconditional maximum hold
  (`poolCapability.holdCap`, 1–3,650 calendar days, §8) and Phase 12's D1-only shared-capital pools of up to five
  distinct securities, `poolCapability` maxBooks 5, every book with its own phenotype and Phase 11 emergency policy
  OFF / fixed / searchable, dataset v3; the legacy D1/Growth topology unchanged in behaviour; a full §2 cycle on
  development data only; binary `research/gpu-phase14/build/gb14` `3bdfc8bd…`, git-ignored, rebuilt reproducibly by
  `verify-acceptance.sh --rebuild`; RTX 5090 `GPU-ae5f222c…`; record sha256 `76ff80fddfc83c39…`, out-of-band pin
  `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase14-76ff80fd.json`), merged into `main`; it
  supersedes Phase 13's `50f66897…` (which superseded Phase 12's `16ca0f29…`, which superseded Phase 11's `475b224d…`); the unmerged staged-stop and D1 downside-protection
  branches keep their own Phase 8 and Phase 10 records; every Node process that evaluates — official
  runs, legacy CPU runners, Strategy Lab's server and runners, every npm script — starts as `node --no-maglev …` and
  refuses otherwise, docs/gpu/README.md §3a; every official run owns an isolated job, `src/gpu-jobs/jobs.ts` `openJob`,
  docs/gpu/README.md §4c); any change to a file of the evaluation manifest (CPU closure, CUDA, host path), of the pinned
  enforcement group or of the job module (`ENFORCEMENT_EXTRAS`) makes it STALE and blocks official runs until the parity checklist is repeated (§2, or §2a for an
  enforcement-only change). `tools/gpu-backend/verify-acceptance.sh` re-verifies the record without the TypeScript
  validator. Official optimization still needs the user's authorization of each study.
- CPU evaluation is allowed only under an explicit non-official purpose (`GPU_POLICY_PURPOSE=cpu-reference | diagnostic |
  parity-test | benchmark | strategy-lab`); every legacy CPU runner's npm script enforces this. Never present CPU
  results, or a CPU/GPU hybrid, as official optimization. Any real exception needs the user's explicit approval first.
- `npm test` includes the merge gate (src/gpu-backend/tests/policy.test.ts); a CPU-only CI pass is never complete
  parity — the Apollo GPU verification (parity campaign, sanitizer, negative tests, fixed-seed mini-optimization) is
  required and recorded in the acceptance record.

## Delivery: commit and push at completion (standing preference)

> At completion, commit task-related work and push the task's branch to its configured remote without asking for routine confirmation. This applies to research, documentation and negative results. Stage only task-related changes, preserve unrelated work, and exclude secrets and inappropriate large data artifacts. Verify the push and report branch and commit. If a concrete problem prevents a safe push, preserve the work and explain the blocker. Do not force-push, merge into main, deploy, or publish outside the repository without separate authorization.

- Recorded at the user's request in the Priority 3 brief (`research/vg-d1-growth-joint/brief/BRIEF.md` §1, 2026-11-08).
  It replaces the earlier routine "ask before committing or pushing" practice; broker access still needs the user's
  explicit request.
- Verify the push with `git ls-remote origin <branch>` (equal to the local commit) and record it in the task's
  checkpoint.

## Reporting: written analysis and tables only, no visuals (standing preference)

> Report research with written analysis, Markdown tables and machine-readable results only. Do not create charts,
> plots, SVGs, screenshots, images, dashboards, HTML visual reports, PDFs or other visual artifacts, and do not spend
> time rendering or inspecting report graphics.

- Recorded at the user's request in the Priority 5A brief (`research/vg-growth-funding-lifecycle/brief/BRIEF.md` §1,
  2026-11-09) and enacted as optimization standard 2.0.0 §7.7. It replaces the earlier permission for backend report
  charts. Visuals of earlier studies are preserved, never deleted or regenerated. Only a brief that explicitly asks for
  a visual overrides it (recorded as a departure). Strategy Lab's own application interface is outside this rule.

## Context recovery (applies to every session)

- For any substantial multi-stage task, follow @docs/claude/context-recovery.md and, at session start and after any context compaction, reread that guide and the task's on-disk recovery checkpoint before executing work.
- Task state (results, hashes, commands, process IDs, next steps) belongs in the task's own checkpoint — `research/<study>/RESEARCH_RECOVERY.md` or `WORK_RECOVERY.md` — never in this file or the guide.

## Long-running work runs as a supervised campaign (MANDATORY — campaign operations policy 2.2.0)

> Before launching any detached or background work, anything expected to outlive the session or to take over 30
> minutes, or any multi-stage processing (optimization, official GPU jobs, replay/chains, analysis, exports, reports,
> verification, archive/restore, commit/push), read and follow
> [docs/research/CAMPAIGN_OPERATIONS.md](docs/research/CAMPAIGN_OPERATIONS.md). Run it through `tools/campaign/`
> (systemd user units, an independent 60 s watchdog): one manifest for the **whole authorized assignment**, ending in
> its terminal owner gate. Never launch a later assignment automatically.

- The opt-out covers only short, interactive work watched to its end in the same session. Long work has no opt-out
  without the owner's written approval, recorded in the task's checkpoint.
- Execution state comes from `python3 tools/campaign/campaign.py status` / `events`, never from guessing or polling
  from a session. Never relaunch a campaign that `status` shows active, and never kill its units directly: use
  `pause`/`stop`/`resume --note`.
- Only classified, scientifically neutral failures are retried (at most 3; backoff 60/120/300 s); anything else fails
  closed for diagnosis. A supervisor never raises a hard cap or memory beyond the manifest's preapproved steps, and it
  never edits code.
- An assignment is complete only at its gate, with every deliverable verified, delivery evidence (push verified by
  `ls-remote`) and no unit left running.
- Every new campaign declares its storage lifecycle (policy 2.2.0 §18; [STORAGE_POLICY.md](docs/research/STORAGE_POLICY.md)
  §10; standard 6.0.0 §6.6): a pinned storage estimate, its output roots with explicit classification rules and the
  `storage-maintenance` stage before the gate, or a reasoned opt-out. A clean storage record is part of a clean
  completion; failed or resumable work gets inventory only. Never infer disposability from a cache directory, age or
  Git-ignore status.

## Handoff delivery: a downloadable ZIP in the conversation (MANDATORY — CAMPAIGN_OPERATIONS.md §16)

> Every assignment — final, partial or blocked, campaign or not — ends with one verified handoff ZIP attached in the
> conversation as a directly downloadable file, with its SHA-256 confirmed after attachment. A repository path, commit
> or link is not a substitute. Rules: [docs/research/CAMPAIGN_OPERATIONS.md](docs/research/CAMPAIGN_OPERATIONS.md) §16.

- A detached campaign only marks its ZIP "ready, not yet attached in the conversation"; the agent attaches it and
  records it with `campaign.py handoff mark-delivered`. Task ZIPs stay on task branches, never merged into `main`.

## Optimization research — read the standard first (mandatory)

- Before any new optimization study, or any material continuation of one (a new search, lane, budget, cutoff, validation or selectable candidate), read in full `docs/research/OPTIMIZATION_STANDARD.md` (its current version is registered in `docs/research/optimization-standard.versions.json`) and the study's own `PROTOCOL.md` and `AMENDMENTS.md`. This applies to bounded diagnostics of frozen selections too (scope `diagnostic`).
- A new study starts from `docs/research/STUDY_PROTOCOL_TEMPLATE.md`, records `research/<study>/STANDARD_ADOPTION.json` (version, sha256, read/adoption times, protocol hash, date split, objective/roles, risk denominator, budget, deviations) and must pass `npm run research-preflight -- --study research/<study>` before its first substantive stage; new runners call `requireStandardAdoption` (`src/research-standard/preflight.ts`) in code. The preflight checks the declaration and hashes, not understanding.
- A frozen study keeps the standard version it pinned; adopting a newer version is an explicit amendment. Completed studies are never retrofitted.
- The standard changes only when the user agrees a process change: a new version, a change-log entry (§8) and the new sha256 in the registry (`npm run research-preflight -- --hash`). Never edit it silently; the preflight then fails for every study.
- Formal windows are explicit dates (standard 4.0.0 §1, current 5.0.0): `config/research/date-ranges.json` (R1: development 2016-01-04 → 2024-12-31, validation 2025-01-01 → 2026-10-30). Appending market data never extends them; a later range is a new entry with the user's explicit authorization. Data after the validation end are for manual post-validation evaluation (`npm run manual-eval`, Strategy Lab's Portfolios window "All"/"Custom"; labelled as such): informational, never selection, qualification or formal validation evidence. Only a pre-registered prospective study of a configuration frozen before the observed sessions (standard 5.0.0 §1.15, scope `prospective`, a new study needing the user's authorization) yields prospective evidence; evidence categories are never interchanged (§1.16). Canonical files grow by `npm run datasets -- append` only (byte-prefix proof, `config/market-data/vintages.json`); historical inputs are verified as byte prefixes, never by weakening a check.

## Project

- Overview, data layout and commands: `README.md` and `docs/`. Research priorities and their status: `docs/research/ROADMAP.md`.
