# Campaign `msd1-a05a-eng-ready`: FAILED at package attempt 1; superseded by `msd1-a05a-eng-ready-2`

Zero budget throughout: 0 requested evaluations and 0 GPU-job seconds, spent and reserved. The tool was the installed
snapshot `6726b14b`, and the pinned manifest sha256 was `d86d37d682071b6c…`. The full state is copied in
`bundle/eng-ready-1-record/` (`INDEX.tsv`), including the storage inventory taken at 13:25:11Z: 306 files kept and
nothing unclassified.

| Time (UTC) | Stage | Outcome |
|---|---|---|
| 13:09:19 | start | preflight: 0 errors |
| 13:12:24 | verify a1 | FAILED closed (integrity). One campaign-suite test escalated one pass late. This is a pre-existing F1 watchdog defect: `iso_of` microsecond rounding. See `../f1-onset-rounding/`; the failing record is `eng-verify.attempt1-failed.json`. The repair was test-only |
| 13:19:12 | resume | owner-resume, with the diagnosis as its note |
| 13:22:18 | verify a2 | complete: 30 checks PASS, peak 2.13 GB |
| 13:22:29 | checksums | complete |
| 13:22:39 | commit | complete: `d31cb8cd32557002d47c9667d6759f12e5547e9e` |
| 13:22:54 | push | complete: fast-forward `b05367f09..d31cb8cd3` onto `origin/research/multi-security-d1-pool`; `ls-remote` equal; not forced |
| 13:23:19 | package a1 | FAILED closed (integrity). The ZIP verified on fresh extraction, but the offline reproduction's recursive pin check failed: `assignment05a/STANDARD_ADOPTION.json` pins `docs/research/OPTIMIZATION_STANDARD.md`, which was not among the packaged paths |

**Why a successor campaign.** The fix adds the standard and its version registry to the package paths in
`eng_stage.py`. That file is a pinned input of the campaign, and the tool never accepts a changed pinned input on
resume, which is correct. The fix was dry-run against the pushed `d31cb8cd`: 3,185 files verified, and all 9
reproduction steps were identical, including `pins.py check PINS.v2` and `test_pins.py`.

**The rejected ZIP** (never attached or delivered; not a handoff) is
`multi-security-d1-pool-a05a-engineering-ready-handoff.zip` from package a1: 6,591,582 B, sha256
`e210421232790dccb58a4bd3db8742a113d95adc8b2e144f8dc11129f44c9652`. It was moved out of the repository to
`~/.cache/a05a-eng-tmp/rejected/` and is not committed. The successor's handoff has a new name: see `../campaign-eng-ready-2/INCIDENT.md`.

The failed campaign stays FAILED in `campaign.py status` as the truthful record. It is never resumed, and nothing of it
is running.
