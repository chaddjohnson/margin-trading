# RESEARCH_RECOVERY — D1·GDX emergency principal-loss protection (N/original)

## Top screen

- **Updated:** 2026-12-02T23:55:46Z (clock, UTC). **Status: INCOMPLETE** — Stage 1 COMPLETE (engineering gates sealed); next S2.
  PROTOCOL.md frozen (`97ce2fdf`, sha256 `0e92c95c7e07ab45…`); preflight PASS. Engineering gates
  `results/engineering/gates.json` sha256 `d288ebe523083f135566450d54797b5de407fedfc7a14f3db2ab06ac6f824b67`
  (code digest `f84d59f78046d91f…`): OFF = RC 2 path and the development anchors to the cent; neutrality; determinism;
  causal prefix (2023-12-29); independent mark reconstruction. Only DEV data read so far.
- **Brief:** `brief/BRIEF.md` sha256 `e24dfec5d537bb0a2ef6629a6c7d1cbbe6df7183718af58563d996994559a91d` (237 lines, read
  in full; ends with §12 "Definition of done").
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection` (linked worktree of
  `/home/chad/projects/margin-trading`), branch `research/d1-gdx-emergency-protection`, base `main` `ef0014bc`.
  **Sparse checkout without touching shared config**: patterns in the worktree's own
  `.git/worktrees/d1-gdx-emergency-protection/info/sparse-checkout`; apply with
  `git -c core.sparseCheckout=true -c core.sparseCheckoutCone=true read-tree -mu HEAD`. Commit with `git -c gc.auto=0`.
- **Live study (must not be touched):** `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`,
  units `msd1-chain`, `msd1-C23-*` (official GPU, gb9). Read-only inspection only.
- **Running (this study):** nothing.
- **Next:** S2: `tools/d1-gdx-emergency-protection/launch.sh` × 4 shards on DEV (4,239 rows) + the §9 stresses.

## Environment

- Node v24.21.0 (`.node-version`), absolute path `/home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node`,
  always `--no-maglev`. `node_modules`: a real copy (`cp -a`) of the live checkout's (package-lock identical to `main`),
  never a symlink.
- No `data/<SYMBOL>/` in this worktree (only the tracked `data/partitions.json`). Canonical files are read in place
  from `/home/chad/projects/margin-trading/data/{GDX,VGT}/data.csv` through bounded byte-prefix reads, inside a bwrap
  sandbox with that directory mounted read-only (`bwrap --dev-bind / / --ro-bind <data> <data>`).

## Stage table

| Stage | Status | Notes |
|---|---|---|
| 1 Isolation, audit, protocol, engineering, D24 baseline | running | |
| 2 Development grid (4,239 rows, D24) | not started | |
| 3 Development freeze (catalog, rankings) | not started | |
| 4 Formal validation (through 2026-10-30) | not started | |
| 5 Final pinned endpoint, continuous runs, lot 45 | not started | |
| 6 Reports, ZIP, commit, push | not started | |

## Guards

- Never switch branches or write in `/home/chad/projects/margin-trading`; never touch `msd1-*` units, their caches or locks.
- No GPU use. No later-than-development price byte read before the development freeze is committed.

## Disclosures

- (none yet)
