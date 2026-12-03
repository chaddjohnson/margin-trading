# RESEARCH_RECOVERY — D1·GDX emergency principal-loss protection (N/original)

## Top screen

- **Updated:** 2026-12-03T00:10:08Z (clock, UTC). **Status: INCOMPLETE** — S1, S2 and S3 COMPLETE; next S4 (validation).
  PROTOCOL.md `0e92c95c…` (commit `97ce2fdf`); gates `d288ebe5…` (code digest `f84d59f7…`, commit `27ece4a4`).
  S2: 4,239 DEV rows (`.cache/d1-gdx-emergency-protection/S2/grid`, 4 shards, 8.5 min) + 5 stresses × 327 rows.
  S3 development freeze `results/freeze/development-freeze.json` sha256
  `8b78ca573262e3009d706f581c2f7bf7309f41d4247588059edfc7fd5dc7cf02` (detail bundle `details-DEV.jsonl.gz`
  `ded48249…`, not in git, regenerable). Only DEV data read so far.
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
- **Next:** commit + push the freeze; development report; `authorize-validation.ts` (sealed, committed); then S4 grid on VAL.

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
| 1 Isolation, audit, protocol, engineering, D24 baseline | complete | gates sealed d288ebe5…, commit 27ece4a4 |
| 2 Development grid (4,239 rows, D24) | complete | 4 shards, launch.sh; outputs .cache/…/S2 |
| 3 Development freeze (catalog, rankings) | complete | freeze-dev.ts --seal; 8b78ca57… |
| 4 Formal validation (through 2026-10-30) | not started | |
| 5 Final pinned endpoint, continuous runs, lot 45 | not started | |
| 6 Reports, ZIP, commit, push | not started | |

## Guards

- Never switch branches or write in `/home/chad/projects/margin-trading`; never touch `msd1-*` units, their caches or locks.
- No GPU use. No later-than-development price byte read before the development freeze is committed.

## Disclosures

- (none yet)
