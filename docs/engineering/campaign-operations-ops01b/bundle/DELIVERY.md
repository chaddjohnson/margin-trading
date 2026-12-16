# OPS01B — handoff delivery record

| Field | Value |
|---|---|
| File | `docs/engineering/campaign-operations-ops01b/bundle/campaign-operations-ops01b-handoff.zip` (kind: final) |
| Bytes | 2,983,826 |
| SHA-256 | `f6e60432c274ff6a13db6a9c8ca54ac182dd1ac339fcb325e3d272baf66157c7` |
| Built from | commit `bcdbd1ae16708cf7a33c9bf10cfcf8f8025434d0` (branch `engineering/campaign-operations-ops01b`), base `12cc9711`, by `bundle/build_handoff.py` (deterministic: a second build from the same commit gave the same SHA-256) |
| Members | 2,610 (2,608 files listed in `SHA256SUMS` and `MANIFEST.tsv`, plus those two) |
| Verified | 2026-12-16T18:31:34Z: CRC of every member OK; the candidate's `verify_zip`: "2608 file(s) verified on fresh extraction against SHA256SUMS and MANIFEST.tsv"; a separate fresh extraction: `sha256sum -c SHA256SUMS` 2,608/2,608 OK, every `MANIFEST.tsv` size and hash equal, no unlisted file; tool digest of the extracted `repo/tools/campaign` = `e566dae3…`; the offline suite from the extraction: 115 tests OK; no secret, personal address or market data found |
| Status | **attached in the conversation** (2026-12-16T18:31:58Z) |

Delivery history (append-only):

- 2026-12-16T18:31:34Z: built and verified; committed to the task branch; pending attachment in the Claude conversation (policy §16).
- 2026-12-16T18:31:58Z: **attached in the Claude conversation** as a directly downloadable file (SendUserFile, display
  "attach", from the git-ignored project path `.cache/handoff/campaign-operations-ops01b-handoff.zip`; the tool reported
  "1 file delivered to user"). SHA-256 of the attached file confirmed after attachment: `f6e60432…57c7`, 2,983,826
  bytes. The pushed blob on `origin/engineering/campaign-operations-ops01b` is byte-identical (verified with `cmp`).
  Limitation: the bytes as received on the owner's side are not observable from here; the owner can confirm them with
  `sha256sum` (expected `f6e60432c274ff6a13db6a9c8ca54ac182dd1ac339fcb325e3d272baf66157c7`). OPS01B ran no campaign, so
  there is no `campaign.py handoff mark-delivered` record; this file is the delivery record.
- 2026-12-16T18:32:15Z: this record updated and pushed.
- 2026-12-16T20:17:07Z: at the owner's request ("Make the zip file downloadable here") the same file was **sent again** with
  SendUserFile from `.cache/handoff/campaign-operations-ops01b-handoff.zip`, this time with the default display (the
  first send used display "attach"); the tool reported "1 file delivered to user". SHA-256 confirmed after the re-send:
  `f6e60432c274ff6a13db6a9c8ca54ac182dd1ac339fcb325e3d272baf66157c7`, 2,983,826 bytes (unchanged).
