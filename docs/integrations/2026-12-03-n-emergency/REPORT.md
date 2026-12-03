# Report — N/emergency: N/original's D1·GDX emergency protection adopted (configuration A)

**Status:** see `WORK_RECOVERY.md` (top screen). This is an engineering integration of a user-selected policy. It is
not a new optimization, not a statistical qualification and not a deployment-quality claim. No live order is placed or
authorized.

## 1. What was integrated

**N/emergency** has configuration ID `gep1-8776bac1b9faf51a`, catalog ID `n-emergency` and manual-eval subject
`N/emergency`. It is **N/original exactly** plus one overlay on D1·GDX:
- **Base:** N/original, `rc1-f1a8b57cb02455c3`, read from the pinned `research/vg-l0-full-joint/FROZEN_SELECTION.json`.
  - Growth·VGT `134e40dc8739b464`; Growth·GDX OFF.
  - The L0 pool and every incumbent parameter are unchanged.
- **Overlay:** `{kind: d1-gdx-emergency-principal-loss, version 1, book D1:GDX, policy {family AND, tBps 975, n 1, rBps 100}}`.
  - This is the sealed study row `E-T0975-AND-n01-r0100` (effective hash `b0b75f91c315d1fa`).
  - It is versioned and validated fail-closed. Only D1·GDX is accepted, and only the study's evaluated grid; untested
    values are refused.
- **Engine:** the study's own sealed engine (`src/d1-gdx-emergency-protection/`, digest `f84d59f7…`), used unchanged
  through `src/gdx-emergency-overlay/`.
  - The study branch was merged so that its evidence stays in history and its code is reused, not reimplemented.
  - The new module adds the overlay schema, the capability guard, the engine wrapper (OFF delegates to the existing
    RC 2 replay), the emergency ledger and the registration.
- **Strategy Lab:** a seventh catalog entry. The six existing entries are byte-identical (same `entrySha256`).
  - Engine kind `rc2-emergency-replay`.
  - Research-window parity against the sealed study row, including its row signature.
  - A USER-SELECTED CAPITAL PROTECTION badge and note.
  - An **Emergency protection (D1·GDX)** panel: every exit FUNDED or VIRTUAL ONLY, every restriction with its refusals,
    release and eligibility.
- **CLI:** `npm run manual-eval -- --subject "N/emergency"` writes the same emergency ledger (`summary.json`
  `emergency`, `emergency.json`). It agrees with Strategy Lab field by field (tested).

## 2. Exact historical behaviour (`VERIFICATION.md`)

The production path was checked against the sealed study details:
- the study's own `analyzeRow`, run on the production replays, hashes to the **sealed per-row detail sha256 at all three
  endpoints**, for N/original (OFF) and for the selected row;
- every funded lot, virtual trade, trigger, restriction event, window and match therefore agrees.

| Endpoint | N/original | N/emergency | N/emergency DD |
|---|---:|---:|---:|
| 2024-12-31 | $388,031.02 | $388,031.02 | $19,459.83 |
| 2026-10-30 | $482,700.73 | $481,378.60 | $21,550.66 |
| 2026-12-01 | $477,002.83 | $482,155.86 | $21,550.66 |

- Full-history marked DD: $25,794.56 → $21,550.66. Worst GDX liquidation principal loss: $16,225.15 → $10,436.07.
- Funded positions matched by provenance: 44 unchanged.
  - Lot 40: −$9,113.94 → −$10,436.07 (gap).
  - Lot 45: −$16,225.15 → −$9,750.00.
- Events:
  - one virtual-only exit (2022-07-05; released 07-07, eligible 07-08);
  - funded lot 40 (2026-07-17 gap; released 07-20);
  - funded lot 45 (2026-11-18; GDX entries refused 11-19, 11-20 and 11-23; released at the 11-23 close by stability
    AND recovery; eligible 11-24).
- E1: a separate reconciliation passes 32 of 32 checks; the sealed validation record is untouched.

## 3. GPU and acceptance

- No file of the compatibility manifest or of the enforcement group changed. The Phase 9 record `9ebb33ce…` stays
  valid; see `evidence/gpu-acceptance-verify.txt` and the merge-gate test.
- The overlay is **CPU only and outside the official domain** (`CAPABILITY_MATRIX.md`). It is in no genome; official
  and GPU requests are refused explicitly. Under the repository's rules (standard §9.6, PARITY_CHECKLIST §3) a CUDA port
  is not mandatory for this integration. It would be needed before any official study could reach the overlay.
- The GPU was not used.

## 4. Tests and gates (this tree; logs in `evidence/tests/`)

