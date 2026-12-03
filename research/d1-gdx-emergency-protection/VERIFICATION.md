# Verification

All evaluations are non-official CPU diagnostics (purpose `diagnostic`, `node --no-maglev`, the purpose gate
`src/gpu-backend/legacyRunner.ts`). Nothing was run on the GPU, and nothing here is official optimization evidence.

## 1. Engineering gates (sealed before S2)

`results/engineering/gates.json` sha256 `d288ebe523083f135566450d54797b5de407fedfc7a14f3db2ab06ac6f824b67`. Evaluation-code
digest `f84d59f78046d91fdfd20d09231da0dbe8809ebc6667b4dbe707984ee1cd5783` (every file of `src/d1-gdx-emergency-protection/`
and the row runners `tools/d1-gdx-emergency-protection/{common,grid}.ts`, `sandbox.sh`, `launch.sh`). It was checked
unchanged at every stage: each row record carries the digest, and the freeze, validation and final tools refuse a
mismatch.

| Gate | Evidence | Result |
|---|---|---|
| G1 | policy OFF via the study runner vs RC 2 `runWithControls2` on DEV: books, pool result, record, ledger | deep-equal |
| G1 | development anchors | $388,031.02 / $19,459.83 / 32 lots / $8,092.81 — exact |
| G1 | risk-metrics `reconcile` (raw-bar remarking) | 453,480 marks, 0 unmatched |
| G2 | unreachable threshold (9,999 bps) = BASE | identical |
| G3 | 15 sample rows run twice | byte-identical |
| G4 | DEV vs a development prefix through 2023-12-29 (BASE + 15 rows) | identical decisions, exits, lots, restriction events, daily marks |
| G5 | independent marks / MAE (15 rows) | 0 unmatched; Σ lots = net; window identities |
| G6 | grid | 4,239 rows; unique logical and effective identities |

## 2. Unit tests (`src/d1-gdx-emergency-protection/tests/`, 23/23)

They cover:
- disabled = RC 2 on 27 synthetic paths × 5 control sets × 4 frictions (540 comparisons);
- neutrality;
- the liquidation level: the largest double with the inclusive integer trigger, verified at the level and one ulp above
  for 13 quarter-point thresholds × 5 ages, with an independent reconstruction of costs, interest and the $100,000
  denominator, loss from entry not from peak, interest raising the level, and exact quarter-point representation;
- low / gap / entry-session fills, with pre-fill lows ignored and the fill-minute low counted only after an
  opening-print fill;
- the horizon at age H and H + 1, and the adaptive latch (13 → 28 days);
- maximum hold versus emergency (an earlier minute wins; a tie goes to the hold);
- labelling ties (a gap through both levels keeps the incumbent protective-stop label and arms nothing);
- stability counting with an equal retest and exit-session exclusion; recovery inclusivity (R = 2.5 % exactly);
  AND / OR at one close; no expiry and the open-at-end record;
- refusals while restricted, release without an entry, repeated episodes, the decline gate kept;
- causality on truncated histories; determinism;
- pool-level book independence; funded / unfunded counts; matching and harm identities;
- door guards (VAL / FINAL refused before any read; an end after 2024-12-31 refused before any byte is read); bounded
  parsing of a pinned prefix; tamper detection.

## 3. Existing suites run in this worktree (scoped; the running study is not disturbed)

| Suite | Result |
|---|---|
| `src/d1-risk-controls/tests` (RC 1) | 81 / 81 |
| `src/d1-risk-controls-rc2/tests` (RC 2) | 35 / 35 |
| `src/vg-l0-risk-metrics/tests` metrics + stops (synthetic) | 21 / 21 |
| `src/gpu-backend/tests/policy.test.ts` (merge gate: the Phase 9 acceptance record still matches this tree; entrypoint audit; purposes) | 11 / 11 |
| `src/research-standard/tests` (incl. the repository-wide preflight over every present study) | 35 / 35 |
| `tsc --noEmit` over the new code and its import closure (286 files) | 0 errors |

**Not run: the full `npm test`.** In this sparse, data-less worktree, many inherited suites read other studies'
archives and canonical data (including post-cutoff data). The full suite would also compete for CPU with the running
multi-security study. The GPU acceptance record was not re-run on the GPU (no campaign); the merge-gate policy test
verifies its pins against this tree. No existing file was modified: `git diff --stat ef0014bc HEAD -- src config
package.json` lists only new files under `src/d1-gdx-emergency-protection/`.

## 4. Stage reconciliations

- **S4:** each row's development prefix inside the continuous VAL run (equity and DD at 2024-12-31, every lot closed by
  then, the boundary lot's mark) equals its frozen S2 record for 4,239 / 4,239 rows. N/original through 2026-10-30:
  $482,700.73 / $20,385.99 / 44 lots, equal to the committed reference (erratum E1 explains the record's false anchor
  flags).
- **S5:** each row's FINAL run reproduces its frozen development prefix and its sealed validation prefix (through
  2026-10-30) for **4,239 / 4,239** rows (`results/final/MANIFEST.json` `b348bd15…`). N/original through 2026-12-01:
  $477,002.83 / $25,794.56 / 46 lots, equal to the committed reference; lot 45 identified by instant and book and equal
  to the committed figures (entry $82.94, exit $69.75254, −$16,225.15).

## 5. Data access

`results/doors.jsonl` lists every door opening with its pins:
- DEV (S1 checks, S2, the stresses) — canonical files, formal `development` access, pinned to the D24 prefix hashes;
- VAL (S4 only, after the authorization commit) — the verified prefix through 2026-10-30;
- FINAL (S5 only, after the validation and vintage commits) — the pinned vintage through 2026-12-01.

All data reads happened inside the bwrap sandbox, with the canonical directories and the live checkout mounted
read-only. Write attempts were verified to fail with EROFS. No data file was copied, refreshed or appended.
