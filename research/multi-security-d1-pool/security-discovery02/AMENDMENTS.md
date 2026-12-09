# MSD1-SD02 — amendments (append-only)

Every change to the frozen protocol, code, inputs, thresholds, scoring or budget after freeze 1 (and to the data manifest
after freeze 2) is recorded here: ID, UTC time, the change, why, which results existed, and its effect. An analysis
changed after results exist is labelled exploratory; originals are preserved. Criteria are never loosened by amendment
once results they govern exist.


## AM1 — process disclosure: SD01's final-checks evidence file rewritten at the start check, restored (no methodological effect)

- **Time:** 2026-12-09T12:43:14Z (UTC; the incident at 2026-12-09T12:02Z, before freeze 1). **Results existing:** none of SD02.
- At the start checks, `python3 -I -B tools/multi-security-d1-pool/sd01/final_checks.py` (SD01's own verifier) was run to
  verify SD01's handoff; it rewrites `security-discovery01/evidence/final/final-checks.json` as a side effect (new disk
  figure and a CHECKSUMS line). This changed an SD01 evidence file in the working tree. Detected before the freeze-1 commit
  (`git status`), the file was restored with `git checkout` to its committed bytes (sha256 `a182498e…` = HEAD; never
  committed in its rewritten form). The rewritten copy is kept as `evidence/start/sd01-final-checks-rewritten-copy.json`
  and the console output as `evidence/start/sd01-final-checks.txt` (ALL PASS). SD01's sealed records were not touched;
  seal protection reported 0 content differences. Later SD01 verifications use `sha256sum -c` only.
- A second start-check note: the first `verify-acceptance.sh` attempt was given a truncated record pin and failed for that
  reason only (`evidence/start/verify-acceptance-attempt1-truncated-pin.txt`); the rerun with the full pin is VERIFIED.

## AM2 — presentation and exploratory tools written after the freezes (as predeclared in PROTOCOL.md §14)

- **Time:** 2026-12-09T12:43:14Z (UTC). Tools: `tools/multi-security-d1-pool/sd02/charts.py` (written after freeze 2, run after the
  ranking), `report.py` (tables and fragments; written after the full analysis), `exploratory.py` (AM3), and the
  verification/manifest/bundle helpers written at the end. They read frozen outputs and never change a metric, a label,
  a rank, a candidate tier or a rule.

## AM3 — EXPLORATORY: QUAL and MTUM with the vendor-evidenced 2026-11-05 4-for-1 split (frozen results unchanged)

- **Time:** 2026-12-09T12:43:14Z (UTC). **Results existing:** the complete frozen analysis (scores, liquidity, bridge, causality).
- **Observation:** QUAL and MTUM (minute-local) are **QBLOCK → NONCOMPARABLE** in the frozen run because of an
  unexplained −75 % overnight gap on 2026-11-05 (raw ratio 0.250 / 0.245). The split ledger
  `config/market-events/splits.json` was compiled on 2026-10-24/25, before this event; SD02 may not edit it (it is pinned
  by many frozen records). The same day the vendor shows 3-for-1 splits for ITA and SOXX (daily-only names, adjusted by the
  §4.3 vendor method).
- **Evidence (post-ranking acquisition, logged, not part of the frozen manifest):** Alpaca SIP 1Day `adjustment=raw` and
  `adjustment=split` for QUAL and MTUM (`cache/data/v20261209/exploratory/`, hashes in `results/data/acquisition.jsonl`):
  the vendor's split-only adjustment steps by exactly 4 on 2026-11-05 for both.
- **Exploratory re-analysis** (`results/exploratory/am3-qual-mtum.json`): with the split applied causally, no unexplained
  gap remains; would-be consolidated ranks among MAIN: QUAL ≈ 41, MTUM ≈ 30. **Labelled exploratory**; QUAL and MTUM stay
  NONCOMPARABLE with liquidity REVIEW (QBLOCK) in every frozen table and are not proposed. Recommendation (NEXT.md): add the
  split to the ledger through the repository's normal corporate-action procedure before any later use.