| Check | Result | Baseline / note |
|---|---|---|
| `npm test` (full repository) | **1,974 tests: 1,968 pass, 1 fail, 5 skipped** | `main` on 2026-11-28: 1,934 / 1,930 / 0 / 4, with the data of that day. New: 23 study tests and 18 integration tests. |
| — the 1 failure | the vintage registry check `src/data-partition/tests/datasets.test.ts:501` ("VGT: the file grew after its last recorded vintage") | **Pre-existing and environmental.** The 2026-11-27 → 12-01 append was recorded only on the unmerged `research/d1-downside-protection` (`68bf1273`). It fails identically on the unmodified `main` tree (`baseline-vintage-test-on-main-tree.log.txt`). Not weakened and not touched; recording that vintage on `main` is a separate data-registry decision. |
| — the 5 skips | data- or binary-pinned | Legacy B4/B5 / frozen-baseline / VGT-primary anchors (pinned canonical data changed). GPU Phase 1 live parity: no research binary in the worktree, so the GPU was not used. The GPU-export identity check skipped here, then **passed** (4/4) with Phase 7's export metadata (`manual-eval-test-with-gpu-export-metadata.log.txt`). |
| first full run (read-only data mount, no door cache) | 1,973 / 1,962 / 6 / 5 | Kept for the record (`npm-test-run1-readonly-data.log.gz`). Three trailing-buy golden-master tests tried to WRITE into `data/trailing-buy-entry/`; the read-only mount refused them, and they passed against an isolated writable copy. Two risk-metrics tests needed the git-ignored door cache (mounted read-only for the final run). |
| integration tests `src/gdx-emergency-overlay/tests/` | 18 / 18 | The independent oracle exercised 6,245 exits (2,606 gap, 544 open, 3,095 low; 30 on an entry session), 4,633 releases, 541 open at the end, 28,538 new lows, 9,450 equal retests and 10,519 refusals. |
| study tests `src/d1-gdx-emergency-protection/tests/` | 23 / 23 | — |
| `tsc --noEmit` (root) | 0 errors | — |
| ESLint, the files this change adds or edits | 0 problems | Repository-wide ESLint still fails on frozen code (known; never edited). |
| `tools/lint/app-closure.ts` | 414 files, 0 errors, 22 warnings | unchanged |
| `npm run research-preflight -- --all` | 33 / 33 PASS | 32 before, plus the merged study |
| Strategy Lab typecheck / lint | 0 / 0 | — |
| Strategy Lab Vitest | 37 files, **337 pass, 2 skipped, 0 fail** | — |
| Strategy Lab Playwright (scratch build, port 5299, temporary state) | **84 / 84 pass** | 83 + the N/emergency spec |
| `portfolio-parity` (all 7 catalog candidates, FULL) | **ALL VERIFIED** | The six earlier candidates unchanged. N/emergency: 10/10 record checks; the recovered study ledger matches (44 lots, 2 exits, 2 episodes). |
| catalog `--check` | identical to the rebuilt catalog | the six existing entries byte-identical (`entrySha256`) |
| `verify-acceptance.sh --expect-record-sha256 9ebb33ce… --binary gb9 --device` | **VERIFIED** (18 PASS) | `evidence/gpu-acceptance-verify.txt` |
| GPU-pinned files vs `main` | 143 pinned, 0 changed, 0 uncommitted | evaluation digest `b51f6189…` = the record's (`evidence/gpu-pinned-files-diff.json`) |
| Reproduction of the sealed study details (study's own runner) | 6 / 6 = the sealed pins | `evidence/reference-details/repro-verify.json` |
| Production path vs the sealed details, three endpoints | 6 / 6 byte-identical; OFF parity exact | `evidence/replay-verification.json` |
| E1 reconciliation | 32 / 32 | `evidence/E1_RECONCILIATION.json` |

## 5. Git, merge and deployment

- **Branches:**
  - `feature/n-emergency-gdx-protection` was pushed at `9b6cbd1b`. It contains the merge `226a1af2` of
    `research/d1-gdx-emergency-protection`.
  - The study branch is kept as is: `d6d4a7cc` on the remote, never rewritten.
- **`main`:**
  - `ef0014bc → 08b86cca` is a `--no-ff` merge commit, made with `commit-tree` and a guarded `update-ref`; `main` was
    checked out nowhere, and no checkout was mutated. Its tree is identical to the verified feature tree.
  - Pushed as a fast-forward; `git ls-remote origin main` = local `main`.
  - The gates were re-run on `08b86cca`: acceptance VERIFIED, 143/143 pinned files unchanged, 92/92 gate and feature
    tests (MERGE GATE included). See `evidence/final-main/`.
  - `origin/main` had not moved during the work, so there were no concurrent changes to reconcile.
- **Strategy Lab:**
  - New locked release `~/.local/share/strategy-lab/releases/08b86ccac4d0`, built with the established
    `strategy-lab-release.sh`.
  - Smoke-tested on loopback port 4392 against a copy of the state: PASS.
  - Switched with `install-service.mjs` + `daemon-reload` + `restart`. The unit file is identical except the release
    path; the state and token come from `~/.config/strategy-lab/env`, unchanged. Up in 2 s, 0 restarts.
  - Live checks:
    - an unauthenticated request gets 401;
    - the authenticated HTTP smoke test passes;
    - the headless browser check passes with no console errors (`evidence/deployment/`).
  - **URL:** `http://100.68.60.114:4317/#/portfolio/n-emergency` (tailnet; `http://apollo:4317/#/portfolio/n-emergency`
    with MagicDNS).
  - **Rollback:** the previous release `15a7b64638df` is kept. Run `node --no-maglev
    ~/.local/share/strategy-lab/releases/15a7b64638df/apps/strategy-lab/scripts/install-service.mjs && systemctl --user
    daemon-reload && systemctl --user restart strategy-lab`.
- **Unrelated services:** none was restarted.

## 6. Operational note

See `OPERATIONAL_NOTE.md`:
- you chose this 9.75 % policy for capital protection;
- the historical evidence is two funded emergency events: one adverse (July 2026) and one favourable (November 2026,
  which motivated the hypothesis);
- virtual activations can prevent profitable entries, and gaps can exceed the threshold;
- the policy is not demonstrated to generalize;
- N/original remains the immutable reference; there is no holdout or prospective proof.
