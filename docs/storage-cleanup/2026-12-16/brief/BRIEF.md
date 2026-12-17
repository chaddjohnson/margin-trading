# Apollo storage cleanup and mandatory post-campaign maintenance

Claude Code, execute this assignment on Apollo now. I approve the bounded cleanup below and the implementation, testing and integration of a permanent storage maintenance policy for the Margin Trading project. Complete both parts in this assignment. A dry run is required before changes, then proceed automatically within this authorization. Do not pause for routine approval or stop at a proposal.

## 1. Establish the current state

- Verify host `apollo`, user `chad`, actual home, repository `~/projects/margin-trading`, and root filesystem (expected ext4 on `/dev/nvme0n1p5`). Resolve aliases safely and check mounts, including bind mounts. If identity or target is uncertain, make no changes to that target. If Apollo is inaccessible, report the blocker. Never substitute a different host.
- Read current `AGENTS.md`, `CLAUDE.md`, `docs/claude/context-recovery.md`, `docs/research/CAMPAIGN_OPERATIONS.md`, `OPTIMIZATION_STANDARD.md`, `STORAGE_POLICY.md`, relevant roadmap, recovery, retention and acceptance records, and existing cleanup, archive and restore tooling. Locate moved files. Inspect applicable branch-specific rules, including those for unmerged studies. Reuse existing infrastructure and follow stricter retention requirements except for the specific waiting period waived in section 3D. This authorization supersedes the earlier audit-only instruction solely for the scope below.
- The read-only audit at 2026-12-16 22:27 UTC found 1007 GiB total, 734 used, 223 available, 77% utilization, 604.09 GiB allocated to the project and 20.92 GiB to `~/.local/share`. These figures and the absence of running studies were snapshots. Recheck filesystem available bytes, allocated bytes, inodes, current worktrees, Git status, active and resumable campaigns, supervised jobs, scheduled launches, processes, open files and service health. Use low-priority I/O. Record before and after measurements using identical scopes and units.
- Use an isolated engineering branch/worktree for code changes. Explicitly identify the original physical artifact tree separately. Never switch, clean or reset the owner's checkout. Keep checkpointed recovery notes from the outset so work survives context compaction.

## 2. Mandatory supervision and recovery

Use the current Apollo campaign framework (`tools/campaign/`, systemd user units and independent watchdog, including OPS01B or its successor) for all substantial, multi-stage or long-running execution. Check status and events before launching. Reuse an existing assignment if resuming. Use an immutable, tested runner snapshot and a durable manifest, progress journal, heartbeat, resource telemetry, locks and bounded retries from verified checkpoints. Monitor disk availability, throughput, stalls, exits, CPU, memory and I/O. Use configured alerts for blockers and completion. Do not configure new external destinations.

Automatically advance through all authorized stages, including verification, reporting and handoff preparation. Do not leave recoverable runs idle waiting for me to ask. Fail closed on integrity, data, scientific, parity, resource, hard-budget, ownership or checkpoint failures. Preserve evidence and recoverable state. Resolve transient failures safely, skip individually ineligible files with reasons, and continue independent safe work. Stop affected mutations on systemic failures. Never change protocols, budgets, sealed results or thresholds to get past a failure. No real reboot, logout, shutdown, service disruption or sudo.

## 3. One-time cleanup authorization

All paths below are relative to the verified original project root. Patterns identify candidates for enumeration only. Build an exact, non-overlapping, machine-readable plan before applying it. Record action, ownership, retention basis, dependencies, allocated bytes, expected net savings, hash evidence, retained counterpart or restore recipe, and exclusions. Bind execution to the checked plan and revalidate each item at use. No blanket recursive deletion.

### A. Remove verified redundant development datasets

Only consider regular files matching `research/<study>/cache/jobs/<job>/dataset/D{19,21,23,24}.gb2ds` in the following completed studies. The audit estimates are in GiB.

| Study | Estimated duplicate bytes in GiB |
|---|---:|
| d1-downside-protection-campaign | 10.99 |
| tsla-d1-growth | 4.92 |
| gdx-d1-growth | 4.86 |
| msft-d1-growth | 4.32 |
| vg-l0-n-successor | 1.56 |

Explicitly exclude `d1-downside-protection-campaign/cache/jobs/C21-slice/dataset/D23.gb2ds`, every FULL export, validation/holdout material and all required evidence. Preserve sidecars and provenance. The audit checked sidecars and sizes but fully hashed only four samples. Independently compute SHA-256 over **every candidate and its durable retained copy**, verify size and recorded hashes, and prove that the retained copy survives every planned action. Check sealing, dependency and reproducible export requirements under the current storage policy. Demonstrate a working restoration path. Remove only verified redundant copies. A sidecar match, equal size, filename or ability to regenerate alone is insufficient.

