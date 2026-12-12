# MSD1-SD04 AM4 — verification at the stop (partial handoff)

Checks run 2026-12-12T22:15:01Z → 22:15:22Z (UTC) on `research/multi-security-d1-pool` after `d35da0b8`. The only
uncommitted changes were the AMENDMENTS as-run entry and the stop tooling and reports, all committed with this handoff.
Logs: `evidence/am4/stop/*.log.txt`, each ending with its exit code. The pre-campaign gates of 2026-12-12 are in
`evidence/am4/gates/`. **The unrestricted `npm test` was not run**, because it reads data after 2024-12-31.

| # | Check | Result | Log / record |
|---|---|---|---|
| 1 | Sealed reprojection reproduced independently (Python, from the sealed record and `sizing-AM4.json`) | 60.169447 h recomputed = sealed; drift reproduced (evaluation 0.4588, overhead 1.7527) | `stop-check.log.txt` |
| 2 | Like-for-like overhead (job parse excluded) and projection | drift 1.0335 → multiplier 1.25 → 50.4937 h (fits); break-even overhead multiplier 1.3802 | `stop-check.log.txt` |
| 3 | Every row of `results/seals.jsonl` (sha256 and bytes of the file now) | 21/21 verify | `stop-check.log.txt`, `sd04-status.log.txt` |
| 4 | `AMENDMENTS.md` append-only since the AM4 freeze | the file at freeze commit `f58b5bc2` hashes to the freeze pin `e90eaf9a…` and is a byte prefix of the current file (15,384 → 19,524 bytes) | `stop-check.log.txt` |
| 5 | Tool tests: controller 10, recon 20, analysis 19, replay 32 | 81/81 pass; the controller test now includes the commit of every `sd04-*` GPU attestation | `tools-tests.log.txt` |
| 6 | Typecheck of the tools; eslint of the SD04 code and tools | 0 errors | `tsc-tools.log.txt`, `eslint.log.txt` |
| 7 | Study preflight | PASS (standard 5.0.0, scope continuation) | `preflight.log.txt` |
| 8 | GPU acceptance record (Phase 14, `gb14` `3bdfc8bd…`) | VERIFIED | `verify-acceptance.log.txt` |
| 9 | Sealed-file protection | contentDiffers 0, restored 0. The 43 "untracked or modified" entries and the 11 absent ones belong to other studies' local caches and are unchanged from earlier checks. | `seal-protect.log.txt` |
| 10 | SD04 status (diagnostic) | AM3 and AM4 frozen; sizing GO, Plan A; usage 24 jobs, 151,854 requested, 0.1691 h, no unpaired ledger rows | `sd04-status.log.txt` |
| 11 | Controller syntax | `bash -n` OK | `bash-syntax.log.txt` |
| 12 | No live work | `sd04-campaign` inactive; `msd1.slice` 0 tasks; no official runner or controller process | `units.log.txt` |
| 13 | Free disk | 234 GiB (reserve 100 GiB, warning 120 GiB) | `df.log.txt` |
| 14 | R1a C19 (CPU/GPU, diagnostic) | 48/48 rows, 1,095/1,095 fields bit-identical (including the envelope fields), max dollar difference $0 | `results/recon/R1a-C19-DE_GDX_IBB_XME_XLB.json` `b94852cb…` |
| 15 | The official job's GPU attestation | committed (`results/gpu-attestations/sd04-C19-A-DE_GDX_IBB_XME_XLB-2026-12-12T22-05-29-612Z.json`) | commit `9d7ca316` |
| 16 | `main` unchanged | `main` = `origin/main` = `256b8d3f…`; SD04 never merges | — |

## Not verified at this stop (pending in the campaign)

- R1b: detail identity and metric values of P2 centres.
- R2: slice-level envelope and chain semantics.
- Archive compression and restore for campaign rounds: no round is closed yet.
- The analysis I/O layer and the C24 export replay tool: not built.
- The final deliverables.
