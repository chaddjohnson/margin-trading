# MSD1-A04B — amendments (append-only)

Each entry: ID, UTC time, the change, why, which results existed, its effect. Criteria are never loosened once results
they govern exist; a scenario is never revised because it produced an unattractive result. A change of the A04B code
after the freeze is a sealed code amendment (`results/amendments/AM<n>.json` with the amended code digest).

## AM1 — 2026-12-06T23:36:26Z — sealed code amendment: the funded-entry audit's uncapped comparator (operational defect)

- **Change:** `src/multi-security-d1-pool-a04b/main.ts audit`: the uncapped comparator of a capped subject is now the
  subject's own starting row's OFF arm (A04's population, `armsOf(row)[0]`, checked to be the OFF configuration), instead of
  an OFF reference subject of the same row. Nothing else changes (no scenario, subject, metric, criterion or other stage).
- **Why:** the first chain run's audit stage (`evidence/runlogs/chain-attempt1.log.txt`, 2026-12-06T23:31:47Z →
  23:35:36Z) stopped with `TypeError: Cannot read properties of null (reading 'has')` at the first capped subject whose row
  has no OFF reference subject (the G6/G7 capped references, e.g. `GDX+VGT|primary@single:D1:VGT:15`). The protocol (§8)
  defines the origin label against the row's uncapped configuration; the code required that configuration to be a reference
  subject, which the manifest does not guarantee.
- **Results that existed:** main (100 subjects), stress (9), fold (72) and liquidity (7) — sealed, unaffected (the audit
  code is not used by them; their records are kept as they are). The audit sealed nothing (it seals once, at its end).
- **Effect:** the audit stage is rerun from the start under the amended code digest (`results/amendments/AM1.json`). The
  failed attempt and its log are preserved.
