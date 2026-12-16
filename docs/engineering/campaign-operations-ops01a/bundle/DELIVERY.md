# OPS01A — handoff delivery record

| Field | Value |
|---|---|
| ZIP | `docs/engineering/campaign-operations-ops01a/bundle/campaign-operations-ops01a-handoff.zip` (kind: final) |
| Bytes | 4,042,726 |
| SHA-256 | `947aabc0bed0f0e48827574311b44e61ef66fabaff8a01d3612a815d63112c1e` |
| Built from | commit `39b1345a20d1cdfbd33a168f811fca3778d83df3` on `engineering/campaign-operations-hardening` (`git archive`, never the working tree); base `f6500133` |
| Members | 3,788: the repository paths under `repo/`, `diffs/`, `IDENTITY.json`, `EXCLUSIONS.md`, `MANIFEST.tsv`, `SHA256SUMS` |
| Builder | `bundle/build_handoff_zip.py` (deterministic: sorted names, fixed timestamps) |
| Recorded | 2026-12-16T09:53:37Z |

## Verification (before delivery)

1. **By the builder**, on a fresh extraction into a new temporary directory:
   - ZIP CRC check;
   - every member against `SHA256SUMS`;
   - sizes and hashes against `MANIFEST.tsv`;
   - every `repo/` file byte-identical to its committed blob.
2. **Independently**, on a second fresh extraction:
   - `zipfile.testzip()` → no error;
   - `sha256sum -c SHA256SUMS` → 3,787/3,787 OK;
   - `MANIFEST.tsv` → 3,786 rows (every member except itself and `SHA256SUMS`);
   - the brief inside has sha256 `6c657dc5…` and ends with its §7 stop rule;
   - no `data/` path, no nested ZIP, no credential file;
   - no e-mail address and no private-key or token pattern.

## Conversation delivery (policy 2.0.0 §16)

- **Status: attached in the conversation** (2026-12-16T09:54:05Z).
- The bytes were read from the pushed blob
  (`git show origin/engineering/campaign-operations-hardening:docs/engineering/campaign-operations-ops01a/bundle/campaign-operations-ops01a-handoff.zip`)
  into a fresh file: 4,042,726 bytes, sha256 `947aabc0bed0f0e48827574311b44e61ef66fabaff8a01d3612a815d63112c1e`, equal to
  the recorded hash.
- That exact file was attached as a downloadable file with the conversation's file-delivery tool (delivery id
  `8fb9980a-c9ed-4900-88a4-69caacd94222`). It was re-hashed after sending, with the same SHA-256.
- No campaign was involved, so there is no `handoff-pending.json` to mark.

OPS01's ZIP is untouched on `main`: `docs/engineering/campaign-operations-ops01/bundle/campaign-operations-ops01-handoff.zip`,
1,228,534 bytes, sha256 `53e02ffde88f3aaa0065dfb644fbebad9aca45186f514a1be8b93bbf53c9f142`.
