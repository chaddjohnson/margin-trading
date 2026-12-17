# MSD1-SD05 — rehearsal history (pre-launch integration checks)

All runs used synthetic fixture repositories only (`tools/multi-security-d1-pool/sd05/tests/fixture.py`). Each run
had a temporary campaign root under `~/.cache/mt-sd05-rehearsal/<stamp>/`, a local bare remote, real systemd user units
with the prefix `mtcsdr` and a transient watchdog. No market data was read, and no evaluation or GPU work was done.

The harness is `tools/multi-security-d1-pool/sd05/rehearsal.py`; the manifest builder is `make_manifest.py --mode rehearsal`.
Every failed run is kept here; nothing was deleted or rewritten to look green. Written 2026-12-17T01:16:22Z.

| Run | When (UTC) | Result | Evidence | Disposition |
|---|---|---|---|---|
| 1 | 2026-12-17 00:50:47 | R1 **blocked** at `verify` as `budget` | `rf1/` (status, events, the verify attempt, the manifest) | **RF1.** The manifest reserved `{evaluations 0, gpuJobSeconds 0}` per stage. The supervisor turns the stage's `gpuJobSeconds` reservation into its unit's runtime guard, `RuntimeMaxSec = max(1, int(reserve))`, so the verify stage (about 2 s of work) was ended by the 1-second guard and classified `budget` (never retried). Fix in the manifest builder: no stage reservation; the caps stay {0, 0} and every stage still reports usage {0, 0}. The campaign tool was not changed; a follow-up is proposed in `../NEXT.md` §1. |
| 2 | 2026-12-17 00:53:13 | R2 **failed** `data-boundary` in `preflight` (R3 had the same cause; only R2's records were kept) | `rf2/` (R2 status and events) | **RF2.** The rehearsal manifest passed the rehearsal flags to the stages but not to the `boundary` precondition, whose production guard correctly refused `SD05_REHEARSAL_DELAY` ("set in a production run"). Fix in `make_manifest.py`: the precondition gets the same flags. The harness then waited for a pause point that never came. It was stopped by hand, together with its orphaned transient watchdog (`mtcsdr-wd-20261217t005245z`), and `until()` now fails fast when the campaign ends. |
| 3 | 2026-12-17 01:03:39 → 01:05:54 | R1–R4 **PASS**, R5 **FAIL** | `run3/` (matrix, per-campaign status, events, attempt outputs, console) | A harness expectation error. R5's storage refusal correctly blocks before any milestone, and the harness required a milestone. The harness now expects no progress in R5. The campaign behaviour was correct. Code changed after run 3: the package stage (offline reproduction), `TABLES.md` T10 and the seal sidecars. |
| 4 | 2026-12-17 01:12:42 → 01:15:40 | R1–R5 **PASS** (12/12, 10/10, 7/7, 6/6, 6/6); no unit left | `run4/` | Superseded. A final review found the study's `ROADMAP.md` outside the commit and package scope, although the brief requires it updated and handed off. `COMMIT_PATHS`/`PACKAGE_PATHS` gained it, the fixture gained a synthetic study roadmap, and R1 gained a check of the ZIP's contents. |
| **final** (5) | 2026-12-17 01:19:01 → 01:21:58 | **R1–R5 PASS** (13/13, 10/10, 7/7, 6/6, 6/6); no unit left | `final/` (matrix with the code hashes, per-campaign evidence, console) | Run on the final code: the matrix's `codeSha256` equals the committed `tools/multi-security-d1-pool/sd05/` files. |

## Scenarios (final run)

| Scenario | What it does | What must hold |
|---|---|---|
| R1 completion | Ordinary run to Gate SD05 | One commit, pushed and equal to the remote; the ZIP is verified by the gate and on a fresh extraction, its identity names the commit, and it encloses the checkpoint, both roadmaps, the reports and the code; the handoff is `ready-not-attached`; `mark-delivered` accepts the registered SHA-256 and refuses another |
| R2 crash recovery | SIGKILL of the worker after the commit and after the ZIP (a 40 s hold at each pause point) | Each attempt is retried once and recovers; no second commit; the ZIP is verified and reused, not rebuilt; earlier stages are not rerun |
| R3 truncated record | `SD05_FREEZE.json` is truncated while the risk stage holds | Fails closed as `integrity`, never retried; nothing committed or pushed |
| R4 altered output | A completed stage's output (`unit-tests.output.txt`) is altered before packaging | The gate refuses and names the file |
| R5 storage refusal | `SD05_DISK_PEAK_GIB=1000000` | Disk admission exits 77; the campaign is blocked as `resource`, never retried, and nothing is written |
| all | — | Budget caps 0 / 0 with nothing charged, reserved or incident; every usage report {0, 0}; milestones strictly increasing within each attempt; no `mtcsdr-*` unit left active |

The rehearsal does not cover a GPU runner, a real reboot or off-host notification.
