# Context recovery for substantial work (Claude Code working procedure)

This is the repository's standing procedure for keeping long, multi-stage work recoverable across context compaction,
interruptions and new sessions. It is imported by the root `CLAUDE.md`, so it applies to every Claude Code session in
this checkout without being pasted again. Nothing in it depends on the size of the context window, on how often
compaction happens or on any warning before it.

**Scope.** Any substantial, multi-step task: research studies, optimisation runs, builds, data migrations, long code
edits or refactors that span many files or more than one sitting. Short answers, single-file fixes and other trivial
edits need no checkpoint.

**Project-wide rule versus task state.** This file and `CLAUDE.md` hold only durable, general behaviour. Task state —
results, hashes, commands, process IDs, decisions, next steps — lives in the task's own checkpoint file. Never append
volatile results, secrets, credentials, account identifiers, personal or machine-specific paths, or large logs to
`CLAUDE.md` or to this guide.

## 1. The task-local checkpoint

- **Research tasks:** `research/<study>/RESEARCH_RECOVERY.md`, next to the study's protocol and records.
- **Other work** (builds, migrations, refactors): `WORK_RECOVERY.md` in the directory that owns the work (or the
  directory the task's own documents already use). If the task already has a conventional checkpoint file, keep using
  it; do not start a second one.
- The checkpoint is the **authoritative on-disk record of where the task stands.** Conversation memory, the session
  summary after compaction and Claude's auto-memory are not; when they disagree with the checkpoint and the records it
  points to, the files win.
- A task's frozen protocol, amendment log and sealed stage records outrank the checkpoint: the checkpoint points to
  them and records their hashes; it never replaces them.

A checkpoint opens with a **top screen** — the few lines a fresh session needs to act correctly: the time of the
update (UTC); the exact current stage; the authoritative protocol/spec path and hash (and the amendment head); which
stages are complete and which are not; any process still running (with its task/process ID and log); and the single
next command. Everything else follows below it, in this order (omit sections that do not apply):

1. **Header:** task name, one-line status, and whether the task is complete (part of the top screen).
2. **Environment:** working directory (repository-relative where possible), branch, `HEAD`, worktree (if not the main
   checkout), working-tree state (`git status --short` summary: which changes are intended), runtime versions
   (e.g. Node from `.node-version`), memory/heap settings, worker counts. No secrets: say *where* credentials are read
   from, never their values.
3. **Authority:** the authoritative protocol/spec file(s) with their current hashes, the amendment-log head, and the
   sealed records with their hashes.
4. **Stage table:** one row per stage with status `not started` | `running` | `complete` | `blocked`, the exact command
   and its working directory, start/end times or measured runtime, output paths, record hashes, the guard that
   refuses a rerun, and its **resume semantics**: whether an interrupted run resumes mid-stage (and how) or needs a
   deterministic complete-stage replay (with the original configuration and seeds, labelled as a rerun). For a stage
   with several sealed rounds or folds, update the checkpoint at each round, not only at the stage's end.
5. **Constants:** random seeds or seed derivations, budgets, data-access cutoffs (which dates or files each stage may
   read), thresholds — or a pointer to the frozen file that defines them.
6. **Running work:** for each background process, its PID and/or harness task ID, command, start time, log path,
   expected outputs and how to tell whether it finished cleanly. Long-running work runs as a supervised campaign
   (§5); record its campaign ID, manifest path and sha256, campaign root and the gate it ends at.
7. **On disk versus in memory:** what exists only in the conversation (decisions not yet written, partial analysis)
   and must be written before it can be relied on.
8. **Guards:** an explicit **do-not-rerun** list (completed or sealed stages, data that must not be reopened) and the
   **next authorised step**, with any precondition that must hold before it starts.
9. **Disclosures:** incidents, deviations and anything the final report must mention.

## 2. Operational contract

### 2.1 At the start of a substantial task

1. Read the repository instructions (`CLAUDE.md` and this guide) and any task brief. Verify the active branch and
   worktree, and what the task actually authorises (which stages, data windows, commits or pushes).
2. Look for unfinished checkpoints that the task may continue or collide with
   (`grep -l "INCOMPLETE" research/*/RESEARCH_RECOVERY.md; find . -name WORK_RECOVERY.md -not -path ./node_modules/\*`)
   and read the relevant one with its primary protocol before doing any work. If none exists, create the task's
   checkpoint before the first expensive or irreversible step.
3. Inspect existing frozen protocols, amendment logs, decision logs and sealed records that the task depends on, and
   identify safe restart boundaries (stages that are write-once, resumable, or must run in one piece).
4. Record the branch, `HEAD`, working-tree state, baseline hashes of anything that must not change, artifact
   locations and the outputs each stage is expected to produce.
5. **Do not rerun a completed study or stage merely because the session is new.** Completed means its sealed records
   exist and verify.

### 2.2 Continuous checkpoints

- Update the checkpoint after **every significant milestone**, as it happens, never deferred to a sign that the context
  is filling (compaction usually comes without one). For research that means at least: protocol commitment or freeze,
  data ingestion/validation, each implementation gate (tests, parity, reviews), each optimisation or search round,
  every sealed selection, each full evaluation, and the final audit. For other work: after each completed phase,
  migration step or batch of edits that would be costly to redo.
- **Write it to disk, then verify it:** reread the file, and recompute the hashes it quotes (`shasum -a 256 <file>`)
  for the records written in that milestone. A checkpoint quoting a hash that was never recomputed is not verified.
- Include the items in §1: stage status, exact commands with working directory and runtime, immutable record hashes,
  protocol/amendment head, seeds, budgets, data cutoffs, Git state, active PIDs or task IDs, logs, outputs, which
  artifacts are on disk versus only in memory, and the do-not-rerun and next-step guards. For research, also the
  hypotheses under test, rejected paths with their reasons, candidate IDs, parameter/seed budgets and test status.
- Take every timestamp from the clock (`date -u`), never estimate one; say which time zone file listings use.
- Anything a later stage depends on — review reports and reviewer findings with their disposition, decisions with
  their reasons, prepared patches, the exact text of commands and their arguments — goes into the task directory
  **when it is produced**, not only into the conversation or a session scratch directory that a new session may not
  have. Write commands in full; an elided argument cannot be executed after a recovery.
- Record a background process in the checkpoint (§1 item 6) as soon as its launch is verified, and its end when it is
  observed, so a recovery can find a live process from the files alone.
- Keep sensitive values out of it.

### 2.3 Extra refreshes in long sessions

- Automatic compaction starts at the host's threshold (the user's `/autocompact` setting), which can sit well below the
  model's context window and can change; Claude usually gets no warning. §2.2 is therefore the safeguard, and no step
  waits for a utilisation figure.
