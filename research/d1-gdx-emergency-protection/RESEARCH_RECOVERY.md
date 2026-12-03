# RESEARCH_RECOVERY — D1·GDX emergency principal-loss protection (N/original)

## Top screen

- **Updated:** 2026-12-03T01:08:36Z (clock, UTC). **Status: COMPLETE** — S1–S6 complete; the study is closed. N/original remains the
  reference; nothing adopted, merged or deployed. Follow-up gate: any further research or adoption needs the user's new
  authorization.
- **Authority:** brief `brief/BRIEF.md` `e24dfec5…`; PROTOCOL.md `0e92c95c7e07ab4590a5fbc1aabba9c0372ecbf39079589ca459cbc9d631ec87`;
  amendments head: O1 (operational), E1 (erratum).
- **Sealed records** (`results/seals.jsonl`): gates `d288ebe5…`; development freeze `8b78ca57…`; validation authorization
  `76964b2f…`; validation record `2f04c697…`; final vintage `5ea7c6d6…`; final manifest `b348bd15…`.
- **Reconciliation:** development prefixes 4,239 / 4,239 (S4 and S5); validation prefixes 4,239 / 4,239 (S5).
- **Deliverables:** README.md, LIMITATIONS_AND_CONCLUSION.md, reports/*, results/final/all-configurations.csv/.jsonl,
  detail bundles (not in git; in the ZIPs), stage ZIPs S1 / S3 / S4 and the final consolidated ZIP in ~/Downloads
  (paths and sha256 recorded below by the follow-up commit).
- **Worktree:** `/home/chad/.local/share/margin-trading-worktrees/d1-gdx-emergency-protection` (sparse; apply patterns with
  `git -c core.sparseCheckout=true -c core.sparseCheckoutCone=true read-tree -mu HEAD`; commit with `git -c gc.auto=0`).
- **Live study (never touched):** `/home/chad/projects/margin-trading` on `research/multi-security-d1-pool`, chain still
  running at the end (C24 stages).
- **Running (this study):** nothing.
- **Next:** none (closed). Do not rerun any stage: sealed records are never rewritten (`seal()` refuses an existing file) and `authorize-validation.ts` refuses a second authorization.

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
| 4 Formal validation (through 2026-10-30) | complete | authorize-validation.ts; 4 shards; seal-validation.ts; 2f04c697… |
| 5 Final pinned endpoint, continuous runs, lot 45 | complete | pin-final.ts (5ea7c6d6…); 4 shards; final-assemble.ts (b348bd15…) |
| 6 Reports, ZIP, commit, push | complete | reports/*, ZIPs in ~/Downloads, pushed |

## Guards

- Never switch branches or write in `/home/chad/projects/margin-trading`; never touch `msd1-*` units, their caches or locks.
- No GPU use. No later-than-development price byte read before the development freeze is committed.

## Disclosures

- O1: the study slice's memory cap raised to 13G / 14G during S4 and S5 (throughput only; launch.sh re-applies 10G / 12G
  at each launch, re-raised after each).
- E1: the sealed validation record's `anchorChecks.net/.dd` read false through a unit bug in the seal tool; the values
  equal the anchors to the cent.
- The development dry run of the freeze tool wrote to a scratch directory only; the dry-run switch of final-assemble.ts
  (`D1GEP_DRY=1`) was used only on partial copies in the scratchpad, never for a sealed record.
- Report-only tools (report_*.py, per_trade.py, expand.py, final-assemble.ts, seal-validation.ts, freeze-dev.ts) were
  written during the study, outside the frozen evaluation-code digest; the row runner and engine never changed.
