# MSD1 A05A — preparation handoff delivery record (detached from the ZIP)

This record was written after the ZIP was built, verified and attached. It is not inside the ZIP, and the ZIP does
not reference it, so no checksum is circular. The earlier blocked handoff and its record (`DELIVERY.md`,
`multi-security-d1-pool-a05a-blocked-handoff.zip`, sha256 `d11e2f7d…`) are unchanged.

| Item | Value |
|---|---|
| Kind | **final** for the preparation assignment (policy §16): stopped at **Gate A05A-PREP** for the owner's decisions (`preparation/NEXT.md`) |
| Name | `multi-security-d1-pool-a05a-preparation-handoff.zip` (this directory) |
| Bytes | 5,831,355 |
| SHA-256 | `5ea4e9a4b5c39d8d5c9c3aba75f260c22a1c03d64fed8ce2746f5f7377abfd03` |
| Source commit | `9e098b6e3e099ec41ca3f93251cdf31a65f79230` (the campaign's commit stage; pushed by its push stage; `git ls-remote origin refs/heads/research/multi-security-d1-pool` equal at packaging and after the gate) |
| Contents | 2,885 files from the source commit (`assignment05a/` without `bundle/`, `tools/multi-security-d1-pool/a05a/`, `tools/campaign/`, the study checkpoint and roadmap, SD05 `SD05_FREEZE.json`, SD03 `DOOR_PINS.json`) plus `IDENTITY.txt`, under one top directory with `MANIFEST.tsv` and `SHA256SUMS` (2,887 entries) |
| Verification | the package stage: 2,885 files verified on fresh extraction against `MANIFEST.tsv`; offline reproduction inside the extraction (`plan.py` regenerates `plan.json` and `job-matrix.json` byte for byte; `runner.py self-test` and `selection.py` exit 0) — `prep-package.json` |
| Campaign | `msd1-a05a-prep` (tool `6726b14b…`, manifest file sha256 `b28a01cf…`, stored normalized manifest `c6f30d34…`): verify (24 checks PASS), checksums, commit, push, package, storage (clean, 0 actions), gate — each stage one attempt, no retry; ledger 0 requested evaluations / 0 GPU-job seconds spent and reserved; record copied to `prep-campaign-record/` (`INDEX.tsv`) |
| Attached in the conversation | 2026-12-18 with SendUserFile, file id `93b58809-c56c-4d54-a581-7124c3e336c2`; the on-disk SHA-256 recomputed after attachment equals the recorded hash; `campaign.py handoff mark-delivered msd1-a05a-prep` at 2026-12-18T19:10:56Z |
| Remote verification | the delivery commit (this record, the ZIP, the campaign record) is pushed and verified by `ls-remote`; recorded in the study checkpoint |
