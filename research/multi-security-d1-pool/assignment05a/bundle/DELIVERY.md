# MSD1 A05A — blocked handoff delivery record (detached from the ZIP)

This record was written after the ZIP was built and attached. It is not inside the ZIP, and the ZIP does not
reference it, so no checksum is circular.

| Item | Value |
|---|---|
| Kind | **blocked** (policy §16.2): stopped at Gate SD05 for owner decisions SD05-G1 to G4 |
| Name | `multi-security-d1-pool-a05a-blocked-handoff.zip` (this directory); first blocked handoff of A05A, never overwritten |
| Bytes | 250,086 |
| SHA-256 | `d11e2f7d989fa60496b77bb6dcf148922b6114c1b1182c19c54b318d29cddd3a` |
| Source commit | `3ec731c37b27aae0701d0132436bd73f3ae5747d` (pushed; `git ls-remote origin refs/heads/research/multi-security-d1-pool` equal, 2026-12-18) |
| Contents | 21 files from the source commit plus `IDENTITY.txt`, under one top directory with `MANIFEST.tsv` and `SHA256SUMS`. The files are `assignment05a/` (brief, `SUMMARY.md`, `REPORT.md`, `VERIFY.md`, `NEXT.md`, `DECISIONS.json`, `CHECKSUMS.sha256`, evidence), both roadmaps, the study checkpoint, SD05 `NEXT.md`/`SUMMARY.md`/`REPORT.md`/`bundle/DELIVERY.md` and `SD05_FREEZE.json`/`.csv` |
| Verification | `tools/campaign` `verify_zip`: True, "21 file(s) verified on fresh extraction against SHA256SUMS and MANIFEST.tsv", 23 entries. An independent scratch extraction gave `sha256sum -c` 21/21 OK, no absolute or `..` member |
| Attached in the conversation | 2026-12-18 (~16:52Z) with SendUserFile, file id `e10da492-307b-4488-bc6b-ccb2f416a3d5`; the on-disk SHA-256 recomputed after attachment (16:52:30Z) equals the recorded hash |
| Campaign registration | not applicable. No campaign was run, because the stage was short interactive read-only work, so `campaign.py handoff register/mark-delivered` has no campaign to record against. This file and the checkpoint are the delivery record |
| Remote verification | the delivery commit's push is verified by `ls-remote` and recorded in the study checkpoint |
