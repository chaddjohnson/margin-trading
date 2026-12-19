# Campaign `msd1-a05a-eng-ready-2`: FAILED at its gate on the handoff file name; superseded by `msd1-a05a-eng-ready-3`

Zero budget: 0 requested evaluations and 0 GPU-job seconds, spent and reserved. The tool was the installed snapshot
`6726b14b`, and the pinned manifest sha256 was `1533e9328c076ca8…`. The full state is copied in
`bundle/eng-ready-2-record/` (`INDEX.tsv`), including the storage inventory taken at 13:31:00Z: 359 files kept and
nothing unclassified.

| Time (UTC) | Stage | Outcome |
|---|---|---|
| 13:25:48 | start | preflight: 0 errors |
| 13:28:54 | verify | complete (PASS) |
| 13:29:04 | checksums | complete |
| 13:29:14 | commit | complete: `c5c29855ba3cd0b9924a158758f43d45a9dd1def` |
| 13:29:29 | push | complete: fast-forward `d31cb8cd..c5c29855`; `ls-remote` equal; not forced |
| 13:29:54 | package | complete: 3,185 files verified on fresh extraction; offline reproduction identical (9/9). Record: `bundle/eng-ready-2-record/eng-package.json` |
| 13:30:05 | storage | clean: 0 actions |
| 13:30:10 | gate | FAILED closed (integrity). The handoff `multi-security-d1-pool-a05a-engineering-ready-handoff.zip` does not match the policy §16 name for a **partial** handoff, `<task>-partial-handoff.zip`. The installed tool checks the name only at the gate; its preflight and manifest validation do not |

**Checks before the successor.** The installed tool's own `verify_zip` accepts that ZIP: 3,187 files verified on fresh
extraction against `SHA256SUMS` and `MANIFEST.tsv`. Its `handoff_name_problem` accepts the new name
`multi-security-d1-pool-a05a-engineering-partial-handoff.zip` for the kind `partial`. The deliverables and storage
checks came before the name check in the gate, and both passed. The manifest generator now asserts the name.

**Why a successor campaign.** The gate's handoff path is pinned in the manifest. A gate-less `handoff register` would
leave the campaign short of its gate.

**The ZIP with the wrong name** was never attached or delivered: 6,632,700 B, sha256
`8637f1e5329abfe741a977754226a49bcb3e9310d48fa754b944b26c2e2803e0`. It was moved out of the repository to
`~/.cache/a05a-eng-tmp/rejected/` and is not committed.

**Never resume `msd1-a05a-eng-ready-2`.** It stays FAILED as the truthful record.
