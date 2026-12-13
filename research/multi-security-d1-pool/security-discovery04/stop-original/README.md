# SD04 original stop reports (preserved copies)

Copied 2026-12-13T08:17:26Z from commit `cde421439` ("msd1 SD04: handoff ZIP and delivery record", 2026-12-12), the original SD04
stop at the frozen sizing decision, before the AM4 final delivery replaces the study-root reports. They are byte-identical
to the files listed in that stop's `CHECKSUMS.sha256` (copied here unchanged; its paths are relative to the study root,
`research/multi-security-d1-pool/security-discovery04/`). Relative links inside these reports still point from the
study root. `RUN_COMMANDS.md` is the stop's version (sha256 `89014b7e…`); the study-root file has since been appended to.

Verify: `cd stop-original && for f in SUMMARY.md REPORT.md RANKINGS.md POOL_BANKS.md VERIFY.md NEXT.md DATA_BOUNDARY_AUDIT.md RUN_COMMANDS.md; do grep -F "  $f" CHECKSUMS.sha256 | sha256sum -c; done`

The other earlier stop reports stay where they were written: `continuation-o1/` (O1 continuation) and
`continuation-am4/` (AM4 stop at exit 3, 2026-12-12). The earlier handoff ZIPs under `bundle/` are unchanged.
