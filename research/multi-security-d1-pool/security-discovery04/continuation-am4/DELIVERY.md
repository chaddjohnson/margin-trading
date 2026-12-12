# SD04 AM4 stop — delivery record

| item | value |
|---|---|
| Handoff ZIP | `research/multi-security-d1-pool/security-discovery04/bundle/multi-security-d1-pool-sd04-am4-stop-handoff.zip` |
| Size | 1,322,193 bytes |
| SHA-256 | `7bd4adb069450e7cf1f02544ab4f80a30f86b0480e3b77fd85bca4d886ac3055` |
| Built | 2026-12-12T22:18:55Z from commit `bc417614a898ae0398211540045f326afeca23c5` (`tools/multi-security-d1-pool/sd04/bundle_sd04_am4.sh`) |
| Content | 218 files with an inner `CHECKSUMS.sha256`. The build script verified it on two fresh extractions, and a third check after the copy into `bundle/` passed. The continuation manifest `continuation-am4/CHECKSUMS.sha256` (66 files) also verifies inside the extraction. |
| Exclusions | Listed in `EXCLUSIONS.txt` in the ZIP: the pinned symbol-door prefixes SD04 opened (licensed market data, cited by pin), superset datasets, compressed job archives, job state, logs and credentials. 0 forbidden entries (`.zst`, `.sqlite`, `.gb3ds`, `data.csv`, `.env`, `cache/`). |
| Earlier handoffs | Unchanged and not inside the new ZIP: `bundle/multi-security-d1-pool-sd04-handoff.zip` `118d7e13fbbc79cf6c99a973259f4624f04abbc1a825ce06885491e48640f6ea` and `bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip` `0baf14e508dccf4119a897933f24c72030dca6010dae3aee3445d9e208fea57a`. The name `multi-security-d1-pool-sd04-am4-handoff.zip` is kept free for the completed SD04. |
| Branch | `research/multi-security-d1-pool`; push verified with `git ls-remote` (see the recovery checkpoint). `main` (`256b8d3f…`) is unchanged by SD04. |
| Recorded | 2026-12-12T22:19:14Z |
