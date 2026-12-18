# MSD1 A05A preparation and shared-host pilot: BLOCKED at Gate SD05

**Decision: stopped at Gate SD05. Nothing in A05A was prepared, built, measured or spent.** Recorded 2026-12-18T16:49:15Z.

The brief (`brief/BRIEF.md`, sha256 `c5134c79…`, an "owner review draft" of 18 December 2026, read in full through its
end marker) makes Gate SD05 the first step (§1.2). It lists four decisions as "proposed decisions awaiting
confirmation where unresolved". It also forbids inferring approval from a file, an earlier phase, an automated
success or the draft itself (§1.1). No later owner decision on any of the four exists in the repository, on the
remote, in the campaign records or in the uploaded briefs. Under §1.2 the assignment therefore stops here and
returns the decision list and the existing evidence.

## Owner decisions needed (all four unresolved)

| ID | Decision | Requested in | Status |
|---|---|---|---|
| SD05-G1 | Accept the exact frozen 60 as conditional research membership, unchanged | SD05 `NEXT.md` §1.1; draft §1.2 | unresolved |
| SD05-G2 | Fix RF1 inside A05A preparation, with its own narrow test and acceptance record | SD05 `NEXT.md` §1.2; draft §1.2, §4 | unresolved |
| SD05-G3 | Authorize the A05A preparation scope, and say whether a bounded pilot is also authorized (with frozen evaluation and GPU-second allowances) | SD05 `NEXT.md` §1.3; draft §1.2–§1.4 | unresolved; no pilot allowance exists |
| SD05-G4 | Keep strict three-cap chronology; continuous risk verified and reported as supplementary; stronger rules a separate decision | SD05 `NEXT.md` §1.4; draft §1.2 | unresolved |

Settled earlier, and **not** equivalent to SD05 acceptance:

- the conditional acceptance of OPS01B;
- the authorization to execute SD05;
- the A05A direction at Gate D3;
- the delivered SD05 ZIP.

## What was checked (read-only; all PASS)

- **SD05 evidence is intact.**
  - Commits `abe4c5e0`, `be7aa9ec` and `9dd7b473` are on this branch, and the branch equals its remote.
  - The SD05 ZIP is `c0f25469…` (8,639,644 B). On fresh extraction all 4,657 `SHA256SUMS` rows pass.
  - Freeze file `cba0f002…`. Its canonical content hash `ea06a208…` was recomputed and matches.
  - The 60 are verified: distinct, sizes 11/12/11/9/17, slots B 40 / G1–G5 5/5/3/4/3, the 11 names in canonical order, no COPX.
  - The nine pinned SD04 inputs match their pins and SD04's `CHECKSUMS.sha256`. All 988 C24 round records are present and pinned.
  - The checksum files pass: SD05 4,625, SD04 5,616 and the study's 1,253 rows. Seals: 1,673 protected, 0 differ.
- **Packaging versus final state.** The `RESEARCH_RECOVERY.md` inside the SD05 ZIP is the pre-delivery snapshot ("IN PROGRESS", campaign RUNNING, 01:18:22Z). The final state is the later checkpoint at `9dd7b473`: COMPLETE, campaign `complete`, ledger caps 0/0 with nothing spent or open, handoff `attached`.
  - This is a known packaging-time snapshot, not a scientific or integrity failure. SD05 must not be restarted from it.
- **F1–F3 / R1–R7 implementation recovered.** The diff `b0129ece..11bfd5f3` (`evidence/sd05-f1f3-r1r7.patch`, 204,272 B) is byte-identical to the `main` integration `aad74708` diff.
  - `11bfd5f3` and `aad74708` have the same tree, and `tools/campaign/` on this branch equals it.
  - The tool digest is `ad6d5ffc…`, the same as the deployed watchdog snapshot.
- **RF1 is still open:** `supervisor.py:866` `RuntimeMaxSec = max(1, guard)` on both this branch and `main`.
- **Conflict C1.** `main` (`5e13b610`) now has optimization standard **6.0.0** (`ff6b9022…`) and campaign policy **2.2.0** (tool `73927f42…`, not deployed), both from Storage Maintenance 02. The study branch still has the SD05 pins 5.0.0 / 2.1.1.
  - Preparation must adopt the stricter current versions, or amend explicitly to retain 5.0.0.
- **Nothing running.** No live, interrupted or queued MSD1 work: campaigns `msd1-sd05` and `sm02-cleanup` are both complete, and no `mtc*` service is active.
  - The Multica VM was **not** inspected or touched. No host baseline was taken, since that is preparation work.

## Spend

0 requested evaluations, 0 GPU-job seconds, 0 market-data reads, no campaign, no unit.

The A05A ceilings (50,000,000 / 144,000 s) are untouched.

## Next

The owner answers SD05-G1 to G4 (`NEXT.md` gives the exact text needed). Only then can preparation begin.

There is no A05A execution authority, and nothing is queued or scheduled.
