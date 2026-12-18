# Agent instructions

This repository keeps its agent instructions in [CLAUDE.md](CLAUDE.md). They apply to any coding agent, not only
Claude Code. Read it first, and the documents it links:

- [docs/claude/context-recovery.md](docs/claude/context-recovery.md) — checkpoints for long, multi-stage work.
- [docs/research/OPTIMIZATION_STANDARD.md](docs/research/OPTIMIZATION_STANDARD.md) — mandatory before any
  optimization study or material continuation (and bounded diagnostics of frozen selections): record
  `research/<study>/STANDARD_ADOPTION.json` and pass `npm run research-preflight -- --study research/<study>`.
- [docs/research/CAMPAIGN_OPERATIONS.md](docs/research/CAMPAIGN_OPERATIONS.md) — mandatory before launching
  long-running, background or multi-stage work: it runs as a supervised campaign (`tools/campaign/`, systemd user
  units, independent watchdog) for the whole authorized assignment, up to its owner gate. Its §16 (handoff
  delivery) applies to every assignment: one verified handoff ZIP, attached in the conversation as a directly
  downloadable file, final, partial or blocked. Its §18 (2.2.0) makes post-campaign storage maintenance mandatory:
  every new manifest declares a pinned storage estimate, explicit output classification rules and the
  `storage-maintenance` stage before the gate ([STORAGE_POLICY.md](docs/research/STORAGE_POLICY.md) §10).
- [docs/research/ROADMAP.md](docs/research/ROADMAP.md) — the research priorities and their status.
- [CLAUDE.md § Delivery](CLAUDE.md#delivery-commit-and-push-at-completion-standing-preference) — at completion,
  commit task-related work and push the task's branch without routine confirmation (no force-push, merge into main,
  deployment or outside publication without separate authorization).

Rules are not duplicated here; change the linked documents instead.
