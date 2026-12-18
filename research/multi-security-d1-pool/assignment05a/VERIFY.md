# MSD1 A05A — verification (Gate SD05 check, read-only)

## Reproduce

From the repository root, on `research/multi-security-d1-pool`, with an empty scratch directory:

```bash
bash research/multi-security-d1-pool/assignment05a/evidence/verify_gate_sd05.sh "$PWD" /path/to/empty-scratch
```

The script only reads Git objects, tracked files and the campaign state. It writes only into the scratch directory: a
`git archive` of `main`'s `tools/campaign`, and a fresh extraction of the SD05 ZIP. It starts no unit, reads no
market data and evaluates nothing. Exit 0 means every check passed.

Recorded run: `evidence/verify_gate_sd05.output.txt`, at 2026-12-18T16:48:55Z, HEAD `9dd7b473`. Result **ALL PASS**,
with 39 PASS lines and 0 FAIL.

Seal check (`node --no-maglev --experimental-transform-types tools/gpu-phase5/seal-protect.ts --check`):
`evidence/seal-protect-check.json`. Result: 1,673 protected, restored 0, content differs 0, earlier-seal-only 0,
absent 11, untracked-or-modified 43. These equal the SD05/OPS01B baseline; the 43 are git-ignored `.cache` files at
mode 0444 with matching content.

## Checks and results

| Check | Result |
|---|---|
| SD05 commits in history (source, delivery, checkpoint, `main` integration) | PASS |
| `tree(11bfd5f3)` = `tree(aad74708)`; `tools/campaign` on HEAD = `11bfd5f3`; patch = integration diff | PASS |
| Standard 5.0.0 `68487de7…`, registry current 5.0.0, policy 2.1.1 on the branch | PASS |
| Campaign tool digest `ad6d5ffc…` (branch, deployed snapshot by name and by content) | PASS |
| SD05 ZIP sha256, size; `SHA256SUMS` 4,657 rows on fresh extraction; identity source commit | PASS |
| Freeze file sha256; content hash recomputed; registry hash; protocol; rules | PASS |
| 60 distinct ids and sets; sizes; slots; names and canonical order; no COPX | PASS |
| Nine pinned SD04 inputs; 988 C24 round records present and pinned | PASS |
| SD05 (4,625), SD04 (5,616) and study (1,253) checksum files | PASS |
| `msd1-sd05` complete, ledger 0/0 nothing open, handoff attached; 0 active `mtc*` services | observed |

## Informational (not pass/fail)

- `main` `5e13b610`:
  - standard 6.0.0 `ff6b9022…`;
  - policy 2.2.0;
  - tool digest `73927f42f038…` (not deployed).
- RF1 guard line 866 is identical on HEAD and on `main`, so RF1 is unfixed.

## Handoff ZIP

Built from the commit that contains this directory and verified by a fresh extraction against its `SHA256SUMS` and
`MANIFEST.tsv`. Its own SHA-256, size and attachment are recorded outside the ZIP, in `bundle/DELIVERY.md` and the
study checkpoint, so no checksum is circular.
