# Verification — N/emergency (engineering replay anchors; not new validation or qualification)

All evaluations below are non-official CPU evaluations (purpose `diagnostic`, `cpu-reference`, `parity-test` or
`strategy-lab`, always `node --no-maglev`), read from the canonical files as verified byte prefixes inside a read-only
sandbox. Through 2026-10-30 they reproduce the study's formal historical research. After 2026-10-30 they are manual
post-validation evaluation. None of them is independent holdout or prospective evidence.

## 1. The sealed study (identity and integrity)

The study `research/d1-gdx-emergency-protection` was merged at commit `226a1af2`. Its tree is byte-identical to
`d6d4a7cc`'s, and the 6/6 seals of `results/seals.jsonl` verify:

| Record | sha256 |
|---|---|
| engineering gates | `d288ebe5…` |
| development freeze | `8b78ca57…` |
| validation authorization | `76964b2f…` |
| validation record | `2f04c697…` |
| final vintage | `5ea7c6d6…` |
| final manifest | `b348bd15…` |

- **Evaluation-code digest** `f84d59f78046d91f…`: recomputed, equal. The production layer never edits the study's files.
- **Data:** the canonical GDX and VGT files equal the study's pinned byte prefixes:
  - DEV `f78dbe2a…` / `c144619f…`;
  - VAL `77dba9b2…` / `2ee06310…`;
  - FINAL `f5115089…` / `7a65befc…`. Today's whole files are exactly the FINAL vintage (through 2026-12-01). No data
    were refreshed.
- **Recovered evidence:** the study's handoff ZIPs (which held its per-row detail bundles) were no longer in
  `~/Downloads`. The study's own unmodified row runner was rerun in a scratch worktree of `d6d4a7cc`
  (`tools/n-emergency/repro-study-rows.sh`) for BASE and `E-T0975-AND-n01-r0100` on DEV, VAL and FINAL. All six details
  hash to the sealed per-row pins (`evidence/reference-details/repro-verify.json`), so they ARE the sealed evidence.

## 2. Exact historical behaviour on the production path (`evidence/replay-verification.json`)

`tools/n-emergency/verify-replay.ts` does three things at each endpoint:
- opens the window with the production door code (`src/manual-eval/`);
- replays N/original (OFF, the existing path) and N/emergency (`overlayReplay`);
- runs the study's own `analyzeRow` on those runs.

Each resulting detail must hash to the sealed pin. The door's display name is the only substitution.

| Endpoint | N/original net | N/emergency net | N/emergency DD | Lots | Worst GDX liq. loss | Details vs sealed pins |
|---|---:|---:|---:|---:|---:|---|
| 2024-12-31 | $388,031.02 | $388,031.02 | $19,459.83 | 32 | $8,092.81 | BASE + row byte-identical |
| 2026-10-30 | $482,700.73 | **$481,378.60** | $21,550.66 | 44 | $10,436.07 | BASE + row byte-identical |
| 2026-12-01 | $477,002.83 | **$482,155.86** | $21,550.66 | 46 | $10,436.07 | BASE + row byte-identical |

- The brief's "approximately $481,378.61" is **$481,378.60** to the cent (sealed `hist_net` 481378.6). The
  validation-window change is −$1,322.12 against N/original; the rounded totals differ by $1,322.13.
- Full-history marked DD: N/original $25,794.56 → N/emergency $21,550.66. Banked-capital DD $18,844.76 → $14,644.56.
  Liquidation-basis DD $25,786.78 → $21,543.34.
- **Funded positions matched by provenance** (D1·GDX by setup; other books by entry instant; never by ordinal):
  - 44 unchanged;
  - 2 changed:
    - **lot 40** (entry 2026-07-07 09:32 ET): maximum hold −$9,113.94 → emergency stop gap (2026-07-17 09:30 ET at
      $70.30) **−$10,436.07** (worse);
    - **lot 45** (entry 2026-11-12 09:33 ET): protective stop −$16,225.15 → emergency stop (2026-11-18 09:36 ET at the
      level $75.0783645…) **−$9,750.00** (better);
  - none eliminated, none new.
- **OFF parity** at all three endpoints: the production path equals the study engine with policy null (books, pool
  result, record).

### Every emergency event (whole run to 2026-12-01; CLI = Strategy Lab, field by field)

