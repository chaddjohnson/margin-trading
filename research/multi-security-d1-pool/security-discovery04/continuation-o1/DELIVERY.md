# SD04 O1 continuation — delivery record

| item | value |
|---|---|
| Handoff ZIP | `research/multi-security-d1-pool/security-discovery04/bundle/multi-security-d1-pool-sd04-continuation-o1-handoff.zip` |
| Size | 988,536 bytes |
| SHA-256 | `0baf14e508dccf4119a897933f24c72030dca6010dae3aee3445d9e208fea57a` |
| Built | 2026-12-12T20:03:53Z from commit `aed76110c4801fae4b5df02cace59c8a10bd52b6` (`tools/multi-security-d1-pool/sd04/bundle_sd04_o1.sh`) |
| Content | 158 files with an inner `CHECKSUMS.sha256`, verified on two fresh extractions by the build script and a third after the copy into `bundle/`; the continuation manifest `continuation-o1/CHECKSUMS.sha256` (66 files) also verifies inside the extraction |
| Exclusions | `EXCLUSIONS.txt` in the ZIP: the 41 pinned symbol-door prefixes SD04 opened (licensed market data, cited by pin), superset datasets, 22 compressed job archives, job state, logs, credentials; 0 forbidden entries (`.zst`, `.sqlite`, `.gb3ds`, `data.csv`, `.env`, `cache/`) |
| Original handoff | `research/multi-security-d1-pool/security-discovery04/bundle/multi-security-d1-pool-sd04-handoff.zip`, 766,833 bytes, `118d7e13fbbc79cf6c99a973259f4624f04abbc1a825ce06885491e48640f6ea`: unchanged, not inside the new ZIP |
| Branch | `research/multi-security-d1-pool` (push verified with `git ls-remote`; see the recovery checkpoint); `main` unchanged by SD04 |
| Recorded | 2026-12-12T20:04:20Z |
