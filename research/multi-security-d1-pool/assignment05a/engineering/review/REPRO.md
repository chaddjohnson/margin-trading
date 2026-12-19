# Independent review — verification and unchanged reproduction (brief 2026-12-19 §2)

The review is evidence, not authority. Its ZIP is kept byte-identical beside this file:
`A05A_PREP_independent_review.zip`, sha256 `3a2841709631ba25491313399492ebe0e304aae7cd3c25b0afa4eb00b33ecf3f`.
Its `SHA256SUMS` was checked: 8 of 8 files OK. The scripts were read in full before use. They import only the Python standard
library and the reviewed snapshot's own modules. They write only to a temporary directory and to the output path given.

## Inputs (verified before use)

| Input | Identity |
|---|---|
| Reviewed snapshot (A05A preparation handoff ZIP, source `9e098b6e`) | `5ea4e9a4b5c39d8d5c9c3aba75f260c22a1c03d64fed8ce2746f5f7377abfd03` |
| SD05 handoff ZIP (verified SD05 inputs for `audit.py`, `sd05_context.py`) | `c0f25469f3bf3d50788097c6fa91b4120875becb497595a90d31c12b45c4b80d` |

Both ZIPs were extracted into a D1-owned scratch root (`~/.cache/a05a-eng-tmp/review-repro/`). Before extraction every
member path was checked: none is absolute and none contains `..`.

## Commands (unchanged scripts)

Each script ran in its own transient scope: `systemd-run --user --scope --slice=d1eng.slice -p MemoryMax=6G -p MemoryHigh=4G
-p MemorySwapMax=0 nice -n 10 ionice -c3 /usr/bin/time -f "%e s %M KiB" python3 -IB …`. The interpreter was Python 3.14.4.

```
python3 -IB scripts/audit.py "$A05" "$SD05"                       > outputs/audit.txt   (exit 0; 0.19 s, 43,816 KiB)
python3 -IB scripts/probes.py "$A05"                              > outputs/probes.txt  (exit 0; 0.06 s, 34,120 KiB)
python3 -IB scripts/sd05_context.py "$SD05" outputs/sd05-context-regenerated > outputs/ctx.txt (exit 0; 0.28 s, 133,148 KiB)
cmp six_alternatives.csv outputs/sd05-context-regenerated/six_alternatives.csv
```

## Results

| Output | Compared with the review's recorded output |
|---|---|
| `six_alternatives.csv` | byte-identical |
| `probes.txt` | identical |
| `ctx.txt` (the review's `sd05_context.txt`) | identical |
| `audit.txt` | identical except that one line moves: `verify_gate_sd05.pre-integration.output.txt Counter({'PASS': 39})` appears at line 70 in the review and at line 71 here. The script lists the historical evidence directory with `glob`, whose order depends on the filesystem. Content is identical; the order is not significant. |

The timing lines in `outputs/*.time.txt` are this host's own measurements. The memory figures are maximum RSS.

## Component findings and integrated failures

`probes.py` exercises components. It runs `runner.verify` with a mocked campaign-ledger lookup, and the host-guard
`Sampler` with injected ambient counters over real disposable cgroup-like files. A zero exit therefore shows only that the
component accepted inconsistent records. It does not show that a supervised campaign produced a false success, because no
campaign ever ran with such records (preparation spend 0 / 0).

The frozen regressions (`../regressions/`, `tools/multi-security-d1-pool/a05a/regressions/`) turn each probe into an
assertion. They add the cases that brief §3.1 and §3.3 name, run against the old snapshot and against the repaired
implementation, and keep the distinction above.

## Agreements and disagreements with the review

| Review item | Reproduced | Assessment |
|---|---|---|
| §1 stale nested amendments pin (2,250-byte prefix) | yes (Q02) | agreed. Successor records and a recursive pin checker: `../integrity/` |
| §1 attribution undercount by 3 | yes | agreed, with root cause: v1 keyed checks by the name truncated at the first `:`, so the four `ancestor of HEAD: <commit>` checks collapsed into one key. v1's note "some names repeat" was wrong. Successor `../integrity/verify_gate_sd05.attribution.v2.json`: pre 39/0, post 34/5, the same five differences, verdict unchanged |
| §2 runner accepts empty, duplicate, wrong and changed records | yes (R01–R16) | agreed. Also extended: settlement amount, job and attempt binding, ledger tail loss, uncharged abandoned attempt, selection-input mismatch |
| §3 missing cgroup files leave verdict ok | yes (H01–H07) | agreed. The admission observation (≈ 46.5 GiB cannot admit a 44 GiB stage plus 8 GiB) is correct behaviour, but it is a sizing constraint and is treated in the acceptance request and pilot sizing |
| §4 plain protection p1 vs within-plain winner p2 | yes (Q01) | agreed. Supplementary within-arm leader confirmation implemented as directed (brief §5) |
| §5 GapAware split 20 vs unsplit 0 | yes (Q00) | agreed. The corrected economic measure (banked realized vs liquidation) is the second supplementary measure. The reset-gap rounding inversion is ambiguous below one cent (both inputs map to −80.00 "exact") |
| §6 sizing items | not a probe | agreed in substance. Repriced in the pilot revision (`../pilot/`) |
| "archive lacks storage helpers" | yes (the prep ZIP has no `tools/storage/`) | agreed. The engineering handoff includes `tools/storage/storage_preflight.py` and `storage_maintenance.py` |
