# START HERE — N/emergency handoff (2026-12-03)

**What was done.** You selected configuration A, `E-T0975-AND-n01-r0100`, as a capital-protection policy. It is now
integrated into the supported engine path. The new portfolio **N/emergency** runs in Strategy Lab and in
`npm run manual-eval`, and it was merged into `main` and deployed.
- It reproduces the sealed study's exact historical behaviour.
- N/original, New L0 and every other configuration are unchanged.
- No live orders or automatic trading exist or are authorized.
- No new optimization or design selection was made.

## Identities

| Item | Value |
|---|---|
| Portfolio | **N/emergency**: catalog `n-emergency`, CLI subject `N/emergency`, configuration ID **`gep1-8776bac1b9faf51a`** |
| Base | N/original `rc1-f1a8b57cb02455c3` (`research/vg-l0-full-joint/FROZEN_SELECTION.json`, sha256 `4080d4b1…`); Growth·VGT `134e40dc8739b464`; Growth·GDX OFF; L0 pool |
| Overlay (policy ID) | `{kind: d1-gdx-emergency-principal-loss, version 1, book D1:GDX, policy {family AND, tBps 975, n 1, rBps 100}}`. Study row `E-T0975-AND-n01-r0100`, effective hash `b0b75f91c315d1fa`; engine = the sealed study code, digest `f84d59f7…` |
| Status shown everywhere | USER-SELECTED CAPITAL PROTECTION — not statistically qualified, not deployment-qualified, not prospectively proven; N/original remains the immutable reference |

## Exact replay anchors

The production path equals the sealed study details byte for byte at every endpoint.

| Endpoint | N/original | N/emergency | N/emergency marked DD |
|---|---:|---:|---:|
| 2024-12-31 | $388,031.02 | $388,031.02 | $19,459.83 |
| 2026-10-30 | $482,700.73 | $481,378.60 | $21,550.66 |
| 2026-12-01 | $477,002.83 | $482,155.86 | $21,550.66 (N/original $25,794.56) |

- **Funded positions by provenance:** 44 unchanged.
  - Lot 40: −$9,113.94 → −$10,436.07 (gap; also the worst GDX principal loss).
  - Lot 45: −$16,225.15 → −$9,750.00.
- **Emergency events:**
  - VIRTUAL ONLY exit on 2022-07-05; restricted 07-06 and 07-07; eligible again 07-08.
  - FUNDED lot 40 on 2026-07-17 (a gap); eligible 07-21.
  - FUNDED lot 45 on 2026-11-18. GDX entries were refused on 11-19, 11-20 and 11-23; released at the 11-23 close
    (no new low AND recovery ≥ 1 %); eligible 11-24.
- **E1:** a separate reconciliation passes 32 of 32 checks. The sealed record is untouched.

Read on in `integration/` (the tracked copy of `docs/integrations/2026-12-03-n-emergency/`):
- `REPORT.md`, then `VERIFICATION.md`;
- `CAPABILITY_MATRIX.md`, `TEST_COVERAGE.md`, `RUN_COMMANDS.md`, `OPERATIONAL_NOTE.md`;
- `WORK_RECOVERY.md`;
- `evidence/`.

## How to use it

- **CLI:** `GPU_POLICY_PURPOSE=cpu-reference npm run manual-eval -- --subject "N/emergency" --window all`. Research and
  custom windows are also available, and `--out <dir>` writes `emergency.json`.
- **Strategy Lab:** `http://100.68.60.114:4317/#/portfolio/n-emergency` on the tailnet, or Portfolios → N/emergency.
  - Research, All and Custom windows are available.
  - The **Emergency protection (D1·GDX)** panel labels every exit FUNDED or VIRTUAL ONLY and lists every restriction,
    refusal and release.

## Gates (all on the tree merged into `main`)

- **`npm test`:** 1,974 tests — 1,968 pass, 1 fail, 5 skipped.
  - The failure is the pre-existing vintage-registry check. It fails identically on unmodified `main` with today's local
    data, because the 12-01 vintage is recorded only on the unmerged `research/d1-downside-protection` branch.
- `tsc`: 0. ESLint on every changed file: 0. Preflight over all studies: 33/33.
- **Strategy Lab:** Vitest 337 pass, 2 skipped, 0 fail. Playwright 84/84. Portfolio parity ALL VERIFIED (7 candidates).
- **GPU:** acceptance `9ebb33ce…` VERIFIED; 143/143 pinned files unchanged. The overlay is CPU-only and outside the
  official domain, and official and GPU requests are refused. The GPU was never used.

## Git, deployment, storage and cleanup

- **Git:**
  - `feature/n-emergency-gdx-protection` is at `9b6cbd1b`; the study branch is kept at `d6d4a7cc`.
  - `main`: `ef0014bc → 08b86cca` (merge), then docs-only commits. Pushed, and remote = local (see `GIT_STATUS.md`).
- **Strategy Lab:** release `~/.local/share/strategy-lab/releases/08b86ccac4d0` is live. The smoke test, the live HTTP
  smoke test and the live browser check all pass. The previous release `15a7b64638df` is kept for rollback.
- **Isolation:**
  - The MSD1 checkout (`research/multi-security-d1-pool` `e96ec5ca`) was never switched or written.
  - Its slice runs no task, and its data and caches were mounted read-only only.
  - No data were refreshed, and no shared caches were written.
  - The canonical GDX and VGT files are unchanged (`f5115089…` / `7a65befc…`). See `STORAGE_AND_ISOLATION.md`.
- **Cleanup:**
  - The scratch reproduction worktree was removed before this ZIP was built.
  - The integration worktree is removed right after this ZIP is verified; the closing checkpoint on `main` records the
    result.
  - The new release checkout stays; it is the live service.

## Limitations and operational note

- Two funded emergency exits make up the whole historical record:
  - July 2026, adverse;
  - November 2026, favourable, and the episode that motivated the hypothesis.
- Virtual activations can prevent profitable entries, and gaps can exceed the 9.75 % threshold.
- The policy is not demonstrated to generalize.
- Every figure is a non-official CPU evaluation:
  - through 2026-10-30: formal historical research of the study, reproduced;
  - after 2026-10-30: manual post-validation evaluation.
- None of it is independent holdout or prospective proof.
- N/original stays the immutable reference.
- Without a CUDA port, a capability bit, parity evidence and a new acceptance, no official optimization can use the
  overlay.