- Also **refresh and verify the checkpoint** before starting another large stage or a lengthy tool sequence, whenever
  a long operation finishes, and if the interface does warn that compaction is near.
- Do not invent a utilisation percentage, do not claim to monitor the interface, and do not poll undocumented context
  interfaces.

### 2.4 If compaction looks imminent

Compaction usually gives no notice, so this section only adds to §2.2, never replaces it.

- If the current bounded operation can be finished safely and quickly, finish it and seal its results. Otherwise
  record the still-running command, its process and task identifiers, durable log paths and how to recover it.
- Verify output files, hashes, locks and frozen stage records before relying on them.
- **Never kill a background job just to compact.** When compaction looks imminent, saving critical state comes before
  finishing an expensive round, and the next costly stage is not launched until the checkpoint is safe.

### 2.5 Compaction control depends on the host

- Claude may be unable to start `/compact` itself (desktop, IDE and remote hosts differ). Rely on automatic
  compaction: do not pause work or ask the user to compact manually merely because the context seems full; keep the
  checkpoint current instead (the user may still compact at any time).
- Never claim that compaction happened, promise to prevent it, or assume that any warning or threshold signal will be
  seen.
- Do not disable automatic compaction, change its threshold or block it with a hook to preserve context. The procedure
  is the same whether compaction comes once in a task or many times; each time, §2.6 applies.

### 2.6 After compaction, an interruption or a new session

Before writing anything:

1. Explicitly reread `CLAUDE.md` and this guide, the task's checkpoint, the authoritative protocol with its amendments,
   and the sealed stage manifests/records the next stage depends on.
2. Check background work: `python3 tools/campaign/campaign.py status` (every supervised campaign; §5), harness task
   IDs, `ps -p <pid>`, log tails, lock files and partial outputs. **If a process may still be running, inspect it
   before launching anything that could duplicate it.**
