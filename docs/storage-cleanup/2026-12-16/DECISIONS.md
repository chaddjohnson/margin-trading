# Storage Maintenance 02 — scope decisions (investigation, 2026-12-16/17 UTC)

Evidence: read-only `git grep`/`git show` on the owning branches (origin/*) and listing of the artifact tree
`/home/chad/projects/margin-trading`. "Owner branch" = the branch whose tracked files hold the study.

## A. Per-job development datasets (`research/<study>/cache/jobs/<job>/dataset/D{19,21,23,24}.gb2ds`)

| Study | Owner branch | Finding | Decision |
|---|---|---|---|
| d1-downside-protection-campaign | research/d1-downside-protection | no tracked file or tool references a per-job dataset path (only an inventory manifest of the 11-21 cleanup) | remove verified copies; retain one copy per content **inside the same study**; `C21-slice/dataset/D23.gb2ds` forced retained |
| tsla-d1-growth | research/tsla-d1-growth (also on main) | same; its own storage report lists pilot/engineering datasets as removal candidates | same |
| gdx-d1-growth | research/gdx-d1-growth | same | same |
| msft-d1-growth | research/msft-d1-growth | same | same |
| vg-l0-n-successor | research/vg-l0-n-original-successor | tracked references only to `cache/{engineering,pilot,diagnostics}/datasets/*` (not candidates) | same |

Basis: `src/gpu-backend/dataset.ts` exports are deterministic and write-once; a missing file is re-created byte for
byte and the kept sidecar is accepted (`publishSidecar` identity ignores `created`). Job ownership lock:
`<job>/job.lock` exclusive SQLite transaction (`src/gpu-jobs/lock.ts`), taken by the runner during each removal.
Candidate rules: regular file, nlink 1, not a symlink, same device, untracked/ignored, sidecar present with matching
`fileSha256` and `bytes`, sidecar `last` ≤ 2024-12-31 (development window) and `door` = file name, full SHA-256 of
candidate AND retained copy equal (computed by the runner, not taken from sidecars), retained copy outside the action set.

## B. Lossless Zstandard of completed archives (`<archive>.zst` beside the original, zstd -3, established format)

Compress (completed, inactive; minimum 64 MiB; validation-window job archives excluded):
- `research/vg-l0-staged-stop/cache/{jobs,bench,dryrun}` (branch research/vg-l0-staged-trailing-stop; COMPLETE, awaiting
  review). Recorded hashes `reports/diagnostics/job-archives.sha256` (branch) are verified before compression and stay
  valid after a restore. Reader check: the branch's `src/growth140-vgt-s8m/store.ts` (blob 91857390, identical on main).
  `dryrun-D19-1795441026402` has a non-empty WAL → excluded. `C24-validation` excluded (validation window).
- `research/gpu-phase9/cache` (main; record superseded), `research/gpu-phase8/cache` (staged-stop branch record c02a8a92),
  `research/gpu-phase10/cache/jobs` (d1-downside-protection branch record 9dbf0962): the acceptance verifiers
  (`tools/gpu-backend/verify-acceptance.sh`) check compat files and tracked evidence (`results/**`), never caches.
- `research/vg-l0-risk-envelope-stage-b/cache` (except `C24-validation`), `research/vg-l0-risk-envelope-pilot/cache`,
  `research/vg-l0-n-successor/cache/{pilot,engineering,diagnostics}`, the pilots of msft/gdx/tsla, the d1dp-campaign pilots
  (`C24-validation-2` excluded).
- `.cache/{c4-gdx-growth-partner,growth140-vgt-stable,vg-l0-session-hold,vgt-d1-growth-joint}` (no archive read in place
  by another study).
- JSONL/JSON raw dumps: `research/gpu-phase{2..10}/results/raw-large/**` (≥ 64 MiB; Phase 10 `attempt-1` excluded).

Deferred (kept as is), with reasons:
- `research/gpu-phase10/cache/attempt-1/`, `research/gpu-phase10/results/raw-large/attempt-1/`: the failed attempt's
  preservation contract `results/attempt-1/MANIFEST.json` (branch research/d1-downside-protection; 752 files, 26.8 GB)
  pins every moved file's path and sha256; changing the representation needs an amendment of Phase 10's recovery record.
- `research/study9-phase-b/**`: explicit "Git-ignored and retained (never delete)" with sealed cache manifests
  (`RESEARCH_RECOVERY.md`), raw paths pinned.
- `research/study7-stability-first-d1/results/cache/*.jsonl`: point caches read in place by the study's runner (resume),
  ≈ 3 GiB; not worth a lifecycle change.
- `.cache/vg-d1-growth-expanded` (3B) and `.cache/gdx-growth-standalone`: archive bytes pinned by
  `research/optimization-process-audit/SOURCE_MANIFEST.json`; `.cache/growth140-vgt-s8m`: read by
  `src/growth140-vgt-stable/audit.ts`; `.cache/vg-lifecycle-matched-optimization` (5B): read by
  `src/vg-l0-shadow-eligibility/parity.ts`; `.cache/vg-d1-growth-joint` (P3, read by a diagnostic; sealed pilot files);
  `.cache/vg-l0-risk-envelope-sensitivity`: read by `tools/vg-l0-risk-envelope-stage-b/edge-subjects.py`.
- `research/gpu-phase5/cache/a3-qualify/**` (1.06 GiB, a logical duplicate under review in 11-30 R-3; not in scope).
- Every validation-window archive (`*validation*`), every `research/multi-security-d1-pool/**` file (excluded).

## C. GPU Phase 2–7 raw-large

Identical `rows.jsonl`/`configs.jsonl` exist across phases (equal sizes). Each phase's own compare tools and records
address their own path; no phase record declares that another phase's copy may stand in for its own. ⇒ no cross-phase
deletion; every file ≥ 64 MiB is compressed losslessly in place (identity, hashes and expected paths kept; restore map
per file). Identical-content groups are reported (SHA-256) for information.

## D. 2026-11-21 quarantine bundles

`.cache/storage-cleanup-2026-11-21/quarantine/H{1..6}.tar.zst` only (the `.list` / `.members.json` inventories, logs and
scratch are kept). Identity: sha256 and bytes = ACTIONS.jsonl `bundle-verified` (branch cleanup/storage-2026-11-21);
`zstd -t`; the tar member list equals `H*.members.json`. Only descriptive references elsewhere
(`research/gpu-phase7/RESTORATION_REPORT.md` §7, 11-30/12-05 audit inventories). Owner waiver of the 2026-12-21 date
(brief §3D) recorded in REPORT.md; no later purge scheduled.