| Exit session | Scope | Trade / lot | Kind | Fill (ET) | Fill | Level | Loss at fill | Net |
|---|---|---|---|---|---:|---:|---:|---:|
| 2022-07-05 | **VIRTUAL ONLY** (slot held by D1·VGT lot 20) | 27 / — | low | 10:31 | 26.82134 | 26.82134 | 9.75 % | virtual −$9,750.00, portfolio $0 |
| 2026-07-17 | **FUNDED** | 43 / 40 | gap | 09:30 | 70.30 | 70.83670 | 10.44 % | −$10,436.07 |
| 2026-11-18 | **FUNDED** | 48 / 45 | low | 09:36 | 75.07836 | 75.07836 | 9.75 % | −$9,750.00 |

| Restriction armed | Source | Refused D1·GDX sessions (minutes) | Session-close evaluations (S, R) | Released at the close of | Eligible from |
|---|---|---|---|---|---|
| 2022-07-05 10:31 | virtual | 07-06 (390), 07-07 (390) | 07-05 exit session (not counted); 07-06 S 0 (new low), R 2.88 %; 07-07 S 1, R 4.30 % → release | 2022-07-07 (stability and recovery) | 2022-07-08 |
| 2026-07-17 09:30 | funded lot 40 | 07-20 (390) | 07-17 exit session; 07-20 S 1, R 1.43 % → release | 2026-07-20 | 2026-07-21 |
| 2026-11-18 09:36 | funded lot 45 | 11-19, 11-20, 11-23 (390 each) | 11-19 S 0, R 0.15 %; 11-20 S 0, R 0.54 %; 11-23 S 1, R 7.04 % → release | 2026-11-23 | 2026-11-24 |

- Counts:
  - 3 emergency exits (2 funded, 1 virtual only; 1 at a gap; 0 on an entry session);
  - 0 competing sessions and 0 label ties;
  - 3 restrictions (2 from funded exits, 1 from the virtual-only exit), 6 refused sessions (2,340 minutes);
  - 3 releases, none open at 2026-12-01.
- A run ending 2026-11-20 leaves the November restriction **open** (age 2 sessions).
- The ledger's `fundedMae` is the pool's lowest mark while the lot was open (before its exit fill). For the gap exit
  that is −$9,395.37. The study's canonical MAE and principal loss (min of the marks and the final net) are in the
  positions ledger and the period table: −$10,436.07 and −$9,750.00.

### Costs, interest, drawdowns (period table, 2016-01-04 → 2026-12-01, continuous)

| Period | N/emergency net | N/original net | Interest (E / O) | Costs (E / O) | Max marked DD reset (E / O) | Max banked DD (E / O) | Max trade-principal loss (E / O) |
|---|---:|---:|---|---|---|---|---|
| A1 development | 388,031.02 | 388,031.02 | 61,479.45 / 61,479.45 | 3,424.87 / 3,424.87 | 19,459.83 / 19,459.83 | 10,335.73 / 10,335.73 | 8,092.81 / 8,092.81 |
| A2 validation | 93,347.58 | 94,669.70 | 10,939.73 / 11,030.14 | 1,204.82 / 1,205.53 | 21,550.66 / 20,385.99 | 14,644.56 / 13,479.90 | 10,436.07 / 11,113.57 |
| B post-validation (manual) | 777.25 | −5,697.90 | 663.01 / 723.29 | 248.07 / 244.86 | 19,319.41 / 25,794.56 | 12,369.60 / 18,844.76 | 9,750.00 / 16,225.15 |
| C whole run | 482,155.86 | 477,002.83 | 73,082.19 / 73,232.88 | 4,877.76 / 4,875.26 | 21,550.66 / 25,794.56 | 14,644.56 / 18,844.76 | 10,436.07 / 16,225.15 |

## 3. Erratum E1 — separate, hash-pinned reconciliation (`evidence/E1_RECONCILIATION.json`)

`tools/n-emergency/e1-reconcile.ts` passes **32 of 32 independent checks**:
- the sealed validation record's own values against the committed anchors, both in integer cents: net, DD and lots all
  true;
- the recovered sealed details at all three endpoints (development, validation, final);
- the production replays and the CLI's research reference;
- the final manifest's baseline.

The record's `anchorChecks` net = false and dd = false came only from the unit bug. The sealed record
(`2f04c697…`) is not rewritten. No signing key is used: the reconciliation is pinned by its sha256 in the handoff
manifest and in Git.

## 4. Suites and gates

See `REPORT.md` §Tests for the counts of this tree:
- `npm test`, `tsc`, ESLint, the app-closure lint and the preflight over all studies;
- Strategy Lab typecheck, lint, Vitest and Playwright;
- `portfolio-parity`, the GPU acceptance verifier.
