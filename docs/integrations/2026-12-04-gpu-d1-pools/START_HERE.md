# START HERE — GPU Phase 12: D1-only shared-capital pools of up to five securities (handoff)

**Result: FIVE books accepted** on the official GPU path (sizes 1–5, every book with emergency OFF / fixed / searchable
independently), the legacy D1/Growth topology preserved, merged into `main`. Engineering only: no strategy was
optimized, selected or tuned, and no research campaign was started.

| Item | Value |
|---|---|
| Final `main` | merge `e3d12f17160e9a7426fd622619cda9567f79b616` (pushed fast-forward `53568e1e..e3d12f17`) plus evidence / documentation commits (the exact head: `commits-*.txt` in this ZIP and `WORK_RECOVERY.md`) |
| Acceptance record | `config/gpu-backend/acceptance.json` sha256 `16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d` (study `research/gpu-phase12`, 70 gates PASS, 65 evidence files; supersedes Phase 11's `475b224d…`) |
| Out-of-band pin | `~/.local/share/margin-trading-gpu/acceptance-pins/acceptance-gpu-phase12-16ca0f29.json` (copy in `acceptance-pin/`) |
| Binary | `research/gpu-phase12/build/gb12` sha256 `0b5828e784aa68423c4c297e9255db8ecdbf66c62f7d4ae9adf73f157c766f43` (not in this ZIP; rebuild below) |
| Capability | `poolCapability`: maxBooks 5, sizes [1, 2, 3, 4, 5], emergency [off, fixed, search], protocol v6, dataset v3 |
| Device | RTX 5090 `GPU-ae5f222c-8bf8-6bf0-db01-db53dc9229f4`, driver 595.91.07, CUDA 13.2.2 user-space toolkit |

## Read in this order

1. `repo/docs/integrations/2026-12-04-gpu-d1-pools/REPORT.md` — the consolidated report: baseline, design and code
   map, benchmarks (legacy before/after, sizes 1–5, OFF / all ON / mixed, sensitivity, sustained, compiler resources,
   research-duration estimates), the acceptance gates and amendments, verification, merge, storage.
2. `repo/docs/gpu/D1_POOLS.md` — the adoption guide for future studies (verified four- and five-book examples with fixed
   and searchable policies; the illustrative MSD1 adapter).
3. `repo/docs/integrations/2026-12-04-gpu-d1-pools/CAPABILITY_MATRIX.md`, `TEST_COVERAGE.md`, `VERIFICATION.md`,
   `RUN_COMMANDS.md` (rebuild and verify the binary in another checkout).
4. `repo/research/gpu-phase12/` — `DESIGN.md`, `CAPACITY_DECISION.md`, `PROTOCOL.md` (frozen), `AMENDMENTS.md` (A1–A3),
   `results/` (every gate's evidence; failed attempts under `results/superseded/`).
5. `source-diff-*.patch`, `diffstat-*.txt`, `commits-*.txt` — every change since the base `53568e1e`.

## Rebuild and verify (in any checkout of the final `main`)

```bash
tools/gpu-backend/verify-acceptance.sh --expect-record-sha256 16ca0f294b1c3d83cf12826d144770485a9536cade67d878a31e569b96daba1d \
  --binary research/gpu-phase12/build/gb12 --rebuild --device
```

## Not in this ZIP (retained locally)

- The accepted binary: rebuild it in a checkout of `main` (above; tested in a fresh clone) or copy
  `~/.local/share/margin-trading-gpu/evidence/gpu-phase12/gb12` (sha256 `0b5828e7…`) to `research/gpu-phase12/build/gb12`.
- The campaign's job archives and raw JSONL (27.6 GB, 482 files): `~/.local/share/margin-trading-gpu/evidence/gpu-phase12/`
  (two zstd bundles, 1.8 GB, restore-verified; `README.txt` there).
- Market data, dataset exports, credentials: never copied; the data stay in the user's canonical files.

`CHECKSUMS.sha256` lists every file of this ZIP (verify with `sha256sum -c CHECKSUMS.sha256` inside the extracted folder).
