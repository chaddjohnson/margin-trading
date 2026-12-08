# MSD1-SD01 — amendments (append-only)

Every change to the frozen protocol, code, inputs, thresholds, scoring or budget after the freeze is recorded here: ID, UTC
time, the change, why, which results existed, and its effect. An analysis changed after results exist is labelled
exploratory; originals are preserved. Criteria are never loosened by amendment once results they govern exist.


## AM1 — disclosure: events on the first eligible session; an exploratory sensitivity (no change to the frozen method)

- **Time:** 2026-12-08T21:53:03Z (UTC). **Results existing:** the complete frozen analysis (pilot, extraction, all five configurations,
  scores, rankings, checks).
- **Observation:** the frozen detector (PROTOCOL.md §3) is armed from the first eligible session i = L (2016-03-31 at
  L = 60). When that close is already below a threshold relative to the fully warmed 60-session high, an event is counted
  there although the decline began during the warmup (DE 2016-03-31: −10.2 % from its 60-session high). The protocol did
  not state the initial arming state explicitly; the code arms at L, which the protocol's warmup rule permits.
- **Decision:** the frozen rule and every frozen result are kept unchanged. A **descriptive, exploratory** sensitivity that
  removes events triggered on the first eligible session is reported apart (`results/analysis/am1-first-session.json`,
  RANKINGS.md §12): 16 of 67 securities are affected (DBC, DE, DIS, EDV, EWJ, GDX, GLD, IAU, IBB, KBE, KRE, SLV, TSLA, XBI,
  XLF, XLV); the largest rank change is 20 places (EWJ 37 → 57); IBB moves 2 → 16 and XBI 17 → 29; 18 of the top 20
  names are shared. It is never used to re-rank, select or relabel.
- **Effect:** none on the frozen ranking, labels or candidate list; the owner may decide whether SD02 should require an
  initial crossing (a proposed rule for a future protocol, NEXT.md).

## AM2 — presentation tools written after the freeze (as predeclared in PROTOCOL.md §9) and their corrections

- **Time:** 2026-12-08T21:53:03Z (UTC). Tools: `tools/multi-security-d1-pool/sd01/report.py`, `charts.py`, `manifest.py`,
  `final_checks.py`, `bundle.sh`. They read the frozen outputs; none changes a metric, label, rank or rule.
- **Correction before use (report.py):** the first draft keyed the inventory by symbol with Stooq DUPLICATE rows
  overwriting the canonical ANALYZE rows (names blank for MSFT, QQQ, VGT, …) and the exploratory AM1 sensitivity therefore
  ran over a smaller set; fixed (ANALYZE rows win; the AM1 sensitivity asserts 67 symbols) and regenerated before any
  document used it. A display fix wrote negative dollars as "−$x" instead of "$-x".
- **Chart rendering check:** three charts were rendered once with headless Chrome into the session scratchpad (not part of
  the deliverables) to check layout (brief §5 item 4; dataviz procedure).

## AM3 — process disclosures (no methodological effect)

- The freeze commit `7fb78ee0` accidentally included three Python bytecode files (`__pycache__/*.pyc`); they were removed
  and ignored in `c9975a13`. The freeze record's file and code hashes do not cover them and are unchanged.
- Storage plan attempt 1 was REFUSED because the determinism scratch was placed on the RAM-backed `/tmp` (no 100 GiB
  reserve possible there); the scratch was moved onto `/` (git-ignored study cache) and attempt 2 passed before the freeze
  (`evidence/start/storage-plan-attempt-1.txt`, `storage/plan.json`). No reserve was changed.
- The MININSUF rule (fewer than 10 entry windows → liquidity REVIEW) applies, as frozen, to seven very liquid bond ETFs
  (AGG, EMB, HYG, IEF, LQD, SHY, TIP) that have too few pullback events for the minute check; this is reported, not
  amended (they rank 61–67 on price evidence).
