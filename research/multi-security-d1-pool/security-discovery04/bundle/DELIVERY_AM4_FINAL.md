# SD04 AM4 — completed handoff, delivery record

| Item | Value |
|---|---|
| Handoff ZIP | `research/multi-security-d1-pool/security-discovery04/bundle/multi-security-d1-pool-sd04-am4-handoff.zip` |
| Size | 26,492,072 bytes (84,684,926 uncompressed, 4,356 entries) |
| SHA-256 | `f15ad520a792e70a256c56da29b0279f1a727c0a777f7a4fe811147516777fe6` |
| Built | 2026-12-14T16:43:41Z from commit `61f0463c2cda3ddb9be9553bb2ce6ed1767b4988` (`tools/multi-security-d1-pool/sd04/bundle_sd04_final.sh`); `IDENTITY.txt` records the remote branch at that commit |
| Status | **SD04 COMPLETE**: the full O1 / Plan A campaign C19 → C21 → C23 → C24, stopped at Gate D3 |

**Content.** 4,297 files: the top-level `CHECKSUMS.sha256` and the 4,292 files it lists. The four inner manifests
named `CHECKSUMS.sha256` (study root, `stop-original/`, `continuation-o1/`, `continuation-am4/`) are not listed there,
because the build script skips that file name. Each was verified byte-equal to its version at the commit
(`a61ec0df…`, `1ddbfcb6…`, `f2c161e8…`, `24203bf1…`). The ZIP holds:

- `IDENTITY.txt`, `EXCLUSIONS.txt` and `SEALED_POINTERS.txt`;
- the study directory at the commit;
- `src/multi-security-d1-pool-sd04/` and `tools/multi-security-d1-pool/sd04/`;
- the study `ROADMAP.md` and `RESEARCH_RECOVERY.md`;
- the 4,006 SD04 GPU attestations.

**Verification.**

- The build script verified the top-level `CHECKSUMS.sha256` on two fresh extractions.
- A third extraction in scratch passed, and a fourth, from the copy in `bundle/`, passed.
- `unzip -t` reports no errors.
- The script's sealed-pointer check passed: 0 mismatches.

**Sealed pointers.** 5,393 committed files are not copied into the ZIP but listed in `SEALED_POINTERS.txt` (path, bytes,
sha256):

- the per-door round records `results/<C>/<A|B|C>/*.json.gz`;
- the 12 round job-record tarballs and their `.sha256` sidecars;
- the per-door fold replay details `results/replay/<C>/`.

5,369 of them have a seal row, and each matches it. The 24 without a seal row are the 12 tarballs and their 12 sidecars.
Recover any of them with `git show 61f0463c:<path>`.

**Inner manifests in the extraction.**

- **The study `CHECKSUMS.sha256`** (5,616 committed study files): the 223 files present verify. The 5,393 that do not are
  exactly the sealed pointers.
- **`continuation-am4/CHECKSUMS.sha256`** (the AM4-stop snapshot): 52 OK. The other 14 grew after the stop:
  - 11 append-only logs and ledgers, each verified as a byte-prefix extension of its version at `bc417614`
    (AMENDMENTS.md, RUN_COMMANDS.md, campaign-status, doors, ledger, job-timing, reprojections, cpu-ledger, seals,
    DATASET_ACTIONS, JOB_ACTIONS);
  - `ROADMAP.md`;
  - `stop_check.py` (the post-campaign division-by-zero guard);
  - one sealed pointer.

**Exclusions** (`EXCLUSIONS.txt`). Nothing forbidden is inside the ZIP (`.zst`, `.sqlite`, `.gb3ds`, `data.csv`, `.env`,
`cache/`): 0 entries. These were left out and are cited instead:

- the licensed symbol-door prefixes SD04 opened, cited by their pins (bytes, sha256, last row in UTC);
- the superset datasets, removed after each job, with their actions in `storage/DATASET_ACTIONS.jsonl`;
- the 4,005 compressed job archives (path, bytes and sha256 of each `.zst` and its original; restore with `zstd -d`);
- job state, logs and credentials.

**Earlier handoffs.** These are unchanged and not inside the new ZIP:

| ZIP | SHA-256 |
|---|---|
| `bundle/multi-security-d1-pool-sd04-handoff.zip` | `118d7e13fbbc79cf6c99a973259f4624f04abbc1a825ce06885491e48640f6ea` |
| `bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip` | `0baf14e508dccf4119a897933f24c72030dca6010dae3aee3445d9e208fea57a` |
| `bundle/multi-security-d1-pool-sd04-am4-stop-handoff.zip` | `7bd4adb069450e7cf1f02544ab4f80a30f86b0480e3b77fd85bca4d886ac3055` |

**Branch.** `research/multi-security-d1-pool`. The push of the ZIP's commit was verified with `git ls-remote` (remote =
`61f0463c…`). This record and the ZIP are committed and pushed after it (see the recovery checkpoint). `main` (`256b8d3f…`)
is unchanged by SD04.

**At delivery (2026-12-14T16:44:30Z).**

- No `sd04*` unit, official runner or controller is running.
- `msd1.slice` has 0 tasks.
- 226 GiB is free on `/`.

**Recorded** 2026-12-14 (UTC).
