# MSD1 A05A — offline engineering continuation handoff delivery record (detached from the ZIP)

This record was written after the ZIP was built, verified and attached. It is not inside the ZIP, and the ZIP does not reference it, so no checksum is circular.

Earlier handoffs are unchanged:
- blocked `d11e2f7d…` (`DELIVERY.md`);
- preparation `5ea4e9a4…` (`DELIVERY-preparation.md`);
- engineering `d3d915e7…` (`DELIVERY-engineering.md`).

| Item | Value |
|---|---|
| Kind | **partial** (policy §16; brief 2026-12-20 §6). Stopped at **Gate A05A-ENG-READY-2**, final status **WAIT FOR PLATFORM EVALUATION**. EA, G3b, the full campaign, A05B onward and validation are not authorized; none is queued, reserved or scheduled. Next decisions: `engineering2/NEXT.md` |
| Name | `multi-security-d1-pool-a05a-engineering-partial-handoff-2.zip` (this directory); a new name, nothing overwritten |
| Bytes | 19,514,647 |
| SHA-256 | `2e3186f88060242b92496e3434cd486e63c34ff3f9f406abc9b9f700b1016d09` |
| Source commit | `8e8af49e486ea20faf183a2a302f0008aaf5c670`, from the campaign's commit stage. The push stage fast-forwarded `work/msd1-a05a-eng2` onto `origin/research/multi-security-d1-pool` (`a6ec9dd6c..8e8af49e4`, not forced). `git ls-remote` matched at packaging and after the gate |
| Contents | 6,258 files from the source commit plus `IDENTITY.txt` and `SOURCE_CHANGES.tsv`, under one top directory with `MANIFEST.tsv` and `SHA256SUMS` (6,262 entries). Included: `assignment05a/` without `bundle/`, `src/`, the A05A and SD04 tools, `tools/campaign`, `tools/storage`, `tools/gpu-backend`, `config/` (without `config/market-events/`), the policy documents, the roadmaps and the checkpoint, the sealed SD03/SD04/SD05 selection and freeze records that the tests verify, and the GPU acceptance record. Sealed files keep mode 0444. There is no market data, secret or guest content |
| Verification | Verify stage: 38/38 (`engineering2/verify/eng2-verify.json`). Package stage: all 6,260 files verified on a fresh extraction, and the offline reproduction inside the extraction passed every step (`eng2-package.json`). Steps: plan, pilot v3, EA v2 and MATRIX.json regenerations; recursive pins; self-tests; A05A Python 112, with the one environment-only refusal accepted exactly; campaign 264; storage 40; A05A TypeScript 50; review-1 regressions 39/39. The gate's own `verify_zip` passed. 19 deliverables were verified at the gate |
| Campaign | `msd1-a05a-eng-ready2-h1`. Installed tool `6726b14b…`; the candidate tool was not used or installed. Pinned manifest `9b160a47…`. Stages verify, checksums, commit, push, package, storage (clean, 0 actions) and gate each ran once, with no retry (01:55:15–02:03:48Z). Ledger: 0 requested evaluations and 0 GPU-job seconds, spent and reserved. Record: `eng2-ready2-h1-record/` (`INDEX.tsv`) |
| Attached in the conversation | 2026-12-21 with SendUserFile, file id `e01f8521-2d0a-4267-bf02-c4340c1bd42c`, from `.cache/handoff/` of the main checkout. The SHA-256 recomputed after attachment equals the recorded hash. `campaign.py handoff mark-delivered msd1-a05a-eng-ready2-h1` ran at 2026-12-21T02:05:26.747Z |
| Remote verification | The delivery commit (this record, the ZIP and the campaign record) is pushed and verified by `ls-remote`; the result is recorded in the study checkpoint |
