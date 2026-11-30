# RESEARCH_RECOVERY — D1 downside protection, Assignment 1

**Updated:** 2026-11-30T22:08:55Z (UTC) · **Status:** INCOMPLETE — S0–S5 complete (protocol FROZEN, committed); S6 screening next.

| Item | Value |
|---|---|
| Brief | `research/d1-downside-protection/brief/BRIEF.md` sha256 `795302a59d201a2ca365501b96a6afe620f07ba5c774cab2581c359529766943` (verbatim copy of the user's assignment file, 183 lines, read in full) |
| Branch | `research/d1-downside-protection` from `main` `ef0014bc` (main checkout, no extra worktree) |
| Standard | 5.0.0, sha256 `68487de7b67cd9ccbf70478f51d12f5ef19287d6fa34a737c69f4b49b277eeaf` (read in full 2026-11-30T21:41:03Z) |
| Protocol | `research/d1-downside-protection/PROTOCOL.md` sha256 `0829798709abee299b794e8e3107ce6620a420810b2c81a77a9ed4c4e1e4a4f9` (FROZEN; freeze record results/protocol-freeze.json, design `11144224062506654e56a0f08c89510090888b1c703689386398ac8613331ac7`, 7,125 configurations, code digest `51e7205fb651ee1d6a04ae7690b54e92a63a799403c292bd6da23cde2b1fc14f`); AMENDMENTS.md: none |
| Running processes | none |
| Next command | write and run the baseline reproduction tool (D24 replay of N/original and New L0) |

## Environment
- Working directory: repository root `/home/chad/projects/margin-trading`; Node 24.21.0 (`.node-version`); every evaluating process runs `node --no-maglev`.
- Untracked, NOT this task's: `research/msft-d1-growth/` (another study's cache), `research/qqq-multi-hour-feasibility/` (ignored files of the completed QQQ branch). Never stage them.
- GPU: RTX 5090 idle at start (1.2 GB used by the desktop). Strategy Lab service runs from its release checkout (untouched).
- Acceptance record on `main`: Phase 9 `9ebb33ce…` ACCEPTED (binary gb9 `36dcc251…`).

## Stage table
| Stage | Status | Notes |
|---|---|---|
| S0 setup (branch, brief, checkpoint, .gitignore) | complete | 2026-11-30T21:41:03Z |
| S1 baseline reproduction (D24) + data identities + sealed-artifact integrity | complete (2026-11-30T21:47:34Z) | `GPU_POLICY_PURPOSE=cpu-reference node --no-maglev --experimental-transform-types src/d1-downside-protection/baseline.ts` (≈6 s; refuses a rerun once sealed). N/original $388,031.02 / DD $19,459.83 / 32 lots; New L0 $382,721.46 / $19,459.83 / 34 lots = sealed D24 targets to the cent; reconcile 453,480 / 458,837 marks. S1b `src/d1-downside-protection/provenance.ts` (record hashes only, no door). Seals: results/seals.jsonl (baseline.json c99d319b…, lots-N-original.csv f42f0f5d…, lots-New-L0.csv 11cc8f96…, provenance.json). |
| S2 MAE / risk diagnostics (development only) | complete | `src/d1-downside-protection/paths.ts` → results/diagnostics/paths.json (sealed); tables `python3 -I tools/d1-downside-protection/s2_tables.py` → reports/tables/s2-paths.md |
| S3 endorsed-candidate catalog + pruning inventory | in progress | three surveys complete, persisted in reports/notes/survey-*.md (to be verified against configs) |
| S4 mechanism spec + CPU implementation (RC 3) + tests | complete (CPU) | src/d1-risk-controls-rc3/ (config, book, run); 35 tests pass (`node --no-maglev --experimental-transform-types --test src/d1-risk-controls-rc3/tests/*.test.ts`); MECHANISM_SPEC.md |
| S5 screening protocol freeze | complete (2026-11-30T22:08:55Z) | PROTOCOL.md + STANDARD_ADOPTION.json (preflight PASS, scope diagnostic) + results/protocol-freeze.json (sealed) |
| S6 development screening (CPU diagnostic) | not started | `tools/d1-downside-protection/launch.sh d1dp-s6 <abs log> -- /home/chad/.local/share/fnm/node-versions/v24.21.0/installation/bin/node --no-maglev --experimental-transform-types --disable-warning=ExperimentalWarning src/d1-downside-protection/screen.ts --workers 12` with GPU_POLICY_PURPOSE=diagnostic; resumable (rerun the same command); refuses after cache/screening/complete.json |
| S7 CUDA port + parity (dev binary, parity-test) | not started | |
| S8 throughput measurement | not started | |
| S9 optimization protocol + execution plan | not started | |
| S10 reports, final checkpoint, commit, push | not started | |

## Guards
- Do not open validation (2025-01-02 → 2026-10-30) or post-validation data for any new outcome. Development door = D24 only.
- Do not modify main, sealed artifacts, production/endorsed phenotypes, Growth search spaces. Do not start any genetic search, official GPU optimization, acceptance campaign or risk-envelope pilot.

## Disclosures
- Prior exposure: the user inspected the November 2026 GDX loss (lot 45, D1:GDX 2026-11-12 → 2026-11-20, −$16,225.15, MAE −16.23%, reported), and 2025–2026 has been examined by many studies. Not used for any design choice here.
- 2026-11-30T21:56:09Z: ENGINEERING SMOKE-TEST EXPOSURE (to disclose in SCREENING_RESULTS.md and the protocol): before the screening
  protocol was frozen, an engineering smoke test of the RC 3 runner on D24 printed two variant outcomes — N/original with
  D1·GDX decline exit L 5.0% / Q 5.0% / k 2 / clamp / next-session ($332,001.48, DD $25,392.28, 33 lots) and with D1·GDX
  re-entry 'adaptive' S 2.0% / deeper 3.0% / rebound 3.0% + D1·VGT early stop 5.0% / 3 sessions / entry-day ($375,839.94,
  DD $19,308.32, 32 lots). Both points were chosen before any result as mid-range engineering inputs; the screening grids
  are derived from the S2 baseline path statistics (drafted before the smoke test) and include these points without
  emphasis. All later engineering checks assert invariants only and do not print performance.