### B. Compress historical archives losslessly

Prioritize eligible closed `archive.sqlite` files in `research/vg-l0-staged-stop/` (62.23 GiB in the audited group, roughly 58 GiB estimated savings). Then inspect eligible historical SQLite and JSONL archives under `research/` and study directories in `.cache/`, including GPU Phase 9, completed successor pilots and older studies. Preserve unique content and every required provenance relationship. The staged-stop branch is unmerged. Verify recovery and reader compatibility on its own branch before changing storage representation.

Specifically assess `research/gpu-phase10/cache/attempt-1/` and `research/gpu-phase10/results/raw-large/attempt-1/`. The failed attempt was deliberately retained. Compression only where the recovery contract permits it. Preserve all failure evidence. Check explicit retention rules such as Study 9 Phase B. Do not recompress existing archives.

Use Zstandard with the established project format. Never delete unique research content. Retire a raw representation only after the verified replacement procedure in section 4. If exact original paths or raw availability are mandatory and the supported storage lifecycle cannot satisfy them, keep the originals.

### C. Review and deduplicate GPU Phase 2–7 raw results

Inspect only `research/gpu-phase{2,3,4,5,6,7}/results/raw-large/` for duplicate `rows.jsonl` files. The 15.49 GiB figure is the entire candidate group. Verify all bytes by SHA-256 and size, phase-specific references, acceptance requirements and independent recovery. Preserve a deterministic durable copy per group, every phase's original identity, hashes, expected paths and a tested restore mapping. Remove a redundant representation only if explicitly compatible with each affected record. Otherwise use verified lossless compression where permitted or retain it. Do not introduce mutable hard links or symlink substitutions.

### D. Permanently delete the November H1–H6 bundles now

I explicitly waive the remaining 30-day quarantine period and the December 21, 2026 purge date for **only the original H1–H6 bundles** under `.cache/storage-cleanup-2026-11-21/` (about 5.80 GiB total). Delete those bundles during this cleanup without waiting or asking again. This one-time authorization supersedes the earlier date restriction wherever recorded. Keep the general retention policy unchanged.

Match each bundle to the original November 21 inventory and verify its identity, contents against available manifests, and absence of live dependencies or required recovery evidence. Preserve inventory and audit records. Delete each confirmed disposable bundle permanently without creating a replacement quarantine copy. Leave unrelated or unverified items untouched. Skip only affected bundles if a check fails and report why. Record this waiver, the outcome for each of H1 through H6, and measured bytes freed. If already removed, record that with zero new savings. Do not schedule a later purge for these bundles.

### Exclusions

Keep the entire `research/multi-security-d1-pool/` tree untouched, including A03's 343 GB3 datasets (~32.73 GiB), reused exports and ~7.32 GiB of duplicate datasets. Protect its dependencies elsewhere. Do not start SD05, A05 or any research. No optimization, market replay, data refresh or GPU evaluation is authorized.

Protect active, queued, resumable, unreviewed and shared inputs, canonical data and vintages, sealed forms, checksums, manifests, required logs, checkpoints, all acceptance/parity evidence and recovery handoffs. Never edit historical seals to accommodate cleanup. Preserve source, Git history, other branches and worktrees. Exclude all other dataset deletions, unrelated caches, `state/`, Strategy Lab including rollback, all of `~/.local/share/` including Trash, CUDA and GPU evidence, other projects and system storage. Do not terminate the old log follower. Read-only inspection for verification is fine.

## 4. Required file safety and verification

- Coordinate with campaign admission and writers using shared locks or equivalent enforceable exclusion. Prevent overlapping launches during critical changes. Avoid symlinks, mount crossings, hard-linked files, tracked data, open files, ambiguous ownership, path traversal and stale plans. Recheck identity, stability, dependencies and retained copies immediately before removal. If safe exclusivity cannot be established, skip the affected item.
- Before any destructive step, test on disposable fixtures, dry-run, then process a small real eligible batch and verify recovery before scaling. Work in bounded batches. Account for peak temporary space, restore tests, concurrent commitments and current disk reserves. Never lower safety thresholds to make cleanup fit.
- For SQLite, exclude live databases and unresolved WAL, SHM or journal state. No checkpoint, vacuum, migration or content rewrite. Check integrity read-only on a disposable restored copy as appropriate. For JSONL preserve exact bytes including ordering and line endings.
- Hash the stable source. Compress to a unique temporary file on the same filesystem without automatic source removal. Validate the compressed stream and hash, then fully decompress **every** replacement and compare original SHA-256 and byte count. Verify actual restoration through supported readers on representative examples per format and study, including required integrity/seal checks. Preserve required metadata and record restoration commands. Publish atomically without overwriting existing files, ensure durable file, directory and journal writes, and verify the published copy before retiring the raw file. Keep originals on any failure or negligible benefit.
- Use a durable per-file transaction log with pre-action intent and completion records. Recover safely at every interruption boundary. Never remove the last validated copy of retained material, even on retries. Section 3D authorizes final disposal of the verified obsolete quarantine bundles. Verify final retained artifacts and restore mappings, rerun applicable read-only verifiers and run a second dry run to prove idempotence. Report drift separately. Do not count estimates, temporary files, shared blocks or deferred items as realized savings.

