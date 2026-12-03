# AMENDMENTS — D1·GDX emergency principal-loss protection (append-only)

## O1 — 2026-12-03T00:16:47Z — operational: d1gep.slice memory cap 10G/12G → 13G/14G during S4

- **Change.** The runtime properties of the study's own slice `d1gep.slice` were raised from MemoryHigh 10G /
  MemoryMax 12G (PROTOCOL.md §5) to MemoryHigh 13G / MemoryMax 14G (`systemctl --user set-property --runtime`). Per-unit
  caps (3G / 4G), worker count (4), CPU weight 20, IO weight 20 and nice 19 are unchanged.
- **Why.** The four S4 validation units (longer door: 2,723 sessions) use ≈ 2.6–2.7 GB each; the slice sat at its own
  soft limit (10.89 GB > 10.74 GB) with ≈ 437k `memory.high` events and ≈ 34 % "full" memory pressure, so the runners
  stalled in reclaim (≈ 6× slower than S2). CPU pressure was low; the running multi-security study was not affected.
- **Results existing.** S4 had written ≈ 255 of 4,239 rows. Each row is one deterministic evaluation; memory limits do not
  change any result (the engineering gates prove byte-identical reruns), so no row is re-evaluated.
- **Effect.** Throughput only. The host keeps ≈ 25 GB available; the aggregate stays far below the standard's 48G
  ceiling (§6.2, "tuning within it is authorized"). No rule, row, door, ordering or record changes.

## E1 — 2026-12-03T00:31:08Z — erratum: the sealed validation record's `baseline.anchorChecks` net and dd fields read false

- **Defect.** `tools/d1-gdx-emergency-protection/seal-validation.ts` compared `cents(x)` (which returns dollars rounded
  to the cent, `src/d1-gdx-emergency-protection/context.ts`) with `Math.round(anchor × 100)` (integer cents), so the
  checks `net` and `dd` were false although the values agree.
- **Facts (from the same sealed record, unchanged):** `historicalNet` 482,700.73 and `historicalDd` 20,385.99 equal
  the committed anchors ($482,700.73, $20,385.99) to the cent; `lots` 44 (true). Validation P&L $94,669.70.
- **Action.** The sealed record `results/validation/validation-record.json` (sha256 `2f04c697…`) is not rewritten. The
  tool's comparison is corrected (both sides in integer cents) for any future run; this erratum is the disclosure.
  Report-only tooling, outside the evaluation-code digest; no row, rule or result changes.

## O1 (continued) — S5

`tools/d1-gdx-emergency-protection/launch.sh` re-applies the protocol's 10G / 12G slice properties at every launch; after
launching the four S5 units the slice was set back to 13G / 14G immediately (same rationale, same effect: throughput only).
