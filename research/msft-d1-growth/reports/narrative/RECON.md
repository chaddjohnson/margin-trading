# Outcome identity reconciliation (brief Phase 0 "Outcome identity and report correctness")

**Result: PASS.** A separate implementation reproduces the sealed outcome. It joins by the immutable identity (arm, id),
never by display labels or status text.

## How the outcome joins (study code)

`FROZEN_SELECTION.json` lists every C24 finalist as (arm, id) with its roles, its member label, the pre-determination
flags (a), (b) and (d), and, after amendment A1, its per-lot development rows with their source files' sha256. The
validation evaluates each identity once on FULL and writes rows that carry the id, the arm and the `kind` (`selected` or
`control`).

`src/msft-d1-growth/outcome.ts` `outcomeOf` joins those rows to the finalists with `joinByIdentity`
(`src/research-outcome/identityJoin.ts`, already on `main`). A missing, duplicated, cross-arm, malformed or conflicting
identity throws, so no `validation: null` can reach the outcome (the P6-TSLA defect). The study's unit tests exercise
every failure mode (gate E7), plus A1's join of the lot rows and its eleven fail-closed disagreements.

## How it is checked here (independent)

`tools/msft-d1-growth/reconcile.py` reads only sealed JSON and the lot-rows cache, and never imports the study code. It
re-derives:

- the finalist set of every nominating arm from the sealed C24 arm selections (each primary plus its non-actual-profit
  roles), compared by (arm, id);
- (a), from Q1–Q6 at C24;
- (b), from the sequential record's own net, drawdown and fold labels;
- (d), ES1–ES3, from the sealed centre and the per-lot rows. The rows are read from the qualification jobs' lot-rows
  files. They are checked against every exact field of the sealed evidence, against the rows embedded in the frozen
  selection, and against the sha256 of their source files. This is 95 checks over the 19 finalists.
- V1–V3, from the validation rows' raw P&L and drawdowns;
- (c) and the candidate, development-only and insufficient-evidence sets.

It compares all of these with the frozen selection and the sealed outcome, re-hashes every record they quote, and checks
the seal-log entries. **473 / 473 checks pass.**

## Mutation tests

`tools/msft-d1-growth/reconcile-mutations.py` copies the sealed records into a scratch directory and forges one
inconsistency per case. Each case must make the reconciler exit 1 on the named semantic check, not only on the file-hash
checks. The unmodified copy must pass. **20 / 20 pass**: the unmodified copy and 19 forgeries. The forgeries are V
flags, raw P&L, duplicate, cross-arm, re-kinded, mislabelled and missing validation rows, a removed or re-identified
finalist, a forged sufficiency flag, forged sequential flags and drawdowns, forged candidate and development-only lists,
a flipped (c), a null validation, a forged lot count, forged embedded lot rows and a forged lot-rows cache file.

**Disclosed corrections to these report-only tools** (made after their first run on the sealed outcome; no sealed record
changed):
1. On the null-validation case the reconciler crashed (a Python `TypeError`). It now reports the named failure "never
   validation null".
2. The forged-lot-count case required the aggregate (d) flag to flip. For the D primary, ES3 already fails (55.7 %), so (d)
   cannot flip even though the reconciler did catch the forgery, on the per-flag ES1–ES3 check and on the lot-rows check.
   The case now requires the per-flag ES1–ES3 check.
3. Two A1 cases were added: forged embedded rows and a forged cache file.
