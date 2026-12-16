# OPS01 handoff ZIP — delivery record

| Field | Value |
|---|---|
| File | `docs/engineering/campaign-operations-ops01/bundle/campaign-operations-ops01-handoff.zip` |
| Bytes | 1,228,534 |
| sha256 | `53e02ffde88f3aaa0065dfb644fbebad9aca45186f514a1be8b93bbf53c9f142` |
| Built from | commit `b7b4fb13dbfbcc456039b0660d0546bf7d65802e` on `engineering/campaign-operations`; pushed, and `git ls-remote` was equal before the build |
| Base for the diffs | `256b8d3f731873dd5d38ddc6e7bfbc94a0306326` (`main` before OPS01) |
| Built | 2026-12-15T17:33:03Z, by `bundle/build_handoff_zip.py`, from `git archive` of the commit (never the working tree) |
| Entries | 803: 802 listed in `SHA256SUMS`, plus `SHA256SUMS` itself |

**Contents:**
- `IDENTITY.json`, `EXCLUSIONS.md`, `SHA256SUMS`;
- `repo/`, holding the committed bytes of:
  - `docs/engineering/campaign-operations-ops01/`: reports, brief, plan, checkpoint, full acceptance evidence, archived
    non-official runs, the ZIP builder;
  - `docs/research/CAMPAIGN_OPERATIONS.md`;
  - `tools/campaign/`;
  - `tools/storage/storage_preflight.py`;
- `diffs/edited-docs.diff`: the changes to the nine existing documents (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`,
  `README.md`, the recovery guide, the GPU and storage guides, the study template, `ROADMAP.md`);
- `diffs/branch-diffstat.txt`.

**Excluded** (listed in `EXCLUSIONS.md`): market data (none was used); owner configuration and the installed unit files
outside the repository; live campaign state and fixture data; this record and the ZIP itself.

## Verification (independent, 2026-12-15)

1. **Builder self-check.** The builder extracted the ZIP into a new temporary directory and checked:
   - the CRC of every entry;
   - that the file set equals `SHA256SUMS`;
   - the sha256 of every file;
   - every `repo/` file byte for byte against the committed blob (`git show b7b4fb13:<path>`).

   All passed.
2. **Second extraction with a different tool.** System `unzip` into another new directory, then
   `sha256sum -c SHA256SUMS`: **802/802 OK**. `IDENTITY.json` names commit `b7b4fb13…`, base `256b8d3f…` and Gate OPS01.
3. **Content scan of that extraction.** No token, key or credential patterns were found, and no OHLC price rows.
4. Both temporary extraction directories were removed.

The record and the ZIP are committed together in the delivery commit that follows `b7b4fb13`; `WORK_RECOVERY.md` and
the final report give its ref.