3. Validate the recorded hashes and stage statuses against the files on disk.
4. Resume **only the next authorised incomplete stage**, respecting freezes and every data-access door (training,
   validation, holdout). If a stage cannot resume mid-way and must rerun, rerun it with its original exact
   configuration and seed, and label the rerun in the checkpoint and the records. Never restart or alter a stage just
   because its subprocess no longer has visible output in the conversation: check its log and outputs on disk.
5. Record in the checkpoint that a recovery was performed (when, after what) and what was verified (files, hashes,
   processes) before continuing.

### 2.7 When the state cannot be trusted

If the current state cannot be reconstructed from files on disk, or a freeze or integrity check fails: **stop and
report the blocker.** Do not regenerate records, reopen validation or holdout windows, change criteria, rewrite a
sealed outcome, or reconstruct decisions from conversational memory. The same applies (fail closed) to an unresolved
ambiguity about a data door, the methodology, a possibly live process or the task's authorisation that could
invalidate the work. Ask the user only for such genuine decisions, never as routine checkpointing.

### 2.8 Closing a task

Leave a final checkpoint whose top screen says **COMPLETE** or **INCOMPLETE**, lists the audited deliverables (with
hashes) and names the follow-up gate (what needs the user's approval next). Keep research notes and narrative clearly
separate from immutable, sealed results.

Every handoff — final, partial or blocked — is one verified ZIP attached in the conversation as a directly downloadable
file ([CAMPAIGN_OPERATIONS.md](../research/CAMPAIGN_OPERATIONS.md) §16). The checkpoint records its path, size and
SHA-256, and whether it is only **ready** or already **attached in the conversation**; after a recovery, a ZIP that is
ready but not yet attached is attached before anything else is reported.

### 2.9 Exercising the procedure

The procedure can be tested without touching research results: snapshot the checkpoint, have a fresh context (a new
headless session or a fresh subagent) read only the instruction files and the snapshot, and check that it names one
unambiguous next action and distinguishes sealed results from active or uncheckpointed work. This is a documentation
test; it never authorises rerunning a stage or forcing a compaction.

## 3. Hooks (optional, not installed)

Claude Code documents repository-scoped hooks in `.claude/settings.json` (shared) or `.claude/settings.local.json`
(not shared). The relevant events are `SessionStart` (matchers `startup`, `resume`, `clear`, `compact`; its stdout is
added to Claude's context), `PreCompact` (can block compaction — a recovery hook must never do so) and `PostCompact`
(cannot affect compaction). A small `SessionStart`/`compact` hook that only prints a reminder to reread this guide and
the active checkpoint would be the least invasive option. **None is installed; adding one needs the user's approval.**
Any hook must be non-blocking, must not print secrets or store transcripts, must not interfere with background jobs,
and must not block automatic compaction. No hook exposes context utilisation to Claude (only the status line receives
it), and no hook can turn unwritten reasoning into a checkpoint.

The root `CLAUDE.md` imports this guide with Claude Code's `@path` syntax (resolved relative to `CLAUDE.md`, ignored
inside code spans and fenced blocks). The project-root `CLAUDE.md` is loaded at session start and re-injected from disk
after compaction; keep the import line outside backticks. To confirm it loads, start a new session in the checkout and
run `/memory` (lists `CLAUDE.md` and the imported guide) or `/context` (memory files and their token counts). The
policy applies only in branches and worktrees that contain these two files; a long-lived branch that lacks them
inherits it by merging or cherry-picking the commit that added them (or `git checkout <commit> -- CLAUDE.md
docs/claude/context-recovery.md` and committing).

## 4. Notes for this repository

- Optimization studies (and bounded diagnostics of frozen selections) also follow
  `docs/research/OPTIMIZATION_STANDARD.md`: the checkpoint records the pinned standard version and the latest
  preflight result, and a continuation after a newer standard records "retained pinned standard x.y.z" or the
  amendment that adopts the new version.
- Completed studies under `research/` are frozen: their protocols, manifests, sealed records and phenotypes are never
  edited, re-hashed or rerun. A new question gets a new study namespace and its own protocol.
- Several studies verify a code manifest spanning `src/**/*.ts`; adding source files later changes that manifest.
  Check a historical study at its own commit (e.g. a detached `git worktree`) rather than relaxing its guard.
- Git does not preserve the ordinary read-only bit of sealed files: after a checkout, switch, clone or merge that
  touches `research/`, run `node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check`
  and restore modes only with its `--apply` (content-verified files only; never reseal changed content;
  `docs/research/STORAGE_POLICY.md` §7).
- Market data under `data/<SYMBOL>/` is local and git-ignored (see `docs/canonical-dataset-migration.md`). A
  checkpoint should record data hashes, not assume they are versioned.
- Committing and pushing follow the delivery preference in `CLAUDE.md` (at completion, commit task-related work and
  push the task's branch without routine confirmation; never force-push, merge into `main`, deploy or publish outside
  the repository without separate authorization). Broker access always needs the user's explicit request.
- If work happens in another `git worktree`, record its path in the checkpoint; `git worktree list` shows them.

## 5. Supervised campaigns: recovery commands

Long-running, background or multi-stage work runs as a campaign under
[docs/research/CAMPAIGN_OPERATIONS.md](../research/CAMPAIGN_OPERATIONS.md). The campaign keeps its own execution state
on disk, so a new session or a compacted context recovers from it, never from memory. The task checkpoint (§1) names
the campaign; the campaign's files say where it stands.

**Where things are.**

| What | Where |
|---|---|
| Campaign state (status, events, attempts, budget, notifications) | `~/.local/state/margin-trading/campaigns/<id>/` (outside Git; tool reference: `tools/campaign/README.md`) |
| Supervisor log | `<id>/supervisor.log.txt` |
| An attempt's stdout and stderr | `<id>/stages/<stage>/a<n>/output.txt` (`exit.json` holds its exit) |
| Watchdog | `systemctl --user status mt-campaign-watchdog.timer`; last pass in `<root>/watchdog.json` |
| Units | `systemctl --user list-units 'mtc*'`; `journalctl --user -u <unit>` |

**Session restoration, in order.**
1. `python3 tools/campaign/campaign.py status` lists every campaign with its state, stage and heartbeat age.
   `status <id>` adds the supervisor and watchdog, the identity, the current attempt and its progress, every stage's
   attempts and retries (with the next retry time), the budget, the forecast, the last failure, notifications and a
   next-step hint; `--json` gives the machine-readable view.
2. `campaign.py events <id> -n 50` shows what happened since the checkpoint was last written. Copy anything the task
   needs (failures, recoveries, the gate) into the checkpoint.
3. `campaign.py watchdog-status` shows whether the watchdog is installed and passing (a last pass under 2 minutes ago).
4. Act on the state:
   - `running`, `waiting` or `retry-wait`: **do nothing**. The campaign continues without the session. Never start
     its stages by hand, never `start` it again, never kill its units.
   - `paused` or `stopped`: the owner's or an agent's decision. `resume <id> --note "<reason>"` only when that
     decision is within the task's authorization.
   - `blocked` (hard cap, protocol stop, resource, forecast says impossible): an owner decision. Report the narrow
     blocker with `status`/`events` evidence. Never raise a cap or change a frozen rule to unblock it.
   - `failed`: diagnose from the attempt's `output.txt`, `exit.json` and `diagnostics.txt` and the events. A repair is
     a normal versioned change within scope (tests, then `resume <id> --note …`; `--reset-retries` only with a
     reason). Integrity and data-boundary failures stop the work for the owner.
   - `complete`: the assignment reached its gate. Verify the deliverables and the push evidence, update the checkpoint
     to COMPLETE, and stop. Nothing further starts.
   - In every state, the `storage` line of `status <id>` gives the storage lifecycle (policy 2.2.0 §18): a failed
     maintenance stage resumes alone (`resume <id> --note …`, never rerunning science); a failed or resumable campaign
     gets `campaign.py storage inventory <id>` only; deferred items wait for `storage deferred-pass` after the gate.
     Copy the record's outcome (verdict, freed bytes, deferred items, next actions) into the checkpoint.

**After a host restart.** Linger starts the user manager at boot. The watchdog runs 60 s later and relaunches the
supervisor of every active campaign; reconciliation classifies the interrupted attempt and retries it from its
checkpoint (or pauses, with `afterReboot: "hold"`). If `status` shows an active campaign whose supervisor is not
running, run `campaign.py reconcile <id>`: it is idempotent and only starts a missing supervisor.

**Escalation.**
- The campaign itself notifies the local outbox (and any owner-configured sink, policy §10) of failures, blockers and
  completion.
- An agent that finds a failure reports it with the campaign ID, stage, attempt, class and the evidence paths. It never
  restarts work outside the campaign.
