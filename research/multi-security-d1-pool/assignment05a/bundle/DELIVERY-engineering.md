# MSD1 A05A — engineering handoff delivery record (detached from the ZIP)

This record was written after the ZIP was built, verified and attached. It is not inside the ZIP, and the ZIP does not
reference it, so no checksum is circular. Earlier handoffs are unchanged:
- the blocked handoff `d11e2f7d…`, recorded in `DELIVERY.md`;
- the preparation handoff `5ea4e9a4…`, recorded in `DELIVERY-preparation.md`.

| Item | Value |
|---|---|
| Kind | **partial** (policy §16; brief 2026-12-19 §1). Stopped at **Gate A05A-ENG-READY**: real engineering acceptance (EA) is requested with exact limits and not approved. Next decisions are in `engineering/NEXT.md` |
| Name | `multi-security-d1-pool-a05a-engineering-partial-handoff.zip` (this directory); the first engineering handoff, never overwritten |
| Bytes | 6,652,129 |
| SHA-256 | `d3d915e77d1b18cf10b040ba61eb69d6d2d51183a1049e3a35dfab0eaca65d62` |
| Source commit | `7bb4d6d4b30d2d9482ee33ab09d4e63fde234fd2`, from the campaign's commit stage. Its push stage fast-forwarded `work/msd1-a05a-eng` onto `origin/research/multi-security-d1-pool` without forcing; `git ls-remote` was equal at packaging and after the gate |
| Contents | 3,189 files from the source commit: `assignment05a/` without `bundle/`; the A05A tools and TypeScript; `tools/campaign/`; `tools/storage/`; `package.json`; the study checkpoint and roadmap; SD05 `SD05_FREEZE.json`; SD03 `DOOR_PINS.json`; the GPU acceptance record; the optimization standard and its registry. Added: `SOURCE_CHANGES.tsv` (every changed file since `b05367f0`) and `IDENTITY.txt`, under one top directory with `MANIFEST.tsv` and `SHA256SUMS` (3,191 entries). No market data, secrets or guest content |
| Verification | The verify stage passed 30/30 checks (`engineering/verify/eng-verify.json`). The package stage verified all files on fresh extraction and ran an offline reproduction inside the extraction, with every step identical: `plan.py`, `pilot_spec_v2.py`, the `runner_v2`/`selection`/`measure_b` self-tests, `pins.py check PINS.v2`, `test_pins.py`, `test_measure_b.py`, and the storage helper suites (`eng-package.json`). The tool's own `verify_zip` at the gate verified 3,189 files |
| Campaign | `msd1-a05a-eng-ready-3`: tool `6726b14b…` (installed; the HG-2 tool was not used), pinned manifest `b5090046…`. Stages verify, checksums, commit, push, package, storage (clean, 0 actions) and gate each ran once, without retry. Ledger: 0 requested evaluations and 0 GPU-job seconds, spent and reserved. Record: `eng-ready-3-record/` (`INDEX.tsv`) |
| Earlier campaigns | `msd1-a05a-eng-ready` failed at package attempt 1 (the standard was missing from the package). `msd1-a05a-eng-ready-2` failed at its gate (the handoff file name). Both stay FAILED, are never resumed, and have their storage inventoried. Records: `eng-ready-1-record/` and `eng-ready-2-record/`; incidents: `engineering/evidence/campaign-eng-ready-{1,2}/INCIDENT.md`. Their ZIPs were never delivered and are not committed (hashes `e2104212…` and `8637f1e5…`) |
| Attached in the conversation | 2026-12-19 with SendUserFile, file id `0d0856df-60d8-4f87-bec2-918af84c3c01`. The on-disk SHA-256 recomputed after attachment (13:36:11Z) equals the recorded hash. `campaign.py handoff mark-delivered msd1-a05a-eng-ready-3` ran at 2026-12-19T13:36:15Z |
| Remote verification | The delivery commit (this record, the ZIP and the campaign records) is pushed and verified by `ls-remote`, and recorded in the study checkpoint |