## 5. Implement mandatory post-campaign storage maintenance

Make this a permanent, enforced project workflow. Update the canonical storage policy, optimization standard, campaign operations, preflight, recovery documentation and agent instructions by reference. Implement executable integration and regression tests. Reuse existing policy and storage utilities. A checklist alone is insufficient.

1. **Before launch**, require a validated storage estimate and capacity check for each campaign. Include peak growth, temporary work, verification, archive/restore overhead, evidence, handoff, existing reservations and the project's required free-space reserve. Reject malformed, missing or unsafe inputs. Preserve existing warning and refusal thresholds and budget semantics. Recheck at significant stages and monitor throughout.
2. **At completion**, after the last authorized scientific stage, CPU replay where applicable, analysis, verification, sealing and dependency checks, automatically run storage inventory, classification, eligible maintenance, verification and reporting before final handoff and completion. Keep required inputs available through handoff verification and any pending review. Use an explicit deferred pass where needed. Integrate with actual manifest generation and completion enforcement so a new research campaign cannot silently omit the stage. Preserve compatibility with historical manifests and already-running work. Do not retroactively alter sealed studies.
3. **For future campaigns**, apply the same verified Zstandard and duplicate checks only to explicitly classified, policy-eligible outputs of that campaign. Require proven reproducibility, a durable identical retained copy and no outstanding dependencies for dataset deletion. Never infer disposability from a cache directory, age or Git ignore status. No arbitrary path permissions from manifests. The one-time historical exceptions above are not a permanent general deletion rule.
4. **For failed, interrupted, blocked or resumable campaigns**, perform safe inventory and reporting only until retention and recovery gates permit changes. Preserve diagnostic and resume state. Record zero eligible files as a verified outcome. Distinguish legitimate deferrals from maintenance failures. A failed mandatory check must block a clean completion claim while preserving scientific results and allowing a verified partial handoff. Resume maintenance independently without rerunning science.
5. **Expose the outcome** in campaign status, recovery records, reports and handoff. Include bytes created, peak use, before/after availability, compressed and removed bytes, retained locations, hashes, exclusions, deferred items, errors and next actions. Document exact dry-run, apply, resume, verify, restore and rollback commands. Ensure new campaigns inherit this policy through the standard workflow.

## 6. Acceptance, integration and delivery

Test the actual workflow on isolated disposable campaign roots, including a real supervised synthetic end-to-end run. Cover missing maintenance stages, invalid capacity estimates, low disk, mismatched hashes despite matching sidecars, corrupted archives, SQLite journals, changed files, protected and cross-study references, locks, interruption before and after publication/removal, bounded retry, quarantine date boundaries with a simulated clock, restore, repeat execution, partial handoff and successful completion. Use no real fault injection against production data. Run relevant existing regression suites, including campaign supervision and handoff verification. Demonstrate that results, seals and evaluator behavior remain unchanged. Do not weaken existing tests.

Commit and push only task-related changes on a dedicated branch per repository rules and verify the remote commit. Prepare a clean, separately reviewable integration of durable policy, tooling, tests and documentation for `main`. Respect existing owner gates for merging and production deployment. Do not force-push, merge into protected branches or replace the installed watchdog without separate applicable authorization. Keep task-only evidence and ZIPs off `main`. State exactly what is implemented, tested, active on Apollo and pending integration. Provide the exact remaining activation steps if any. Complete the authorized one-time cleanup independently of any merge gate.

Report actual savings by study and action, before/after root usage, net allocated bytes recovered versus observed filesystem change, any discrepancy, what was preserved or deferred and why, verification results, policy enforcement points and branch/commit IDs. The audit's ~150 GiB of unique uncompressed archives is input volume, not guaranteed savings. No deletion quota. Never widen scope to hit a target.

**Deliver one verified handoff ZIP as a directly downloadable attachment in this Claude conversation, including for partial or blocked outcomes.** Follow the current campaign handoff policy, including fresh extraction, manifest and SHA-256 verification, and mark delivered only after attachment. Include the report, compact file-level action and exclusion manifests, hashes and restore map, policy/tooling changes, tests, verification evidence, recovery/rollback instructions and remaining gates. Exclude bulky datasets, archives and secrets. A repository path or branch reference alone is insufficient. If attachment limits intervene, follow the documented smaller-package or split-delivery procedure and report the exact limitation. Stop after this assignment.
